-- After a sign-up from a business's link or QR (channel friend with its owner's ref code, or its invitation), the driver's
-- garage offers «Κλείσε ραντεβού στο …» (owner, 28/12/2026): the business, if active and taking bookings, and whether
-- the driver already booked there. Only for the signed-in driver's own sign-up.
create or replace function public.my_ref_business()
returns table(name text, slug text, booked boolean)
language sql stable security definer set search_path to 'public' as $$
  select b.name, b.slug,
    exists (select 1 from bookings x where x.business_id = b.id and x.owner_id = auth.uid())
  from signup_sources s
  join businesses b on b.status = 'active' and b.booking_mode <> 'none'
    and ((s.channel = 'friend' and b.owner_id = (select p.id from profiles p where p.ref_code = s.source))
      or (s.channel = 'invite' and b.slug = s.source))
  where s.user_id = auth.uid()
  order by b.created_at limit 1
$$;
revoke all on function public.my_ref_business() from public, anon;
grant execute on function public.my_ref_business() to authenticated;
