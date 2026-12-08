-- Our own anonymous visit counting, for the project page: page views, sessions per day, and which sessions ended in a sign-up.
-- No cookies and no stored IP: a session is a hash of IP + browser with a salt that changes every day (as Plausible does),
-- so the same visitor cannot be followed from one day to the next. Only the database owner can read these tables.
create table public.site_salts (day date primary key, salt bytea not null);
create table public.site_sessions (day date not null, sess text not null, converted boolean not null default false, primary key (day, sess));
create table public.site_visits (id bigint generated always as identity primary key, day date not null, sess text not null, path text not null, at timestamptz not null default now());
create index on public.site_visits (day);
alter table public.site_salts enable row level security;
alter table public.site_sessions enable row level security;
alter table public.site_visits enable row level security; -- no policies: only the functions below

create function public.visit_session(p_fp text) returns table (d date, s text)
language plpgsql security definer set search_path = public, extensions as $$
declare today date := (now() at time zone 'Europe/Athens')::date; k bytea;
begin
  insert into site_salts values (today, gen_random_bytes(32)) on conflict do nothing;
  delete from site_salts where day < today - 1;
  select salt into k from site_salts where day = today;
  return query select today, encode(digest(k || convert_to(coalesce(p_fp, ''), 'UTF8'), 'sha256'), 'hex');
end $$;
revoke execute on function public.visit_session(text) from public, anon, authenticated;

-- Called by the site's /api/v route for each page view.
create function public.track_visit(p_fp text, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if coalesce(p_fp, '') = '' or coalesce(p_path, '') !~ '^/' then return; end if;
  select * into v from public.visit_session(left(p_fp, 600));
  insert into site_sessions (day, sess) values (v.d, v.s) on conflict do nothing;
  insert into site_visits (day, sess, path) values (v.d, v.s, left(split_part(p_path, '?', 1), 200));
end $$;
revoke execute on function public.track_visit(text, text) from public;
grant execute on function public.track_visit(text, text) to anon, authenticated;

-- Called after a sign-up: today's session from the same IP + browser counts as converted.
create function public.visit_converted(p_fp text) returns void
language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if coalesce(p_fp, '') = '' then return; end if;
  select * into v from public.visit_session(left(p_fp, 600));
  insert into site_sessions (day, sess, converted) values (v.d, v.s, true) on conflict (day, sess) do update set converted = true;
end $$;
revoke execute on function public.visit_converted(text) from public;
grant execute on function public.visit_converted(text) to anon, authenticated;

create or replace function public.tutumu_stats() returns jsonb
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
  'visits_daily', (select jsonb_agg(jsonb_build_array(to_char(d, 'YYYY-MM-DD'),
      (select count(*) from site_visits v where v.day = d),
      (select count(distinct v.sess) from site_visits v where v.day = d),
      (select count(*) from site_sessions s where s.day = d and s.converted)) order by d) from days),
  'visits_since', (select to_char(min(day), 'YYYY-MM-DD') from site_visits),
  'top_pages', coalesce((select jsonb_agg(jsonb_build_array(path, n) order by n desc) from
      (select path, count(*) n from site_visits where day > current_date - 30 group by path order by n desc limit 15) x), '[]'),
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
