-- «Οι ανάγκες σου» (owner 01/01/2027): a short open-text questionnaire for businesses, to learn their needs and pain
-- points. One row per business; reached only through the functions below (RLS on, no policies).
create table if not exists public.biz_needs (
  business_id uuid primary key references public.businesses(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null default '{}',
  answered_at timestamptz,
  dismissed_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.biz_needs enable row level security;
revoke all on public.biz_needs from anon, authenticated;

-- The caller's own row (or null) and whether the dashboard card should show.
create or replace function public.my_biz_needs() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('answers', coalesce(n.answers, '{}'), 'answered_at', n.answered_at, 'dismissed_at', n.dismissed_at,
    'show', b.status = 'active' and n.answered_at is null and (n.dismissed_at is null or n.dismissed_at < now() - interval '14 days'))
  from businesses b left join biz_needs n on n.business_id = b.id
  where b.owner_id = auth.uid() order by b.created_at limit 1
$$;

-- Saves the answers (keys q1..q9, text up to 1500 characters each). Notifies the admins the first time.
create or replace function public.save_biz_needs(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare b record; clean jsonb := '{}'; k text; v text; first boolean; a record;
begin
  select id, name into b from businesses where owner_id = auth.uid() order by created_at limit 1;
  if b.id is null then raise exception 'Δεν βρέθηκε επιχείρηση'; end if;
  for k, v in select key, value from jsonb_each_text(coalesce(p, '{}')) loop
    if k ~ '^q[1-9]$' and btrim(v) <> '' then clean := clean || jsonb_build_object(k, left(btrim(v), 1500)); end if;
  end loop;
  if clean = '{}' then raise exception 'Γράψε τουλάχιστον μία απάντηση'; end if;
  select answered_at is null into first from biz_needs where business_id = b.id;
  first := coalesce(first, true);
  insert into biz_needs (business_id, owner_id, answers, answered_at) values (b.id, auth.uid(), clean, now())
  on conflict (business_id) do update set answers = excluded.answers, answered_at = coalesce(biz_needs.answered_at, now()), updated_at = now();
  if first and b.name not ilike '%(test)%' then
    for a in select id from profiles where role = 'admin' loop
      perform public.notify(a.id, 'Νέες απαντήσεις «Οι ανάγκες σου»: ' || b.name, 'Η επιχείρηση απάντησε στο ερωτηματολόγιο αναγκών.', p_link => '/diaxeirisi/statistika#anagkes-epix');
    end loop;
  end if;
end $$;

-- «Όχι τώρα»: hides the dashboard card for 14 days.
create or replace function public.dismiss_biz_needs() returns void language plpgsql security definer set search_path = public as $$
declare bid uuid;
begin
  select id into bid from businesses where owner_id = auth.uid() order by created_at limit 1;
  if bid is null then return; end if;
  insert into biz_needs (business_id, owner_id, dismissed_at) values (bid, auth.uid(), now())
  on conflict (business_id) do update set dismissed_at = now(), updated_at = now();
end $$;

-- Admin: every answer, plus how many active real businesses have not answered.
create or replace function public.admin_biz_needs() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Μόνο για διαχειριστές'; end if;
  return jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('business_id', b.id, 'name', b.name, 'slug', b.slug, 'area', b.area,
        'lead_id', (select l.id from leads l where l.business_id = b.id limit 1), 'answers', n.answers, 'answered_at', n.answered_at) order by n.answered_at desc)
      from biz_needs n join businesses b on b.id = n.business_id where n.answered_at is not null and b.name not ilike '%(test)%'), '[]'),
    'active', (select count(*) from businesses b join profiles p on p.id = b.owner_id where b.status = 'active' and b.name not ilike '%(test)%' and p.email not like 'test-%'),
    'dismissed', (select count(*) from biz_needs n join businesses b on b.id = n.business_id where n.answered_at is null and n.dismissed_at is not null and b.name not ilike '%(test)%'));
end $$;

revoke all on function public.my_biz_needs() from public, anon;
revoke all on function public.save_biz_needs(jsonb) from public, anon;
revoke all on function public.dismiss_biz_needs() from public, anon;
revoke all on function public.admin_biz_needs() from public, anon;
grant execute on function public.my_biz_needs() to authenticated;
grant execute on function public.save_biz_needs(jsonb) to authenticated;
grant execute on function public.dismiss_biz_needs() to authenticated;
grant execute on function public.admin_biz_needs() to authenticated;
