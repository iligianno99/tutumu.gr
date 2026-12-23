-- What each business has set up and uses (admin only): page, bookings (incl. old ones entered after the fact),
-- jobs (incl. back-dated), customers and how complete their data is, last activity.
create or replace function public.admin_business_setup()
returns table (
  business_id uuid, last_seen date, days_30 int,
  services int, photos int, hours_set boolean, booking_mode text, ical_used boolean, promos_live int,
  bk_driver int, bk_biz int, bk_biz_past int, bk_biz_future int, bk_done int, bk_open_late int, bk_last timestamptz,
  jobs int, jobs_backdated int, jobs_cost int, jobs_km int, jobs_photos int, jobs_last timestamptz,
  cust_app int, cust_inv int, inv_phone int, inv_email int, inv_plate int, inv_claimed int, ratings int
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return query
  select b.id,
    (select max(d.day) from user_days d where d.user_id = b.owner_id),
    (select count(*)::int from user_days d where d.user_id = b.owner_id and d.day > current_date - 30),
    (select count(*)::int from services s where s.business_id = b.id),
    (select count(*)::int from photos p where p.business_id = b.id),
    b.hours_set_at is not null, b.booking_mode,
    exists (select 1 from business_ical i where i.business_id = b.id and i.last_fetch_at is not null),
    (select count(*)::int from promotions p where p.business_id = b.id and p.valid_until >= current_date),
    (select count(*)::int from bookings k where k.business_id = b.id and k.booked_by = 'driver'),
    (select count(*)::int from bookings k where k.business_id = b.id and k.booked_by = 'business'),
    (select count(*)::int from bookings k where k.business_id = b.id and k.booked_by = 'business' and k.starts_at < k.created_at),
    (select count(*)::int from bookings k where k.business_id = b.id and k.booked_by = 'business' and k.starts_at >= k.created_at),
    (select count(*)::int from bookings k where k.business_id = b.id and k.status = 'completed'),
    (select count(*)::int from bookings k where k.business_id = b.id and k.status = 'requested' and k.created_at < now() - interval '24 hours'),
    (select max(k.created_at) from bookings k where k.business_id = b.id),
    (select count(*)::int from activities a where a.business_id = b.id),
    (select count(*)::int from activities a where a.business_id = b.id and a.booking_id is null and a.done_on < (a.created_at at time zone 'Europe/Athens')::date - 1),
    (select count(*)::int from activities a where a.business_id = b.id and a.cost > 0),
    (select count(*)::int from activities a where a.business_id = b.id and a.km > 0),
    (select count(distinct p.activity_id)::int from photos p join activities a on a.id = p.activity_id where a.business_id = b.id),
    (select max(a.created_at) from activities a where a.business_id = b.id),
    (select count(distinct o)::int from (
       select k.owner_id o from bookings k where k.business_id = b.id and k.owner_id is not null and k.invite_id is null
       union select c.owner_id from activities a join cars c on c.id = a.car_id where a.business_id = b.id and a.invite_id is null) x),
    (select count(*)::int from invites v where v.business_id = b.id),
    (select count(*)::int from invites v where v.business_id = b.id and coalesce(v.phone, '') <> ''),
    (select count(*)::int from invites v where v.business_id = b.id and coalesce(v.email, '') <> ''),
    (select count(*)::int from invites v where v.business_id = b.id and coalesce(v.plate, '') <> ''),
    (select count(*)::int from invites v where v.business_id = b.id and v.claimed_at is not null),
    (select count(*)::int from customer_ratings r where r.business_id = b.id)
  from businesses b
  where b.status <> 'rejected';
end $$;
revoke execute on function public.admin_business_setup() from public, anon;
grant execute on function public.admin_business_setup() to authenticated;
