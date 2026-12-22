-- Booking emails (owner's request, 22/12):
-- 1. The business gets an email when it books a customer itself (template booking_by_business_biz).
-- 2. The invitation email names the booking with weekday, date and time (from the booking itself).
-- 3. Customers without an account (booked through an invitation with an email) get the reminder the day before
--    (template booking_tomorrow_guest, sent once: bookings.guest_reminded_at). admin_notification_log shows both.

alter table public.bookings add column if not exists guest_reminded_at timestamptz;

insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values
 ('booking_by_business_biz', 'business', 105, 'Κλείσατε ραντεβού', 'Όταν η επιχείρηση κλείνει η ίδια ραντεβού για πελάτη (Νέα καταχώριση).',
  'Κλείστηκε ραντεβού: {πότε}', '{πελάτης} · {αυτοκίνητο} · {υπηρεσία}', 'Τα ραντεβού',
  array['πελάτης','αυτοκίνητο','υπηρεσία','πότε','επιχείρηση'],
  '{"πελάτης":"Νίκος Παπαδόπουλος","αυτοκίνητο":"VW Golf ΙΚΧ1234","υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30","επιχείρηση":"Συνεργείο Γιάννης"}', true,
  'Κλείστηκε ραντεβού: {πότε}', '{πελάτης} · {αυτοκίνητο} · {υπηρεσία}', 'Τα ραντεβού', '📅', '📅'),
 ('booking_tomorrow_guest', 'customer', 320, 'Υπενθύμιση ραντεβού (χωρίς λογαριασμό)', 'Την προηγούμενη μέρα, σε πελάτη χωρίς λογαριασμό που η επιχείρηση του έκλεισε ραντεβού και έδωσε το email του.',
  'Αύριο: ραντεβού {ώρα}', 'Γεια σου {όνομα}! Αύριο {ώρα} έχεις ραντεβού στη {επιχείρηση} για {υπηρεσία} ({αυτοκίνητο}). {διεύθυνση}. Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού σου και παίρνεις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service.', 'Δημιούργησε λογαριασμό',
  array['όνομα','επιχείρηση','υπηρεσία','αυτοκίνητο','ώρα','διεύθυνση'],
  '{"όνομα":"Νίκο","επιχείρηση":"Συνεργείο Γιάννης","υπηρεσία":"Service με λάδια","αυτοκίνητο":"VW Golf","ώρα":"στις 09:30","διεύθυνση":"Λεωφ. Αθηνών 12, Ασπρόπυργος"}', true,
  'Αύριο: ραντεβού {ώρα}', 'Γεια σου {όνομα}! Αύριο {ώρα} έχεις ραντεβού στη {επιχείρηση} για {υπηρεσία} ({αυτοκίνητο}). {διεύθυνση}. Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού σου και παίρνεις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service.', 'Δημιούργησε λογαριασμό', '⏰', '⏰')
on conflict (key) do nothing;

create or replace function public.booking_notify()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare bname text; bowner uuid; sname text; when_txt text; v jsonb; cust text; car text;
begin
  select name, owner_id into bname, bowner from businesses where id = new.business_id;
  select name into sname from services where id = new.service_id;
  when_txt := public.booking_when(new.starts_at, new.slot_label);
  v := jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt);
  if tg_op = 'INSERT' then
    if new.created_by = bowner then
      perform public.notify_tpl(new.owner_id, 'booking_by_business', v, '/rantevou');
      if new.owner_id is not null then
        select p.name into cust from profiles p where p.id = new.owner_id;
        select trim(c.brand || ' ' || coalesce(c.model, '') || ' ' || c.plate) into car from cars c where c.id = new.car_id;
      else
        select coalesce(nullif(i.name, ''), 'Πελάτης'), trim(coalesce(i.brand, '') || ' ' || coalesce(i.model, '') || ' ' || coalesce(i.plate, '')) into cust, car from invites i where i.id = new.invite_id;
      end if;
      perform public.notify_tpl(bowner, 'booking_by_business_biz', v || jsonb_build_object('πελάτης', coalesce(cust, ''), 'αυτοκίνητο', coalesce(car, '')), '/epixeirisi/rantevou');
    else
      perform public.notify_tpl(bowner, 'booking_request_business', v || jsonb_build_object('σημείωση', coalesce(new.note, '')), '/epixeirisi/rantevou');
      perform public.notify_tpl(new.owner_id, 'booking_requested', v, '/rantevou');
    end if;
  elsif new.status <> old.status then
    if new.status = 'cancelled' and old.owner_id = auth.uid() then
      perform public.notify_tpl(bowner, 'booking_cancelled_driver', v, '/epixeirisi/rantevou');
      perform public.notify_tpl(new.owner_id, 'booking_cancelled_self', v, '/rantevou');
    elsif new.status in ('approved','cancelled','no_show') then
      perform public.notify_tpl(new.owner_id, case new.status when 'approved' then 'booking_approved' when 'cancelled' then 'booking_cancelled' else 'booking_no_show' end, v, '/rantevou');
    end if;
  end if;
  return new;
end $function$;

create or replace function public.send_invite_emails()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0; link text; subj text; txt text; t email_templates; v jsonb; btn text; what text;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  select * into t from email_templates where key = 'invite';
  if t.key is null or not t.email then return 0; end if;
  for r in
    select i.id, i.token, i.name, i.email, i.brand, i.model, i.plate, i.summary, b.name bname
    from invites i join businesses b on b.id = i.business_id
    where i.email <> '' and i.email_sent_at is null and i.claimed_at is null and i.created_at > now() - interval '2 days'
    order by i.created_at limit 100
    for update of i skip locked
  loop
    -- A booking is named from the booking itself (weekday, date, time), not from the form's summary.
    select 'ραντεβού' || coalesce(' για «' || s.name || '»', '') || ' ' || public.booking_when(bk.starts_at, bk.slot_label) into what
      from bookings bk left join services s on s.id = bk.service_id
      where bk.invite_id = r.id and bk.status = 'approved' order by bk.starts_at limit 1;
    link := site || '/prosklisi/' || r.token;
    v := jsonb_build_object('όνομα', r.name, 'επιχείρηση', r.bname, 'αυτοκίνητο', trim(r.brand || ' ' || r.model), 'πινακίδα', r.plate, 'καταγραφή', coalesce(what, r.summary));
    subj := tpl_fill(t.subject, v); txt := tpl_fill(t.body, v); btn := coalesce(nullif(tpl_fill(t.button, v), ''), 'Δημιούργησε λογαριασμό');
    perform public.brevo_send(r.email, r.name, public.email_subject(subj, t.emoji), txt || E'\n\n' || link,
      public.email_html(subj, txt, btn, link, 'Λαμβάνεις αυτό το email επειδή η ' || r.bname || ' καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.'),
      'invite');
    update invites set email_sent_at = now() where id = r.id;
    n := n + 1;
    what := null;
  end loop;
  return n;
end $function$;

create or replace function public.booking_reminders()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare r record; n int := 0; tomorrow date := (now() at time zone 'Europe/Athens')::date + 1;
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app'); t email_templates; v jsonb; subj text; txt text; link text;
begin
  for r in
    select bk.owner_id, z.name bname, z.address, s.name sname, bk.starts_at, bk.slot_label
    from bookings bk join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    where bk.status = 'approved' and bk.owner_id is not null and (bk.starts_at at time zone 'Europe/Athens')::date = tomorrow
  loop
    perform public.notify_tpl(r.owner_id, 'booking_tomorrow', jsonb_build_object('επιχείρηση', r.bname, 'υπηρεσία', coalesce(r.sname, ''), 'διεύθυνση', coalesce(r.address, ''),
      'ώρα', case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end), '/rantevou');
    n := n + 1;
  end loop;

  -- Customers without an account: email the invitation address once, with the invitation link.
  select * into t from email_templates where key = 'booking_tomorrow_guest';
  if t.key is not null and t.email and public.secret('brevo_api_key') is not null then
    for r in
      select bk.id, i.token, i.name, i.email, trim(coalesce(i.brand, '') || ' ' || coalesce(i.model, '')) car,
        z.name bname, coalesce(nullif(bk.address, ''), z.address) address, s.name sname, bk.starts_at, bk.slot_label
      from bookings bk join invites i on i.id = bk.invite_id join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
      where bk.status = 'approved' and bk.owner_id is null and bk.guest_reminded_at is null and i.claimed_at is null
        and coalesce(i.email, '') <> '' and (bk.starts_at at time zone 'Europe/Athens')::date = tomorrow
      for update of bk skip locked
    loop
      v := jsonb_build_object('όνομα', coalesce(nullif(split_part(trim(r.name), ' ', 1), ''), ''), 'επιχείρηση', r.bname, 'υπηρεσία', coalesce(r.sname, 'το ραντεβού σου'),
        'αυτοκίνητο', r.car, 'διεύθυνση', coalesce(r.address, ''),
        'ώρα', case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end);
      subj := tpl_fill(t.subject, v); txt := replace(replace(tpl_fill(t.body, v), '()', ''), ' . ', ' ');
      txt := regexp_replace(txt, '\s+\.', '.', 'g');
      link := site || '/prosklisi/' || r.token;
      perform public.brevo_send(r.email, r.name, public.email_subject(subj, t.emoji), txt || E'\n\n' || link,
        public.email_html(subj, txt, coalesce(nullif(tpl_fill(t.button, v), ''), 'Δημιούργησε λογαριασμό'), link,
          'Λαμβάνεις αυτό το email επειδή η ' || r.bname || ' σου έκλεισε ραντεβού με αυτό το email.'),
        'booking_tomorrow_guest');
      update bookings set guest_reminded_at = now() where id = r.id;
      n := n + 1;
    end loop;
  end if;
  return n;
end $function$;
revoke execute on function public.booking_reminders() from public, anon, authenticated;
revoke execute on function public.send_invite_emails() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_notification_log(p_days integer DEFAULT 7, p_ahead integer DEFAULT 7)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  p_days := least(greatest(coalesce(p_days, 7), 1), 90);
  p_ahead := least(greatest(coalesce(p_ahead, 7), 1), 30);

  with recent as (
    select nt.created_at as at, coalesce(nt.tpl, case when exists (select 1 from admin_messages m where m.user_id = nt.user_id
             and abs(extract(epoch from m.created_at - nt.created_at)) < 5) then 'admin_message' else '' end) as tpl,
      nt.emoji, nt.subject, nt.user_id, p.name, p.role::text as role, p.email like 'test-%' as test,
      nt.channel = 'email' as email,
      case when nt.channel <> 'email' then 'inapp'
           when nt.sent_at is not null then 'sent'
           when nt.created_at > now() - interval '2 days' then 'queued'
           else 'not_sent' end as status,
      nt.sent_at, nt.read_at, nt.clicked_at, nt.link
    from notifications nt join profiles p on p.id = nt.user_id
    where nt.created_at > now() - make_interval(days => p_days)
    union all
    select i.created_at, 'invite', '✉️', 'Πρόσκληση από ' || z.name, null, coalesce(nullif(i.name, ''), i.email), 'customer', i.email like 'test-%',
      true, case when i.email_sent_at is not null then 'sent' when coalesce(i.email, '') = '' then 'inapp' else 'queued' end,
      i.email_sent_at, null, i.claimed_at, null
    from invites i join businesses z on z.id = i.business_id
    where i.created_at > now() - make_interval(days => p_days)
    union all
    select bk.guest_reminded_at, 'booking_tomorrow_guest', '⏰', 'Αύριο: ραντεβού στη ' || z.name, null, coalesce(nullif(i.name, ''), i.email), 'customer', i.email like 'test-%',
      true, 'sent', bk.guest_reminded_at, null, null, null
    from bookings bk join invites i on i.id = bk.invite_id join businesses z on z.id = bk.business_id
    where bk.guest_reminded_at > now() - make_interval(days => p_days)
  ),
  runs as (
    select d::date as day, (d::date + t.tm) at time zone 'UTC' as at, t.job
    from generate_series(current_date, current_date + p_ahead, interval '1 day') d
    cross join (values ('due', time '06:00'), ('nocar', time '08:00'), ('booking', time '15:00')) t(job, tm)
  ),
  due as (
    select distinct on (x.car_id, x.kind, x.due_on, x.w) x.*
    from (
      select r.at, dd.car_id, dd.kind, dd.due_on, c.owner_id, c.brand || ' ' || c.model as car, c.plate, k.due_label,
        dd.due_on - (r.at at time zone 'Europe/Athens')::date as d,
        case when dd.due_on - (r.at at time zone 'Europe/Athens')::date between 23 and 30 then 30
             when dd.due_on - (r.at at time zone 'Europe/Athens')::date between 0 and 7 then 7
             when dd.due_on - (r.at at time zone 'Europe/Athens')::date between -7 and -1 then 0 end as w
      from runs r
      join car_due_dates dd on dd.due_on between r.day - 8 and r.day + 31
      join cars c on c.id = dd.car_id join job_kinds k on k.kind = dd.kind
      where r.job = 'due' and r.at > now() and r.at <= now() + make_interval(days => p_ahead)
    ) x
    where x.w is not null
      and not exists (select 1 from reminders_sent s where s.car_id = x.car_id and s.kind = x.kind and s.due_on = x.due_on and s.days_before = x.w)
    order by x.car_id, x.kind, x.due_on, x.w, x.at
  ),
  nocar as (
    select p.id, p.name, p.email, p.created_at, k.tpl,
      (select min(r.at) from runs r where r.job = 'nocar' and r.at > now()
         and r.at >= p.created_at + make_interval(days => k.after)) as at
    from profiles p
    cross join (values ('no_car_1', 1), ('no_car_2', 4)) k(tpl, after)
    where p.role = 'owner' and p.email not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at > now() - interval '6 days'
      and not exists (select 1 from cars c where c.owner_id = p.id)
      and not exists (select 1 from notifications nt where nt.user_id = p.id and nt.tpl = k.tpl)
  ),
  upcoming as (
    select due.at, 'due_reminder' as tpl, due.owner_id as user_id, p.name, p.email like 'test-%' as test,
      due.due_label || ' · ' || due.car || ' ' || due.plate as what,
      'λήγει ' || to_char(due.due_on, 'DD/MM/YYYY') || case when due.w = 0 then ' · μετά τη λήξη' else ' · ' || due.w || ' μέρες πριν' end as why,
      '/diaxeirisi/xristes/' || due.owner_id || '/' || due.car_id as link
    from due join profiles p on p.id = due.owner_id
    union all
    select r.at, 'booking_tomorrow', bk.owner_id, p.name, p.email like 'test-%',
      z.name || coalesce(' · ' || s.name, ''),
      'ραντεβού ' || to_char(bk.starts_at at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
      '/diaxeirisi/xristes/' || bk.owner_id
    from runs r
    join bookings bk on bk.status = 'approved' and (bk.starts_at at time zone 'Europe/Athens')::date = (r.at at time zone 'Europe/Athens')::date + 1
    join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    join profiles p on p.id = bk.owner_id
    where r.job = 'booking' and r.at > now() and r.at <= now() + make_interval(days => p_ahead)
    union all
    select r.at, 'booking_tomorrow_guest', null, coalesce(nullif(i.name, ''), i.email), i.email like 'test-%',
      z.name || coalesce(' · ' || s.name, ''),
      'ραντεβού ' || to_char(bk.starts_at at time zone 'Europe/Athens', 'DD/MM HH24:MI') || ' · χωρίς λογαριασμό',
      null
    from runs r
    join bookings bk on bk.status = 'approved' and bk.owner_id is null and bk.guest_reminded_at is null
      and (bk.starts_at at time zone 'Europe/Athens')::date = (r.at at time zone 'Europe/Athens')::date + 1
    join invites i on i.id = bk.invite_id and coalesce(i.email, '') <> '' and i.claimed_at is null
    join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    where r.job = 'booking' and r.at > now() and r.at <= now() + make_interval(days => p_ahead)
    union all
    select n.at, n.tpl, n.id, n.name, false, 'Δεν έχει προσθέσει αυτοκίνητο',
      'εγγραφή ' || to_char(n.created_at at time zone 'Europe/Athens', 'DD/MM') || case when n.tpl = 'no_car_2' then ' · μόνο αν ακόμα δεν έχει' else '' end,
      '/diaxeirisi/xristes/' || n.id
    from nocar n
    where n.at is not null and n.at <= least(n.created_at + interval '6 days', now() + make_interval(days => p_ahead))
  )
  select jsonb_build_object(
    'recent', coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (select * from recent order by at desc limit 300) x), '[]'),
    'upcoming', coalesce((select jsonb_agg(to_jsonb(u) order by u.at, u.tpl) from upcoming u), '[]'),
    'days', p_days, 'ahead', p_ahead
  ) into res;
  return res;
end $function$;
