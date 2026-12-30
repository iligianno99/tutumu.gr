-- Στατιστικά → Οδηγοί, under «Επιστροφή ανά εβδομάδα εγγραφής»: how much each welcome email helps
-- (owner, 30/12/2026). Per email: sent, button clicked, did the step it asks for within 3 days, came back to
-- the app within 3 days (user_days). «ripe» = sent at least 3 days ago, the base for the last two.
create or replace function public.admin_welcome_stats() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare res jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  with n as (
    select nt.id, nt.user_id, nt.tpl, nt.created_at as at, nt.sent_at, nt.clicked_at,
      nt.created_at <= now() - interval '3 days' as ripe
    from notifications nt join profiles p on p.id = nt.user_id
    where nt.tpl like 'welcome\_%' and p.email not like 'test-%'
  ), x as (
    select n.*,
      case n.tpl
        when 'welcome_dates' then exists (select 1 from car_due_dates d join cars c on c.id = d.car_id
          where c.owner_id = n.user_id and d.kind in ('kteo', 'insurance') and d.set_at between n.at and n.at + interval '3 days')
        when 'welcome_job' then exists (select 1 from activities a join cars c on c.id = a.car_id
          where c.owner_id = n.user_id and a.created_at between n.at and n.at + interval '3 days')
        when 'welcome_km' then exists (select 1 from car_due_dates d join cars c on c.id = d.car_id
            where c.owner_id = n.user_id and d.kind = 'service' and d.set_at between n.at and n.at + interval '3 days')
          or exists (select 1 from activities a join cars c on c.id = a.car_id
            where c.owner_id = n.user_id and a.km is not null and a.created_at between n.at and n.at + interval '3 days')
          or exists (select 1 from fuel_logs f join cars c on c.id = f.car_id
            where c.owner_id = n.user_id and f.created_at between n.at and n.at + interval '3 days')
        when 'welcome_more' then exists (select 1 from car_due_dates d join cars c on c.id = d.car_id
          where c.owner_id = n.user_id and d.kind in ('road_tax', 'tyres') and d.set_at between n.at and n.at + interval '3 days')
        when 'welcome_fuel' then exists (select 1 from fuel_logs f join cars c on c.id = f.car_id
            where c.owner_id = n.user_id and f.created_at between n.at and n.at + interval '3 days')
          or exists (select 1 from parking k join cars c on c.id = k.car_id
            where c.owner_id = n.user_id and k.created_at between n.at and n.at + interval '3 days')
      end as did,
      exists (select 1 from user_days u where u.user_id = n.user_id
        and u.day > (n.at at time zone 'Europe/Athens')::date and u.day <= (n.at at time zone 'Europe/Athens')::date + 3) as back
    from n
  )
  select jsonb_build_object(
    'since', (select min(at) from n),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
        'tpl', t.key, 'label', t.label, 'emoji', t.emoji,
        'sent', (select count(*) from x where x.tpl = t.key),
        'emailed', (select count(*) from x where x.tpl = t.key and x.sent_at is not null),
        'clicked', (select count(*) from x where x.tpl = t.key and x.clicked_at is not null),
        'ripe', (select count(*) from x where x.tpl = t.key and x.ripe),
        'did', (select count(*) from x where x.tpl = t.key and x.ripe and x.did),
        'back', (select count(*) from x where x.tpl = t.key and x.ripe and x.back)
      ) order by t.position) from email_templates t where t.key like 'welcome\_%'), '[]'),
    'drivers', (select count(distinct user_id) from x),
    'drivers_ripe', (select count(distinct user_id) from x where ripe),
    'drivers_did', (select count(distinct user_id) from x where ripe and did)
  ) into res;
  return res;
end $$;
revoke execute on function public.admin_welcome_stats() from public, anon;
grant execute on function public.admin_welcome_stats() to authenticated;
