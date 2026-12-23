-- iCal: a secret feed per business (Google/Apple/Outlook subscribe to it) and nothing else.
create table public.business_ical (
  business_id uuid primary key references public.businesses on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now(),
  last_fetch_at timestamptz
);
alter table public.business_ical enable row level security; -- no policies: only the functions below

-- The caller's business token (created on first call; p_reset makes a new one, the old link stops working).
create or replace function public.my_ical_token(p_reset boolean default false)
returns uuid language plpgsql security definer set search_path = public as $$
declare b uuid; t uuid;
begin
  select id into b from businesses where owner_id = auth.uid() limit 1;
  if b is null then raise exception 'Δεν βρέθηκε επιχείρηση'; end if;
  if p_reset then delete from business_ical where business_id = b; end if;
  insert into business_ical (business_id) values (b) on conflict (business_id) do nothing;
  select token into t from business_ical where business_id = b;
  return t;
end $$;
revoke all on function public.my_ical_token(boolean) from public, anon;
grant execute on function public.my_ical_token(boolean) to authenticated;

-- Feed rows for a token: bookings from 60 days back to a year ahead, cancelled ones left out.
create or replace function public.ical_feed(p_token uuid)
returns table (id uuid, business text, starts_at timestamptz, ends_at timestamptz, status text, slot_label text,
  service text, customer text, phone text, car text, address text, note text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare b uuid;
begin
  update business_ical set last_fetch_at = now() where token = p_token returning business_id into b;
  if b is null then return; end if;
  return query
  select k.id, z.name, k.starts_at, k.ends_at, k.status::text, k.slot_label, s.name,
    coalesce(nullif(i.name, ''), nullif(p.name, ''), 'Πελάτης'), coalesce(nullif(p.phone, ''), i.phone, ''),
    coalesce(case when c.id is not null then trim(c.brand || ' ' || c.model) || ' · ' || c.plate end,
             case when i.id is not null then trim(i.brand || ' ' || i.model) || ' · ' || i.plate end, ''),
    k.address, k.note, k.created_at
  from bookings k join businesses z on z.id = k.business_id
  left join services s on s.id = k.service_id
  left join profiles p on p.id = k.owner_id
  left join cars c on c.id = k.car_id
  left join invites i on i.id = k.invite_id
  where k.business_id = b and k.status <> 'cancelled'
    and k.starts_at > now() - interval '60 days' and k.starts_at < now() + interval '365 days'
  order by k.starts_at limit 2000;
end $$;
revoke all on function public.ical_feed(uuid) from public;
grant execute on function public.ical_feed(uuid) to anon, authenticated;

-- Whether the business has a calendar link and when a calendar app last read it.
create or replace function public.my_ical_status()
returns table (has_link boolean, last_fetch_at timestamptz)
language sql security definer set search_path = public stable as $$
  select true, i.last_fetch_at from business_ical i join businesses z on z.id = i.business_id where z.owner_id = auth.uid() limit 1
$$;
revoke all on function public.my_ical_status() from public, anon;
grant execute on function public.my_ical_status() to authenticated;
revoke all on table public.business_ical from anon, authenticated;
