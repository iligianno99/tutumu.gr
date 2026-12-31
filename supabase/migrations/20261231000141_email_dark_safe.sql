-- Emails in Gmail's dark mode (owner 31/12/2026): Gmail recolours plain backgrounds (the indigo header turned lilac, the yellow
-- button brown with pink text). A linear-gradient background is left alone, so header and button are locked with one, and the
-- button is indigo with white text and a yellow border (white text stays white in dark mode). Mirrors emailHtml() in lib/emailTemplates.ts.
create or replace function public.email_html(p_subject text, p_body text, p_button text, p_href text, p_footer text)
 returns text language sql stable set search_path to 'public' as $function$
  select '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
    || '<div style="background:#170a96;background-image:linear-gradient(#170a96,#170a96);border-radius:14px 14px 0 0;padding:16px 20px;text-align:center">'
    || '<img src="' || coalesce(public.secret('site_url'), 'https://tutumu.gr') || '/email-logo.png" width="147" height="33" alt="tutumu" style="display:inline-block;border:0;color:#fff;font-weight:800;font-size:20px">'
    || '</div><div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px;background:#fff">'
    || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(p_subject) || '</h2>'
    || '<p style="margin:0 0 18px;line-height:1.5;white-space:pre-line">' || html_escape(p_body) || '</p>'
    || '<div style="text-align:center"><a href="' || p_href || '" style="display:inline-block;background:#170a96;background-image:linear-gradient(#170a96,#170a96);color:#ffffff;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px;border:2px solid #ffcc0d">'
    || html_escape(coalesce(nullif(p_button, ''), 'Άνοιξε το Tutumu')) || '</a></div>'
    || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px;text-align:center">' || html_escape(p_footer) || '</p></div>'
$function$;
