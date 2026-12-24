-- Validation goal «Έβαλαν τουλάχιστον 1 ημερομηνία» (owner, 24/12): real drivers who signed up in the range
-- (null = all) and have a car with at least one due date (car_due_dates), out of those with a car.
create or replace function public.admin_drivers_dated(p_from date, p_to date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() and current_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with dr as (
    select u.id from auth.users u join profiles p on p.id = u.id
    where u.email not like 'test-%' and p.role = 'owner'
      and u.created_at >= coalesce(p_from, '2000-01-01') and u.created_at < coalesce(p_to, current_date) + 1)
  select jsonb_build_object(
    'with_car', count(*) filter (where exists (select 1 from cars c where c.owner_id = dr.id)),
    'dated', count(*) filter (where exists (select 1 from cars c join car_due_dates d on d.car_id = c.id where c.owner_id = dr.id))
  ) into r from dr;
  return r;
end $$;
revoke execute on function public.admin_drivers_dated(date, date) from public, anon;
grant execute on function public.admin_drivers_dated(date, date) to authenticated;
