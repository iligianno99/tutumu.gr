-- Google sign-ups lost «Σύσταση φίλου» and «Πρόσκληση επιχείρησης»: set_signup_source() accepted only the older channels,
-- so a share link (?ref=) or invitation touch was dropped and the account stayed «Απευθείας» (27/12/2026, two CodeX referrals).
CREATE OR REPLACE FUNCTION public.set_signup_source(p jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare uid uuid := auth.uid(); ch text := p ->> 'c'; seen timestamptz; src text;
  names jsonb := '{"organic_search":"Οργανική αναζήτηση","direct":"Απευθείας","organic_social":"Social","referral":"Παραπομπή","ai":"AI βοηθός","email":"Email","paid_search":"Διαφήμιση αναζήτησης","paid_social":"Διαφήμιση social","display":"Display","video":"Video","sms":"SMS / Viber","other":"Άλλο","invite":"Πρόσκληση επιχείρησης","friend":"Σύσταση φίλου","print":"Έντυπα / QR"}';
begin
  if uid is null or jsonb_typeof(p) is distinct from 'object' then return; end if;
  if not exists (select 1 from auth.users where id = uid and created_at > now() - interval '15 minutes') then return; end if;
  if ch is null or ch not in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','print','friend','invite') then return; end if;
  begin seen := to_timestamp((p ->> 't')::bigint / 1000.0); exception when others then seen := null; end;
  if seen > now() or seen < now() - interval '60 days' then seen := null; end if;
  insert into signup_sources (user_id, channel, source, campaign, landing, first_seen)
  values (uid, ch, nullif(left(lower(p ->> 's'), 60), ''), nullif(left(p ->> 'm', 80), ''), nullif(left(split_part(p ->> 'l', '?', 1), 200), ''), seen)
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
