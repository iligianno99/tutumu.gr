-- Visit channels, two fixes.
-- 1. Instagram adds utm_source=ig to links shared from its app (and Facebook sometimes fb): store them as instagram/facebook
--    (classify() in lib/channels.ts does the same for new visits; this also covers sign-up sources).
-- 2. A session that started «direct» kept that channel when a later page load the same day came from a tagged link
--    (flyer, email, invitation…), but took that link's source and campaign: e.g. «flyer · Απευθείας». Now a non-direct
--    hit replaces a direct start as a whole (channel, source, campaign, landing); a non-direct start is never replaced.

create or replace function public.track_visit(p_fp text, p_path text, p_channel text, p_source text, p_campaign text)
returns void language plpgsql security definer set search_path = public as $$
declare v record; ch text := case when p_channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite','friend','print') then p_channel end;
  pth text := left(split_part(p_path, '?', 1), 200);
  src text := nullif(left(lower(trim(p_source)), 60), '');
begin
  if coalesce(p_fp, '') = '' or coalesce(p_path, '') !~ '^/' then return; end if;
  src := case src when 'ig' then 'instagram' when 'fb' then 'facebook' else src end;
  -- An invitation link: the channel is the business that invited (its slug as source); the token is never stored.
  if pth like '/prosklisi/%' then
    if ch is not null then
      ch := 'invite';
      select b.slug into src from invites i join businesses b on b.id = i.business_id where i.token = split_part(pth, '/', 3);
      p_campaign := null;
    end if;
    pth := '/prosklisi';
  end if;
  select * into v from public.visit_session(left(p_fp, 600));
  insert into site_sessions (day, sess, channel, source, campaign, landing)
    values (v.d, v.s, ch, src, nullif(left(p_campaign, 80), ''), case when ch is not null then pth end)
  on conflict (day, sess) do update set
    channel = case when (coalesce(site_sessions.channel, 'direct') = 'direct' and coalesce(excluded.channel, 'direct') <> 'direct') then excluded.channel else coalesce(site_sessions.channel, excluded.channel) end,
    source = case when (coalesce(site_sessions.channel, 'direct') = 'direct' and coalesce(excluded.channel, 'direct') <> 'direct') then excluded.source else site_sessions.source end,
    campaign = case when (coalesce(site_sessions.channel, 'direct') = 'direct' and coalesce(excluded.channel, 'direct') <> 'direct') then excluded.campaign else site_sessions.campaign end,
    landing = case when (coalesce(site_sessions.channel, 'direct') = 'direct' and coalesce(excluded.channel, 'direct') <> 'direct') then excluded.landing else coalesce(site_sessions.landing, excluded.landing) end;
  if pth like '/diaxeirisi%' then update site_sessions set staff = true where day = v.d and sess = v.s and not staff; end if;
  insert into site_visits (day, sess, path) values (v.d, v.s, pth);
  if auth.uid() is not null then insert into user_days (user_id, day) values (auth.uid(), v.d) on conflict do nothing; end if;
end $$;

-- Existing rows.
update site_sessions set source = case source when 'ig' then 'instagram' else 'facebook' end where source in ('ig', 'fb');
update signup_sources set source = case source when 'ig' then 'instagram' else 'facebook' end where source in ('ig', 'fb');
-- Direct sessions that later took a tagged link's source: give them that link's channel.
update site_sessions s set channel = case
    when s.campaign = 'biz-flyer' or s.source = 'flyer' then 'print'
    when s.source = 'brevo' then 'email'
    when s.source in ('google', 'bing') then 'organic_search'
    when exists (select 1 from businesses b where b.slug = s.source) then 'invite'
    else s.channel end
  where s.channel = 'direct' and s.source is not null;
update site_sessions set channel='invite' where channel='direct' and source='synergeio-giannis-chalandri';
