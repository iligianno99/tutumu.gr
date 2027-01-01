-- Paid ads measurement (owner 01/01/2027, no cookies): the click id of a Meta ad (fbclid) is kept with the sign-up's
-- first touch as `fbc`; when the account is confirmed the app sends one CompleteRegistration event to the Meta
-- Conversions API (only fbc + browser, never email or name) and records the result here. Ad spend is typed in by the
-- admin (ad_spend), so Στατιστικά → «Διαφημίσεις» shows visits, sign-ups and cost per sign-up per campaign.

alter table public.signup_sources
  add column if not exists fbc text,
  add column if not exists meta_status text check (meta_status in ('sent', 'failed')),
  add column if not exists meta_at timestamptz;

-- fbc in Meta's format fb.1.<click time ms>.<fbclid>, from the touch keys f (fbclid) and ft (click time).
create or replace function public.fbc_from(s jsonb) returns text language sql immutable set search_path = public as $$
  select case when coalesce(s ->> 'f', '') ~ '^[A-Za-z0-9_-]{10,}$' and length(s ->> 'f') <= 500 and coalesce(s ->> 'ft', '') ~ '^[0-9]{13}$'
    then 'fb.1.' || (s ->> 'ft') || '.' || (s ->> 'f') end
$$;

create or replace function public.capture_signup_source()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare s jsonb := new.raw_user_meta_data -> 'src'; ch text; seen timestamptz;
begin
  if jsonb_typeof(s) is distinct from 'object' then s := '{}'; end if;
  ch := s ->> 'c';
  if ch is null or ch not in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite','friend','print') then ch := 'direct'; end if;
  -- Signed up from a business's invitation: credit that business.
  if coalesce(new.raw_user_meta_data ->> 'invite', '') <> '' then
    ch := 'invite';
    s := jsonb_build_object('s', (select b.slug from invites i join businesses b on b.id = i.business_id where i.token = new.raw_user_meta_data ->> 'invite'),
                            'l', '/prosklisi', 't', s ->> 't', 'f', s ->> 'f', 'ft', s ->> 'ft');
  end if;
  begin seen := to_timestamp((s ->> 't')::bigint / 1000.0); exception when others then seen := null; end;
  if seen > now() or seen < now() - interval '60 days' then seen := null; end if;
  insert into signup_sources (user_id, channel, source, campaign, landing, first_seen, fbc)
  values (new.id, ch, nullif(left(lower(s ->> 's'), 60), ''), nullif(left(s ->> 'm', 80), ''), nullif(left(split_part(s ->> 'l', '?', 1), 200), ''), seen, fbc_from(s))
  on conflict (user_id) do nothing;
  return new;
exception when others then return new; -- attribution must never block a sign-up
end $function$;

create or replace function public.set_signup_source(p jsonb)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare uid uuid := auth.uid(); ch text := p ->> 'c'; seen timestamptz; src text;
  names jsonb := '{"organic_search":"Οργανική αναζήτηση","direct":"Απευθείας","organic_social":"Social","referral":"Παραπομπή","ai":"AI βοηθός","email":"Email","paid_search":"Διαφήμιση αναζήτησης","paid_social":"Διαφήμιση social","display":"Display","video":"Video","sms":"SMS","other":"Άλλο","invite":"Πρόσκληση επιχείρησης","friend":"Σύσταση φίλου","print":"Έντυπα / QR"}';
begin
  if uid is null or jsonb_typeof(p) is distinct from 'object' then return; end if;
  if not exists (select 1 from auth.users where id = uid and created_at > now() - interval '15 minutes') then return; end if;
  if ch is null or ch not in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','print','friend','invite') then return; end if;
  begin seen := to_timestamp((p ->> 't')::bigint / 1000.0); exception when others then seen := null; end;
  if seen > now() or seen < now() - interval '60 days' then seen := null; end if;
  update signup_sources set fbc = fbc_from(p) where user_id = uid and fbc is null and fbc_from(p) is not null;
  insert into signup_sources (user_id, channel, source, campaign, landing, first_seen, fbc)
  values (uid, ch, nullif(left(lower(p ->> 's'), 60), ''), nullif(left(p ->> 'm', 80), ''), nullif(left(split_part(p ->> 'l', '?', 1), 200), ''), seen, fbc_from(p))
  on conflict (user_id) do update set channel = excluded.channel, source = excluded.source, campaign = excluded.campaign,
    landing = excluded.landing, first_seen = excluded.first_seen
  where signup_sources.channel = 'direct' and signup_sources.source is null;
  if not found then return; end if;
  select coalesce(names ->> s.channel, s.channel) || coalesce(' · ' || s.source, '') || coalesce(' · ' || s.campaign, '') into src
    from signup_sources s where s.user_id = uid;
  if src is null or src = 'Απευθείας' then return; end if;
  update notifications set body = replace(body, 'Απευθείας', src)
    where tpl = 'admin_new_driver' and link = '/diaxeirisi/xristes/' || uid and created_at > now() - interval '15 minutes';
end $function$;

-- The signed-in user's own sign-up event still to send to Meta: fbc, if any, within Meta's 7 days; none for tests and admins.
create or replace function public.my_meta_signup() returns text language sql stable security definer set search_path = public as $$
  select s.fbc from signup_sources s join auth.users u on u.id = s.user_id join profiles p on p.id = s.user_id
  where s.user_id = auth.uid() and s.fbc is not null and s.meta_status is null and u.created_at > now() - interval '7 days'
    and u.email not like 'test-%' and p.role <> 'admin'
$$;
create or replace function public.my_meta_signup_done(p_ok boolean) returns void language sql security definer set search_path = public as $$
  update signup_sources set meta_status = case when p_ok then 'sent' else 'failed' end, meta_at = now()
  where user_id = auth.uid() and fbc is not null and meta_status is null
$$;
revoke all on function public.my_meta_signup(), public.my_meta_signup_done(boolean) from public, anon;
grant execute on function public.my_meta_signup(), public.my_meta_signup_done(boolean) to authenticated;

-- Money spent on ads, typed in by the admin: one row per campaign (utm_campaign) and period.
create table if not exists public.ad_spend (
  id uuid primary key default gen_random_uuid(),
  campaign text not null check (campaign ~ '^[A-Za-z0-9_.-]{1,80}$'),
  platform text not null default 'meta' check (platform in ('meta', 'google', 'tiktok', 'other')),
  amount numeric(10,2) not null check (amount >= 0 and amount < 100000),
  spent_from date not null,
  spent_to date not null check (spent_to >= spent_from),
  created_at timestamptz not null default now()
);
alter table public.ad_spend enable row level security;
drop policy if exists ad_spend_admin on public.ad_spend;
create policy ad_spend_admin on public.ad_spend for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- «Διαφημίσεις»: per campaign that is paid (channel) or has spend: visits, sign-ups, spend (pro rata by days in the range),
-- sign-ups from a Meta ad click and how many reached Meta. Staff sessions, test-% and admins left out.
create or replace function public.admin_ads(p_from date default null, p_to date default null)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $function$
declare f date := coalesce(p_from, date '2000-01-01'); t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  return (with s as (select * from site_sessions where day between f and t and not staff and campaign is not null
                       and (channel in ('paid_social','paid_search','display','video') or campaign in (select campaign from ad_spend))),
  u as (select ss.* from signup_sources ss join auth.users au on au.id = ss.user_id join profiles p on p.id = ss.user_id
        where au.email not like 'test-%' and p.role <> 'admin' and (ss.created_at at time zone 'Europe/Athens')::date between f and t),
  sp as (select campaign, max(platform) platform,
           sum(amount * (least(spent_to, t) - greatest(spent_from, f) + 1)::numeric / (spent_to - spent_from + 1)) spend
         from ad_spend where spent_to >= f and spent_from <= t group by campaign),
  uc as (select campaign, count(*) c, count(*) filter (where fbc is not null) fb from u
         where campaign is not null and (channel in ('paid_social','paid_search','display','video') or campaign in (select campaign from ad_spend)) group by campaign),
  sc as (select campaign, max(source) source, count(*) n from s group by campaign),
  k as (select campaign from sc union select campaign from uc union select campaign from sp)
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('campaign', k.campaign, 'source', sc.source, 'platform', sp.platform,
        'visits', coalesce(sc.n, 0), 'signups', coalesce(uc.c, 0), 'fb_click', coalesce(uc.fb, 0), 'spend', round(coalesce(sp.spend, 0), 2))
        order by coalesce(sp.spend, 0) desc, coalesce(uc.c, 0) desc, coalesce(sc.n, 0) desc) from k left join sc using (campaign) left join uc using (campaign) left join sp using (campaign)), '[]'),
    'meta', jsonb_build_object('click', (select count(*) from u where fbc is not null),
                               'sent', (select count(*) from u where meta_status = 'sent'),
                               'failed', (select count(*) from u where meta_status = 'failed'),
                               'last', (select max(meta_at) from signup_sources where meta_status = 'sent')),
    'spend', (select jsonb_agg(jsonb_build_object('id', id, 'campaign', campaign, 'platform', platform, 'amount', amount, 'from', spent_from, 'to', spent_to)
               order by spent_from desc, created_at desc) from (select * from ad_spend order by spent_from desc, created_at desc limit 30) x)
  ));
end $function$;
revoke all on function public.admin_ads(date, date) from public, anon;
grant execute on function public.admin_ads(date, date) to authenticated;
