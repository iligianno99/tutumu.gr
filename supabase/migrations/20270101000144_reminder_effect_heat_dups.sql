-- Owner 01/01/2027: (1) do due reminders lead to action, (2) suggested lead heat, (3) duplicate leads with one-click merge.

-- (1) Due reminders → action within 14 days: the driver set a date of that car (same kind when known),
-- booked for the car, or wrote a job on it. Real users only.
create or replace function public.admin_reminder_effect(p_from date default null, p_to date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare f date := coalesce(p_from, current_date - 29); t date := coalesce(p_to, current_date); r jsonb;
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  with n as (
    select n.id, n.sent_at, n.clicked_at,
      coalesce(nullif(n.meta->>'car_id', '')::uuid, substring(n.link from '/garage/([0-9a-f-]{36})')::uuid) car,
      coalesce(n.meta->>'kind', (select k.kind from job_kinds k where k.due_label is not null and n.subject like k.due_label || ' %' order by length(k.due_label) desc limit 1)) kind
    from notifications n join profiles p on p.id = n.user_id
    where n.tpl = 'due_reminder' and n.sent_at is not null
      and (n.sent_at at time zone 'Europe/Athens')::date between f and t
      and coalesce(p.email, '') not like 'test-%' and p.role <> 'admin'
  ), a as (
    select n.*,
      exists (select 1 from car_due_dates d where d.car_id = n.car and d.set_at > n.sent_at and d.set_at <= n.sent_at + interval '14 days' and (n.kind is null or d.kind = n.kind)) dated,
      exists (select 1 from bookings b where b.car_id = n.car and b.created_at > n.sent_at and b.created_at <= n.sent_at + interval '14 days') booked,
      exists (select 1 from activities x where x.car_id = n.car and x.created_at > n.sent_at and x.created_at <= n.sent_at + interval '14 days') job,
      now() >= n.sent_at + interval '14 days' done
    from n
  )
  select jsonb_build_object(
    'sent', count(*), 'clicked', count(clicked_at),
    'acted', count(*) filter (where dated or booked or job),
    'dated', count(*) filter (where dated), 'booked', count(*) filter (where booked), 'job', count(*) filter (where job),
    'pending', count(*) filter (where not done and not (dated or booked or job)),
    'since', (select min(sent_at)::date from notifications where tpl = 'due_reminder' and sent_at is not null),
    'by_kind', coalesce((select jsonb_agg(jsonb_build_object('kind', k, 'label', coalesce(jk.due_label, k), 'sent', s, 'clicked', c, 'acted', ac) order by s desc)
      from (select coalesce(kind, '?') k, count(*) s, count(clicked_at) c, count(*) filter (where dated or booked or job) ac from a group by 1) g
      left join job_kinds jk on jk.kind = g.k), '[]'::jsonb))
  into r from a;
  return r;
end $$;
revoke execute on function public.admin_reminder_effect(date, date) from public, anon;

-- (2) Suggested heat for leads being worked (not the untouched pool, not customers or lost).
-- Signals: replies (↙ events), views of the lead's ready page (/selida/<token>, staff left out),
-- stage, and silence: long in the same stage with no reply, or 3+ tries in 30 days with no reply.
create or replace function public.admin_heat_suggestions(p_lead uuid default null)
returns table (lead_id uuid, heat text, suggest text, score int, reasons text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
  with l as (
    select x.id, x.heat, x.stage, x.token, coalesce(x.stage_changed_at, x.created_at) since
    from leads x
    where x.stage in ('new', 'attempt', 'contacted', 'signed') and not coalesce(x.do_not_contact, false)
      and not (x.stage = 'new' and x.next_at is null)
      and (p_lead is null or x.id = p_lead)
  ), e as (
    select ev.lead_id,
      max(ev.at) filter (where ev.body like '↙%') last_in,
      count(*) filter (where ev.at > now() - interval '30 days' and ev.body not like '↙%' and ev.kind in ('call','email','viber','whatsapp','sms','messenger','instagram','tiktok')) tries30
    from lead_events ev where (p_lead is null or ev.lead_id = p_lead) and ev.kind not in ('system', 'stage', 'note')
    group by ev.lead_id
  ), v as (
    select substr(sv.path, 9) tok, count(*)::int n
    from site_visits sv join site_sessions ss on ss.day = sv.day and ss.sess = sv.sess and not ss.staff
    where sv.path like '/selida/%' and sv.day > current_date - 21
    group by 1
  ), s as (
    select l.id, l.heat, l.stage, l.since, e.last_in, coalesce(e.tries30, 0) tries, coalesce(v.n, 0) views,
      (now()::date - l.since::date) days_in
    from l left join e on e.lead_id = l.id left join v on v.tok = l.token
  ), sc as (
    select s.*,
      (case when s.last_in > now() - interval '14 days' then 3 when s.last_in > now() - interval '45 days' then 1 else 0 end
       + case when s.views >= 3 then 3 when s.views >= 1 then 2 else 0 end
       + case when s.stage in ('contacted', 'signed') then 1 else 0 end
       - case when s.days_in > 30 and coalesce(s.last_in, '-infinity') < now() - interval '30 days' then 2 else 0 end
       - case when s.tries >= 3 and coalesce(s.last_in, '-infinity') < now() - interval '30 days' then 1 else 0 end)::int pts
    from s
  )
  select sc.id, sc.heat, case when sc.pts >= 3 then 'hot' when sc.pts <= -2 then 'cold' else 'normal' end, sc.pts,
    array_remove(array[
      case when sc.last_in > now() - interval '45 days' then 'Απάντησε ' || case when (now()::date - sc.last_in::date) = 0 then 'σήμερα' when (now()::date - sc.last_in::date) = 1 then 'χθες' else 'πριν ' || (now()::date - sc.last_in::date) || ' μέρες' end end,
      case when sc.views > 0 then 'Είδε την έτοιμη σελίδα του ' || sc.views || case when sc.views = 1 then ' φορά' else ' φορές' end || ' (21 μέρες)' end,
      case when sc.stage in ('contacted', 'signed') then 'Στάδιο «' || case sc.stage when 'contacted' then 'Επικοινωνία' else 'Εγγραφή' end || '»' end,
      case when sc.days_in > 30 and coalesce(sc.last_in, '-infinity') < now() - interval '30 days' then sc.days_in || ' μέρες στο ίδιο στάδιο χωρίς απάντηση' end,
      case when sc.tries >= 3 and coalesce(sc.last_in, '-infinity') < now() - interval '30 days' then sc.tries || ' προσπάθειες σε 30 μέρες χωρίς απάντηση' end
    ], null)
  from sc;
end $$;
revoke execute on function public.admin_heat_suggestions(uuid) from public, anon;

-- (3) Duplicate leads: same phone (last 10 digits), email, Instagram handle, or name + area.
create table if not exists public.lead_dup_ignore (
  a uuid not null references public.leads(id) on delete cascade,
  b uuid not null references public.leads(id) on delete cascade,
  at timestamptz not null default now(),
  primary key (a, b)
);
alter table public.lead_dup_ignore enable row level security;

create or replace function public.lead_name_key(p text) returns text language sql immutable as $$
  select nullif(regexp_replace(translate(lower(coalesce(p, '')), 'άέήίόύώϊϋΐΰς', 'αεηιουωιυιυσ'), '[^a-zα-ω0-9]', '', 'g'), '')
$$;

create or replace function public.admin_lead_dups()
returns table (a uuid, b uuid, why text[])
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
  with k as (
    select id, 'Ίδιο τηλέφωνο' w, right(regexp_replace(phone, '\D', '', 'g'), 10) v from leads where length(regexp_replace(coalesce(phone, ''), '\D', '', 'g')) >= 8
    union all select id, 'Ίδιο email', lower(trim(email)) from leads where coalesce(trim(email), '') <> ''
    union all select id, 'Ίδιο Instagram', h from leads, lateral unnest(public.ig_handles(instagram)) h where coalesce(instagram, '') <> ''
    union all select id, 'Ίδιο όνομα και περιοχή', public.lead_name_key(name) || '|' || public.lead_name_key(area) from leads where public.lead_name_key(name) is not null and public.lead_name_key(area) is not null
  ), p as (
    select least(k1.id, k2.id) a, greatest(k1.id, k2.id) b, k1.w from k k1 join k k2 on k1.w = k2.w and k1.v = k2.v and k1.id < k2.id
  )
  select p.a, p.b, array_agg(distinct p.w) from p
  where not exists (select 1 from lead_dup_ignore i where i.a = p.a and i.b = p.b)
  group by p.a, p.b
  limit 300;
end $$;
revoke execute on function public.admin_lead_dups() from public, anon;

create or replace function public.admin_lead_dup_ignore(p_a uuid, p_b uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  insert into lead_dup_ignore (a, b) values (least(p_a, p_b), greatest(p_a, p_b)) on conflict do nothing;
end $$;
revoke execute on function public.admin_lead_dup_ignore(uuid, uuid) from public, anon;

-- Merge p_drop into p_keep: history, deals, subscription, payments and social ids move over; empty fields
-- of p_keep are filled from p_drop; interest and stage take the further one; then p_drop is deleted.
create or replace function public.admin_merge_leads(p_keep uuid, p_drop uuid) returns void
language plpgsql security definer set search_path = public as $$
declare k leads; d leads; rk int; rd int;
  ord constant text[] := array['lost', 'new', 'attempt', 'contacted', 'signed', 'active', 'paying'];
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if p_keep = p_drop then raise exception 'Διάλεξε δύο διαφορετικά leads.'; end if;
  select * into k from leads where id = p_keep for update;
  select * into d from leads where id = p_drop for update;
  if k.id is null or d.id is null then raise exception 'Το lead δεν βρέθηκε (ίσως ενώθηκε ήδη).'; end if;
  if k.business_id is not null and d.business_id is not null and k.business_id <> d.business_id then
    raise exception 'Τα δύο leads είναι συνδεδεμένα με διαφορετικές επιχειρήσεις στο Tutumu, δεν ενώνονται.';
  end if;

  delete from lead_events x where x.lead_id = p_drop and x.ext_id is not null
    and exists (select 1 from lead_events y where y.lead_id = p_keep and y.ext_id = x.ext_id);
  update lead_events set lead_id = p_keep where lead_id = p_drop;
  update lead_social_ids set lead_id = p_keep where lead_id = p_drop;
  update deals set lead_id = p_keep where lead_id = p_drop;
  update subscription_items set lead_id = p_keep where lead_id = p_drop;
  update payments set lead_id = p_keep where lead_id = p_drop;
  update leads set business_id = null where id = p_drop and business_id is not null;

  rk := array_position(ord, k.stage); rd := array_position(ord, d.stage);
  update leads set
    phone = coalesce(nullif(k.phone, ''), d.phone),
    email = coalesce(nullif(k.email, ''), d.email),
    website = coalesce(nullif(k.website, ''), d.website),
    address = coalesce(nullif(k.address, ''), d.address),
    area = coalesce(nullif(k.area, ''), d.area),
    type = coalesce(nullif(k.type, ''), d.type),
    contact_name = coalesce(nullif(k.contact_name, ''), d.contact_name),
    facebook = coalesce(nullif(k.facebook, ''), d.facebook),
    tiktok = coalesce(nullif(k.tiktok, ''), d.tiktok),
    instagram = case when coalesce(k.instagram, '') = '' then d.instagram
                     when coalesce(d.instagram, '') = '' or position(lower(d.instagram) in lower(k.instagram)) > 0 then k.instagram
                     else k.instagram || ', ' || d.instagram end,
    platforms = (select array_agg(distinct p) from unnest(coalesce(k.platforms, '{}') || coalesce(d.platforms, '{}')) p),
    platforms_other = coalesce(nullif(k.platforms_other, ''), d.platforms_other),
    notes = case when coalesce(d.notes, '') = '' then k.notes when coalesce(k.notes, '') = '' then d.notes else k.notes || E'\n\n' || d.notes end,
    business_id = coalesce(k.business_id, d.business_id),
    heat = case when 'hot' in (k.heat, d.heat) then 'hot' when 'normal' in (k.heat, d.heat) then 'normal' else k.heat end,
    stage = case when coalesce(rd, 0) > coalesce(rk, 0) then d.stage else k.stage end,
    next_action = case when k.next_at is null and d.next_at is not null then d.next_action else k.next_action end,
    next_at = coalesce(k.next_at, d.next_at),
    consent = coalesce(nullif(k.consent, ''), d.consent),
    do_not_contact = coalesce(k.do_not_contact, false) or coalesce(d.do_not_contact, false),
    plan = coalesce(k.plan, d.plan),
    renews_at = coalesce(k.renews_at, d.renews_at),
    profile = case when coalesce(k.profile, '{}'::jsonb) = '{}'::jsonb then d.profile else k.profile end
  where id = p_keep;

  insert into lead_events (lead_id, kind, body, by_user)
  values (p_keep, 'system', 'Ενώθηκε με το διπλό «' || d.name || '»' || coalesce(' (' || nullif(d.source, '') || ')', '') || ': πέρασαν το ιστορικό και τα στοιχεία του.', auth.uid());
  delete from leads where id = p_drop;
end $$;
revoke execute on function public.admin_merge_leads(uuid, uuid) from public, anon;
