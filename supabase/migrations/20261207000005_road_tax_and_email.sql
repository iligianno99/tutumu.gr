-- 1. Road tax (τέλη κυκλοφορίας) as a tracked due date. Paid once a year; due by 31 December.
update public.job_kinds set position = position + 1 where position >= 3;
insert into public.job_kinds (kind, due_label, job_label, months, is_due, position)
values ('road_tax', 'Τέλη κυκλοφορίας', 'Πληρωμή τελών κυκλοφορίας', 12, true, 3);

-- 2. Sending email notifications through Resend.
-- Off until two secrets exist in Supabase Vault (Project → Vault, or SQL):
--   select vault.create_secret('re_…', 'resend_api_key');
--   select vault.create_secret('Tutumu <noreply@your-verified-domain>', 'email_from');
-- Optional: select vault.create_secret('https://tutumu.gr', 'site_url');
-- Every 10 minutes the job sends email notifications not yet sent (only those from the last
-- 2 days, so turning it on does not send old ones) and marks them with sent_at.
create extension if not exists pg_net;

create function public.secret(p_name text) returns text
language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name limit 1
$$;
revoke execute on function public.secret(text) from public, anon, authenticated;

create function public.html_escape(t text) returns text language sql immutable as $$
  select replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;')
$$;

create function public.send_email_notifications() returns int
language plpgsql security definer set search_path = public as $$
declare
  api_key text := public.secret('resend_api_key');
  sender text := public.secret('email_from');
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if api_key is null or sender is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, p.email, p.name
    from notifications nt join profiles p on p.id = nt.user_id
    where nt.channel = 'email' and nt.sent_at is null and nt.created_at > now() - interval '2 days' and p.email <> ''
    order by nt.created_at limit 200
    for update of nt skip locked
  loop
    perform net.http_post(
      url := 'https://api.resend.com/emails',
      headers := jsonb_build_object('Authorization', 'Bearer ' || api_key, 'Content-Type', 'application/json'),
      body := jsonb_build_object(
        'from', sender,
        'to', jsonb_build_array(r.email),
        'subject', r.subject,
        'text', r.body || E'\n\n' || site || '/eidopoiiseis',
        'html', '<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto;padding:24px;color:#15132b">'
          || '<div style="background:#170a96;color:#fff;border-radius:14px 14px 0 0;padding:16px 20px;font-weight:800;font-size:20px">tutumu</div>'
          || '<div style="border:1px solid #e4e2f0;border-top:0;border-radius:0 0 14px 14px;padding:20px">'
          || '<h2 style="margin:0 0 10px;font-size:20px">' || html_escape(r.subject) || '</h2>'
          || '<p style="margin:0 0 18px;line-height:1.5">' || html_escape(r.body) || '</p>'
          || '<a href="' || site || '/garage" style="display:inline-block;background:#ffcc0d;color:#170a96;font-weight:700;text-decoration:none;padding:12px 18px;border-radius:12px">Άνοιξε το Tutumu</a>'
          || '</div><p style="color:#5f5c78;font-size:12px;margin-top:14px">Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.</p></div>'));
    update notifications set sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_email_notifications() from public, anon, authenticated;

select cron.schedule('tutumu-send-emails', '*/10 * * * *', 'select public.send_email_notifications()');
