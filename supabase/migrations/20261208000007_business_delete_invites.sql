-- Deleting a business: remove its open invitations first (with their bookings and jobs).
-- Otherwise the cascade sets activities.business_id to null on rows whose invitation is being deleted, and the foreign key check fails.
create function public.business_drop_invites() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from invites where business_id = old.id;
  return old;
end $$;
create trigger business_drop_invites before delete on public.businesses
  for each row execute function public.business_drop_invites();
