-- The driver can remove the files of any of his bookings (account deletion clears them; adding stays limited to open bookings).
create or replace function public.owns_booking(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.id = p and b.owner_id = auth.uid());
$$;
revoke execute on function public.owns_booking(uuid) from public, anon;
grant execute on function public.owns_booking(uuid) to authenticated;
drop policy "media: booking delete" on storage.objects;
create policy "media: booking delete" on storage.objects for delete to authenticated using (
  bucket_id = 'media' and (storage.foldername(name))[1] = 'bookings'
  and (storage.foldername(name))[2] ~ '^[0-9a-f-]{36}$' and public.owns_booking(((storage.foldername(name))[2])::uuid));
