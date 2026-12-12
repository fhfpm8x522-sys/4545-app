begin;
-- First snapshot wins. Re-applying never replaces the pre-import backup.
create table if not exists public.stadium_history_backups_20261022 (
 kind text not null check(kind in('stadium','club_history','capture')),
 id uuid not null,snapshot jsonb not null,captured_at timestamptz not null default now(),
 primary key(kind,id)
);
alter table public.stadium_history_backups_20261022 enable row level security;
revoke all on public.stadium_history_backups_20261022 from public,anon,authenticated,service_role;
grant select on public.stadium_history_backups_20261022 to service_role;
with capture as (
 insert into public.stadium_history_backups_20261022(kind,id,snapshot)
 values('capture','00000000-0000-0000-0000-000000000018',jsonb_build_object('scope','three_official_stadium_maps','first_capture',true))
 on conflict(kind,id) do nothing returning id
)
insert into public.stadium_history_backups_20261022(kind,id,snapshot)
select 'stadium',s.id,to_jsonb(s) from public.stadiums s
where exists(select 1 from capture) and s.provider_name in('Bloomfield Stadium','Sammy Ofer Stadium','Teddy Stadium')
on conflict(kind,id) do nothing;
-- Official full seating maps. Links are source material, not fixed home/away allocations.
update public.stadiums set seating_map_url=coalesce(seating_map_url,'https://www.maccabi-tlv.co.il/2026/09/%d7%9e%d7%9b%d7%99%d7%a8%d7%aa-%d7%94%d7%9b%d7%a8%d7%98%d7%99%d7%a1%d7%99%d7%9d-%d7%9c%d7%9e%d7%a9%d7%97%d7%a7-%d7%94%d7%91%d7%99%d7%aa-%d7%a2%d7%93-%d7%94%d7%9e%d7%97%d7%96%d7%95%d7%a8-%d7%94-14/'),seating_map_image_url=coalesce(seating_map_image_url,'https://static.maccabi-tlv.co.il/wp-content/uploads/2023/01/MTA_202301091122271c784b25398a78c87e0cccedd36af117-scaled.jpg'),official_url=coalesce(official_url,'https://www.maccabi-tlv.co.il/2026/09/%d7%9e%d7%9b%d7%99%d7%a8%d7%aa-%d7%94%d7%9b%d7%a8%d7%98%d7%99%d7%a1%d7%99%d7%9d-%d7%9c%d7%9e%d7%a9%d7%97%d7%a7-%d7%94%d7%91%d7%99%d7%aa-%d7%a2%d7%93-%d7%94%d7%9e%d7%97%d7%96%d7%95%d7%a8-%d7%94-14/'),source_checked_at=now() where provider_name='Bloomfield Stadium' and (seating_map_url is null or seating_map_url='https://www.maccabi-tlv.co.il/2026/09/%d7%9e%d7%9b%d7%99%d7%a8%d7%aa-%d7%94%d7%9b%d7%a8%d7%98%d7%99%d7%a1%d7%99%d7%9d-%d7%9c%d7%9e%d7%a9%d7%97%d7%a7-%d7%94%d7%91%d7%99%d7%aa-%d7%a2%d7%93-%d7%94%d7%9e%d7%97%d7%96%d7%95%d7%a8-%d7%94-14/') and (seating_map_image_url is null or seating_map_image_url='https://static.maccabi-tlv.co.il/wp-content/uploads/2023/01/MTA_202301091122271c784b25398a78c87e0cccedd36af117-scaled.jpg');
update public.stadiums set seating_map_url=coalesce(seating_map_url,'https://www.haifa-stadium.co.il/מפת_האצטדיון/'),seating_map_image_url=coalesce(seating_map_image_url,'https://www.haifa-stadium.co.il/wp-content/uploads/2019/12/618_contents_body_heb_2_1_1520247655.jpg'),official_url=coalesce(official_url,'https://www.haifa-stadium.co.il/מפת_האצטדיון/'),source_checked_at=now() where provider_name='Sammy Ofer Stadium' and (seating_map_url is null or seating_map_url='https://www.haifa-stadium.co.il/מפת_האצטדיון/') and (seating_map_image_url is null or seating_map_image_url='https://www.haifa-stadium.co.il/wp-content/uploads/2019/12/618_contents_body_heb_2_1_1520247655.jpg');
update public.stadiums set seating_map_url=coalesce(seating_map_url,'https://www.beitarfc.co.il/איצטדיון-טדי/'),seating_map_image_url=coalesce(seating_map_image_url,'https://www.beitarfc.co.il/wp-content/uploads/2019/04/Tedy-seats-map.jpg'),official_url=coalesce(official_url,'https://www.beitarfc.co.il/איצטדיון-טדי/'),source_checked_at=now() where provider_name='Teddy Stadium' and (seating_map_url is null or seating_map_url='https://www.beitarfc.co.il/איצטדיון-טדי/') and (seating_map_image_url is null or seating_map_image_url='https://www.beitarfc.co.il/wp-content/uploads/2019/04/Tedy-seats-map.jpg');
commit;
