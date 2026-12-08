-- Usage statistics for the project page, in one call. Test accounts (test-%) are left out.
-- Only first names, no emails or phones. Not callable from the app (only the database owner runs it).
create function public.tutumu_stats() returns jsonb
language sql stable security definer set search_path = public as $$
with real as (select u.id, u.created_at, u.last_sign_in_at from auth.users u where u.email not like 'test-%'),
days as (select (current_date - g)::date d from generate_series(0, 29) g)
select jsonb_build_object(
  'at', to_char(now() at time zone 'Europe/Athens', 'DD/MM/YYYY HH24:MI'),
  'users', (select count(*) from real),
  'users7', (select count(*) from real where created_at > now() - interval '7 days'),
  'roles', coalesce((select jsonb_object_agg(role, n) from (select p.role, count(*) n from profiles p join real r on r.id = p.id group by p.role) x), '{}'),
  'biz', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) n from businesses group by status) x), '{}'),
  'cars', (select count(*) from cars c join real r on r.id = c.owner_id),
  'jobs', (select count(*) from activities a join cars c on c.id = a.car_id join real r on r.id = c.owner_id),
  'jobs_biz', (select count(*) from activities a join cars c on c.id = a.car_id join real r on r.id = c.owner_id where a.business_id is not null),
  'reviews', (select count(*) from reviews),
  'active7', (select count(*) from real where last_sign_in_at > now() - interval '7 days'),
  'logins7', (select count(*) from login_events l join real r on r.id = l.user_id where l.at > now() - interval '7 days'),
  'last_login', (select to_char(max(last_sign_in_at) at time zone 'Europe/Athens', 'DD/MM/YYYY HH24:MI') from real),
  'signups_daily', (select jsonb_agg(jsonb_build_array(to_char(d, 'YYYY-MM-DD'),
      (select count(*) from real r where (r.created_at at time zone 'Europe/Athens')::date = d)) order by d) from days),
  'logins_daily', (select jsonb_agg(jsonb_build_array(to_char(d, 'YYYY-MM-DD'),
      (select count(*) from login_events l join real r on r.id = l.user_id where (l.at at time zone 'Europe/Athens')::date = d)) order by d) from days),
  'user_list', coalesce((select jsonb_agg(jsonb_build_object('name', split_part(p.name, ' ', 1), 'role', p.role,
      'signed', to_char(r.created_at at time zone 'Europe/Athens', 'YYYY-MM-DD'),
      'last', to_char(r.last_sign_in_at at time zone 'Europe/Athens', 'YYYY-MM-DD HH24:MI'),
      'cars', (select count(*) from cars where owner_id = p.id),
      'jobs', (select count(*) from activities a join cars c on c.id = a.car_id where c.owner_id = p.id)) order by r.created_at)
    from profiles p join real r on r.id = p.id), '[]'),
  'logins_list', coalesce((select jsonb_agg(jsonb_build_object('at', to_char(l.at at time zone 'Europe/Athens', 'YYYY-MM-DD HH24:MI'), 'name', split_part(p.name, ' ', 1), 'role', p.role) order by l.at desc)
    from (select * from login_events where at > now() - interval '30 days' order by at desc limit 500) l join real r on r.id = l.user_id join profiles p on p.id = l.user_id), '[]'),
  'car_list', coalesce((select jsonb_agg(jsonb_build_object('brand', c.brand, 'model', c.model, 'year', c.year, 'fuel', c.fuel) order by c.brand, c.model)
    from cars c join real r on r.id = c.owner_id), '[]'),
  'biz_list', coalesce((select jsonb_agg(jsonb_build_object('name', b.name, 'status', b.status, 'types', b.types, 'area', b.area, 'rating', b.rating, 'reviews', b.review_count) order by b.created_at)
    from businesses b), '[]'),
  'booking_list', coalesce((select jsonb_agg(jsonb_build_object('d', to_char(bk.starts_at at time zone 'Europe/Athens', 'YYYY-MM-DD HH24:MI'), 'status', bk.status, 'business', b.name, 'service', s.name,
      'by', case when bk.created_by = b.owner_id then 'biz' else 'driver' end) order by bk.starts_at desc)
    from (select * from bookings order by starts_at desc limit 500) bk join businesses b on b.id = bk.business_id left join services s on s.id = bk.service_id), '[]'),
  'job_list', coalesce((select jsonb_agg(jsonb_build_object('d', to_char(a.done_on, 'YYYY-MM-DD'), 'kind', a.kind, 'by', case when a.business_id is null then 'driver' else 'biz' end, 'important', a.important) order by a.done_on desc)
    from (select a.* from activities a join cars c on c.id = a.car_id join real r on r.id = c.owner_id order by done_on desc limit 1000) a), '[]')
)
$$;
revoke execute on function public.tutumu_stats() from public, anon, authenticated;
