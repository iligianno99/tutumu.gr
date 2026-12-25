-- «Έτοιμο για παραλαβή» (owner, 25/12): the business marks an approved booking ready and the driver is told to
-- come and pick up the car. Not a new status (completed/no-show stats stay as they are): bookings.ready_at.
-- Only the business sets it, only on an approved booking, once, with the server's time.
-- Registered drivers get template booking_ready (in-app + email); customers without an account who gave an email
-- get booking_ready_guest with the invitation link.

alter table public.bookings add column if not exists ready_at timestamptz;

insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values
 ('booking_ready', 'driver', 55, 'Έτοιμο για παραλαβή', 'Όταν η επιχείρηση σημειώνει ότι το αυτοκίνητο είναι έτοιμο να το πάρει ο οδηγός.',
  'Έτοιμο για παραλαβή: {αυτοκίνητο}', 'Η {επιχείρηση} τελείωσε: {υπηρεσία}. Μπορείς να περάσεις να πάρεις το αυτοκίνητο. {διεύθυνση}', 'Τα ραντεβού μου',
  array['επιχείρηση','υπηρεσία','αυτοκίνητο','διεύθυνση'],
  '{"επιχείρηση":"Συνεργείο Γιάννης","υπηρεσία":"Service με λάδια","αυτοκίνητο":"VW Golf","διεύθυνση":"Διεύθυνση: Λεωφ. Αθηνών 12, Ασπρόπυργος."}', true,
  'Έτοιμο για παραλαβή: {αυτοκίνητο}', 'Η {επιχείρηση} τελείωσε: {υπηρεσία}. Μπορείς να περάσεις να πάρεις το αυτοκίνητο. {διεύθυνση}', 'Τα ραντεβού μου', '🔑', '🔑'),
 ('booking_ready_guest', 'customer', 325, 'Έτοιμο για παραλαβή (χωρίς λογαριασμό)', 'Όταν η επιχείρηση σημειώνει έτοιμο το αυτοκίνητο πελάτη χωρίς λογαριασμό που έδωσε email.',
  'Έτοιμο για παραλαβή: {αυτοκίνητο}', '👋 Γεια {όνομα}! Η {επιχείρηση} τελείωσε: {υπηρεσία}. Μπορείς να περάσεις να πάρεις το αυτοκίνητο. {διεύθυνση} Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού σου και το βιβλίο service.', 'Δημιούργησε λογαριασμό',
  array['όνομα','επιχείρηση','υπηρεσία','αυτοκίνητο','διεύθυνση'],
  '{"όνομα":"Νίκο","επιχείρηση":"Συνεργείο Γιάννης","υπηρεσία":"Service με λάδια","αυτοκίνητο":"VW Golf","διεύθυνση":"Διεύθυνση: Λεωφ. Αθηνών 12, Ασπρόπυργος."}', true,
  'Έτοιμο για παραλαβή: {αυτοκίνητο}', '👋 Γεια {όνομα}! Η {επιχείρηση} τελείωσε: {υπηρεσία}. Μπορείς να περάσεις να πάρεις το αυτοκίνητο. {διεύθυνση} Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού σου και το βιβλίο service.', 'Δημιούργησε λογαριασμό', '🔑', '🔑')
on conflict (key) do nothing;

CREATE OR REPLACE FUNCTION public.guard_booking()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b businesses; n int; win jsonb; cap int; local_start timestamp; local_end timestamp; dw int;
  trusted boolean := coalesce(current_setting('tutumu.trusted', true), '') = 'on';
begin
  select * into b from businesses where id = new.business_id;
  if tg_op = 'INSERT' then
    new.ready_at := null;
    if b.status <> 'active' then raise exception 'Η επιχείρηση δεν δέχεται ραντεβού'; end if;
    if auth.uid() is not null and not public.is_admin() and not trusted then
      if not public.owns_car(new.car_id) then raise exception 'Το όχημα δεν είναι δικό σου'; end if;
      new.owner_id := auth.uid();
      new.status := 'requested';
      new.invite_id := null;
      if b.booking_mode = 'none' then raise exception 'Η επιχείρηση δεν κλείνει ραντεβού online. Επικοινώνησε μαζί της.'; end if;
    end if;
    if new.starts_at < now() then raise exception 'Η ώρα έχει περάσει'; end if;
    local_start := new.starts_at at time zone 'Europe/Athens';
    local_end := new.ends_at at time zone 'Europe/Athens';
    dw := extract(dow from local_start)::int;
    if not exists (select 1 from public.day_ranges(b.week_hours, dw))
       or local_start::date = any (b.closed_dates)
       or local_end::date <> local_start::date then
      raise exception 'Εκτός ωραρίου';
    end if;
    new.slot_label := '';
    if b.booking_mode = 'windows' then
      select w into win from jsonb_array_elements(b.booking_windows) w
        where (w->>'start')::time = local_start::time and (w->>'end')::time = local_end::time limit 1;
      if win is null then raise exception 'Διάλεξε ένα από τα χρονικά παράθυρα της επιχείρησης'; end if;
      new.slot_label := win->>'label';
    elsif not exists (select 1 from public.day_ranges(b.week_hours, dw) r where local_start::time >= r.s and local_end::time <= r.e) then
      raise exception 'Εκτός ωραρίου';
    end if;
  elsif auth.uid() is not null and not public.is_admin() and not trusted then
    if new.business_id in (select my_business_ids()) then
      -- business: change status only
      if not (old.status, new.status) in (('requested','approved'),('requested','cancelled'),('approved','cancelled'),('approved','no_show'),('approved','completed')) and new.status <> old.status then
        raise exception 'Μη επιτρεπτή αλλαγή κατάστασης';
      end if;
      -- «Έτοιμο για παραλαβή»: once, on an approved booking, with the server's time
      if new.ready_at is distinct from old.ready_at then
        if old.ready_at is not null or new.ready_at is null then
          new.ready_at := old.ready_at;
        elsif old.status <> 'approved' or new.status <> 'approved' then
          raise exception 'Μόνο ένα επιβεβαιωμένο ραντεβού γίνεται «Έτοιμο για παραλαβή»';
        else
          new.ready_at := now();
        end if;
      end if;
      new.starts_at := old.starts_at; new.ends_at := old.ends_at; new.car_id := old.car_id;
      new.owner_id := old.owner_id; new.invite_id := old.invite_id;
    elsif old.owner_id = auth.uid() then
      -- owner: may only cancel an open booking
      if not (old.status in ('requested','approved') and new.status = 'cancelled') then
        raise exception 'Μπορείς μόνο να ακυρώσεις';
      end if;
      new := old; new.status := 'cancelled';
    end if;
  end if;

  if new.status in ('requested','approved') and (tg_op = 'INSERT' or new.starts_at <> old.starts_at or new.status <> old.status) then
    perform pg_advisory_xact_lock(hashtext(new.business_id::text));
    select count(*) into n from bookings x
      where x.business_id = new.business_id and x.id <> new.id
        and x.status in ('requested','approved')
        and tstzrange(x.starts_at, x.ends_at) && tstzrange(new.starts_at, new.ends_at);
    cap := b.capacity;
    if b.booking_mode = 'windows' then
      select (w->>'cars')::int into cap from jsonb_array_elements(b.booking_windows) w
        where (w->>'start')::time = (new.starts_at at time zone 'Europe/Athens')::time
          and (w->>'end')::time = (new.ends_at at time zone 'Europe/Athens')::time limit 1;
      cap := coalesce(cap, b.capacity);
    end if;
    if n >= cap then raise exception 'Η ώρα δεν είναι πια διαθέσιμη'; end if;
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.booking_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bname text; bowner uuid; baddr text; sname text; when_txt text; v jsonb; cust text; car text;
  t email_templates; i invites; site text; subj text; txt text; link text;
begin
  select name, owner_id, address into bname, bowner, baddr from businesses where id = new.business_id;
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
  elsif new.ready_at is not null and old.ready_at is null then
    -- «Έτοιμο για παραλαβή»: the car is waiting at the business (a service at the customer's place has no pick-up)
    v := v || jsonb_build_object('διεύθυνση', case when coalesce(baddr, '') = '' then '' else 'Διεύθυνση: ' || baddr || '.' end);
    if new.owner_id is not null then
      select trim(c.brand || ' ' || coalesce(c.model, '')) into car from cars c where c.id = new.car_id;
      perform public.notify_tpl(new.owner_id, 'booking_ready', v || jsonb_build_object('αυτοκίνητο', coalesce(nullif(car, ''), 'το αυτοκίνητο')), '/rantevou');
    elsif new.invite_id is not null then
      select * into i from invites where id = new.invite_id;
      select * into t from email_templates where key = 'booking_ready_guest';
      if i.id is not null and i.claimed_at is null and coalesce(i.email, '') <> '' and t.key is not null and t.email
         and public.secret('brevo_api_key') is not null then
        site := coalesce(public.secret('site_url'), 'https://tutumu.gr');
        car := trim(coalesce(i.brand, '') || ' ' || coalesce(i.model, ''));
        v := v || jsonb_build_object('όνομα', coalesce(nullif(split_part(trim(i.name), ' ', 1), ''), ''), 'αυτοκίνητο', coalesce(nullif(car, ''), 'το αυτοκίνητο'));
        subj := tpl_fill(t.subject, v); txt := tpl_fill(t.body, v);
        link := site || '/prosklisi/' || i.token;
        perform public.brevo_send(i.email, i.name, public.email_subject(subj, t.emoji), txt || E'\n\n' || link,
          public.email_html(subj, txt, coalesce(nullif(tpl_fill(t.button, v), ''), 'Δημιούργησε λογαριασμό'), link,
            'Λαμβάνεις αυτό το email επειδή η ' || bname || ' σου έκλεισε ραντεβού με αυτό το email.'),
          'booking_ready_guest');
      end if;
    end if;
  end if;
  return new;
end $function$;

drop trigger if exists booking_notify on public.bookings;
create trigger booking_notify after insert or update of status, ready_at on public.bookings
  for each row execute function public.booking_notify();
