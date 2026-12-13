begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('fan-video-parts','fan-video-parts',false,5000000,array['application/octet-stream']);
alter table public.fan_public_photos add column video_parts integer check(video_parts between 1 and 100),add column video_type text check(video_type in ('video/mp4','video/quicktime','video/webm'));
create function public.request_public_video(p_stadium uuid,p_caption text,p_parts int,p_type text) returns public.fan_public_photos language plpgsql security definer set search_path=public,pg_temp as $$
declare item fan_public_photos;
begin
 if p_parts is null or p_type is null then raise exception 'Video metadata required';end if;
 item:=request_public_photo(null,p_stadium,p_caption);
 update fan_public_photos set video_parts=p_parts,video_type=p_type,storage_path=replace(storage_path,'.jpg','.video') where id=item.id returning * into item;
 return item;
end$$;
revoke all on function public.request_public_video(uuid,text,int,text) from public,anon;
grant execute on function public.request_public_video(uuid,text,int,text) to authenticated;
create function public.video_part_access(path text,writing boolean) returns boolean language sql stable security definer set search_path=public,pg_temp as $$
select exists(select 1 from fan_public_photos p where p.storage_path=split_part(path,'/',1)||'/'||split_part(path,'/',2) and p.video_parts is not null and path=p.storage_path||'/'||split_part(path,'/',3) and split_part(path,'/',3) in(select generate_series(0,p.video_parts-1)::text) and case when writing then p.status='pending' and p.user_id=auth.uid() else p.status='approved' or p.user_id=auth.uid() or is_gallery_owner() end)
$$;
create policy video_read on storage.objects for select to anon,authenticated using(bucket_id='fan-video-parts' and public.video_part_access(name,false));
create policy video_read_guard on storage.objects as restrictive for select to anon,authenticated using(bucket_id<>'fan-video-parts' or public.video_part_access(name,false));
create policy video_insert on storage.objects for insert to authenticated with check(bucket_id='fan-video-parts' and public.video_part_access(name,true));
create policy video_insert_guard on storage.objects as restrictive for insert to anon,authenticated with check(bucket_id<>'fan-video-parts' or public.video_part_access(name,true));
create policy video_update_guard on storage.objects as restrictive for update to anon,authenticated using(bucket_id<>'fan-video-parts') with check(bucket_id<>'fan-video-parts');
create policy video_delete_guard on storage.objects as restrictive for delete to anon,authenticated using(bucket_id<>'fan-video-parts');
create function public.require_video_parts() returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if new.status='approved' and new.video_parts is not null and exists(select 1 from generate_series(0,new.video_parts-1) i where not exists(select 1 from storage.objects o where o.bucket_id='fan-video-parts' and o.name=new.storage_path||'/'||i)) then raise exception 'Video incomplete';end if;
 return new;
end$$;
create trigger video_complete before update of status on public.fan_public_photos for each row execute function public.require_video_parts();
commit;