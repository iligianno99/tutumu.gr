-- TikTok in Στατιστικά → Social (owner 01/01/2027): the admin connects Tutumu's own TikTok account once through
-- Login Kit; the server keeps the tokens here (one row) and reads follower and video statistics (read only).
-- No policies: the table is reached only through the admin functions below.
create table if not exists public.tiktok_auth (
  id int primary key default 1 check (id = 1),
  open_id text not null,
  access_token text not null,
  refresh_token text not null,
  access_expires timestamptz not null,
  refresh_expires timestamptz not null,
  scope text,
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tiktok_auth enable row level security;
revoke all on public.tiktok_auth from anon, authenticated;

create or replace function public.tiktok_auth_get() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return (select to_jsonb(t) from tiktok_auth t where id = 1);
end $$;

create or replace function public.tiktok_auth_save(p jsonb) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  insert into tiktok_auth (id, open_id, access_token, refresh_token, access_expires, refresh_expires, scope)
  values (1, p ->> 'open_id', p ->> 'access_token', p ->> 'refresh_token',
          now() + make_interval(secs => (p ->> 'expires_in')::int), now() + make_interval(secs => (p ->> 'refresh_expires_in')::int), p ->> 'scope')
  on conflict (id) do update set open_id = excluded.open_id, access_token = excluded.access_token, refresh_token = excluded.refresh_token,
    access_expires = excluded.access_expires, refresh_expires = excluded.refresh_expires, scope = coalesce(excluded.scope, tiktok_auth.scope),
    connected_at = case when tiktok_auth.open_id = excluded.open_id then tiktok_auth.connected_at else now() end, updated_at = now();
end $$;

create or replace function public.tiktok_auth_clear() returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  delete from tiktok_auth where id = 1;
end $$;

revoke all on function public.tiktok_auth_get() from public, anon;
revoke all on function public.tiktok_auth_save(jsonb) from public, anon;
revoke all on function public.tiktok_auth_clear() from public, anon;
grant execute on function public.tiktok_auth_get() to authenticated;
grant execute on function public.tiktok_auth_save(jsonb) to authenticated;
grant execute on function public.tiktok_auth_clear() to authenticated;
