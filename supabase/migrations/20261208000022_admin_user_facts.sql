-- Facts per user for the admin filters: driver onboarding and business page completeness.

-- When a business saved its hours/booking settings (the defaults alone don't count).
alter table public.businesses add column if not exists hours_set_at timestamptz;
create or replace function public.mark_hours_set() returns trigger language plpgsql as $$
begin
  new.hours_set_at := coalesce(old.hours_set_at, now());
  return new;
end $$;
drop trigger if exists mark_hours_set on public.businesses;
create trigger mark_hours_set before update of open_days, open_time, close_time, closed_dates, booking_mode on public.businesses
  for each row execute function public.mark_hours_set();
update public.businesses set hours_set_at = now()
where hours_set_at is null and (open_days <> '{1,2,3,4,5}' or open_time <> '08:00' or close_time <> '17:00' or closed_dates <> '{}' or booking_mode <> 'slots' or capacity <> 1);

drop function public.admin_users();
create function public.admin_users()
 returns table(id uuid, name text, email text, phone text, role text, created_at timestamptz, last_sign_in_at timestamptz,
   logins bigint, cars bigint, jobs bigint, bookings bigint, business text, business_status text, business_slug text, test boolean, news_opt_out boolean,
   has_kteo boolean, has_insurance boolean, dues bigint, onboarding int,
   biz_hours boolean, biz_online boolean, biz_photos bigint, biz_services bigint, biz_complete int)
 language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  return query
  with car_score as (
    select c.owner_id,
      10 + case when c.year is not null then 5 else 0 end + case when c.km > 0 then 5 else 0 end
      + coalesce((select sum(case d.kind when 'kteo' then 15 when 'insurance' then 15 when 'road_tax' then 10 when 'service' then 10 when 'oil' then 5 when 'tyres' then 5 else 0 end)
                  from car_due_dates d where d.car_id = c.id), 0)
      + case when exists (select 1 from photos ph where ph.car_id = c.id and ph.activity_id is null) then 10 else 0 end
      + case when exists (select 1 from activities a where a.car_id = c.id) then 10 else 0 end as score
    from cars c)
  select p.id, p.name, u.email::text, p.phone, p.role::text, u.created_at, u.last_sign_in_at,
    (select count(*) from login_events l where l.user_id = p.id),
    (select count(*) from cars c where c.owner_id = p.id),
    (select count(*) from activities a join cars c on c.id = a.car_id where c.owner_id = p.id),
    (select count(*) from bookings bk where bk.owner_id = p.id or bk.business_id = b.id),
    b.name, b.status::text, b.slug, u.email like 'test-%', p.news_opt_out,
    exists (select 1 from car_due_dates d join cars c on c.id = d.car_id where c.owner_id = p.id and d.kind = 'kteo'),
    exists (select 1 from car_due_dates d join cars c on c.id = d.car_id where c.owner_id = p.id and d.kind = 'insurance'),
    (select count(distinct d.kind) from car_due_dates d join cars c on c.id = d.car_id where c.owner_id = p.id),
    coalesce((select max(s.score) from car_score s where s.owner_id = p.id), 0)::int,
    b.hours_set_at is not null, coalesce(b.booking_mode <> 'none', false),
    (select count(*) from photos ph where ph.business_id = b.id),
    (select count(*) from services sv where sv.business_id = b.id),
    case when b.id is null then 0 else round(100.0 * (
        (length(trim(b.description)) >= 40)::int + ((b.mobile <> '' or b.phone <> '') and b.address <> '')::int
      + (b.logo_path is not null)::int + (b.cover_path is not null)::int
      + ((select count(*) from photos ph where ph.business_id = b.id) >= 3)::int
      + (exists (select 1 from services sv where sv.business_id = b.id))::int
      + (b.hours_set_at is not null)::int) / 7)::int end
  from profiles p join auth.users u on u.id = p.id
  left join lateral (select bz.* from businesses bz where bz.owner_id = p.id order by bz.created_at limit 1) b on true
  order by u.created_at desc;
end $function$;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
