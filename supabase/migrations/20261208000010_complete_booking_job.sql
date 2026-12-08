-- Completing a booking records a full job: kind, description, date, km, cost, what was done, important.
drop function if exists public.complete_booking(uuid, int, numeric, text, boolean);

create function public.complete_booking(p_booking uuid, p_kind text, p_title text, p_done_on date,
  p_km int, p_cost numeric, p_comment text, p_important boolean)
returns uuid language plpgsql security definer set search_path = public as $$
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
  perform public.notify(bk.owner_id, 'Αξιολόγησε την ' || bname, 'Η εργασία «' || t || '» ολοκληρώθηκε και γράφτηκε στο βιβλίο service.');
  return aid;
end $$;
revoke execute on function public.complete_booking(uuid, text, text, date, int, numeric, text, boolean) from public, anon;
grant execute on function public.complete_booking(uuid, text, text, date, int, numeric, text, boolean) to authenticated;
