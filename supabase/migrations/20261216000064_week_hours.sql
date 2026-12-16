-- Opening hours per day, with more than one range a day (e.g. Tue 09:00–14:00 and 17:00–21:00).
-- businesses.week_hours: {"0":[], "1":[["10:00","18:00"]], "2":[["09:00","14:00"],["17:00","21:00"]], ...}; keys are
-- weekdays (0 = Sunday), each a list of [open, close] "HH:MM" ranges, sorted, not overlapping; an empty list = closed.
-- open_days, open_time and close_time stay in step (open days, earliest open, latest close) for older readers;
-- the sync trigger fills week_hours from them when it is not given (e.g. a new business from sign-up).

alter table public.businesses add column if not exists week_hours jsonb;

create or replace function public.sync_week_hours() returns trigger language plpgsql as $$
declare d int; r jsonb; prev text; s text; e text; days int[] := '{}'; mn text; mx text;
begin
  if new.week_hours is null or (tg_op = 'UPDATE' and new.week_hours is not distinct from old.week_hours
      and (new.open_days, new.open_time, new.close_time) is distinct from (old.open_days, old.open_time, old.close_time)) then
    -- built from the single range (sign-up defaults, or an older writer)
    select jsonb_object_agg(x::text, case when x = any (new.open_days)
      then jsonb_build_array(jsonb_build_array(to_char(new.open_time, 'HH24:MI'), to_char(new.close_time, 'HH24:MI'))) else '[]'::jsonb end)
      into new.week_hours from generate_series(0, 6) x;
    return new;
  end if;
  for d in 0..6 loop
    prev := null;
    for r in select value from jsonb_array_elements(coalesce(new.week_hours -> d::text, '[]'::jsonb)) loop
      s := r ->> 0; e := r ->> 1;
      if s !~ '^([01]\d|2[0-3]):[0-5]\d$' or e !~ '^([01]\d|2[0-4]):[0-5]\d$' or e > '24:00' then raise exception 'Μη έγκυρη ώρα στο ωράριο'; end if;
      if s >= e then raise exception 'Στο ωράριο η ώρα κλεισίματος πρέπει να είναι μετά την ώρα ανοίγματος'; end if;
      if prev is not null and s < prev then raise exception 'Τα ωράρια της ίδιας μέρας επικαλύπτονται'; end if;
      prev := e;
      if mn is null or s < mn then mn := s; end if;
      if mx is null or e > mx then mx := e; end if;
    end loop;
    if prev is not null then days := days || d; end if;
  end loop;
  new.open_days := days;
  if mn is not null then new.open_time := mn::time; new.close_time := (case when mx = '24:00' then '23:59' else mx end)::time; end if;
  return new;
end $$;

drop trigger if exists sync_week_hours on public.businesses;
create trigger sync_week_hours before insert or update on public.businesses for each row execute function public.sync_week_hours();

-- Backfill every business from its current single range.
update public.businesses set week_hours = null;
alter table public.businesses alter column week_hours set not null;

-- Ranges of one weekday as times.
create or replace function public.day_ranges(p_hours jsonb, p_dow int) returns table (s time, e time)
language sql immutable as $$
  select (r ->> 0)::time, case when r ->> 1 = '24:00' then time '23:59:59' else (r ->> 1)::time end
  from jsonb_array_elements(coalesce(p_hours -> p_dow::text, '[]'::jsonb)) r
$$;

-- guard_booking: the booking must fall inside one of that day's ranges (slots mode), or on an open day (windows mode).
create or replace function public.guard_booking() returns trigger
language plpgsql security definer set search_path = public as $function$
declare b businesses; n int; win jsonb; cap int; local_start timestamp; local_end timestamp; dw int;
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

-- Saving the new weekly hours also counts as «hours set» (admin filter «Ωράριο»).
drop trigger if exists mark_hours_set on public.businesses;
create trigger mark_hours_set before update of open_days, open_time, close_time, closed_dates, booking_mode, week_hours
  on public.businesses for each row execute function public.mark_hours_set();
