-- Admin stats chart: visitors, page views, driver sign-ups and bookings per hour (one day), per day (up to 92 days) or per week.
create function public.admin_series(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
  f date;
  g text;
  r jsonb;
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  f := coalesce(p_from, least(t,
        (select min(day) from site_visits),
        (select min((u.created_at at time zone 'Europe/Athens')::date) from auth.users u join profiles p on p.id = u.id
          where u.email not like 'test-%' and p.role <> 'admin')));
  if f > t then f := t; end if;
  g := case when f = t then 'hour' when t - f <= 92 then 'day' else 'week' end;
  with real as (
    select u.id, u.created_at, p.role from auth.users u join profiles p on p.id = u.id
    where u.email not like 'test-%' and p.role <> 'admin'),
  b as (
    select s as start, s + case g when 'hour' then interval '1 hour' when 'day' then interval '1 day' else interval '7 days' end as stop
    from generate_series(
      case g when 'week' then date_trunc('week', f::timestamp) else f::timestamp end,
      case g when 'hour' then f::timestamp + interval '23 hours' else t::timestamp end,
      case g when 'hour' then interval '1 hour' when 'day' then interval '1 day' else interval '7 days' end) s),
  v as (select (at at time zone 'Europe/Athens') lt, sess from site_visits where day between f - 7 and t),
  su as (select (created_at at time zone 'Europe/Athens') lt from real where role = 'owner'),
  bk as (select (bo.created_at at time zone 'Europe/Athens') lt from bookings bo
         join businesses bz on bz.id = bo.business_id join real rr on rr.id = bz.owner_id where bo.status <> 'cancelled')
  select jsonb_build_object('grain', g, 'from', f, 'to', t, 'points', coalesce(jsonb_agg(jsonb_build_object(
      'k', case g when 'hour' then to_char(b.start, 'HH24') else to_char(b.start, 'YYYY-MM-DD') end,
      'v', (select count(distinct sess) from v where lt >= b.start and lt < b.stop),
      'pv', (select count(*) from v where lt >= b.start and lt < b.stop),
      's', (select count(*) from su where lt >= b.start and lt < b.stop),
      'b', (select count(*) from bk where lt >= b.start and lt < b.stop)) order by b.start), '[]'::jsonb))
  into r from b;
  return r;
end $$;
revoke execute on function public.admin_series(date, date) from public, anon;
grant execute on function public.admin_series(date, date) to authenticated;
