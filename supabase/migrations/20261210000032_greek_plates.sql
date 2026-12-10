-- Plates are always stored in Greek letters as «ΙΚΧ 1234»: Latin look-alikes (IKX1234, ikx-1234) are turned
-- into Greek and the space is added. Anything else is refused. Applies to cars and to invitations.
create or replace function public.norm_plate(p text) returns text language sql immutable as $$
  select case when x ~ '^[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ]{3}[0-9]{4}$' then left(x, 3) || ' ' || right(x, 4) else x end
  from (select translate(regexp_replace(upper(coalesce(p, '')), '[\s\-.]', '', 'g'),
    'ABEZHIKMNOPTYXΆΈΉΊΌΎ', 'ΑΒΕΖΗΙΚΜΝΟΡΤΥΧΑΕΗΙΟΥ') x) t
$$;

create or replace function public.guard_plate() returns trigger language plpgsql as $$
begin
  if coalesce(trim(new.plate), '') = '' then return new; end if;
  new.plate := public.norm_plate(new.plate);
  if new.plate !~ '^[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ]{3} [0-9]{4}$' then
    raise exception 'Η πινακίδα γράφεται με 3 ελληνικά γράμματα και 4 αριθμούς, π.χ. ΙΚΧ 1234.';
  end if;
  return new;
end $$;

-- Existing rows first (only the format changes).
update cars set plate = public.norm_plate(plate) where plate is not null and plate <> public.norm_plate(plate);
update invites set plate = public.norm_plate(plate) where plate is not null and plate <> public.norm_plate(plate);

drop trigger if exists a_guard_plate on cars;
create trigger a_guard_plate before insert or update of plate on cars for each row execute function public.guard_plate();
drop trigger if exists a_guard_plate on invites;
create trigger a_guard_plate before insert or update of plate on invites for each row execute function public.guard_plate();
