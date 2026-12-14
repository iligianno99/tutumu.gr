-- CRM stages v2: Λίστα (new) > Προσπάθεια (attempt) > Επικοινωνία (contacted) > Εγγραφή (signed)
-- > Ενεργή χρήση (active: the business recorded a job or a booking) > Πελάτης (paying); lost stays.
-- «Παρουσίαση» (demo) is gone; approving a business page no longer moves the lead.
update public.leads set stage = 'contacted' where stage = 'demo';
alter table public.leads drop constraint if exists leads_stage_check;
alter table public.leads add constraint leads_stage_check
  check (stage in ('new', 'attempt', 'contacted', 'signed', 'active', 'paying', 'lost'));
alter table public.leads add column if not exists attempt_at timestamptz;

create or replace function public.lead_stage() returns trigger
language plpgsql security definer set search_path = public as $$
declare rank int := array_position(array['new','attempt','contacted','signed','active','paying'], new.stage);
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.stage is not distinct from old.stage then return new; end if;
  new.stage_changed_at := now();
  if rank >= 2 then new.attempt_at := coalesce(new.attempt_at, now()); end if;
  if rank >= 3 then new.contacted_at := coalesce(new.contacted_at, now()); end if;
  if rank >= 4 then new.signed_at := coalesce(new.signed_at, now()); end if;
  if rank >= 5 then new.active_at := coalesce(new.active_at, now()); end if;
  if rank >= 6 then new.paying_at := coalesce(new.paying_at, now()); end if;
  if new.stage = 'lost' then new.lost_at := now();
  else
    new.lost_at := null;
    if tg_op = 'UPDATE' then new.lost_reason := null; new.lost_code := null; end if;
  end if;
  return new;
end $$;

create or replace function public.lead_claim_on_business() returns trigger
language plpgsql security definer set search_path = public as $$
declare tok text; l uuid;
begin
  select u.raw_user_meta_data->>'lead' into tok from auth.users u where u.id = new.owner_id;
  if tok is null or tok = '' then return null; end if;
  select id into l from leads where token = tok and business_id is null for update;
  if l is null then return null; end if;
  update leads set business_id = new.id,
    stage = case when stage in ('new', 'attempt', 'contacted', 'lost') then 'signed' else stage end
  where id = l;
  insert into lead_events (lead_id, kind, body, by_user) values (l, 'system', 'Εγγράφηκε μέσα από τον σύνδεσμο του lead.', null);
  return null;
end $$;

-- Page approval: only a note on the lead's timeline now.
create or replace function public.lead_business_active() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'active' and old.status is distinct from 'active' then
    insert into lead_events (lead_id, kind, body)
    select id, 'system', 'Εγκρίθηκε η σελίδα της επιχείρησης.' from leads where business_id = new.id;
  end if;
  return null;
end $$;

-- First real use: the business records a job, books a customer itself, or approves/completes a booking.
create or replace function public.lead_business_used() returns trigger
language plpgsql security definer set search_path = public as $$
declare what text;
begin
  if new.business_id is null then return null; end if;
  if tg_table_name = 'activities' then what := 'Πρώτη εργασία στο Tutumu.';
  elsif new.booked_by = 'business' or new.status in ('approved', 'completed') then what := 'Πρώτο ραντεβού στο Tutumu.';
  else return null; end if;
  with u as (
    update leads set stage = 'active' where business_id = new.business_id and stage in ('new', 'attempt', 'contacted', 'signed') returning id
  ) insert into lead_events (lead_id, kind, body) select id, 'system', what from u;
  return null;
end $$;

drop trigger if exists lead_business_used on public.activities;
create trigger lead_business_used after insert on public.activities for each row execute function public.lead_business_used();
drop trigger if exists lead_business_used on public.bookings;
create trigger lead_business_used after insert or update of status on public.bookings for each row execute function public.lead_business_used();
