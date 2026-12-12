-- Collector image candidates reach this RPC only after the publisher HEAD/OG
-- validation. Text repair and photo refresh have independent readiness checks.
-- No existing articles are changed by installing this function.
begin;
create or replace function public.ingest_news_candidate(p_club uuid,p_candidate jsonb,p_link_hash text,p_title_hash text)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare rid uuid;has_photo boolean;stored_source text;
begin
 if auth.role() is distinct from 'service_role' then raise exception 'Forbidden';end if;
 if coalesce(p_link_hash,'') !~ '^[a-f0-9]{64}$' or coalesce(p_title_hash,'') !~ '^[a-f0-9]{64}$'
  or length(coalesce(p_candidate->>'title','')) not between 8 and 300
  or coalesce(p_candidate->>'source_url','') !~ '^https?://' then raise exception 'Invalid candidate';end if;
 if not exists(select 1 from clubs where id=p_club and active) then raise exception 'Invalid club';end if;
 has_photo:=nullif(trim(p_candidate->>'image_candidate_url'),'') is not null;
 perform pg_advisory_xact_lock(hashtextextended('4545-news:'||p_club,0));
 select news_id into rid from news_import_keys where club_id=p_club and (link_hash=p_link_hash or title_hash=p_title_hash) limit 1;
 if found then
  if rid is not null then
   -- A shared title can deduplicate two different URLs. A photo from that other
   -- article must not be attributed to the stored article's URL.
   select source_url into stored_source from news_items where id=rid for update;
   if stored_source=p_candidate->>'source_url' then
    perform repair_news_content(rid,p_candidate);
    if has_photo then perform apply_news_source_preview(rid,p_candidate);end if;
   end if;
  end if;
  return false;
 end if;
 select id into rid from news_items where club_id=p_club and (source_url=p_candidate->>'source_url' or lower(trim(title))=lower(trim(p_candidate->>'title'))) limit 1;
 if rid is not null then
  insert into news_import_keys(club_id,link_hash,title_hash,news_id) values(p_club,p_link_hash,p_title_hash,rid);
  select source_url into stored_source from news_items where id=rid for update;
  if stored_source=p_candidate->>'source_url' then
   perform repair_news_content(rid,p_candidate);
   if has_photo then perform apply_news_source_preview(rid,p_candidate);end if;
  end if;
  return false;
 end if;
 insert into news_items(club_id,title,summary,source_name,source_url,source_kind,category,official,status,ai_group_key,content_kind)
 values(p_club,p_candidate->>'title',null,left(p_candidate->>'source_name',100),p_candidate->>'source_url','report','general',false,'pending','gdelt:'||p_link_hash,'source_excerpt') returning id into rid;
 perform repair_news_content(rid,p_candidate);
 if has_photo then perform apply_news_source_preview(rid,p_candidate);end if;
 insert into news_import_keys(club_id,link_hash,title_hash,news_id) values(p_club,p_link_hash,p_title_hash,rid);
 return true;
end$$;
revoke all on function public.ingest_news_candidate(uuid,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.ingest_news_candidate(uuid,jsonb,text,text) to service_role;
commit;
