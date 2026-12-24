-- Due reminders are checked against the car's current date (owner, 24/12): a reminder remembers which date it is about
-- (notifications.meta = {car_id, kind, due_on}); if the driver changes or removes that date before the email goes out,
-- the reminder is dropped (trigger on car_due_dates, and a last check in send_email_notifications()).
alter table public.notifications add column if not exists meta jsonb;

-- Same as notify_tpl(), plus meta. Five arguments, no defaults, so existing 3/4-argument calls keep the old function.
create or replace function public.notify_tpl(p_user uuid, p_key text, p_vars jsonb, p_link text, p_meta jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare t email_templates;
begin
  if p_user is null then return; end if;
  select * into t from email_templates where key = p_key;
  if t.key is null then return; end if;
  insert into notifications (user_id, channel, subject, body, link, button, emoji, tpl, meta)
  values (p_user, case when t.email then 'email' else 'inapp' end, left(tpl_fill(t.subject, p_vars), 200), left(tpl_fill(t.body, p_vars), 4000),
          coalesce(p_link, ''), tpl_fill(t.button, p_vars), t.emoji, t.key, p_meta);
end $$;
revoke execute on function public.notify_tpl(uuid, text, jsonb, text, jsonb) from public, anon, authenticated;

create or replace function public.send_reminders()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; w int; n int := 0; today date := (now() at time zone 'Europe/Athens')::date; d int;
begin
  for r in
    select dd.car_id, dd.kind, dd.due_on, c.owner_id, c.brand || ' ' || c.model as car, c.plate, k.due_label
    from car_due_dates dd join cars c on c.id = dd.car_id join job_kinds k on k.kind = dd.kind
    where dd.due_on between today - 7 and today + 30
  loop
    d := r.due_on - today;
    foreach w in array array[30, 7, 0] loop
      if d <= w and d >= w - 7 then
        insert into reminders_sent values (r.car_id, r.kind, r.due_on, w) on conflict do nothing;
        if found then
          perform notify_tpl(r.owner_id, 'due_reminder', jsonb_build_object('προθεσμία', r.due_label, 'αυτοκίνητο', r.car, 'πινακίδα', r.plate,
            'κατάσταση', case when d < 0 then 'έληξε' when d = 0 then 'λήγει σήμερα' when d = 1 then 'αύριο' else 'σε ' || d || ' μέρες' end,
            'ημερομηνία', to_char(r.due_on, 'DD/MM/YYYY'), 'ενέργεια', due_action(r.kind)), '/garage/' || r.car_id,
            jsonb_build_object('car_id', r.car_id, 'kind', r.kind, 'due_on', r.due_on));
          n := n + 1;
        end if;
        exit;
      end if;
    end loop;
  end loop;
  return n;
end $$;
revoke execute on function public.send_reminders() from public, anon, authenticated;

-- A date changed or removed: drop its reminders that have not been emailed yet.
create or replace function public.drop_stale_due_reminders()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.due_on is not distinct from old.due_on then return new; end if;
  delete from notifications
  where tpl = 'due_reminder' and sent_at is null and meta is not null
    and meta->>'car_id' = old.car_id::text and meta->>'kind' = old.kind and meta->>'due_on' = old.due_on::text;
  return coalesce(new, old);
end $$;
drop trigger if exists due_drop_stale_reminders on public.car_due_dates;
create trigger due_drop_stale_reminders after update or delete on public.car_due_dates
  for each row execute function public.drop_stale_due_reminders();

create or replace function public.send_email_notifications()
returns integer language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, nt.link, nt.button, nt.emoji, nt.tpl, nt.meta, p.name,
      case when p.role = 'admin' then coalesce(nullif(public.secret('admin_alert_email'), ''), p.email) else p.email end email
    from notifications nt join profiles p on p.id = nt.user_id
    -- Notifications from before the switch were never emailed; they stay in-app only.
    where nt.channel = 'email' and nt.sent_at is null and p.email <> ''
      and nt.created_at > greatest(now() - interval '2 days', timestamptz '2026-12-09 00:00+00')
    order by nt.created_at limit 200
    for update of nt skip locked
  loop
    -- Last check: a due reminder goes out only if the car still has that date.
    if r.tpl = 'due_reminder' and r.meta is not null and not exists (
      select 1 from car_due_dates dd where dd.car_id::text = r.meta->>'car_id' and dd.kind = r.meta->>'kind' and dd.due_on::text = r.meta->>'due_on') then
      delete from notifications where id = r.id;
      continue;
    end if;
    perform public.brevo_send(r.email, r.name, public.email_subject(r.subject, r.emoji),
      r.body || E'\n\n' || site || '/api/n/' || r.id,
      public.email_html(r.subject, r.body, r.button, site || '/api/n/' || r.id, 'Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.'),
      'notification');
    update notifications set sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_email_notifications() from public, anon, authenticated;
