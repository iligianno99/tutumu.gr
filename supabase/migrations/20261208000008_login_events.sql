-- One row per sign-in, for the usage statistics (the auth audit log is not kept).
create table public.login_events (
  user_id uuid not null references auth.users on delete cascade,
  at timestamptz not null default now()
);
create index on public.login_events (at);
alter table public.login_events enable row level security;
create policy "login: admin reads" on public.login_events for select using (public.is_admin());

create function public.log_sign_in() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at and new.last_sign_in_at is not null then
    insert into public.login_events (user_id, at) values (new.id, new.last_sign_in_at);
  end if;
  return new;
end $$;
create trigger log_sign_in after update of last_sign_in_at on auth.users
  for each row execute function public.log_sign_in();
