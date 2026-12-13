begin;
create or replace function public.remove_chat_message(p_id bigint) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 update chat_messages c set removed_at=now() where id=p_id and removed_at is null and auth.uid() is not null and
 (case when c.match_id is null then has_club_scope(c.club_id) else exists(select 1 from matches m where m.id=c.match_id and (has_club_scope(m.home_club_id) or has_club_scope(m.away_club_id))) end);
 if not found then raise exception 'Forbidden or removed';end if;
end$$;
create table if not exists public.match_buzz_hidden(match_id uuid references public.matches on delete cascade, article text, primary key(match_id,article));
alter table public.match_buzz_hidden enable row level security;
revoke all on public.match_buzz_hidden from authenticated,anon;
create or replace function public.hide_match_buzz(p_match uuid,p_news uuid) returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if not exists(select 1 from matches m join staff_memberships sm on sm.user_id=auth.uid() and sm.suspended_at is null join roles r on r.id=sm.role_id where m.id=p_match and (r.key in('owner','super_admin') or (exists(select 1 from staff_club_scopes sc where sc.membership_id=sm.id and sc.club_id in(m.home_club_id,m.away_club_id)) and (r.key='club_manager' or exists(select 1 from role_permissions rp join permissions p on p.id=rp.permission_id where rp.role_id=sm.role_id and p.key='news.review'))))) then raise exception 'Forbidden';end if;
 insert into match_buzz_hidden select p_match,coalesce(nullif(source_url,''),id::text) from news_items where id=p_news and status='published' on conflict do nothing;
end$$;
create or replace function public.buzz_key(t text) returns text language sql immutable as $$
 select replace(replace(replace(regexp_replace(lower(coalesce(t,'')),'[^א-תa-z0-9]','','g'),'בארשבע','בש'),'תלאביב','תא'),'פתחתקווה','פת')
$$;
create or replace function public.match_buzz(p_match uuid) returns table(id uuid,title text,source_name text,published_at timestamptz) language sql stable security definer set search_path=public,pg_temp as $$
 with items as (
 select n.*,coalesce(nullif(n.source_url,''),n.id::text) url_key,buzz_key(n.title||' '||coalesce(n.summary,'')||' '||coalesce(n.body,'')) match_text,m.home_name hn,m.away_name an,m.home_club_id h,m.away_club_id a
 from news_items n join matches m on m.id=p_match where n.status='published' and coalesce(n.published_at,n.created_at) between m.kickoff-interval '7 days' and least(now(),m.kickoff+interval '3 days')
 ), grouped as (select i.*,bool_or(club_id=h or strpos(match_text,nullif(buzz_key(hn),''))>0) over(partition by url_key) home_hit,bool_or(club_id=a or strpos(match_text,nullif(buzz_key(an),''))>0) over(partition by url_key) away_hit from items i)
 select distinct on (g.url_key) g.id,g.title,g.source_name,g.published_at from grouped g where home_hit and away_hit and not exists(select 1 from match_buzz_hidden b where b.match_id=p_match and b.article=g.url_key) order by g.url_key,g.published_at desc,g.id
$$;
create or replace function public.ranked_match_motm(p_match_id uuid) returns table(id uuid,name text,image_url text,votes bigint,rating numeric) language sql stable security definer set search_path=public,pg_temp as $$
 with fixture as (select m.*, '/fixtures/'||coalesce(m.goal_fixture_id,m.goal_fixture_api_id)||'/' prefix from matches m where m.id=p_match_id and auth.uid() is not null),
 eligible as (select * from fixture f where f.status='finished' or (f.status='live' and (exists(select 1 from match_events e where e.match_id=f.id and e.minute>=80) or exists(select 1 from football_cache c cross join lateral jsonb_path_query(c.payload,'$.**.time') t where c.cache_key=f.prefix||'commentary' and (t#>>'{}') ~ '^(8[0-9]|9[0-9]|1[01][0-9]|120)(:|$)')))),
 raw as (select x,coalesce(nullif(x->>'rating',''),x->>'playerRating',x->>'lineupRating') score from eligible f join football_cache c on c.cache_key in(f.prefix||'lineups',f.prefix||'statistics') cross join lateral jsonb_path_query(c.payload,'$.** ? (@.playerId != null || @.playerKey != null)') x),
 rated as (select p.id,max(case when score ~ '^[0-9]{1,2}([.][0-9]+)?$' then score::numeric end) r from raw join players p on p.goal_player_id in(x->>'playerKey',x->>'playerId') or p.goal_api_id in(x->>'playerKey',x->>'playerId') group by p.id)
 select p.id,coalesce(p.name_he,p.name)::text,p.image_url::text,(select count(*) from fan_motm_votes v where v.match_id=p_match_id and v.player_id=p.id),r from rated join players p using(id) where r>0 and r<=10 order by r desc,p.id limit 5
$$;
create or replace function public.match_motm_candidates(p_match_id uuid) returns table(id uuid,name text,image_url text,votes bigint) language sql security definer set search_path=public,pg_temp as $$select id,name,image_url,votes from ranked_match_motm(p_match_id)$$;
revoke all on function public.remove_chat_message(bigint),public.hide_match_buzz(uuid,uuid),public.ranked_match_motm(uuid) from public,anon;
grant execute on function public.remove_chat_message(bigint),public.hide_match_buzz(uuid,uuid),public.ranked_match_motm(uuid) to authenticated;
grant execute on function public.match_buzz(uuid) to anon,authenticated;
insert into public.stadiums(slug,provider_name,name_he,city,country,exterior_image_url,image_credit,image_source_url,image_license_url) values
('fan-venue-0','Bloomfield Stadium','בלומפילד','תל אביב–יפו','ישראל',null,null,null,null),
('fan-venue-1','Toto Turner Stadium','טוטו טרנר','באר שבע','ישראל',null,null,null,null),
('fan-venue-2','Sammy Ofer Stadium','סמי עופר','חיפה','ישראל',null,null,null,null),
('fan-venue-3','Teddy Stadium','טדי','ירושלים','ישראל',null,null,null,null),
('fan-venue-4','HaMoshava Stadium','המושבה','פתח תקווה','ישראל',null,null,null,null),
('fan-venue-5','Netanya Stadium','אצטדיון נתניה','נתניה','ישראל',null,null,null,null),
('fan-venue-6','Doha Stadium','דוחא','סכנין','ישראל',null,null,null,null),
('fan-venue-7','Kiryat Shmona Municipal Stadium','האצטדיון העירוני','קריית שמונה','ישראל',null,null,null,null),
('fan-venue-8','Green Stadium','גרין','נוף הגליל','ישראל',null,null,null,null),
('fan-venue-9','Ramat Gan Stadium','אצטדיון רמת גן','רמת גן','ישראל','https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/Ramat_Gan_Ramat_Gan_Stadium_1.jpg/960px-Ramat_Gan_Ramat_Gan_Stadium_1.jpg','Валерий Дед · CC BY 3.0','https://commons.wikimedia.org/wiki/File:Ramat_Gan_Ramat_Gan_Stadium_1.jpg','https://creativecommons.org/licenses/by/3.0'),
('fan-venue-10','Rehovot Stadium','אצטדיון רחובות','רחובות','ישראל',null,null,null,null),
('fan-venue-11','Camp Nou','קאמפ נואו','ברצלונה','ספרד','https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Camp_Nou_aerial.jpg/960px-Camp_Nou_aerial.jpg','Oh-Barcelona.com from Barcelona, Spain · CC BY 2.0','https://commons.wikimedia.org/wiki/File:Camp_Nou_aerial.jpg','https://creativecommons.org/licenses/by/2.0'),
('fan-venue-12','Santiago Bernabeu','סנטיאגו ברנבאו','מדריד','ספרד',null,null,null,null),
('fan-venue-13','Anfield','אנפילד','ליברפול','אנגליה',null,null,null,null),
('fan-venue-14','Old Trafford','אולד טראפורד','מנצ׳סטר','אנגליה',null,null,null,null),
('fan-venue-15','Emirates Stadium','אצטדיון האמירויות','לונדון','אנגליה',null,null,null,null),
('fan-venue-16','San Siro','סן סירו','מילאנו','איטליה',null,null,null,null),
('fan-venue-17','Allianz Arena','אליאנץ ארנה','מינכן','גרמניה','https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Allianz_Arena_2008-02-09.jpg/960px-Allianz_Arena_2008-02-09.jpg','2015 Michael 2015 · CC BY-SA 4.0','https://commons.wikimedia.org/wiki/File:Allianz_Arena_2008-02-09.jpg','https://creativecommons.org/licenses/by-sa/4.0'),
('fan-venue-18','Signal Iduna Park','זיגנל אידונה פארק','דורטמונד','גרמניה',null,null,null,null),
('fan-venue-19','Parc des Princes','פארק דה פראנס','פריז','צרפת',null,null,null,null),
('fan-venue-20','AEK Arena','אא״ק ארנה','לרנקה','קפריסין',null,null,null,null),
('fan-venue-21','Adjarabet Arena','אדג׳אראבט ארנה','בתומי','גאורגיה',null,null,null,null),
('fan-venue-22','Huvepharma Arena','הובפארמה ארנה','ראזגרד','בולגריה',null,null,null,null),
('fan-venue-23','Stadion Rajko Mit','ראיקו מיטיץ׳','בלגרד','סרביה',null,null,null,null),
('fan-venue-24','Arena Katowice','ארנה קטוביץ׳','קטוביץ׳','פולין',null,null,null,null),
('fan-venue-25','National Stadium Vasil Levski','וסיל לבסקי','סופיה','בולגריה',null,null,null,null),
('fan-venue-26','Generali Arena','ג׳נרלי ארנה','וינה','אוסטריה',null,null,null,null),
('fan-venue-27','Superbet Arena - Giulesti','ג׳ולשטי','בוקרשט','רומניה',null,null,null,null),
('fan-venue-28','AIL Arena','איי־איי־אל ארנה','לוגאנו','שווייץ',null,null,null,null),
('fan-venue-29','Tofiq Bahramov Stadium','טופיק בחרמוב','באקו','אזרבייג׳ן',null,null,null,null),
('fan-venue-30','Besiktas Park','בשיקטאש פארק','איסטנבול','טורקיה',null,null,null,null),
('fan-venue-31','Vitality Stadium','ויטאליטי','בורנמות׳','אנגליה',null,null,null,null),
('fan-venue-32','Sheriff Arena','אצטדיון שריף','טירספול','מולדובה',null,null,null,null),
('fan-venue-33','DVTK Stadion','אצטדיון דיושגיור','מישקולץ','הונגריה',null,null,null,null),
('fan-venue-34','New Balance Arena','ניו באלאנס ארנה','ברגמו','איטליה',null,null,null,null),
('fan-venue-35','AFAS Stadion','אצטדיון אפאס','אלקמאר','הולנד',null,null,null,null),
('fan-venue-36','Merkur Spiel-Arena','מרקור שפיל ארנה','דיסלדורף','גרמניה',null,null,null,null) on conflict(provider_name) do update set city=excluded.city,country=excluded.country,exterior_image_url=coalesce(stadiums.exterior_image_url,excluded.exterior_image_url),image_credit=coalesce(stadiums.image_credit,excluded.image_credit),image_source_url=coalesce(stadiums.image_source_url,excluded.image_source_url),image_license_url=coalesce(stadiums.image_license_url,excluded.image_license_url);
commit;