begin;
set local request.jwt.claim.role='service_role';
do $test$
declare uid uuid; k text:=gen_random_uuid()::text; got text[];
begin
 select id into strict uid from public.profiles limit 1;
 update public.profiles set notification_prefs='{"push_enabled":true,"quiet_enabled":false}' where id=uid;
 insert into public.notification_inbox(user_id,event_key,title,body,url,kind,created_at) values(uid,k||'old','test','test','/','goals',clock_timestamp());
 insert into public.push_subscriptions(endpoint,user_id,subscription) values('https://example.invalid/'||k,uid,'{}');
 if not exists(select from public.notification_inbox where event_key=k||'old' and push_suppression_reason='before_activation') then raise exception 'registration failed';end if;
 update public.profiles set notification_prefs='{"push_enabled":false}' where id=uid;
 insert into public.notification_inbox(user_id,event_key,title,body,url,kind,created_at) values(uid,k||'off','test','test','/','goals',clock_timestamp());
 update public.profiles set notification_prefs='{"push_enabled":true,"quiet_enabled":false}' where id=uid;
 insert into public.notification_inbox(user_id,event_key,title,body,url,kind,created_at) values(uid,k||'fresh','test','test','/','goals',clock_timestamp());
 select array_agg(event_key) into got from public.claim_push_notifications(100) where event_key like k||'%';
 if got is distinct from array[k||'fresh'] or (select count(*) from public.notification_inbox where event_key like k||'%')<>3 then raise exception 'queue failed %',got;end if;
end $test$;
rollback;
select 'passed' as activation_test;