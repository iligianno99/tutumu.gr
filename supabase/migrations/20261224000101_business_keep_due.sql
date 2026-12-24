-- Businesses choose too whether a job moves the customer's due dates (owner, 25/12): they see the car's current
-- dates for the kinds a job can move, and send the unticked kinds as keep_due.

-- Current due dates of a registered driver's car, only the kinds a job can move (job_kinds with months, plus oil).
-- Same access as business_add_entry: an active business that names the driver and one of their cars.
create or replace function public.business_car_dues(p_owner uuid, p_car uuid)
returns table (kind text, due_on date) language sql stable security definer set search_path = public as $$
  select d.kind, d.due_on from car_due_dates d
  join cars c on c.id = d.car_id and c.owner_id = p_owner
  where d.car_id = p_car and public.my_active_business() is not null
    and (d.kind = 'oil' or d.kind in (select k.kind from job_kinds k where k.months > 0));
$$;
revoke all on function public.business_car_dues(uuid, uuid) from public, anon;
grant execute on function public.business_car_dues(uuid, uuid) to authenticated;

-- complete_booking takes the kinds to keep.
do $$ declare d text; begin
  d := pg_get_functiondef('public.complete_booking(uuid,text,text,date,integer,numeric,text,boolean,integer)'::regprocedure);
  d := replace(d, 'p_next_months integer DEFAULT NULL::integer)', 'p_next_months integer DEFAULT NULL::integer, p_keep_due text[] DEFAULT ''{}''::text[])');
  d := replace(d, 'reviewed, created_by, next_months)', 'reviewed, created_by, next_months, keep_due)');
  d := replace(d, 'case when k = ''kteo'' then p_next_months end)', 'case when k = ''kteo'' then p_next_months end, coalesce(p_keep_due, ''{}''))');
  if d not like '%keep_due)%' or d not like '%p_keep_due text[]%' then raise exception 'complete_booking patch failed'; end if;
  drop function public.complete_booking(uuid,text,text,date,integer,numeric,text,boolean,integer);
  execute d;
end $$;
revoke all on function public.complete_booking(uuid,text,text,date,integer,numeric,text,boolean,integer,text[]) from public, anon;
grant execute on function public.complete_booking(uuid,text,text,date,integer,numeric,text,boolean,integer,text[]) to authenticated;

-- business_add_entry reads p->'keep_due' (a JSON array of kinds).
do $$ declare d text; begin
  d := pg_get_functiondef('public.business_add_entry(jsonb)'::regprocedure);
  d := replace(d, 'reviewed, created_by, next_months)', 'reviewed, created_by, next_months, keep_due)');
  d := replace(d, 'case when v_kind = ''kteo'' then nullif(p->>''next_months'', '''')::int end)',
    'case when v_kind = ''kteo'' then nullif(p->>''next_months'', '''')::int end,
            coalesce(array(select jsonb_array_elements_text(case when jsonb_typeof(p->''keep_due'') = ''array'' then p->''keep_due'' else ''[]''::jsonb end)), ''{}''))');
  if d not like '%keep_due)%' or d not like '%jsonb_array_elements_text%' then raise exception 'business_add_entry patch failed'; end if;
  execute d;
end $$;
