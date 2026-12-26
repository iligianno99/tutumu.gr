-- Email in the CRM, part 2 (owner, 26/12/2026): each email event names the sender («Από: name <address>») and whether
-- it came from Brevo (campaign or transactional, by its X-Mailin-* / X-Sib-* headers) or was a plain email.
create or replace function public.crm_inbound_email(p_secret text, p jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare it jsonb; v_from text; v_to text[]; v_body_addrs text[]; v_lead record; n int := 0; m int; v_dir text; v_txt text;
  v_at timestamptz; v_via text; v_hk text; v_by text; v_admin text := lower(coalesce(public.secret('admin_alert_email'), '')); v_subj text;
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
    -- Who sent it and how: Brevo marks its emails with X-Mailin-* / X-Sib-* headers (campaigns carry X-Mailin-Campaign).
    select string_agg(lower(k), ' ') into v_hk from (
      select jsonb_object_keys(case jsonb_typeof(it->'Headers') when 'object' then it->'Headers' else '{}' end) k
      union all select coalesce(x->>'Name', x->>'name', '') from jsonb_array_elements(case jsonb_typeof(it->'Headers') when 'array' then it->'Headers' else '[]' end) x) h;
    v_via := case when coalesce(v_hk, '') ~ 'x-mailin-campaign' then 'Brevo campaign'
                  when coalesce(v_hk, '') ~ '(x-mailin|x-sib)' then 'Brevo email' else 'Email' end;
    v_by := trim(coalesce(nullif(it->'From'->>'Name', '') || ' ', '') || '<' || v_from || '>');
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
          || E'\nΑπό: ' || v_by || ' · ' || v_via || E'\n\n' || trim(v_txt), 3000),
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

