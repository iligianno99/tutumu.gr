-- Staff visits: a daily visitor who opens an admin page (/diaxeirisi) is the team, not a user. track_visit() marks the session
-- `staff` and every admin report (admin_stats, admin_series, admin_channels, admin_engagement) leaves those sessions out, so
-- visitors, page views, channels and engagement all count the same people.
alter table public.site_sessions add column staff boolean not null default false;
update public.site_sessions s set staff = true
  where exists (select 1 from public.site_visits v where v.day = s.day and v.sess = s.sess and v.path like '/diaxeirisi%');

create or replace function public.track_visit(p_fp text, p_path text, p_channel text, p_source text, p_campaign text) returns void
language plpgsql security definer set search_path = public as $$
declare v record; ch text := case when p_channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other') then p_channel end;
  pth text := left(split_part(p_path, '?', 1), 200);
begin
  if coalesce(p_fp, '') = '' or coalesce(p_path, '') !~ '^/' then return; end if;
  select * into v from public.visit_session(left(p_fp, 600));
  insert into site_sessions (day, sess, channel, source, campaign, landing)
    values (v.d, v.s, ch, nullif(left(lower(p_source), 60), ''), nullif(left(p_campaign, 80), ''), case when ch is not null then pth end)
  on conflict (day, sess) do update set
    channel = coalesce(site_sessions.channel, excluded.channel), source = coalesce(site_sessions.source, excluded.source),
    campaign = coalesce(site_sessions.campaign, excluded.campaign), landing = coalesce(site_sessions.landing, excluded.landing);
  if pth like '/diaxeirisi%' then update site_sessions set staff = true where day = v.d and sess = v.s and not staff; end if;
  insert into site_visits (day, sess, path) values (v.d, v.s, pth);
end $$;

create or replace function public.admin_stats(p_from date default null, p_to date default null) returns jsonb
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
    'sessions30', (select count(*) from site_sessions where day between f and t and not staff),
    'converted30', (select count(*) from site_sessions where day between f and t and converted and not staff),
    'views30', (select count(*) from site_visits sv join site_sessions ss on ss.day = sv.day and ss.sess = sv.sess where sv.day between f and t and not ss.staff),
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

create or replace function public.admin_series(p_from date default null, p_to date default null) returns jsonb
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
  v as (select (sv.at at time zone 'Europe/Athens') lt, sv.sess from site_visits sv join site_sessions ss on ss.day = sv.day and ss.sess = sv.sess
        where sv.day between f - 7 and t and not ss.staff),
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

create or replace function public.admin_channels(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f date := coalesce(p_from, date '2000-01-01'); t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  return (with s as (select * from site_sessions where day between f and t and channel is not null and not staff),
  u as (select ss.* from signup_sources ss join auth.users au on au.id = ss.user_id join profiles p on p.id = ss.user_id
        where au.email not like 'test-%' and p.role <> 'admin' and (ss.created_at at time zone 'Europe/Athens')::date between f and t),
  ch as (select coalesce(a.channel, b.channel) channel, coalesce(a.n, 0) n, coalesce(b.c, 0) c from
         (select channel, count(*) n from s group by channel) a full join (select channel, count(*) c from u group by channel) b on a.channel = b.channel),
  src as (select coalesce(a.source, b.source) source, coalesce(a.channel, b.channel) channel, coalesce(a.n, 0) n, coalesce(b.c, 0) c from
         (select source, channel, count(*) n from s where source is not null group by source, channel) a
         full join (select source, channel, count(*) c from u where source is not null group by source, channel) b on a.source = b.source and a.channel = b.channel),
  cmp as (select coalesce(a.campaign, b.campaign) campaign, coalesce(a.source, b.source) source, coalesce(a.n, 0) n, coalesce(b.c, 0) c from
         (select campaign, max(source) source, count(*) n from s where campaign is not null group by campaign) a
         full join (select campaign, max(source) source, count(*) c from u where campaign is not null group by campaign) b on a.campaign = b.campaign),
  lnd as (select coalesce(a.landing, b.landing) landing, coalesce(a.n, 0) n, coalesce(b.c, 0) c, coalesce(a.srch, 0) srch from
         (select landing, count(*) n, count(*) filter (where channel = 'organic_search') srch from s where landing is not null group by landing) a
         full join (select landing, count(*) c from u where landing is not null group by landing) b on a.landing = b.landing)
  select jsonb_build_object(
    'since', (select to_char(min(day), 'YYYY-MM-DD') from site_sessions where channel is not null),
    'total', (select count(*) from s),
    'signups', (select count(*) from u),
    'untracked', (select count(*) from site_sessions where day between f and t and channel is null and not staff and exists (select 1 from site_visits v where v.day = site_sessions.day and v.sess = site_sessions.sess)),
    'channels', coalesce((select jsonb_agg(jsonb_build_array(channel, n, c) order by n desc, c desc) from ch), '[]'),
    'sources', coalesce((select jsonb_agg(jsonb_build_array(source, channel, n, c) order by n desc, c desc) from (select * from src order by n desc, c desc limit 12) x), '[]'),
    'campaigns', coalesce((select jsonb_agg(jsonb_build_array(campaign, source, n, c) order by n desc, c desc) from (select * from cmp order by n desc, c desc limit 10) x), '[]'),
    'landing', coalesce((select jsonb_agg(jsonb_build_array(landing, n, c, srch) order by n desc, c desc) from (select * from lnd order by n desc, c desc limit 10) x), '[]')
  ));
end $$;

create or replace function public.admin_engagement(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  f date := coalesce(p_from, date '2000-01-01');
  t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
  r jsonb;
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with v as (
    select day, sess, count(*) views, count(distinct path) pages from site_visits sv where sv.day between f and t
      and exists (select 1 from site_sessions ss where ss.day = sv.day and ss.sess = sv.sess and not ss.staff) group by day, sess)
  select jsonb_build_object(
    'visitors', count(*), 'views', coalesce(sum(views), 0),
    'multi', count(*) filter (where pages > 1),
    'avg_pages', case when count(*) > 0 then round(sum(views)::numeric / count(*), 1) end) into r from v;
  return r;
end $$;
