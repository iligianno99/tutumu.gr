-- «Πότε ξεκινούν τα έσοδα» on /diaxeirisi/statistika: live numbers behind the revenue thresholds
-- (targets live in web/lib/revenue.ts and in Project management). Real users only (no test-%, no admins),
-- visits without staff sessions, like every admin report.
create or replace function public.admin_revenue_readiness()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  with real_users as (
    select p.id, p.role from profiles p join auth.users u on u.id = p.id
    where u.email not like 'test-%' and p.role <> 'admin'
  ), drivers as (select id from real_users where role = 'owner'),
  rcars as (select c.* from cars c join drivers d on d.id = c.owner_id),
  rbiz as (select b.* from businesses b join real_users u on u.id = b.owner_id where b.status = 'active'),
  top_area as (select area, count(*) n from rbiz where coalesce(area, '') <> '' group by area order by n desc limit 1),
  top_brand as (select brand, count(distinct owner_id) n from rcars where coalesce(brand, '') <> '' group by brand order by n desc limit 1),
  served as (select a.business_id, count(distinct a.car_id) n from activities a join rcars c on c.id = a.car_id join rbiz b on b.id = a.business_id group by a.business_id)
  select jsonb_build_object(
    'biz_active', (select count(*) from rbiz),
    'area', (select area from top_area), 'area_biz', coalesce((select n from top_area), 0),
    'drivers', (select count(*) from drivers),
    'drivers_invite', (select count(*) from signup_sources s join drivers d on d.id = s.user_id where s.channel = 'invite'),
    'ins_dates', (select count(*) from car_due_dates dd join rcars c on c.id = dd.car_id where dd.kind = 'insurance'),
    'brand', (select brand from top_brand), 'brand_drivers', coalesce((select n from top_brand), 0),
    'biz_20', (select count(*) from served where n >= 20),
    'cars', (select count(*) from rcars),
    'cars_biz_job', (select count(distinct a.car_id) from activities a join rcars c on c.id = a.car_id where a.business_id is not null),
    'dir_visits30', (select count(*) from site_visits v join site_sessions s on s.day = v.day and s.sess = v.sess and not s.staff
                     where v.day > current_date - 30 and v.path like '/epixeiriseis%'),
    'views30', (select count(*) from site_visits v join site_sessions s on s.day = v.day and s.sess = v.sess and not s.staff
                where v.day > current_date - 30)
  ) into r;
  return r;
end $$;
revoke execute on function public.admin_revenue_readiness() from public, anon;
grant execute on function public.admin_revenue_readiness() to authenticated;
