-- Channel «Έντυπα / QR» (print): printed flyers with a QR code. utm_medium print|qr|flyer (classify() in lib/channels.ts).
alter table public.site_sessions drop constraint site_sessions_channel_check;
alter table public.site_sessions add constraint site_sessions_channel_check check (channel = any (array['direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite','friend','print']));
alter table public.signup_sources drop constraint signup_sources_channel_check;
alter table public.signup_sources add constraint signup_sources_channel_check check (channel = any (array['direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other','invite','friend','print']));

do $$
declare f text;
begin
  f := pg_get_functiondef('public.track_visit(text,text,text,text,text)'::regprocedure);
  if position('''friend''' in f) = 0 then raise exception 'track_visit: list not found'; end if;
  execute replace(f, '''invite'',''friend''', '''invite'',''friend'',''print''');
  f := pg_get_functiondef('public.capture_signup_source()'::regprocedure);
  if position('''invite'',''friend''' in f) = 0 then raise exception 'capture_signup_source: list not found'; end if;
  execute replace(f, '''invite'',''friend''', '''invite'',''friend'',''print''');
  f := pg_get_functiondef('public.notify_admins_signup()'::regprocedure);
  execute replace(f, '"friend":"Σύσταση φίλου"}', '"friend":"Σύσταση φίλου","print":"Έντυπα / QR"}');
  f := pg_get_functiondef('public.set_signup_source(jsonb)'::regprocedure);
  f := replace(f, '''referral'',''other'')', '''referral'',''other'',''print'')');
  execute replace(f, '"friend":"Σύσταση φίλου"}', '"friend":"Σύσταση φίλου","print":"Έντυπα / QR"}');
end $$;
