-- Need tags for targeting (owner, 27/12/2026): which cars need a service, KTEO or tyre check within a month
-- (or are up to 3 months late), and which get detailing/washes regularly (2+ in 6 months).
-- Businesses see them only for their own customers (detailing only from their own jobs); the admin sees counts.
create or replace function public.need_rows(p_biz uuid default null)
returns table(car_id uuid, owner_id uuid, tag text, due_on date)
language sql stable security definer set search_path to 'public' as $$
  with t as (select (now() at time zone 'Europe/Athens')::date d)
  select c.id, c.owner_id, case d.kind when 'service' then 'service' when 'kteo' then 'kteo' else 'tyres' end, d.due_on
  from car_due_dates d join cars c on c.id = d.car_id, t
  where d.kind in ('service', 'kteo', 'tyres') and d.due_on between t.d - 90 and t.d + 30
  union all
  select c.id, c.owner_id, 'service', null
  from cars c, t
  where c.service_every_km > 0 and c.km > 0
    and not exists (select 1 from car_due_dates d where d.car_id = c.id and d.kind = 'service' and d.due_on between t.d - 90 and t.d + 30)
    and (select a.km + c.service_every_km from activities a where a.car_id = c.id and a.kind = 'service' and a.km > 0
         order by a.done_on desc, a.km desc limit 1) - c.km <= 1000
  union all
  select a.car_id, c.owner_id, 'detailing', null
  from activities a join cars c on c.id = a.car_id, t
  where a.kind in ('detailing', 'wash') and a.done_on >= t.d - 182 and (p_biz is null or a.business_id = p_biz)
  group by a.car_id, c.owner_id having count(*) >= 2
$$;
revoke all on function public.need_rows(uuid) from public, anon, authenticated;

-- Admin: how many real drivers (and how many accept offers) per need.
create or replace function public.admin_need_tags()
returns table(tag text, cars int, drivers int, opt_in int)
language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return query
  select n.tag, count(distinct n.car_id)::int, count(distinct n.owner_id)::int,
    count(distinct n.owner_id) filter (where p.marketing_opt_in)::int
  from need_rows() n join profiles p on p.id = n.owner_id
  where p.role = 'owner' and coalesce(p.email, '') not ilike 'test-%'
  group by n.tag;
end $$;
revoke all on function public.admin_need_tags() from public, anon;
grant execute on function public.admin_need_tags() to authenticated;

-- A business: needs of the cars it has served (bookings or jobs); detailing counts only its own jobs.
create or replace function public.business_customer_needs()
returns table(car_id uuid, owner_id uuid, tag text, due_on date)
language sql stable security definer set search_path to 'public' as $$
  select n.car_id, n.owner_id, n.tag, n.due_on
  from businesses b, lateral need_rows(b.id) n
  where b.owner_id = auth.uid()
    and (exists (select 1 from bookings x where x.car_id = n.car_id and x.business_id = b.id)
      or exists (select 1 from activities x where x.car_id = n.car_id and x.business_id = b.id))
$$;
revoke all on function public.business_customer_needs() from public, anon;
grant execute on function public.business_customer_needs() to authenticated;
