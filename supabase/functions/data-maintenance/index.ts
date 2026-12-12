import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {providerCacheUsable} from '../football-cache-policy.mjs';
import {rosterRows,rosterPageProgress,rosterEvidence,providerPhotoUrl,maintenancePath,defaultFootballSeason} from './model.mjs';
const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,anon=Deno.env.get('SUPABASE_ANON_KEY')!,goalKey=Deno.env.get('GOAL_API_KEY');
const db=createClient(url,key),season=defaultFootballSeason();
type Task={id:number;run_id:string;lease_token:string;task_kind:string;resource_key:string;club_id:string|null;player_id:string|null;payload:Record<string,any>;cursor:number;result?:Record<string,any>};
class MaintenanceFailure extends Error{constructor(public code:string,public permanent=false){super(code);}}
async function finish(task:Task,status:string,result:Record<string,any>,nextOffset:number|null=null){
 const saved=await db.rpc('finish_football_maintenance_task',{p_task:task.id,p_lease:task.lease_token,p_status:status,p_result:result,p_next_offset:nextOffset});if(saved.error||saved.data!==true)throw new MaintenanceFailure('task_lease_lost');
}
async function block(task:Task,reason:string){const result=await db.from('football_maintenance_blocks').upsert({resource_key:task.resource_key,reason,blocked_until:new Date(Date.now()+30*86400000).toISOString()});if(result.error)throw new MaintenanceFailure('block_save_failed');}
async function goal(task:Task,path:string){
 const cached=await db.from('football_cache').select('payload,updated_at,expires_at').eq('cache_key',path).maybeSingle();if(cached.error)throw new MaintenanceFailure('cache_read_failed');
 if(providerCacheUsable(cached.data,86400)){
  const denied=cached.data.payload?._4545_denied;
  if(denied){if(denied===403)await block(task,'source_not_supported');throw new MaintenanceFailure(denied===401?'provider_auth_unavailable':denied===404?'source_not_yet_available':'source_not_supported',denied!==401);}
  return {payload:cached.data.payload,checkedAt:cached.data.updated_at,cached:true};
 }
 if(!goalKey)throw new MaintenanceFailure('provider_not_configured',true);
 const claim=await db.rpc('claim_maintenance_goal',{p_task:task.id,p_lease:task.lease_token,p_path:path});
 if(claim.error)throw new MaintenanceFailure('provider_budget_state_unavailable');
 if(claim.data!==true){const run=await db.from('football_maintenance_runs').select('goal_requests,goal_cap').eq('id',task.run_id).maybeSingle();if(!run.error&&run.data&&run.data.goal_requests>=run.data.goal_cap)throw new MaintenanceFailure('maintenance_goal_cap_reached',true);throw new MaintenanceFailure('provider_budget_or_coalescing_wait');}
 const response=await fetch('https://api.goal-api.com/v1'+path,{headers:{Authorization:'Bearer '+goalKey,Accept:'application/json'},signal:AbortSignal.timeout(8000)});
 if(response.status===429||response.status===401)await db.rpc('pause_goal_requests',{p_seconds:86400});
 if([401,403,404].includes(response.status)){
  const denied=await db.from('football_cache').upsert({cache_key:path,payload:{_4545_denied:response.status},updated_at:new Date().toISOString(),expires_at:new Date(Date.now()+(response.status===404?900000:86400000)).toISOString()});if(denied.error)throw new MaintenanceFailure('cache_save_failed');
  if(response.status===403)await block(task,'source_not_supported');throw new MaintenanceFailure(response.status===401?'provider_auth_unavailable':response.status===404?'source_not_yet_available':'source_not_supported',response.status!==401);
 }
 if(!response.ok)throw new MaintenanceFailure(response.status===429?'provider_quota_paused':'source_temporarily_unavailable');
 if(Number(response.headers.get('content-length')??0)>2000000)throw new MaintenanceFailure('source_payload_too_large',true);
 const text=await response.text();if(text.length>2000000)throw new MaintenanceFailure('source_payload_too_large',true);
 let parsed;try{parsed=JSON.parse(text);}catch{throw new MaintenanceFailure('source_invalid_json');}
 if(!parsed||typeof parsed!=='object'||parsed.error||parsed.success===false)throw new MaintenanceFailure('source_response_error');
 const payload=parsed.data??parsed,checkedAt=new Date().toISOString();
 const saved=await db.from('football_cache').upsert({cache_key:path,payload,updated_at:checkedAt,expires_at:new Date(Date.now()+86400000).toISOString()});if(saved.error)throw new MaintenanceFailure('cache_save_failed');
 return {payload,checkedAt,cached:false,pagination:parsed.pagination??payload?.pagination??null};
}
async function roster(task:Task,path:string){
 const source=await goal(task,path),rows=rosterRows(source.payload),sourceUrl='https://api.goal-api.com/v1'+path;
 const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(rows.map(p=>p.id??p.playerId??p.apiId??null)))))).map(n=>n.toString(16).padStart(2,'0')).join('');
 if(rows.length&&task.cursor>0&&task.result?.['page_fingerprint']===fingerprint)return finish(task,'blocked',{reason:'provider_pagination_not_advancing',page_fingerprint:fingerprint});
 const existing=await db.from('players').select('id,club_id,goal_player_id,goal_api_id,birth_date,nationality,image_url,image_source_url,image_credit,number,roster_verified_at,roster_verified_season,roster_source_url').eq('club_id',task.club_id!);if(existing.error)throw new MaintenanceFailure('players_read_failed');
 const byId=new Map<string,any[]>();for(const p of existing.data??[])for(const id of [p.goal_player_id,p.goal_api_id].filter(Boolean)){const list=byId.get(String(id))??[];if(!list.some(v=>v.id===p.id))list.push(p);byId.set(String(id),list);}
 let changed=0,conflicts=0,unmatched=0,verified=0,skipped=0;const changes:any[]=[],observations:any[]=[];
 for(const p of rows){
  const matches=[...new Map([...(byId.get(String(p.id??p.playerId))??[]),...(byId.get(String(p.apiId))??[])].map(v=>[v.id,v])).values()];
  if(matches.length!==1){if(matches.length>1)conflicts++;else unmatched++;continue;}
  const old=matches[0],evidence=rosterEvidence(old,p,{...task.payload,club_id:task.club_id,season,source_url:sourceUrl,project_url:url,checked_at:source.checkedAt});
  const observation={run_id:task.run_id,task_id:task.id,player_id:old.id,club_id:task.club_id,kind:'roster',status:evidence.conflict??(evidence.currentRoster?'current_season_verified':'season_unverified'),detail:{source_url:sourceUrl,source_checked_at:source.checkedAt,observed_season:evidence.observedSeason??null,current_roster_evidence:evidence.currentRoster===true,photo_candidate:evidence.photoCandidate??null,current_photo_retained:true,change_status:evidence.conflict?'blocked_identity':'no_change_needed',changed_fields:[] as string[],before:{} as Record<string,any>,after:{} as Record<string,any>,proposed_after:{} as Record<string,any>},recorded:false};
  if(evidence.conflict)conflicts++;else {
   if(evidence.currentRoster)verified++;
   const patch=Object.fromEntries(Object.entries(evidence.patch??{}).filter(([field,value])=>JSON.stringify(old[field]??null)!==JSON.stringify(value??null)));
   if(Object.keys(patch).length){observation.detail.change_status='proposed';observation.detail.proposed_after=patch;changes.push({old,patch,observation});}
  }
  observations.push(observation);
 }
 for(let offset=0;offset<changes.length;offset+=5){
  const saves=await Promise.all(changes.slice(offset,offset+5).map(async({old,patch,observation})=>{
   const before=Object.fromEntries(Object.keys(patch).map(field=>[field,old[field]??null]));
   // Compare, fill and before/after audit commit together. A failed audit rolls
   // back the player change; a simultaneous manual correction is retained.
   const result=await db.rpc('apply_maintenance_player_patch',{p_task:task.id,p_lease:task.lease_token,p_player:old.id,p_before:before,p_after:patch,p_detail:observation.detail});
   if(result.error||!result.data){observation.detail.change_status='save_confirmation_missing';return {saved:0,failed:true,skipped:false};}
   observation.recorded=true;observation.detail.change_status=result.data.change_status;
   return {saved:result.data.saved===true?1:0,failed:false,skipped:result.data.saved!==true};
  }));changed+=saves.reduce((sum,r)=>sum+r.saved,0);skipped+=saves.filter(r=>r.skipped).length;
 }
 const pendingObservations=observations.filter(o=>!o.recorded).map(({recorded,...row})=>row);
 if(pendingObservations.length){const saved=await db.from('football_maintenance_observations').insert(pendingObservations);if(saved.error)throw new MaintenanceFailure('observation_save_failed');}
 const failed=observations.filter(o=>o.detail.change_status==='save_confirmation_missing').length;
 const result={fetched:rows.length,proposed:changes.length,changed,skipped_concurrent:skipped,save_failures:failed,identity_conflicts:conflicts,unmatched_provider_rows:unmatched,current_roster_evidence:verified,source_checked_at:source.checkedAt,cached:source.cached,page_fingerprint:fingerprint,note:'No player was deleted, deactivated, transferred or invented; no season and exact team evidence means no current-roster verification.'};
 if(failed)return finish(task,'retry',{...result,reason:'player_fill_confirmation_missing'});
 const progress=rosterPageProgress(rows,'pagination' in source?source.pagination:null,task.cursor);
 if(progress.status==='continue'&&typeof progress.nextOffset==='number')return finish(task,'continue',result,progress.nextOffset);
 await finish(task,progress.status,progress.reason?{...result,reason:progress.reason}:result);
}
async function probePhoto(original:string){
 let target=providerPhotoUrl(original,url);if(!target)return {status:'not_checked',reason:'photo_host_not_allowlisted',retry:false};
 const signal=AbortSignal.timeout(4000);
 for(let redirect=0;redirect<3;redirect++){
  let response=await fetch(target,{method:'HEAD',redirect:'manual',signal});
  if(response.status===405||response.status===501){response=await fetch(target,{headers:{Range:'bytes=0-0'},redirect:'manual',signal});await response.body?.cancel();}
  if([301,302,303,307,308].includes(response.status)){const location=response.headers.get('location');target=location?providerPhotoUrl(new URL(location,target).href,url):null;if(!target)return {status:'not_checked',reason:'photo_redirect_not_allowlisted',retry:false};continue;}
  const isImage=/^image\//i.test(response.headers.get('content-type')??'');
  if(response.ok&&isImage)return {status:'available',reason:null,retry:false};
  if([404,410].includes(response.status))return {status:'unavailable',reason:'photo_source_unavailable_retained',retry:false};
  return {status:'temporary_failure',reason:response.ok?'photo_content_type_unverified':'photo_source_temporary_failure',retry:true};
 }
 return {status:'not_checked',reason:'photo_redirect_limit',retry:false};
}
async function photo(task:Task){
 const player=await db.from('players').select('id,image_url').eq('id',task.player_id!).maybeSingle();if(player.error)throw new MaintenanceFailure('photo_owner_read_failed');
 if(!player.data||player.data.image_url!==task.payload.url)return finish(task,'done',{reason:'photo_changed_since_snapshot',retained:true});
 const result=await probePhoto(task.payload.url).catch((error:unknown)=>({status:'temporary_failure',reason:error instanceof DOMException&&['TimeoutError','AbortError'].includes(error.name)?'photo_source_timeout':'photo_source_check_failed',retry:true}));
 // Availability is an observation about this URL, not a mutation of the player
 // or a claim about the identity/license of an image changed concurrently.
 const observation=await db.from('football_maintenance_observations').insert({run_id:task.run_id,task_id:task.id,player_id:task.player_id,club_id:task.club_id,kind:'photo_url',status:result.status,detail:{reason:result.reason,checked_url:task.payload.url,retained:true,identity_or_license_verified:false}});
 if(observation.error)throw new MaintenanceFailure('photo_observation_save_failed');
 await finish(task,result.retry?'retry':result.status==='available'?'done':'blocked',{...result,retained:true,identity_or_license_verified:false});
}
Deno.serve(async request=>{
 if(request.method!=='POST')return new Response('Method not allowed',{status:405});
 const authorization=request.headers.get('authorization')??'';if(!authorization.startsWith('Bearer '))return new Response('Unauthorized',{status:401});
 const caller=createClient(url,anon,{global:{headers:{Authorization:authorization}}}),auth=await caller.rpc('authorize_football_maintenance');
 if(auth.error||auth.data!==true)return new Response('Unauthorized',{status:401});
 const claim=await db.rpc('claim_football_maintenance');if(claim.error)return Response.json({error:'maintenance_state_unavailable'},{status:503});
 const tasks=(Array.isArray(claim.data)?claim.data:[]) as Task[],started=Date.now();let checked=0,failed=0;
 const handle=async(task:Task)=>{try{
  if(Date.now()-started>42000)throw new MaintenanceFailure('tick_time_limit_retry');
  if(task.task_kind==='photo')await photo(task);
  else {const path=maintenancePath(task);if(!path)throw new MaintenanceFailure('invalid_maintenance_path',true);if(task.task_kind==='roster')await roster(task,path);else {const source=await goal(task,path);await finish(task,'done',{cache_refreshed:true,source_checked_at:source.checkedAt,cached:source.cached,note:'Source payload retained without fabricated statistics or events.'});}}
  checked++;
 }catch(error){failed++;const known=error instanceof MaintenanceFailure?error:null;await finish(task,known?.permanent?'blocked':'retry',{reason:known?.code??'maintenance_task_retry',data_retained:true}).catch(()=>console.error('Maintenance task result not persisted'));}};
 // Only three provider tasks per tick; photo probes never carry API credentials.
 for(const task of tasks.filter(t=>t.task_kind!=='photo'))await handle(task);
 const photos=tasks.filter(t=>t.task_kind==='photo');for(let offset=0;offset<photos.length;offset+=4)await Promise.all(photos.slice(offset,offset+4).map(handle));
 const done=await db.rpc('finish_football_maintenance_runs');if(done.error)return Response.json({status:'partial',checked,failed,error:'maintenance_summary_unavailable'},{status:503});
 return Response.json({status:failed?'partial':'success',checked,failed,note:'Completion describes this bounded attempt; missing/unsupported data remains listed in the run inventory.'});
});
