-- Plates are stored without the space: «ΙΚΧ1234» (Greek letters, Latin look-alikes converted).
-- Search finds a plate typed with or without the space, in Greek or Latin look-alike letters.
create or replace function public.norm_plate(p text) returns text language sql immutable as $$
  select translate(regexp_replace(upper(coalesce(p, '')), '[\s\-.]', '', 'g'),
    'ABEZHIKMNOPTYXΆΈΉΊΌΎ', 'ΑΒΕΖΗΙΚΜΝΟΡΤΥΧΑΕΗΙΟΥ')
$$;

create or replace function public.guard_plate() returns trigger language plpgsql as $$
begin
  if coalesce(trim(new.plate), '') = '' then return new; end if;
  new.plate := public.norm_plate(new.plate);
  if new.plate !~ '^[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ]{3}[0-9]{4}$' then
    raise exception 'Η πινακίδα γράφεται με 3 ελληνικά γράμματα και 4 αριθμούς, π.χ. ΙΚΧ1234.';
  end if;
  return new;
end $$;

update cars set plate = public.norm_plate(plate) where plate is not null and plate <> public.norm_plate(plate);
update invites set plate = public.norm_plate(plate) where plate is not null and plate <> public.norm_plate(plate);

create or replace function public.find_driver(p_query text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare bid uuid := public.my_active_business(); q text := trim(coalesce(p_query, '')); p profiles; n int; c cars;
begin
  select count(*) into n from driver_searches where business_id = bid and at > now() - interval '1 day';
  if n >= 60 then raise exception 'Έφτασες το όριο των 60 αναζητήσεων για σήμερα. Δοκίμασε ξανά αύριο.'; end if;
  if public.norm_plate(q) ~ '^[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ]{3}[0-9]{4}$' then
    insert into driver_searches (business_id) values (bid);
    select * into c from cars where plate = public.norm_plate(q) order by created_at desc limit 1;
    if c.id is null then return null; end if;
    select * into p from profiles where id = c.owner_id and role = 'owner';
    if p.id is null then return null; end if;
    return jsonb_build_object('id', p.id, 'name', split_part(p.name, ' ', 1), 'by_plate', true,
      'cars', jsonb_build_array(jsonb_build_object('id', c.id, 'brand', c.brand, 'model', c.model, 'plate', c.plate, 'year', c.year, 'km', c.km)));
  end if;
  if q like '%@%' then
    insert into driver_searches (business_id) values (bid);
    select * into p from profiles where role = 'owner' and lower(email) = lower(q) limit 1;
  else
    if length(public.norm_phone(q)) <> 10 then raise exception 'Γράψε ολόκληρο το κινητό (10 ψηφία), το email ή την πινακίδα.'; end if;
    insert into driver_searches (business_id) values (bid);
    select * into p from profiles where role = 'owner' and public.norm_phone(phone) = public.norm_phone(q) order by created_at limit 1;
  end if;
  if p.id is null then return null; end if;
  return jsonb_build_object('id', p.id, 'name', split_part(p.name, ' ', 1), 'cars', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'brand', c.brand, 'model', c.model, 'plate', c.plate, 'year', c.year, 'km', c.km) order by c.created_at) from cars c where c.owner_id = p.id), '[]'::jsonb));
end
$function$;
