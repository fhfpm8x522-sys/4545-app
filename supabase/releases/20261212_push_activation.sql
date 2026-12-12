begin;
create or replace function public.push_activation_boundary() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid;
begin
 if tg_table_name='profiles' then
  if not fan_pref_bool(new.notification_prefs,'push_enabled',false)
     or fan_pref_bool(old.notification_prefs,'push_enabled',false) then return new; end if;
  uid:=new.id;
 else
  uid:=new.user_id;
  if tg_op='UPDATE' and old.user_id=new.user_id and old.subscription=new.subscription then
   new.created_at:=old.created_at;
   return new;
  end if;
  if tg_when='BEFORE' then new.created_at:=clock_timestamp(); return new; end if;
 end if;
 update public.notification_inbox set push_suppressed_at=clock_timestamp(),push_suppression_reason='before_activation'
 where user_id=uid and push_sent_at is null and push_suppressed_at is null and created_at<=clock_timestamp();
 return new;
end$$;
revoke all on function public.push_activation_boundary() from public,anon,authenticated;
create or replace trigger push_device_boundary before insert or update on public.push_subscriptions for each row execute function public.push_activation_boundary();
create or replace trigger push_device_registered after insert or update on public.push_subscriptions for each row execute function public.push_activation_boundary();
create or replace trigger push_profile_boundary after update of notification_prefs on public.profiles for each row execute function public.push_activation_boundary();
do $patch$
declare f text:=pg_get_functiondef('public.claim_push_notifications(integer)'::regprocedure);
begin
 if strpos(f,'s.created_at < i.created_at')=0 then
  if strpos(f,'s.user_id=i.user_id)')=0 then raise exception 'Unknown queue definition';end if;
  execute replace(f,'s.user_id=i.user_id)','s.user_id=i.user_id and s.created_at < i.created_at)');
 end if;
end $patch$;
commit;
select count(*) as active_boundaries from pg_trigger where tgname in ('push_device_registered','push_device_boundary','push_profile_boundary') and tgenabled='O';