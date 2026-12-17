-- «Νέα καταχώριση» → booking for a service at the customer's place (services.at_customer) asks the address too (payload `address`).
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
    if coalesce(s.at_customer, false) and trim(coalesce(p->>'address', '')) = '' then
      raise exception 'Γράψε τη διεύθυνση του πελάτη όπου θα γίνει η υπηρεσία.';
    end if;
    insert into bookings (car_id, owner_id, invite_id, business_id, service_id, starts_at, ends_at, status, note, address, created_by)
    values (v_car, v_owner, inv.id, bid, s.id, v_start, coalesce(nullif(p->>'ends_at', '')::timestamptz, v_start + make_interval(mins => dur)), 'approved', left(coalesce(p->>'note', ''), 500), left(trim(coalesce(p->>'address', '')), 200), auth.uid())
    returning id into rid;
  else
    v_kind := coalesce(s.kind, nullif(p->>'job_kind', ''), 'custom');
    if not public.kind_allowed_for_business(bid, v_kind) and v_kind <> 'custom' then
      raise exception 'Αυτός ο τύπος εργασίας δεν αντιστοιχεί στην επιχείρηση';
    end if;
    v_title := coalesce(nullif(left(trim(coalesce(p->>'title', '')), 120), ''), s.name, (select job_label from job_kinds where kind = v_kind), 'Εργασία');
    v_done := coalesce(nullif(p->>'done_on', '')::date, (now() at time zone 'Europe/Athens')::date);
    if v_done > (now() at time zone 'Europe/Athens')::date then raise exception 'Η εργασία δεν μπορεί να έχει μελλοντική ημερομηνία'; end if;
    if v_kind = 'kteo' and coalesce(nullif(p->>'next_months', '')::int, 0) not in (12, 24) then
      raise exception 'Διάλεξε σε πόσους μήνες είναι το επόμενο ΚΤΕΟ';
    end if;
    insert into activities (car_id, invite_id, business_id, kind, title, done_on, km, cost, business_comment, important, reviewed, created_by, next_months)
    values (v_car, inv.id, bid, v_kind, v_title, v_done, greatest(coalesce(nullif(p->>'km', '')::int, 0), 0),
            greatest(coalesce(nullif(p->>'cost', '')::numeric, 0), 0), left(coalesce(p->>'comment', ''), 1000),
            coalesce((p->>'important')::boolean, false), false, auth.uid(),
            case when v_kind = 'kteo' then nullif(p->>'next_months', '')::int end)
    returning id into rid;
  end if;

  perform set_config('tutumu.trusted', '', true);
  return jsonb_build_object('id', rid, 'owner', v_owner, 'car', v_car, 'invite', inv.id, 'token', inv.token);
end $$;
