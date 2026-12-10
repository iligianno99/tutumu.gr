-- Engagement for /diaxeirisi/statistika: visitors (one per browser per day, as site_sessions), how many saw more than one
-- different page, and the average pages per visitor (page views / visitors). Visitors who opened an admin page
-- (/diaxeirisi) are left out, so the owner's own browsing does not inflate the numbers.
create or replace function public.admin_engagement(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  f date := coalesce(p_from, date '2000-01-01');
  t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
  r jsonb;
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with v as (
    select day, sess, count(*) views, count(distinct path) pages from site_visits where day between f and t group by day, sess
    having bool_and(path not like '/diaxeirisi%'))
  select jsonb_build_object(
    'visitors', count(*), 'views', coalesce(sum(views), 0),
    'multi', count(*) filter (where pages > 1),
    'avg_pages', case when count(*) > 0 then round(sum(views)::numeric / count(*), 1) end) into r from v;
  return r;
end $$;

revoke execute on function public.admin_engagement(date, date) from public, anon;
grant execute on function public.admin_engagement(date, date) to authenticated;
