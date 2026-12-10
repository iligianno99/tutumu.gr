-- Every automatic notification now takes its texts from email_templates (notify_tpl); same triggers and links as before.

CREATE OR REPLACE FUNCTION public.activity_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare o uuid; bname text; cname text;
begin
  if new.business_id is null or new.booking_id is not null or new.car_id is null then return new; end if;
  select c.owner_id, c.brand || ' ' || c.model into o, cname from cars c where c.id = new.car_id;
  if o = auth.uid() then return new; end if;
  select name into bname from businesses where id = new.business_id;
  perform public.notify_tpl(o, 'job_added', jsonb_build_object('επιχείρηση', bname, 'αυτοκίνητο', cname, 'εργασία', new.title), '/garage/' || new.car_id || '#job-' || new.id);
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.booking_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bname text; bowner uuid; sname text; when_txt text;
begin
  select name, owner_id into bname, bowner from businesses where id = new.business_id;
  select name into sname from services where id = new.service_id;
  when_txt := public.booking_when(new.starts_at, new.slot_label);
  if tg_op = 'INSERT' then
    if new.created_by = bowner then
      perform public.notify_tpl(new.owner_id, 'booking_by_business', jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt), '/rantevou');
    else
      perform public.notify_tpl(bowner, 'booking_request_business', jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt, 'σημείωση', coalesce(new.note, '')), '/epixeirisi/rantevou');
      perform public.notify_tpl(new.owner_id, 'booking_requested', jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt), '/rantevou');
    end if;
  elsif new.status <> old.status then
    if new.status = 'cancelled' and old.owner_id = auth.uid() then
      perform public.notify_tpl(bowner, 'booking_cancelled_driver', jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt), '/epixeirisi/rantevou');
    elsif new.status in ('approved','cancelled','no_show') then
      perform public.notify_tpl(new.owner_id, case new.status when 'approved' then 'booking_approved' when 'cancelled' then 'booking_cancelled' else 'booking_no_show' end,
        jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt), '/rantevou');
    end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.booking_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; n int := 0; tomorrow date := (now() at time zone 'Europe/Athens')::date + 1;
begin
  for r in
    select bk.owner_id, z.name bname, z.address, s.name sname, bk.starts_at, bk.slot_label
    from bookings bk join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    where bk.status = 'approved' and (bk.starts_at at time zone 'Europe/Athens')::date = tomorrow
  loop
    perform public.notify_tpl(r.owner_id, 'booking_tomorrow', jsonb_build_object('επιχείρηση', r.bname, 'υπηρεσία', coalesce(r.sname, ''), 'διεύθυνση', coalesce(r.address, ''),
      'ώρα', case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end), '/rantevou');
    n := n + 1;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.business_status_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status is distinct from old.status then
    if new.status = 'active' then
      perform public.notify_tpl(new.owner_id, 'business_approved', jsonb_build_object('επιχείρηση', new.name), '/epixeirisi');
    elsif new.status = 'rejected' then
      perform public.notify_tpl(new.owner_id, 'business_rejected', jsonb_build_object('επιχείρηση', new.name), '/epixeirisi/stoixeia');
    end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.review_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bowner uuid; stars numeric;
begin
  select owner_id into bowner from businesses where id = new.business_id;
  stars := round((new.quality + new.service + new.value) / 3.0, 1);
  perform public.notify_tpl(bowner, 'review_new', jsonb_build_object('αστέρια', replace(stars::text, '.', ','), 'πελάτης', coalesce(nullif(new.author_name, ''), 'Πελάτης'),
    'σχόλιο', coalesce(left(new.comment, 140), '')), '/epixeirisi/kritikes');
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.claim_invite(p_token text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare i invites; c uuid; bowner uuid; nm text;
begin
  if not exists (select 1 from profiles where id = auth.uid() and role = 'owner') then raise exception 'Χρειάζεται λογαριασμός οδηγού'; end if;
  select * into i from invites where token = p_token for update;
  if i.id is null or i.claimed_at is not null then raise exception 'Η πρόσκληση δεν βρέθηκε ή έχει ήδη χρησιμοποιηθεί'; end if;
  perform set_config('tutumu.trusted', 'on', true);
  select id into c from cars where owner_id = auth.uid()
    and plate = public.norm_plate(i.plate) limit 1;
  if c is null then
    insert into cars (owner_id, brand, model, plate, year, created_by) values (auth.uid(), i.brand, i.model, i.plate, i.year, auth.uid()) returning id into c;
  end if;
  update bookings set car_id = c, owner_id = auth.uid(), invite_id = null where invite_id = i.id;
  update activities set car_id = c, invite_id = null, km = km where invite_id = i.id;
  update invites set claimed_at = now(), owner_id = auth.uid(), car_id = c where id = i.id;
  select owner_id into bowner from businesses where id = i.business_id;
  select split_part(name, ' ', 1) into nm from profiles where id = auth.uid();
  perform public.notify_tpl(bowner, 'invite_claimed', jsonb_build_object('πελάτης', coalesce(nullif(nm, ''), i.name), 'αυτοκίνητο', i.brand || ' ' || i.model, 'πινακίδα', i.plate), '/epixeirisi/pelates/' || auth.uid());
  perform set_config('tutumu.trusted', '', true);
  return c;
end $function$;

CREATE OR REPLACE FUNCTION public.complete_booking(p_booking uuid, p_kind text, p_title text, p_done_on date, p_km integer, p_cost numeric, p_comment text, p_important boolean)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bk bookings; s services; aid uuid; bname text; k text; t text; d date;
  today date := (now() at time zone 'Europe/Athens')::date;
begin
  select * into bk from bookings where id = p_booking for update;
  if bk.id is null or bk.business_id not in (select my_business_ids()) then raise exception 'Δεν βρέθηκε'; end if;
  if bk.status <> 'approved' then raise exception 'Μόνο επιβεβαιωμένο ραντεβού ολοκληρώνεται'; end if;
  select * into s from services where id = bk.service_id;
  k := coalesce(nullif(trim(p_kind), ''), s.kind, 'custom');
  if not exists (select 1 from job_kinds where kind = k) then raise exception 'Διάλεξε είδος εργασίας'; end if;
  t := left(coalesce(nullif(trim(p_title), ''), s.name, (select job_label from job_kinds where kind = k)), 120);
  d := coalesce(p_done_on, least((bk.starts_at at time zone 'Europe/Athens')::date, today));
  if d > today then raise exception 'Η ημερομηνία δεν μπορεί να είναι στο μέλλον'; end if;
  if d < (bk.starts_at at time zone 'Europe/Athens')::date - 30 then raise exception 'Η ημερομηνία είναι πολύ πριν το ραντεβού'; end if;
  if coalesce(p_km, 0) < 0 or coalesce(p_cost, 0) < 0 then raise exception 'Έλεγξε χιλιόμετρα και κόστος'; end if;

  update bookings set status = 'completed' where id = p_booking;
  insert into activities (car_id, invite_id, business_id, booking_id, kind, title, done_on, km, cost, owner_comment, business_comment, important, reviewed, created_by)
  values (bk.car_id, bk.invite_id, bk.business_id, bk.id, k, t, d,
          coalesce(p_km, 0), round(coalesce(p_cost, 0), 2), bk.note, left(coalesce(p_comment, ''), 1000), coalesce(p_important, false), false, auth.uid())
  returning id into aid;
  select name into bname from businesses where id = bk.business_id;
  perform public.notify_tpl(bk.owner_id, 'job_done', jsonb_build_object('επιχείρηση', bname, 'εργασία', t), '/rantevou?kritiki=' || aid);
  return aid;
end $function$;

CREATE OR REPLACE FUNCTION public.reject_business_job(p_activity uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a activities; bowner uuid;
begin
  select * into a from activities where id = p_activity;
  if a.id is null or not public.owns_car(a.car_id) or a.business_id is null or a.created_by = auth.uid() then
    raise exception 'Δεν βρέθηκε';
  end if;
  select owner_id into bowner from businesses where id = a.business_id;
  perform public.notify_tpl(bowner, 'job_rejected', jsonb_build_object('εργασία', a.title, 'ημερομηνία', to_char(a.done_on, 'DD/MM/YYYY')), '/epixeirisi/pelates');
  delete from activities where id = a.id;
end $function$;

CREATE OR REPLACE FUNCTION public.send_reminders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r record; w int; n int := 0; today date := (now() at time zone 'Europe/Athens')::date; d int;
begin
  for r in
    select dd.car_id, dd.kind, dd.due_on, c.owner_id, c.brand || ' ' || c.model as car, c.plate, k.due_label
    from car_due_dates dd join cars c on c.id = dd.car_id join job_kinds k on k.kind = dd.kind
    where dd.due_on between today - 7 and today + 30
  loop
    d := r.due_on - today;
    foreach w in array array[30, 7, 0] loop
      if d <= w and d >= w - 7 then
        insert into reminders_sent values (r.car_id, r.kind, r.due_on, w) on conflict do nothing;
        if found then
          perform notify_tpl(r.owner_id, 'due_reminder', jsonb_build_object('προθεσμία', r.due_label, 'αυτοκίνητο', r.car, 'πινακίδα', r.plate,
            'κατάσταση', case when d < 0 then 'έληξε' when d = 0 then 'λήγει σήμερα' when d = 1 then 'αύριο' else 'σε ' || d || ' μέρες' end,
            'ημερομηνία', to_char(r.due_on, 'DD/MM/YYYY')), '/garage/' || r.car_id);
          n := n + 1;
        end if;
        exit;
      end if;
    end loop;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.notify_admins_signup()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); a record; b record; src text; subj text; body text; lnk text; v jsonb;
  names jsonb := '{"organic_search":"Οργανική αναζήτηση","direct":"Απευθείας","organic_social":"Social","referral":"Παραπομπή","ai":"AI βοηθός","email":"Email","paid_search":"Διαφήμιση αναζήτησης","paid_social":"Διαφήμιση social","display":"Display","video":"Video","sms":"SMS / Viber","other":"Άλλο"}';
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

CREATE OR REPLACE FUNCTION public.send_invite_emails()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0; link text; subj text; txt text; t email_templates; v jsonb; btn text;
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
    link := site || '/prosklisi/' || r.token;
    v := jsonb_build_object('όνομα', r.name, 'επιχείρηση', r.bname, 'αυτοκίνητο', trim(r.brand || ' ' || r.model), 'πινακίδα', r.plate, 'καταγραφή', r.summary);
    subj := tpl_fill(t.subject, v); txt := tpl_fill(t.body, v); btn := coalesce(nullif(tpl_fill(t.button, v), ''), 'Δημιούργησε λογαριασμό');
    perform public.brevo_send(r.email, r.name, subj, txt || E'\n\n' || link,
      '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
        || '<div style="background:#170a96;color:#fff;border-radius:14px 14px 0 0;padding:16px 20px;font-weight:800;font-size:20px">tutumu</div>'
        || '<div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px">'
        || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(subj) || '</h2>'
        || '<p style="margin:0 0 18px;line-height:1.5;white-space:pre-line">' || html_escape(txt) || '</p>'
        || '<a href="' || link || '" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">' || html_escape(btn) || '</a>'
        || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px">Λαμβάνεις αυτό το email επειδή η ' || html_escape(r.bname)
        || ' καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.</p></div>',
      'invite');
    update invites set email_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.send_email_notifications()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, nt.link, nt.button, p.name,
      case when p.role = 'admin' then coalesce(nullif(public.secret('admin_alert_email'), ''), p.email) else p.email end email
    from notifications nt join profiles p on p.id = nt.user_id
    -- Notifications from before the switch were never emailed; they stay in-app only.
    where nt.channel = 'email' and nt.sent_at is null and p.email <> ''
      and nt.created_at > greatest(now() - interval '2 days', timestamptz '2026-12-09 00:00+00')
    order by nt.created_at limit 200
    for update of nt skip locked
  loop
    perform public.brevo_send(r.email, r.name, r.subject,
      r.body || E'\n\n' || site || coalesce(r.link, '/eidopoiiseis'),
      '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
        || '<div style="background:#170a96;color:#fff;border-radius:14px 14px 0 0;padding:16px 20px;font-weight:800;font-size:20px">tutumu</div>'
        || '<div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px">'
        || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(r.subject) || '</h2>'
        || '<p style="margin:0 0 18px;line-height:1.5;white-space:pre-line">' || html_escape(r.body) || '</p>'
        || '<a href="' || site || coalesce(r.link, '/eidopoiiseis') || '" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">' || html_escape(coalesce(nullif(r.button, ''), 'Άνοιξε το Tutumu')) || '</a>'
        || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px">Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.</p></div>',
      'notification');
    update notifications set sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $function$;
