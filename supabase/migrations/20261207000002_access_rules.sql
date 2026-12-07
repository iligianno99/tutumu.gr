-- Who can see and change what (Row Level Security).
-- Owners: only their own cars, due dates, jobs, bookings.
-- Businesses: their own page; bookings for them; the cars and owners on those bookings;
--   jobs they did plus jobs marked important on cars they serve. Never the owner's due dates.
-- Public: active businesses, their services, promotions, reviews.
-- Admin: reads everything, approves businesses.

alter table public.job_kinds enable row level security;
alter table public.business_type_kinds enable row level security;
alter table public.profiles enable row level security;
alter table public.businesses enable row level security;
alter table public.services enable row level security;
alter table public.promotions enable row level security;
alter table public.cars enable row level security;
alter table public.car_due_dates enable row level security;
alter table public.bookings enable row level security;
alter table public.activities enable row level security;
alter table public.photos enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.reminders_sent enable row level security;

-- reference data
create policy "read job kinds" on public.job_kinds for select using (true);
create policy "read business type kinds" on public.business_type_kinds for select using (true);

-- profiles
create policy "profile: self, admin, or a business serving them" on public.profiles for select
  using (id = auth.uid() or public.is_admin() or public.business_serves_owner(id));
create policy "profile: update self" on public.profiles for update
  using (id = auth.uid() or public.is_admin()) with check (id = auth.uid() or public.is_admin());

-- businesses
create policy "business: public if active, else owner/admin" on public.businesses for select
  using (status = 'active' or owner_id = auth.uid() or public.is_admin());
create policy "business: create own" on public.businesses for insert
  with check (owner_id = auth.uid() and exists (select 1 from public.profiles where id = auth.uid() and role = 'business'));
create policy "business: update own or admin" on public.businesses for update
  using (owner_id = auth.uid() or public.is_admin());

-- services and promotions: public for active businesses, editable by the business
create policy "service: read" on public.services for select
  using (exists (select 1 from public.businesses b where b.id = business_id));
create policy "service: write own" on public.services for all
  using (business_id in (select public.my_business_ids()))
  with check (business_id in (select public.my_business_ids()));
create policy "promotion: read" on public.promotions for select
  using (exists (select 1 from public.businesses b where b.id = business_id));
create policy "promotion: write own" on public.promotions for all
  using (business_id in (select public.my_business_ids()))
  with check (business_id in (select public.my_business_ids()));

-- cars
create policy "car: owner, serving business, admin" on public.cars for select
  using (owner_id = auth.uid() or public.is_admin() or public.business_serves_car(id));
create policy "car: owner writes" on public.cars for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- due dates: owner and admin only
create policy "due: owner or admin reads" on public.car_due_dates for select
  using (public.owns_car(car_id) or public.is_admin());
create policy "due: owner writes" on public.car_due_dates for all
  using (public.owns_car(car_id)) with check (public.owns_car(car_id));

-- bookings
create policy "booking: owner, business, admin" on public.bookings for select
  using (owner_id = auth.uid() or business_id in (select public.my_business_ids()) or public.is_admin());
create policy "booking: owner creates" on public.bookings for insert
  with check (owner_id = auth.uid() and public.owns_car(car_id));
create policy "booking: owner or business updates" on public.bookings for update
  using (owner_id = auth.uid() or business_id in (select public.my_business_ids()));

-- service book
create policy "activity: who may see" on public.activities for select
  using (public.can_see_activity(id));
create policy "activity: owner or serving business adds" on public.activities for insert
  with check (
    (public.owns_car(car_id) and (business_id is null or exists (select 1 from public.businesses b where b.id = business_id and b.status = 'active')))
    or (business_id in (select public.my_business_ids()) and public.business_serves_car(car_id)));
create policy "activity: owner or its business edits" on public.activities for update
  using (public.owns_car(car_id) or business_id in (select public.my_business_ids()));
create policy "activity: owner deletes own entries" on public.activities for delete
  using (public.owns_car(car_id) and booking_id is null);

-- photos follow their parent
create policy "photo: see if parent visible" on public.photos for select using (
  (car_id is not null and exists (select 1 from public.cars c where c.id = car_id))
  or (activity_id is not null and public.can_see_activity(activity_id))
  or (business_id is not null and exists (select 1 from public.businesses b where b.id = business_id)));
create policy "photo: add" on public.photos for insert with check (
  (car_id is not null and public.owns_car(car_id))
  or (activity_id is not null and exists (select 1 from public.activities a where a.id = activity_id
        and (public.owns_car(a.car_id) or a.business_id in (select public.my_business_ids()))))
  or (business_id is not null and business_id in (select public.my_business_ids())));
create policy "photo: remove" on public.photos for delete using (
  (car_id is not null and public.owns_car(car_id))
  or (activity_id is not null and exists (select 1 from public.activities a where a.id = activity_id
        and (public.owns_car(a.car_id) or a.business_id in (select public.my_business_ids()))))
  or (business_id is not null and business_id in (select public.my_business_ids())));
create policy "photo: reorder" on public.photos for update using (
  (car_id is not null and public.owns_car(car_id))
  or (business_id is not null and business_id in (select public.my_business_ids())));

-- reviews: public; written by the owner (checked in guard_review)
create policy "review: read" on public.reviews for select using (true);
create policy "review: owner writes" on public.reviews for insert with check (owner_id = auth.uid());

-- notifications: own only
create policy "notification: own" on public.notifications for select using (user_id = auth.uid() or public.is_admin());
create policy "notification: mark read" on public.notifications for update using (user_id = auth.uid());

-- reminders_sent: no policies = only the database itself

-- ---------- Storage ----------
-- media (private): cars/{car_id}/…, activities/{activity_id}/…
-- business-media (public): businesses/{business_id}/…
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', false, 5242880, array['image/jpeg','image/png','image/webp']),
       ('business-media', 'business-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "media: read" on storage.objects for select to authenticated using (
  bucket_id = 'media' and (
    ((storage.foldername(name))[1] = 'cars' and exists (select 1 from public.cars c where c.id::text = (storage.foldername(name))[2]))
    or ((storage.foldername(name))[1] = 'activities' and public.can_see_activity(((storage.foldername(name))[2])::uuid))));
create policy "media: upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'media' and (
    ((storage.foldername(name))[1] = 'cars' and public.owns_car(((storage.foldername(name))[2])::uuid))
    or ((storage.foldername(name))[1] = 'activities' and exists (select 1 from public.activities a
         where a.id::text = (storage.foldername(name))[2]
           and (public.owns_car(a.car_id) or a.business_id in (select public.my_business_ids()))))));
create policy "media: delete" on storage.objects for delete to authenticated using (
  bucket_id = 'media' and (
    ((storage.foldername(name))[1] = 'cars' and public.owns_car(((storage.foldername(name))[2])::uuid))
    or ((storage.foldername(name))[1] = 'activities' and exists (select 1 from public.activities a
         where a.id::text = (storage.foldername(name))[2]
           and (public.owns_car(a.car_id) or a.business_id in (select public.my_business_ids()))))));

create policy "business-media: upload" on storage.objects for insert to authenticated with check (
  bucket_id = 'business-media' and (storage.foldername(name))[1] = 'businesses'
  and ((storage.foldername(name))[2])::uuid in (select public.my_business_ids()));
create policy "business-media: delete" on storage.objects for delete to authenticated using (
  bucket_id = 'business-media' and (storage.foldername(name))[1] = 'businesses'
  and ((storage.foldername(name))[2])::uuid in (select public.my_business_ids()));
