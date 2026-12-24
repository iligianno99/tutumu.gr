-- Model names as drivers typed them («GOLF», «Golf», «πασσατ») are joined only in the admin stats:
-- Greek letters become Latin, case, spaces and hyphens are ignored, sound-alikes match (Γκολφ = Golf); the most common Latin spelling is shown. The cars are not changed.
create or replace function public.model_label(p text)
returns text language sql immutable set search_path = public as $$
  select initcap(translate(
    replace(replace(replace(replace(replace(
      translate(lower(trim(p)), 'άέήίόύώϊϋΐΰ', 'αεηιουωιυιυ'),
      'θ', 'th'), 'χ', 'ch'), 'ψ', 'ps'), 'ξ', 'ks'), 'ου', 'ou'),
    'αβγδεζηικλμνοπρσςτυφω', 'avgdeziiklmnoprsstyfo'))
$$;
create or replace function public.model_key(p text)
returns text language sql immutable set search_path = public as $$
  -- also sound-alike: γκ = g, μπ = b, k = c, ph = f, double letters once (Γκολφ = Golf, Κορόλα = Corolla)
  select regexp_replace(replace(replace(replace(replace(
    regexp_replace(lower(public.model_label(p)), '[^a-z0-9]', '', 'g'),
    'gk', 'g'), 'mp', 'b'), 'k', 'c'), 'ph', 'f'), '(.)\1+', '\1', 'g')
$$;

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
  ), m as (
    select c.b, model_key(c.m) k, model_label(c.m) l, bool_or(c.m ~ '[Α-Ωα-ωΆ-ώ]') gr, count(*)::int n
    from c where c.m is not null and model_key(c.m) <> '' group by 1, 2, 3
  ), mk as (
    select m.b, m.k, sum(m.n)::int n,
      (array_agg(m.l order by m.gr, m.n desc, m.l))[1] l
    from m group by 1, 2
  )
  select c.b, count(*)::int, count(distinct c.owner_id)::int,
    coalesce((select jsonb_agg(jsonb_build_array(t.l, t.n) order by t.n desc, t.l)
      from (select mk.l, mk.n from mk where mk.b = c.b order by mk.n desc, mk.l limit 3) t), '[]'::jsonb)
  from c group by c.b order by count(*) desc, c.b;
end $$;
revoke execute on function public.admin_brands() from public, anon;
grant execute on function public.admin_brands() to authenticated;
