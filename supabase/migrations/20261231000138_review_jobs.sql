-- The job a review is about (title and kind only), for the public business page (owner 31/12/2026).
create or replace function public.review_jobs(p_reviews uuid[]) returns table(review_id uuid, title text, kind text)
language sql stable security definer set search_path = public as $$
  select r.id, a.title, a.kind from reviews r join activities a on a.id = r.activity_id
  join businesses b on b.id = r.business_id and b.status = 'active'
  where r.id = any(p_reviews)
$$;
revoke all on function public.review_jobs(uuid[]) from public;
grant execute on function public.review_jobs(uuid[]) to anon, authenticated;
