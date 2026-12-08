-- Admin stats by date range: admin_stats(p_from, p_to). Drivers and businesses are the ones that signed up in the range
-- (their progress is measured up to now); visits, bookings, jobs and reviews are those made in the range.
-- Business page views and contacts per day go to business_events from now on (before that only totals exist).

create table public.business_events (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses(id) on delete cascade,
  what text not null, day date not null default (now() at time zone 'Europe/Athens')::date, at timestamptz not null default now());
create index business_events_day on public.business_events (day);
alter table public.business_events enable row level security;

create or replace function public.track_business(p_business uuid, p_what text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_what not in ('views','call','viber','whatsapp','email','map','web') then return; end if;
  if p_business in (select my_business_ids()) then return; end if;
  perform set_config('tutumu.trusted', 'on', true);
  update businesses set stats = jsonb_set(stats, array[p_what], to_jsonb(coalesce((stats->>p_what)::int, 0) + 1))
  where id = p_business and status = 'active';
  if found then insert into business_events (business_id, what) values (p_business, p_what); end if;
  perform set_config('tutumu.trusted', '', true);
end $$;

drop function public.admin_stats();
create function public.admin_stats(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
  f date := coalesce(p_from, date '2000-01-01');
  t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
  t_end timestamptz := ((t + 1)::timestamp at time zone 'Europe/Athens');
  f_start timestamptz := (f::timestamp at time zone 'Europe/Athens');
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with real as (
    select u.id, u.created_at, p.role from auth.users u join profiles p on p.id = u.id
    where u.email not like 'test-%' and p.role <> 'admin'),
  all_drivers as (select * from real where role = 'owner'),
  drivers as (select * from all_drivers where created_at >= f_start and created_at < t_end),
  car_score as (
    select c.owner_id, c.id,
      10 + case when c.year is not null then 5 else 0 end + case when c.km > 0 then 5 else 0 end
      + coalesce((select sum(case d.kind when 'kteo' then 15 when 'insurance' then 15 when 'road_tax' then 10 when 'service' then 10 when 'oil' then 5 when 'tyres' then 5 else 0 end)
                  from car_due_dates d where d.car_id = c.id), 0)
      + case when exists (select 1 from photos ph where ph.car_id = c.id and ph.activity_id is null) then 10 else 0 end
      + case when exists (select 1 from activities a where a.car_id = c.id) then 10 else 0 end as score,
      exists (select 1 from car_due_dates d where d.car_id = c.id and d.kind = 'kteo')
        and exists (select 1 from car_due_dates d where d.car_id = c.id and d.kind = 'insurance') as kteo_ins
    from cars c join drivers dr on dr.id = c.owner_id),
  per_driver as (
    select dr.id, dr.created_at,
      exists (select 1 from cars c where c.owner_id = dr.id) has_car,
      (select max(score) from car_score s where s.owner_id = dr.id) best,
      coalesce((select bool_or(kteo_ins) from car_score s where s.owner_id = dr.id), false) kteo_ins,
      exists (select 1 from activities a join cars c on c.id = a.car_id where c.owner_id = dr.id) has_job,
      exists (select 1 from bookings b where b.owner_id = dr.id) has_booking,
      exists (select 1 from login_events l where l.user_id = dr.id and l.at > dr.created_at + interval '1 day') came_back,
      exists (select 1 from login_events l where l.user_id = dr.id and l.at > dr.created_at + interval '1 day' and l.at <= dr.created_at + interval '30 days') back30
    from drivers dr),
  all_biz as (select b.* from businesses b join real r on r.id = b.owner_id),
  biz as (select * from all_biz where created_at >= f_start and created_at < t_end),
  bk as (select b.*, ab.owner_id biz_owner from bookings b join all_biz ab on ab.id = b.business_id where b.created_at >= f_start and b.created_at < t_end),
  ev as (select e.what, count(*) n from business_events e join all_biz ab on ab.id = e.business_id where e.day between f and t group by e.what),
  weeks as (select (date_trunc('week', t::timestamp)::date - 7 * g) w from generate_series(0, 7) g)
  select jsonb_build_object(
    'at', to_char(now() at time zone 'Europe/Athens', 'DD/MM/YYYY HH24:MI'),
    'from', p_from, 'to', p_to,
    'sessions30', (select count(*) from site_sessions where day between f and t),
    'converted30', (select count(*) from site_sessions where day between f and t and converted),
    'views30', (select count(*) from site_visits where day between f and t),
    'events_since', (select to_char(min(day), 'DD/MM/YYYY') from business_events),
    'visits_since', (select to_char(min(day), 'DD/MM/YYYY') from site_visits),
    'drivers', jsonb_build_object(
      'signed', (select count(*) from per_driver),
      'total', (select count(*) from all_drivers),
      'signed7', (select count(*) from all_drivers where created_at > now() - interval '7 days'),
      'car', (select count(*) from per_driver where has_car),
      'score60', (select count(*) from per_driver where best >= 60),
      'kteo_ins', (select count(*) from per_driver where kteo_ins),
      'job', (select count(*) from per_driver where has_job),
      'booking', (select count(*) from per_driver where has_booking),
      'came_back', (select count(*) from per_driver where came_back),
      'back30', (select count(*) from per_driver where back30),
      'old_enough', (select count(*) from per_driver where created_at < now() - interval '1 day'),
      'avg_score', (select round(avg(best)) from per_driver where best is not null)),
    'business', jsonb_build_object(
      'signed', (select count(*) from biz),
      'active', (select count(*) from biz where status = 'active'),
      'pending', (select count(*) from biz where status = 'pending'),
      'services', (select count(*) from biz where exists (select 1 from services s where s.business_id = biz.id)),
      'logo', (select count(*) from biz where logo_path is not null),
      'active_total', (select count(*) from all_biz where status = 'active'),
      'pending_total', (select count(*) from all_biz where status = 'pending'),
      'views', case when p_from is null then (select coalesce(sum((stats->>'views')::int), 0) from all_biz)
                    else coalesce((select n from ev where what = 'views'), 0) end,
      'contacts', case when p_from is null then (select coalesce(sum(coalesce((stats->>'call')::int,0) + coalesce((stats->>'viber')::int,0) + coalesce((stats->>'whatsapp')::int,0)
                    + coalesce((stats->>'email')::int,0) + coalesce((stats->>'map')::int,0) + coalesce((stats->>'web')::int,0)), 0) from all_biz)
                    else coalesce((select sum(n) from ev where what <> 'views'), 0) end,
      'bookings', (select count(*) from bk where status <> 'cancelled'),
      'bookings_driver', (select count(*) from bk where status <> 'cancelled' and created_by <> biz_owner),
      'completed', (select count(*) from bk where status = 'completed'),
      'no_show', (select count(*) from bk where status = 'no_show'),
      'jobs', (select count(*) from activities a join all_biz ab on ab.id = a.business_id where a.created_at >= f_start and a.created_at < t_end),
      'reviews', (select count(*) from reviews rv join all_biz ab on ab.id = rv.business_id where rv.created_at >= f_start and rv.created_at < t_end)),
    'cohorts', (select jsonb_agg(jsonb_build_object('w', to_char(w, 'YYYY-MM-DD'),
        'n', (select count(*) from all_drivers d where (d.created_at at time zone 'Europe/Athens')::date between w and w + 6),
        'ret', (select jsonb_agg((select count(distinct d.id) from all_drivers d join login_events l on l.user_id = d.id
                    where (d.created_at at time zone 'Europe/Athens')::date between w and w + 6
                      and (l.at at time zone 'Europe/Athens')::date between w + 7 * k and w + 7 * k + 6) order by k)
                from generate_series(1, 7) k where w + 7 * k <= least(t, (now() at time zone 'Europe/Athens')::date))) order by w) from weeks)
  ) into r;
  return r;
end $$;

revoke execute on function public.admin_stats(date, date) from public, anon;
grant execute on function public.admin_stats(date, date) to authenticated;
