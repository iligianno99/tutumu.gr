-- Services at the customer's place (services.at_customer): a driver's booking for one must say where (bookings.address).
-- The booking form asks for it and prefills the driver's last one; the business sees it with a Maps link.
create or replace function public.require_booking_address() returns trigger language plpgsql set search_path = public as $$
begin
  new.address := left(trim(coalesce(new.address, '')), 200);
  if tg_op = 'INSERT' and auth.uid() is not null and new.owner_id = auth.uid() and new.address = ''
     and exists (select 1 from services s where s.id = new.service_id and s.at_customer) then
    raise exception 'Γράψε τη διεύθυνση όπου θα γίνει η υπηρεσία.';
  end if;
  return new;
end $$;
drop trigger if exists require_booking_address on public.bookings;
create trigger require_booking_address before insert or update of address on public.bookings
  for each row execute function public.require_booking_address();
