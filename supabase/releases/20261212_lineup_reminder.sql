begin;
alter table public.fan_match_alerts add column if not exists reminder_lineup boolean not null default false;
create or replace function public.queue_match_reminders() returns int language plpgsql security definer set search_path=public,pg_temp as $$
declare n int;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 insert into notification_inbox(user_id,event_key,title,body,url,kind,push_suppressed_at,push_suppression_reason)
 select a.user_id,case when early then 'lineup-deadline:' else 'reminder:' end||m.id,
 case when early then 'ניחוש ההרכב ננעל בקרוב' else 'עוד שעה מתחילים ⚽' end,
 coalesce(m.home_name,'בית')||' — '||coalesce(m.away_name,'חוץ')||
 case when early then ' | נעילה ב־'||to_char((m.kickoff-interval '2 hours') at time zone 'Asia/Jerusalem','HH24:MI')||' שעון ישראל' else '' end,
 '/match/'||m.id,'reminder',case when fan_quiet_now(p.notification_prefs) then now() end,case when fan_quiet_now(p.notification_prefs) then 'quiet_hours' end
 from fan_match_alerts a join matches m on m.id=a.match_id join profiles p on p.id=a.user_id
 cross join lateral (select m.kickoff>now()+interval '130 minutes' as early) x
 where m.status='scheduled' and fan_pref_bool(p.notification_prefs,'in_app_enabled')
 and ((a.reminder_hour and m.kickoff>now()+interval '55 minutes' and m.kickoff<=now()+interval '1 hour')
 or (a.reminder_lineup and early and m.kickoff<=now()+interval '135 minutes'
 and not exists(select from fan_guesses g where g.user_id=a.user_id and g.match_id=m.id and g.kind='lineup')
 and not exists(select from fan_guess_facts f where f.match_id=m.id and f.facts ?| array['lineup_home','lineup_away'])
 and not exists(select from football_cache c where c.cache_key='/fixtures/'||coalesce(m.goal_fixture_id,m.goal_fixture_api_id)||'/lineups' and (c.payload #> '{home,startingLineups,0}' is not null or c.payload #> '{away,startingLineups,0}' is not null or c.payload #> '{startingLineups,0}' is not null))))
 on conflict(user_id,event_key) do nothing;
 get diagnostics n=row_count;return n;
end$$;
commit;
select strpos(pg_get_functiondef('public.queue_match_reminders()'::regprocedure),'lineup-deadline:')>0 as installed;