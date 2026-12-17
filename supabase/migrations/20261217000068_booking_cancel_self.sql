-- A driver who cancels their own booking gets a confirmation too (the business already gets booking_cancelled_driver).
insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values ('booking_cancelled_self', 'driver', 45, 'Ακύρωσες ραντεβού', 'Όταν ο οδηγός ακυρώνει ο ίδιος ραντεβού ή αίτημα.',
  'Ακύρωσες το ραντεβού: {υπηρεσία} {πότε}', '{επιχείρηση}. Ενημερώσαμε την επιχείρηση.', 'Τα ραντεβού μου',
  array['επιχείρηση','υπηρεσία','πότε'],
  '{"επιχείρηση":"Συνεργείο Γιάννης","υπηρεσία":"Service με λάδια","πότε":"Τρίτη 15/12 στις 09:30"}', true,
  'Ακύρωσες το ραντεβού: {υπηρεσία} {πότε}', '{επιχείρηση}. Ενημερώσαμε την επιχείρηση.', 'Τα ραντεβού μου', '❌', '❌')
on conflict (key) do nothing;

create or replace function public.booking_notify()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare bname text; bowner uuid; sname text; when_txt text; v jsonb;
begin
  select name, owner_id into bname, bowner from businesses where id = new.business_id;
  select name into sname from services where id = new.service_id;
  when_txt := public.booking_when(new.starts_at, new.slot_label);
  v := jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt);
  if tg_op = 'INSERT' then
    if new.created_by = bowner then
      perform public.notify_tpl(new.owner_id, 'booking_by_business', v, '/rantevou');
    else
      perform public.notify_tpl(bowner, 'booking_request_business', v || jsonb_build_object('σημείωση', coalesce(new.note, '')), '/epixeirisi/rantevou');
      perform public.notify_tpl(new.owner_id, 'booking_requested', v, '/rantevou');
    end if;
  elsif new.status <> old.status then
    if new.status = 'cancelled' and old.owner_id = auth.uid() then
      perform public.notify_tpl(bowner, 'booking_cancelled_driver', v, '/epixeirisi/rantevou');
      perform public.notify_tpl(new.owner_id, 'booking_cancelled_self', v, '/rantevou');
    elsif new.status in ('approved','cancelled','no_show') then
      perform public.notify_tpl(new.owner_id, case new.status when 'approved' then 'booking_approved' when 'cancelled' then 'booking_cancelled' else 'booking_no_show' end, v, '/rantevou');
    end if;
  end if;
  return new;
end $function$;
