-- A lineup/statistics/commentary 404 before kickoff means data may arrive later.
-- Enforce the retry window centrally, including existing deployed cache writers.
begin;
create table if not exists public.goal_missing_cache_backups_20261022 as
select * from public.football_cache where payload->>'_4545_denied'='404'
 and cache_key ~ '^/fixtures/[A-Za-z0-9_-]+/(lineups|statistics|commentary)(\?|$)';
alter table public.goal_missing_cache_backups_20261022 enable row level security;
revoke all on public.goal_missing_cache_backups_20261022 from public,anon,authenticated;
grant select on public.goal_missing_cache_backups_20261022 to service_role;
create or replace function public.limit_goal_missing_cache_expiry() returns trigger
language plpgsql set search_path=public,pg_temp as $$begin
 if new.payload->>'_4545_denied'='404' and new.updated_at is not null
 and new.cache_key ~ '^/fixtures/[A-Za-z0-9_-]+/(lineups|statistics|commentary)(\?|$)' then
  new.expires_at:=least(new.expires_at,new.updated_at+interval '15 minutes');
 end if;
 return new;
end$$;
drop trigger if exists goal_missing_cache_expiry on public.football_cache;
create trigger goal_missing_cache_expiry before insert or update on public.football_cache
for each row execute function public.limit_goal_missing_cache_expiry();
update public.football_cache set expires_at=updated_at+interval '15 minutes'
where payload->>'_4545_denied'='404' and cache_key ~ '^/fixtures/[A-Za-z0-9_-]+/(lineups|statistics|commentary)(\?|$)'
 and expires_at>updated_at+interval '15 minutes';
commit;
