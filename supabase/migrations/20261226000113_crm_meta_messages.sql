-- Messenger and Instagram in the CRM (owner, 26/12/2026): messages to and from the Tutumu Page and Instagram account
-- reach /api/meta (Meta webhooks); meta_inbound() checks Meta's signature with the Vault secret `meta_app_secret`
-- (set by the owner), writes known senders into the lead's history and keeps unknown ones in meta_inbox (name, last
-- preview, 30 days) until the admin links them to a lead. Instagram usernames that match a lead's Instagram link at once.

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'meta_verify_token') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(16), 'hex'), 'meta_verify_token', 'Meta webhook verify token');
  end if;
end $$;

create table if not exists public.lead_social_ids (
  platform text not null check (platform in ('messenger', 'instagram')),
  sid text not null,
  lead_id uuid not null references public.leads(id) on delete cascade,
  name text,
  username text,
  at timestamptz not null default now(),
  primary key (platform, sid)
);
create index if not exists lead_social_ids_lead on public.lead_social_ids (lead_id);
alter table public.lead_social_ids enable row level security;
drop policy if exists lead_social_ids_admin on public.lead_social_ids;
create policy lead_social_ids_admin on public.lead_social_ids for all using (public.is_admin()) with check (public.is_admin());

create table if not exists public.meta_inbox (
  id bigserial primary key,
  platform text not null check (platform in ('messenger', 'instagram')),
  sid text not null,
  name text,
  username text,
  preview text,
  n int not null default 1,
  last_at timestamptz not null default now(),
  unique (platform, sid)
);
alter table public.meta_inbox enable row level security;
drop policy if exists meta_inbox_admin on public.meta_inbox;
create policy meta_inbox_admin on public.meta_inbox for select using (public.is_admin());

create table if not exists public.meta_status (id int primary key default 1 check (id = 1), last_at timestamptz, last_ok boolean);
alter table public.meta_status enable row level security;
drop policy if exists meta_status_admin on public.meta_status;
create policy meta_status_admin on public.meta_status for select using (public.is_admin());

-- Instagram handle from a stored link or @name, lower case.
create or replace function public.ig_handle(v text) returns text language sql immutable as $$
  select nullif(lower(coalesce(substring(v from '(?i)instagram\.com/@?([^/?#\s]+)'), substring(trim(coalesce(v, '')) from '^@?([\w.]{2,60})$'))), '')
$$;

create or replace function public.meta_inbound(p_body text, p_sig text, p_names jsonb default '{}')
returns int language plpgsql security definer set search_path = public as $$
declare v_secret text := public.secret('meta_app_secret'); p jsonb; e jsonb; m jsonb; v_plat text; v_own text;
  v_sid text; v_dir text; v_text text; v_lead uuid; v_name text; v_user text; v_at timestamptz; n int := 0;
begin
  if v_secret is null or p_sig is null
     or p_sig <> 'sha256=' || encode(extensions.hmac(convert_to(p_body, 'UTF8'), convert_to(v_secret, 'UTF8'), 'sha256'), 'hex') then
    insert into meta_status (id, last_at, last_ok) values (1, now(), false) on conflict (id) do update set last_at = now(), last_ok = false;
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into meta_status (id, last_at, last_ok) values (1, now(), true) on conflict (id) do update set last_at = now(), last_ok = true;
  p := p_body::jsonb;
  v_plat := case p->>'object' when 'page' then 'messenger' when 'instagram' then 'instagram' end;
  if v_plat is null then return 0; end if;
  for e in select * from jsonb_array_elements(coalesce(p->'entry', '[]')) loop
    v_own := e->>'id';
    for m in select * from jsonb_array_elements(coalesce(e->'messaging', '[]')) loop
      continue when m->'message' is null or coalesce((m->'message'->>'is_deleted')::boolean, false);
      if coalesce((m->'message'->>'is_echo')::boolean, false) or m->'sender'->>'id' = v_own then
        v_dir := 'out'; v_sid := m->'recipient'->>'id';
      else
        v_dir := 'in'; v_sid := m->'sender'->>'id';
      end if;
      continue when v_sid is null or v_sid = v_own;
      v_text := coalesce(nullif(trim(m->'message'->>'text'), ''),
        case when jsonb_array_length(coalesce(m->'message'->'attachments', '[]')) > 0 then '(συνημμένο: ' || coalesce(m->'message'->'attachments'->0->>'type', 'αρχείο') || ')' else '(μήνυμα)' end);
      v_at := coalesce(to_timestamp((m->>'timestamp')::bigint / 1000.0), now());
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
grant execute on function public.meta_inbound(text, text, jsonb) to anon, authenticated;

create or replace function public.meta_verify(p_token text) returns boolean language sql security definer set search_path = public as $$
  select p_token is not null and p_token = public.secret('meta_verify_token')
$$;
revoke all on function public.meta_verify(text) from public;
grant execute on function public.meta_verify(text) to anon, authenticated;

-- Admin: setup facts (verify token; whether the app secret is set) and linking an unknown sender to a lead.
create or replace function public.meta_setup() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object('verify_token', public.secret('meta_verify_token'), 'has_secret', public.secret('meta_app_secret') is not null);
end $$;
revoke all on function public.meta_setup() from public, anon;
grant execute on function public.meta_setup() to authenticated;

create or replace function public.meta_link(p_inbox bigint, p_lead uuid) returns void language plpgsql security definer set search_path = public as $$
declare r meta_inbox;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from meta_inbox where id = p_inbox;
  if r.id is null then raise exception 'Δεν βρέθηκε η συνομιλία.'; end if;
  insert into lead_social_ids (platform, sid, lead_id, name, username) values (r.platform, r.sid, p_lead, r.name, r.username)
  on conflict (platform, sid) do update set lead_id = excluded.lead_id;
  insert into lead_events (lead_id, kind, body, at, by_user)
  values (p_lead, r.platform, 'Συνδέθηκε ' || case r.platform when 'instagram' then 'Instagram' else 'Messenger' end
    || coalesce(' ' || coalesce('@' || r.username, r.name), '') || E'\nΤελευταίο μήνυμα: ' || coalesce(r.preview, ''), r.last_at, auth.uid());
  delete from meta_inbox where id = p_inbox;
end $$;
revoke all on function public.meta_link(bigint, uuid) from public, anon;
grant execute on function public.meta_link(bigint, uuid) to authenticated;

create or replace function public.meta_dismiss(p_inbox bigint) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from meta_inbox where id = p_inbox;
end $$;
revoke all on function public.meta_dismiss(bigint) from public, anon;
grant execute on function public.meta_dismiss(bigint) to authenticated;
