-- A service can also move the brake fluid date (+24 months), but only when the driver or business ticked it:
-- DueChoice then sends 'add_brake_fluid' in keep_due (opt-in, unlike oil which moves unless unticked).
create or replace function public.advance_due_dates()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare m int;
begin
  if new.car_id is null then return new; end if;
  select months into m from job_kinds where kind = new.kind;
  if m > 0 and not (new.kind = any(new.keep_due)) then
    m := coalesce(new.next_months, m);
    insert into car_due_dates (car_id, kind, due_on) values (new.car_id, new.kind, (new.done_on + make_interval(months => m))::date)
    on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
  end if;
  if new.kind = 'service' and not ('oil' = any(new.keep_due)) then
    insert into car_due_dates (car_id, kind, due_on) values (new.car_id, 'oil', (new.done_on + interval '12 months')::date)
    on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
  end if;
  if new.kind = 'service' and 'add_brake_fluid' = any(new.keep_due) then
    insert into car_due_dates (car_id, kind, due_on) values (new.car_id, 'brake_fluid', (new.done_on + interval '24 months')::date)
    on conflict (car_id, kind) do update set due_on = greatest(car_due_dates.due_on, excluded.due_on);
  end if;
  update cars set km = new.km where id = new.car_id and km < new.km;
  return new;
end $function$;
