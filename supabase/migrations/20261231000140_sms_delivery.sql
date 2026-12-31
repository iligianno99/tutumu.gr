-- SMS delivery reports from Brevo (owner 31/12/2026): a soft bounce (phone off, no signal) is sent again once, 2 hours later.
alter table sms_log add column if not exists provider_id text, add column if not exists delivery text,
  add column if not exists delivered_at timestamptz, add column if not exists retry_of uuid references sms_log(id) on delete set null,
  add column if not exists not_before timestamptz;
create index if not exists sms_log_provider on sms_log(provider_id) where provider_id is not null;

-- send_sms: keep Brevo's messageId, and wait for not_before (retries).
create or replace function public.send_sms() returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; hr int := extract(hour from now() at time zone 'Europe/Athens'); req bigint;
begin
  for r in select l.id, h.status_code, h.content, h.error_msg from sms_log l join net._http_response h on h.id = l.req_id where l.status = 'sending' loop
    update sms_log set
      status = case when r.status_code between 200 and 299 then 'sent' when r.status_code = 402 then 'no_credits' else 'failed' end,
      reason = case when r.status_code between 200 and 299 then '' when r.status_code = 402 then 'Δεν υπάρχουν SMS credits στο Brevo'
               else left(coalesce(r.status_code::text || ' ', '') || coalesce(r.content, r.error_msg, ''), 300) end,
      sent_at = case when r.status_code between 200 and 299 then now() end,
      provider_id = case when r.status_code between 200 and 299 then (select j->>'messageId' from (select r.content::jsonb j) x where r.content ~ '^\s*\{') end
    where id = r.id;
  end loop;
  update sms_log set status = 'failed', reason = 'Καμία απάντηση από το Brevo' where status = 'sending' and created_at < now() - interval '1 day';
  update sms_log set status = 'skipped', reason = 'Έληξε πριν σταλεί' where status = 'queued' and coalesce(not_before, created_at) < now() - interval '20 hours';
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in select * from sms_log where status = 'queued' and coalesce(not_before, created_at) <= now() and (tpl = 'parking_ending' or hr between 9 and 20)
    order by created_at limit 50 for update skip locked loop
    req := public.brevo_sms(r.phone, public.sms_text(r.body, r.code), r.tpl);
    update sms_log set status = case when req is null then 'failed' else 'sending' end, req_id = req,
      reason = case when req is null then 'Λείπει το κλειδί Brevo' else '' end where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.send_sms() from public, anon, authenticated;

-- Brevo's SMS webhook (path key = Vault crm_inbound_secret). Matches by messageId, else the latest SMS to that number in 3 days.
create or replace function public.sms_delivery_event(p_secret text, p jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare e jsonb; ev text; mid text; num text; row_ sms_log; n int := 0; kind text;
begin
  if p_secret is null or p_secret is distinct from public.secret('crm_inbound_secret') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  for e in select * from jsonb_array_elements(case when jsonb_typeof(p) = 'array' then p else jsonb_build_array(p) end) loop
    ev := lower(coalesce(e->>'msg_status', e->>'event', e->>'status', ''));
    kind := case when ev like '%deliver%' then 'delivered' when ev like '%soft%' then 'soft_bounce'
                 when ev like '%hard%' then 'hard_bounce' when ev ~ '(reject|block|skip|error|fail)' then 'failed' else null end;
    continue when kind is null;
    mid := nullif(coalesce(e->>'messageId', e->>'message_id', e->>'id'), '');
    num := regexp_replace(coalesce(e->>'to', e->>'recipient', ''), '\D', '', 'g');
    row_ := null;
    if mid is not null then select * into row_ from sms_log where provider_id = mid limit 1; end if;
    if row_.id is null and length(num) >= 10 then
      select * into row_ from sms_log where status = 'sent' and right(regexp_replace(phone, '\D', '', 'g'), 10) = right(num, 10)
        and sent_at > now() - interval '3 days' and (delivery is null or delivery = 'soft_bounce') order by sent_at desc limit 1;
    end if;
    continue when row_.id is null;
    update sms_log set delivery = kind, delivered_at = case when kind = 'delivered' then now() else delivered_at end where id = row_.id;
    -- One retry for a soft bounce of an original SMS, 2 hours later (send_sms keeps 09:00–21:00 except parking).
    if kind = 'soft_bounce' and row_.retry_of is null and not exists (select 1 from sms_log where retry_of = row_.id)
       and row_.tpl not in ('parking_ending', 'test', 'admin') then
      insert into sms_log (user_id, notification_id, booking_id, name, tpl, phone, body, link, status, reason, retry_of, not_before)
      values (row_.user_id, row_.notification_id, row_.booking_id, row_.name, row_.tpl, row_.phone, row_.body, row_.link, 'queued',
              'Ξανά μετά από soft bounce', row_.id, now() + interval '2 hours');
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.sms_delivery_event(text, jsonb) from public;
grant execute on function public.sms_delivery_event(text, jsonb) to anon, authenticated;
