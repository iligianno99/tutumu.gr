-- Gmail on phones in dark mode turned the white button text dark (owner 02/01/2027). Fix by Rémi Parmentier:
-- the Gmail app puts <u></u> before <body class="body">, so only there two blend-mode wrappers keep the text white.
-- Keep in step with emailHtml()/emailDoc()/letter() in web/lib and supabase/templates/.
create or replace function public.email_doc(p_html text) returns text language sql immutable set search_path = public as $$
  select case when p_html ~* '^\s*<!doctype' then p_html else
    '<!DOCTYPE html><html lang="el"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">'
    || '<style>u + .body .gmail-screen{background:#000;mix-blend-mode:screen}u + .body .gmail-difference{background:#000;mix-blend-mode:difference}</style>'
    || '</head><body class="body" style="margin:0">' || coalesce(p_html, '') || '</body></html>' end
$$;

create or replace function public.email_html(p_subject text, p_body text, p_button text, p_href text, p_footer text)
 returns text language sql stable set search_path to 'public' as $function$
  select '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
    || '<div style="background:#170a96;background-image:linear-gradient(#170a96,#170a96);border-radius:14px 14px 0 0;padding:16px 20px;text-align:center">'
    || '<img src="' || coalesce(public.secret('site_url'), 'https://tutumu.gr') || '/email-logo.png" width="147" height="33" alt="tutumu" style="display:inline-block;border:0;color:#fff;font-weight:800;font-size:20px">'
    || '</div><div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px;background:#fff">'
    || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(p_subject) || '</h2>'
    || '<p style="margin:0 0 18px;line-height:1.5;white-space:pre-line">' || html_escape(p_body) || '</p>'
    || '<div style="text-align:center"><a href="' || p_href || '" style="display:inline-block;background:#170a96;background-image:linear-gradient(#170a96,#170a96);color:#ffffff;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px;border:2px solid #ffcc0d">'
    || '<span class="gmail-screen"><span class="gmail-difference">' || html_escape(coalesce(nullif(p_button, ''), 'Άνοιξε το Tutumu')) || '</span></span></a></div>'
    || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px;text-align:center">' || html_escape(p_footer) || '</p></div>'
$function$;

create or replace function public.brevo_send(p_to text, p_name text, p_subject text, p_text text, p_html text, p_tag text DEFAULT 'app'::text, p_sandbox boolean DEFAULT false)
 returns bigint language plpgsql security definer set search_path to 'public' as $function$
declare
  api_key text := public.secret('brevo_api_key');
  s jsonb := public.mail_sender();
  body jsonb;
begin
  if api_key is null or coalesce(p_to, '') = '' then return null; end if;
  body := jsonb_build_object(
    'sender', s, 'replyTo', s,
    'to', jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('email', p_to, 'name', nullif(p_name, '')))),
    'subject', public.email_subject(p_subject), 'textContent', p_text, 'htmlContent', public.email_doc(p_html),
    'tags', jsonb_build_array(p_tag));
  if p_sandbox then body := body || jsonb_build_object('headers', jsonb_build_object('X-Sib-Sandbox', 'drop')); end if;
  return net.http_post(
    url := 'https://api.brevo.com/v3/smtp/email',
    headers := jsonb_build_object('api-key', api_key, 'Content-Type', 'application/json', 'Accept', 'application/json'),
    body := body);
end $function$;
