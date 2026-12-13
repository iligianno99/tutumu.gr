-- Greek thousands separator (100.000) in the km reminder.
create or replace function public.send_km_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select c.id, c.owner_id, c.km, c.brand || ' ' || c.model as car, c.plate, public.next_service_km(c.id) as nk from cars c
  loop
    continue when r.nk is null or r.km < r.nk - 1000;
    insert into km_reminders_sent (car_id, next_km) values (r.id, r.nk) on conflict do nothing;
    if found then
      perform notify_tpl(r.owner_id, 'service_km', jsonb_build_object('αυτοκίνητο', r.car, 'πινακίδα', r.plate,
        'τώρα', replace(to_char(r.km, 'FM999,999,999'), ',', '.'), 'χιλιόμετρα', replace(to_char(r.nk, 'FM999,999,999'), ',', '.')), '/garage/' || r.id);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
