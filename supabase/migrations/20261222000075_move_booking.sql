-- Drag & drop in the business calendar (owner's request, 22/12): the business moves a booking to another time.
-- business_move_booking(id, new start) keeps the duration, checks hours, closed dates, booking windows and capacity
-- (capacity through guard_booking), and notifies the driver (booking_moved) and the business (booking_moved_biz).
-- A guest's day-before reminder is reset so it goes out for the new day.

insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values
 ('booking_moved', 'driver', 35, 'Άλλαξε η ώρα του ραντεβού', 'Όταν η επιχείρηση μεταφέρει το ραντεβού σε άλλη ώρα ή μέρα.',
  'Νέα ώρα ραντεβού: {πότε}', '{επιχείρηση}: το ραντεβού σου για {υπηρεσία} μεταφέρθηκε από {παλιά} σε {πότε}. Αν δεν σε βολεύει, μπορείς να το ακυρώσεις από τα Ραντεβού.', 'Τα ραντεβού μου',
  array['επιχείρηση','υπηρεσία','πότε','παλιά'],
  '{"επιχείρηση":"Συνεργείο Γιάννης","υπηρεσία":"Service με λάδια","πότε":"Τετάρτη 16/12 στις 11:00","παλιά":"Τρίτη 15/12 στις 09:30"}', true,
  'Νέα ώρα ραντεβού: {πότε}', '{επιχείρηση}: το ραντεβού σου για {υπηρεσία} μεταφέρθηκε από {παλιά} σε {πότε}. Αν δεν σε βολεύει, μπορείς να το ακυρώσεις από τα Ραντεβού.', 'Τα ραντεβού μου', '🔁', '🔁'),
 ('booking_moved_biz', 'business', 106, 'Αλλάξατε ώρα ραντεβού', 'Όταν η επιχείρηση μεταφέρει ραντεβού σε άλλη ώρα (σύρσιμο στο ημερολόγιο).',
  'Αλλαγή ώρας: {πελάτης} {πότε}', '{πελάτης} · {αυτοκίνητο} · {υπηρεσία}: από {παλιά} σε {πότε}.', 'Τα ραντεβού',
  array['πελάτης','αυτοκίνητο','υπηρεσία','πότε','παλιά','επιχείρηση'],
  '{"πελάτης":"Νίκος Παπαδόπουλος","αυτοκίνητο":"VW Golf ΙΚΧ1234","υπηρεσία":"Service με λάδια","πότε":"Τετάρτη 16/12 στις 11:00","παλιά":"Τρίτη 15/12 στις 09:30","επιχείρηση":"Συνεργείο Γιάννης"}', true,
  'Αλλαγή ώρας: {πελάτης} {πότε}', '{πελάτης} · {αυτοκίνητο} · {υπηρεσία}: από {παλιά} σε {πότε}.', 'Τα ραντεβού', '🔁', '🔁')
on conflict (key) do nothing;

create or replace function public.business_move_booking(p_id uuid, p_start timestamptz)
 returns void language plpgsql security definer set search_path to 'public'
as $function$
declare bk bookings; b businesses; dur interval; new_end timestamptz; ls timestamp; le timestamp; dw int; win jsonb;
  label text := ''; old_when text; new_when text; sname text; cust text; car text; v jsonb;
begin
  select * into bk from bookings where id = p_id for update;
  if bk.id is null or bk.business_id not in (select my_business_ids()) then raise exception 'Δεν βρέθηκε το ραντεβού'; end if;
  if bk.status not in ('requested','approved') then raise exception 'Μόνο ανοιχτά ραντεβού αλλάζουν ώρα'; end if;
  if bk.starts_at < now() then raise exception 'Το ραντεβού έχει ήδη περάσει'; end if;
  if p_start < now() then raise exception 'Η ώρα έχει περάσει'; end if;
  if p_start = bk.starts_at then return; end if;
  select * into b from businesses where id = bk.business_id;
  dur := bk.ends_at - bk.starts_at;
  ls := p_start at time zone 'Europe/Athens';
  dw := extract(dow from ls)::int;
  if b.booking_mode = 'windows' then
    select w into win from jsonb_array_elements(b.booking_windows) w where (w->>'start')::time = ls::time limit 1;
    if win is null then raise exception 'Διάλεξε ένα από τα χρονικά παράθυρα της επιχείρησης'; end if;
    le := ls::date + (win->>'end')::time;
    label := win->>'label';
  else
    le := ls + dur;
  end if;
  new_end := le at time zone 'Europe/Athens';
  if not exists (select 1 from public.day_ranges(b.week_hours, dw)) or ls::date = any (b.closed_dates) or le::date <> ls::date then
    raise exception 'Εκτός ωραρίου';
  end if;
  if b.booking_mode <> 'windows' and not exists (select 1 from public.day_ranges(b.week_hours, dw) r where ls::time >= r.s and le::time <= r.e) then
    raise exception 'Εκτός ωραρίου';
  end if;
  old_when := public.booking_when(bk.starts_at, bk.slot_label);
  perform set_config('tutumu.trusted', 'on', true);
  update bookings set starts_at = p_start, ends_at = new_end, slot_label = label, guest_reminded_at = null where id = p_id;
  perform set_config('tutumu.trusted', '', true);
  new_when := public.booking_when(p_start, label);

  select name into sname from services where id = bk.service_id;
  v := jsonb_build_object('επιχείρηση', b.name, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', new_when, 'παλιά', old_when);
  perform public.notify_tpl(bk.owner_id, 'booking_moved', v, '/rantevou');
  if bk.owner_id is not null then
    select p.name into cust from profiles p where p.id = bk.owner_id;
    select trim(c.brand || ' ' || coalesce(c.model, '') || ' ' || c.plate) into car from cars c where c.id = bk.car_id;
  else
    select coalesce(nullif(i.name, ''), 'Πελάτης'), trim(coalesce(i.brand, '') || ' ' || coalesce(i.model, '') || ' ' || coalesce(i.plate, '')) into cust, car from invites i where i.id = bk.invite_id;
  end if;
  perform public.notify_tpl(b.owner_id, 'booking_moved_biz', v || jsonb_build_object('πελάτης', coalesce(cust, ''), 'αυτοκίνητο', coalesce(car, '')), '/epixeirisi/rantevou?katastasi=imerologio');
end $function$;

revoke all on function public.business_move_booking(uuid, timestamptz) from public, anon;
grant execute on function public.business_move_booking(uuid, timestamptz) to authenticated;
