-- New maintenance bookkeeping only. No old migration, deletion or roster reset.
begin;
create table if not exists public.football_maintenance_runs(
 id uuid primary key default gen_random_uuid(),kind text not null check(kind in('daily','monthly')),period_key text not null,
 local_date date not null,status text not null default 'running' check(status in('running','success','partial')),
 goal_requests integer not null default 0,goal_cap integer not null check(goal_cap between 1 and 150),
 inventory_before jsonb not null default '{}',inventory_after jsonb,started_at timestamptz not null default now(),finished_at timestamptz,
 unique(kind,period_key)
);
create table if not exists public.football_maintenance_tasks(
 id bigint generated always as identity primary key,run_id uuid not null references public.football_maintenance_runs(id),
 resource_key text not null,task_kind text not null check(task_kind in('roster','cache','photo')),club_id uuid,player_id uuid,payload jsonb not null,
 cursor integer not null default 0,attempts integer not null default 0,status text not null default 'pending' check(status in('pending','running','retry','done','failed','blocked')),
 available_at timestamptz not null default now(),lease_token uuid,lease_until timestamptz,result jsonb,updated_at timestamptz not null default now(),
 unique(run_id,resource_key)
);
create index if not exists football_maintenance_pending on public.football_maintenance_tasks(status,available_at);
create table if not exists public.football_maintenance_blocks(resource_key text primary key,reason text not null,blocked_until timestamptz not null);
create table if not exists public.football_maintenance_observations(
 id bigint generated always as identity primary key,run_id uuid not null references public.football_maintenance_runs(id),task_id bigint not null references public.football_maintenance_tasks(id),
 player_id uuid,club_id uuid,kind text not null,status text not null,detail jsonb not null default '{}',checked_at timestamptz not null default now()
);
alter table public.players add column if not exists roster_verified_at timestamptz;
alter table public.players add column if not exists roster_verified_season text;
alter table public.players add column if not exists roster_source_url text;
alter table public.players add column if not exists image_last_checked_at timestamptz;
alter table public.players add column if not exists image_last_check_status text;
alter table public.football_maintenance_runs enable row level security;
alter table public.football_maintenance_tasks enable row level security;
alter table public.football_maintenance_blocks enable row level security;
alter table public.football_maintenance_observations enable row level security;
revoke all on public.football_maintenance_runs,public.football_maintenance_tasks,public.football_maintenance_blocks,public.football_maintenance_observations from anon,authenticated;
grant all on public.football_maintenance_runs,public.football_maintenance_tasks,public.football_maintenance_blocks,public.football_maintenance_observations to service_role;
grant usage,select on sequence public.football_maintenance_tasks_id_seq,public.football_maintenance_observations_id_seq to service_role;

create or replace function public.authorize_football_maintenance() returns boolean language sql stable security definer set search_path=public,pg_temp as $$select auth.role()='service_role'$$;
revoke all on function public.authorize_football_maintenance() from public,anon,authenticated;
grant execute on function public.authorize_football_maintenance() to service_role;

create or replace function public.apply_maintenance_player_patch(p_task bigint,p_lease uuid,p_player uuid,p_before jsonb,p_after jsonb,p_detail jsonb) returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare t football_maintenance_tasks;old_player players;new_player players;fields text[];field text;before_values jsonb:='{}';after_values jsonb:='{}';detail jsonb;conflict boolean:=false;source_manual boolean;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 select * into t from football_maintenance_tasks where id=p_task and lease_token=p_lease and status='running' and task_kind='roster' and lease_until>now() for update;if not found then raise exception 'Invalid task lease';end if;
 if jsonb_typeof(p_before) is distinct from 'object' or jsonb_typeof(p_after) is distinct from 'object' or jsonb_typeof(p_detail) is distinct from 'object' or length(p_detail::text)>10000 then raise exception 'Invalid maintenance patch';end if;
 select array_agg(value order by value) into fields from jsonb_object_keys(p_after) as keys(value);
 if coalesce(cardinality(fields),0)=0 or not fields<@array['image_url','image_source_url','image_credit','birth_date','nationality','number','roster_verified_at','roster_verified_season','roster_source_url']::text[] then raise exception 'Invalid maintenance fields';end if;
 if fields is distinct from (select array_agg(value order by value) from jsonb_object_keys(p_before) as keys(value)) then raise exception 'Invalid before snapshot';end if;
 select * into old_player from players where id=p_player and club_id=t.club_id for update;if not found then raise exception 'Player scope changed';end if;
 foreach field in array fields loop
  before_values:=before_values||jsonb_build_object(field,to_jsonb(old_player)->field);
  if to_jsonb(old_player)->field is distinct from p_before->field then conflict:=true;end if;
  if field in('image_url','birth_date','nationality','number') and (to_jsonb(old_player)->field) is distinct from 'null'::jsonb and (to_jsonb(old_player)->>field)<>'' then conflict:=true;end if;
 end loop;
 source_manual:=nullif(old_player.roster_source_url,'') is not null and old_player.roster_source_url !~ '^https://api\.goal-api\.com/v1/teams/';
 if fields&&array['roster_verified_at','roster_verified_season','roster_source_url']::text[] and (source_manual or coalesce((p_detail->>'current_roster_evidence')::boolean,false) is not true) then raise exception 'Roster evidence required';end if;
 if p_after ? 'image_url' and coalesce(p_after->>'image_url','') !~ '^https://media\.goal-api\.com/badges/players/' then raise exception 'Invalid provider photo';end if;
 if (fields&&array['image_source_url','image_credit']::text[]) and not p_after ? 'image_url' then raise exception 'Image evidence required';end if;
 detail:=p_detail-'before'-'after'-'changed_fields'-'change_status';
 if conflict then
  insert into football_maintenance_observations(run_id,task_id,player_id,club_id,kind,status,detail) values(t.run_id,t.id,p_player,t.club_id,'roster_change','skipped_concurrent_edit',detail||jsonb_build_object('change_status','skipped_concurrent_edit','proposed_after',p_after,'before','{}'::jsonb,'after','{}'::jsonb,'changed_fields','[]'::jsonb));
  return jsonb_build_object('saved',false,'change_status','skipped_concurrent_edit');
 end if;
 new_player:=jsonb_populate_record(old_player,p_after);
 update players set image_url=new_player.image_url,image_source_url=new_player.image_source_url,image_credit=new_player.image_credit,birth_date=new_player.birth_date,nationality=new_player.nationality,number=new_player.number,roster_verified_at=new_player.roster_verified_at,roster_verified_season=new_player.roster_verified_season,roster_source_url=new_player.roster_source_url where id=p_player returning * into new_player;
 foreach field in array fields loop after_values:=after_values||jsonb_build_object(field,to_jsonb(new_player)->field);end loop;
 insert into football_maintenance_observations(run_id,task_id,player_id,club_id,kind,status,detail) values(t.run_id,t.id,p_player,t.club_id,'roster_change','saved',detail||jsonb_build_object('change_status','saved','proposed_after',p_after,'before',before_values,'after',after_values,'changed_fields',to_jsonb(fields)));
 return jsonb_build_object('saved',true,'change_status','saved');
end$$;
revoke all on function public.apply_maintenance_player_patch(bigint,uuid,uuid,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.apply_maintenance_player_patch(bigint,uuid,uuid,jsonb,jsonb,jsonb) to service_role;

create or replace function public.maintenance_cache_has_data(p_kind text,p_payload jsonb) returns boolean language sql immutable set search_path=public,pg_temp as $$
 select p_payload is not null and not p_payload ? '_4545_denied' and case p_kind
 when 'lineups' then jsonb_path_exists(p_payload,'$.**.startingLineups[*]') or jsonb_path_exists(p_payload,'$.**.starting_lineups[*]')
 when 'statistics' then case when jsonb_typeof(p_payload)='array' then jsonb_array_length(p_payload)>0 else jsonb_path_exists(p_payload,'$.**.fullTime[*]') end
 when 'commentary' then case when jsonb_typeof(p_payload)='array' then jsonb_array_length(p_payload)>0 else jsonb_path_exists(p_payload,'$.**.text') end
 else false end;
$$;
revoke all on function public.maintenance_cache_has_data(text,jsonb) from public,anon,authenticated;grant execute on function public.maintenance_cache_has_data(text,jsonb) to service_role;

create or replace function public.football_missing_inventory() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare local_clock timestamp:=timezone('Asia/Jerusalem',now());season_start integer;season_key text;
begin
 if auth.role() is distinct from 'service_role' and not coalesce(public.has_permission('owner.override'),false) then raise exception 'Forbidden';end if;
 season_start:=extract(year from local_clock)::integer-case when extract(month from local_clock)<7 then 1 else 0 end;season_key:=season_start||'/'||(season_start+1);
 return jsonb_build_object('checked_at',now(),'counts',jsonb_build_object(
 'player_photos',(select count(*) from players where active and nullif(image_url,'') is null),
 'player_birthdates',(select count(*) from players where active and birth_date is null),
 'player_hebrew_unverified',(select count(*) from players where active and (not coalesce(name_he_verified,false) or nullif(name_he,'') is null)),
 'player_provider_ids',(select count(*) from players where active and coalesce(goal_player_id,goal_api_id) is null),
 'current_roster_unverified',(select count(*) from players where active and (roster_verified_at is null or roster_verified_season is distinct from season_key)),
 'clubs_without_players',(select count(*) from clubs c where active and not exists(select 1 from players p where p.club_id=c.id and p.active)),
 'club_history',(select count(*) from clubs where active and nullif(heritage_summary,'') is null),
 'club_trophies_unrecorded',(select count(*) from clubs c where active and not exists(select 1 from club_trophies t where t.club_id=c.id)),
 'stadium_photos',(select count(*) from stadiums where nullif(exterior_image_url,'') is null),
 'stadium_maps',(select count(*) from stadiums where nullif(seating_map_url,'') is null),
 'recent_match_timeline',(select count(*) from matches m where kickoff>now()-interval '3 days' and kickoff<now() and status in('live','finished') and not exists(select 1 from match_events e where e.match_id=m.id)),
 'finished_match_scores',(select count(*) from matches where status='finished' and (home_score is null or away_score is null)),
 'recent_match_lineups',(select count(*) from matches m where kickoff>now()-interval '3 days' and kickoff<now()+interval '90 minutes' and goal_fixture_id is not null and not exists(select 1 from football_cache c where c.cache_key='/fixtures/'||m.goal_fixture_id||'/lineups' and maintenance_cache_has_data('lineups',c.payload))),
 'recent_match_statistics',(select count(*) from matches m where kickoff>now()-interval '3 days' and kickoff<now() and goal_fixture_id is not null and not exists(select 1 from football_cache c where c.cache_key='/fixtures/'||m.goal_fixture_id||'/statistics' and maintenance_cache_has_data('statistics',c.payload)))
 ),'manual_or_source_required',jsonb_build_array('verified Hebrew identities beyond exact provider IDs','licensed stadium photographs and official seating allocations','medical reports with verified source','club history and trophies without official evidence','historical match timelines not supplied by the provider','current roster membership when provider season is absent'),'note','Missing data is retained as missing; a completed attempt does not imply full coverage or a verified current roster.');
end$$;
revoke all on function public.football_missing_inventory() from public,anon;
grant execute on function public.football_missing_inventory() to authenticated,service_role;

create or replace function public.claim_football_maintenance() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare local_clock timestamp:=timezone('Asia/Jerusalem',now());r record;batch jsonb;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 perform pg_advisory_xact_lock(hashtextextended('4545-maintenance-tick',0));
 if extract(hour from local_clock)>=10 then
  insert into football_maintenance_runs(kind,period_key,local_date,goal_cap,inventory_before) values('daily',local_clock::date::text,local_clock::date,60,football_missing_inventory()) on conflict(kind,period_key) do nothing;
  insert into football_maintenance_runs(kind,period_key,local_date,goal_cap,inventory_before) values('monthly',to_char(local_clock,'YYYY-MM'),local_clock::date,90,football_missing_inventory()) on conflict(kind,period_key) do nothing;
 end if;
 for r in select * from football_maintenance_runs where status='running' loop
  if (r.kind='daily' and r.local_date<local_clock::date) or (r.kind='monthly' and r.started_at<now()-interval '7 days') then
   update football_maintenance_tasks set status='blocked',result=jsonb_build_object('reason',case when r.kind='daily' then 'next_daily_inventory' else 'run_time_limit' end),lease_token=null,lease_until=null,updated_at=now() where run_id=r.id and status in('pending','running','retry');
  else
   -- Monthly observes all connected clubs. Daily attempts stable missing fields.
   insert into football_maintenance_tasks(run_id,resource_key,task_kind,club_id,payload)
   select r.id,'roster:'||c.id,'roster',c.id,jsonb_build_object('goal_team_id',c.goal_team_id,'goal_api_id',c.goal_api_id)
   from clubs c where active and c.goal_team_id ~ '^[a-zA-Z0-9_-]+$' and (r.kind='monthly' or not exists(select 1 from players p where p.club_id=c.id and p.active) or exists(select 1 from players p where p.club_id=c.id and p.active and (nullif(p.image_url,'') is null or p.birth_date is null or nullif(p.nationality,'') is null))) on conflict(run_id,resource_key) do nothing;
   if r.kind='daily' then
    insert into football_maintenance_tasks(run_id,resource_key,task_kind,payload)
    select r.id,'goal:/fixtures/'||m.goal_fixture_id||'/'||k.kind,'cache',jsonb_build_object('path','/fixtures/'||m.goal_fixture_id||'/'||k.kind)
    from (select * from matches where kickoff>now()-interval '3 days' and kickoff<now()+interval '90 minutes' and status in('live','finished','scheduled') and goal_fixture_id ~ '^[a-zA-Z0-9_-]+$' order by kickoff desc limit 12)m cross join(values('lineups'),('statistics'),('commentary'))k(kind)
    where (k.kind='lineups' or m.kickoff<now()) and not exists(select 1 from football_cache c where c.cache_key='/fixtures/'||m.goal_fixture_id||'/'||k.kind and maintenance_cache_has_data(k.kind,c.payload)) on conflict(run_id,resource_key) do nothing;
   else
    insert into football_maintenance_tasks(run_id,resource_key,task_kind,club_id,player_id,payload)
    select r.id,'photo:'||p.id,'photo',p.club_id,p.id,jsonb_build_object('url',p.image_url) from players p where active and nullif(p.image_url,'') is not null order by p.id limit 5000 on conflict(run_id,resource_key) do nothing;
   end if;
  end if;
 end loop;
 update football_maintenance_tasks t set status=case when t.attempts>=3 and r.kind='daily' then 'failed' else 'retry' end,
 attempts=case when t.attempts>=3 and r.kind='monthly' then 0 else t.attempts end,
 available_at=case when t.attempts>=3 and r.kind='monthly' then ((timezone('Asia/Jerusalem',now())::date+1)+time '10:00') at time zone 'Asia/Jerusalem' else now()+interval '10 minutes' end,
 lease_token=null,lease_until=null,updated_at=now() from football_maintenance_runs r where t.run_id=r.id and t.status='running' and t.lease_until<now();
 update football_maintenance_tasks t set status='blocked',result=jsonb_build_object('reason',b.reason),updated_at=now() from football_maintenance_blocks b where t.resource_key=b.resource_key and b.blocked_until>now() and t.status in('pending','retry');
 with eligible as(
  select t.id,row_number() over(partition by (t.task_kind='photo') order by r.kind,t.id) as position,t.task_kind
  from football_maintenance_tasks t join football_maintenance_runs r on r.id=t.run_id where r.status='running' and t.status in('pending','retry') and t.available_at<=now() and t.attempts<3
 ),claimed as(
  update football_maintenance_tasks t set status='running',attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes',updated_at=now()
  from eligible e where t.id=e.id and e.position<=case when e.task_kind='photo' then 16 else 3 end returning t.*
 )select coalesce(jsonb_agg(to_jsonb(claimed)),'[]'::jsonb) into batch from claimed;
 return batch;
end$$;
revoke all on function public.claim_football_maintenance() from public,anon,authenticated;grant execute on function public.claim_football_maintenance() to service_role;

create or replace function public.claim_maintenance_goal(p_task bigint,p_lease uuid,p_path text) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare r football_maintenance_runs;t football_maintenance_tasks;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 select * into t from football_maintenance_tasks where id=p_task and lease_token=p_lease and status='running' and lease_until>now() for update;if not found then return false;end if;
 select * into r from football_maintenance_runs where id=t.run_id for update;
 if r.status<>'running' or r.goal_requests>=r.goal_cap then return false;end if;
 if not public.claim_goal_path(p_path) then return false;end if;
 update football_maintenance_runs set goal_requests=goal_requests+1 where id=r.id;return true;
end$$;
revoke all on function public.claim_maintenance_goal(bigint,uuid,text) from public,anon,authenticated;grant execute on function public.claim_maintenance_goal(bigint,uuid,text) to service_role;

create or replace function public.finish_football_maintenance_task(p_task bigint,p_lease uuid,p_status text,p_result jsonb default '{}',p_next_offset integer default null) returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare t football_maintenance_tasks;monthly_retry boolean;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 select * into t from football_maintenance_tasks where id=p_task and lease_token=p_lease and status='running' for update;if not found then return false;end if;
 if p_status not in('done','retry','blocked','continue') or length(p_result::text)>10000 then raise exception 'Invalid task result';end if;
 if p_status='continue' and (p_next_offset is null or p_next_offset<=t.cursor or p_next_offset>1000) then raise exception 'Invalid cursor';end if;
 monthly_retry:=p_status='retry' and t.attempts>=3 and exists(select 1 from football_maintenance_runs where id=t.run_id and kind='monthly');
 update football_maintenance_tasks set status=case when p_status='continue' then 'pending' when p_status='retry' and attempts>=3 and not monthly_retry then 'failed' else p_status end,
 attempts=case when p_status='continue' or monthly_retry then 0 else attempts end,cursor=coalesce(p_next_offset,cursor),result=p_result,
 available_at=case when monthly_retry then ((timezone('Asia/Jerusalem',now())::date+1)+time '10:00') at time zone 'Asia/Jerusalem' else now()+interval '10 minutes' end,
 lease_token=null,lease_until=null,updated_at=now() where id=t.id;
 return true;
end$$;
revoke all on function public.finish_football_maintenance_task(bigint,uuid,text,jsonb,integer) from public,anon,authenticated;grant execute on function public.finish_football_maintenance_task(bigint,uuid,text,jsonb,integer) to service_role;

create or replace function public.finish_football_maintenance_runs() returns void language plpgsql security definer set search_path=public,pg_temp as $$begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 update football_maintenance_runs r set status=case when exists(select 1 from football_maintenance_tasks t where t.run_id=r.id and t.status in('failed','blocked')) then 'partial' else 'success' end,finished_at=now(),inventory_after=football_missing_inventory()
 where r.status='running' and not exists(select 1 from football_maintenance_tasks t where t.run_id=r.id and t.status in('pending','running','retry'));
end$$;
revoke all on function public.finish_football_maintenance_runs() from public,anon,authenticated;grant execute on function public.finish_football_maintenance_runs() to service_role;

create or replace function public.admin_football_maintenance() returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$begin
 if auth.uid() is null or not public.has_permission('owner.override') then raise exception 'Forbidden';end if;
 return jsonb_build_object('schedule_timezone','Asia/Jerusalem','daily_hour',10,'monthly_day',1,'inventory',football_missing_inventory(),
 'scheduler',jsonb_build_object('configured',exists(select 1 from cron.job where jobname='4545-data-maintenance'),'active',exists(select 1 from cron.job where jobname='4545-data-maintenance' and active),'last_tick',(select max(d.start_time) from cron.job_run_details d join cron.job j on j.jobid=d.jobid where j.jobname='4545-data-maintenance')),
 'blocks',coalesce((select jsonb_agg(to_jsonb(b)) from(select reason,blocked_until,count(*) as resources from football_maintenance_blocks where blocked_until>now() group by reason,blocked_until order by blocked_until desc limit 20)b),'[]'::jsonb),
 'changes',coalesce((select jsonb_agg(to_jsonb(c)) from(select o.id,o.player_id,coalesce(p.name_he,p.name) as player_name,o.status,o.checked_at,o.detail from football_maintenance_observations o left join players p on p.id=o.player_id where o.kind='roster_change' order by o.id desc limit 20)c),'[]'::jsonb),
 'runs',coalesce((select jsonb_agg(to_jsonb(q)) from(select r.*,(select count(*) from football_maintenance_tasks t where t.run_id=r.id) as tasks,(select count(*) from football_maintenance_tasks t where t.run_id=r.id and t.status='done') as done,(select count(*) from football_maintenance_tasks t where t.run_id=r.id and t.status in('failed','blocked')) as blocked,(select count(*) from football_maintenance_tasks t where t.run_id=r.id and t.status in('pending','retry','running')) as remaining,(select coalesce(jsonb_object_agg(reason,amount),'{}'::jsonb) from(select coalesce(t.result->>'reason','not_classified') as reason,count(*) as amount from football_maintenance_tasks t where t.run_id=r.id and t.status in('failed','blocked','retry') group by coalesce(t.result->>'reason','not_classified'))reasons) as reasons from football_maintenance_runs r order by started_at desc limit 14)q),'[]'::jsonb));
end$$;
revoke all on function public.admin_football_maintenance() from public,anon;grant execute on function public.admin_football_maintenance() to authenticated;

-- Start at 10:00 Israel, with catch-up after outages or the first deployment.
-- Daily/monthly keys prevent duplicate runs. No open personal PC is required.
do $$declare job bigint;begin
 if not exists(select 1 from vault.secrets where name='4545_push_service_role') then raise exception 'Existing scheduler credential missing';end if;
 select jobid into job from cron.job where jobname='4545-data-maintenance';if job is not null then perform cron.unschedule(job);end if;
 perform cron.schedule('4545-data-maintenance','*/10 * * * *',$job$select net.http_post(url:='https://ohcopmgolzyfxwfqmpmx.supabase.co/functions/v1/data-maintenance',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select decrypted_secret from vault.decrypted_secrets where name='4545_push_service_role')),body:='{}'::jsonb,timeout_milliseconds:=55000);$job$);
end$$;
commit;
