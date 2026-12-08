-- Tell the business when the admin approves or rejects its page.
create function public.business_status_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if new.status = 'active' then
      perform public.notify(new.owner_id, 'Η σελίδα σου στο Tutumu εγκρίθηκε',
        'Η σελίδα «' || new.name || '» είναι πλέον δημόσια και οι οδηγοί σε βρίσκουν στον κατάλογο. Συμπλήρωσε φωτογραφίες, υπηρεσίες και ωράριο για περισσότερες κλήσεις.');
    elsif new.status = 'rejected' then
      perform public.notify(new.owner_id, 'Η σελίδα σου στο Tutumu δεν εγκρίθηκε',
        'Έλεγξε ότι τα στοιχεία της σελίδας «' || new.name || '» είναι σωστά και γράψε μας για να την ξαναδούμε.');
    end if;
  end if;
  return new;
end $$;
create trigger business_status_notify after update of status on public.businesses
  for each row execute function public.business_status_notify();
