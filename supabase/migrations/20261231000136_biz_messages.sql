-- Business → own customers: one message (in-app + email) about a due service/ΚΤΕΟ/tyres/detailing visit (owner 31/12/2026).
-- Only drivers who are customers of that business (a booking or a job there), who accept business messages
-- (marketing_opt_in), and at most one message per business per driver every 7 days.
create table public.biz_messages (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses on delete cascade,
  owner_id uuid not null references public.profiles on delete cascade,
  body text not null,
  promo_id uuid references public.promotions on delete set null,
  created_at timestamptz not null default now()
);
create index biz_messages_biz_owner on public.biz_messages (business_id, owner_id, created_at desc);
alter table public.biz_messages enable row level security;
create policy "biz reads own messages" on public.biz_messages for select
  using (exists (select 1 from businesses b where b.id = business_id and b.owner_id = auth.uid()));

-- Is this driver a customer of this business?
create or replace function public.is_biz_customer(p_biz uuid, p_owner uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings x where x.business_id = p_biz and x.owner_id = p_owner)
      or exists (select 1 from activities a join cars c on c.id = a.car_id where a.business_id = p_biz and c.owner_id = p_owner)
$$;
revoke all on function public.is_biz_customer(uuid, uuid) from public, anon, authenticated;

-- Who of these would get a message now, and why the rest would not (counts only, no names).
create or replace function public.biz_message_check(p_owners uuid[]) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare biz uuid; ok uuid[] := '{}'; no_optin int := 0; recent int := 0; o uuid;
begin
  select id into biz from businesses where owner_id = auth.uid() and status = 'active' limit 1;
  if biz is null then return jsonb_build_object('ok', '[]'::jsonb, 'no_optin', 0, 'recent', 0); end if;
  foreach o in array coalesce(p_owners, '{}') loop
    if not public.is_biz_customer(biz, o) then continue; end if;
    if not coalesce((select marketing_opt_in from profiles where id = o), false) then no_optin := no_optin + 1;
    elsif exists (select 1 from biz_messages m where m.business_id = biz and m.owner_id = o and m.created_at > now() - interval '7 days') then recent := recent + 1;
    else ok := ok || o; end if;
  end loop;
  return jsonb_build_object('ok', to_jsonb(ok), 'no_optin', no_optin, 'recent', recent);
end $$;
revoke all on function public.biz_message_check(uuid[]) from public, anon;
grant execute on function public.biz_message_check(uuid[]) to authenticated;

insert into email_templates (key, audience, position, label, about, subject, body, button, vars, sample, email,
  def_subject, def_body, def_button, emoji, def_emoji)
values
 ('biz_message', 'driver', 260, 'Μήνυμα από επιχείρηση', 'Όταν μια επιχείρηση όπου έχεις πάει στέλνει μήνυμα από τον Πίνακα (μόνο αν δέχεσαι μηνύματα, έως 1 την εβδομάδα).',
  'Μήνυμα από {επιχείρηση}', '{μήνυμα}', 'Κλείσε ραντεβού',
  array['επιχείρηση','μήνυμα'],
  '{"επιχείρηση":"Συνεργείο Γιάννης","μήνυμα":"👋 Γεια Νίκο! Πλησιάζει το service του Golf. Κλείσε ραντεβού online με ένα πάτημα."}', true,
  'Μήνυμα από {επιχείρηση}', '{μήνυμα}', 'Κλείσε ραντεβού', '✉️', '✉️')
on conflict (key) do nothing;

-- Send. Re-checks everything; fills {όνομα} and {αυτοκίνητο} per driver. Returns how many got it.
create or replace function public.biz_message_send(p_owners uuid[], p_body text, p_promo uuid default null) returns integer
language plpgsql security definer set search_path = public as $$
declare b businesses; chk jsonb; o uuid; n int := 0; body text; first text; car text; promo text := ''; pr promotions;
begin
  select * into b from businesses where owner_id = auth.uid() and status = 'active' limit 1;
  if b.id is null then raise exception 'Η σελίδα σου δεν είναι ενεργή.'; end if;
  body := left(trim(coalesce(p_body, '')), 600);
  if length(body) < 10 then raise exception 'Γράψε ένα μήνυμα.'; end if;
  if p_promo is not null then
    select * into pr from promotions where id = p_promo and business_id = b.id and valid_until >= (now() at time zone 'Europe/Athens')::date;
    if pr.id is not null then promo := E'\n\n🏷️ Προσφορά: ' || pr.title || ' (έως ' || to_char(pr.valid_until, 'DD/MM') || ')'; end if;
  end if;
  chk := public.biz_message_check(p_owners);
  for o in select (jsonb_array_elements_text(chk->'ok'))::uuid loop
    select nullif(split_part(trim(name), ' ', 1), '') into first from profiles where id = o;
    select c.brand || ' ' || c.model into car from cars c
      where c.owner_id = o and (exists (select 1 from bookings x where x.car_id = c.id and x.business_id = b.id)
        or exists (select 1 from activities a where a.car_id = c.id and a.business_id = b.id))
      order by c.created_at limit 1;
    perform public.notify_tpl(o, 'biz_message', jsonb_build_object('επιχείρηση', b.name,
      'μήνυμα', replace(replace(body, '{όνομα}', coalesce(first, '')), '{αυτοκίνητο}', coalesce(car, 'το αυτοκίνητό σου')) || promo
        || E'\n\nΤο λαμβάνεις επειδή δέχεσαι μηνύματα από επιχειρήσεις όπου έχεις πάει. Μπορείς να το αλλάξεις στον Λογαριασμό σου.'),
      '/epixeiriseis/' || b.slug || '?rantevou=1#rantevou');
    insert into biz_messages (business_id, owner_id, body, promo_id) values (b.id, o, body, pr.id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.biz_message_send(uuid[], text, uuid) from public, anon;
grant execute on function public.biz_message_send(uuid[], text, uuid) to authenticated;
