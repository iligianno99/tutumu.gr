-- The driver decides whether a service-book job moves a due date (owner, 25/12): activities.keep_due lists the due kinds
-- the job must NOT move (unticked in JobForm); advance_due_dates() skips them. Business jobs leave it empty (as before).
alter table public.activities add column if not exists keep_due text[] not null default '{}';

create or replace function public.advance_due_dates()
returns trigger language plpgsql security definer set search_path = public as $$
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
  update cars set km = new.km where id = new.car_id and km < new.km;
  return new;
end $$;

drop trigger if exists advance_due_dates on public.activities;
create trigger advance_due_dates after insert or update of kind, done_on, km, next_months, keep_due on public.activities
  for each row execute function public.advance_due_dates();
