-- Punctuation in the admin sign-up notification.
create or replace function public.notify_admins_signup() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); a record; b record; src text; subj text; body text; lnk text;
  names jsonb := '{"organic_search":"Οργανική αναζήτηση","direct":"Απευθείας","organic_social":"Social","referral":"Παραπομπή","ai":"AI βοηθός","email":"Email","paid_search":"Διαφήμιση αναζήτησης","paid_social":"Διαφήμιση social","display":"Display","video":"Video","sms":"SMS / Viber","other":"Άλλο"}';
begin
  if new.email like 'test-%' then return new; end if;
  select coalesce(names ->> s.channel, s.channel) || coalesce(' · ' || s.source, '') || coalesce(' · ' || s.campaign, '') into src from signup_sources s where s.user_id = new.id;
  if m ->> 'role' = 'business' then
    select z.name, z.address, z.types into b from businesses z where z.owner_id = new.id order by z.created_at desc limit 1;
    subj := 'Νέα επιχείρηση προς έγκριση: ' || coalesce(b.name, m ->> 'business_name', '');
    body := coalesce(m ->> 'name', '') || coalesce(' · ' || array_to_string(b.types, ', '), '') || coalesce(' · ' || nullif(b.address, ''), '');
    lnk := '/diaxeirisi/epixeiriseis?k=pending';
  else
    subj := 'Νέος οδηγός: ' || coalesce(nullif(m ->> 'name', ''), 'χωρίς όνομα');
    body := 'Μόλις έκανε εγγραφή στο Tutumu.';
    lnk := '/diaxeirisi/xristes/' || new.id;
  end if;
  if src is not null then body := body || case when body like '%.' then ' ' else '. ' end || 'Ήρθε από: ' || src || '.'; end if;
  for a in select id from profiles where role = 'admin' loop
    perform public.notify(a.id, subj, body, p_link => lnk);
  end loop;
  return new;
exception when others then return new; -- never block a sign-up
end $$;
