-- Statistics of the signed-in business for a date range (Athens dates, both ends included),
-- for the dashboard: page views and contacts (business_events), bookings, jobs and reviews.
create or replace function public.business_stats(p_from date, p_to date)
 returns jsonb language plpgsql stable security definer set search_path to 'public'
as $$
declare bid uuid; r jsonb;
begin
  select id into bid from businesses where id in (select my_business_ids()) order by created_at limit 1;
  if bid is null then raise exception 'Δεν βρέθηκε επιχείρηση'; end if;
  select jsonb_build_object(
    'events', coalesce((select jsonb_object_agg(what, n) from (select what, count(*) n from business_events
       where business_id = bid and day between p_from and p_to group by what) e), '{}'::jsonb),
    'since', (select min(day) from business_events),
    'requests', (select count(*) from bookings where business_id = bid and created_by = owner_id
       and (created_at at time zone 'Europe/Athens')::date between p_from and p_to),
    'bookings', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from bookings
       where business_id = bid and (starts_at at time zone 'Europe/Athens')::date between p_from and p_to group by status) b), '{}'::jsonb),
    'jobs', (select count(*) from activities where business_id = bid and done_on between p_from and p_to),
    'revenue', (select coalesce(sum(cost), 0) from activities where business_id = bid and done_on between p_from and p_to),
    'customers', (select count(distinct coalesce(c.owner_id::text, a.invite_id::text)) from activities a left join cars c on c.id = a.car_id
       where a.business_id = bid and a.done_on between p_from and p_to),
    'reviews', (select count(*) from reviews where business_id = bid and (created_at at time zone 'Europe/Athens')::date between p_from and p_to),
    'rating', (select round(avg((quality + service + value) / 3.0), 1) from reviews where business_id = bid
       and (created_at at time zone 'Europe/Athens')::date between p_from and p_to)
  ) into r;
  return r;
end
$$;
revoke execute on function public.business_stats(date, date) from public, anon;
grant execute on function public.business_stats(date, date) to authenticated;
notify pgrst, 'reload schema';
