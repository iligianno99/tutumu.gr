-- 1) A business completing a KTEO booking picks 12 or 24 months (activities.next_months, as drivers do).
drop function if exists public.complete_booking(uuid, text, text, date, int, numeric, text, boolean);
create function public.complete_booking(p_booking uuid, p_kind text, p_title text, p_done_on date,
  p_km int, p_cost numeric, p_comment text, p_important boolean, p_next_months int default null)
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
  if k = 'kteo' and coalesce(p_next_months, 0) not in (12, 24) then raise exception 'Διάλεξε σε πόσους μήνες είναι το επόμενο ΚΤΕΟ'; end if;
  t := left(coalesce(nullif(trim(p_title), ''), s.name, (select job_label from job_kinds where kind = k)), 120);
  d := coalesce(p_done_on, least((bk.starts_at at time zone 'Europe/Athens')::date, today));
  if d > today then raise exception 'Η ημερομηνία δεν μπορεί να είναι στο μέλλον'; end if;
  if d < (bk.starts_at at time zone 'Europe/Athens')::date - 30 then raise exception 'Η ημερομηνία είναι πολύ πριν το ραντεβού'; end if;
  if coalesce(p_km, 0) < 0 or coalesce(p_cost, 0) < 0 then raise exception 'Έλεγξε χιλιόμετρα και κόστος'; end if;

  update bookings set status = 'completed' where id = p_booking;
  insert into activities (car_id, invite_id, business_id, booking_id, kind, title, done_on, km, cost, owner_comment, business_comment, important, reviewed, created_by, next_months)
  values (bk.car_id, bk.invite_id, bk.business_id, bk.id, k, t, d,
          coalesce(p_km, 0), round(coalesce(p_cost, 0), 2), bk.note, left(coalesce(p_comment, ''), 1000), coalesce(p_important, false), false, auth.uid(),
          case when k = 'kteo' then p_next_months end)
  returning id into aid;
  select name into bname from businesses where id = bk.business_id;
  perform public.notify(bk.owner_id, 'Αξιολόγησε την ' || bname, 'Η εργασία «' || t || '» ολοκληρώθηκε και γράφτηκε στο βιβλίο service.');
  return aid;
end $$;
revoke execute on function public.complete_booking(uuid, text, text, date, int, numeric, text, boolean, int) from public, anon;
grant execute on function public.complete_booking(uuid, text, text, date, int, numeric, text, boolean, int) to authenticated;

-- 2) Service by km too: whichever comes first, months (car_due_dates) or km.
alter table public.cars add column service_every_km int not null default 15000 check (service_every_km between 3000 and 60000);

-- km of the next service: last service (or oil change with service) km + interval; null when no service km is known.
create or replace function public.next_service_km(p_car uuid) returns int
language sql stable security definer set search_path = public as $$
  select a.km + c.service_every_km from activities a join cars c on c.id = a.car_id
  where a.car_id = p_car and a.kind = 'service' and a.km > 0
  order by a.done_on desc, a.km desc limit 1
$$;
grant execute on function public.next_service_km(uuid) to authenticated;

create table public.km_reminders_sent (
  car_id uuid not null references public.cars on delete cascade,
  next_km int not null,
  sent_at timestamptz not null default now(),
  primary key (car_id, next_km)
);
alter table public.km_reminders_sent enable row level security;

insert into public.email_templates (key, audience, position, label, about, subject, body, button, vars, sample, def_subject, def_body, def_button, emoji, def_emoji)
values ('service_km', 'driver', 95, 'Service λόγω χιλιομέτρων', 'Όταν το αυτοκίνητο πλησιάζει τα χιλιόμετρα του επόμενου service (1.000 km πριν), πριν έρθει η ημερομηνία.',
  'Service στα {χιλιόμετρα} km: {αυτοκίνητο}', 'Το {αυτοκίνητο} ({πινακίδα}) έχει {τώρα} km και το επόμενο service είναι στα {χιλιόμετρα} km. Κλείσε ραντεβού σε συνεργείο από το Tutumu.',
  'Κλείσε ραντεβού', '{αυτοκίνητο,πινακίδα,τώρα,χιλιόμετρα}', '{"αυτοκίνητο":"Volkswagen Golf","πινακίδα":"ΙΚΧ1234","τώρα":"99.200","χιλιόμετρα":"100.000"}',
  'Service στα {χιλιόμετρα} km: {αυτοκίνητο}', 'Το {αυτοκίνητο} ({πινακίδα}) έχει {τώρα} km και το επόμενο service είναι στα {χιλιόμετρα} km. Κλείσε ραντεβού σε συνεργείο από το Tutumu.',
  'Κλείσε ραντεβού', '🔧', '🔧');

create or replace function public.send_km_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select c.id, c.owner_id, c.km, c.brand || ' ' || c.model as car, c.plate, public.next_service_km(c.id) as nk from cars c
  loop
    continue when r.nk is null or r.km < r.nk - 1000;
    insert into km_reminders_sent (car_id, next_km) values (r.id, r.nk) on conflict do nothing;
    if found then
      perform notify_tpl(r.owner_id, 'service_km', jsonb_build_object('αυτοκίνητο', r.car, 'πινακίδα', r.plate,
        'τώρα', to_char(r.km, 'FM999G999G999'), 'χιλιόμετρα', to_char(r.nk, 'FM999G999G999')), '/garage/' || r.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public.send_km_reminders() from public, anon, authenticated;
select cron.schedule('tutumu-km-reminders', '5 6 * * *', 'select public.send_km_reminders()');

-- 3) Drivers who signed up but added no car: two nudges (after 1 and 4 days).
insert into public.email_templates (key, audience, position, label, about, subject, body, button, vars, sample, def_subject, def_body, def_button, emoji, def_emoji)
values
 ('no_car_1', 'driver', 5, 'Χωρίς αυτοκίνητο: 1η υπενθύμιση', 'Μία μέρα μετά την εγγραφή, αν ο οδηγός δεν έχει προσθέσει αυτοκίνητο.',
  '{όνομα}, πρόσθεσε το αυτοκίνητό σου σε 2 λεπτά', 'Γράψε πινακίδα, μάρκα και πότε λήγουν ΚΤΕΟ και ασφάλεια. Από εκεί και πέρα σου θυμίζουμε εμείς κάθε λήξη, για να μη πληρώσεις πρόστιμο.',
  'Πρόσθεσε αυτοκίνητο', '{όνομα}', '{"όνομα":"Μαρία"}',
  '{όνομα}, πρόσθεσε το αυτοκίνητό σου σε 2 λεπτά', 'Γράψε πινακίδα, μάρκα και πότε λήγουν ΚΤΕΟ και ασφάλεια. Από εκεί και πέρα σου θυμίζουμε εμείς κάθε λήξη, για να μη πληρώσεις πρόστιμο.',
  'Πρόσθεσε αυτοκίνητο', '🚗', '🚗'),
 ('no_car_2', 'driver', 6, 'Χωρίς αυτοκίνητο: 2η υπενθύμιση', 'Τέσσερις μέρες μετά την εγγραφή, αν ακόμα δεν υπάρχει αυτοκίνητο.',
  'Πότε λήγει το ΚΤΕΟ σου, {όνομα};', 'Οι περισσότεροι το θυμούνται όταν είναι ήδη αργά. Βάλε το αυτοκίνητό σου στο Tutumu και θα σου το θυμίσουμε 30 και 7 μέρες πριν, μαζί με ασφάλεια, τέλη και service.',
  'Πρόσθεσε αυτοκίνητο', '{όνομα}', '{"όνομα":"Μαρία"}',
  'Πότε λήγει το ΚΤΕΟ σου, {όνομα};', 'Οι περισσότεροι το θυμούνται όταν είναι ήδη αργά. Βάλε το αυτοκίνητό σου στο Tutumu και θα σου το θυμίσουμε 30 και 7 μέρες πριν, μαζί με ασφάλεια, τέλη και service.',
  'Πρόσθεσε αυτοκίνητο', '⏰', '⏰');

create or replace function public.nudge_no_car() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; k text;
begin
  for r in
    select p.id, p.created_at, split_part(coalesce(nullif(trim(p.name), ''), 'Γεια σου'), ' ', 1) as first
    from profiles p
    where p.role = 'owner' and p.email not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at between now() - interval '6 days' and now() - interval '1 day'
      and not exists (select 1 from cars c where c.owner_id = p.id)
  loop
    k := case when r.created_at <= now() - interval '4 days' then 'no_car_2' else 'no_car_1' end;
    continue when exists (select 1 from notifications nt where nt.user_id = r.id and nt.tpl = k);
    -- the second only follows the first
    continue when k = 'no_car_2' and not exists (select 1 from notifications nt where nt.user_id = r.id and nt.tpl = 'no_car_1');
    perform notify_tpl(r.id, k, jsonb_build_object('όνομα', r.first), '/garage/new');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.nudge_no_car() from public, anon, authenticated;
select cron.schedule('tutumu-no-car-nudges', '0 8 * * *', 'select public.nudge_no_car()');
