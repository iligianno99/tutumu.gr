-- «Οι ανάγκες σου» (owner 01/01/2027): the card shows from the owner's second day signed in (user_days) until answered;
-- «Όχι τώρα» hides it only for the rest of that Athens day.
create or replace function public.my_biz_needs() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('answers', coalesce(n.answers, '{}'), 'answered_at', n.answered_at, 'dismissed_at', n.dismissed_at,
    'show', b.status = 'active' and n.answered_at is null
      and (select count(*) from user_days d where d.user_id = auth.uid()) >= 2
      and (n.dismissed_at is null or (n.dismissed_at at time zone 'Europe/Athens')::date < (now() at time zone 'Europe/Athens')::date))
  from businesses b left join biz_needs n on n.business_id = b.id
  where b.owner_id = auth.uid() order by b.created_at limit 1
$$;
