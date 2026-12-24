-- admin_jobs v2: an open period (null from/to = «Όλα») counts everything; adds jobs with a review (`reviews.activity_id`).
create or replace function public.admin_jobs(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() and current_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with real as (
    select u.id, p.role from auth.users u join profiles p on p.id = u.id where u.email not like 'test-%' and p.role <> 'admin'),
  j as (
    select a.*, c.owner_id,
      (a.created_by = c.owner_id) by_driver,
      (cp.role = 'business') by_business
    from activities a
    left join cars c on c.id = a.car_id
    left join profiles cp on cp.id = a.created_by
    left join businesses b on b.id = a.business_id
    where a.created_at >= coalesce(p_from, '2000-01-01') and a.created_at < coalesce(p_to, current_date) + 1
      and (c.owner_id in (select id from real where role = 'owner') or a.created_by in (select id from real where role = 'business'))
      and coalesce(b.name, '') !~* '\(test\)')
  select jsonb_build_object(
    'total', count(*),
    'by_driver', count(*) filter (where by_driver),
    'by_business', count(*) filter (where by_business),
    'with_booking', count(*) filter (where booking_id is not null),
    'business_no_booking', count(*) filter (where by_business and booking_id is null),
    'driver_with_business', count(*) filter (where by_driver and business_id is not null),
    'driver_alone', count(*) filter (where by_driver and business_id is null),
    'for_invite', count(*) filter (where invite_id is not null),
    'with_cost', count(*) filter (where cost is not null and cost > 0),
    'with_km', count(*) filter (where km is not null),
    'backdated', count(*) filter (where done_on < created_at::date - 7),
    'with_review', count(*) filter (where exists (select 1 from reviews v where v.activity_id = j.id)),
    'drivers', count(distinct owner_id) filter (where by_driver),
    'businesses', count(distinct business_id) filter (where by_business)
  ) into r from j;
  return r;
end $$;
revoke execute on function public.admin_jobs(date, date) from public, anon;
grant execute on function public.admin_jobs(date, date) to authenticated;
