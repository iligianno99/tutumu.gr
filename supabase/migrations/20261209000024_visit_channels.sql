-- Where visitors came from, like Google Analytics' default channels. The site works out the channel from the first page view of
-- the session (referrer host, utm_* tags, ad click ids) and stores it on the anonymous daily session; no full referrer URL is kept.
alter table public.site_sessions
  add column channel text check (channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other')),
  add column source text,
  add column campaign text,
  add column landing text;

-- Called by /api/v. The first page view of a session sets its channel; later ones only count the view.
create function public.track_visit(p_fp text, p_path text, p_channel text, p_source text, p_campaign text) returns void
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
  insert into site_visits (day, sess, path) values (v.d, v.s, pth);
end $$;
revoke execute on function public.track_visit(text, text, text, text, text) from public;
grant execute on function public.track_visit(text, text, text, text, text) to anon, authenticated;

-- Admin: sessions and sign-ups per channel, source, campaign and landing page in a date range (Athens days).
create function public.admin_channels(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f date := coalesce(p_from, date '2000-01-01'); t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  return (with s as (select * from site_sessions where day between f and t and channel is not null)
  select jsonb_build_object(
    'since', (select to_char(min(day), 'YYYY-MM-DD') from site_sessions where channel is not null),
    'total', (select count(*) from s),
    'untracked', (select count(*) from site_sessions where day between f and t and channel is null and exists (select 1 from site_visits v where v.day = site_sessions.day and v.sess = site_sessions.sess)),
    'channels', coalesce((select jsonb_agg(jsonb_build_array(channel, n, c) order by n desc) from (select channel, count(*) n, count(*) filter (where converted) c from s group by channel) x), '[]'),
    'sources', coalesce((select jsonb_agg(jsonb_build_array(source, channel, n, c) order by n desc) from (select source, channel, count(*) n, count(*) filter (where converted) c from s where source is not null group by source, channel order by count(*) desc limit 12) x), '[]'),
    'campaigns', coalesce((select jsonb_agg(jsonb_build_array(campaign, source, n, c) order by n desc) from (select campaign, max(source) source, count(*) n, count(*) filter (where converted) c from s where campaign is not null group by campaign order by count(*) desc limit 10) x), '[]'),
    'landing', coalesce((select jsonb_agg(jsonb_build_array(landing, n, c, srch) order by n desc) from (select landing, count(*) n, count(*) filter (where converted) c, count(*) filter (where channel = 'organic_search') srch from s where landing is not null group by landing order by count(*) desc limit 10) x), '[]')
  ));
end $$;
revoke execute on function public.admin_channels(date, date) from public, anon;
grant execute on function public.admin_channels(date, date) to authenticated;
