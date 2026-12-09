-- Bulk messages from the admin, with an unsubscribe link for the emails.
alter table public.profiles
  add column if not exists news_opt_out boolean not null default false,
  add column if not exists unsub_token uuid not null default gen_random_uuid();
create unique index if not exists profiles_unsub_token on public.profiles (unsub_token);

create table public.admin_broadcasts (
  id uuid primary key default gen_random_uuid(),
  by_user uuid references public.profiles on delete set null default auth.uid(),
  subject text not null,
  body text not null,
  link text not null default '',
  inapp boolean not null default false,
  email boolean not null default false,
  audience text not null default '',      -- human description of the filter
  recipients int not null default 0,      -- users reached (any channel)
  emails int not null default 0,          -- emails to send
  sent int not null default 0,
  failed int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.admin_broadcasts enable row level security;
create policy admin_broadcasts_admin on public.admin_broadcasts for all to authenticated using (public.is_admin()) with check (public.is_admin());
alter table public.admin_messages add column if not exists broadcast_id uuid references public.admin_broadcasts on delete set null;
create index if not exists admin_messages_broadcast on public.admin_messages (broadcast_id);

-- Writes notifications and message rows for many users; returns the email recipients (opted-out users and users without email are skipped for email).
create or replace function public.admin_broadcast(p_users uuid[], p_subject text, p_body text, p_inapp boolean, p_email boolean, p_link text, p_audience text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_out jsonb; v_n int; v_e int;
begin
  if not is_admin() then raise exception 'not allowed'; end if;
  if coalesce(trim(p_subject), '') = '' or coalesce(trim(p_body), '') = '' then raise exception 'empty message'; end if;
  if not (p_inapp or p_email) then raise exception 'no channel'; end if;
  if coalesce(array_length(p_users, 1), 0) = 0 then raise exception 'no recipients'; end if;
  if array_length(p_users, 1) > 5000 then raise exception 'too many'; end if;

  insert into admin_broadcasts (subject, body, link, inapp, email, audience)
  values (left(p_subject, 200), left(p_body, 4000), coalesce(p_link, ''), p_inapp, p_email, left(coalesce(p_audience, ''), 300))
  returning id into v_id;

  create temp table _r on commit drop as
    select p.id, p.name, p.unsub_token,
           case when p_email and not p.news_opt_out then nullif(coalesce(nullif(p.email, ''), u.email), '') end as email
    from profiles p join auth.users u on u.id = p.id
    where p.id = any(p_users);

  if p_inapp then
    insert into notifications (user_id, channel, subject, body, link)
    select id, 'inapp', left(p_subject, 200), left(p_body, 4000), coalesce(p_link, '') from _r;
  end if;

  insert into admin_messages (user_id, subject, body, link, inapp, email, email_to, email_status, broadcast_id)
  select id, left(p_subject, 200), left(p_body, 4000), coalesce(p_link, ''), p_inapp, email is not null, email,
         case when email is not null then 'pending' end, v_id
  from _r where p_inapp or email is not null;

  select count(*) filter (where p_inapp or email is not null), count(email) into v_n, v_e from _r;
  update admin_broadcasts set recipients = v_n, emails = v_e where id = v_id;

  select coalesce(jsonb_agg(jsonb_build_object('m', m.id, 'email', r.email, 'name', r.name, 't', r.unsub_token)), '[]')
    into v_out
  from _r r join admin_messages m on m.user_id = r.id and m.broadcast_id = v_id
  where r.email is not null;
  return jsonb_build_object('id', v_id, 'recipients', v_n, 'emails', v_out);
end $$;
revoke execute on function public.admin_broadcast(uuid[], text, text, boolean, boolean, text, text) from public, anon;
grant execute on function public.admin_broadcast(uuid[], text, text, boolean, boolean, text, text) to authenticated;

-- Unsubscribe link (works without signing in). Returns false for an unknown token.
create or replace function public.email_unsubscribe(p_token uuid, p_off boolean default true)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update profiles set news_opt_out = p_off where unsub_token = p_token;
  return found;
end $$;
revoke execute on function public.email_unsubscribe(uuid, boolean) from public;
grant execute on function public.email_unsubscribe(uuid, boolean) to anon, authenticated;

-- admin_users() gains the opt-out flag.
drop function public.admin_users();
create function public.admin_users()
 returns table(id uuid, name text, email text, phone text, role text, created_at timestamptz, last_sign_in_at timestamptz, logins bigint, cars bigint, jobs bigint, bookings bigint, business text, business_status text, business_slug text, test boolean, news_opt_out boolean)
 language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  return query
  select p.id, p.name, u.email::text, p.phone, p.role::text, u.created_at, u.last_sign_in_at,
    (select count(*) from login_events l where l.user_id = p.id),
    (select count(*) from cars c where c.owner_id = p.id),
    (select count(*) from activities a join cars c on c.id = a.car_id where c.owner_id = p.id),
    (select count(*) from bookings b where b.owner_id = p.id or b.business_id in (select bb.id from businesses bb where bb.owner_id = p.id)),
    b.name, b.status::text, b.slug, u.email like 'test-%', p.news_opt_out
  from profiles p join auth.users u on u.id = p.id
  left join lateral (select bz.name, bz.status, bz.slug from businesses bz where bz.owner_id = p.id order by bz.created_at limit 1) b on true
  order by u.created_at desc;
end $function$;
revoke execute on function public.admin_users() from public, anon;
grant execute on function public.admin_users() to authenticated;
