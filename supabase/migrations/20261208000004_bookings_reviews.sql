-- Bookings and reviews: rating on the business row, business replies, free/busy times,
-- a reminder the day before an appointment. Also lets signed-in visitors count as views.

-- Database functions that are allowed to change protected business columns set this flag for one transaction.
create or replace function public.guard_business() returns trigger language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_admin() and coalesce(current_setting('tutumu.trusted', true), '') <> 'on' then
    if tg_op = 'INSERT' then
      new.status := 'pending';
      new.stats := '{"views":0,"call":0,"viber":0,"whatsapp":0,"email":0,"map":0,"web":0}';
      new.rating := 0;
      new.review_count := 0;
    else
      new.status := old.status;
      new.stats := old.stats;
      new.owner_id := old.owner_id;
      new.rating := old.rating;
      new.review_count := old.review_count;
    end if;
  end if;
  return new;
end $$;

alter table public.businesses
  add column rating numeric(2,1) not null default 0,
  add column review_count int not null default 0;

create or replace function public.track_business(p_business uuid, p_what text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_what not in ('views','call','viber','whatsapp','email','map','web') then return; end if;
  if p_business in (select my_business_ids()) then return; end if;
  perform set_config('tutumu.trusted', 'on', true);
  update businesses set stats = jsonb_set(stats, array[p_what], to_jsonb(coalesce((stats->>p_what)::int, 0) + 1))
  where id = p_business and status = 'active';
  perform set_config('tutumu.trusted', '', true);
end $$;

-- Rating = average of the three scores over all reviews, one decimal.
create function public.refresh_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare b uuid := coalesce(new.business_id, old.business_id);
begin
  perform set_config('tutumu.trusted', 'on', true);
  update businesses set
    review_count = (select count(*) from reviews where business_id = b),
    rating = coalesce((select round(avg((quality + service + value) / 3.0), 1) from reviews where business_id = b), 0)
  where id = b;
  perform set_config('tutumu.trusted', '', true);
  return null;
end $$;
create trigger refresh_rating after insert or delete on public.reviews
  for each row execute function public.refresh_rating();

-- The business may answer a review once in a while: only the reply changes.
alter table public.reviews
  add column reply text not null default '',
  add column replied_at timestamptz;

create function public.guard_review_update() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.id := old.id; new.business_id := old.business_id; new.owner_id := old.owner_id;
    new.activity_id := old.activity_id; new.author_name := old.author_name;
    new.quality := old.quality; new.service := old.service; new.value := old.value;
    new.comment := old.comment; new.created_at := old.created_at;
  end if;
  new.reply := left(trim(new.reply), 1000);
  new.replied_at := case when new.reply = '' then null when new.reply is distinct from old.reply then now() else old.replied_at end;
  return new;
end $$;
create trigger guard_review_update before update on public.reviews
  for each row execute function public.guard_review_update();
create policy "review: business replies" on public.reviews for update
  using (business_id in (select public.my_business_ids()))
  with check (business_id in (select public.my_business_ids()));

-- Tell the business about a new review.
create function public.review_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare bowner uuid; stars numeric;
begin
  select owner_id into bowner from businesses where id = new.business_id;
  stars := round((new.quality + new.service + new.value) / 3.0, 1);
  perform public.notify(bowner, 'Νέα κριτική: ' || replace(stars::text, '.', ',') || '/5',
    coalesce(nullif(new.author_name, ''), 'Πελάτης') || coalesce(': «' || nullif(left(new.comment, 140), '') || '»', ''));
  return new;
end $$;
create trigger review_notify after insert on public.reviews
  for each row execute function public.review_notify();

-- Busy times of a business (open bookings only, no names), for showing free slots. At most 31 days at once.
create function public.busy_slots(p_business uuid, p_from timestamptz, p_to timestamptz)
returns table (starts_at timestamptz, ends_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.starts_at, b.ends_at from bookings b join businesses z on z.id = b.business_id
  where b.business_id = p_business and z.status = 'active' and b.status in ('requested', 'approved')
    and b.starts_at < p_to and b.ends_at > p_from and p_to - p_from <= interval '31 days'
$$;
grant execute on function public.busy_slots(uuid, timestamptz, timestamptz) to anon, authenticated;

-- The day before an approved appointment, remind the driver.
create function public.booking_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; tomorrow date := (now() at time zone 'Europe/Athens')::date + 1;
begin
  for r in
    select bk.owner_id, z.name bname, z.address, s.name sname, bk.starts_at
    from bookings bk join businesses z on z.id = bk.business_id left join services s on s.id = bk.service_id
    where bk.status = 'approved' and (bk.starts_at at time zone 'Europe/Athens')::date = tomorrow
  loop
    perform public.notify(r.owner_id, 'Αύριο: ραντεβού στις ' || to_char(r.starts_at at time zone 'Europe/Athens', 'HH24:MI'),
      r.bname || coalesce(' · ' || r.sname, '') || coalesce(' · ' || nullif(r.address, ''), ''));
    n := n + 1;
  end loop;
  return n;
end $$;
select cron.schedule('tutumu-booking-reminders', '0 15 * * *', 'select public.booking_reminders()');
