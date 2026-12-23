-- Owner's rule (23/12): every business that signs up is in the CRM.
-- After lead_claim_on_business (sign-up through a lead's link), lead_zz_business_signup:
--   * a lead already linked → nothing more;
--   * an unlinked lead with the same phone (last 10 digits) or the same name → linked ("match");
--   * otherwise a new lead.
-- Either way the lead goes to «Ενεργή χρήση» (if it was earlier), with its source taken from the sign-up's
-- UTM attribution (signup_sources, written by capture_signup_source before handle_new_user creates the business).
-- Test accounts (test-%) and admins are skipped.

create or replace function public.lead_source_from_signup(p_user uuid)
 returns text language sql stable security definer set search_path to 'public'
as $$
  select case
    when s.user_id is null then 'Απευθείας (tutumu.gr)'
    when s.source in ('instagram','ig') and coalesce(s.campaign, '') ilike '%dm%' then 'Instagram DM'
    when s.source in ('facebook','fb','instagram','ig','messenger') then 'Facebook/Instagram'
    when s.channel = 'print' then 'Φυλλάδιο / QR'
    when s.channel in ('organic_search','paid_search') then 'Αναζήτηση Google'
    when s.channel in ('friend','invite') then 'Σύσταση'
    when s.channel = 'direct' then 'Απευθείας (tutumu.gr)'
    else 'Άλλο' end
  from (select p_user as u) x left join signup_sources s on s.user_id = x.u;
$$;
revoke all on function public.lead_source_from_signup(uuid) from public, anon, authenticated;

create or replace function public.lead_business_signup()
 returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare l leads%rowtype; em text; rl text; pkey text; src text; att text; ss signup_sources%rowtype; oname text;
begin
  select p.email, p.role::text, p.name into em, rl, oname from profiles p where p.id = new.owner_id;
  if coalesce(em, '') ilike 'test-%' or rl = 'admin' then return null; end if;
  if exists (select 1 from leads where business_id = new.id) then return null; end if;

  select * into ss from signup_sources where user_id = new.owner_id;
  src := public.lead_source_from_signup(new.owner_id);
  att := case when ss.user_id is null then 'Εγγραφή χωρίς καταγεγραμμένη πηγή.'
    else 'Εγγραφή από: ' || concat_ws(' · ', ss.channel, ss.source, ss.campaign, ss.landing) || '.' end;

  pkey := right(regexp_replace(coalesce(nullif(new.mobile, ''), new.phone, ''), '\D', '', 'g'), 10);
  select * into l from leads x where x.business_id is null and (
      (length(pkey) = 10 and right(regexp_replace(coalesce(x.phone, ''), '\D', '', 'g'), 10) = pkey)
      or lower(trim(x.name)) = lower(trim(new.name)))
    order by (length(pkey) = 10 and right(regexp_replace(coalesce(x.phone, ''), '\D', '', 'g'), 10) = pkey) desc, x.created_at desc
    limit 1 for update;

  if l.id is not null then
    update leads set business_id = new.id, stage = case when stage in ('new','attempt','contacted','signed','lost') then 'active' else stage end,
      contact_name = coalesce(nullif(contact_name, ''), nullif(oname, ''))
    where id = l.id;
    insert into lead_events (lead_id, kind, body, by_user) values (l.id, 'system', 'Η επιχείρηση έκανε εγγραφή και συνδέθηκε με αυτό το lead. ' || att, null);
  else
    insert into leads (name, type, area, address, contact_name, phone, email, source, consent, stage, heat, business_id, notes, next_action, next_at)
    values (new.name, new.types[1], nullif(new.area, ''), nullif(new.address, ''), nullif(oname, ''),
      nullif(coalesce(nullif(new.mobile, ''), new.phone), ''), nullif(new.email, ''), src, 'customer', 'active', 'hot', new.id,
      att, 'Καλωσόρισμα: τηλέφωνο για να στήσει τη σελίδα', (now() at time zone 'Europe/Athens')::date + 1)
    returning * into l;
    insert into lead_events (lead_id, kind, body, by_user) values (l.id, 'system', 'Δημιουργήθηκε αυτόματα από την εγγραφή της επιχείρησης. ' || att, null);
  end if;
  return null;
exception when others then return null; -- the CRM must never block a sign-up
end $function$;

drop trigger if exists lead_zz_business_signup on public.businesses;
create trigger lead_zz_business_signup after insert on public.businesses for each row execute function public.lead_business_signup();
