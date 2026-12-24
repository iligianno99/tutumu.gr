-- CRM money model (owner, 24/12): a customer pays a yearly subscription; it renews every year in «Renewals».
-- Upsells won during the year: a yearly add-on is charged pro rata until the next renewal (or a custom amount,
-- or nothing as a gift) and that amount is added to the next renewal, then it renews with the plan every year;
-- a one-off is paid at once. Custom discounts (%) stay on the item every year.
-- `subscription_items` holds the plan and every add-on / one-off; the open renewal's amount is kept equal to
-- renewal_total(lead). `leads.mrr` and `leads.renew_months` are no longer used (always 12 months).

alter table public.deals
  add column if not exists period text not null default 'year' check (period in ('year', 'once')),  -- amount per year, or once
  add column if not exists discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100),
  add column if not exists gift_to_renewal boolean not null default false,  -- upsell: free until the next renewal
  add column if not exists prorata numeric(10, 2) check (prorata >= 0);     -- upsell: custom amount until the next renewal (null = automatic)
update public.deals set period = case when monthly then 'year' else 'once' end where pipeline = 'upsell';

create table if not exists public.subscription_items (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  deal_id uuid references public.deals(id) on delete set null,
  kind text not null check (kind in ('plan', 'addon', 'once')),
  product text,
  title text not null,
  price numeric(10, 2) not null default 0 check (price >= 0),          -- list price: per year (plan, addon) or once
  discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100),
  starts_on date not null default current_date,
  ended_on date,                                                        -- plan/addon stopped
  prorata numeric(10, 2) check (prorata >= 0),                          -- addon: owed until the next renewal (0 = gift)
  settled_on date,                                                      -- once: paid on; addon: its pro rata paid with that renewal
  created_at timestamptz not null default now()
);
create index if not exists subscription_items_lead on public.subscription_items (lead_id);
alter table public.subscription_items enable row level security;
drop policy if exists subscription_items_admin on public.subscription_items;
create policy subscription_items_admin on public.subscription_items for all using (public.is_admin()) with check (public.is_admin());

create or replace function public.sub_net(p_price numeric, p_discount numeric)
returns numeric language sql immutable as $$ select round(coalesce(p_price, 0) * (1 - coalesce(p_discount, 0) / 100), 2) $$;

-- What the next renewal costs: every live plan/add-on for a year (after its discount) + pro rata amounts not yet paid.
create or replace function public.renewal_total(p_lead uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(case when kind in ('plan', 'addon') and ended_on is null then sub_net(price, discount_pct) else 0 end), 0)
       + coalesce(sum(case when kind = 'addon' and settled_on is null then coalesce(prorata, 0) else 0 end), 0)
  from subscription_items where lead_id = p_lead
$$;
revoke execute on function public.renewal_total(uuid) from public, anon;

-- Keep the open renewal's amount equal to the subscription (not while a deal trigger is the one changing items).
create or replace function public.sub_sync_renewal()
returns trigger language plpgsql security definer set search_path = public as $$
declare lid uuid := coalesce(new.lead_id, old.lead_id);
begin
  if pg_trigger_depth() > 1 then return null; end if;
  update deals set amount = renewal_total(lid), period = 'year'
  where lead_id = lid and pipeline = 'renewal' and closed_at is null;
  return null;
end $$;
drop trigger if exists sub_sync_renewal on public.subscription_items;
create trigger sub_sync_renewal after insert or update or delete on public.subscription_items for each row execute function public.sub_sync_renewal();

-- Stage bookkeeping, timeline rows and what a closed deal does to the lead and its subscription.
create or replace function public.deal_stage()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  l public.leads;
  sl text[] := array['upcoming','idea','contacted','offer','won','lost'];
  names text[] := array['Προς ανανέωση','Ευκαιρία','Επικοινωνία','Πρόταση','Κερδήθηκε','Χάθηκε'];
  what text := case new.pipeline when 'renewal' then 'Ανανέωση' else 'Upselling' end;
  nm text;
  net numeric;
  pr numeric;
begin
  if tg_op = 'UPDATE' and new.stage is not distinct from old.stage then return new; end if;
  new.stage_changed_at := now();
  new.closed_at := case when new.stage in ('won', 'lost') then now() else null end;
  if new.stage in ('won', 'lost') then new.next_action := null; new.next_at := null; end if;
  nm := names[array_position(sl, new.stage)];
  if new.pipeline = 'renewal' and new.stage = 'won' then nm := 'Ανανεώθηκε'; end if;
  if new.pipeline = 'renewal' and new.stage = 'lost' then nm := 'Δεν ανανέωσε'; end if;
  net := sub_net(new.amount, new.discount_pct);
  insert into lead_events (lead_id, kind, body) values (new.lead_id, 'system',
    what || coalesce(' «' || coalesce(new.title, new.product) || '»', '') || ': ' || nm
    || case when new.stage = 'won' and net > 0 then ' · ' || to_char(net, 'FM999990.00') || ' €' || case when new.period = 'year' then '/χρόνο' else ' εφάπαξ' end else '' end
    || case when new.stage = 'won' and new.discount_pct > 0 then ' (έκπτωση ' || to_char(new.discount_pct, 'FM990.##') || '%)' else '' end
    || case when new.stage = 'lost' and new.lost_reason is not null then ' · ' || new.lost_reason else '' end);
  if tg_op = 'UPDATE' and new.stage in ('won', 'lost') then
    select * into l from leads where id = new.lead_id;
    if new.pipeline = 'renewal' and new.stage = 'won' then
      -- paid: the pro rata amounts it carried are settled, the period moves a year on
      update subscription_items set settled_on = current_date where lead_id = l.id and kind = 'addon' and settled_on is null;
      update leads set renews_at = (coalesce(new.due_at, l.renews_at, current_date) + interval '12 months')::date, stage = 'paying' where id = l.id;
    elsif new.pipeline = 'renewal' and new.stage = 'lost' then
      update subscription_items set ended_on = current_date where lead_id = l.id and kind in ('plan', 'addon') and ended_on is null;
      update leads set stage = 'lost',
        lost_code = case new.lost_code when 'price' then 'price' when 'other_tool' then 'other_tool' when 'closed' then 'closed' when 'not_using' then 'not_interested' else 'other' end,
        lost_reason = 'Δεν ανανέωσε' || coalesce(': ' || new.lost_reason, ''),
        next_action = 'Επανεπικοινωνία', next_at = current_date + 90
      where id = l.id;
    elsif new.pipeline = 'upsell' and new.stage = 'won' and coalesce(new.amount, 0) >= 0 then
      if new.period = 'once' then
        insert into subscription_items (lead_id, deal_id, kind, product, title, price, discount_pct, settled_on)
        values (l.id, new.id, 'once', new.product, coalesce(new.title, new.product, 'Πρόσθετο'), coalesce(new.amount, 0), new.discount_pct, current_date);
      else
        -- until the next renewal: gift → 0, custom → as given, else the days left of the paid year
        pr := case when new.gift_to_renewal then 0 when new.prorata is not null then new.prorata
                   when l.renews_at is not null and l.renews_at > current_date then round(net * (l.renews_at - current_date) / 365.0, 2) else 0 end;
        insert into subscription_items (lead_id, deal_id, kind, product, title, price, discount_pct, prorata)
        values (l.id, new.id, 'addon', new.product, coalesce(new.title, new.product, 'Πρόσθετο'), coalesce(new.amount, 0), new.discount_pct, pr);
        update leads set plan = trim(both ' +' from coalesce(plan, '') || ' + ' || coalesce(new.title, new.product, 'Πρόσθετο')) where id = l.id;
        update deals set amount = renewal_total(l.id), period = 'year' where lead_id = l.id and pipeline = 'renewal' and closed_at is null and id <> new.id;
      end if;
    end if;
  end if;
  return new;
end $$;

-- Opens a renewal 45 days before a customer's paid year ends, priced from the subscription.
create or replace function public.crm_sync()
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  insert into deals (lead_id, pipeline, stage, title, amount, monthly, period, due_at, next_action, next_at)
  select l.id, 'renewal', 'upcoming', coalesce(l.plan, 'Συνδρομή'), renewal_total(l.id), false, 'year', l.renews_at,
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
