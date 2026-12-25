-- Three more due dates (owner, 25/12): fire extinguisher (check every year, date on its label), timing belt
-- (usually 5–6 years or 60.000–120.000 km) and brake fluid (usually every 2 years). General garages can do the
-- last two. Each gets its own last sentence in the due reminder (due_action).
insert into public.job_kinds (kind, due_label, job_label, months, is_due, position)
select k, d, j, m, true, (select coalesce(max(position), 0) from public.job_kinds) + n
from (values ('fire_ext', 'Πυροσβεστήρας', 'Έλεγχος / αναγόμωση πυροσβεστήρα', 12, 1),
             ('timing_belt', 'Ιμάντας χρονισμού', 'Αλλαγή ιμάντα χρονισμού', 60, 2),
             ('brake_fluid', 'Υγρά φρένων', 'Αλλαγή υγρών φρένων', 24, 3)) v(k, d, j, m, n)
on conflict (kind) do nothing;

insert into public.business_type_kinds (business_type, kind)
values ('Γενικό συνεργείο', 'timing_belt'), ('Γενικό συνεργείο', 'brake_fluid')
on conflict do nothing;

create or replace function public.due_action(p_kind text) returns text
language sql immutable set search_path = public as $$
  select case p_kind
    when 'road_tax' then 'Πλήρωσέ τα από το myCAR της ΑΑΔΕ (gov.gr) με τον κωδικό RF, από e-banking ή με κάρτα.'
    when 'insurance' then 'Μίλα με την ασφαλιστική σου για την ανανέωση, για να μη μείνει ανασφάλιστο.'
    when 'kteo' then 'Κλείσε ραντεβού σε ΚΤΕΟ. Αν θες έλεγχο πριν, βρες συνεργείο και κλείσε ραντεβού από το Tutumu.'
    when 'first_aid' then 'Αγόρασε καινούργιο φαρμακείο από φαρμακείο ή πρατήριο. Τι πρέπει να έχει θα το βρεις στο tutumu.gr/chrisima/farmakeio-aftokinitou-2027.'
    when 'fire_ext' then 'Πήγαινέ τον για έλεγχο και αναγόμωση σε κατάστημα πυροσβεστικών ειδών ή αγόρασε καινούργιο.'
    when 'timing_belt' then 'Ο ιμάντας που σπάει μπορεί να καταστρέψει τη μηχανή. Βρες συνεργείο και κλείσε ραντεβού από το Tutumu.'
    when 'brake_fluid' then 'Τα παλιά υγρά φρένων φρενάρουν χειρότερα. Βρες συνεργείο και κλείσε ραντεβού από το Tutumu.'
    else 'Βρες επιχείρηση και κλείσε ραντεβού από το Tutumu.'
  end $$;
