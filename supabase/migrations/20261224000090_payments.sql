-- Payments and instalments per customer (owner, 24/12). Each row is one amount due on a date; paid_on is set
-- by the admin (cash, bank, card…) or, later, automatically by Stripe (method 'stripe', stripe_ref unique).
-- What creates a payment due: the first year («Πελάτης», app code), a renewal won (its amount, due on the renewal
-- date) and a one-off upsell won (due today). Yearly add-ons are paid with the next renewal, so they create none.
-- Any unpaid row can be split into instalments (app: splitPayment).

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads(id) on delete cascade,
  deal_id uuid references public.deals(id) on delete set null,
  title text not null,
  amount numeric(10, 2) not null check (amount >= 0),
  due_on date not null,
  paid_on date,
  method text check (method in ('cash', 'bank', 'card', 'stripe', 'other')),
  note text,
  stripe_ref text unique,
  part int,                    -- instalment number (1..parts), null when not split
  parts int,
  created_at timestamptz not null default now(),
  constraint payments_paid check ((paid_on is null) = (method is null))
);
create index if not exists payments_lead on public.payments (lead_id);
create index if not exists payments_open on public.payments (due_on) where paid_on is null;
alter table public.payments enable row level security;
drop policy if exists payments_admin on public.payments;
create policy payments_admin on public.payments for all using (public.is_admin()) with check (public.is_admin());

-- Timeline row when a payment is marked paid.
create or replace function public.payment_paid()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.paid_on is not null and (tg_op = 'INSERT' or old.paid_on is null) then
    insert into lead_events (lead_id, kind, body) values (new.lead_id, 'system',
      'Πληρωμή: ' || new.title || coalesce(' (δόση ' || new.part || '/' || new.parts || ')', '') || ' · '
      || to_char(new.amount, 'FM999990.00') || ' € · ' || to_char(new.paid_on, 'DD/MM/YYYY'));
  end if;
  return new;
end $$;
drop trigger if exists payment_paid on public.payments;
create trigger payment_paid after insert or update of paid_on on public.payments for each row execute function public.payment_paid();

-- A won deal creates what is owed: renewal → its amount on the renewal date; one-off upsell → now.
create or replace function public.deal_payment()
returns trigger language plpgsql security definer set search_path = public as $$
declare n numeric := sub_net(new.amount, new.discount_pct);
begin
  if new.stage = 'won' and old.stage is distinct from 'won' and n > 0
     and not exists (select 1 from payments where deal_id = new.id) then
    if new.pipeline = 'renewal' then
      insert into payments (lead_id, deal_id, title, amount, due_on)
      values (new.lead_id, new.id, 'Ανανέωση ' || coalesce(new.title, 'συνδρομής'), coalesce(new.amount, 0), coalesce(new.due_at, current_date));
    elsif new.period = 'once' then
      insert into payments (lead_id, deal_id, title, amount, due_on)
      values (new.lead_id, new.id, coalesce(new.title, new.product, 'Πρόσθετο'), n, current_date);
    end if;
  end if;
  return null;
end $$;
drop trigger if exists deal_payment on public.deals;
create trigger deal_payment after update of stage on public.deals for each row execute function public.deal_payment();
