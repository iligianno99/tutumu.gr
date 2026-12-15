-- Google sign-ups: the admin «Νέος οδηγός» notification is written by the auth.users trigger,
-- before /auth/callback calls set_signup_source(), so it said «Απευθείας» even for visitors from Facebook.
-- set_signup_source() now also corrects that notification (in-app text, and the email if the cron has not sent it yet).
create or replace function public.set_signup_source(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ch text := p ->> 'c'; seen timestamptz; src text;
  names jsonb := '{"organic_search":"Οργανική αναζήτηση","direct":"Απευθείας","organic_social":"Social","referral":"Παραπομπή","ai":"AI βοηθός","email":"Email","paid_search":"Διαφήμιση αναζήτησης","paid_social":"Διαφήμιση social","display":"Display","video":"Video","sms":"SMS / Viber","other":"Άλλο","invite":"Πρόσκληση επιχείρησης","friend":"Σύσταση φίλου"}';
begin
  if uid is null or jsonb_typeof(p) is distinct from 'object' then return; end if;
  if not exists (select 1 from auth.users where id = uid and created_at > now() - interval '15 minutes') then return; end if;
  if ch is null or ch not in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other') then return; end if;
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
end $$;
revoke execute on function public.set_signup_source(jsonb) from public, anon;
grant execute on function public.set_signup_source(jsonb) to authenticated;

-- The one Google sign-up already noted as «Απευθείας» (15/12): correct the in-app text from its stored source.
update notifications n set body = replace(n.body, 'Απευθείας', 'Social · ' || s.source || coalesce(' · ' || s.campaign, ''))
  from signup_sources s
  where n.tpl = 'admin_new_driver' and n.link = '/diaxeirisi/xristes/' || s.user_id and s.channel = 'organic_social'
    and n.body like '%Απευθείας%' and n.created_at > '2026-12-15';
