-- Guest booking reminder: cleaner text when name, car or address are missing.
update email_templates set body = 'Γεια σου {όνομα}! Αύριο {ώρα} έχεις ραντεβού στη {επιχείρηση}: {υπηρεσία} ({αυτοκίνητο}). {διεύθυνση} Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού σου και παίρνεις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service.', def_body = 'Γεια σου {όνομα}! Αύριο {ώρα} έχεις ραντεβού στη {επιχείρηση}: {υπηρεσία} ({αυτοκίνητο}). {διεύθυνση} Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού σου και παίρνεις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service.',
  sample = '{"όνομα":"Νίκο","επιχείρηση":"Συνεργείο Γιάννης","υπηρεσία":"Service με λάδια","αυτοκίνητο":"VW Golf","ώρα":"στις 09:30","διεύθυνση":"Διεύθυνση: Λεωφ. Αθηνών 12, Ασπρόπυργος."}'
where key = 'booking_tomorrow_guest';

create or replace function public.booking_reminders()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare r record; n int := 0; tomorrow date := (now() at time zone 'Europe/Athens')::date + 1;
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app'); t email_templates; v jsonb; subj text; txt text; link text;
begin
  for r in
    select bk.owner_id, z.name bname, z.address, s.name sname, bk.starts_at, bk.slot_label
    from bookings bk join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    where bk.status = 'approved' and bk.owner_id is not null and (bk.starts_at at time zone 'Europe/Athens')::date = tomorrow
  loop
    perform public.notify_tpl(r.owner_id, 'booking_tomorrow', jsonb_build_object('επιχείρηση', r.bname, 'υπηρεσία', coalesce(r.sname, ''), 'διεύθυνση', coalesce(r.address, ''),
      'ώρα', case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end), '/rantevou');
    n := n + 1;
  end loop;

  -- Customers without an account: email the invitation address once, with the invitation link.
  select * into t from email_templates where key = 'booking_tomorrow_guest';
  if t.key is not null and t.email and public.secret('brevo_api_key') is not null then
    for r in
      select bk.id, i.token, i.name, i.email, trim(coalesce(i.brand, '') || ' ' || coalesce(i.model, '')) car,
        z.name bname, coalesce(nullif(bk.address, ''), z.address) address, s.name sname, bk.starts_at, bk.slot_label
      from bookings bk join invites i on i.id = bk.invite_id join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
      where bk.status = 'approved' and bk.owner_id is null and bk.guest_reminded_at is null and i.claimed_at is null
        and coalesce(i.email, '') <> '' and (bk.starts_at at time zone 'Europe/Athens')::date = tomorrow
      for update of bk skip locked
    loop
      v := jsonb_build_object('όνομα', coalesce(nullif(split_part(trim(r.name), ' ', 1), ''), ''), 'επιχείρηση', r.bname, 'υπηρεσία', coalesce(r.sname, 'Ραντεβού'),
        'αυτοκίνητο', r.car, 'διεύθυνση', case when coalesce(r.address, '') = '' then '' else 'Διεύθυνση: ' || r.address || '.' end,
        'ώρα', case when r.slot_label <> '' then r.slot_label else 'στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI') end);
      subj := tpl_fill(t.subject, v); txt := replace(replace(replace(tpl_fill(t.body, v), ' ()', ''), '()', ''), 'σου !', 'σου!');
      link := site || '/prosklisi/' || r.token;
      perform public.brevo_send(r.email, r.name, public.email_subject(subj, t.emoji), txt || E'\n\n' || link,
        public.email_html(subj, txt, coalesce(nullif(tpl_fill(t.button, v), ''), 'Δημιούργησε λογαριασμό'), link,
          'Λαμβάνεις αυτό το email επειδή η ' || r.bname || ' σου έκλεισε ραντεβού με αυτό το email.'),
        'booking_tomorrow_guest');
      update bookings set guest_reminded_at = now() where id = r.id;
      n := n + 1;
    end loop;
  end if;
  return n;
end $function$;
revoke execute on function public.booking_reminders() from public, anon, authenticated;
