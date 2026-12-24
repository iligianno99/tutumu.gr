-- Cars and drivers per brand (real drivers only: no test-% and no admins), with the three most common models.
create or replace function public.admin_brands()
returns table (brand text, cars int, drivers int, models jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return query
  with c as (
    select trim(x.brand) b, nullif(trim(x.model), '') m, x.owner_id
    from cars x join profiles p on p.id = x.owner_id
    where p.role = 'owner' and coalesce(p.email, '') not ilike 'test-%'
  )
  select c.b, count(*)::int, count(distinct c.owner_id)::int,
    coalesce((select jsonb_agg(jsonb_build_array(mm.m, mm.n) order by mm.n desc, mm.m)
      from (select c2.m, count(*)::int n from c c2 where c2.b = c.b and c2.m is not null group by c2.m order by count(*) desc, c2.m limit 3) mm), '[]'::jsonb)
  from c group by c.b order by count(*) desc, c.b;
end $$;
revoke execute on function public.admin_brands() from public, anon;
grant execute on function public.admin_brands() to authenticated;
