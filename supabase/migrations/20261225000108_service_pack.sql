-- «Πακέτο service» (owner, 25/12): air, cabin and fuel filter, spark plugs, coolant and brake fluid are changed with a
-- service. Each has a date (job_kinds.months), but no reminder of its own while the car has a service date:
-- the service reminder names the ones due by then (+3 months). A service moves them only when ticked
-- (keep_due 'add_<kind>', see DueChoice); a job of that kind alone moves its date as usual.
alter table public.job_kinds add column if not exists bundle boolean not null default false;

insert into public.job_kinds (kind, due_label, job_label, months, is_due, position, bundle)
select k, d, j, m, true, (select coalesce(max(position), 0) from public.job_kinds) + n, true
from (values ('air_filter', 'Φίλτρο αέρα', 'Αλλαγή φίλτρου αέρα', 24, 1),
             ('cabin_filter', 'Φίλτρο καμπίνας', 'Αλλαγή φίλτρου καμπίνας', 12, 2),
             ('fuel_filter', 'Φίλτρο καυσίμου', 'Αλλαγή φίλτρου καυσίμου', 36, 3),
             ('spark_plugs', 'Μπουζί', 'Αλλαγή μπουζί', 48, 4),
             ('coolant', 'Υγρό ψυγείου', 'Αλλαγή υγρού ψυγείου', 60, 5)) v(k, d, j, m, n)
on conflict (kind) do nothing;
update public.job_kinds set bundle = true where kind = 'brake_fluid';

insert into public.business_type_kinds (business_type, kind)
select 'Γενικό συνεργείο', k from unnest(array['air_filter', 'cabin_filter', 'fuel_filter', 'spark_plugs', 'coolant']) k
on conflict do nothing;

-- A package date that rides on the service reminder (the car has a service date).
create or replace function public.due_bundled(p_car uuid, p_kind text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from job_kinds where kind = p_kind and bundle)
     and exists (select 1 from car_due_dates where car_id = p_car and kind = 'service');
$$;
revoke execute on function public.due_bundled(uuid, text) from public, anon;

create or replace function public.advance_due_dates()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare m int; b record;
begin
  if new.car_id is null then return new; end if;
  select months into m from job_kinds where kind = new.kind;
  if m > 0 and not (new.kind = any(new.keep_due)) then
    m := coalesce(new.next_months, m);
    insert into car_due_dates (car_id, kind, due_on) values (new.car_id, new.kind, (new.done_on + make_interval(months => m))::date)
    on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
  end if;
  if new.kind = 'service' then
    if not ('oil' = any(new.keep_due)) then
      insert into car_due_dates (car_id, kind, due_on) values (new.car_id, 'oil', (new.done_on + interval '12 months')::date)
      on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
    end if;
    for b in select kind, months from job_kinds where bundle and ('add_' || kind) = any(new.keep_due) loop
      insert into car_due_dates (car_id, kind, due_on) values (new.car_id, b.kind, (new.done_on + make_interval(months => b.months))::date)
      on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
    end loop;
  end if;
  update cars set km = new.km where id = new.car_id and km < new.km;
  return new;
end $function$;

create or replace function public.send_reminders()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare r record; w int; n int := 0; today date := (now() at time zone 'Europe/Athens')::date; d int; pack text;
begin
  for r in
    select dd.car_id, dd.kind, dd.due_on, c.owner_id, c.brand || ' ' || c.model as car, c.plate, k.due_label
    from car_due_dates dd join cars c on c.id = dd.car_id join job_kinds k on k.kind = dd.kind
    where dd.due_on between today - 7 and today + 30 and not due_bundled(dd.car_id, dd.kind)
  loop
    d := r.due_on - today;
    foreach w in array array[30, 7, 0] loop
      if d <= w and d >= w - 7 then
        insert into reminders_sent values (r.car_id, r.kind, r.due_on, w) on conflict do nothing;
        if found then
          pack := null;
          if r.kind = 'service' then
            select string_agg(lower(k.due_label), ', ' order by k.position) into pack
            from car_due_dates p join job_kinds k on k.kind = p.kind
            where p.car_id = r.car_id and k.bundle and p.due_on <= (r.due_on + interval '3 months')::date;
          end if;
          perform notify_tpl(r.owner_id, 'due_reminder', jsonb_build_object('προθεσμία', r.due_label, 'αυτοκίνητο', r.car, 'πινακίδα', r.plate,
            'κατάσταση', case when d < 0 then 'έληξε' when d = 0 then 'λήγει σήμερα' when d = 1 then 'αύριο' else 'σε ' || d || ' μέρες' end,
            'ημερομηνία', to_char(r.due_on, 'DD/MM/YYYY'),
            'ενέργεια', coalesce('Στο ίδιο service άλλαξε και: ' || pack || '. ', '') || due_action(r.kind)), '/garage/' || r.car_id,
            jsonb_build_object('car_id', r.car_id, 'kind', r.kind, 'due_on', r.due_on));
          n := n + 1;
        end if;
        exit;
      end if;
    end loop;
  end loop;
  return n;
end $function$;
revoke execute on function public.send_reminders() from public, anon, authenticated;

-- Keep the admin forecast («Αποστολές») in step: package dates of a car with a service date are not sent.
do $$
declare d text := pg_get_functiondef('public.admin_notification_log'::regproc);
begin
  d := replace(d, 'where r.job = ''due'' and r.at > now()', 'where r.job = ''due'' and not public.due_bundled(dd.car_id, dd.kind) and r.at > now()');
  if d not like '%due_bundled%' then raise exception 'admin_notification_log patch failed'; end if;
  execute d;
end $$;
