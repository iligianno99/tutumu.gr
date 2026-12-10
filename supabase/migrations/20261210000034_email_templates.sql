-- Editable texts of every automatic email/notification (Διαχείριση → Email).
-- A template has a subject, a body and a button label with {μεταβλητές}; the database functions fill them
-- with notify_tpl(user, key, vars, link). The same text shows in the app's notifications and in the email.
-- `email = false` keeps the notification in the app only (the invitation email is then not sent at all).
create table public.email_templates (
  key text primary key,
  audience text not null check (audience in ('driver','business','admin','customer')),
  position int not null default 0,
  label text not null,
  about text not null default '',
  subject text not null,
  body text not null,
  button text not null default '',
  vars text[] not null default '{}',
  sample jsonb not null default '{}',
  email boolean not null default true,
  def_subject text not null,
  def_body text not null,
  def_button text not null default '',
  updated_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.email_templates enable row level security;
create policy email_templates_admin_read on public.email_templates for select to authenticated using (public.is_admin());
create policy email_templates_admin_update on public.email_templates for update to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.notifications add column if not exists button text not null default '';

-- Fills {name} placeholders; empty values are tidied away (« · · », «», a trailing « · » or «: »).
create or replace function public.tpl_fill(t text, v jsonb) returns text language plpgsql immutable as $$
declare k text; x text; s text := coalesce(t, '');
begin
  for k, x in select * from jsonb_each_text(coalesce(v, '{}')) loop
    s := replace(s, '{' || k || '}', coalesce(x, ''));
  end loop;
  s := regexp_replace(s, '«\s*»', '', 'g');
  s := regexp_replace(s, '( · )( · )+', ' · ', 'g');
  s := regexp_replace(s, '^\s*·\s*|\s*·\s*$', '', 'g');
  s := regexp_replace(s, '\s*·\s*([.,])', '\1', 'g');
  s := regexp_replace(s, ':\s*$', '');
  s := regexp_replace(s, '  +', ' ', 'g');
  return trim(s);
end $$;

create or replace function public.notify_tpl(p_user uuid, p_key text, p_vars jsonb, p_link text default '')
 returns void language plpgsql security definer set search_path to 'public' as $$
declare t email_templates;
begin
  if p_user is null then return; end if;
  select * into t from email_templates where key = p_key;
  if t.key is null then return; end if;
  insert into notifications (user_id, channel, subject, body, link, button)
  values (p_user, case when t.email then 'email' else 'inapp' end, left(tpl_fill(t.subject, p_vars), 200), left(tpl_fill(t.body, p_vars), 4000),
          coalesce(p_link, ''), tpl_fill(t.button, p_vars));
end $$;
revoke execute on function public.notify_tpl(uuid, text, jsonb, text) from public, anon, authenticated;

-- Sent to the admin's address from the editor («Στείλε μου δοκιμαστικό»).
create or replace function public.admin_alert_address() returns text language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return coalesce(nullif(public.secret('admin_alert_email'), ''), (select email from profiles where id = auth.uid()));
end $$;
revoke execute on function public.admin_alert_address() from public, anon;
grant execute on function public.admin_alert_address() to authenticated;

insert into public.email_templates (key, audience, position, label, about, subject, body, button, vars, sample, def_subject, def_body, def_button)
select key, aud, pos, label, about, subj, body, btn, vars::text[], sample::jsonb, subj, body, btn from (values
 ('booking_requested', 'driver', 10, 'Αίτημα ραντεβού καταχωρήθηκε', 'Όταν ο οδηγός κλείνει ραντεβού από τη σελίδα μιας επιχείρησης.',
  'Λάβαμε το αίτημά σου', '{επιχείρηση}: {υπηρεσία} {πότε}. Θα λάβεις ειδοποίηση μόλις επιβεβαιωθεί.', 'Τα ραντεβού μου',
  '{επιχείρηση,υπηρεσία,πότε}', '{"επιχείρηση":"Μηχανική Λάμπρου","υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30"}'),
 ('booking_by_business', 'driver', 20, 'Η επιχείρηση έκλεισε ραντεβού για τον οδηγό', 'Όταν η επιχείρηση καταχωρεί ραντεβού για πελάτη (π.χ. μετά από τηλέφωνο).',
  '{επιχείρηση}: ραντεβού {πότε}', '{υπηρεσία}. Αν δεν σε βολεύει, μπορείς να το ακυρώσεις από τα Ραντεβού.', 'Τα ραντεβού μου',
  '{επιχείρηση,υπηρεσία,πότε}', '{"επιχείρηση":"Μηχανική Λάμπρου","υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30"}'),
 ('booking_approved', 'driver', 30, 'Ραντεβού επιβεβαιώθηκε', 'Όταν η επιχείρηση επιβεβαιώνει το αίτημα.',
  'Επιβεβαιώθηκε: {υπηρεσία} {πότε}', '{επιχείρηση}', 'Τα ραντεβού μου',
  '{επιχείρηση,υπηρεσία,πότε}', '{"επιχείρηση":"Μηχανική Λάμπρου","υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30"}'),
 ('booking_cancelled', 'driver', 40, 'Ραντεβού ακυρώθηκε από την επιχείρηση', 'Όταν η επιχείρηση απορρίπτει ή ακυρώνει το ραντεβού.',
  'Ακυρώθηκε: {υπηρεσία} {πότε}', '{επιχείρηση}', 'Τα ραντεβού μου',
  '{επιχείρηση,υπηρεσία,πότε}', '{"επιχείρηση":"Μηχανική Λάμπρου","υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30"}'),
 ('booking_no_show', 'driver', 50, 'Δεν προσήλθε στο ραντεβού', 'Όταν η επιχείρηση σημειώνει ότι ο οδηγός δεν ήρθε.',
  'Δεν προσήλθες: {υπηρεσία} {πότε}', '{επιχείρηση}', 'Τα ραντεβού μου',
  '{επιχείρηση,υπηρεσία,πότε}', '{"επιχείρηση":"Μηχανική Λάμπρου","υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30"}'),
 ('booking_tomorrow', 'driver', 60, 'Υπενθύμιση ραντεβού (την προηγούμενη μέρα)', 'Κάθε απόγευμα, για τα επιβεβαιωμένα ραντεβού της επόμενης μέρας.',
  'Αύριο: ραντεβού {ώρα}', '{επιχείρηση} · {υπηρεσία} · {διεύθυνση}', 'Τα ραντεβού μου',
  '{επιχείρηση,υπηρεσία,ώρα,διεύθυνση}', '{"επιχείρηση":"Μηχανική Λάμπρου","υπηρεσία":"Service με λάδια","ώρα":"στις 09:30","διεύθυνση":"Αγ. Παρασκευής 112, Χαλάνδρι"}'),
 ('job_done', 'driver', 70, 'Ολοκλήρωση εργασίας, ζητάμε κριτική', 'Όταν η επιχείρηση ολοκληρώνει ραντεβού και γράφει την εργασία.',
  'Αξιολόγησε την {επιχείρηση}', 'Η εργασία «{εργασία}» ολοκληρώθηκε και γράφτηκε στο βιβλίο service.', 'Γράψε κριτική',
  '{επιχείρηση,εργασία}', '{"επιχείρηση":"Μηχανική Λάμπρου","εργασία":"Service 60.000 km"}'),
 ('job_added', 'driver', 80, 'Νέα εργασία στο βιβλίο service', 'Όταν η επιχείρηση γράφει εργασία χωρίς ραντεβού στο αυτοκίνητο του οδηγού.',
  '{επιχείρηση}: νέα εργασία στο {αυτοκίνητο}', 'Η {επιχείρηση} κατέγραψε «{εργασία}» στο βιβλίο service. Πες μας πώς σου φάνηκε. Αν δεν την αναγνωρίζεις, μπορείς να την αφαιρέσεις.', 'Δες την εργασία',
  '{επιχείρηση,αυτοκίνητο,εργασία}', '{"επιχείρηση":"Μηχανική Λάμπρου","αυτοκίνητο":"Toyota Yaris","εργασία":"Αλλαγή τακακιών"}'),
 ('due_reminder', 'driver', 90, 'Υπενθύμιση λήξης (ΚΤΕΟ, ασφάλεια, service, τέλη)', '30 και 7 μέρες πριν και την ημέρα της λήξης.',
  '{προθεσμία} {κατάσταση}: {αυτοκίνητο}', 'Το {αυτοκίνητο} ({πινακίδα}): {προθεσμία} στις {ημερομηνία}. Βρες επιχείρηση και κλείσε ραντεβού από το Tutumu.', 'Δες το αυτοκίνητο',
  '{προθεσμία,κατάσταση,αυτοκίνητο,πινακίδα,ημερομηνία}', '{"προθεσμία":"ΚΤΕΟ","κατάσταση":"σε 7 μέρες","αυτοκίνητο":"Toyota Yaris","πινακίδα":"ΙΚΧ4821","ημερομηνία":"17/12/2026"}'),
 ('booking_request_business', 'business', 110, 'Νέο αίτημα ραντεβού', 'Όταν ένας οδηγός κλείνει ραντεβού.',
  'Νέο αίτημα ραντεβού: {πότε}', '{υπηρεσία} · {σημείωση}', 'Δες το αίτημα',
  '{υπηρεσία,πότε,σημείωση}', '{"υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30","σημείωση":"Κάνει θόρυβο το φρένο μπροστά"}'),
 ('booking_cancelled_driver', 'business', 120, 'Ακύρωση από πελάτη', 'Όταν ο οδηγός ακυρώνει ραντεβού.',
  'Ακύρωση από πελάτη: {πότε}', '{υπηρεσία}', 'Τα ραντεβού',
  '{υπηρεσία,πότε}', '{"υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30"}'),
 ('review_new', 'business', 130, 'Νέα κριτική', 'Όταν ένας πελάτης γράφει κριτική.',
  'Νέα κριτική: {αστέρια}/5', '{πελάτης}: «{σχόλιο}»', 'Δες και απάντησε',
  '{αστέρια,πελάτης,σχόλιο}', '{"αστέρια":"4,7","πελάτης":"Μαρία","σχόλιο":"Γρήγοροι και τίμιοι, θα ξανάρθω."}'),
 ('invite_claimed', 'business', 140, 'Πελάτης αποδέχτηκε την πρόσκληση', 'Όταν πελάτης χωρίς λογαριασμό φτιάχνει λογαριασμό από την πρόσκληση.',
  '{πελάτης} αποδέχτηκε την πρόσκληση', '{αυτοκίνητο} · {πινακίδα}', 'Δες τον πελάτη',
  '{πελάτης,αυτοκίνητο,πινακίδα}', '{"πελάτης":"Μαρία","αυτοκίνητο":"Toyota Yaris","πινακίδα":"ΙΚΧ4821"}'),
 ('job_rejected', 'business', 150, 'Ο πελάτης δεν αναγνώρισε εργασία', 'Όταν ο οδηγός αφαιρεί εργασία που έγραψε η επιχείρηση.',
  'Ο πελάτης δεν αναγνώρισε μια εργασία', '«{εργασία}» της {ημερομηνία} αφαιρέθηκε από το βιβλίο service του πελάτη.', 'Οι πελάτες μου',
  '{εργασία,ημερομηνία}', '{"εργασία":"Αλλαγή τακακιών","ημερομηνία":"02/12/2026"}'),
 ('business_approved', 'business', 160, 'Η σελίδα εγκρίθηκε', 'Όταν ο διαχειριστής εγκρίνει τη σελίδα.',
  'Η σελίδα σου στο Tutumu εγκρίθηκε', 'Η σελίδα «{επιχείρηση}» είναι πλέον δημόσια και οι οδηγοί σε βρίσκουν στον κατάλογο. Συμπλήρωσε φωτογραφίες, υπηρεσίες και ωράριο για περισσότερες κλήσεις.', 'Άνοιξε τον πίνακα',
  '{επιχείρηση}', '{"επιχείρηση":"Μηχανική Λάμπρου"}'),
 ('business_rejected', 'business', 170, 'Η σελίδα δεν εγκρίθηκε', 'Όταν ο διαχειριστής απορρίπτει τη σελίδα.',
  'Η σελίδα σου στο Tutumu δεν εγκρίθηκε', 'Έλεγξε ότι τα στοιχεία της σελίδας «{επιχείρηση}» είναι σωστά και γράψε μας για να την ξαναδούμε.', 'Τα στοιχεία μου',
  '{επιχείρηση}', '{"επιχείρηση":"Μηχανική Λάμπρου"}'),
 ('admin_new_driver', 'admin', 210, 'Νέος οδηγός', 'Σε κάθε νέα εγγραφή οδηγού (όχι δοκιμαστικοί λογαριασμοί).',
  'Νέος οδηγός: {όνομα}', 'Μόλις έκανε εγγραφή στο Tutumu. Ήρθε από: {πηγή}.', 'Δες τον χρήστη',
  '{όνομα,πηγή}', '{"όνομα":"Μαρία Παππά","πηγή":"Social · facebook · teli2027"}'),
 ('admin_new_business', 'admin', 220, 'Νέα επιχείρηση προς έγκριση', 'Σε κάθε νέα εγγραφή επιχείρησης.',
  'Νέα επιχείρηση προς έγκριση: {επιχείρηση}', '{όνομα} · {είδος} · {διεύθυνση}. Ήρθε από: {πηγή}.', 'Έγκριση',
  '{επιχείρηση,όνομα,είδος,διεύθυνση,πηγή}', '{"επιχείρηση":"Μηχανική Λάμπρου","όνομα":"Νίκος Λάμπρου","είδος":"Γενικό συνεργείο","διεύθυνση":"Αγ. Παρασκευής 112, Χαλάνδρι","πηγή":"Οργανική αναζήτηση · google"}'),
 ('invite', 'customer', 310, 'Πρόσκληση σε πελάτη χωρίς λογαριασμό', 'Όταν η επιχείρηση καταχωρεί ραντεβού ή εργασία για πελάτη με email που δεν έχει λογαριασμό.',
  '{επιχείρηση}: το {αυτοκίνητο} σου στο Tutumu', 'Γεια σου {όνομα}! Η {επιχείρηση} κατέγραψε για το {αυτοκίνητο} ({πινακίδα}): {καταγραφή}. Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού και το βιβλίο service του αυτοκινήτου σου και παίρνεις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service.', 'Δημιούργησε λογαριασμό',
  '{όνομα,επιχείρηση,αυτοκίνητο,πινακίδα,καταγραφή}', '{"όνομα":"Γιώργος","επιχείρηση":"Μηχανική Λάμπρου","αυτοκίνητο":"Toyota Yaris","πινακίδα":"ΙΚΧ4821","καταγραφή":"ραντεβού για «Service με λάδια» στις 15/12, 09:30"}')
) v(key, aud, pos, label, about, subj, body, btn, vars, sample);
