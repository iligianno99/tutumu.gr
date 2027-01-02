-- «Οι ανάγκες σου» (owner 02/01/2027): after 3 «Όχι τώρα» the card also offers «Παράλειψη»; a skip hides it for 30 days,
-- then it comes back with the same rule (3 more «Όχι τώρα» before «Παράλειψη» shows again).
alter table public.biz_needs add column if not exists dismiss_count int not null default 0, add column if not exists skipped_at timestamptz;
update public.biz_needs set dismiss_count = 1 where dismissed_at is not null and dismiss_count = 0;

create or replace function public.my_biz_needs() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('answers', coalesce(n.answers, '{}'), 'answered_at', n.answered_at, 'dismissed_at', n.dismissed_at,
    'can_skip', coalesce(n.dismiss_count, 0) >= 3,
    'show', b.status = 'active' and n.answered_at is null
      and (select count(*) from user_days d where d.user_id = auth.uid()) >= 2
      and (n.skipped_at is null or n.skipped_at < now() - interval '30 days')
      and (n.dismissed_at is null or (n.dismissed_at at time zone 'Europe/Athens')::date < (now() at time zone 'Europe/Athens')::date))
  from businesses b left join biz_needs n on n.business_id = b.id
  where b.owner_id = auth.uid() order by b.created_at limit 1
$$;

drop function if exists public.dismiss_biz_needs();
create or replace function public.dismiss_biz_needs(p_skip boolean default false) returns void language plpgsql security definer set search_path = public as $$
declare bid uuid; c int;
begin
  select id into bid from businesses where owner_id = auth.uid() order by created_at limit 1;
  if bid is null then return; end if;
  select dismiss_count into c from biz_needs where business_id = bid;
  if p_skip and coalesce(c, 0) >= 3 then
    update biz_needs set skipped_at = now(), dismiss_count = 0, dismissed_at = null, updated_at = now() where business_id = bid;
  else
    insert into biz_needs (business_id, owner_id, dismissed_at, dismiss_count) values (bid, auth.uid(), now(), 1)
    on conflict (business_id) do update set dismissed_at = now(), dismiss_count = biz_needs.dismiss_count + 1, updated_at = now();
  end if;
end $$;
revoke all on function public.dismiss_biz_needs(boolean) from public, anon;
grant execute on function public.dismiss_biz_needs(boolean) to authenticated;

create or replace function public.admin_biz_needs() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('business_id', b.id, 'name', b.name, 'slug', b.slug, 'area', b.area,
        'lead_id', (select l.id from leads l where l.business_id = b.id limit 1), 'answers', n.answers, 'answered_at', n.answered_at) order by n.answered_at desc)
      from biz_needs n join businesses b on b.id = n.business_id where n.answered_at is not null and b.name not ilike '%(test)%'), '[]'),
    'active', (select count(*) from businesses b join profiles p on p.id = b.owner_id where b.status = 'active' and b.name not ilike '%(test)%' and p.email not like 'test-%'),
    'dismissed', (select count(*) from biz_needs n join businesses b on b.id = n.business_id where n.answered_at is null and n.dismissed_at is not null
      and (n.skipped_at is null or n.skipped_at < now() - interval '30 days') and b.name not ilike '%(test)%'),
    'skipped', (select count(*) from biz_needs n join businesses b on b.id = n.business_id where n.answered_at is null and n.skipped_at >= now() - interval '30 days' and b.name not ilike '%(test)%'));
end $$;
