-- Sales leads (admin only): businesses we want on Tutumu, their stage, contacts and conversion to sign-up and paying client.
-- A lead gets a personal sign-up link (/eggrafi/epixeirisi?lead=<token>); signing up through it links the new business
-- (never by email or phone match). Stages move on their own on sign-up and approval; "paying" is set by the admin.

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 160),
  type text, area text, address text, contact_name text, phone text, email text, website text,
  source text,
  consent text not null default 'cold' check (consent in ('cold', 'customer', 'optin')),
  consent_note text,
  do_not_contact boolean not null default false,
  stage text not null default 'new' check (stage in ('new', 'contacted', 'demo', 'signed', 'active', 'paying', 'lost')),
  lost_reason text,
  next_action text, next_at date,
  notes text,
  plan text, mrr numeric(10,2),
  business_id uuid unique references public.businesses(id) on delete set null,
  token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  stage_changed_at timestamptz not null default now(),
  contacted_at timestamptz, signed_at timestamptz, active_at timestamptz, paying_at timestamptz, lost_at timestamptz
);
create index leads_stage on public.leads (stage);
create index leads_next on public.leads (next_at) where next_at is not null;

create table public.lead_events (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads(id) on delete cascade,
  kind text not null check (kind in ('note', 'call', 'email', 'sms', 'viber', 'whatsapp', 'meeting', 'stage', 'system')),
  body text,
  from_stage text, to_stage text,
  by_user uuid default auth.uid() references auth.users(id) on delete set null,
  at timestamptz not null default now()
);
create index lead_events_lead on public.lead_events (lead_id, at desc);

alter table public.leads enable row level security;
alter table public.lead_events enable row level security;
create policy leads_admin on public.leads for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy lead_events_admin on public.lead_events for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Stage bookkeeping: timestamps for each stage reached (also when a stage is skipped) and a timeline row.
create function public.lead_stage() returns trigger
language plpgsql security definer set search_path = public as $$
declare rank int := array_position(array['new','contacted','demo','signed','active','paying'], new.stage);
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.stage is not distinct from old.stage then return new; end if;
  new.stage_changed_at := now();
  if rank >= 2 then new.contacted_at := coalesce(new.contacted_at, now()); end if;
  if rank >= 4 then new.signed_at := coalesce(new.signed_at, now()); end if;
  if rank >= 5 then new.active_at := coalesce(new.active_at, now()); end if;
  if rank >= 6 then new.paying_at := coalesce(new.paying_at, now()); end if;
  if new.stage = 'lost' then new.lost_at := now(); else new.lost_at := null; new.lost_reason := case when tg_op = 'UPDATE' then null else new.lost_reason end; end if;
  return new;
end $$;
create trigger lead_stage before insert or update on public.leads for each row execute function public.lead_stage();

create function public.lead_stage_log() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.stage is distinct from old.stage then
    insert into lead_events (lead_id, kind, from_stage, to_stage, body)
    values (new.id, 'stage', old.stage, new.stage, case when new.stage = 'lost' then new.lost_reason end);
  end if;
  return null;
end $$;
create trigger lead_stage_log after update on public.leads for each row execute function public.lead_stage_log();

-- What the sign-up page may show from a lead link (the business's own details, to prefill the form).
create function public.lead_preview(p_token text) returns table (name text, type text, address text, contact_name text, phone text, email text)
language sql stable security definer set search_path = public as $$
  select l.name, l.type, coalesce(l.address, l.area), l.contact_name, l.phone, l.email
  from leads l where l.token = p_token and l.business_id is null and l.stage <> 'lost'
$$;

-- Called right after a business signs up through a lead link: links the caller's business to the lead.
create function public.claim_lead(p_token text) returns boolean
language plpgsql security definer set search_path = public as $$
declare l leads; b uuid;
begin
  if auth.uid() is null then return false; end if;
  select * into l from leads where token = p_token and business_id is null for update;
  if not found then return false; end if;
  select id into b from businesses where owner_id = auth.uid() order by created_at limit 1;
  if b is null or exists (select 1 from leads where business_id = b) then return false; end if;
  update leads set business_id = b,
    stage = case when stage in ('new', 'contacted', 'demo', 'lost') then 'signed' else stage end
  where id = l.id;
  insert into lead_events (lead_id, kind, body) values (l.id, 'system', 'Εγγράφηκε μέσα από τον σύνδεσμο του lead.');
  return true;
end $$;

-- Approval moves a linked lead to "active".
create function public.lead_business_active() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    update leads set stage = 'active' where business_id = new.id and stage in ('new', 'contacted', 'demo', 'signed');
  end if;
  return null;
end $$;
create trigger lead_business_active after update of status on public.businesses for each row execute function public.lead_business_active();

revoke execute on function public.lead_preview(text) from public;
grant execute on function public.lead_preview(text) to anon, authenticated;
revoke execute on function public.claim_lead(text) from public, anon;
grant execute on function public.claim_lead(text) to authenticated;
