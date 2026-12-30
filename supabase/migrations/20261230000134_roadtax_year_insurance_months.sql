-- Owner, 30/12/2026:
-- 1. Road tax: a payment is valid to 31/12. Paid in November or December it is the next year's tax (31/12 of next year);
--    paid January–October it is a late payment of the current year (31/12 of that year).
-- 2. Insurance: 6 or 12 months (activities.next_months, default 12), like the KTEO choice.
create or replace function public.road_tax_until(d date) returns date language sql immutable as $$
  select make_date(extract(year from d)::int + case when extract(month from d) >= 11 then 1 else 0 end, 12, 31)
$$;

create or replace function public.advance_due_dates()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare m int; b record; nd date;
begin
  if new.car_id is null then return new; end if;
  select months into m from job_kinds where kind = new.kind;
  if m > 0 and not (new.kind = any(new.keep_due)) then
    if new.kind = 'road_tax' then
      nd := road_tax_until(new.done_on);
    else
      if new.kind = 'kteo' and new.next_months in (12, 24) then m := new.next_months;
      elsif new.kind = 'insurance' and new.next_months in (6, 12) then m := new.next_months;
      end if;
      nd := (new.done_on + make_interval(months => m))::date;
    end if;
    insert into car_due_dates (car_id, kind, due_on) values (new.car_id, new.kind, nd)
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

-- Businesses: keep the insurance months too (complete_booking, business_add_entry).
do $$
declare src text;
begin
  src := pg_get_functiondef('public.complete_booking(uuid,text,text,date,integer,numeric,text,boolean,integer,text[])'::regprocedure);
  if position('case when k = ''kteo'' then p_next_months end' in src) = 0 then raise exception 'complete_booking changed'; end if;
  src := replace(src, 'case when k = ''kteo'' then p_next_months end',
    'case when k = ''kteo'' then p_next_months when k = ''insurance'' and p_next_months in (6, 12) then p_next_months end');
  execute src;
  select pg_get_functiondef(p.oid) into src from pg_proc p where p.proname = 'business_add_entry' and p.pronamespace = 'public'::regnamespace;
  if position('case when v_kind = ''kteo'' then nullif(p->>''next_months'', '''')::int end' in src) = 0 then raise exception 'business_add_entry changed'; end if;
  src := replace(src, 'case when v_kind = ''kteo'' then nullif(p->>''next_months'', '''')::int end',
    'case when v_kind = ''kteo'' then nullif(p->>''next_months'', '''')::int when v_kind = ''insurance'' and nullif(p->>''next_months'', '''')::int in (6, 12) then nullif(p->>''next_months'', '''')::int end');
  execute src;
end $$;
