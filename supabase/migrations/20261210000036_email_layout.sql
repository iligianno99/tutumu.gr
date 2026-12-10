-- Emails: every subject ends with " - tutumu.gr"; header with the centred logo; button centred.
-- One builder for the HTML (email_html), used by both cron senders; lib/emailTemplates.ts mirrors it.

create or replace function public.email_subject(p text) returns text language sql immutable as $$
  select case when coalesce(p, '') ~* 'tutumu\.gr\s*$' then p else coalesce(p, '') || ' - tutumu.gr' end
$$;

create or replace function public.email_html(p_subject text, p_body text, p_button text, p_href text, p_footer text)
returns text language sql stable set search_path = public as $$
  select '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
    || '<div style="background:#170a96;border-radius:14px 14px 0 0;padding:16px 20px;text-align:center">'
    || '<img src="' || coalesce(public.secret('site_url'), 'https://tutumu.gr') || '/email-logo.png" width="147" height="33" alt="tutumu" style="display:inline-block;border:0;color:#fff;font-weight:800;font-size:20px">'
    || '</div><div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px;background:#fff">'
    || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(p_subject) || '</h2>'
    || '<p style="margin:0 0 18px;line-height:1.5;white-space:pre-line">' || html_escape(p_body) || '</p>'
    || '<div style="text-align:center"><a href="' || p_href || '" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">'
    || html_escape(coalesce(nullif(p_button, ''), 'Άνοιξε το Tutumu')) || '</a></div>'
    || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px;text-align:center">' || html_escape(p_footer) || '</p></div>'
$$;
revoke execute on function public.email_html(text, text, text, text, text) from public, anon, authenticated;

create or replace function public.brevo_send(p_to text, p_name text, p_subject text, p_text text, p_html text, p_tag text default 'app', p_sandbox boolean default false)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  api_key text := public.secret('brevo_api_key');
  s jsonb := public.mail_sender();
  body jsonb;
begin
  if api_key is null or coalesce(p_to, '') = '' then return null; end if;
  body := jsonb_build_object(
    'sender', s, 'replyTo', s,
    'to', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('email', p_to, 'name', nullif(p_name, '')))),
    'subject', public.email_subject(p_subject), 'textContent', p_text, 'htmlContent', p_html,
    'tags', jsonb_build_array(p_tag));
  if p_sandbox then body := body || jsonb_build_object('headers', jsonb_build_object('X-Sib-Sandbox', 'drop')); end if;
  return net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', api_key, 'Content-Type', 'application/json', 'Accept', 'application/json'),
    body := body);
end $$;

create or replace function public.send_email_notifications()
returns integer language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, nt.link, nt.button, p.name,
      case when p.role = 'admin' then coalesce(nullif(public.secret('admin_alert_email'), ''), p.email) else p.email end email
    from notifications nt join profiles p on p.id = nt.user_id
    -- Notifications from before the switch were never emailed; they stay in-app only.
    where nt.channel = 'email' and nt.sent_at is null and p.email <> ''
      and nt.created_at > greatest(now() - interval '2 days', timestamptz '2026-12-09 00:00+00')
    order by nt.created_at limit 200
    for update of nt skip locked
  loop
    perform public.brevo_send(r.email, r.name, r.subject,
      r.body || E'\n\n' || site || coalesce(r.link, '/eidopoiiseis'),
      public.email_html(r.subject, r.body, r.button, site || coalesce(r.link, '/eidopoiiseis'), 'Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.'),
      'notification');
    update notifications set sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.send_invite_emails()
returns integer language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0; link text; subj text; txt text; t email_templates; v jsonb; btn text;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  select * into t from email_templates where key = 'invite';
  if t.key is null or not t.email then return 0; end if;
  for r in
    select i.id, i.token, i.name, i.email, i.brand, i.model, i.plate, i.summary, b.name bname
    from invites i join businesses b on b.id = i.business_id
    where i.email <> '' and i.email_sent_at is null and i.claimed_at is null and i.created_at > now() - interval '2 days'
    order by i.created_at limit 100
    for update of i skip locked
  loop
    link := site || '/prosklisi/' || r.token;
    v := jsonb_build_object('όνομα', r.name, 'επιχείρηση', r.bname, 'αυτοκίνητο', trim(r.brand || ' ' || r.model), 'πινακίδα', r.plate, 'καταγραφή', r.summary);
    subj := tpl_fill(t.subject, v); txt := tpl_fill(t.body, v); btn := coalesce(nullif(tpl_fill(t.button, v), ''), 'Δημιούργησε λογαριασμό');
    perform public.brevo_send(r.email, r.name, subj, txt || E'\n\n' || link,
      public.email_html(subj, txt, btn, link, 'Λαμβάνεις αυτό το email επειδή η ' || r.bname || ' καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.'),
      'invite');
    update invites set email_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
