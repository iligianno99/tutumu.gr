-- A business can also find a driver by the full plate of their car (ΙΚΧ 1234, sent already in Greek letters).
-- Only that car is returned, with the driver's first name; same daily limit as email/mobile searches.
create or replace function public.find_driver(p_query text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare bid uuid := public.my_active_business(); q text := trim(coalesce(p_query, '')); p profiles; n int; c cars;
begin
  select count(*) into n from driver_searches where business_id = bid and at > now() - interval '1 day';
  if n >= 60 then raise exception 'Έφτασες το όριο των 60 αναζητήσεων για σήμερα. Δοκίμασε ξανά αύριο.'; end if;
  if q ~ '^[ΑΒΕΖΗΙΚΜΝΟΡΤΥΧ]{3} ?[0-9]{4}$' then
    insert into driver_searches (business_id) values (bid);
    select * into c from cars where replace(upper(plate), ' ', '') = replace(q, ' ', '') order by created_at desc limit 1;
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
