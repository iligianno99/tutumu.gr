-- Engine size (cc) and power (hp) on a car, both optional.
alter table public.cars
  add column cc int check (cc is null or cc between 50 and 10000),
  add column hp int check (hp is null or hp between 1 and 2000);
