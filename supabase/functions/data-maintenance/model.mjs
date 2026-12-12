export const PAGE_SIZE=100;
export const MAX_ROSTER_OFFSET=1000;
export function defaultFootballSeason(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit'}).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
 const first=Number(parts.year)-(Number(parts.month)<7?1:0);return first+'/'+(first+1);
}
export function israelSchedule(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
 // Period keys in SQL make these catch-up candidates idempotent. A deployment
 // or outage after 10am need not wait until tomorrow or the first of next month.
 return {date:parts.year+'-'+parts.month+'-'+parts.day,hour:Number(parts.hour),dailyDue:Number(parts.hour)>=10,monthlyDue:Number(parts.hour)>=10,month:parts.year+'-'+parts.month};
}
export function rosterRows(value){if(Array.isArray(value))return value;for(const key of ['data','players','items','results'])if(Array.isArray(value?.[key]))return value[key];return [];}
export function rosterPageProgress(rows,pagination,offset=0){
 const next=Number(offset)+rows.length,total=Number(pagination?.total),knownTotal=pagination?.total!==null&&pagination?.total!==undefined&&Number.isInteger(total)&&total>=0;
 const more=pagination?.hasMore;
 if(!rows.length)return more===true||(knownTotal&&total>offset)?{status:'blocked',reason:'provider_pagination_not_advancing'}:{status:'done'};
 if(more===false&&knownTotal&&total>next)return {status:'blocked',reason:'provider_pagination_metadata_conflict'};
 if(more===false||(knownTotal&&next>=total))return {status:'done'};
 // Providers can clamp the requested page size. Shared cache entries may not
 // contain pagination metadata, so a short page alone cannot prove completion.
 return next<=MAX_ROSTER_OFFSET?{status:'continue',nextOffset:next}:{status:'blocked',reason:'pagination_limit_remaining_unverified'};
}
function identifier(value){return typeof value==='string'||typeof value==='number'?String(value).trim():'';}
function birthDate(value){const text=String(value??'').slice(0,10),date=new Date(text+'T00:00:00Z');return /^\d{4}-\d{2}-\d{2}$/.test(text)&&Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===text?text:null;}
function missing(value){return value===null||value===undefined||value==='';}
function season(value){return typeof value==='string'?value.replace('-','/'):'';}
export function providerPhotoUrl(value,projectUrl){
 try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port||[...u.searchParams.keys()].some(k=>/token|key|signature|authorization|credential/i.test(k)))return null;
 const allowed=u.hostname==='media.goal-api.com'||u.hostname==='upload.wikimedia.org'||(projectUrl&&u.hostname===new URL(projectUrl).hostname&&u.pathname.startsWith('/storage/v1/object/public/player-images/'));
 return allowed?u.href:null;
 }catch{return null;}
}
export function rosterEvidence(existing,provider,context){
 const playerId=identifier(provider.id??provider.playerId),apiId=identifier(provider.apiId);
 if((existing.goal_player_id&&playerId&&identifier(existing.goal_player_id)!==playerId)||(existing.goal_api_id&&apiId&&identifier(existing.goal_api_id)!==apiId))return {conflict:'provider_id_conflict'};
 if(!(playerId&&playerId===identifier(existing.goal_player_id))&&!(apiId&&apiId===identifier(existing.goal_api_id)))return {conflict:'identity_not_matched'};
 if(existing.club_id!==context.club_id)return {conflict:'club_conflict'};
 const dob=birthDate(provider.birthdate??provider.birthDate),oldDob=birthDate(existing.birth_date);
 if(dob&&oldDob&&dob!==oldDob)return {conflict:'birthdate_conflict'};
 const team=identifier(provider.teamId??provider.team?.id),expected=[context.goal_team_id,context.goal_api_id].filter(Boolean).map(identifier);
 if(team&&!expected.includes(team))return {conflict:'provider_team_conflict'};
 const observedSeason=season(provider.season??provider.leagueYear??provider.team?.season);
 const inactive=[false,0,'0','false','no'].includes(provider.isActive);
 const currentRoster=!!team&&expected.includes(team)&&!!observedSeason&&observedSeason===season(context.season)&&!inactive;
 const patch={};
 if(missing(existing.birth_date)&&dob)patch.birth_date=dob;
 if(missing(existing.nationality)&&typeof provider.country==='string'&&provider.country.trim())patch.nationality=provider.country.trim().slice(0,100);
 const image=providerPhotoUrl(provider.image??provider.imageUrl??provider.photo,context.project_url);
 const providerPortrait=image&&new URL(image).hostname==='media.goal-api.com'&&/^\/badges\/players\/[a-zA-Z0-9_./%+-]+\.(jpg|jpeg|png|webp)$/i.test(new URL(image).pathname)?image:null;
 if(missing(existing.image_url)&&providerPortrait){patch.image_url=providerPortrait;patch.image_source_url=context.source_url;patch.image_credit='GOAL API · תמונת ספק';}
 // A historical team endpoint does not establish today's shirt or membership.
 if(currentRoster){
  const number=Number(provider.number);if(missing(existing.number)&&provider.number!==null&&provider.number!==undefined&&provider.number!==''&&Number.isInteger(number)&&number>=0&&number<=99)patch.number=number;
  const checkedAt=Date.parse(context.checked_at),previousCheck=Date.parse(existing.roster_verified_at??'');
  if(Number.isFinite(checkedAt)&&(!Number.isFinite(previousCheck)||checkedAt>=previousCheck)&&(!existing.roster_source_url||existing.roster_source_url.startsWith('https://api.goal-api.com/v1/teams/'))){patch.roster_verified_at=context.checked_at;patch.roster_verified_season=context.season;patch.roster_source_url=context.source_url;}
 }
 return {patch,currentRoster,observedSeason:observedSeason||null,identityChecked:true,photoCandidate:existing.image_url&&providerPortrait&&existing.image_url!==providerPortrait?providerPortrait:null};
}
export function maintenancePath(task){
 if(task.task_kind==='roster'){const cursor=Number(task.cursor??0);return /^[a-z0-9_-]+$/i.test(task.payload?.goal_team_id??'')&&Number.isInteger(cursor)&&cursor>=0&&cursor<=MAX_ROSTER_OFFSET?'/teams/'+task.payload.goal_team_id+'/players?limit='+PAGE_SIZE+'&offset='+cursor:null;}
 if(task.task_kind==='cache')return /^\/fixtures\/[a-z0-9_-]+\/(lineups|statistics|commentary)$/.test(task.payload?.path??'')?task.payload.path:null;
 return null;
}
