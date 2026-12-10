-- «Σύσταση φίλου»: every user has a short ref_code; a visit to any page with ?ref=<code> gets channel `friend`
-- with the code as source (lib/channels.ts classify()), and a sign-up from it is credited the same way.
alter table public.profiles add column if not exists ref_code text;
update public.profiles set ref_code = lower(substr(md5(gen_random_uuid()::text), 1, 8)) where ref_code is null;
alter table public.profiles alter column ref_code set default lower(substr(md5(gen_random_uuid()::text), 1, 8));
alter table public.profiles alter column ref_code set not null;
create unique index if not exists profiles_ref_code on public.profiles (ref_code);

alter table public.site_sessions drop constraint site_sessions_channel_check;
alter table public.site_sessions add constraint site_sessions_channel_check check (channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite','friend'));
alter table public.signup_sources drop constraint signup_sources_channel_check;
alter table public.signup_sources add constraint signup_sources_channel_check check (channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite','friend'));

-- Add 'friend' to the channel lists of the functions that check them.
do $$ begin
  execute replace(pg_get_functiondef('public.track_visit(text,text,text,text,text)'::regprocedure), '''other'',''invite'')', '''other'',''invite'',''friend'')');
  execute replace(pg_get_functiondef('public.capture_signup_source()'::regprocedure), '''other'',''invite'')', '''other'',''invite'',''friend'')');
  execute replace(pg_get_functiondef('public.set_signup_source(jsonb)'::regprocedure), '''display'',''referral'',''other'')', '''display'',''referral'',''other'',''friend'')');
  execute replace(pg_get_functiondef('public.notify_admins_signup()'::regprocedure), '"invite":"Πρόσκληση επιχείρησης"}', '"invite":"Πρόσκληση επιχείρησης","friend":"Σύσταση φίλου"}');
end $$;

-- Who invited whom (admin): the profile behind a ref code.
create or replace function public.ref_owner(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then (select coalesce(nullif(name, ''), email) from profiles where ref_code = lower(p_code)) end
$$;
revoke execute on function public.ref_owner(text) from public, anon;
grant execute on function public.ref_owner(text) to authenticated;
