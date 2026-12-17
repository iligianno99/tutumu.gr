-- Businesses rate their customers, the mirror of the driver's review: one rating per business job on a registered
-- driver's car, 1-5 stars for «Συνεννόηση» (communication) and «Πληρωμή» (payment); «Συνέπεια» comes from the bookings
-- (driver_trust). Private: no driver or other business reads a row. Other businesses see only averages over all
-- businesses, and only from 3 ratings up (so nobody can tell who rated what); the driver sees the same summary.
-- The note is the business's own private note.
create table public.customer_ratings (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null unique references public.activities(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  communication smallint not null check (communication between 1 and 5),
  payment smallint not null check (payment between 1 and 5),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index customer_ratings_owner on public.customer_ratings(owner_id);
create index customer_ratings_business on public.customer_ratings(business_id);
alter table public.customer_ratings enable row level security;

create policy "customer rating: own business reads" on public.customer_ratings for select
  using (business_id in (select public.my_business_ids()) or public.is_admin());
create policy "customer rating: own business writes" on public.customer_ratings for insert
  with check (business_id in (select public.my_business_ids()));
create policy "customer rating: own business edits" on public.customer_ratings for update
  using (business_id in (select public.my_business_ids()));
create policy "customer rating: own business deletes" on public.customer_ratings for delete
  using (business_id in (select public.my_business_ids()));

-- The job must be this business's, on a car with an owner; business and driver come from the job, never from the client.
create or replace function public.guard_customer_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare a activities; o uuid;
begin
  if tg_op = 'UPDATE' and new.activity_id <> old.activity_id then
    raise exception 'Η αξιολόγηση δεν αλλάζει εργασία.';
  end if;
  select * into a from activities where id = new.activity_id;
  select owner_id into o from cars where id = a.car_id;
  if a.id is null or a.business_id is null or a.business_id not in (select public.my_business_ids()) or o is null then
    raise exception 'Αξιολόγηση πελάτη μόνο για δική σου εργασία σε οδηγό με λογαριασμό.';
  end if;
  new.business_id := a.business_id;
  new.owner_id := o;
  new.note := left(trim(new.note), 500);
  new.updated_at := now();
  if tg_op = 'UPDATE' then new.created_at := old.created_at; end if;
  return new;
end $$;
create trigger guard_customer_rating before insert or update on public.customer_ratings
  for each row execute function public.guard_customer_rating();

-- Summary per driver for a business (same access rule as driver_trust: only its customers; admins all).
-- Averages over all businesses, null under 3 ratings.
create or replace function public.customer_rating_summary(p_owners uuid[])
returns table (owner_id uuid, rated int, communication numeric, payment numeric)
language sql stable security definer set search_path = public as $$
  select o, count(r.id)::int,
    case when count(r.id) >= 3 then round(avg(r.communication), 1) end,
    case when count(r.id) >= 3 then round(avg(r.payment), 1) end
  from unnest(p_owners) o
  left join customer_ratings r on r.owner_id = o
  where public.is_admin()
     or exists (select 1 from bookings x where x.owner_id = o and x.business_id in (select my_business_ids()))
     or exists (select 1 from activities a join cars c on c.id = a.car_id where c.owner_id = o and a.business_id in (select my_business_ids()))
  group by o
$$;

-- The signed-in driver's own summary (same 3-rating rule, so a single rating cannot be traced to one business).
create or replace function public.my_customer_rating()
returns table (rated int, communication numeric, payment numeric)
language sql stable security definer set search_path = public as $$
  select count(*)::int,
    case when count(*) >= 3 then round(avg(communication), 1) end,
    case when count(*) >= 3 then round(avg(payment), 1) end
  from customer_ratings where owner_id = auth.uid()
$$;

revoke all on function public.customer_rating_summary(uuid[]) from public, anon;
revoke all on function public.my_customer_rating() from public, anon;
grant execute on function public.customer_rating_summary(uuid[]) to authenticated;
grant execute on function public.my_customer_rating() to authenticated;
