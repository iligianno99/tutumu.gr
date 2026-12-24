-- The due reminder told every driver to book a business, also for road tax and insurance, which are paid or renewed.
-- New variable {ενέργεια}: the next step for each kind of date.
create or replace function public.due_action(p_kind text) returns text
language sql immutable set search_path = public as $$
  select case p_kind
    when 'road_tax' then 'Πλήρωσέ τα από το myCAR της ΑΑΔΕ (gov.gr) με τον κωδικό RF, από e-banking ή με κάρτα.'
    when 'insurance' then 'Μίλα με την ασφαλιστική σου για την ανανέωση, για να μη μείνει ανασφάλιστο.'
    when 'kteo' then 'Κλείσε ραντεβού σε ΚΤΕΟ. Αν θες έλεγχο πριν, βρες συνεργείο και κλείσε ραντεβού από το Tutumu.'
    else 'Βρες επιχείρηση και κλείσε ραντεβού από το Tutumu.'
  end $$;

create or replace function public.send_reminders()
 returns integer language plpgsql security definer set search_path to 'public' as $function$
declare r record; w int; n int := 0; today date := (now() at time zone 'Europe/Athens')::date; d int;
begin
  for r in
    select dd.car_id, dd.kind, dd.due_on, c.owner_id, c.brand || ' ' || c.model as car, c.plate, k.due_label
    from car_due_dates dd join cars c on c.id = dd.car_id join job_kinds k on k.kind = dd.kind
    where dd.due_on between today - 7 and today + 30
  loop
    d := r.due_on - today;
    foreach w in array array[30, 7, 0] loop
      if d <= w and d >= w - 7 then
        insert into reminders_sent values (r.car_id, r.kind, r.due_on, w) on conflict do nothing;
        if found then
          perform notify_tpl(r.owner_id, 'due_reminder', jsonb_build_object('προθεσμία', r.due_label, 'αυτοκίνητο', r.car, 'πινακίδα', r.plate,
            'κατάσταση', case when d < 0 then 'έληξε' when d = 0 then 'λήγει σήμερα' when d = 1 then 'αύριο' else 'σε ' || d || ' μέρες' end,
            'ημερομηνία', to_char(r.due_on, 'DD/MM/YYYY'), 'ενέργεια', due_action(r.kind)), '/garage/' || r.car_id);
          n := n + 1;
        end if;
        exit;
      end if;
    end loop;
  end loop;
  return n;
end $function$;
revoke execute on function public.send_reminders() from public, anon, authenticated;

update email_templates set
  body = replace(body, 'Βρες επιχείρηση και κλείσε ραντεβού από το Tutumu.', '{ενέργεια}'),
  def_body = 'Το {αυτοκίνητο} ({πινακίδα}): {προθεσμία} στις {ημερομηνία}. {ενέργεια}',
  vars = case when 'ενέργεια' = any(vars) then vars else vars || 'ενέργεια'::text end,
  sample = sample || jsonb_build_object('ενέργεια', public.due_action('kteo'))
where key = 'due_reminder';
