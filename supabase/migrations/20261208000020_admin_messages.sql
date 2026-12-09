-- Admin messages to users: an in-app notification and/or an email (sent by the app through Brevo).
create table public.admin_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  by_user uuid references public.profiles on delete set null default auth.uid(),
  subject text not null,
  body text not null,
  link text not null default '',
  inapp boolean not null default false,
  email boolean not null default false,
  email_to text,
  email_status text check (email_status in ('pending','sent','failed')),
  email_error text,
  provider_id text,
  created_at timestamptz not null default now()
);
create index on public.admin_messages (user_id, created_at desc);
alter table public.admin_messages enable row level security;
create policy admin_messages_admin on public.admin_messages for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Records the message, writes the notification when asked, and returns where the email should go.
create or replace function public.admin_send_message(p_user uuid, p_subject text, p_body text, p_inapp boolean, p_email boolean, p_link text default '')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_email text; v_name text; v_id uuid;
begin
  if not is_admin() then raise exception 'not allowed'; end if;
  if coalesce(trim(p_subject), '') = '' or coalesce(trim(p_body), '') = '' then raise exception 'empty message'; end if;
  if not (p_inapp or p_email) then raise exception 'no channel'; end if;
  select coalesce(nullif(p.email, ''), u.email), p.name into v_email, v_name from profiles p join auth.users u on u.id = p.id where p.id = p_user;
  if not found then raise exception 'no such user'; end if;
  if p_email and coalesce(v_email, '') = '' then raise exception 'user has no email'; end if;
  if p_inapp then
    perform notify(p_user, left(p_subject, 200), left(p_body, 4000), 'inapp', coalesce(p_link, ''));
  end if;
  insert into admin_messages (user_id, subject, body, link, inapp, email, email_to, email_status)
  values (p_user, left(p_subject, 200), left(p_body, 4000), coalesce(p_link, ''), p_inapp, p_email,
          case when p_email then v_email end, case when p_email then 'pending' end)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'email', case when p_email then v_email end, 'name', v_name);
end $$;
revoke execute on function public.admin_send_message(uuid, text, text, boolean, boolean, text) from public, anon;
grant execute on function public.admin_send_message(uuid, text, text, boolean, boolean, text) to authenticated;
