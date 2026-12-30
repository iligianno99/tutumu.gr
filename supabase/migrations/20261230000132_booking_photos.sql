-- Photos on a booking (owner, 30/12/2026): the driver adds up to 5 photos when booking, or later while the booking
-- is still open (requested or approved), so the business can see the problem and give an estimate.
-- Files live in the private bucket `media` under bookings/<booking>/<file>.jpg; the driver and the booking's business see them.
create table public.booking_photos (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  path text not null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index booking_photos_booking on public.booking_photos(booking_id);
alter table public.booking_photos enable row level security;

create or replace function public.can_see_booking(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.id = p
    and (b.owner_id = auth.uid() or b.business_id in (select my_business_ids()) or is_admin()));
$$;
create or replace function public.owns_open_booking(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.id = p and b.owner_id = auth.uid()
    and b.status in ('requested', 'approved') and b.ends_at > now() - interval '1 day');
$$;
revoke execute on function public.can_see_booking(uuid), public.owns_open_booking(uuid) from public, anon;
grant execute on function public.can_see_booking(uuid), public.owns_open_booking(uuid) to authenticated;

create policy "booking photo: see" on public.booking_photos for select using (public.can_see_booking(booking_id));
create policy "booking photo: add" on public.booking_photos for insert with check (public.owns_open_booking(booking_id));
create policy "booking photo: remove" on public.booking_photos for delete using (public.owns_open_booking(booking_id));

create or replace function public.guard_booking_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.path !~ ('^bookings/' || new.booking_id || '/[A-Za-z0-9_-]+\.jpg$') then raise exception 'Λάθος αρχείο'; end if;
  perform 1 from bookings where id = new.booking_id for update;
  if (select count(*) from booking_photos where booking_id = new.booking_id) >= 5 then
    raise exception 'Έως 5 φωτογραφίες ανά ραντεβού';
  end if;
  new.created_by := auth.uid();
  return new;
end $$;
create trigger guard_booking_photo before insert on public.booking_photos for each row execute function public.guard_booking_photo();

create policy "media: booking upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'media' and (storage.foldername(name))[1] = 'bookings'
  and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$' and public.owns_open_booking(((storage.foldername(name))[2])::uuid));
create policy "media: booking read" on storage.objects for select to authenticated using (
  bucket_id = 'media' and (storage.foldername(name))[1] = 'bookings'
  and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$' and public.can_see_booking(((storage.foldername(name))[2])::uuid));
create policy "media: booking delete" on storage.objects for delete to authenticated using (
  bucket_id = 'media' and (storage.foldername(name))[1] = 'bookings'
  and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$' and public.owns_open_booking(((storage.foldername(name))[2])::uuid));
