-- Weekly active drivers and 7-day return, from user_days (one row per signed-in user per day).
create or replace function public.admin_activity(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  f date := coalesce(p_from, date '2000-01-01');
  t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
  today date := (now() at time zone 'Europe/Athens')::date;
  r jsonb;
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with real as (
    select u.id, (u.created_at at time zone 'Europe/Athens')::date joined
    from auth.users u join profiles p on p.id = u.id where u.email not like 'test-%' and p.role = 'owner'),
  act as (select ud.user_id, ud.day from user_days ud join real on real.id = ud.user_id),
  weeks as (select (date_trunc('week', today::timestamp)::date - 7 * g) ws from generate_series(0, 11) g),
  coh as (select * from real where joined between f and least(t, today - 7))
  select jsonb_build_object(
    'wau', (select count(distinct user_id) from act where day > today - 7),
    'mau', (select count(distinct user_id) from act where day > today - 30),
    'drivers', (select count(*) from real),
    'weekly', (select jsonb_agg(jsonb_build_array(ws, (select count(distinct user_id) from act where day between ws and ws + 6)) order by ws) from weeks),
    'd7', jsonb_build_object(
      'cohort', (select count(*) from coh),
      'back', (select count(*) from coh where exists (select 1 from act where act.user_id = coh.id and act.day >= coh.joined + 7)),
      'young', (select count(*) from real where joined between f and t and joined > today - 7)),
    'since', (select to_char(min(day), 'YYYY-MM-DD') from user_days)
  ) into r;
  return r;
end $$;
revoke execute on function public.admin_activity(date, date) from public, anon;
grant execute on function public.admin_activity(date, date) to authenticated;
