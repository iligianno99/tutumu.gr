-- Συστάσεις: drivers and businesses each business brings (no discounts yet, only counting).
-- A business shares its owner's ref_code: /?ref=<code> for drivers, /gia-epixeiriseis?ref=<code> for businesses
-- (channel `friend`), and customer invitations count too (channel `invite`, source = business slug).
-- A driver counts with a car whose plate no other account added before; a business counts once its page is approved.
-- Not counted: the owner, the same phone as the owner or the business, the same address, test accounts.
create or replace function public.referral_rows(p_business uuid default null)
returns table (business_id uuid, kind text, user_id uuid, name text, signed_at timestamptz, counted boolean, why text)
language sql security definer set search_path = public stable as $$
  with b as (
    select z.id, z.slug, z.owner_id, p.ref_code, lower(trim(z.address)) addr,
      array_remove(array[right(regexp_replace(p.phone, '\D', '', 'g'), 10), right(regexp_replace(z.phone, '\D', '', 'g'), 10), right(regexp_replace(z.mobile, '\D', '', 'g'), 10)], '') phones
    from businesses z join profiles p on p.id = z.owner_id
    where p_business is null or z.id = p_business
  ), r as (
    select b.*, u.id uid, u.role::text urole, u.name uname, u.email uemail, right(regexp_replace(u.phone, '\D', '', 'g'), 10) uphone, s.created_at sat
    from b join signup_sources s on (s.channel = 'friend' and s.source = b.ref_code) or (s.channel = 'invite' and s.source = b.slug)
    join profiles u on u.id = s.user_id
    where u.id <> b.owner_id and u.email not ilike 'test-%' and u.role <> 'admin'
  )
  select r.id, 'driver', r.uid, coalesce(nullif(split_part(r.uname, ' ', 1), ''), 'Οδηγός'), r.sat,
    ok.plate is not null and not (r.uphone <> '' and r.uphone = any (r.phones)),
    case when r.uphone <> '' and r.uphone = any (r.phones) then 'ίδιο κινητό με την επιχείρηση'
         when ok.plate is null then 'χωρίς αυτοκίνητο με νέα πινακίδα' end
  from r left join lateral (
    select c.plate from cars c where c.owner_id = r.uid and c.plate <> ''
      and not exists (select 1 from cars c2 where c2.plate = c.plate and c2.owner_id <> r.uid and c2.created_at < c.created_at)
    limit 1) ok on true
  where r.urole = 'owner'
  union all
  select r.id, 'business', r.uid, coalesce(z2.name, r.uname), r.sat,
    z2.status = 'active' and not (r.uphone <> '' and r.uphone = any (r.phones)) and not (r.addr <> '' and lower(trim(z2.address)) = r.addr),
    case when r.uphone <> '' and r.uphone = any (r.phones) then 'ίδιο κινητό με την επιχείρηση'
         when r.addr <> '' and lower(trim(z2.address)) = r.addr then 'ίδια διεύθυνση'
         when z2.status is distinct from 'active' then 'περιμένει έγκριση σελίδας' end
  from r left join businesses z2 on z2.owner_id = r.uid
  where r.urole = 'business'
$$;
revoke all on function public.referral_rows(uuid) from public, anon, authenticated;

-- For the business owner: share code and counts (12 months and all time), businesses by name, drivers only as numbers.
create or replace function public.my_referrals()
returns jsonb language plpgsql security definer set search_path = public stable as $$
declare b uuid; code text;
begin
  select z.id, p.ref_code into b, code from businesses z join profiles p on p.id = z.owner_id where z.owner_id = auth.uid() limit 1;
  if b is null then return null; end if;
  return (select jsonb_build_object(
    'code', code,
    'drivers12', count(*) filter (where kind = 'driver' and counted and signed_at > now() - interval '12 months'),
    'drivers', count(*) filter (where kind = 'driver' and counted),
    'drivers_wait', count(*) filter (where kind = 'driver' and not counted),
    'biz12', count(*) filter (where kind = 'business' and counted and signed_at > now() - interval '12 months'),
    'biz', count(*) filter (where kind = 'business' and counted),
    'biz_list', coalesce(jsonb_agg(jsonb_build_object('name', name, 'counted', counted, 'at', signed_at) order by signed_at desc) filter (where kind = 'business'), '[]'))
    from referral_rows(b));
end $$;
revoke all on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;

-- For the admin: every row, to check suspicious sign-ups.
create or replace function public.admin_referrals()
returns table (business_id uuid, business text, slug text, kind text, user_id uuid, name text, signed_at timestamptz, counted boolean, why text)
language plpgsql security definer set search_path = public stable as $$
begin
  if not is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return query select r.business_id, z.name, z.slug, r.kind, r.user_id, r.name, r.signed_at, r.counted, r.why
    from referral_rows(null) r join businesses z on z.id = r.business_id order by z.name, r.signed_at desc;
end $$;
revoke all on function public.admin_referrals() from public, anon;
grant execute on function public.admin_referrals() to authenticated;
