-- Google sign-ups carry no metadata, so capture_signup_source() records them as direct. Right after the
-- OAuth callback the new user sends their first touch (lib/touch.ts) once; only a fresh, still-direct row changes.
create or replace function public.set_signup_source(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); ch text := p ->> 'c'; seen timestamptz;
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
end $$;
revoke execute on function public.set_signup_source(jsonb) from public, anon;
grant execute on function public.set_signup_source(jsonb) to authenticated;
