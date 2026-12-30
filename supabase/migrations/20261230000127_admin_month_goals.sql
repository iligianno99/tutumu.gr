-- Πίνακας ελέγχου → «Στόχοι μήνα» (owner, 30/12/2026): the live numbers behind the monthly goals in
-- web/lib/goals.ts. Totals are as of now; bookings count those created inside [p_from, p_to].
-- Test accounts (email test-%) and admins are left out, as everywhere in admin stats.
create or replace function public.admin_month_goals(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  with o as (
    select p.id, p.created_at from profiles p
    where p.role = 'owner' and coalesce(p.email, '') not like 'test-%'
  ), b as (
    select bz.id, bz.status from businesses bz join profiles p on p.id = bz.owner_id
    where coalesce(p.email, '') not like 'test-%'
  ), r as (
    select o.id, exists (select 1 from user_days d where d.user_id = o.id and d.day >= o.created_at::date + 7) as back
    from o where o.created_at < now() - interval '7 days'
  ), bk as (
    select status from bookings where created_at::date between p_from and p_to
  )
  select jsonb_build_object(
    'drivers', (select count(*) from o),
    'drivers_car', (select count(*) from o where exists (select 1 from cars c where c.owner_id = o.id)),
    'biz_active', (select count(*) from b where status = 'active'),
    'biz_invite5', (select count(*) from b where (select count(*) from invites i where i.business_id = b.id) >= 5),
    'leads_contacted', (select count(*) from leads where stage <> 'new' or contacted_at is not null),
    'ret_base', (select count(*) from r),
    'ret_back', (select count(*) from r where back),
    'bookings', (select count(*) from bk),
    'bookings_cancelled', (select count(*) from bk where status = 'cancelled'),
    'paying', (select count(*) from leads where stage = 'paying')
  ) into res;
  return res;
end $$;

revoke all on function public.admin_month_goals(date, date) from public, anon;
grant execute on function public.admin_month_goals(date, date) to authenticated;
