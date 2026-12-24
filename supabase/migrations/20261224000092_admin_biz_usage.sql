-- Business usage for the admin stats (real businesses: not «(Test)», not rejected, owner not test-%/admin):
-- time from sign-up to first use (first job the business entered, or a booking it made or accepted — same idea as
-- lead_business_used), businesses active in the last 7 and 30 days, and their customers with an account vs invitations.
create or replace function public.admin_biz_usage()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if not public.is_admin() and current_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with b as (
    select b.id, b.created_at from businesses b join auth.users u on u.id = b.owner_id join profiles p on p.id = b.owner_id
    where b.name !~* '\(test\)' and b.status::text <> 'rejected' and u.email not like 'test-%' and p.role <> 'admin'),
  w as (
    select a.business_id id, a.created_at at from activities a join profiles p on p.id = a.created_by and p.role = 'business'
    where a.business_id in (select id from b)
    union all
    select k.business_id, k.created_at from bookings k
    where k.business_id in (select id from b) and k.status::text <> 'cancelled'
      and (k.booked_by = 'business' or k.status::text in ('approved', 'completed'))),
  f as (select b.id, b.created_at, min(w.at) first_at from b left join w on w.id = b.id group by b.id, b.created_at),
  s as (select * from admin_business_setup() where business_id in (select id from b))
  select jsonb_build_object(
    'n', (select count(*) from f),
    'used', (select count(*) from f where first_at is not null),
    'days_median', (select percentile_cont(0.5) within group (order by extract(epoch from first_at - created_at) / 86400) from f where first_at is not null),
    'days_avg', (select avg(extract(epoch from first_at - created_at) / 86400) from f where first_at is not null),
    'used_7d', (select count(*) from f where first_at is not null and first_at <= created_at + interval '7 days'),
    'waiting_7d', (select count(*) from f where first_at is null and created_at < now() - interval '7 days'),
    'active_7', (select count(distinct id) from w where at > now() - interval '7 days'),
    'active_30', (select count(distinct id) from w where at > now() - interval '30 days'),
    'cust_app', (select coalesce(sum(cust_app), 0) from s),
    'cust_inv', (select coalesce(sum(cust_inv), 0) from s),
    'inv_claimed', (select coalesce(sum(inv_claimed), 0) from s),
    'with_customers', (select count(*) from s where cust_app + cust_inv > 0)
  ) into r;
  return r;
end $$;
revoke execute on function public.admin_biz_usage() from public, anon;
grant execute on function public.admin_biz_usage() to authenticated;
