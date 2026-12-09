-- Emails for admin accounts (new sign-ups, etc.) go to the address in the Vault secret `admin_alert_email`, if set,
-- instead of the admin account's own address.
create or replace function public.send_email_notifications() returns int
language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, nt.link, p.name,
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
