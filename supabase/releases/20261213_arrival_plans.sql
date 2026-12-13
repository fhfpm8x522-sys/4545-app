begin;
create table public.match_arrival_plans(
match_id uuid references public.matches(id) on delete cascade,
user_id uuid references public.profiles(id) on delete cascade,
supported_club_id uuid references public.clubs(id) on delete set null,
primary key(match_id,user_id));
alter table public.match_arrival_plans enable row level security;
revoke all on public.match_arrival_plans from public,anon,authenticated;
grant select,insert,delete on public.match_arrival_plans to authenticated;
create policy own_plans on public.match_arrival_plans for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid() and exists(select 1 from public.matches m where m.id=match_id and m.status='scheduled' and (supported_club_id is null or supported_club_id in (m.home_club_id,m.away_club_id))));
commit;