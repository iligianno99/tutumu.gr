-- A business signs up in one step: the new user's metadata carries the business name, type and address,
-- and the database creates the profile and a pending business together. This works whether or not
-- email confirmation is on (the browser has no session until the email is confirmed).
-- Type slugs (synergeio, elastika...) are reserved so a business slug never equals one.

create function public.slugify(t text) returns text language sql immutable as $$
  select trim(both '-' from regexp_replace(
    translate(replace(replace(replace(replace(replace(replace(lower(t),'ου','ou'),'ού','ou'),'θ','th'),'ψ','ps'),'χ','ch'),'ξ','x'),
      'αάβγδεέζηήιίϊΐκλμνοόπρσςτυύϋΰφωώ',
      'aavgdeeziiiiiiklmnooprsstyyyyfoo'),
    '[^a-z0-9]+', '-', 'g'))
$$;

create function public.unique_business_slug(base text) returns text
language plpgsql security definer set search_path = public as $$
declare s text := coalesce(nullif(public.slugify(base), ''), 'epixeirisi'); n int := 1; c text;
begin
  c := s;
  while exists (select 1 from businesses where slug = c)
     or c in ('synergeio','detailing','ilektrologeio','elastika','plyntirio','fanopoieio') loop
    n := n + 1; c := s || '-' || n;
  end loop;
  return c;
end $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); is_biz boolean := m->>'role' = 'business';
  bname text := trim(coalesce(m->>'business_name', '')); btype text := coalesce(m->>'business_type', '');
  addr text := trim(coalesce(m->>'address', '')); area text;
begin
  insert into public.profiles (id, role, name, phone, email)
  values (new.id, case when is_biz then 'business'::user_role else 'owner'::user_role end,
          coalesce(m->>'name', ''), coalesce(m->>'phone', ''), coalesce(new.email, ''));
  if is_biz and bname <> '' then
    if not exists (select 1 from business_type_kinds where business_type = btype) then btype := 'Γενικό συνεργείο'; end if;
    area := trim(regexp_replace(split_part(addr, ',', array_length(string_to_array(addr, ','), 1)), '\s*\d[\d\s]*$', ''));
    insert into public.businesses (owner_id, slug, name, types, address, area, mobile, email)
    values (new.id, public.unique_business_slug(bname || ' ' || coalesce(area, '')), bname, array[btype], addr,
            coalesce(area, ''), coalesce(m->>'phone', ''), coalesce(new.email, ''));
  end if;
  return new;
end $$;
