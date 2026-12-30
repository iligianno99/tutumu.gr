-- Welcome series for new businesses (owner, 30/12/2026: some businesses never came back after sign-up).
-- Three emails, each skipped when its step is already done: day 2 finish the page (page under 100%), day 5
-- «Οργάνωσε τα ραντεβού και τους πελάτες σου» (the business has not entered any booking, job or customer
-- itself), day 10 «Η σελίδα σου σε περιμένει» (no sign-in in the last 5 days). Only active pages, never to
-- test-%, «(Test)» businesses or news opt-out, each once, within 3 days of its day, never two within 2 days.
-- Email + in-app only (no SMS). Same rules as the drivers' welcome series (migration 122).

insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values
 ('bizwelcome_page', 'business', 171, 'Νέα επιχείρηση 1/3: ολοκλήρωσε τη σελίδα', '2 μέρες μετά την εγγραφή, αν η σελίδα δεν είναι πλήρης (περιγραφή, λογότυπο, εξώφυλλο, 3 φωτογραφίες, υπηρεσίες, ωράριο).',
  'Ολοκλήρωσε τη σελίδα της {επιχείρηση}', '👋 Γεια {όνομα}! Η σελίδα της {επιχείρηση} είναι στο {ποσοστό}%. Οι οδηγοί διαλέγουν πιο εύκολα μια επιχείρηση με φωτογραφίες, υπηρεσίες με τιμές και ωράριο. Λείπουν: {λείπουν}.',
  'Ολοκλήρωσε τη σελίδα', array['όνομα','επιχείρηση','ποσοστό','λείπουν'], '{"όνομα":"Γιάννης","επιχείρηση":"Συνεργείο Γιάννης","ποσοστό":"57","λείπουν":"φωτογραφίες του χώρου, υπηρεσίες με τιμές"}', true,
  'Ολοκλήρωσε τη σελίδα της {επιχείρηση}', '👋 Γεια {όνομα}! Η σελίδα της {επιχείρηση} είναι στο {ποσοστό}%. Οι οδηγοί διαλέγουν πιο εύκολα μια επιχείρηση με φωτογραφίες, υπηρεσίες με τιμές και ωράριο. Λείπουν: {λείπουν}.',
  'Ολοκλήρωσε τη σελίδα', '🏪', '🏪'),
 ('bizwelcome_organize', 'business', 172, 'Νέα επιχείρηση 2/3: οργάνωσε ραντεβού και πελάτες', '5 μέρες μετά την εγγραφή, αν η επιχείρηση δεν έχει βάλει η ίδια κανένα ραντεβού, εργασία ή πελάτη.',
  'Οργάνωσε τα ραντεβού και τους πελάτες σου', '👋 Γεια {όνομα}! Βάλε τα ραντεβού της εβδομάδας στο ημερολόγιο του Tutumu και κράτα κάθε πελάτη με το αυτοκίνητο και τις εργασίες του σε ένα σημείο. Ο πελάτης παίρνει υπενθύμιση την προηγούμενη μέρα και μήνυμα όταν το αυτοκίνητο είναι έτοιμο, κι εσύ ξέρεις πότε θέλει το επόμενο service.',
  'Βάλε το πρώτο ραντεβού', array['όνομα','επιχείρηση'], '{"όνομα":"Γιάννης","επιχείρηση":"Συνεργείο Γιάννης"}', true,
  'Οργάνωσε τα ραντεβού και τους πελάτες σου', '👋 Γεια {όνομα}! Βάλε τα ραντεβού της εβδομάδας στο ημερολόγιο του Tutumu και κράτα κάθε πελάτη με το αυτοκίνητο και τις εργασίες του σε ένα σημείο. Ο πελάτης παίρνει υπενθύμιση την προηγούμενη μέρα και μήνυμα όταν το αυτοκίνητο είναι έτοιμο, κι εσύ ξέρεις πότε θέλει το επόμενο service.',
  'Βάλε το πρώτο ραντεβού', '📅', '📅'),
 ('bizwelcome_back', 'business', 173, 'Νέα επιχείρηση 3/3: η σελίδα σου σε περιμένει', '10 μέρες μετά την εγγραφή, αν η επιχείρηση δεν έχει μπει στο Tutumu τις τελευταίες 5 μέρες.',
  'Η σελίδα της {επιχείρηση} σε περιμένει', '👋 Γεια {όνομα}! {σελίδα} Μπες να δεις αιτήματα και στατιστικά, και στείλε τον σύνδεσμό σου σε πελάτες: γράφονται δωρεάν με το όνομά σου και ξαναγυρνούν σε σένα για το επόμενο service.',
  'Άνοιξε τον πίνακα', array['όνομα','επιχείρηση','σελίδα'], '{"όνομα":"Γιάννης","επιχείρηση":"Συνεργείο Γιάννης","σελίδα":"Η σελίδα σου είχε ήδη 24 προβολές από οδηγούς."}', true,
  'Η σελίδα της {επιχείρηση} σε περιμένει', '👋 Γεια {όνομα}! {σελίδα} Μπες να δεις αιτήματα και στατιστικά, και στείλε τον σύνδεσμό σου σε πελάτες: γράφονται δωρεάν με το όνομά σου και ξαναγυρνούν σε σένα για το επόμενο service.',
  'Άνοιξε τον πίνακα', '👀', '👀')
on conflict (key) do nothing;

-- Which welcome steps a business needs now, with the variables of its email. Shared by the sender and the
-- admin log. Keep the page items in step with bizChecklist() (lib/biz.ts). No direct access.
create or replace function public.biz_welcome_steps(p_user uuid)
returns table (tpl text, after_days int, link text, vars jsonb)
language sql stable security definer set search_path = public as $$
  with b as (
    select bz.* from businesses bz where bz.owner_id = p_user and bz.status = 'active' and bz.name not ilike '%(test)%'
    order by bz.created_at limit 1
  ), c as (
    select b.id, b.name, array_remove(array[
      case when length(trim(coalesce(b.description, ''))) < 40 then 'περιγραφή' end,
      case when not ((coalesce(b.mobile, '') <> '' or coalesce(b.phone, '') <> '') and coalesce(b.address, '') <> '') then 'τηλέφωνο και διεύθυνση' end,
      case when b.logo_path is null then 'λογότυπο' end,
      case when b.cover_path is null then 'φωτογραφία εξωφύλλου' end,
      case when (select count(*) from photos ph where ph.business_id = b.id) < 3 then 'φωτογραφίες του χώρου' end,
      case when not exists (select 1 from services sv where sv.business_id = b.id) then 'υπηρεσίες με τιμές' end,
      case when b.hours_set_at is null then 'ωράριο' end], null) as miss,
      (select count(*) from business_events e where e.business_id = b.id and e.what = 'views') as views
    from b
  )
  select s.tpl, s.after_days, s.link, s.vars
  from c cross join lateral (values
    ('bizwelcome_page', 2, '/epixeirisi',
       jsonb_build_object('επιχείρηση', c.name, 'ποσοστό', round(100.0 * (7 - cardinality(c.miss)) / 7)::text,
                          'λείπουν', array_to_string(c.miss, ', ')),
       cardinality(c.miss) > 0),
    ('bizwelcome_organize', 5, '/epixeirisi/rantevou?katastasi=imerologio&nea=1',
       jsonb_build_object('επιχείρηση', c.name),
       not exists (select 1 from bookings bk where bk.business_id = c.id and bk.booked_by = 'business')
       and not exists (select 1 from activities a where a.business_id = c.id)
       and not exists (select 1 from invites i where i.business_id = c.id)),
    ('bizwelcome_back', 10, '/epixeirisi',
       jsonb_build_object('επιχείρηση', c.name, 'σελίδα', case when c.views > 0
         then 'Η σελίδα σου είχε ήδη ' || c.views || ' προβολές από οδηγούς.'
         else 'Η σελίδα σου είναι ενεργή στον κατάλογο του Tutumu.' end),
       not exists (select 1 from user_days d where d.user_id = p_user and d.day > current_date - 5))
  ) s(tpl, after_days, link, vars, needed)
  where s.needed
$$;
revoke execute on function public.biz_welcome_steps(uuid) from public, anon, authenticated;

create or replace function public.send_biz_welcome() returns int
language plpgsql security definer set search_path = public as $$
declare r record; s record; n int := 0;
begin
  for r in
    select p.id, p.created_at, split_part(coalesce(trim(p.name), ''), ' ', 1) as first
    from profiles p
    where p.role = 'business' and coalesce(p.email, '') not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at between now() - interval '13 days' and now() - interval '2 days'
      and not exists (select 1 from notifications nt where nt.user_id = p.id and nt.tpl like 'bizwelcome\_%'
                        and nt.created_at > now() - interval '2 days')
  loop
    select w.* into s from biz_welcome_steps(r.id) w
    where r.created_at <= now() - make_interval(days => w.after_days)
      and r.created_at > now() - make_interval(days => w.after_days + 3)
      and not exists (select 1 from notifications nt where nt.user_id = r.id and nt.tpl = w.tpl)
    order by w.after_days limit 1;
    continue when not found;
    perform notify_tpl(r.id, s.tpl, s.vars || jsonb_build_object('όνομα', r.first), s.link);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_biz_welcome() from public, anon, authenticated;
select cron.schedule('tutumu-biz-welcome', '20 8 * * *', 'select public.send_biz_welcome()');

-- Admin → Μηνύματα → Αποστολές: show the coming business welcome emails too (job 'bizwelcome' at 08:20 UTC).
do $do$
declare d text := pg_get_functiondef('public.admin_notification_log(integer,integer)'::regprocedure); o text := d;
begin
  d := replace(d, $a$('welcome', time '08:10')$a$, $a$('welcome', time '08:10'), ('bizwelcome', time '08:20')$a$);
  d := replace(d, $a$  upcoming as ($a$, $a$  bizwelcome as (
    select p.id, p.name, p.created_at, w.tpl, w.after_days, w.vars->>'επιχείρηση' as biz,
      (select min(r.at) from runs r where r.job = 'bizwelcome' and r.at > now()
         and r.at >= p.created_at + make_interval(days => w.after_days)) as at
    from profiles p cross join lateral public.biz_welcome_steps(p.id) w
    where p.role = 'business' and coalesce(p.email, '') not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at > now() - interval '13 days'
      and not exists (select 1 from notifications nt where nt.user_id = p.id and nt.tpl = w.tpl)
  ),
  upcoming as ($a$);
  d := replace(d, $a$    where w.at is not null and w.at <= least(w.created_at + make_interval(days => w.after_days + 3), now() + make_interval(days => p_ahead))
  )$a$, $a$    where w.at is not null and w.at <= least(w.created_at + make_interval(days => w.after_days + 3), now() + make_interval(days => p_ahead))
    union all
    select w.at, w.tpl, w.id, w.name, false, w.biz,
      'εγγραφή ' || to_char(w.created_at at time zone 'Europe/Athens', 'DD/MM') || ' · μόνο αν ακόμα λείπει',
      '/diaxeirisi/xristes/' || w.id
    from bizwelcome w
    where w.at is not null and w.at <= least(w.created_at + make_interval(days => w.after_days + 3), now() + make_interval(days => p_ahead))
  )$a$);
  if d = o or (length(d) - length(o)) < 900 then raise exception 'admin_notification_log patch did not apply'; end if;
  execute d;
end $do$;
