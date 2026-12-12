begin;
do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); sid uuid:=gen_random_uuid(); t uuid; m bigint; club uuid;
begin
 insert into auth.users(id) values(a),(b);
 insert into auth.sessions(id,user_id,created_at,updated_at) values(sid,a,now(),now());
 insert into public.profiles(id,username,display_name) values(a,'qa'||left(a::text,8),'QA'),(b,'qa'||left(b::text,8),'QA');
 select id into strict club from public.clubs limit 1;
 insert into public.chat_messages(author_id,club_id,body) values(a,club,'qa') returning id into m;
 insert into public.chat_messages(author_id,club_id,body,reply_to) values(b,club,'qa reply',m);
 insert into public.fan_public_photos(user_id,storage_path) values(a,a::text||'/test.jpg');
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'session_id',sid,'role','authenticated')::text,true);
 t:=public.begin_my_removal();
 if public.my_removal_confirmed() then raise exception 'early confirmation';end if;
 begin perform public.finish_my_removal(t);raise exception 'bypass';exception when others then if sqlerrm<>'Confirm deletion' then raise;end if;end;
 perform public.my_removal_files(t,'מחיקה');
 begin perform public.finish_my_removal(gen_random_uuid());raise exception 'bad token';exception when others then if sqlerrm<>'Invalid confirmation' then raise;end if;end;
 perform public.finish_my_removal(t);
 if exists(select from auth.users where id=a) or exists(select from public.profiles where id=a)
 or exists(select from public.fan_public_photos where user_id=a) or exists(select from public.chat_messages where author_id=a)
 or not exists(select from public.chat_messages where author_id=b and reply_to is null)
 or not exists(select from auth.users where id=b) then raise exception 'incomplete';end if;
end $test$;
rollback;