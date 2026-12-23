-- Owner's rule (23/12): messages open with «👋 Γεια» (never «Γεια σου», «Γεια σας», «Καλησπέρα»).
-- tpl_fill also drops a space left before «!» by an empty name («👋 Γεια !» → «👋 Γεια!»); fill() in lib/emailTemplates.ts mirrors it.
create or replace function public.tpl_fill(t text, v jsonb)
 returns text language plpgsql immutable
as $function$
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
  s := regexp_replace(s, ' +!', '!', 'g');
  s := regexp_replace(s, '  +', ' ', 'g');
  return trim(s);
end $function$;

-- Change the texts only where the admin has not edited them.
update email_templates set body = replace(body, 'Γεια σου {όνομα}!', '👋 Γεια {όνομα}!') where body like 'Γεια σου {όνομα}!%' and body = def_body;
update email_templates set def_body = replace(def_body, 'Γεια σου {όνομα}!', '👋 Γεια {όνομα}!') where def_body like 'Γεια σου {όνομα}!%';
