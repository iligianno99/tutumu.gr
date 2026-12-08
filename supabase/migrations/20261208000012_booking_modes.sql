-- Three ways to take bookings: 'slots' (service and start time, as before), 'windows' (time windows the business defines,
-- e.g. Πρωί 08:00–12:00, each with how many cars it takes) or 'none' (no online bookings; drivers call or message).
create function public.valid_windows(w jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(w) = 'array' and jsonb_array_length(w) <= 8 and not exists (
    select 1 from jsonb_array_elements(w) x
    where jsonb_typeof(x) <> 'object'
       or coalesce(trim(x->>'label'), '') = '' or length(x->>'label') > 30
       or coalesce(x->>'start', '') !~ '^[0-2][0-9]:[0-5][0-9]$' or coalesce(x->>'end', '') !~ '^[0-2][0-9]:[0-5][0-9]$'
       or x->>'start' >= x->>'end'
       or coalesce(x->>'cars', '') !~ '^[0-9]{1,2}$' or (x->>'cars')::int not between 1 and 50)
$$;

alter table public.businesses
  add column booking_mode text not null default 'slots' check (booking_mode in ('slots', 'windows', 'none')),
  add column booking_windows jsonb not null default '[{"label":"Πρωί","start":"08:00","end":"12:00","cars":3},{"label":"Μεσημέρι","start":"12:00","end":"15:00","cars":2},{"label":"Απόγευμα","start":"15:00","end":"19:00","cars":3}]'
    check (public.valid_windows(booking_windows));
alter table public.businesses add constraint windows_needed check (booking_mode <> 'windows' or jsonb_array_length(booking_windows) > 0);
alter table public.bookings add column slot_label text not null default '';

-- "10/12 Πρωί (08:00–12:00)" or "10/12 09:30", for notifications.
create function public.booking_when(p_start timestamptz, p_label text) returns text language sql stable as $$
  select to_char(p_start at time zone 'Europe/Athens', 'DD/MM') || ' ' ||
    case when coalesce(p_label, '') <> '' then p_label else to_char(p_start at time zone 'Europe/Athens', 'HH24:MI') end
$$;

CREATE OR REPLACE FUNCTION public.guard_booking()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare b businesses; n int; win jsonb; cap int; local_start timestamp; local_end timestamp;
  trusted boolean := coalesce(current_setting('tutumu.trusted', true), '') = 'on';
begin
  select * into b from businesses where id = new.business_id;
  if tg_op = 'INSERT' then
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
    if not (extract(dow from local_start)::int = any (b.open_days))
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
    elsif local_start::time < b.open_time or local_end::time > b.close_time then
      raise exception 'Εκτός ωραρίου';
    end if;
  elsif auth.uid() is not null and not public.is_admin() and not trusted then
    if new.business_id in (select my_business_ids()) then
      -- business: change status only
      if not (old.status, new.status) in (('requested','approved'),('requested','cancelled'),('approved','cancelled'),('approved','no_show'),('approved','completed')) and new.status <> old.status then
        raise exception 'Μη επιτρεπτή αλλαγή κατάστασης';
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
declare bname text; bowner uuid; sname text; when_txt text;
begin
  select name, owner_id into bname, bowner from businesses where id = new.business_id;
  select name into sname from services where id = new.service_id;
  when_txt := public.booking_when(new.starts_at, new.slot_label);
  if tg_op = 'INSERT' then
    if new.created_by = bowner then
      perform public.notify(new.owner_id, bname || ': ραντεβού ' || when_txt,
        coalesce(sname, 'Ραντεβού') || '. Αν δεν σε βολεύει, μπορείς να το ακυρώσεις από τα Ραντεβού.');
    else
      perform public.notify(bowner, 'Νέο αίτημα ραντεβού: ' || when_txt, coalesce(sname, 'Ραντεβού') || ' · ' || coalesce(new.note, ''));
      perform public.notify(new.owner_id, 'Λάβαμε το αίτημά σου', bname || ': ' || coalesce(sname, '') || ' ' || when_txt || '. Θα λάβεις ειδοποίηση μόλις επιβεβαιωθεί.');
    end if;
  elsif new.status <> old.status then
    if new.status = 'cancelled' and old.owner_id = auth.uid() then
      perform public.notify(bowner, 'Ακύρωση από πελάτη: ' || when_txt, coalesce(sname, ''));
    elsif new.status in ('approved','cancelled','no_show') then
      perform public.notify(new.owner_id,
        case new.status when 'approved' then 'Επιβεβαιώθηκε' when 'cancelled' then 'Ακυρώθηκε' else 'Δεν προσήλθες' end || ': ' || coalesce(sname, '') || ' ' || when_txt,
        bname);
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
    perform public.notify(r.owner_id, 'Αύριο: ραντεβού ' || case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end,
      r.bname || coalesce(' · ' || r.sname, '') || coalesce(' · ' || nullif(r.address, ''), ''));
    n := n + 1;
  end loop;
  return n;
end $function$;

create or replace function public.business_add_entry(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  bid uuid := public.my_active_business(); bname text;
  v_owner uuid := nullif(p->>'owner', '')::uuid; v_car uuid := nullif(p->>'car', '')::uuid;
  inv invites; s services; v_kind text; v_title text; v_done date; v_start timestamptz; dur int; rid uuid;
  brand text := left(trim(coalesce(p->>'brand', '')), 40); model text := left(trim(coalesce(p->>'model', '')), 60);
  plate text := upper(left(trim(coalesce(p->>'plate', '')), 12)); yr int := nullif(p->>'year', '')::int;
begin
  select name into bname from businesses where id = bid;
  perform set_config('tutumu.trusted', 'on', true);

  if v_owner is not null then
    if not exists (select 1 from profiles where id = v_owner and role = 'owner') then raise exception 'Ο οδηγός δεν βρέθηκε'; end if;
    -- A driver with an account manages their own garage: the business only picks one of their cars.
    if v_car is null then raise exception 'Διάλεξε ένα από τα αυτοκίνητα του οδηγού. Νέο αυτοκίνητο το προσθέτει ο ίδιος.'; end if;
    if not exists (select 1 from cars where id = v_car and owner_id = v_owner) then raise exception 'Το αυτοκίνητο δεν βρέθηκε'; end if;
  else
    if trim(coalesce(p->>'name', '')) = '' then raise exception 'Γράψε το όνομα του πελάτη'; end if;
    if trim(coalesce(p->>'email', '')) = '' and public.norm_phone(p->>'phone') !~ '^[0-9]{10}$' then
      raise exception 'Γράψε email ή κινητό (10 ψηφία) για την πρόσκληση';
    end if;
    if brand = '' or model = '' or plate = '' then raise exception 'Γράψε μάρκα, μοντέλο και πινακίδα'; end if;
    insert into invites (business_id, name, email, phone, brand, model, plate, year, summary)
    values (bid, left(trim(p->>'name'), 80), lower(left(trim(coalesce(p->>'email', '')), 120)),
            case when coalesce(p->>'phone', '') = '' then '' else public.norm_phone(p->>'phone') end,
            brand, model, plate, yr, left(coalesce(p->>'summary', ''), 300))
    returning * into inv;
  end if;

  if nullif(p->>'service', '') is not null then
    select * into s from services where id = (p->>'service')::uuid and business_id = bid;
    if s.id is null then raise exception 'Η υπηρεσία δεν βρέθηκε'; end if;
  end if;

  if p->>'type' = 'booking' then
    if (select booking_mode from businesses where id = bid) = 'none' then raise exception 'Έχεις επιλέξει «Χωρίς ραντεβού». Άλλαξέ το στο Ωράριο ή κατάχωρισε εργασία.'; end if;
    v_start := (p->>'starts_at')::timestamptz;
    dur := coalesce(s.duration_min, 60);
    insert into bookings (car_id, owner_id, invite_id, business_id, service_id, starts_at, ends_at, status, note, created_by)
    values (v_car, v_owner, inv.id, bid, s.id, v_start, coalesce(nullif(p->>'ends_at', '')::timestamptz, v_start + make_interval(mins => dur)), 'approved', left(coalesce(p->>'note', ''), 500), auth.uid())
    returning id into rid;
  else
    v_kind := coalesce(s.kind, nullif(p->>'job_kind', ''), 'custom');
    if not public.kind_allowed_for_business(bid, v_kind) and v_kind <> 'custom' then
      raise exception 'Αυτός ο τύπος εργασίας δεν αντιστοιχεί στην επιχείρηση';
    end if;
    v_title := coalesce(nullif(left(trim(coalesce(p->>'title', '')), 120), ''), s.name, (select job_label from job_kinds where kind = v_kind), 'Εργασία');
    v_done := coalesce(nullif(p->>'done_on', '')::date, (now() at time zone 'Europe/Athens')::date);
    if v_done > (now() at time zone 'Europe/Athens')::date then raise exception 'Η εργασία δεν μπορεί να έχει μελλοντική ημερομηνία'; end if;
    insert into activities (car_id, invite_id, business_id, kind, title, done_on, km, cost, business_comment, important, reviewed, created_by)
    values (v_car, inv.id, bid, v_kind, v_title, v_done, greatest(coalesce(nullif(p->>'km', '')::int, 0), 0),
            greatest(coalesce(nullif(p->>'cost', '')::numeric, 0), 0), left(coalesce(p->>'comment', ''), 1000),
            coalesce((p->>'important')::boolean, false), false, auth.uid())
    returning id into rid;
  end if;

  perform set_config('tutumu.trusted', '', true);
  return jsonb_build_object('id', rid, 'owner', v_owner, 'car', v_car, 'invite', inv.id, 'token', inv.token);
end $$;
