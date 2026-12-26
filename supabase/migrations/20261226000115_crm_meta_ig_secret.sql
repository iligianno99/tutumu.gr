-- Meta webhooks: accept the Instagram app secret too (Vault `meta_ig_app_secret`, Instagram-login webhooks are signed
-- with it), read messages sent as entry[].changes[] as well, and keep the failed-signature status (return -1, no exception).
create or replace function public.meta_inbound(p_body text, p_sig text, p_names jsonb default '{}')
returns int language plpgsql security definer set search_path = public as $$
declare v_secret text := public.secret('meta_app_secret'); v_ig text := public.secret('meta_ig_app_secret'); p jsonb; e jsonb; m jsonb; v_plat text; v_own text;
  v_sid text; v_dir text; v_text text; v_lead uuid; v_name text; v_user text; v_at timestamptz; n int := 0;
begin
  -- Facebook-login webhooks are signed with the Meta app secret; Instagram-login ones with the Instagram app secret.
  if p_sig is null or p_sig not in (
       'sha256=' || encode(extensions.hmac(convert_to(p_body, 'UTF8'), convert_to(coalesce(v_secret, ''), 'UTF8'), 'sha256'), 'hex'),
       'sha256=' || encode(extensions.hmac(convert_to(p_body, 'UTF8'), convert_to(coalesce(v_ig, ''), 'UTF8'), 'sha256'), 'hex'))
     or (v_secret is null and v_ig is null) then
    -- no exception: it would roll back the status row the setup page shows
    insert into meta_status (id, last_at, last_ok) values (1, now(), false) on conflict (id) do update set last_at = now(), last_ok = false;
    return -1;
  end if;
  insert into meta_status (id, last_at, last_ok) values (1, now(), true) on conflict (id) do update set last_at = now(), last_ok = true;
  p := p_body::jsonb;
  v_plat := case p->>'object' when 'page' then 'messenger' when 'instagram' then 'instagram' end;
  if v_plat is null then return 0; end if;
  for e in select * from jsonb_array_elements(coalesce(p->'entry', '[]')) loop
    v_own := e->>'id';
    -- messages come as entry[].messaging[], or as entry[].changes[] {field: messages, value} (Instagram login, dashboard tests)
    for m in select x from jsonb_array_elements(coalesce(e->'messaging', '[]')) x
             union all select c->'value' from jsonb_array_elements(coalesce(e->'changes', '[]')) c where c->>'field' = 'messages' loop
      continue when m->'message' is null or coalesce((m->'message'->>'is_deleted')::boolean, false);
      if coalesce((m->'message'->>'is_echo')::boolean, false) or m->'sender'->>'id' = v_own then
        v_dir := 'out'; v_sid := m->'recipient'->>'id';
      else
        v_dir := 'in'; v_sid := m->'sender'->>'id';
      end if;
      continue when v_sid is null or v_sid = v_own;
      v_text := coalesce(nullif(trim(m->'message'->>'text'), ''),
        case when jsonb_array_length(coalesce(m->'message'->'attachments', '[]')) > 0 then '(συνημμένο: ' || coalesce(m->'message'->'attachments'->0->>'type', 'αρχείο') || ')' else '(μήνυμα)' end);
      v_at := case when (m->>'timestamp') ~ '^\d{13}$' then to_timestamp((m->>'timestamp')::bigint / 1000.0)
                   when (m->>'timestamp') ~ '^\d{10}$' then to_timestamp((m->>'timestamp')::bigint) else now() end;
      v_name := nullif(p_names->v_sid->>'name', ''); v_user := nullif(lower(p_names->v_sid->>'username'), '');
      select lead_id into v_lead from lead_social_ids where platform = v_plat and sid = v_sid;
      if v_lead is null and v_plat = 'instagram' and v_user is not null then
        select l.id into v_lead from leads l where public.ig_handle(l.instagram) = v_user order by l.created_at limit 1;
        if v_lead is not null then
          insert into lead_social_ids (platform, sid, lead_id, name, username) values (v_plat, v_sid, v_lead, v_name, v_user) on conflict do nothing;
          delete from meta_inbox where platform = v_plat and sid = v_sid;
        end if;
      end if;
      if v_lead is not null then
        insert into lead_events (lead_id, kind, body, at, ext_id)
        values (v_lead, v_plat, left((case v_dir when 'out' then '↗ Στάλθηκε' else '↙ Απάντηση' end) || E'\n\n' || v_text, 3000), v_at, m->'message'->>'mid')
        on conflict (lead_id, ext_id) where ext_id is not null do nothing;
        if found then n := n + 1; end if;
      else
        insert into meta_inbox (platform, sid, name, username, preview, last_at)
        values (v_plat, v_sid, v_name, v_user, left((case v_dir when 'out' then '↗ ' else '↙ ' end) || v_text, 160), v_at)
        on conflict (platform, sid) do update set n = meta_inbox.n + 1, last_at = excluded.last_at, preview = excluded.preview,
          name = coalesce(excluded.name, meta_inbox.name), username = coalesce(excluded.username, meta_inbox.username);
      end if;
    end loop;
  end loop;
  delete from meta_inbox where last_at < now() - interval '30 days';
  return n;
end $$;
revoke all on function public.meta_inbound(text, text, jsonb) from public;
revoke all on function public.meta_inbound(text, text, jsonb) from public;
grant execute on function public.meta_inbound(text, text, jsonb) to anon, authenticated;

create or replace function public.meta_setup() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('verify_token', public.secret('meta_verify_token'), 'has_secret', public.secret('meta_app_secret') is not null,
    'has_ig_secret', public.secret('meta_ig_app_secret') is not null);
end $$;
revoke all on function public.meta_setup() from public, anon;
grant execute on function public.meta_setup() to authenticated;
