-- «Φαρμακείο»: the car's first-aid kit as a due date (sterile items usually expire after 5 years).
insert into public.job_kinds (kind, due_label, job_label, months, is_due, position)
values ('first_aid', 'Φαρμακείο', 'Ανανέωση φαρμακείου', 60, true, (select coalesce(max(position), 0) + 1 from public.job_kinds))
on conflict (kind) do nothing;

create or replace function public.due_action(p_kind text) returns text
language sql immutable set search_path = public as $$
  select case p_kind
    when 'road_tax' then 'Πλήρωσέ τα από το myCAR της ΑΑΔΕ (gov.gr) με τον κωδικό RF, από e-banking ή με κάρτα.'
    when 'insurance' then 'Μίλα με την ασφαλιστική σου για την ανανέωση, για να μη μείνει ανασφάλιστο.'
    when 'kteo' then 'Κλείσε ραντεβού σε ΚΤΕΟ. Αν θες έλεγχο πριν, βρες συνεργείο και κλείσε ραντεβού από το Tutumu.'
    when 'first_aid' then 'Αγόρασε καινούργιο φαρμακείο από φαρμακείο ή πρατήριο. Τι πρέπει να έχει θα το βρεις στο tutumu.gr/chrisima/farmakeio-aftokinitou-2027.'
    else 'Βρες επιχείρηση και κλείσε ραντεβού από το Tutumu.'
  end $$;
