-- Driver reliability for businesses: who booked and who cancelled each booking, and a per-driver summary.
alter table public.bookings
  add column booked_by text not null default 'driver' check (booked_by in ('driver','business')),
  add column cancelled_by text check (cancelled_by in ('driver','business','admin','system')),
  add column cancelled_at timestamptz;

-- Runs after guard_booking (triggers fire by name), so it sees the final status.
create or replace function public.booking_meta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.booked_by := case when auth.uid() is not null and auth.uid() = new.owner_id then 'driver' else 'business' end;
    new.cancelled_by := null; new.cancelled_at := null;
  else
    new.booked_by := old.booked_by;
    if new.status = 'cancelled' and old.status <> 'cancelled' then
      new.cancelled_at := now();
      new.cancelled_by := case when auth.uid() is null then 'system' when auth.uid() = old.owner_id then 'driver'
                               when public.is_admin() then 'admin' else 'business' end;
    else
      new.cancelled_by := old.cancelled_by; new.cancelled_at := old.cancelled_at;
    end if;
  end if;
  return new;
end $$;
create trigger zz_booking_meta before insert or update on public.bookings
  for each row execute function public.booking_meta();

-- Summary over all businesses (counts only, no names), for drivers who are customers of the caller's business.
create or replace function public.driver_trust(p_owners uuid[])
returns table(owner_id uuid, booked int, completed int, no_show int, driver_cancel int, late_cancel int, biz_cancel int, upcoming int, since date)
language sql stable security definer set search_path = public as $$
  select o,
    (count(b.id) filter (where b.booked_by = 'driver'))::int,
    (count(b.id) filter (where b.status = 'completed'))::int,
    (count(b.id) filter (where b.status = 'no_show'))::int,
    (count(b.id) filter (where b.cancelled_by = 'driver'))::int,
    (count(b.id) filter (where b.cancelled_by = 'driver' and b.cancelled_at > b.starts_at - interval '24 hours'))::int,
    (count(b.id) filter (where b.status = 'cancelled' and b.cancelled_by is distinct from 'driver'))::int,
    (count(b.id) filter (where b.status in ('requested','approved') and b.ends_at > now()))::int,
    (select p.created_at::date from profiles p where p.id = o)
  from unnest(p_owners) o
  left join bookings b on b.owner_id = o
  where public.is_admin()
     or exists (select 1 from bookings x where x.owner_id = o and x.business_id in (select my_business_ids()))
     or exists (select 1 from activities a join cars c on c.id = a.car_id where c.owner_id = o and a.business_id in (select my_business_ids()))
  group by o
$$;
revoke all on function public.driver_trust(uuid[]) from public, anon;
grant execute on function public.driver_trust(uuid[]) to authenticated;
