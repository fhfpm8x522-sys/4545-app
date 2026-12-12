begin;
create table if not exists public.account_removal_confirmations (
 user_id uuid primary key references auth.users(id) on delete cascade,
 token uuid not null, session_id text not null, expires_at timestamptz not null,
 confirmed boolean not null default false
);
alter table public.account_removal_confirmations enable row level security;
revoke all on public.account_removal_confirmations from public,anon,authenticated;

create or replace function public.begin_my_removal() returns uuid
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare challenge uuid:=gen_random_uuid(); sid text:=auth.jwt()->>'session_id';
begin
 if auth.uid() is null or sid is null or not exists(select from auth.sessions where id=sid::uuid and user_id=auth.uid()) then raise exception 'Sign in again'; end if;
 insert into public.account_removal_confirmations values(auth.uid(),challenge,sid,now()+interval '10 minutes',false)
 on conflict(user_id) do update set token=excluded.token,session_id=excluded.session_id,expires_at=excluded.expires_at,confirmed=false;
 return challenge;
end$$;

create or replace function public.my_removal_files(p_token uuid,p_confirmation text)
returns table(bucket text,path text) language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare uid uuid:=auth.uid();
begin
 if p_confirmation is distinct from 'מחיקה' then raise exception 'Confirm deletion';end if;
 update public.account_removal_confirmations set confirmed=true
 where user_id=uid and token=p_token and expires_at>now() and session_id=auth.jwt()->>'session_id'
 and exists(select from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=uid);
 if not found then raise exception 'Confirmation expired';end if;
 return query select o.bucket_id,o.name from storage.objects o where o.bucket_id in ('fan-public-albums','fan-match-albums')
 and split_part(o.name,'/',1)=uid::text limit 100;
end$$;

create or replace function public.my_removal_confirmed() returns boolean
language sql stable security definer set search_path=pg_catalog,pg_temp as $$
 select exists(select from public.account_removal_confirmations where user_id=auth.uid() and confirmed
 and expires_at>now() and session_id=auth.jwt()->>'session_id')
$$;
alter policy "public album delete boundary" on storage.objects using(
 bucket_id<>'fan-public-albums' or (split_part(name,'/',1)=auth.uid()::text and public.my_removal_confirmed()));
create policy "remove own gallery during account removal" on storage.objects for delete to authenticated
 using(bucket_id='fan-public-albums' and split_part(name,'/',1)=auth.uid()::text and public.my_removal_confirmed());

create or replace function public.finish_my_removal(p_token uuid) returns boolean
language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
declare uid uuid:=auth.uid();
begin
 if not public.my_removal_confirmed() or not exists(select from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=uid) then raise exception 'Confirm deletion';end if;
 delete from public.account_removal_confirmations where user_id=uid and token=p_token and confirmed and session_id=auth.jwt()->>'session_id';
 if not found then raise exception 'Invalid confirmation';end if;
 if exists(select from storage.objects o where (o.bucket_id in ('fan-public-albums','fan-match-albums') and split_part(o.name,'/',1)=uid::text) or o.owner_id=uid::text) then raise exception 'Files remain';end if;
 update public.chat_messages set reply_to=null where reply_to in (select id from public.chat_messages where author_id=uid);
 delete from public.moderation_cases where user_id=uid or message_id in (select id from public.chat_messages where author_id=uid);
 update public.moderation_cases set moderator_id=null where moderator_id=uid;
 delete from public.fan_public_photos where user_id=uid;
 update public.fan_public_photos set approved_by=null where approved_by=uid;
 update public.app_settings set updated_by=null where updated_by=uid;
 update public.match_stadium_seating set updated_by=null where updated_by=uid;
 update public.chants set created_by=null where created_by=uid;
 update public.news_items set approved_by=case when approved_by=uid then null else approved_by end,
 created_by=case when created_by=uid then null else created_by end where created_by=uid or approved_by=uid;
 update public.audit_log set actor_id=case when actor_id=uid then null else actor_id end,
 entity_id=case when entity_id::text=uid::text then null else entity_id end,before_data=case when entity_id::text=uid::text or before_data::text like '%'||uid::text||'%' then null else before_data end,
 after_data=case when entity_id::text=uid::text or after_data::text like '%'||uid::text||'%' then null else after_data end
 where actor_id=uid or entity_id::text=uid::text or before_data::text like '%'||uid::text||'%' or after_data::text like '%'||uid::text||'%';
 delete from auth.users where id=uid;
 if not found then raise exception 'Account unavailable';end if;
 return true;
end$$;
revoke all on function public.begin_my_removal(),public.my_removal_files(uuid,text),public.finish_my_removal(uuid),public.my_removal_confirmed() from public,anon;
grant execute on function public.begin_my_removal(),public.my_removal_files(uuid,text),public.finish_my_removal(uuid),public.my_removal_confirmed() to authenticated;
grant execute on function public.my_removal_confirmed() to anon;
commit;