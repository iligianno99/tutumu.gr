-- Sign-up attribution that survives days and browser sessions: the site keeps the visitor's first non-direct touch
-- (channel, source, campaign, landing page) in localStorage for 30 days and sends it with the sign-up form as user metadata
-- `src`. This trigger copies it into signup_sources. admin_channels() credits sign-ups from here instead of the same-day session.
create table public.signup_sources (
  user_id uuid primary key references auth.users (id) on delete cascade,
  channel text not null default 'direct' check (channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other')),
  source text, campaign text, landing text,
  first_seen timestamptz, created_at timestamptz not null default now()
);
alter table public.signup_sources enable row level security; -- no policies: only admin functions read it

create function public.capture_signup_source() returns trigger
language plpgsql security definer set search_path = public as $$
declare s jsonb := new.raw_user_meta_data -> 'src'; ch text; seen timestamptz;
begin
  if jsonb_typeof(s) is distinct from 'object' then s := '{}'; end if;
  ch := s ->> 'c';
  if ch is null or ch not in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other') then ch := 'direct'; end if;
  begin seen := to_timestamp((s ->> 't')::bigint / 1000.0); exception when others then seen := null; end;
  if seen > now() or seen < now() - interval '60 days' then seen := null; end if;
  insert into signup_sources (user_id, channel, source, campaign, landing, first_seen)
  values (new.id, ch, nullif(left(lower(s ->> 's'), 60), ''), nullif(left(s ->> 'm', 80), ''), nullif(left(split_part(s ->> 'l', '?', 1), 200), ''), seen)
  on conflict (user_id) do nothing;
  return new;
exception when others then return new; -- attribution must never block a sign-up
end $$;
revoke execute on function public.capture_signup_source() from public, anon, authenticated;
create trigger capture_signup_source after insert on auth.users for each row execute function public.capture_signup_source();

-- Channels report: visits from site_sessions, sign-ups from signup_sources (real users, admins excluded), both in the range.
create or replace function public.admin_channels(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f date := coalesce(p_from, date '2000-01-01'); t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  return (with s as (select * from site_sessions where day between f and t and channel is not null),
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
    'untracked', (select count(*) from site_sessions where day between f and t and channel is null and exists (select 1 from site_visits v where v.day = site_sessions.day and v.sess = site_sessions.sess)),
    'channels', coalesce((select jsonb_agg(jsonb_build_array(channel, n, c) order by n desc, c desc) from ch), '[]'),
    'sources', coalesce((select jsonb_agg(jsonb_build_array(source, channel, n, c) order by n desc, c desc) from (select * from src order by n desc, c desc limit 12) x), '[]'),
    'campaigns', coalesce((select jsonb_agg(jsonb_build_array(campaign, source, n, c) order by n desc, c desc) from (select * from cmp order by n desc, c desc limit 10) x), '[]'),
    'landing', coalesce((select jsonb_agg(jsonb_build_array(landing, n, c, srch) order by n desc, c desc) from (select * from lnd order by n desc, c desc limit 10) x), '[]')
  ));
end $$;
