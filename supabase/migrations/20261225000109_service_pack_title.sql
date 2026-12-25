-- What else changed in a service (the package ticks, keep_due 'add_<kind>') is written into the job title,
-- so the service book shows it for drivers and businesses, also for customers without an account.
create or replace function public.service_pack_title() returns trigger
language plpgsql set search_path = public as $$
declare pack text;
begin
  if new.kind = 'service' and new.keep_due is not null then
    select string_agg(lower(k.due_label), ', ' order by k.position) into pack
    from job_kinds k where k.bundle and ('add_' || k.kind) = any(new.keep_due);
    if pack is not null and position(pack in coalesce(new.title, '')) = 0 then
      new.title := left(coalesce(nullif(new.title, ''), 'Τακτικό service') || ' · ' || pack, 200);
    end if;
  end if;
  return new;
end $$;
drop trigger if exists service_pack_title on public.activities;
create trigger service_pack_title before insert on public.activities for each row execute function public.service_pack_title();
