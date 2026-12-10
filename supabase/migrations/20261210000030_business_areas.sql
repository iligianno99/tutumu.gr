-- Areas businesses already use, for the suggestions under the «Περιοχή» field (sign-up and Στοιχεία).
create or replace function public.business_areas()
 returns table (name text, n int) language sql stable security definer set search_path to 'public'
as $$
  select min(area) as name, count(*)::int as n from businesses
  where trim(area) <> '' group by lower(trim(area)) order by count(*) desc, min(area) limit 300;
$$;
revoke execute on function public.business_areas() from public;
grant execute on function public.business_areas() to anon, authenticated;

-- Sign-up sends the area the user picked.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); is_biz boolean := m->>'role' = 'business';
  bname text := trim(coalesce(m->>'business_name', '')); btype text := coalesce(m->>'business_type', '');
  addr text := trim(coalesce(m->>'address', '')); area text;
  mk boolean := not is_biz and coalesce(m->>'marketing', 'false') = 'true';
begin
  insert into public.profiles (id, role, name, phone, email, marketing_opt_in, marketing_opt_in_at)
  values (new.id, case when is_biz then 'business'::user_role else 'owner'::user_role end,
          coalesce(m->>'name', ''), coalesce(m->>'phone', ''), coalesce(new.email, ''),
          mk, case when mk then now() end);
  if is_biz and bname <> '' then
    if not exists (select 1 from business_type_kinds where business_type = btype) then btype := 'Γενικό συνεργείο'; end if;
    -- The area the user picked at sign-up; otherwise the last part of the address, without the postcode.
    area := nullif(left(trim(coalesce(m->>'area', '')), 60), '');
    if area is null then
  area := trim(regexp_replace(split_part(addr, ',', array_length(string_to_array(addr, ','), 1)), '\s*\d[\d\s]*$', ''));
    end if;
    insert into public.businesses (owner_id, slug, name, types, address, area, mobile, email)
    values (new.id, public.unique_business_slug(bname || ' ' || coalesce(area, '')), bname, array[btype], addr,
            coalesce(area, ''), coalesce(m->>'phone', ''), coalesce(new.email, ''));
  end if;
  return new;
end $function$;
