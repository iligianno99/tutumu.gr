-- Admin pages: live funnels, validation goals and weekly cohorts (admin_stats), and the user list (admin_users).
-- Test accounts (test-…@tutumu.gr) and admins are left out of the numbers.

create or replace function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with real as (
    select u.id, u.created_at, p.role from auth.users u join profiles p on p.id = u.id
    where u.email not like 'test-%' and p.role <> 'admin'),
  drivers as (select * from real where role = 'owner'),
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
  biz as (select b.* from businesses b join real r on r.id = b.owner_id),
  weeks as (select (date_trunc('week', now() at time zone 'Europe/Athens')::date - 7 * g) w from generate_series(0, 7) g)
  select jsonb_build_object(
    'at', to_char(now() at time zone 'Europe/Athens', 'DD/MM/YYYY HH24:MI'),
    'sessions30', (select count(*) from site_sessions where day > current_date - 30),
    'converted30', (select count(*) from site_sessions where day > current_date - 30 and converted),
    'views30', (select count(*) from site_visits where day > current_date - 30),
    'visits_since', (select to_char(min(day), 'DD/MM/YYYY') from site_visits),
    'drivers', jsonb_build_object(
      'signed', (select count(*) from per_driver),
      'signed7', (select count(*) from per_driver where created_at > now() - interval '7 days'),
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
      'views', (select coalesce(sum((stats->>'views')::int), 0) from biz),
      'contacts', (select coalesce(sum(coalesce((stats->>'call')::int,0) + coalesce((stats->>'viber')::int,0) + coalesce((stats->>'whatsapp')::int,0)
                    + coalesce((stats->>'email')::int,0) + coalesce((stats->>'map')::int,0) + coalesce((stats->>'web')::int,0)), 0) from biz),
      'bookings', (select count(*) from bookings b join biz on biz.id = b.business_id where b.status <> 'cancelled'),
      'bookings_driver', (select count(*) from bookings b join biz on biz.id = b.business_id where b.status <> 'cancelled' and b.created_by <> biz.owner_id),
      'completed', (select count(*) from bookings b join biz on biz.id = b.business_id where b.status = 'completed'),
      'no_show', (select count(*) from bookings b join biz on biz.id = b.business_id where b.status = 'no_show'),
      'jobs', (select count(*) from activities a join biz on biz.id = a.business_id),
      'reviews', (select count(*) from reviews rv join biz on biz.id = rv.business_id)),
    'cohorts', (select jsonb_agg(jsonb_build_object('w', to_char(w, 'YYYY-MM-DD'),
        'n', (select count(*) from drivers d where (d.created_at at time zone 'Europe/Athens')::date between w and w + 6),
        'ret', (select jsonb_agg((select count(distinct d.id) from drivers d join login_events l on l.user_id = d.id
                    where (d.created_at at time zone 'Europe/Athens')::date between w and w + 6
                      and (l.at at time zone 'Europe/Athens')::date between w + 7 * k and w + 7 * k + 6) order by k)
                from generate_series(1, 7) k where w + 7 * k <= (now() at time zone 'Europe/Athens')::date)) order by w) from weeks)
  ) into r;
  return r;
end $$;

create or replace function public.admin_users() returns table (
  id uuid, name text, email text, phone text, role text, created_at timestamptz, last_sign_in_at timestamptz,
  logins bigint, cars bigint, jobs bigint, bookings bigint, business text, business_status text, business_slug text, test boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  return query
  select p.id, p.name, u.email::text, p.phone, p.role::text, u.created_at, u.last_sign_in_at,
    (select count(*) from login_events l where l.user_id = p.id),
    (select count(*) from cars c where c.owner_id = p.id),
    (select count(*) from activities a join cars c on c.id = a.car_id where c.owner_id = p.id),
    (select count(*) from bookings b where b.owner_id = p.id or b.business_id in (select bb.id from businesses bb where bb.owner_id = p.id)),
    b.name, b.status::text, b.slug, u.email like 'test-%'
  from profiles p join auth.users u on u.id = p.id
  left join lateral (select bz.name, bz.status, bz.slug from businesses bz where bz.owner_id = p.id order by bz.created_at limit 1) b on true
  order by u.created_at desc;
end $$;

revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_users() to authenticated;
