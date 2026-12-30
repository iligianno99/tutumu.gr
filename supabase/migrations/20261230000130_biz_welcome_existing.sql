-- Businesses that signed up before the welcome series existed (owner, 30/12/2026: «για αυτές τις επιχειρήσεις
-- στείλε αύριο το πρώτο και μετά τα υπόλοιπα»): their series starts from an anchor date instead of the sign-up,
-- set so that the first step each one still needs falls on 31/12/2026 at the 08:20 UTC run; the rest follow
-- on their usual days from that anchor. Only the sender and the admin log read it.
create table if not exists public.biz_welcome_anchor (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  at timestamptz not null
);
alter table public.biz_welcome_anchor enable row level security;

insert into public.biz_welcome_anchor (user_id, at)
select p.id, timestamptz '2026-12-31 08:00+00' - make_interval(days => f.after_days)
from profiles p
cross join lateral (select min(w.after_days) as after_days from public.biz_welcome_steps(p.id) w) f
where p.role = 'business' and coalesce(p.email, '') not like 'test-%' and not coalesce(p.news_opt_out, false)
  and p.created_at < timestamptz '2026-12-29 08:00+00' and f.after_days is not null
on conflict (user_id) do nothing;

create or replace function public.send_biz_welcome() returns int
language plpgsql security definer set search_path = public as $$
declare r record; s record; n int := 0;
begin
  for r in
    select p.id, coalesce(a.at, p.created_at) as created_at, split_part(coalesce(trim(p.name), ''), ' ', 1) as first
    from profiles p left join biz_welcome_anchor a on a.user_id = p.id
    where p.role = 'business' and coalesce(p.email, '') not like 'test-%' and not coalesce(p.news_opt_out, false)
      and coalesce(a.at, p.created_at) between now() - interval '13 days' and now() - interval '2 days'
      and not exists (select 1 from notifications nt where nt.user_id = p.id and nt.tpl like 'bizwelcome\_%'
                        and nt.created_at > now() - interval '2 days')
  loop
    select w.* into s from biz_welcome_steps(r.id) w
    where r.created_at <= now() - make_interval(days => w.after_days)
      and r.created_at > now() - make_interval(days => w.after_days + 3)
      and not exists (select 1 from notifications nt where nt.user_id = r.id and nt.tpl = w.tpl)
    order by w.after_days limit 1;
    continue when not found;
    perform notify_tpl(r.id, s.tpl, s.vars || jsonb_build_object('όνομα', r.first), s.link);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.send_biz_welcome() from public, anon, authenticated;

-- Admin log: the same anchor.
do $do$
declare d text := pg_get_functiondef('public.admin_notification_log(integer,integer)'::regprocedure); o text := d;
begin
  d := replace(d, $a$    select p.id, p.name, p.created_at, w.tpl, w.after_days, w.vars->>'επιχείρηση' as biz,
      (select min(r.at) from runs r where r.job = 'bizwelcome' and r.at > now()
         and r.at >= p.created_at + make_interval(days => w.after_days)) as at
    from profiles p cross join lateral public.biz_welcome_steps(p.id) w
    where p.role = 'business' and coalesce(p.email, '') not like 'test-%' and not coalesce(p.news_opt_out, false)
      and p.created_at > now() - interval '13 days'$a$,
  $a$    select p.id, p.name, coalesce(a.at, p.created_at) as created_at, w.tpl, w.after_days, w.vars->>'επιχείρηση' as biz,
      (select min(r.at) from runs r where r.job = 'bizwelcome' and r.at > now()
         and r.at >= coalesce(a.at, p.created_at) + make_interval(days => w.after_days)) as at
    from profiles p left join public.biz_welcome_anchor a on a.user_id = p.id cross join lateral public.biz_welcome_steps(p.id) w
    where p.role = 'business' and coalesce(p.email, '') not like 'test-%' and not coalesce(p.news_opt_out, false)
      and coalesce(a.at, p.created_at) > now() - interval '13 days'$a$);
  if d = o then raise exception 'admin_notification_log patch did not apply'; end if;
  execute d;
end $do$;
