-- Tutumu: tables, helper functions and business rules.
-- Access rules (RLS) are in the next migration.

create extension if not exists pg_cron;

-- ---------- reference data ----------

-- Service-book job types. months > 0 moves the matching due date forward.
create table public.job_kinds (
  kind text primary key,
  due_label text not null,     -- name of the obligation, e.g. "Μπαταρία"
  job_label text not null,     -- name of the job, e.g. "Αλλαγή μπαταρίας"
  months int not null default 0,
  is_due boolean not null default false,  -- tracked as an obligation on the car
  position int not null
);
insert into public.job_kinds (kind, due_label, job_label, months, is_due, position) values
  ('kteo','ΚΤΕΟ','Έλεγχος ΚΤΕΟ',24,true,1),
  ('insurance','Ασφάλεια','Ανανέωση ασφάλειας',12,true,2),
  ('service','Τακτικό service','Τακτικό service',12,true,3),
  ('oil','Αλλαγή λαδιών','Αλλαγή λαδιών και φίλτρων',12,true,4),
  ('tyres','Αλλαγή ελαστικών','Αλλαγή ελαστικών',36,true,5),
  ('battery','Μπαταρία','Αλλαγή μπαταρίας',48,true,6),
  ('wipers','Υαλοκαθαριστήρες','Αλλαγή υαλοκαθαριστήρων',12,true,7),
  ('emissions','Κάρτα καυσαερίων','Ανανέωση κάρτας καυσαερίων',12,true,8),
  ('brakes','Φρένα','Αλλαγή τακακιών / δισκόπλακων',0,false,9),
  ('diag','Διάγνωση','Διαγνωστικός έλεγχος',0,false,10),
  ('ac','Κλιματισμός','Service κλιματισμού',0,false,11),
  ('align','Ευθυγράμμιση','Ζυγοστάθμιση / ευθυγράμμιση',0,false,12),
  ('body','Φανοποιία','Φανοποιία / βαφή',0,false,13),
  ('wash','Πλύσιμο','Πλύσιμο',0,false,14),
  ('detailing','Detailing','Detailing',0,false,15),
  ('repair','Επισκευή','Επισκευή βλάβης',0,false,16),
  ('custom','Άλλη εργασία','Άλλη εργασία',0,false,17);

-- Which job types each kind of business may record.
create table public.business_type_kinds (
  business_type text not null,
  kind text not null references public.job_kinds,
  primary key (business_type, kind)
);
insert into public.business_type_kinds (business_type, kind)
select t, unnest(k) from (values
  ('Γενικό συνεργείο', array['service','oil','kteo','emissions','battery','wipers','brakes','diag','ac','align','repair','custom']),
  ('Car detailing', array['detailing','wash','custom']),
  ('Ηλεκτρολογείο', array['battery','diag','ac','repair','custom']),
  ('Ελαστικά', array['tyres','align','custom']),
  ('Πλυντήριο', array['wash','detailing','custom']),
  ('Φανοποιείο', array['body','repair','custom'])
) v(t, k);

-- ---------- people ----------

create type public.user_role as enum ('owner','business','admin');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role public.user_role not null default 'owner',
  name text not null default '',
  phone text not null default '',
  email text not null default '',
  created_at timestamptz not null default now()
);

-- New sign-up → profile. Only owner or business can be chosen; admin is set by hand.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, role, name, phone, email)
  values (
    new.id,
    case when new.raw_user_meta_data->>'role' = 'business' then 'business'::user_role else 'owner'::user_role end,
    coalesce(new.raw_user_meta_data->>'name', ''),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.email, '')
  );
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- businesses ----------

create type public.business_status as enum ('pending','active','rejected');

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  slug text not null unique,
  name text not null,
  types text[] not null default '{}',
  brands text[] not null default '{}',   -- empty = all brands
  description text not null default '',
  address text not null default '',
  area text not null default '',
  lat double precision,
  lng double precision,
  phone text not null default '',
  mobile text not null default '',
  viber boolean not null default true,
  whatsapp boolean not null default true,
  email text not null default '',
  website text not null default '',
  facebook text not null default '',
  instagram text not null default '',
  logo_path text,
  cover_path text,
  color text not null default '#170a96',
  status public.business_status not null default 'pending',
  open_days int[] not null default '{1,2,3,4,5}',  -- 0 = Sunday
  open_time time not null default '08:00',
  close_time time not null default '17:00',
  capacity int not null default 1 check (capacity between 1 and 20),
  closed_dates date[] not null default '{}',
  stats jsonb not null default '{"views":0,"call":0,"viber":0,"whatsapp":0,"email":0,"map":0,"web":0}',
  created_at timestamptz not null default now()
);
create index on public.businesses (owner_id);
create index on public.businesses (status);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  name text not null,
  kind text not null references public.job_kinds,
  duration_min int not null default 60 check (duration_min between 15 and 600),
  price numeric(10,2) not null default 0 check (price >= 0),
  at_customer boolean not null default false,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.services (business_id);

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  title text not null,
  description text not null default '',
  brands text[] not null default '{}',
  valid_until date not null,
  created_at timestamptz not null default now()
);
create index on public.promotions (business_id);

-- ---------- cars and service book ----------

create table public.cars (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  brand text not null,
  model text not null,
  year int check (year between 1950 and 2100),
  plate text not null,
  color text not null default '#c7322b',
  fuel text not null default 'Βενζίνη',
  oil text not null default '',
  tyres text not null default '',
  tyre_front text not null default '',
  tyre_rear text not null default '',
  insurance_no text not null default '',
  vin text not null default '',
  km int not null default 0 check (km >= 0),
  created_at timestamptz not null default now()
);
create index on public.cars (owner_id);

create table public.car_due_dates (
  car_id uuid not null references public.cars on delete cascade,
  kind text not null references public.job_kinds,
  due_on date not null,
  primary key (car_id, kind)
);

create type public.booking_status as enum ('requested','approved','completed','cancelled','no_show');

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars on delete cascade,
  owner_id uuid not null references public.profiles on delete cascade,
  business_id uuid not null references public.businesses on delete cascade,
  service_id uuid references public.services on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.booking_status not null default 'requested',
  note text not null default '',
  address text not null default '',
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index on public.bookings (business_id, starts_at);
create index on public.bookings (owner_id);
create index on public.bookings (car_id);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars on delete cascade,
  business_id uuid references public.businesses on delete set null,
  booking_id uuid unique references public.bookings on delete set null,
  kind text not null references public.job_kinds,
  title text not null,
  done_on date not null,
  km int not null default 0 check (km >= 0),
  cost numeric(10,2) not null default 0 check (cost >= 0),
  owner_comment text not null default '',
  business_comment text not null default '',
  important boolean not null default false,
  reviewed boolean not null default true,
  created_by uuid default auth.uid() references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index on public.activities (car_id, done_on desc);
create index on public.activities (business_id);

-- One row per photo; exactly one parent. Files live in Storage.
create table public.photos (
  id uuid primary key default gen_random_uuid(),
  car_id uuid references public.cars on delete cascade,
  activity_id uuid references public.activities on delete cascade,
  business_id uuid references public.businesses on delete cascade,
  bucket text not null,
  path text not null unique,
  position int not null default 0,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  check (num_nonnulls(car_id, activity_id, business_id) = 1)
);
create index on public.photos (car_id);
create index on public.photos (activity_id);
create index on public.photos (business_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  owner_id uuid not null references public.profiles on delete cascade,
  activity_id uuid not null unique references public.activities on delete cascade,
  author_name text not null default '',
  quality smallint not null check (quality between 1 and 5),
  service smallint not null check (service between 1 and 5),
  value smallint not null check (value between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now()
);
create index on public.reviews (business_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  channel text not null default 'email',
  subject text not null,
  body text not null default '',
  read_at timestamptz,
  sent_at timestamptz,  -- set by the job that sends email/push
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create table public.reminders_sent (
  car_id uuid not null references public.cars on delete cascade,
  kind text not null,
  due_on date not null,
  days_before int not null,
  primary key (car_id, kind, due_on, days_before)
);

-- ---------- helper functions (security definer: used inside access rules) ----------

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

create function public.my_business_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select id from businesses where owner_id = auth.uid()
$$;

create function public.owns_car(p_car uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cars where id = p_car and owner_id = auth.uid())
$$;

-- The current user's business has a booking or a recorded job on this car.
create function public.business_serves_car(p_car uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings where car_id = p_car and business_id in (select my_business_ids()))
      or exists (select 1 from activities where car_id = p_car and business_id in (select my_business_ids()))
$$;

create function public.business_serves_owner(p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from cars c where c.owner_id = p_owner and public.business_serves_car(c.id))
$$;

create function public.can_see_activity(p_activity uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from activities a join cars c on c.id = a.car_id
    where a.id = p_activity and (
      c.owner_id = auth.uid()
      or a.business_id in (select my_business_ids())
      or (a.important and public.business_serves_car(a.car_id))
      or public.is_admin()))
$$;

create function public.kind_allowed_for_business(p_business uuid, p_kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from businesses b join business_type_kinds k on k.business_type = any (b.types)
    where b.id = p_business and k.kind = p_kind)
$$;

create function public.notify(p_user uuid, p_subject text, p_body text, p_channel text default 'email')
returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, channel, subject, body) values (p_user, p_channel, p_subject, p_body)
$$;
revoke execute on function public.notify(uuid, text, text, text) from public, anon, authenticated;

-- ---------- business rules ----------

-- Users cannot change their own role; businesses cannot approve themselves.
create function public.guard_profile() returns trigger language plpgsql as $$
begin
  if new.role is distinct from old.role and not public.is_admin() and auth.uid() is not null then
    raise exception 'Δεν επιτρέπεται αλλαγή ρόλου';
  end if;
  return new;
end $$;
create trigger guard_profile before update on public.profiles for each row execute function public.guard_profile();

create function public.guard_business() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.stats := '{"views":0,"call":0,"viber":0,"whatsapp":0,"email":0,"map":0,"web":0}';
    else
      new.status := old.status;
      new.stats := old.stats;
      new.owner_id := old.owner_id;
    end if;
  end if;
  return new;
end $$;
create trigger guard_business before insert or update on public.businesses for each row execute function public.guard_business();

-- Saving a job moves the next due date forward (service also moves oil).
create function public.advance_due_dates() returns trigger
language plpgsql security definer set search_path = public as $$
declare m int;
begin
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
create trigger advance_due_dates after insert or update of kind, done_on, km on public.activities
  for each row execute function public.advance_due_dates();

-- Who may change what on a job.
create function public.guard_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare is_owner boolean; is_biz boolean;
begin
  if auth.uid() is null or public.is_admin() then return new; end if;
  is_owner := public.owns_car(new.car_id);
  is_biz := new.business_id is not null and new.business_id in (select my_business_ids());

  if tg_op = 'INSERT' then
    if is_biz and not is_owner then
      if not public.kind_allowed_for_business(new.business_id, new.kind) then
        raise exception 'Αυτός ο τύπος εργασίας δεν αντιστοιχεί στην επιχείρηση';
      end if;
      new.owner_comment := '';
      new.reviewed := false;
    elsif is_owner then
      new.business_comment := '';
      new.reviewed := true;
      new.booking_id := null;
    end if;
    return new;
  end if;

  -- UPDATE
  if is_biz and not is_owner then
    new.owner_comment := old.owner_comment;
    new.reviewed := old.reviewed;
    new.car_id := old.car_id;
    new.business_id := old.business_id;
    new.booking_id := old.booking_id;
    if new.kind <> old.kind and not public.kind_allowed_for_business(new.business_id, new.kind) then
      raise exception 'Αυτός ο τύπος εργασίας δεν αντιστοιχεί στην επιχείρηση';
    end if;
  elsif is_owner then
    new.business_comment := old.business_comment;
    new.reviewed := old.reviewed;
    new.car_id := old.car_id;
    new.booking_id := old.booking_id;
    if old.booking_id is not null or (old.business_id is not null and old.created_by <> auth.uid()) then
      -- recorded by a business: the owner can only comment and mark it important
      new.kind := old.kind; new.title := old.title; new.done_on := old.done_on;
      new.km := old.km; new.cost := old.cost; new.business_id := old.business_id;
    end if;
  end if;
  return new;
end $$;
create trigger guard_activity before insert or update on public.activities
  for each row execute function public.guard_activity();

-- A business recording a job on a customer's car: tell the owner and ask for a review.
create function public.activity_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare o uuid; bname text; cname text;
begin
  if new.business_id is null or new.booking_id is not null then return new; end if;
  select c.owner_id, c.brand || ' ' || c.model into o, cname from cars c where c.id = new.car_id;
  if o = auth.uid() then return new; end if;
  select name into bname from businesses where id = new.business_id;
  perform public.notify(o, bname || ': νέα εργασία στο ' || cname,
    'Η ' || bname || ' κατέγραψε «' || new.title || '» στο βιβλίο service. Πες μας πώς σου φάνηκε.');
  return new;
end $$;
create trigger activity_notify after insert on public.activities
  for each row execute function public.activity_notify();

-- Bookings: no more overlapping requests than the business capacity, inside opening hours.
create function public.guard_booking() returns trigger
language plpgsql security definer set search_path = public as $$
declare b businesses; n int; local_start timestamp; local_end timestamp;
begin
  select * into b from businesses where id = new.business_id;
  if tg_op = 'INSERT' then
    if b.status <> 'active' then raise exception 'Η επιχείρηση δεν δέχεται ραντεβού'; end if;
    if auth.uid() is not null and not public.is_admin() then
      if not public.owns_car(new.car_id) then raise exception 'Το όχημα δεν είναι δικό σου'; end if;
      new.owner_id := auth.uid();
      new.status := 'requested';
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
  else
    if auth.uid() is not null and not public.is_admin() then
      if new.business_id in (select my_business_ids()) then
        -- business: change status only
        if not (old.status, new.status) in (('requested','approved'),('requested','cancelled'),('approved','cancelled'),('approved','no_show'),('approved','completed')) and new.status <> old.status then
          raise exception 'Μη επιτρεπτή αλλαγή κατάστασης';
        end if;
        new.starts_at := old.starts_at; new.ends_at := old.ends_at; new.car_id := old.car_id;
      elsif old.owner_id = auth.uid() then
        -- owner: may only cancel an open booking
        if not (old.status in ('requested','approved') and new.status = 'cancelled') then
          raise exception 'Μπορείς μόνο να ακυρώσεις';
        end if;
        new := old; new.status := 'cancelled';
      end if;
    end if;
  end if;

  if new.status in ('requested','approved') then
    perform pg_advisory_xact_lock(hashtext(new.business_id::text));
    select count(*) into n from bookings x
      where x.business_id = new.business_id and x.id <> new.id
        and x.status in ('requested','approved')
        and tstzrange(x.starts_at, x.ends_at) && tstzrange(new.starts_at, new.ends_at);
    if n >= b.capacity then raise exception 'Η ώρα δεν είναι πια διαθέσιμη'; end if;
  end if;
  return new;
end $$;
create trigger guard_booking before insert or update on public.bookings
  for each row execute function public.guard_booking();

create function public.booking_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare bname text; bowner uuid; sname text; when_txt text;
begin
  select name, owner_id into bname, bowner from businesses where id = new.business_id;
  select name into sname from services where id = new.service_id;
  when_txt := to_char(new.starts_at at time zone 'Europe/Athens', 'DD/MM HH24:MI');
  if tg_op = 'INSERT' then
    perform public.notify(bowner, 'Νέο αίτημα ραντεβού: ' || when_txt, coalesce(sname, 'Ραντεβού') || ' · ' || coalesce(new.note, ''));
    perform public.notify(new.owner_id, 'Λάβαμε το αίτημά σου', bname || ': ' || coalesce(sname, '') || ' ' || when_txt || '. Θα λάβεις ειδοποίηση μόλις επιβεβαιωθεί.');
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
create trigger booking_notify after insert or update of status on public.bookings
  for each row execute function public.booking_notify();

-- Business completes a booking: one transaction writes the job and asks for a review.
create function public.complete_booking(p_booking uuid, p_km int, p_cost numeric, p_comment text, p_important boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare bk bookings; s services; aid uuid; bname text;
begin
  select * into bk from bookings where id = p_booking for update;
  if bk.id is null or bk.business_id not in (select my_business_ids()) then raise exception 'Δεν βρέθηκε'; end if;
  if bk.status <> 'approved' then raise exception 'Μόνο επιβεβαιωμένο ραντεβού ολοκληρώνεται'; end if;
  select * into s from services where id = bk.service_id;
  update bookings set status = 'completed' where id = p_booking;
  insert into activities (car_id, business_id, booking_id, kind, title, done_on, km, cost, owner_comment, business_comment, important, reviewed, created_by)
  values (bk.car_id, bk.business_id, bk.id, coalesce(s.kind, 'custom'), coalesce(s.name, 'Εργασία'),
          least((bk.starts_at at time zone 'Europe/Athens')::date, (now() at time zone 'Europe/Athens')::date),
          coalesce(p_km, 0), coalesce(p_cost, 0), bk.note, coalesce(p_comment, ''), coalesce(p_important, false), false, auth.uid())
  returning id into aid;
  select name into bname from businesses where id = bk.business_id;
  perform public.notify(bk.owner_id, 'Αξιολόγησε την ' || bname, 'Η εργασία «' || coalesce(s.name, '') || '» ολοκληρώθηκε και γράφτηκε στο βιβλίο service.');
  return aid;
end $$;

-- Reviews: only for a job a business did on your own car, once.
create function public.guard_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare a activities;
begin
  select * into a from activities where id = new.activity_id;
  if a.id is null or a.business_id is null or not public.owns_car(a.car_id) then
    raise exception 'Κριτική μόνο για εργασία επιχείρησης στο δικό σου όχημα';
  end if;
  new.owner_id := auth.uid();
  new.business_id := a.business_id;
  select split_part(name, ' ', 1) into new.author_name from profiles where id = auth.uid();
  update activities set reviewed = true where id = a.id;
  return new;
end $$;
create trigger guard_review before insert on public.reviews for each row execute function public.guard_review();

-- Public counters on the business page (views, call, viber, …).
create function public.track_business(p_business uuid, p_what text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_what not in ('views','call','viber','whatsapp','email','map','web') then return; end if;
  if p_business in (select my_business_ids()) then return; end if;
  update businesses set stats = jsonb_set(stats, array[p_what], to_jsonb(coalesce((stats->>p_what)::int, 0) + 1))
  where id = p_business and status = 'active';
end $$;

-- Daily reminders 30, 7 and 0 days before each due date.
create function public.send_reminders() returns int
language plpgsql security definer set search_path = public as $$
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
            'Το ' || r.car || ' (' || r.plate || ') έχει ' || lower(r.due_label) || ' στις ' || to_char(r.due_on, 'DD/MM/YYYY') || '. Βρες επιχείρηση και κλείσε ραντεβού από το Tutumu.');
          n := n + 1;
        end if;
        exit;
      end if;
    end loop;
  end loop;
  return n;
end $$;
revoke execute on function public.send_reminders() from public, anon, authenticated;

select cron.schedule('tutumu-daily-reminders', '0 6 * * *', 'select public.send_reminders()');
