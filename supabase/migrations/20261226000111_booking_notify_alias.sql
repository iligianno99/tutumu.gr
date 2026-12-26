-- Fix: booking_notify() declared a variable named «i», which clashed with the alias «i» of invites in the
-- business-booking branch, so every booking a business made for a customer without an account failed (42702).
CREATE OR REPLACE FUNCTION public.booking_notify()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare bname text; bowner uuid; baddr text; sname text; when_txt text; v jsonb; cust text; car text;
  t email_templates; inv invites; site text; subj text; txt text; link text;
begin
  select name, owner_id, address into bname, bowner, baddr from businesses where id = new.business_id;
  select name into sname from services where id = new.service_id;
  when_txt := public.booking_when(new.starts_at, new.slot_label);
  v := jsonb_build_object('επιχείρηση', bname, 'υπηρεσία', coalesce(sname, 'Ραντεβού'), 'πότε', when_txt);
  if tg_op = 'INSERT' then
    if new.created_by = bowner then
      perform public.notify_tpl(new.owner_id, 'booking_by_business', v, '/rantevou');
      if new.owner_id is not null then
        select p.name into cust from profiles p where p.id = new.owner_id;
        select trim(c.brand || ' ' || coalesce(c.model, '') || ' ' || c.plate) into car from cars c where c.id = new.car_id;
      else
        select coalesce(nullif(i.name, ''), 'Πελάτης'), trim(coalesce(i.brand, '') || ' ' || coalesce(i.model, '') || ' ' || coalesce(i.plate, '')) into cust, car from invites i where i.id = new.invite_id;
      end if;
      perform public.notify_tpl(bowner, 'booking_by_business_biz', v || jsonb_build_object('πελάτης', coalesce(cust, ''), 'αυτοκίνητο', coalesce(car, '')), '/epixeirisi/rantevou');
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
  elsif new.ready_at is not null and old.ready_at is null then
    -- «Έτοιμο για παραλαβή»: the car is waiting at the business (a service at the customer's place has no pick-up)
    v := v || jsonb_build_object('διεύθυνση', case when coalesce(baddr, '') = '' then '' else 'Διεύθυνση: ' || baddr || '.' end);
    if new.owner_id is not null then
      select trim(c.brand || ' ' || coalesce(c.model, '')) into car from cars c where c.id = new.car_id;
      perform public.notify_tpl(new.owner_id, 'booking_ready', v || jsonb_build_object('αυτοκίνητο', coalesce(nullif(car, ''), 'το αυτοκίνητο')), '/rantevou');
    elsif new.invite_id is not null then
      select * into inv from invites where id = new.invite_id;
      select * into t from email_templates where key = 'booking_ready_guest';
      if inv.id is not null and inv.claimed_at is null and coalesce(inv.email, '') <> '' and t.key is not null and t.email
         and public.secret('brevo_api_key') is not null then
        site := coalesce(public.secret('site_url'), 'https://tutumu.gr');
        car := trim(coalesce(inv.brand, '') || ' ' || coalesce(inv.model, ''));
        v := v || jsonb_build_object('όνομα', coalesce(nullif(split_part(trim(inv.name), ' ', 1), ''), ''), 'αυτοκίνητο', coalesce(nullif(car, ''), 'το αυτοκίνητο'));
        subj := tpl_fill(t.subject, v); txt := tpl_fill(t.body, v);
        link := site || '/prosklisi/' || inv.token;
        perform public.brevo_send(inv.email, inv.name, public.email_subject(subj, t.emoji), txt || E'\n\n' || link,
          public.email_html(subj, txt, coalesce(nullif(tpl_fill(t.button, v), ''), 'Δημιούργησε λογαριασμό'), link,
            'Λαμβάνεις αυτό το email επειδή η ' || bname || ' σου έκλεισε ραντεβού με αυτό το email.'),
          'booking_ready_guest');
      end if;
    end if;
  end if;
  return new;
end $function$;
