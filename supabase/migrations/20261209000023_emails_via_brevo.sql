-- The database emails (notifications every 10 minutes, invitations) go out through Brevo
-- instead of Resend, from the authenticated domain tutumu.gr.
-- Key: Vault secret 'brevo_api_key' (already set). Sender: Vault secret 'email_from'
-- (an address, e.g. 'hello@tutumu.gr') and 'email_from_name', else the defaults below.

create or replace function public.mail_sender() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'email', coalesce(nullif(public.secret('email_from'), ''), 'hello@tutumu.gr'),
    'name',  coalesce(nullif(public.secret('email_from_name'), ''), 'Tutumu'))
$$;
revoke execute on function public.mail_sender() from public, anon, authenticated;

-- Queues one email through pg_net; returns the request id (null without a key).
-- p_sandbox: Brevo validates the request and delivers nothing (for tests).
create or replace function public.brevo_send(p_to text, p_name text, p_subject text, p_text text, p_html text,
  p_tag text default 'app', p_sandbox boolean default false) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  api_key text := public.secret('brevo_api_key');
  s jsonb := public.mail_sender();
  body jsonb;
begin
  if api_key is null or coalesce(p_to, '') = '' then return null; end if;
  body := jsonb_build_object(
    'sender', s, 'replyTo', s,
    'to', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('email', p_to, 'name', nullif(p_name, '')))),
    'subject', p_subject, 'textContent', p_text, 'htmlContent', p_html,
    'tags', jsonb_build_array(p_tag));
  if p_sandbox then body := body || jsonb_build_object('headers', jsonb_build_object('X-Sib-Sandbox', 'drop')); end if;
  return net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', api_key, 'Content-Type', 'application/json', 'Accept', 'application/json'),
    body := body);
end $$;
revoke execute on function public.brevo_send(text, text, text, text, text, text, boolean) from public, anon, authenticated;

create or replace function public.send_email_notifications() returns int
language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, nt.link, p.email, p.name
    from notifications nt join profiles p on p.id = nt.user_id
    -- Notifications from before the switch were never emailed; they stay in-app only.
    where nt.channel = 'email' and nt.sent_at is null and p.email <> ''
      and nt.created_at > greatest(now() - interval '2 days', timestamptz '2026-12-09 00:00+00')
    order by nt.created_at limit 200
    for update of nt skip locked
  loop
    perform public.brevo_send(r.email, r.name, r.subject,
      r.body || E'\n\n' || site || coalesce(r.link, '/eidopoiiseis'),
      '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
        || '<div style="background:#170a96;color:#fff;border-radius:14px 14px 0 0;padding:16px 20px;font-weight:800;font-size:20px">tutumu</div>'
        || '<div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px">'
        || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(r.subject) || '</h2>'
        || '<p style="margin:0 0 18px;line-height:1.5">' || html_escape(r.body) || '</p>'
        || '<a href="' || site || coalesce(r.link, '/eidopoiiseis') || '" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">Άνοιξε το Tutumu</a>'
        || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px">Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.</p></div>',
      'notification');
    update notifications set sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_email_notifications() from public, anon, authenticated;

create or replace function public.send_invite_emails() returns int
language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0; link text; subj text; txt text;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select i.id, i.token, i.name, i.email, i.brand, i.model, i.plate, i.summary, b.name bname
    from invites i join businesses b on b.id = i.business_id
    where i.email <> '' and i.email_sent_at is null and i.claimed_at is null and i.created_at > now() - interval '2 days'
    order by i.created_at limit 100
    for update of i skip locked
  loop
    link := site || '/prosklisi/' || r.token;
    subj := r.bname || ': το ' || trim(r.brand || ' ' || r.model) || ' σου στο Tutumu';
    txt := 'Γεια σου ' || r.name || '! Η ' || r.bname || ' κατέγραψε για το ' || trim(r.brand || ' ' || r.model) || ' (' || r.plate || '): '
      || r.summary || '. Με δωρεάν λογαριασμό στο Tutumu βλέπεις τα ραντεβού και το βιβλίο service του αυτοκινήτου σου και παίρνεις υπενθυμίσεις για ΚΤΕΟ, ασφάλεια και service.';
    perform public.brevo_send(r.email, r.name, subj, txt || E'\n\n' || link,
      '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
        || '<div style="background:#170a96;color:#fff;border-radius:14px 14px 0 0;padding:16px 20px;font-weight:800;font-size:20px">tutumu</div>'
        || '<div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px">'
        || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(subj) || '</h2>'
        || '<p style="margin:0 0 18px;line-height:1.5">' || html_escape(txt) || '</p>'
        || '<a href="' || link || '" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">Δημιούργησε λογαριασμό</a>'
        || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px">Λαμβάνεις αυτό το email επειδή η ' || html_escape(r.bname)
        || ' καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.</p></div>',
      'invite');
    update invites set email_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_invite_emails() from public, anon, authenticated;
