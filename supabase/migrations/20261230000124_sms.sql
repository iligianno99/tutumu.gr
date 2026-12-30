-- SMS through Brevo (owner, 30/12/2026): only where a delay costs (fines, missed bookings, parking),
-- plus customers without an account. Everything else stays email + in-app.
-- Flow: notify_tpl() (or the guest helpers) → queue_sms() writes sms_log 'queued' → cron send_sms() every 5 min
-- sends queued rows within 09:00–21:00 Athens (parking any time) through brevo_sms() → the next run reads
-- Brevo's answer from net._http_response: 201 sent, 402 no credits, else failed.
-- sms_settings.mode: off (nothing queued), admin (only the admin's own phone; others logged as skipped), all.

create table if not exists public.sms_settings (
  id boolean primary key default true check (id),
  mode text not null default 'admin' check (mode in ('off', 'admin', 'all')),
  updated_at timestamptz not null default now()
);
insert into public.sms_settings (id) values (true) on conflict do nothing;
alter table public.sms_settings enable row level security;
create policy sms_settings_admin on public.sms_settings for all using (public.is_admin()) with check (public.is_admin());

create table if not exists public.sms_log (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid references public.profiles(id) on delete cascade,
  notification_id uuid references public.notifications(id) on delete set null,
  booking_id uuid references public.bookings(id) on delete set null,
  name text not null default '',
  tpl text not null,
  phone text not null,
  body text not null,
  link text not null default '',
  code text not null unique default substr(translate(encode(extensions.gen_random_bytes(6), 'base64'), '+/=', 'xyz'), 1, 7),
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'no_credits', 'failed', 'skipped')),
  reason text not null default '',
  req_id bigint,
  sent_at timestamptz,
  clicked_at timestamptz
);
create index if not exists sms_log_status on public.sms_log (status, created_at);
create index if not exists sms_log_user on public.sms_log (user_id, created_at);
alter table public.sms_log enable row level security;
create policy sms_log_admin on public.sms_log for select using (public.is_admin());

alter table public.email_templates add column if not exists sms text not null default '';
alter table public.email_templates add column if not exists def_sms text not null default '';
alter table public.profiles add column if not exists sms_opt_out boolean not null default false;

-- Greek mobile → 3069xxxxxxxx (Brevo's format), else null.
create or replace function public.sms_phone(p text) returns text language sql immutable as $$
  select case when d ~ '^69\d{8}$' then '30' || d when d ~ '^3069\d{8}$' then d when d ~ '^003069\d{8}$' then substr(d, 3) end
  from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') d) x
$$;

-- Queue one SMS; the text gets the short link at the end. Returns the row id (null when not queued).
create or replace function public.queue_sms(p_user uuid, p_phone text, p_name text, p_key text, p_vars jsonb, p_link text,
  p_notification uuid default null, p_booking uuid default null, p_meta jsonb default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare t email_templates; mode text; ph text; st text := 'queued'; why text := ''; v_id uuid; adm boolean := false; days int;
begin
  select * into t from email_templates where key = p_key;
  if t.key is null or coalesce(t.sms, '') = '' then return null; end if;
  select s.mode into mode from sms_settings s;
  if coalesce(mode, 'off') = 'off' then return null; end if;
  if p_user is not null then
    if exists (select 1 from profiles where profiles.id = p_user and (email like 'test-%' or sms_opt_out)) then return null; end if;
    adm := exists (select 1 from profiles where profiles.id = p_user and role = 'admin');
  end if;
  -- Due reminders: only the last week and after expiry (not the 30-day one), at most one SMS a day per person.
  if p_key = 'due_reminder' then
    days := (p_meta->>'due_on')::date - (now() at time zone 'Europe/Athens')::date;
    if days is null or days > 7 then return null; end if;
    if exists (select 1 from sms_log l where l.user_id = p_user and l.tpl = 'due_reminder'
      and (l.created_at at time zone 'Europe/Athens')::date = (now() at time zone 'Europe/Athens')::date) then return null; end if;
  end if;
  ph := public.sms_phone(p_phone);
  if ph is null then return null; end if;
  if mode = 'admin' and not adm then st := 'skipped'; why := 'Δοκιμαστική λειτουργία: στέλνονται μόνο στο κινητό του διαχειριστή'; end if;
  insert into sms_log (user_id, notification_id, booking_id, name, tpl, phone, body, link, status, reason)
  values (p_user, p_notification, p_booking, coalesce(p_name, ''), p_key, ph, left(tpl_fill(t.sms, p_vars), 300), coalesce(p_link, ''), st, why)
  returning sms_log.id into v_id;
  return v_id;
end $$;

-- Phone of a user: own mobile; businesses fall back to the business mobile.
create or replace function public.user_sms_phone(p_user uuid) returns text language sql stable security definer set search_path = public as $$
  select coalesce(public.sms_phone(p.phone), (select public.sms_phone(b.mobile) from businesses b where b.owner_id = p.id order by b.created_at limit 1))
  from profiles p where p.id = p_user
$$;

create or replace function public.notify_tpl(p_user uuid, p_key text, p_vars jsonb, p_link text, p_meta jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare t email_templates; nid uuid;
begin
  if p_user is null then return; end if;
  select * into t from email_templates where key = p_key;
  if t.key is null then return; end if;
  insert into notifications (user_id, channel, subject, body, link, button, emoji, tpl, meta)
  values (p_user, case when t.email then 'email' else 'inapp' end, left(tpl_fill(t.subject, p_vars), 200), left(tpl_fill(t.body, p_vars), 4000),
          coalesce(p_link, ''), tpl_fill(t.button, p_vars), t.emoji, t.key, p_meta)
  returning id into nid;
  if coalesce(t.sms, '') <> '' then
    perform public.queue_sms(p_user, public.user_sms_phone(p_user), (select name from profiles where id = p_user), p_key, p_vars, coalesce(p_link, ''), nid, null, p_meta);
  end if;
end $$;

create or replace function public.notify_tpl(p_user uuid, p_key text, p_vars jsonb, p_link text default '')
returns void language sql security definer set search_path = public as $$
  select public.notify_tpl(p_user, p_key, p_vars, p_link, null::jsonb)
$$;

-- Customers without an account: the invitation's phone, link to the invitation.
create or replace function public.queue_sms_guest(p_invite uuid, p_key text, p_vars jsonb, p_booking uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare inv invites; car text;
begin
  select * into inv from invites where id = p_invite;
  if inv.id is null or inv.claimed_at is not null or coalesce(inv.email, '') like 'test-%' then return null; end if;
  car := trim(coalesce(inv.brand, '') || ' ' || coalesce(inv.model, ''));
  return public.queue_sms(null, inv.phone, inv.name, p_key,
    p_vars || jsonb_build_object('όνομα', coalesce(nullif(split_part(trim(inv.name), ' ', 1), ''), ''), 'αυτοκίνητο', coalesce(nullif(car, ''), 'το αυτοκίνητο')),
    '/prosklisi/' || inv.token, null, p_booking);
end $$;

-- Guest reminder the day before (15:02, after booking_reminders), once per booking.
create or replace function public.sms_guest_tomorrow() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; tomorrow date := (now() at time zone 'Europe/Athens')::date + 1;
begin
  for r in
    select bk.id, bk.invite_id, z.name bname, coalesce(nullif(bk.address, ''), z.address) address, s.name sname, bk.starts_at, bk.slot_label
    from bookings bk join invites i on i.id = bk.invite_id join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    where bk.status = 'approved' and bk.owner_id is null and i.claimed_at is null and public.sms_phone(i.phone) is not null
      and (bk.starts_at at time zone 'Europe/Athens')::date = tomorrow
      and not exists (select 1 from sms_log l where l.booking_id = bk.id and l.tpl = 'booking_tomorrow_guest')
  loop
    if public.queue_sms_guest(r.invite_id, 'booking_tomorrow_guest', jsonb_build_object('επιχείρηση', r.bname, 'υπηρεσία', coalesce(r.sname, 'Ραντεβού'),
      'διεύθυνση', case when coalesce(r.address, '') = '' then '' else 'Διεύθυνση: ' || r.address || '.' end,
      'ώρα', case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end), r.id) is not null then
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

create or replace function public.brevo_sms(p_to text, p_text text, p_tag text default 'app') returns bigint
language plpgsql security definer set search_path = public as $$
declare api_key text := public.secret('brevo_api_key');
begin
  if api_key is null or coalesce(p_to, '') = '' then return null; end if;
  return net.http_post(
    url := 'https://api.brevo.com/v3/transactionalSMS/sms',
    headers := jsonb_build_object('api-key', api_key, 'Content-Type', 'application/json', 'Accept', 'application/json'),
    body := jsonb_build_object('sender', 'Tutumu', 'recipient', p_to, 'content', p_text, 'type', 'transactional', 'tag', p_tag, 'unicodeEnabled', true));
end $$;

create or replace function public.sms_text(p_body text, p_code text) returns text language sql stable security definer set search_path = public as $$
  select p_body || ' ' || regexp_replace(coalesce(public.secret('site_url'), 'https://tutumu.gr'), '^https?://(www\.)?', '') || '/s/' || p_code
$$;

create or replace function public.send_sms() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; hr int := extract(hour from now() at time zone 'Europe/Athens'); req bigint;
begin
  -- 1. Answers of earlier sends.
  for r in select l.id, h.status_code, h.content, h.error_msg from sms_log l join net._http_response h on h.id = l.req_id where l.status = 'sending' loop
    update sms_log set
      status = case when r.status_code between 200 and 299 then 'sent' when r.status_code = 402 then 'no_credits' else 'failed' end,
      reason = case when r.status_code between 200 and 299 then '' when r.status_code = 402 then 'Δεν υπάρχουν SMS credits στο Brevo'
               else left(coalesce(r.status_code::text || ' ', '') || coalesce(r.content, r.error_msg, ''), 300) end,
      sent_at = case when r.status_code between 200 and 299 then now() end
    where id = r.id;
  end loop;
  update sms_log set status = 'failed', reason = 'Καμία απάντηση από το Brevo' where status = 'sending' and created_at < now() - interval '1 day';
  -- 2. Too old to be useful.
  update sms_log set status = 'skipped', reason = 'Έληξε πριν σταλεί' where status = 'queued' and created_at < now() - interval '20 hours';
  if public.secret('brevo_api_key') is null then return 0; end if;
  -- 3. Send.
  for r in select * from sms_log where status = 'queued' and (tpl = 'parking_ending' or hr between 9 and 20)
    order by created_at limit 50 for update skip locked loop
    req := public.brevo_sms(r.phone, public.sms_text(r.body, r.code), r.tpl);
    update sms_log set status = case when req is null then 'failed' else 'sending' end, req_id = req,
      reason = case when req is null then 'Λείπει το κλειδί Brevo' else '' end where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Short link /s/<code>: marks the click and gives the page (and marks the notification clicked too).
create or replace function public.sms_click(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare l sms_log;
begin
  select * into l from sms_log where code = p_code;
  if l.id is null then return null; end if;
  update sms_log set clicked_at = coalesce(clicked_at, now()) where id = l.id;
  if l.notification_id is not null then update notifications set clicked_at = coalesce(clicked_at, now()) where id = l.notification_id; end if;
  return coalesce(nullif(l.link, ''), '/');
end $$;

-- Test SMS of a template to the admin's own phone (sent at once, outside quiet hours, whatever the mode).
create or replace function public.admin_sms_test(p_key text, p_text text) returns text
language plpgsql security definer set search_path = public as $$
declare ph text; t email_templates; v_id uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  ph := public.user_sms_phone(auth.uid());
  if ph is null then return 'Βάλε κινητό στο προφίλ σου για να λάβεις δοκιμή.'; end if;
  select * into t from email_templates where key = p_key;
  insert into sms_log (user_id, name, tpl, phone, body, link)
  values (auth.uid(), 'Δοκιμή', coalesce(t.key, 'test'), ph, '[Δοκιμή] ' || left(tpl_fill(coalesce(p_text, ''), coalesce(t.sample, '{}'::jsonb)), 280), '/')
  returning sms_log.id into v_id;
  update sms_log set status = 'sending', req_id = public.brevo_sms(phone, public.sms_text(body, code), 'test') where sms_log.id = v_id;
  return null;
end $$;

-- SMS texts (short: the link is added at the end). Only the templates the owner approved.
update email_templates set sms = x.s, def_sms = x.s from (values
  ('due_reminder', '{προθεσμία} {αυτοκίνητο} {πινακίδα}: λήξη {ημερομηνία} ({κατάσταση}).'),
  ('booking_tomorrow', 'Αύριο {ώρα}: ραντεβού, {επιχείρηση}.'),
  ('booking_tomorrow_guest', 'Αύριο {ώρα}: ραντεβού για το {αυτοκίνητο}, {επιχείρηση}.'),
  ('booking_ready', 'Το {αυτοκίνητο} είναι έτοιμο για παραλαβή, {επιχείρηση}.'),
  ('booking_ready_guest', 'Το {αυτοκίνητο} είναι έτοιμο για παραλαβή, {επιχείρηση}.'),
  ('booking_cancelled', 'Ακυρώθηκε το ραντεβού {πότε}, {επιχείρηση}.'),
  ('booking_moved', 'Νέα ώρα ραντεβού: {πότε}, {επιχείρηση}.'),
  ('parking_ending', 'Η στάθμευση του {αυτοκίνητο} λήγει στις {ώρα}.'),
  ('booking_request_business', 'Νέο αίτημα ραντεβού: {πότε}, {υπηρεσία}.')
) x(k, s) where key = x.k;

-- Guest «ready»: queue right where the email is sent.
do $do$
declare d text := pg_get_functiondef('public.booking_notify()'::regprocedure); n text;
begin
  n := replace(d, $a$      select * into inv from invites where id = new.invite_id;
$a$, $a$      select * into inv from invites where id = new.invite_id;
      perform public.queue_sms_guest(new.invite_id, 'booking_ready_guest', v, new.id);
$a$);
  if n = d then raise exception 'booking_notify patch did not apply'; end if;
  execute n;
end $do$;

revoke execute on function public.queue_sms(uuid, text, text, text, jsonb, text, uuid, uuid, jsonb), public.user_sms_phone(uuid),
  public.queue_sms_guest(uuid, text, jsonb, uuid), public.sms_guest_tomorrow(), public.brevo_sms(text, text, text),
  public.send_sms(), public.sms_text(text, text) from public, anon, authenticated;
revoke execute on function public.admin_sms_test(text, text) from public, anon;
grant execute on function public.admin_sms_test(text, text) to authenticated;
grant execute on function public.sms_click(text) to anon, authenticated;

select cron.schedule('tutumu-send-sms', '*/5 * * * *', 'select public.send_sms()');
select cron.schedule('tutumu-sms-guest-tomorrow', '2 15 * * *', 'select public.sms_guest_tomorrow()');
