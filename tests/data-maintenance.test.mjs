import test from 'node:test';import assert from 'node:assert/strict';
import {israelSchedule,rosterEvidence,rosterPageProgress,providerPhotoUrl,maintenancePath,defaultFootballSeason} from '../supabase/functions/data-maintenance/model.mjs';
const existing={id:'p',club_id:'c',goal_player_id:'player1',goal_api_id:'123',birth_date:'2000-02-03',image_url:null,number:null,nationality:null};
const context={club_id:'c',goal_team_id:'team1',goal_api_id:'1',season:'2026/2027',checked_at:'2026-10-18T07:00:00Z',source_url:'https://api.goal-api.com/v1/teams/team1/players',project_url:'https://ohcopmgolzyfxwfqmpmx.supabase.co'};
test('10am Israel follows DST instead of a fixed UTC hour, including monthly day one',()=>{
 assert.equal(israelSchedule(new Date('2026-10-18T07:00:00Z')).dailyDue,true);assert.equal(israelSchedule(new Date('2026-12-01T08:00:00Z')).monthlyDue,true);assert.equal(israelSchedule(new Date('2026-12-01T07:00:00Z')).dailyDue,false);
 assert.equal(defaultFootballSeason(new Date('2027-06-20T12:00:00Z')),'2026/2027');assert.equal(defaultFootballSeason(new Date('2027-07-20T12:00:00Z')),'2027/2028');
 assert.equal(israelSchedule(new Date('2026-10-22T12:00:00Z')).monthlyDue,true);assert.equal(israelSchedule(new Date('2026-10-22T12:00:00Z')).dailyDue,true);
 assert.equal(israelSchedule(new Date('2026-10-26T08:00:00Z')).dailyDue,true);assert.equal(israelSchedule(new Date('2026-10-26T07:00:00Z')).dailyDue,false);
});
test('provider IDs and birth dates must agree; another club or conflicting identity is never applied',()=>{
 assert.equal(rosterEvidence(existing,{id:'other'},context).conflict,'provider_id_conflict');assert.equal(rosterEvidence(existing,{id:'player1',birthdate:'1999-01-01'},context).conflict,'birthdate_conflict');assert.equal(rosterEvidence({...existing,club_id:'other'},{id:'player1'},context).conflict,'club_conflict');assert.equal(rosterEvidence(existing,{id:'player1',teamId:'other'},context).conflict,'provider_team_conflict');
});
test('historical roster rows can fill an empty source image but cannot claim current membership or shirt number',()=>{
 const result=rosterEvidence(existing,{id:'player1',isActive:true,number:9,country:'Israel',image:'https://media.goal-api.com/badges/players/123.jpg'},context);
 assert.equal(result.currentRoster,false);assert.equal(result.patch.number,undefined);assert.equal(result.patch.roster_verified_at,undefined);assert.equal(result.patch.image_url,'https://media.goal-api.com/badges/players/123.jpg');assert.equal(result.patch.nationality,'Israel');assert.equal(result.patch.active,undefined);assert.equal(result.patch.club_id,undefined);
});
test('only explicit matching season evidence can verify the roster; existing manual facts and images are retained',()=>{
 const p={id:'player1',season:'2026/2027',teamId:'team1',number:9,image:'https://media.goal-api.com/new.jpg'};
 assert.equal(rosterEvidence(existing,p,context).patch.number,9);assert.equal(rosterEvidence(existing,p,context).patch.roster_verified_season,'2026/2027');
 const result=rosterEvidence({...existing,number:4,image_url:'https://upload.wikimedia.org/manual.jpg',nationality:'Known'},p,context);assert.equal(result.patch.image_url,undefined);assert.equal(result.patch.number,undefined);assert.equal(result.patch.nationality,undefined);
 assert.equal(rosterEvidence(existing,{...p,season:'2020/2021'},context).currentRoster,false);
 assert.equal(rosterEvidence(existing,{...p,isActive:'false'},context).currentRoster,false);
 assert.equal(rosterEvidence(existing,{...p,teamId:undefined},context).currentRoster,false);
 assert.equal(rosterEvidence(existing,{id:'123'},context).conflict,'provider_id_conflict');
 assert.equal(rosterEvidence({...existing,roster_source_url:'https://www.football.org.il/official-roster'},p,context).patch.roster_source_url,undefined);
 assert.equal(rosterEvidence({...existing,roster_verified_at:'2026-10-22T07:00:00Z'},p,context).patch.roster_verified_at,undefined);
 assert.equal(rosterEvidence({...existing,birth_date:null},{...p,birthdate:'2026-99-99'},context).patch.birth_date,undefined);
});

test('provider-clamped short pages continue by actual row count and cached pages never imply complete coverage',()=>{
 const rows=Array.from({length:25},(_,id)=>({id}));
 assert.deepEqual(rosterPageProgress(rows,{hasMore:true,total:60},0),{status:'continue',nextOffset:25});
 assert.deepEqual(rosterPageProgress(rows,null,25),{status:'continue',nextOffset:50});
 assert.deepEqual(rosterPageProgress(rows,{hasMore:false,total:50},25),{status:'done'});
 assert.deepEqual(rosterPageProgress([],{hasMore:true},50),{status:'blocked',reason:'provider_pagination_not_advancing'});
 assert.deepEqual(rosterPageProgress([],null,50),{status:'done'});
 assert.deepEqual(rosterPageProgress(rows,{hasMore:false,total:90},25),{status:'blocked',reason:'provider_pagination_metadata_conflict'});
 assert.deepEqual(rosterPageProgress(rows,{hasMore:true},1000),{status:'blocked',reason:'pagination_limit_remaining_unverified'});
});
test('a club badge is never filled as a player portrait and source-photo changes are proposals only',()=>{
 assert.equal(rosterEvidence(existing,{id:'player1',image:'https://media.goal-api.com/badges/teams/1.jpg'},context).patch.image_url,undefined);
 const result=rosterEvidence({...existing,image_url:'https://upload.wikimedia.org/manual.jpg'},{id:'player1',image:'https://media.goal-api.com/badges/players/123.jpg'},context);
 assert.equal(result.patch.image_url,undefined);assert.equal(result.photoCandidate,'https://media.goal-api.com/badges/players/123.jpg');
 assert.equal(maintenancePath({task_kind:'roster',payload:{goal_team_id:'team1'},cursor:Infinity}),null);
});
test('photo probes and provider paths cannot be redirected into private or arbitrary authenticated services',()=>{
 for(const image of ['https://127.0.0.1/photo','https://media.goal-api.com.evil.org/x','http://media.goal-api.com/a','https://user:secret@media.goal-api.com/a','https://ohcopmgolzyfxwfqmpmx.supabase.co/auth/v1/admin','https://ohcopmgolzyfxwfqmpmx.supabase.co/storage/v1/object/sign/player-images/x?token=secret'])assert.equal(providerPhotoUrl(image,context.project_url),null);
 assert.equal(maintenancePath({task_kind:'cache',payload:{path:'/fixtures/abc/lineups'}}),'/fixtures/abc/lineups');assert.equal(maintenancePath({task_kind:'cache',payload:{path:'/admin/keys'}}),null);
});
