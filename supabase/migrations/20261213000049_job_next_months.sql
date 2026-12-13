-- A job can say after how many months its due date comes round again (the driver confirms it for KTEO:
-- 24 for private cars, 12 for taxis and trucks). Empty = the default of job_kinds.months.
alter table public.activities add column next_months int check (next_months is null or next_months between 1 and 120);

create or replace function public.advance_due_dates() returns trigger
language plpgsql security definer set search_path = public as $$
declare m int;
begin
  if new.car_id is null then return new; end if;
  select months into m from job_kinds where kind = new.kind;
  if m > 0 then
    m := coalesce(new.next_months, m);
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

drop trigger advance_due_dates on public.activities;
create trigger advance_due_dates after insert or update of kind, done_on, km, next_months on public.activities
  for each row execute function public.advance_due_dates();
