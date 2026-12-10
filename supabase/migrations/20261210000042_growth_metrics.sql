-- Growth metrics for /diaxeirisi/statistika:
-- * North Star: real drivers with at least one car date that sends reminders (any car_due_dates row not expired for more
--   than 7 days, as send_reminders() reads them). Weekly history needs to know when a date was set: car_due_dates.set_at.
-- * Days each signed-in user used the site (user_days, written by track_visit), to see who came back.
-- * Email clicks: the email button goes through /api/n/<id> (notification_click), which stores clicked_at and redirects
--   to the notification's page. notifications.tpl keeps the template key, so due reminders can be counted.
-- * Business invitations: sent, claimed, active (claimed and in the North Star), per business.

alter table public.car_due_dates add column set_at timestamptz not null default now();
update public.car_due_dates d set set_at = c.created_at from public.cars c where c.id = d.car_id;
create or replace function public.touch_due_set_at() returns trigger language plpgsql as $$
begin
  if new.due_on is distinct from old.due_on then new.set_at := now(); end if;
  return new;
end $$;
create trigger due_set_at before update on public.car_due_dates for each row execute function public.touch_due_set_at();

create table public.user_days (user_id uuid not null references auth.users on delete cascade, day date not null, primary key (user_id, day));
alter table public.user_days enable row level security; -- no policies: written by track_visit, read by admin functions

alter table public.notifications add column tpl text, add column clicked_at timestamptz;
update public.notifications set tpl = 'due_reminder' where tpl is null and link like '/garage/%' and channel = 'email' and subject ~* '(λήγει|έληξε|λήξη)';

create or replace function public.track_visit(p_fp text, p_path text, p_channel text, p_source text, p_campaign text) returns void
language plpgsql security definer set search_path = public as $$
declare v record; ch text := case when p_channel in ('direct','organic_search','paid_search','organic_social','paid_social','email','sms','ai','video','display','referral','other') then p_channel end;
  pth text := left(split_part(p_path, '?', 1), 200);
begin
  if coalesce(p_fp, '') = '' or coalesce(p_path, '') !~ '^/' then return; end if;
  select * into v from public.visit_session(left(p_fp, 600));
  insert into site_sessions (day, sess, channel, source, campaign, landing)
    values (v.d, v.s, ch, nullif(left(lower(p_source), 60), ''), nullif(left(p_campaign, 80), ''), case when ch is not null then pth end)
  on conflict (day, sess) do update set
    channel = coalesce(site_sessions.channel, excluded.channel), source = coalesce(site_sessions.source, excluded.source),
    campaign = coalesce(site_sessions.campaign, excluded.campaign), landing = coalesce(site_sessions.landing, excluded.landing);
  if pth like '/diaxeirisi%' then update site_sessions set staff = true where day = v.d and sess = v.s and not staff; end if;
  insert into site_visits (day, sess, path) values (v.d, v.s, pth);
  if auth.uid() is not null then insert into user_days (user_id, day) values (auth.uid(), v.d) on conflict do nothing; end if;
end $$;

create or replace function public.notify_tpl(p_user uuid, p_key text, p_vars jsonb, p_link text default '')
returns void language plpgsql security definer set search_path = public as $$
declare t email_templates;
begin
  if p_user is null then return; end if;
  select * into t from email_templates where key = p_key;
  if t.key is null then return; end if;
  insert into notifications (user_id, channel, subject, body, link, button, emoji, tpl)
  values (p_user, case when t.email then 'email' else 'inapp' end, left(tpl_fill(t.subject, p_vars), 200), left(tpl_fill(t.body, p_vars), 4000),
          coalesce(p_link, ''), tpl_fill(t.button, p_vars), t.emoji, t.key);
end $$;

create or replace function public.send_email_notifications()
returns integer language plpgsql security definer set search_path = public as $$
declare
  site text := coalesce(public.secret('site_url'), 'https://tutumugr.vercel.app');
  r record; n int := 0;
begin
  if public.secret('brevo_api_key') is null then return 0; end if;
  for r in
    select nt.id, nt.subject, nt.body, nt.link, nt.button, nt.emoji, p.name,
      case when p.role = 'admin' then coalesce(nullif(public.secret('admin_alert_email'), ''), p.email) else p.email end email
    from notifications nt join profiles p on p.id = nt.user_id
    -- Notifications from before the switch were never emailed; they stay in-app only.
    where nt.channel = 'email' and nt.sent_at is null and p.email <> ''
      and nt.created_at > greatest(now() - interval '2 days', timestamptz '2026-12-09 00:00+00')
    order by nt.created_at limit 200
    for update of nt skip locked
  loop
    perform public.brevo_send(r.email, r.name, public.email_subject(r.subject, r.emoji),
      r.body || E'\n\n' || site || '/api/n/' || r.id,
      public.email_html(r.subject, r.body, r.button, site || '/api/n/' || r.id, 'Λαμβάνεις αυτό το email επειδή έχεις λογαριασμό στο Tutumu.'),
      'notification');
    update notifications set sent_at = now() where id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.notification_click(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare l text;
begin
  update notifications set clicked_at = coalesce(clicked_at, now()), read_at = coalesce(read_at, now()) where id = p_id returning link into l;
  return coalesce(nullif(l, ''), '/eidopoiiseis');
end $$;
revoke execute on function public.notification_click(uuid) from public;
grant execute on function public.notification_click(uuid) to anon, authenticated;

create or replace function public.admin_growth(p_from date default null, p_to date default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  f date := coalesce(p_from, date '2000-01-01');
  t date := coalesce(p_to, (now() at time zone 'Europe/Athens')::date);
  today date := (now() at time zone 'Europe/Athens')::date;
  r jsonb;
begin
  if not public.is_admin() and session_user <> 'postgres' then raise exception 'Μόνο για διαχειριστές'; end if;
  with real as (
    select u.id from auth.users u join profiles p on p.id = u.id where u.email not like 'test-%' and p.role = 'owner'),
  -- drivers in the North Star at the end of day x
  ns as (select c.owner_id, d.due_on, d.set_at from car_due_dates d join cars c on c.id = d.car_id join real on real.id = c.owner_id),
  weeks as (select (date_trunc('week', today::timestamp)::date - 7 * g + 6) w from generate_series(0, 11) g),
  rem as (select n.* from notifications n join real on real.id = n.user_id
          where n.tpl = 'due_reminder' and n.sent_at is not null and (n.sent_at at time zone 'Europe/Athens')::date between f and t),
  inv as (select i.*, b.name bname, b.slug from invites i join businesses b on b.id = i.business_id join auth.users bu on bu.id = b.owner_id
          where bu.email not like 'test-%' and (i.created_at at time zone 'Europe/Athens')::date between f and t)
  select jsonb_build_object(
    'north_star', (select count(distinct owner_id) from ns where due_on >= today - 7),
    'drivers', (select count(*) from real),
    'weekly', (select jsonb_agg(jsonb_build_array(w, (select count(distinct owner_id) from ns
                 where (ns.set_at at time zone 'Europe/Athens')::date <= least(w, today) and ns.due_on >= least(w, today) - 7)) order by w) from weeks),
    'reminders', jsonb_build_object(
      'sent', (select count(*) from rem),
      'clicked', (select count(*) from rem where clicked_at is not null),
      'back3', (select count(*) from rem where exists (select 1 from user_days ud where ud.user_id = rem.user_id
                  and ud.day between (rem.sent_at at time zone 'Europe/Athens')::date and (rem.sent_at at time zone 'Europe/Athens')::date + 3)),
      'clicks_since', (select to_char(min(sent_at at time zone 'Europe/Athens'), 'YYYY-MM-DD') from notifications where tpl is not null and sent_at > '2026-12-10 18:00+00'),
      'days_since', (select to_char(min(day), 'YYYY-MM-DD') from user_days)),
    'invites', jsonb_build_object(
      'created', (select count(*) from inv),
      'emailed', (select count(*) from inv where email_sent_at is not null),
      'claimed', (select count(*) from inv where claimed_at is not null),
      'active', (select count(*) from inv where claimed_at is not null and exists (select 1 from ns where ns.owner_id = inv.owner_id and ns.due_on >= today - 7)),
      'by_business', coalesce((select jsonb_agg(x order by x->>'created' desc) from (
         select jsonb_build_object('name', bname, 'slug', slug, 'created', count(*),
           'emailed', count(*) filter (where email_sent_at is not null), 'claimed', count(*) filter (where claimed_at is not null),
           'active', count(*) filter (where claimed_at is not null and exists (select 1 from ns where ns.owner_id = inv.owner_id and ns.due_on >= today - 7))) x
         from inv group by bname, slug) q), '[]'::jsonb))
  ) into r;
  return r;
end $$;
revoke execute on function public.admin_growth(date, date) from public, anon;
grant execute on function public.admin_growth(date, date) to authenticated;
