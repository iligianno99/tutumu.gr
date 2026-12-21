-- Admin «Χρήσιμα»: per guide page, in a date range (staff sessions left out like every admin report):
-- views, unique visitors (day sessions), sessions that started on the guide, sign-ups that landed on it,
-- and the channels those starts came from.
create or replace function public.admin_guide_stats(p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f date := coalesce(p_from, current_date - 29); t date := coalesce(p_to, current_date);
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('path', p.path, 'views', p.views, 'visitors', p.visitors,
      'landings', coalesce(l.n, 0), 'signups', coalesce(s.n, 0), 'channels', coalesce(l.ch, '{}'::jsonb)))
    from (
      select v.path, count(*) views, count(distinct (v.day, v.sess)) visitors
      from site_visits v join site_sessions ss on ss.day = v.day and ss.sess = v.sess and not ss.staff
      where v.day between f and t and v.path like '/chrisima/%'
      group by v.path
    ) p
    left join (
      select landing, sum(n)::int n, jsonb_object_agg(ch, n) ch from (
        select landing, coalesce(channel, 'direct') ch, count(*) n from site_sessions
        where day between f and t and not staff and landing like '/chrisima/%' group by 1, 2
      ) x group by landing
    ) l on l.landing = p.path
    left join (
      select landing, count(*)::int n from signup_sources
      where created_at::date between f and t and landing like '/chrisima/%' group by landing
    ) s on s.landing = p.path
  ), '[]'::jsonb);
end $$;
revoke execute on function public.admin_guide_stats(date, date) from public, anon;
grant execute on function public.admin_guide_stats(date, date) to authenticated;
