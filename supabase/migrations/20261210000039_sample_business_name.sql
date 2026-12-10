-- Example values of the message templates: the sample business is «Συνεργείο Γιάννης».
update public.email_templates set sample = replace(sample::text, 'Μηχανική Λάμπρου', 'Συνεργείο Γιάννης')::jsonb
where sample::text like '%Μηχανική Λάμπρου%';
update public.email_templates set sample = sample || '{"όνομα": "Γιάννης Παπαδόπουλος"}'::jsonb where key = 'admin_new_business';
