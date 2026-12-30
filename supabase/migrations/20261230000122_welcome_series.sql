-- Welcome series for new drivers (owner, 30/12/2026): at most 5 emails in the first 3 weeks after sign-up,
-- each one asks for one step on the driver's first car and is skipped when that step is already done.
-- Day 2 KTEO/insurance dates, day 5 first job (owner: «αν δεν έχει βάλει εργασία θέλουμε μέιλ»),
-- day 9 km and service, day 14 road tax and tyres, day 21 fuel log. Each step is sent at most once, within
-- 3 days of its day (later it is skipped), never two of them within 2 days, never to test-% or news opt-out,
-- and only to drivers with a car (drivers without one get no_car_1/no_car_2).

insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values
 ('welcome_dates', 'driver', 7, 'Νέος οδηγός 1/5: ΚΤΕΟ και ασφάλεια', '2 μέρες μετά την εγγραφή, αν το πρώτο αυτοκίνητο δεν έχει ημερομηνία ΚΤΕΟ ή ασφάλειας.',
  'Πότε λήγει το ΚΤΕΟ του {αυτοκίνητο};', '👋 Γεια {όνομα}! Βάλε πότε λήγουν το ΚΤΕΟ και η ασφάλεια του {αυτοκίνητο} και θα σου τα θυμίσουμε 30 και 7 μέρες πριν. Χωρίς πρόστιμα, χωρίς να το κρατάς στο μυαλό σου.',
  'Βάλε ημερομηνίες', array['όνομα','αυτοκίνητο'], '{"όνομα":"Μαρία","αυτοκίνητο":"Volkswagen Golf"}', true,
  'Πότε λήγει το ΚΤΕΟ του {αυτοκίνητο};', '👋 Γεια {όνομα}! Βάλε πότε λήγουν το ΚΤΕΟ και η ασφάλεια του {αυτοκίνητο} και θα σου τα θυμίσουμε 30 και 7 μέρες πριν. Χωρίς πρόστιμα, χωρίς να το κρατάς στο μυαλό σου.',
  'Βάλε ημερομηνίες', '📅', '📅'),
 ('welcome_job', 'driver', 8, 'Νέος οδηγός 2/5: πρώτη εργασία', '5 μέρες μετά την εγγραφή, αν ο οδηγός δεν έχει καμία εργασία στο βιβλίο service.',
  'Πότε έκανε το {αυτοκίνητο} το τελευταίο service;', '👋 Γεια {όνομα}! Γράψε την τελευταία εργασία του {αυτοκίνητο}: service, λάστιχα, μπαταρία ή ό,τι άλλο. Το βιβλίο service κρατάει όλο το ιστορικό σε ένα σημείο και βάζει μόνο του την επόμενη ημερομηνία.',
  'Πρόσθεσε εργασία', array['όνομα','αυτοκίνητο'], '{"όνομα":"Μαρία","αυτοκίνητο":"Volkswagen Golf"}', true,
  'Πότε έκανε το {αυτοκίνητο} το τελευταίο service;', '👋 Γεια {όνομα}! Γράψε την τελευταία εργασία του {αυτοκίνητο}: service, λάστιχα, μπαταρία ή ό,τι άλλο. Το βιβλίο service κρατάει όλο το ιστορικό σε ένα σημείο και βάζει μόνο του την επόμενη ημερομηνία.',
  'Πρόσθεσε εργασία', '🔧', '🔧'),
 ('welcome_km', 'driver', 9, 'Νέος οδηγός 3/5: χιλιόμετρα και service', '9 μέρες μετά την εγγραφή, αν το πρώτο αυτοκίνητο δεν έχει χιλιόμετρα ή ημερομηνία service.',
  'Πόσα χιλιόμετρα γράφει το {αυτοκίνητο};', '👋 Γεια {όνομα}! Γράψε τα χιλιόμετρα του {αυτοκίνητο} και πότε έκανε service. Έτσι ξέρεις πότε θέλει το επόμενο, με ημερομηνία ή με χιλιόμετρα, όποιο έρθει πρώτο.',
  'Συμπλήρωσε', array['όνομα','αυτοκίνητο'], '{"όνομα":"Μαρία","αυτοκίνητο":"Volkswagen Golf"}', true,
  'Πόσα χιλιόμετρα γράφει το {αυτοκίνητο};', '👋 Γεια {όνομα}! Γράψε τα χιλιόμετρα του {αυτοκίνητο} και πότε έκανε service. Έτσι ξέρεις πότε θέλει το επόμενο, με ημερομηνία ή με χιλιόμετρα, όποιο έρθει πρώτο.',
  'Συμπλήρωσε', '🛣️', '🛣️'),
 ('welcome_more', 'driver', 10, 'Νέος οδηγός 4/5: τέλη και λάστιχα', '14 μέρες μετά την εγγραφή, αν το πρώτο αυτοκίνητο δεν έχει τέλη κυκλοφορίας ή έλεγχο ελαστικών.',
  'Τέλη και λάστιχα: τα έχεις στο {αυτοκίνητο};', '👋 Γεια {όνομα}! Λίγα βήματα ακόμα: βάλε τα τέλη κυκλοφορίας και πότε άλλαξες λάστιχα στο {αυτοκίνητο}. Έτσι το Tutumu σου θυμίζει όλες τις λήξεις της χρονιάς.',
  'Συμπλήρωσε κι άλλα', array['όνομα','αυτοκίνητο'], '{"όνομα":"Μαρία","αυτοκίνητο":"Volkswagen Golf"}', true,
  'Τέλη και λάστιχα: τα έχεις στο {αυτοκίνητο};', '👋 Γεια {όνομα}! Λίγα βήματα ακόμα: βάλε τα τέλη κυκλοφορίας και πότε άλλαξες λάστιχα στο {αυτοκίνητο}. Έτσι το Tutumu σου θυμίζει όλες τις λήξεις της χρονιάς.',
  'Συμπλήρωσε κι άλλα', '🛞', '🛞'),
 ('welcome_fuel', 'driver', 11, 'Νέος οδηγός 5/5: καύσιμα', '21 μέρες μετά την εγγραφή, αν ο οδηγός δεν έχει γράψει ποτέ καύσιμα (όχι για ηλεκτρικά).',
  'Πόσο καίει πραγματικά το {αυτοκίνητο};', '👋 Γεια {όνομα}! Την επόμενη φορά που γεμίζεις, γράψε ποσό και λίτρα στο Tutumu. Βλέπεις κατανάλωση, κόστος ανά 100 km και πόσα δίνεις τον μήνα. Κι όταν παρκάρεις, κράτα εκεί τη θέση για να μην ψάχνεις.',
  'Γράψε καύσιμα', array['όνομα','αυτοκίνητο'], '{"όνομα":"Μαρία","αυτοκίνητο":"Volkswagen Golf"}', true,
  'Πόσο καίει πραγματικά το {αυτοκίνητο};', '👋 Γεια {όνομα}! Την επόμενη φορά που γεμίζεις, γράψε ποσό και λίτρα στο Tutumu. Βλέπεις κατανάλωση, κόστος ανά 100 km και πόσα δίνεις τον μήνα. Κι όταν παρκάρεις, κράτα εκεί τη θέση για να μην ψάχνεις.',
  'Γράψε καύσιμα', '⛽', '⛽')
on conflict (key) do nothing;

-- Which welcome steps a driver needs now: step key, its day, the first car and the link. Shared by the sender
-- and the admin log so both decide the same way. No direct access.
create or replace function public.welcome_steps(p_user uuid)
returns table (tpl text, after_days int, car_id uuid, car text, link text)
language sql stable security definer set search_path = public as $$
  with c as (
    select c.* from cars c where c.owner_id = p_user order by c.created_at, c.id limit 1
  ), d as (select kind from car_due_dates dd join c on c.id = dd.car_id)
  select s.tpl, s.after_days, c.id, trim(c.brand || ' ' || coalesce(c.model, '')), s.link
  from c cross join lateral (values
    ('welcome_dates', 2, '/garage/' || c.id,
       not exists (select 1 from d where kind = 'kteo') or not exists (select 1 from d where kind = 'insurance')),
    ('welcome_job', 5, '/garage/' || c.id || '?nea=1#vivlio',
       not exists (select 1 from activities a join cars x on x.id = a.car_id where x.owner_id = p_user)),
    ('welcome_km', 9, '/garage/' || c.id,
       coalesce(c.km, 0) = 0 or not exists (select 1 from d where kind = 'service')),
    ('welcome_more', 14, '/garage/' || c.id,
       not exists (select 1 from d where kind = 'road_tax') or not exists (select 1 from d where kind = 'tyres')),
    ('welcome_fuel', 21, '/garage/' || c.id || '/kafsima',
       coalesce(c.fuel, '') <> 'Ηλεκτρικό'
       and not exists (select 1 from fuel_logs f join cars x on x.id = f.car_id where x.owner_id = p_user))
  ) s(tpl, after_days, link, needed)
  where s.needed
$$;
revoke execute on function public.welcome_steps(uuid) from public, anon, authenticated;

create or replace function public.send_welcome_series() returns int
language plpgsql security definer set search_path = public as $$
declare r record; s record; n int := 0;
begin
  for r in
    select p.id, p.created_at, split_part(coalesce(trim(p.name), ''), ' ', 1) as first
    from profiles p
    where p.role = 'owner' and p.email not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at between now() - interval '24 days' and now() - interval '2 days'
      and exists (select 1 from cars c where c.owner_id = p.id)
      -- never two welcome emails within 2 days
      and not exists (select 1 from notifications nt where nt.user_id = p.id and nt.tpl like 'welcome\_%'
                        and nt.created_at > now() - interval '2 days')
  loop
    select w.* into s from welcome_steps(r.id) w
    where r.created_at <= now() - make_interval(days => w.after_days)
      and r.created_at > now() - make_interval(days => w.after_days + 3)
      and not exists (select 1 from notifications nt where nt.user_id = r.id and nt.tpl = w.tpl)
    order by w.after_days limit 1;
    continue when not found;
    perform notify_tpl(r.id, s.tpl, jsonb_build_object('όνομα', r.first, 'αυτοκίνητο', s.car), s.link);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_welcome_series() from public, anon, authenticated;
select cron.schedule('tutumu-welcome-series', '10 8 * * *', 'select public.send_welcome_series()');

-- Admin → Μηνύματα → Αποστολές: show the coming welcome emails too (job 'welcome' at 08:10 UTC).
-- Patches the current admin_notification_log() text so the rest of it stays exactly as it is.
do $do$
declare d text := pg_get_functiondef('public.admin_notification_log(integer,integer)'::regprocedure); o text := d;
begin
  d := replace(d, $a$('nocar', time '08:00'), ('booking', time '15:00')$a$,
                  $a$('nocar', time '08:00'), ('welcome', time '08:10'), ('booking', time '15:00')$a$);
  d := replace(d, $a$  upcoming as ($a$, $a$  welcome as (
    select p.id, p.name, p.created_at, w.tpl, w.car, w.after_days,
      (select min(r.at) from runs r where r.job = 'welcome' and r.at > now()
         and r.at >= p.created_at + make_interval(days => w.after_days)) as at
    from profiles p cross join lateral public.welcome_steps(p.id) w
    where p.role = 'owner' and p.email not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at > now() - interval '24 days'
      and not exists (select 1 from notifications nt where nt.user_id = p.id and nt.tpl = w.tpl)
  ),
  upcoming as ($a$);
  d := replace(d, $a$    where n.at is not null and n.at <= least(n.created_at + interval '6 days', now() + make_interval(days => p_ahead))
  )$a$, $a$    where n.at is not null and n.at <= least(n.created_at + interval '6 days', now() + make_interval(days => p_ahead))
    union all
    select w.at, w.tpl, w.id, w.name, false, w.car,
      'εγγραφή ' || to_char(w.created_at at time zone 'Europe/Athens', 'DD/MM') || ' · μόνο αν ακόμα λείπει',
      '/diaxeirisi/xristes/' || w.id
    from welcome w
    where w.at is not null and w.at <= least(w.created_at + make_interval(days => w.after_days + 3), now() + make_interval(days => p_ahead))
  )$a$);
  if d = o or (length(d) - length(o)) < 900 then raise exception 'admin_notification_log patch did not apply'; end if;
  execute d;
end $do$;
