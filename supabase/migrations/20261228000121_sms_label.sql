-- SMS and Viber apart (owner, 28/12/2026): Viber links count as Social (source viber), so channel sms is just «SMS»
-- in the admin sign-up notifications too (lib/channels.ts CHANNEL_L). Only the label inside the two functions changes.
do $$
declare f text;
begin
  foreach f in array array['notify_admins_signup()', 'set_signup_source(jsonb)'] loop
    execute replace(pg_get_functiondef(('public.' || f)::regprocedure), '"sms":"SMS / Viber"', '"sms":"SMS"');
  end loop;
end $$;
