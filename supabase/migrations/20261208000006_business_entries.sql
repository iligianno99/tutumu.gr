-- A business records a booking or a finished job for a customer:
--   * an existing driver, found by exact email or mobile (limited searches per day), on one of their cars or a new one;
--   * someone without an account: the entry waits on an invitation (email, or a link the business shares) and moves
--     into the driver's garage when they sign up from that link.
-- Drivers can remove a job a business recorded that they do not recognise.

-- notify() ignores a missing user (entries for people without an account).
create or replace function public.notify(p_user uuid, p_subject text, p_body text, p_channel text default 'email')
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is null then return; end if;
  insert into notifications (user_id, channel, subject, body) values (p_user, p_channel, p_subject, p_body);
end $$;
revoke execute on function public.notify(uuid, text, text, text) from public, anon, authenticated;

-- ---------- invitations ----------
create table public.invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  token text not null unique default encode(extensions.gen_random_bytes(18), 'hex'),
  name text not null default '',
  email text not null default '',
  phone text not null default '',
  brand text not null default '',
  model text not null default '',
  plate text not null default '',
  year int,
  summary text not null default '',      -- what was recorded, for the invitation text
  email_sent_at timestamptz,
  claimed_at timestamptz,
  owner_id uuid references public.profiles on delete set null,
  car_id uuid references public.cars on delete set null,
  created_at timestamptz not null default now(),
  check (email <> '' or phone <> '')
);
create index on public.invites (business_id);
alter table public.invites enable row level security;
create policy "invite: own business reads" on public.invites for select
  using (business_id in (select public.my_business_ids()) or public.is_admin());

alter table public.bookings
  alter column car_id drop not null,
  alter column owner_id drop not null,
  add column invite_id uuid references public.invites on delete cascade,
  add column created_by uuid default auth.uid() references public.profiles on delete set null,
  add constraint bookings_car_or_invite check ((car_id is not null and owner_id is not null) or invite_id is not null);
create index on public.bookings (invite_id);

alter table public.activities
  alter column car_id drop not null,
  add column invite_id uuid references public.invites on delete cascade,
  add constraint activities_car_or_invite check (car_id is not null or invite_id is not null);
create index on public.activities (invite_id);

alter table public.cars add column created_by uuid default auth.uid() references public.profiles on delete set null;

-- ---------- triggers that assumed a car ----------
create or replace function public.advance_due_dates() returns trigger
language plpgsql security definer set search_path = public as $$
declare m int;
begin
  if new.car_id is null then return new; end if;
  select months into m from job_kinds where kind = new.kind;
  if m > 0 then
    insert into car_due_dates (car_id, kind, due_on) values (new.car_id, new.kind, (new.done_on + make_interval(months => m))::date)
    on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
  end if;
  if new.kind = 'service' then
    insert into car_due_dates (car_id, kind, due_on) values (new.car_id, 'oil', (new.done_on + interval '12 months')::date)
    on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
  end if;
  update cars set km = new.km where id = new.car_id and km < new.km;
  return new;
end $$;

create or replace function public.activity_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare o uuid; bname text; cname text;
begin
  if new.business_id is null or new.booking_id is not null or new.car_id is null then return new; end if;
  select c.owner_id, c.brand || ' ' || c.model into o, cname from cars c where c.id = new.car_id;
  if o = auth.uid() then return new; end if;
  select name into bname from businesses where id = new.business_id;
  perform public.notify(o, bname || ': νέα εργασία στο ' || cname,
    'Η ' || bname || ' κατέγραψε «' || new.title || '» στο βιβλίο service. Πες μας πώς σου φάνηκε. Αν δεν την αναγνωρίζεις, μπορείς να την αφαιρέσεις.');
  return new;
end $$;

-- Bookings: trusted database functions (business entries, invitation claims) skip the driver-side checks.
create or replace function public.guard_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare b businesses; n int; local_start timestamp; local_end timestamp;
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
    end if;
    if new.starts_at < now() then raise exception 'Η ώρα έχει περάσει'; end if;
    local_start := new.starts_at at time zone 'Europe/Athens';
    local_end := new.ends_at at time zone 'Europe/Athens';
    if not (extract(dow from local_start)::int = any (b.open_days))
       or local_start::date = any (b.closed_dates)
       or local_start::time < b.open_time or local_end::time > b.close_time
       or local_end::date <> local_start::date then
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
    if n >= b.capacity then raise exception 'Η ώρα δεν είναι πια διαθέσιμη'; end if;
  end if;
  return new;
end $$;

create or replace function public.booking_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare bname text; bowner uuid; sname text; when_txt text;
begin
  select name, owner_id into bname, bowner from businesses where id = new.business_id;
  select name into sname from services where id = new.service_id;
  when_txt := to_char(new.starts_at at time zone 'Europe/Athens', 'DD/MM HH24:MI');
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
end $$;

-- Completing a booking also works for one waiting on an invitation.
create or replace function public.complete_booking(p_booking uuid, p_km int, p_cost numeric, p_comment text, p_important boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare bk bookings; s services; aid uuid; bname text;
begin
  select * into bk from bookings where id = p_booking for update;
  if bk.id is null or bk.business_id not in (select my_business_ids()) then raise exception 'Δεν βρέθηκε'; end if;
  if bk.status <> 'approved' then raise exception 'Μόνο επιβεβαιωμένο ραντεβού ολοκληρώνεται'; end if;
  select * into s from services where id = bk.service_id;
  update bookings set status = 'completed' where id = p_booking;
  insert into activities (car_id, invite_id, business_id, booking_id, kind, title, done_on, km, cost, owner_comment, business_comment, important, reviewed, created_by)
  values (bk.car_id, bk.invite_id, bk.business_id, bk.id, coalesce(s.kind, 'custom'), coalesce(s.name, 'Εργασία'),
          least((bk.starts_at at time zone 'Europe/Athens')::date, (now() at time zone 'Europe/Athens')::date),
          coalesce(p_km, 0), coalesce(p_cost, 0), bk.note, coalesce(p_comment, ''), coalesce(p_important, false), false, auth.uid())
  returning id into aid;
  select name into bname from businesses where id = bk.business_id;
  perform public.notify(bk.owner_id, 'Αξιολόγησε την ' || bname, 'Η εργασία «' || coalesce(s.name, '') || '» ολοκληρώθηκε και γράφτηκε στο βιβλίο service.');
  return aid;
end $$;

-- ---------- finding a driver ----------
create table public.driver_searches (
  business_id uuid not null references public.businesses on delete cascade,
  at timestamptz not null default now()
);
create index on public.driver_searches (business_id, at);
alter table public.driver_searches enable row level security; -- no policies: only database functions

-- Greek numbers to their last 10 digits (6912345678, +30 691 234 5678, 0030…).
create function public.norm_phone(t text) returns text language sql immutable as $$
  select case when d ~ '^(0030|30)?[0-9]{10}$' then right(d, 10) else d end
  from (select regexp_replace(coalesce(t, ''), '[^0-9]', '', 'g') d) x
$$;

-- The signed-in business's active business, or an error.
create function public.my_active_business() returns uuid
language plpgsql stable security definer set search_path = public as $$
declare bid uuid;
begin
  select id into bid from businesses where owner_id = auth.uid() and status = 'active' order by created_at limit 1;
  if bid is null then raise exception 'Χρειάζεται πρώτα να εγκριθεί η σελίδα σου'; end if;
  return bid;
end $$;

-- Exact email or mobile only. Returns the first name and the cars, nothing else.
create function public.find_driver(p_query text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare bid uuid := public.my_active_business(); q text := trim(coalesce(p_query, '')); p profiles; n int;
begin
  select count(*) into n from driver_searches where business_id = bid and at > now() - interval '1 day';
  if n >= 60 then raise exception 'Έφτασες το όριο των 60 αναζητήσεων για σήμερα. Δοκίμασε ξανά αύριο.'; end if;
  if q like '%@%' then
    insert into driver_searches (business_id) values (bid);
    select * into p from profiles where role = 'owner' and lower(email) = lower(q) limit 1;
  else
    if length(public.norm_phone(q)) <> 10 then raise exception 'Γράψε ολόκληρο το κινητό (10 ψηφία) ή το email.'; end if;
    insert into driver_searches (business_id) values (bid);
    select * into p from profiles where role = 'owner' and public.norm_phone(phone) = public.norm_phone(q) order by created_at limit 1;
  end if;
  if p.id is null then return null; end if;
  return jsonb_build_object('id', p.id, 'name', split_part(p.name, ' ', 1),
    'cars', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'brand', c.brand, 'model', c.model, 'plate', c.plate, 'year', c.year, 'km', c.km) order by c.created_at)
                      from cars c where c.owner_id = p.id), '[]'::jsonb));
end $$;
revoke execute on function public.find_driver(text) from public, anon;
grant execute on function public.find_driver(text) to authenticated;

-- ---------- recording a booking or a job ----------
-- p: owner, car (existing) or brand/model/plate/year (new car); for someone without an account name/email/phone instead of owner;
--    type 'booking' (service, starts_at, note) or 'job' (service or job_kind + title, done_on, km, cost, comment, important); summary.
create function public.business_add_entry(p jsonb) returns jsonb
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
    if v_car is not null then
      if not exists (select 1 from cars where id = v_car and owner_id = v_owner) then raise exception 'Το αυτοκίνητο δεν βρέθηκε'; end if;
    else
      if brand = '' or model = '' or plate = '' then raise exception 'Γράψε μάρκα, μοντέλο και πινακίδα'; end if;
      insert into cars (owner_id, brand, model, plate, year, created_by) values (v_owner, brand, model, plate, yr, auth.uid()) returning id into v_car;
      perform public.notify(v_owner, bname || ' πρόσθεσε αυτοκίνητο στο γκαράζ σου',
        brand || ' ' || model || ' · ' || plate || '. Αν δεν είναι δικό σου, μπορείς να το διαγράψεις.');
    end if;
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
    v_start := (p->>'starts_at')::timestamptz;
    dur := coalesce(s.duration_min, 60);
    insert into bookings (car_id, owner_id, invite_id, business_id, service_id, starts_at, ends_at, status, note, created_by)
    values (v_car, v_owner, inv.id, bid, s.id, v_start, v_start + make_interval(mins => dur), 'approved', left(coalesce(p->>'note', ''), 500), auth.uid())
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
revoke execute on function public.business_add_entry(jsonb) from public, anon;
grant execute on function public.business_add_entry(jsonb) to authenticated;

-- ---------- invitation page and claim ----------
-- What the invitation link shows (the token is the secret).
create function public.invite_info(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('business', b.name, 'slug', b.slug, 'name', i.name, 'email', i.email, 'phone', i.phone,
    'car', trim(i.brand || ' ' || i.model), 'plate', i.plate, 'summary', i.summary, 'claimed', i.claimed_at is not null)
  from invites i join businesses b on b.id = i.business_id where i.token = p_token
$$;
grant execute on function public.invite_info(text) to anon, authenticated;

-- A signed-in driver accepts: the car goes into their garage (or matches one with the same plate) with the bookings and jobs.
create function public.claim_invite(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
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
  perform public.notify(bowner, coalesce(nullif(nm, ''), i.name) || ' αποδέχτηκε την πρόσκληση', i.brand || ' ' || i.model || ' · ' || i.plate);
  perform set_config('tutumu.trusted', '', true);
  return c;
end $$;
revoke execute on function public.claim_invite(text) from public, anon;
grant execute on function public.claim_invite(text) to authenticated;

-- ---------- "I don't recognise this job" ----------
create function public.reject_business_job(p_activity uuid) returns void
language plpgsql security definer set search_path = public as $$
declare a activities; bowner uuid;
begin
  select * into a from activities where id = p_activity;
  if a.id is null or not public.owns_car(a.car_id) or a.business_id is null or a.created_by = auth.uid() then
    raise exception 'Δεν βρέθηκε';
  end if;
  select owner_id into bowner from businesses where id = a.business_id;
  perform public.notify(bowner, 'Ο πελάτης δεν αναγνώρισε μια εργασία',
    '«' || a.title || '» της ' || to_char(a.done_on, 'DD/MM/YYYY') || ' αφαιρέθηκε από το βιβλίο service του πελάτη.');
  delete from activities where id = a.id;
end $$;
revoke execute on function public.reject_business_job(uuid) from public, anon;
grant execute on function public.reject_business_job(uuid) to authenticated;

-- ---------- invitation emails ----------
create function public.send_invite_emails() returns int
language plpgsql security definer set search_path = public as $$
declare
  api_key text := public.secret('resend_api_key');
  sender text := public.secret('email_from');
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0; link text; subj text; txt text;
begin
  if api_key is null or sender is null then return 0; end if;
  for r in
    select i.id, i.token, i.name, i.email, i.brand, i.model, i.plate, i.summary, b.name bname
    from invites i join businesses b on b.id = i.business_id
    where i.email <> '' and i.email_sent_at is null and i.claimed_at is null and i.created_at > now() - interval '2 days'
    order by i.created_at limit 100
    for update of i skip locked
  loop
    link := site || '/prosklisi/' || r.token;
    subj := r.bname || ': το ' || trim(r.brand || ' ' || r.model) || ' σου στο Tutumu';
    txt := 'Γεια σου ' || r.name || '! Η ' || r.bname || ' κατέγραψε για το ' || trim(r.brand || ' ' || r.model) || ' (' || r.plate || '): '
      || r.summary || '. Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού και το βιβλίο service του αυτοκινήτου σου και παίρνεις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service.';
    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'from', sender, 'to', jsonb_build_array(r.email), 'subject', subj,
        'text', txt || E'\n\n' || link,
        'html', '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
          || '<div style="background:#170a96;color:#fff;border-radius:14px 14px 0 0;padding:16px 20px;font-weight:800;font-size:20px">tutumu</div>'
          || '<div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px">'
          || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(subj) || '</h2>'
          || '<p style="margin:0 0 18px;line-height:1.5">' || html_escape(txt) || '</p>'
          || '<a href="' || link || '" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">Δημιούργησε λογαριασμό</a>'
          || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px">Λαμβάνεις αυτό το email επειδή η ' || html_escape(r.bname)
          || ' καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.</p></div>'));
    update invites set email_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_invite_emails() from public, anon, authenticated;
select cron.schedule('tutumu-send-invites', '*/10 * * * *', 'select public.send_invite_emails()');
