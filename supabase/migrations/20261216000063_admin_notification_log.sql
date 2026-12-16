-- Admin «Μηνύματα» page, second part: what went out recently and what the daily jobs will send next.
-- admin_notification_log(p_days, p_ahead) returns
--   recent:   notifications and customer invitations of the last p_days days (newest first, at most 300),
--   upcoming: what the scheduled jobs will send in the next p_ahead days, worked out from the same rules
--             (send_reminders, booking_reminders, nudge_no_car; keep them in step). Service-by-km reminders
--             depend on the km a driver enters, so they cannot be foreseen and are not listed.
-- Cron times are UTC (see cron.job): reminders 06:00, no-car nudges 08:00, booking reminders 15:00.

create or replace function public.admin_notification_log(p_days int default 7, p_ahead int default 7)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  p_days := least(greatest(coalesce(p_days, 7), 1), 90);
  p_ahead := least(greatest(coalesce(p_ahead, 7), 1), 30);

  with recent as (
    select nt.created_at as at, coalesce(nt.tpl, case when exists (select 1 from admin_messages m where m.user_id = nt.user_id
             and abs(extract(epoch from m.created_at - nt.created_at)) < 5) then 'admin_message' else '' end) as tpl,
      nt.emoji, nt.subject, nt.user_id, p.name, p.role::text as role, p.email like 'test-%' as test,
      nt.channel = 'email' as email,
      case when nt.channel <> 'email' then 'inapp'
           when nt.sent_at is not null then 'sent'
           when nt.created_at > now() - interval '2 days' then 'queued'
           else 'not_sent' end as status,
      nt.sent_at, nt.read_at, nt.clicked_at, nt.link
    from notifications nt join profiles p on p.id = nt.user_id
    where nt.created_at > now() - make_interval(days => p_days)
    union all
    select i.created_at, 'invite', '✉️', 'Πρόσκληση από ' || z.name, null, coalesce(nullif(i.name, ''), i.email), 'customer', i.email like 'test-%',
      true, case when i.email_sent_at is not null then 'sent' when coalesce(i.email, '') = '' then 'inapp' else 'queued' end,
      i.email_sent_at, null, i.claimed_at, null
    from invites i join businesses z on z.id = i.business_id
    where i.created_at > now() - make_interval(days => p_days)
  ),
  runs as (
    select d::date as day, (d::date + t.tm) at time zone 'UTC' as at, t.job
    from generate_series(current_date, current_date + p_ahead, interval '1 day') d
    cross join (values ('due', time '06:00'), ('nocar', time '08:00'), ('booking', time '15:00')) t(job, tm)
  ),
  due as (
    select distinct on (x.car_id, x.kind, x.due_on, x.w) x.*
    from (
      select r.at, dd.car_id, dd.kind, dd.due_on, c.owner_id, c.brand || ' ' || c.model as car, c.plate, k.due_label,
        dd.due_on - (r.at at time zone 'Europe/Athens')::date as d,
        case when dd.due_on - (r.at at time zone 'Europe/Athens')::date between 23 and 30 then 30
             when dd.due_on - (r.at at time zone 'Europe/Athens')::date between 0 and 7 then 7
             when dd.due_on - (r.at at time zone 'Europe/Athens')::date between -7 and -1 then 0 end as w
      from runs r
      join car_due_dates dd on dd.due_on between r.day - 8 and r.day + 31
      join cars c on c.id = dd.car_id join job_kinds k on k.kind = dd.kind
      where r.job = 'due' and r.at > now() and r.at <= now() + make_interval(days => p_ahead)
    ) x
    where x.w is not null
      and not exists (select 1 from reminders_sent s where s.car_id = x.car_id and s.kind = x.kind and s.due_on = x.due_on and s.days_before = x.w)
    order by x.car_id, x.kind, x.due_on, x.w, x.at
  ),
  nocar as (
    select p.id, p.name, p.email, p.created_at, k.tpl,
      (select min(r.at) from runs r where r.job = 'nocar' and r.at > now()
         and r.at >= p.created_at + make_interval(days => k.after)) as at
    from profiles p
    cross join (values ('no_car_1', 1), ('no_car_2', 4)) k(tpl, after)
    where p.role = 'owner' and p.email not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at > now() - interval '6 days'
      and not exists (select 1 from cars c where c.owner_id = p.id)
      and not exists (select 1 from notifications nt where nt.user_id = p.id and nt.tpl = k.tpl)
  ),
  upcoming as (
    select due.at, 'due_reminder' as tpl, due.owner_id as user_id, p.name, p.email like 'test-%' as test,
      due.due_label || ' · ' || due.car || ' ' || due.plate as what,
      'λήγει ' || to_char(due.due_on, 'DD/MM/YYYY') || case when due.w = 0 then ' · μετά τη λήξη' else ' · ' || due.w || ' μέρες πριν' end as why,
      '/diaxeirisi/xristes/' || due.owner_id || '/' || due.car_id as link
    from due join profiles p on p.id = due.owner_id
    union all
    select r.at, 'booking_tomorrow', bk.owner_id, p.name, p.email like 'test-%',
      z.name || coalesce(' · ' || s.name, ''),
      'ραντεβού ' || to_char(bk.starts_at at time zone 'Europe/Athens', 'DD/MM HH24:MI'),
      '/diaxeirisi/xristes/' || bk.owner_id
    from runs r
    join bookings bk on bk.status = 'approved' and (bk.starts_at at time zone 'Europe/Athens')::date = (r.at at time zone 'Europe/Athens')::date + 1
    join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    join profiles p on p.id = bk.owner_id
    where r.job = 'booking' and r.at > now() and r.at <= now() + make_interval(days => p_ahead)
    union all
    select n.at, n.tpl, n.id, n.name, false, 'Δεν έχει προσθέσει αυτοκίνητο',
      'εγγραφή ' || to_char(n.created_at at time zone 'Europe/Athens', 'DD/MM') || case when n.tpl = 'no_car_2' then ' · μόνο αν ακόμα δεν έχει' else '' end,
      '/diaxeirisi/xristes/' || n.id
    from nocar n
    where n.at is not null and n.at <= least(n.created_at + interval '6 days', now() + make_interval(days => p_ahead))
  )
  select jsonb_build_object(
    'recent', coalesce((select jsonb_agg(to_jsonb(x) order by x.at desc) from (select * from recent order by at desc limit 300) x), '[]'),
    'upcoming', coalesce((select jsonb_agg(to_jsonb(u) order by u.at, u.tpl) from upcoming u), '[]'),
    'days', p_days, 'ahead', p_ahead
  ) into res;
  return res;
end $$;

revoke all on function public.admin_notification_log(int, int) from public, anon;
grant execute on function public.admin_notification_log(int, int) to authenticated;
