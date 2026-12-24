-- Driver extras for daily use (owner, 25/12): «Πού πάρκαρα» and fuel log.

-- Parking: only the current spot per car is kept (no location history). «Έφυγα» deletes the row and its photo;
-- a new spot replaces the old one. paid_until = end of paid parking; parking_reminders() emails ~15' before.
create table public.parking (
  car_id uuid primary key references public.cars(id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy int,
  note text not null default '' check (length(note) <= 200),
  photo_path text,
  paid_until timestamptz,
  reminded_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.parking enable row level security;
create policy "parking: own" on public.parking for all using (public.owns_car(car_id)) with check (public.owns_car(car_id));

-- Fuel log: one row per fill-up. full_tank = filled to the top (consumption is measured between full fills).
create table public.fuel_logs (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars(id) on delete cascade,
  filled_on date not null,
  km int not null check (km >= 0 and km < 10000000),
  cost numeric(8,2) not null check (cost >= 0 and cost < 100000),
  liters numeric(6,2) check (liters is null or (liters > 0 and liters < 1000)),
  full_tank boolean not null default true,
  created_at timestamptz not null default now()
);
create index fuel_logs_car on public.fuel_logs (car_id, km);
alter table public.fuel_logs enable row level security;
create policy "fuel: own" on public.fuel_logs for all using (public.owns_car(car_id)) with check (public.owns_car(car_id));
create policy "fuel: admin read" on public.fuel_logs for select using (public.is_admin());

-- A fill-up keeps the car's km up to date (the km service reminders depend on it).
create or replace function public.fuel_car_km() returns trigger language plpgsql security definer set search_path = public as $$
begin
  update cars set km = new.km where id = new.car_id and km < new.km;
  return new;
end $$;
create trigger fuel_car_km after insert or update of km on public.fuel_logs for each row execute function public.fuel_car_km();

-- Parking photos live in media/parking/<car>/…, only for the car's owner.
drop policy "media: read" on storage.objects;
drop policy "media: upload" on storage.objects;
drop policy "media: delete" on storage.objects;
create policy "media: read" on storage.objects for select using (bucket_id = 'media' and (
  ((storage.foldername(name))[1] = 'cars' and exists (select 1 from public.cars c where c.id::text = (storage.foldername(objects.name))[2]))
  or ((storage.foldername(name))[1] = 'activities' and public.can_see_activity(((storage.foldername(name))[2])::uuid))
  or ((storage.foldername(name))[1] = 'parking' and public.owns_car(((storage.foldername(name))[2])::uuid))));
create policy "media: upload" on storage.objects for insert with check (bucket_id = 'media' and (
  ((storage.foldername(name))[1] = 'cars' and public.owns_car(((storage.foldername(name))[2])::uuid))
  or ((storage.foldername(name))[1] = 'activities' and exists (select 1 from public.activities a where a.id::text = (storage.foldername(objects.name))[2]
      and (public.owns_car(a.car_id) or a.business_id in (select public.my_business_ids()))))
  or ((storage.foldername(name))[1] = 'parking' and public.owns_car(((storage.foldername(name))[2])::uuid))));
create policy "media: delete" on storage.objects for delete using (bucket_id = 'media' and (
  ((storage.foldername(name))[1] = 'cars' and public.owns_car(((storage.foldername(name))[2])::uuid))
  or ((storage.foldername(name))[1] = 'activities' and exists (select 1 from public.activities a where a.id::text = (storage.foldername(objects.name))[2]
      and (public.owns_car(a.car_id) or a.business_id in (select public.my_business_ids()))))
  or ((storage.foldername(name))[1] = 'parking' and public.owns_car(((storage.foldername(name))[2])::uuid))));

-- Email ~15 minutes before paid parking ends (the cron runs every 5 minutes, emails go out every 10).
insert into public.email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email, emoji, def_subject, def_body, def_button, def_emoji)
values ('parking_ending', 'driver', 96, 'Λήξη στάθμευσης', 'Όταν ο οδηγός έβαλε ώρα λήξης σε πληρωμένη στάθμευση: περίπου 15 λεπτά πριν λήξει.',
  'Η στάθμευση λήγει στις {ώρα}: {αυτοκίνητο}',
  'Η πληρωμένη στάθμευση για το {αυτοκίνητο} ({πινακίδα}) λήγει στις {ώρα}. Ανανέωσέ την ή πήγαινε στο αυτοκίνητο: το σημείο είναι στο Tutumu.',
  'Πού πάρκαρα', '{αυτοκίνητο,πινακίδα,ώρα}', '{"αυτοκίνητο":"Volkswagen Golf","πινακίδα":"ΙΚΧ1234","ώρα":"14:30"}', true, '🅿️',
  'Η στάθμευση λήγει στις {ώρα}: {αυτοκίνητο}',
  'Η πληρωμένη στάθμευση για το {αυτοκίνητο} ({πινακίδα}) λήγει στις {ώρα}. Ανανέωσέ την ή πήγαινε στο αυτοκίνητο: το σημείο είναι στο Tutumu.',
  'Πού πάρκαρα', '🅿️')
on conflict (key) do nothing;

create or replace function public.parking_reminders() returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select p.car_id, p.paid_until, c.owner_id, c.brand, c.model, c.plate from parking p join cars c on c.id = p.car_id
           where p.reminded_at is null and p.paid_until > now() and p.paid_until <= now() + interval '20 minutes' loop
    perform notify_tpl(r.owner_id, 'parking_ending', jsonb_build_object('αυτοκίνητο', trim(r.brand || ' ' || r.model), 'πινακίδα', r.plate,
      'ώρα', to_char(r.paid_until at time zone 'Europe/Athens', 'HH24:MI')), '/garage/parkarisma?car=' || r.car_id);
    update parking set reminded_at = now() where car_id = r.car_id;
  end loop;
end $$;
revoke all on function public.parking_reminders() from public, anon, authenticated;
select cron.schedule('tutumu-parking-reminders', '*/5 * * * *', 'select public.parking_reminders()');
