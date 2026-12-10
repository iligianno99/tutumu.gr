-- An emoji at the start of each email subject (only in the email, not in the in-app notification), editable per template.
alter table public.email_templates add column if not exists emoji text not null default '' check (length(emoji) <= 8),
  add column if not exists def_emoji text not null default '';
alter table public.notifications add column if not exists emoji text not null default '';

update public.email_templates t set emoji = v.e, def_emoji = v.e from (values
  ('booking_requested','📅'), ('booking_by_business','📅'), ('booking_approved','✅'), ('booking_cancelled','❌'),
  ('booking_no_show','⚠️'), ('booking_tomorrow','⏰'), ('job_done','✅'), ('job_added','🔧'), ('due_reminder','🔔'),
  ('booking_request_business','📅'), ('booking_cancelled_driver','❌'), ('review_new','⭐'), ('invite_claimed','🤝'),
  ('job_rejected','⚠️'), ('business_approved','✅'), ('business_rejected','❌'),
  ('admin_new_driver','🎉'), ('admin_new_business','🎉'), ('invite','🚗')) v(k, e) where t.key = v.k;

create or replace function public.email_subject(p text, p_emoji text default '') returns text language sql immutable as $$
  select case when coalesce(p_emoji, '') = '' then '' else p_emoji || ' ' end
    || case when coalesce(p, '') ~* 'tutumu\.gr\s*$' then p else coalesce(p, '') || ' - tutumu.gr' end
$$;

create or replace function public.notify_tpl(p_user uuid, p_key text, p_vars jsonb, p_link text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t email_templates;
begin
  if p_user is null then return; end if;
  select * into t from email_templates where key = p_key;
  if t.key is null then return; end if;
  insert into notifications (user_id, channel, subject, body, link, button, emoji)
  values (p_user, case when t.email then 'email' else 'inapp' end, left(tpl_fill(t.subject, p_vars), 200), left(tpl_fill(t.body, p_vars), 4000),
          coalesce(p_link, ''), tpl_fill(t.button, p_vars), t.emoji);
end $$;
revoke execute on function public.notify_tpl(uuid, text, jsonb, text) from public, anon, authenticated;

-- brevo_send adds the " - tutumu.gr" ending; the emoji goes in front here, where it is known.
create or replace function public.send_email_notifications()
returns integer language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, nt.link, nt.button, nt.emoji, p.name,
      case when p.role = 'admin' then coalesce(nullif(public.secret('admin_alert_email'), ''), p.email) else p.email end email
    from notifications nt join profiles p on p.id = nt.user_id
    -- Notifications from before the switch were never emailed; they stay in-app only.
    where nt.channel = 'email' and nt.sent_at is null and p.email <> ''
      and nt.created_at > greatest(now() - interval '2 days', timestamptz '2026-12-09 00:00+00')
    order by nt.created_at limit 200
    for update of nt skip locked
  loop
    perform public.brevo_send(r.email, r.name, public.email_subject(r.subject, r.emoji),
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
    perform public.brevo_send(r.email, r.name, public.email_subject(subj, t.emoji), txt || E'\n\n' || link,
      public.email_html(subj, txt, btn, link, 'Λαμβάνεις αυτό το email επειδή η ' || r.bname || ' καταχώρισε το email σου ως πελάτη. Αν δεν σε αφορά, αγνόησέ το: δεν θα λάβεις άλλο.'),
      'invite');
    update invites set email_sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
