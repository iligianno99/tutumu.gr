-- CRM: three pipelines and customer health.
-- Sales stays on `leads` (until «Πελάτης»). Renewal and Upselling are rows in `deals`, one per opportunity, tied to a lead.
-- Customer health: admin_business_health() scores each business 0–100 from what it set up and how it uses Tutumu.

alter table public.leads
  add column if not exists renews_at date,              -- end of the current paid period (set with «Πελάτης»)
  add column if not exists renew_months int not null default 12 check (renew_months between 1 and 36);

create table if not exists public.deals (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  pipeline text not null check (pipeline in ('renewal', 'upsell')),
  stage text not null,
  product text,                                          -- upsell: key from DEAL_PRODUCTS (lib/deals.ts); renewal: null
  title text,
  amount numeric(10, 2),                                 -- € : per month if `monthly`, else once
  monthly boolean not null default true,
  due_at date,                                           -- renewal: the renewal date; upsell: expected close
  next_action text,
  next_at date,
  lost_code text,
  lost_reason text,
  notes text,
  created_at timestamptz not null default now(),
  stage_changed_at timestamptz not null default now(),
  closed_at timestamptz,
  constraint deals_stage check (
    (pipeline = 'renewal' and stage in ('upcoming', 'contacted', 'offer', 'won', 'lost'))
    or (pipeline = 'upsell' and stage in ('idea', 'contacted', 'offer', 'won', 'lost')))
);
create index if not exists deals_lead on public.deals (lead_id);
create index if not exists deals_open on public.deals (pipeline, stage) where closed_at is null;
-- one open renewal per lead and renewal date
create unique index if not exists deals_one_renewal on public.deals (lead_id, due_at) where pipeline = 'renewal';

alter table public.deals enable row level security;
drop policy if exists deals_admin on public.deals;
create policy deals_admin on public.deals for all using (public.is_admin()) with check (public.is_admin());

-- Stage bookkeeping, timeline rows and what a won/lost deal does to the lead.
create or replace function public.deal_stage()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  l public.leads;
  sl text[] := array['upcoming','idea','contacted','offer','won','lost'];
  names text[] := array['Προς ανανέωση','Ευκαιρία','Επικοινωνία','Πρόταση','Κερδήθηκε','Χάθηκε'];
  what text := case new.pipeline when 'renewal' then 'Ανανέωση' else 'Upselling' end;
  nm text;
begin
  if tg_op = 'UPDATE' and new.stage is not distinct from old.stage then return new; end if;
  new.stage_changed_at := now();
  new.closed_at := case when new.stage in ('won', 'lost') then now() else null end;
  if new.stage in ('won', 'lost') then new.next_action := null; new.next_at := null; end if;
  nm := names[array_position(sl, new.stage)];
  if new.pipeline = 'renewal' and new.stage = 'won' then nm := 'Ανανεώθηκε'; end if;
  if new.pipeline = 'renewal' and new.stage = 'lost' then nm := 'Δεν ανανέωσε'; end if;
  insert into lead_events (lead_id, kind, body) values (new.lead_id, 'system',
    what || coalesce(' «' || coalesce(new.title, new.product) || '»', '') || ': ' || nm
    || case when new.stage = 'won' and new.amount > 0 then ' · ' || to_char(new.amount, 'FM999990.00') || ' €' || case when new.monthly then '/μήνα' else '' end else '' end
    || case when new.stage = 'lost' and new.lost_reason is not null then ' · ' || new.lost_reason else '' end);
  if tg_op = 'UPDATE' and new.stage in ('won', 'lost') then
    select * into l from leads where id = new.lead_id;
    if new.pipeline = 'renewal' and new.stage = 'won' then
      update leads set renews_at = (coalesce(new.due_at, l.renews_at, current_date) + make_interval(months => l.renew_months))::date,
        mrr = case when new.amount > 0 then new.amount else mrr end,
        stage = 'paying'
      where id = l.id;
    elsif new.pipeline = 'renewal' and new.stage = 'lost' then
      update leads set stage = 'lost',
        lost_code = case new.lost_code when 'price' then 'price' when 'other_tool' then 'other_tool' when 'closed' then 'closed' when 'not_using' then 'not_interested' else 'other' end,
        lost_reason = 'Δεν ανανέωσε' || coalesce(': ' || new.lost_reason, ''),
        next_action = 'Επανεπικοινωνία', next_at = current_date + 90
      where id = l.id;
    elsif new.pipeline = 'upsell' and new.stage = 'won' and new.monthly and new.amount > 0 then
      update leads set mrr = coalesce(mrr, 0) + new.amount,
        plan = trim(both ' +' from coalesce(plan, '') || ' + ' || coalesce(new.title, new.product, 'Πρόσθετο'))
      where id = l.id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists deal_stage on public.deals;
create trigger deal_stage before insert or update of stage on public.deals for each row execute function public.deal_stage();

-- Opens a renewal 45 days before a customer's paid period ends (idempotent; the CRM page calls it on load).
create or replace function public.crm_sync()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  insert into deals (lead_id, pipeline, stage, title, amount, monthly, due_at, next_action, next_at)
  select l.id, 'renewal', 'upcoming', coalesce(l.plan, 'Συνδρομή'), l.mrr, true, l.renews_at,
    'Επικοινωνία για ανανέωση', greatest(current_date, l.renews_at - 30)
  from leads l
  where l.stage = 'paying' and l.renews_at is not null and l.renews_at <= current_date + 45
    and not exists (select 1 from deals d where d.lead_id = l.id and d.pipeline = 'renewal' and d.due_at = l.renews_at)
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.crm_sync() from public, anon;
grant execute on function public.crm_sync() to authenticated;

-- Customer health per business (admin only). Points: sign-in recency 30, regular use 15, page 15,
-- work done in Tutumu in the last 30 days 25, customers 15; unanswered requests over 24 hours −20.
-- Levels: good ≥ 70, warn ≥ 40, risk below. `reasons` are what pulls the score down, in Greek.
create or replace function public.admin_business_health()
returns table (business_id uuid, name text, slug text, status text, created_at timestamptz, is_test boolean,
  lead_id uuid, lead_stage text, score int, level text, reasons text[], last_seen date, days_30 int,
  work_30 int, customers int, open_late int)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return query
  with s as (select * from admin_business_setup()),
  w as (
    select b.id,
      (select count(*)::int from activities a where a.business_id = b.id and a.created_at > now() - interval '30 days')
      + (select count(*)::int from bookings k where k.business_id = b.id and k.status <> 'cancelled'
           and (k.booked_by = 'business' or k.status in ('approved', 'completed')) and k.created_at > now() - interval '30 days') n
    from businesses b
  ),
  p as (
    select b.id, b.name, b.slug, b.status::text status, b.created_at, b.name ~* '\(test\)' t,
      s.last_seen, s.days_30, s.services, s.photos, s.hours_set, s.bk_open_late, coalesce(w.n, 0) work,
      s.cust_app + s.cust_inv cust,
      case when s.last_seen >= current_date - 7 then 30 when s.last_seen >= current_date - 14 then 15 else 0 end
      + case when s.days_30 >= 8 then 15 when s.days_30 >= 3 then 8 else 0 end
      + (case when s.services > 0 then 5 else 0 end + case when s.photos > 0 then 5 else 0 end + case when s.hours_set then 5 else 0 end)
      + case when coalesce(w.n, 0) >= 5 then 25 when coalesce(w.n, 0) >= 1 then 15 else 0 end
      + case when s.cust_app + s.cust_inv >= 10 then 15 when s.cust_app + s.cust_inv >= 1 then 8 else 0 end
      - case when s.bk_open_late > 0 then 20 else 0 end raw
    from businesses b join s on s.business_id = b.id left join w on w.id = b.id
  )
  select p.id, p.name, p.slug, p.status, p.created_at, p.t,
    (select l.id from leads l where l.business_id = p.id limit 1),
    (select l.stage::text from leads l where l.business_id = p.id limit 1),
    greatest(0, least(100, p.raw))::int,
    case when p.raw >= 70 then 'good' when p.raw >= 40 then 'warn' else 'risk' end,
    array_remove(array[
      case when p.status = 'pending' then 'Η σελίδα περιμένει έγκριση' end,
      case when p.bk_open_late > 0 then p.bk_open_late || ' αιτήματα ραντεβού αναπάντητα πάνω από 24 ώρες' end,
      case when p.last_seen is null then 'Δεν έχει μπει ποτέ μετά την εγγραφή'
           when p.last_seen < current_date - 7 then 'Δεν έχει μπει ' || (current_date - p.last_seen) || ' μέρες' end,
      case when p.work = 0 then 'Καμία εργασία ή ραντεβού τις τελευταίες 30 μέρες' end,
      case when p.cust = 0 then 'Δεν έχει περάσει πελάτες' end,
      case when p.services = 0 or p.photos = 0 or not p.hours_set then 'Λείπουν από τη σελίδα: ' || concat_ws(', ',
        case when p.services = 0 then 'υπηρεσίες' end, case when p.photos = 0 then 'φωτογραφίες' end, case when not p.hours_set then 'ωράριο' end) end
    ], null),
    p.last_seen, p.days_30, p.work, p.cust, p.bk_open_late
  from p
  order by p.raw, p.name;
end $$;
revoke execute on function public.admin_business_health() from public, anon;
grant execute on function public.admin_business_health() to authenticated;
