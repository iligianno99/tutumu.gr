-- Admin sends an SMS to one user from the user page (owner 31/12/2026). Sent at once through Brevo like the test SMS,
-- logged in sms_log (tpl 'admin'), with the short link; refuses users who closed SMS, test accounts and non-Greek mobiles.
create or replace function public.admin_send_sms(p_user uuid, p_text text, p_link text default '/') returns text
language plpgsql security definer set search_path = public as $$
declare ph text; nm text; v_id uuid;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if length(coalesce(trim(p_text), '')) < 5 then return 'Γράψε το SMS.'; end if;
  select name into nm from profiles where id = p_user;
  if exists (select 1 from profiles where id = p_user and sms_opt_out) then return 'Ο χρήστης έχει κλείσει τα SMS.'; end if;
  if exists (select 1 from profiles where id = p_user and email like 'test-%') then return 'Δοκιμαστικός λογαριασμός: δεν στέλνεται SMS.'; end if;
  ph := public.user_sms_phone(p_user);
  if ph is null then return 'Ο χρήστης δεν έχει ελληνικό κινητό.'; end if;
  insert into sms_log (user_id, name, tpl, phone, body, link)
  values (p_user, coalesce(nm, ''), 'admin', ph, left(trim(p_text), 300), coalesce(nullif(p_link, ''), '/'))
  returning id into v_id;
  update sms_log set status = 'sending', req_id = public.brevo_sms(phone, public.sms_text(body, code), 'admin') where id = v_id;
  return null;
end $$;
revoke all on function public.admin_send_sms(uuid, text, text) from public, anon;
grant execute on function public.admin_send_sms(uuid, text, text) to authenticated;
