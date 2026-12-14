-- CRM pipeline: "demo" timestamp (for per-stage conversion), structured lost reason, and the stage trigger keeps them in step.
alter table public.leads add column if not exists demo_at timestamptz;
alter table public.leads add column if not exists lost_code text
  check (lost_code in ('price', 'time', 'other_tool', 'no_reply', 'not_interested', 'closed', 'other'));

create or replace function public.lead_stage() returns trigger
language plpgsql security definer set search_path = public as $$
declare rank int := array_position(array['new','contacted','demo','signed','active','paying'], new.stage);
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' and new.stage is not distinct from old.stage then return new; end if;
  new.stage_changed_at := now();
  if rank >= 2 then new.contacted_at := coalesce(new.contacted_at, now()); end if;
  if rank >= 3 then new.demo_at := coalesce(new.demo_at, now()); end if;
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

-- Leads that moved past "demo" before this column existed count as having had it.
update public.leads set demo_at = coalesce(signed_at, stage_changed_at)
where demo_at is null and stage in ('demo', 'signed', 'active', 'paying');
