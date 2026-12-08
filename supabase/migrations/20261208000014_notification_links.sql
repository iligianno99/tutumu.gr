-- Notifications open the page they are about (rate a job, a booking, a car's due date).

alter table public.notifications add column if not exists link text not null default '';

drop function public.notify(uuid, text, text, text);

create function public.notify(p_user uuid, p_subject text, p_body text, p_channel text default 'email', p_link text default '')
 returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if p_user is null then return; end if;
  insert into notifications (user_id, channel, subject, body, link) values (p_user, p_channel, p_subject, p_body, coalesce(p_link, ''));
end $function$;

revoke execute on function public.notify(uuid, text, text, text, text) from public, anon, authenticated;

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
    perform public.notify(r.owner_id, 'Αύριο: ραντεβού ' || case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end,
      r.bname || coalesce(' · ' || r.sname, '') || coalesce(' · ' || nullif(r.address, ''), ''), p_link => '/rantevou');
    n := n + 1;
  end loop;
  return n;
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
          perform notify(r.owner_id,
            r.due_label || case when d < 0 then ' έληξε' when d = 0 then ' λήγει σήμερα' else ' σε ' || d || ' μέρες' end || ': ' || r.car,
            'Το ' || r.car || ' (' || r.plate || ') έχει ' || lower(r.due_label) || ' στις ' || to_char(r.due_on, 'DD/MM/YYYY') || '. Βρες επιχείρηση και κλείσε ραντεβού από το Tutumu.', p_link => '/garage/' || r.car_id);
          n := n + 1;
        end if;
        exit;
      end if;
    end loop;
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
      perform public.notify(new.owner_id, 'Η σελίδα σου στο Tutumu εγκρίθηκε',
        'Η σελίδα «' || new.name || '» είναι πλέον δημόσια και οι οδηγοί σε βρίσκουν στον κατάλογο. Συμπλήρωσε φωτογραφίες, υπηρεσίες και ωράριο για περισσότερες κλήσεις.', p_link => '/epixeirisi');
    elsif new.status = 'rejected' then
      perform public.notify(new.owner_id, 'Η σελίδα σου στο Tutumu δεν εγκρίθηκε',
        'Έλεγξε ότι τα στοιχεία της σελίδας «' || new.name || '» είναι σωστά και γράψε μας για να την ξαναδούμε.', p_link => '/epixeirisi/stoixeia');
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
  perform public.notify(bowner, 'Νέα κριτική: ' || replace(stars::text, '.', ',') || '/5',
    coalesce(nullif(new.author_name, ''), 'Πελάτης') || coalesce(': «' || nullif(left(new.comment, 140), '') || '»', ''), p_link => '/epixeirisi/kritikes');
  return new;
end $function$;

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
  perform public.notify(o, bname || ': νέα εργασία στο ' || cname,
    'Η ' || bname || ' κατέγραψε «' || new.title || '» στο βιβλίο service. Πες μας πώς σου φάνηκε. Αν δεν την αναγνωρίζεις, μπορείς να την αφαιρέσεις.', p_link => '/garage/' || new.car_id || '#job-' || new.id);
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
      perform public.notify(new.owner_id, bname || ': ραντεβού ' || when_txt,
        coalesce(sname, 'Ραντεβού') || '. Αν δεν σε βολεύει, μπορείς να το ακυρώσεις από τα Ραντεβού.', p_link => '/rantevou');
    else
      perform public.notify(bowner, 'Νέο αίτημα ραντεβού: ' || when_txt, coalesce(sname, 'Ραντεβού') || ' · ' || coalesce(new.note, ''), p_link => '/epixeirisi/rantevou');
      perform public.notify(new.owner_id, 'Λάβαμε το αίτημά σου', bname || ': ' || coalesce(sname, '') || ' ' || when_txt || '. Θα λάβεις ειδοποίηση μόλις επιβεβαιωθεί.', p_link => '/rantevou');
    end if;
  elsif new.status <> old.status then
    if new.status = 'cancelled' and old.owner_id = auth.uid() then
      perform public.notify(bowner, 'Ακύρωση από πελάτη: ' || when_txt, coalesce(sname, ''), p_link => '/epixeirisi/rantevou');
    elsif new.status in ('approved','cancelled','no_show') then
      perform public.notify(new.owner_id,
        case new.status when 'approved' then 'Επιβεβαιώθηκε' when 'cancelled' then 'Ακυρώθηκε' else 'Δεν προσήλθες' end || ': ' || coalesce(sname, '') || ' ' || when_txt,
        bname, p_link => '/rantevou');
    end if;
  end if;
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
    and upper(regexp_replace(plate, '[^0-9A-Za-zΑ-Ωα-ω]', '', 'g')) = upper(regexp_replace(i.plate, '[^0-9A-Za-zΑ-Ωα-ω]', '', 'g')) limit 1;
  if c is null then
    insert into cars (owner_id, brand, model, plate, year, created_by) values (auth.uid(), i.brand, i.model, i.plate, i.year, auth.uid()) returning id into c;
  end if;
  update bookings set car_id = c, owner_id = auth.uid(), invite_id = null where invite_id = i.id;
  update activities set car_id = c, invite_id = null, km = km where invite_id = i.id;
  update invites set claimed_at = now(), owner_id = auth.uid(), car_id = c where id = i.id;
  select owner_id into bowner from businesses where id = i.business_id;
  select split_part(name, ' ', 1) into nm from profiles where id = auth.uid();
  perform public.notify(bowner, coalesce(nullif(nm, ''), i.name) || ' αποδέχτηκε την πρόσκληση', i.brand || ' ' || i.model || ' · ' || i.plate, p_link => '/epixeirisi/pelates/' || auth.uid());
  perform set_config('tutumu.trusted', '', true);
  return c;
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
  perform public.notify(bowner, 'Ο πελάτης δεν αναγνώρισε μια εργασία',
    '«' || a.title || '» της ' || to_char(a.done_on, 'DD/MM/YYYY') || ' αφαιρέθηκε από το βιβλίο service του πελάτη.', p_link => '/epixeirisi/pelates');
  delete from activities where id = a.id;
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
  perform public.notify(bk.owner_id, 'Αξιολόγησε την ' || bname, 'Η εργασία «' || t || '» ολοκληρώθηκε και γράφτηκε στο βιβλίο service.', p_link => '/rantevou?kritiki=' || aid);
  return aid;
end $function$;

update public.notifications set link = case
  when subject like 'Αξιολόγησε%' then '/rantevou'
  when subject like 'Νέο αίτημα ραντεβού%' or subject like 'Ακύρωση από πελάτη%' then '/epixeirisi/rantevou'
  when subject like 'Νέα κριτική%' then '/epixeirisi/kritikes'
  when subject like 'Η σελίδα σου στο Tutumu%' then '/epixeirisi'
  when subject like 'Λάβαμε το αίτημά σου%' or subject like 'Επιβεβαιώθηκε%' or subject like 'Ακυρώθηκε%' or subject like 'Αύριο: ραντεβού%' or subject like '%: ραντεβού %' then '/rantevou'
  when subject ~ '(σε \d+ μέρες|λήγει σήμερα|έληξε): ' then '/garage'
  else '' end where link = '';
