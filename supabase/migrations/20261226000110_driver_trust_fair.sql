-- Fairer driver reliability: bookings at «(Test)» businesses don't count (unless the caller's own),
-- a late cancel counts only for bookings the driver made himself, and the driver can read his own counts.
create or replace function public.trust_counts(p_owner uuid)
returns table(booked int, completed int, no_show int, driver_cancel int, late_cancel int, biz_cancel int, upcoming int, since date)
language sql stable security definer set search_path = public as $$
  select
    (count(b.id) filter (where b.booked_by = 'driver'))::int,
    (count(b.id) filter (where b.status = 'completed'))::int,
    (count(b.id) filter (where b.status = 'no_show'))::int,
    (count(b.id) filter (where b.cancelled_by = 'driver'))::int,
    (count(b.id) filter (where b.cancelled_by = 'driver' and b.booked_by = 'driver' and b.cancelled_at > b.starts_at - interval '24 hours'))::int,
    (count(b.id) filter (where b.status = 'cancelled' and b.cancelled_by is distinct from 'driver'))::int,
    (count(b.id) filter (where b.status in ('requested','approved') and b.ends_at > now()))::int,
    (select p.created_at::date from profiles p where p.id = p_owner)
  from bookings b join businesses z on z.id = b.business_id
  where b.owner_id = p_owner
    and (z.name !~* '\(test\)' or z.id in (select my_business_ids()))
$$;
revoke all on function public.trust_counts(uuid) from public, anon, authenticated;

create or replace function public.driver_trust(p_owners uuid[])
returns table(owner_id uuid, booked int, completed int, no_show int, driver_cancel int, late_cancel int, biz_cancel int, upcoming int, since date)
language sql stable security definer set search_path = public as $$
  select o, t.*
  from unnest(p_owners) o, lateral public.trust_counts(o) t
  where public.is_admin()
     or exists (select 1 from bookings x where x.owner_id = o and x.business_id in (select my_business_ids()))
     or exists (select 1 from activities a join cars c on c.id = a.car_id where c.owner_id = o and a.business_id in (select my_business_ids()))
$$;
revoke all on function public.driver_trust(uuid[]) from public, anon;
grant execute on function public.driver_trust(uuid[]) to authenticated;

-- The driver's own counts, the same the businesses see.
create or replace function public.my_trust()
returns table(owner_id uuid, booked int, completed int, no_show int, driver_cancel int, late_cancel int, biz_cancel int, upcoming int, since date)
language sql stable security definer set search_path = public as $$
  select auth.uid(), t.* from public.trust_counts(auth.uid()) t where auth.uid() is not null
$$;
revoke all on function public.my_trust() from public, anon;
grant execute on function public.my_trust() to authenticated;
