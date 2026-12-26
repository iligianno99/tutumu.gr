-- Email in the CRM (owner, 26/12/2026): emails sent with Bcc log@crm.tutumu.gr, or forwarded there, reach Brevo's
-- inbound parsing (MX of crm.tutumu.gr), which posts them to /api/inbound/<secret>; crm_inbound_email() finds the
-- lead by address and writes an «email» event in its history. Not an inbox: unmatched emails are not stored.

-- Path secret for the webhook, generated here and never shown (read only by admin code to register the webhook).
do $$ begin
  if not exists (select 1 from vault.secrets where name = 'crm_inbound_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(24), 'hex'), 'crm_inbound_secret', 'CRM inbound email webhook path');
  end if;
end $$;

alter table public.lead_events add column if not exists ext_id text;
create unique index if not exists lead_events_ext_id on public.lead_events (lead_id, ext_id) where ext_id is not null;

-- What arrived (metadata only; a body is kept only for mailbox verification messages, e.g. Zoho/Gmail forwarding codes).
create table if not exists public.crm_inbound_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  sender text,
  subject text,
  matched int not null default 0,
  note text
);
alter table public.crm_inbound_log enable row level security;
drop policy if exists crm_inbound_log_admin on public.crm_inbound_log;
create policy crm_inbound_log_admin on public.crm_inbound_log for select using (public.is_admin());

create or replace function public.crm_inbound_email(p_secret text, p jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare it jsonb; v_from text; v_to text[]; v_body_addrs text[]; v_lead record; n int := 0; m int; v_dir text; v_txt text;
  v_at timestamptz; v_admin text := lower(coalesce(public.secret('admin_alert_email'), '')); v_subj text;
begin
  if p_secret is null or p_secret is distinct from public.secret('crm_inbound_secret') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  for it in select * from jsonb_array_elements(coalesce(p->'items', '[]'::jsonb)) loop
    v_from := lower(coalesce(it->'From'->>'Address', ''));
    v_subj := left(coalesce(it->>'Subject', ''), 200);
    select coalesce(array_agg(distinct lower(x->>'Address')), '{}') into v_to
      from jsonb_array_elements(coalesce(it->'To', '[]'::jsonb) || coalesce(it->'Cc', '[]'::jsonb)) x;
    select coalesce(array_agg(distinct lower(r[1])), '{}') into v_body_addrs
      from regexp_matches(coalesce(it->>'RawTextBody', ''), '([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})', 'g') r;
    begin v_at := coalesce((it->>'SentAtDate')::timestamptz, now()); exception when others then v_at := now(); end;
    if v_at > now() + interval '1 day' or v_at < now() - interval '2 years' then v_at := now(); end if;
    m := 0;
    -- Mailbox verification (forwarding set-up): keep it so the admin can read the code.
    if v_from ~ '(zoho|google|gmail)\.' and v_subj ~* '(verif|confirm|επιβεβαί|forward|προώθ)' then
      insert into crm_inbound_log (sender, subject, note) values (v_from, v_subj, left(coalesce(it->>'RawTextBody', ''), 2000));
      continue;
    end if;
    for v_lead in
      select l.id, lower(l.email) as em from leads l
      where coalesce(l.email, '') <> '' and lower(l.email) = any (v_to || v_from || v_body_addrs)
        and lower(l.email) !~ '@(crm\.)?tutumu\.gr$' and lower(l.email) <> v_admin
    loop
      v_dir := case when v_lead.em = any (v_to) then 'out' else 'in' end;
      v_txt := nullif(trim(coalesce(it->>'ExtractedMarkdownMessage', '')), '');
      if v_txt is null or (v_from <> v_lead.em and v_dir = 'in') then v_txt := coalesce(it->>'RawTextBody', ''); end if;
      insert into lead_events (lead_id, kind, body, at, ext_id)
      values (v_lead.id, 'email',
        left((case v_dir when 'out' then '↗ Στάλθηκε' else '↙ Απάντηση' end) || case when v_subj <> '' then ': ' || v_subj else '' end
          || E'\n\n' || trim(v_txt), 3000),
        v_at, nullif(it->>'MessageId', '') || ':' || v_dir)
      on conflict (lead_id, ext_id) where ext_id is not null do nothing;
      if found then m := m + 1; end if;
    end loop;
    insert into crm_inbound_log (sender, subject, matched) values (v_from, v_subj, m);
    n := n + m;
  end loop;
  delete from crm_inbound_log where at < now() - interval '90 days';
  return n;
end $$;
revoke all on function public.crm_inbound_email(text, jsonb) from public;
grant execute on function public.crm_inbound_email(text, jsonb) to anon, authenticated;

-- For the admin page: the secret (to register the webhook URL with Brevo) and the recent arrivals.
create or replace function public.crm_inbound_secret()
returns text language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.secret('crm_inbound_secret');
end $$;
revoke all on function public.crm_inbound_secret() from public, anon;
grant execute on function public.crm_inbound_secret() to authenticated;
