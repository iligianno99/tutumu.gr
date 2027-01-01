-- «Οι ανάγκες σου» in the business welcome series (owner 01/01/2027): a fourth email on day 7, only while the
-- business has not answered the questionnaire (migration 147). Same rules as the rest of the series (migration 129).
insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values
 ('bizwelcome_needs', 'business', 174, 'Νέα επιχείρηση 3/4: πες μας τι σε δυσκολεύει', '7 μέρες μετά την εγγραφή, αν η επιχείρηση δεν έχει απαντήσει στο «Οι ανάγκες σου».',
  'Πες μας τι σε δυσκολεύει, για να σε βοηθήσουμε', '👋 Γεια {όνομα}! Αν ξέρουμε τι σε δυσκολεύει στη δουλειά σου, μπορούμε να σε βοηθήσουμε περισσότερο. Απάντησε σε 7 σύντομες ερωτήσεις για την {επιχείρηση}, με δικά σου λόγια: όποια δεν σου λέει κάτι, την αφήνεις κενή. Τις απαντήσεις τις διαβάζει μόνο η ομάδα του Tutumu.',
  'Απάντησε', array['όνομα','επιχείρηση'], '{"όνομα":"Γιάννης","επιχείρηση":"Συνεργείο Γιάννης"}', true,
  'Πες μας τι σε δυσκολεύει, για να σε βοηθήσουμε', '👋 Γεια {όνομα}! Αν ξέρουμε τι σε δυσκολεύει στη δουλειά σου, μπορούμε να σε βοηθήσουμε περισσότερο. Απάντησε σε 7 σύντομες ερωτήσεις για την {επιχείρηση}, με δικά σου λόγια: όποια δεν σου λέει κάτι, την αφήνεις κενή. Τις απαντήσεις τις διαβάζει μόνο η ομάδα του Tutumu.',
  'Απάντησε', '💬', '💬')
on conflict (key) do nothing;

update email_templates set label = replace(label, '1/3', '1/4') where key = 'bizwelcome_page';
update email_templates set label = replace(label, '2/3', '2/4') where key = 'bizwelcome_organize';
update email_templates set label = replace(label, '3/3', '4/4') where key = 'bizwelcome_back';

do $do$
declare d text := pg_get_functiondef('public.biz_welcome_steps(uuid)'::regprocedure); o text := d;
begin
  d := replace(d, $a$    ('bizwelcome_back', 10, '/epixeirisi',$a$, $a$    ('bizwelcome_needs', 7, '/epixeirisi/anagkes',
       jsonb_build_object('επιχείρηση', c.name),
       not exists (select 1 from biz_needs nd where nd.business_id = c.id and nd.answered_at is not null)),
    ('bizwelcome_back', 10, '/epixeirisi',$a$);
  if d = o then raise exception 'biz_welcome_steps patch did not apply'; end if;
  execute d;
end $do$;
revoke execute on function public.biz_welcome_steps(uuid) from public, anon, authenticated;
