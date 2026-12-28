-- The sign-up page opened from a business's QR (/eggrafi?ref=<code>) names the business: only the name of an active
-- business whose owner has that ref code, nothing else (anon may call it).
create or replace function public.ref_business(p_code text)
returns text language sql stable security definer set search_path to 'public' as $$
  select b.name from profiles p join businesses b on b.owner_id = p.id and b.status = 'active'
  where p.ref_code = p_code and length(p_code) between 4 and 40 order by b.created_at limit 1
$$;
revoke all on function public.ref_business(text) from public;
grant execute on function public.ref_business(text) to anon, authenticated;
