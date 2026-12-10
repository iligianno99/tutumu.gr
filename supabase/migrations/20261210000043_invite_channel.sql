-- Business invitations as their own channel («Πρόσκληση επιχείρησης»): a visit that lands on /prosklisi/<token> gets channel
-- `invite` with the inviting business's slug as source, and a sign-up from an invitation (metadata `invite`, sent by signUp)
-- is credited the same way. Invitation tokens are no longer stored in the visit paths (only /prosklisi).
alter table public.site_sessions drop constraint site_sessions_channel_check;
alter table public.site_sessions add constraint site_sessions_channel_check check (channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite'));
alter table public.signup_sources drop constraint signup_sources_channel_check;
alter table public.signup_sources add constraint signup_sources_channel_check check (channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite'));

update public.site_sessions s set channel = 'invite', campaign = null,
  source = (select b.slug from public.invites i join public.businesses b on b.id = i.business_id where i.token = split_part(s.landing, '/', 3)),
  landing = '/prosklisi'
  where s.landing like '/prosklisi/%';
update public.site_visits set path = '/prosklisi' where path like '/prosklisi/%';

create or replace function public.track_visit(p_fp text, p_path text, p_channel text, p_source text, p_campaign text) returns void
language plpgsql security definer set search_path = public as $$
declare v record; ch text := case when p_channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite') then p_channel end;
  pth text := left(split_part(p_path, '?', 1), 200);
begin
  if coalesce(p_fp, '') = '' or coalesce(p_path, '') !~ '^/' then return; end if;
  -- An invitation link: the channel is the business that invited (its slug as source); the token is never stored.
  if pth like '/prosklisi/%' then
    if ch is not null then
      ch := 'invite';
      select b.slug into p_source from invites i join businesses b on b.id = i.business_id where i.token = split_part(pth, '/', 3);
      p_campaign := null;
    end if;
    pth := '/prosklisi';
  end if;
  select * into v from public.visit_session(left(p_fp, 600));
  insert into site_sessions (day, sess, channel, source, campaign, landing)
    values (v.d, v.s, ch, nullif(left(lower(p_source), 60), ''), nullif(left(p_campaign, 80), ''), case when ch is not null then pth end)
  on conflict (day, sess) do update set
    channel = coalesce(site_sessions.channel, excluded.channel), source = coalesce(site_sessions.source, excluded.source),
    campaign = coalesce(site_sessions.campaign, excluded.campaign), landing = coalesce(site_sessions.landing, excluded.landing);
  if pth like '/diaxeirisi%' then update site_sessions set staff = true where day = v.d and sess = v.s and not staff; end if;
  insert into site_visits (day, sess, path) values (v.d, v.s, pth);
  if auth.uid() is not null then insert into user_days (user_id, day) values (auth.uid(), v.d) on conflict do nothing; end if;
end $$;

create or replace function public.capture_signup_source() returns trigger
language plpgsql security definer set search_path = public as $$
declare s jsonb := new.raw_user_meta_data -> 'src'; ch text; seen timestamptz;
begin
  if jsonb_typeof(s) is distinct from 'object' then s := '{}'; end if;
  ch := s ->> 'c';
  if ch is null or ch not in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite') then ch := 'direct'; end if;
  -- Signed up from a business's invitation: credit that business.
  if coalesce(new.raw_user_meta_data ->> 'invite', '') <> '' then
    ch := 'invite';
    s := jsonb_build_object('s', (select b.slug from invites i join businesses b on b.id = i.business_id where i.token = new.raw_user_meta_data ->> 'invite'),
                            'l', '/prosklisi', 't', s ->> 't');
  end if;
  begin seen := to_timestamp((s ->> 't')::bigint / 1000.0); exception when others then seen := null; end;
  if seen > now() or seen < now() - interval '60 days' then seen := null; end if;
  insert into signup_sources (user_id, channel, source, campaign, landing, first_seen)
  values (new.id, ch, nullif(left(lower(s ->> 's'), 60), ''), nullif(left(s ->> 'm', 80), ''), nullif(left(split_part(s ->> 'l', '?', 1), 200), ''), seen)
  on conflict (user_id) do nothing;
  return new;
exception when others then return new; -- attribution must never block a sign-up
end $$;

CREATE OR REPLACE FUNCTION public.notify_admins_signup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); a record; b record; src text; subj text; body text; lnk text; v jsonb;
  names jsonb := '{"organic_search":"Οργανική αναζήτηση","direct":"Απευθείας","organic_social":"Social","referral":"Παραπομπή","ai":"AI βοηθός","email":"Email","paid_search":"Διαφήμιση αναζήτησης","paid_social":"Διαφήμιση social","display":"Display","video":"Video","sms":"SMS / Viber","other":"Άλλο","invite":"Πρόσκληση επιχείρησης"}';
begin
  if new.email like 'test-%' then return new; end if;
  select coalesce(names ->> s.channel, s.channel) || coalesce(' · ' || s.source, '') || coalesce(' · ' || s.campaign, '') into src from signup_sources s where s.user_id = new.id;
  if m ->> 'role' = 'business' then
    select z.name, z.address, z.types into b from businesses z where z.owner_id = new.id order by z.created_at desc limit 1;
    subj := 'admin_new_business';
    v := jsonb_build_object('επιχείρηση', coalesce(b.name, m ->> 'business_name', ''), 'όνομα', coalesce(m ->> 'name', ''), 'είδος', coalesce(array_to_string(b.types, ', '), ''), 'διεύθυνση', coalesce(b.address, ''));
    lnk := '/diaxeirisi/epixeiriseis?k=pending';
  else
    subj := 'admin_new_driver';
    v := jsonb_build_object('όνομα', coalesce(nullif(m ->> 'name', ''), 'χωρίς όνομα'));
    lnk := '/diaxeirisi/xristes/' || new.id;
  end if;
  v := v || jsonb_build_object('πηγή', coalesce(src, 'απευθείας / άγνωστη'));
  for a in select id from profiles where role = 'admin' loop
    perform public.notify_tpl(a.id, subj, v, lnk);
  end loop;
  return new;
exception when others then return new; -- never block a sign-up
end $function$;
