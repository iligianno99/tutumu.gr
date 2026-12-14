-- «Έτοιμο προφίλ» for sales leads: what the business's Tutumu page would hold (services, brands, landline, description),
-- built by the app from the import notes (lib/leadProfile.ts). Shown on the public preview /selida/<token> and copied
-- into the business when it signs up through the lead's link.

alter table public.leads add column if not exists profile jsonb not null default '{}'::jsonb;

-- Preview of a lead's page, by its secret token. Only while the lead has no business yet and is not lost.
create or replace function public.lead_page(p_token text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', l.name, 'type', l.type, 'area', l.area, 'address', l.address, 'phone', l.phone,
    'email', l.email, 'website', l.website, 'facebook', l.facebook, 'instagram', l.instagram, 'profile', l.profile)
  from leads l where l.token = p_token and l.business_id is null and l.stage <> 'lost' and length(p_token) >= 16
$$;
revoke all on function public.lead_page(text) from public;
grant execute on function public.lead_page(text) to anon, authenticated;

-- On sign-up through the lead's link: link the lead (as before) and fill the new page from the lead's profile.
-- Only empty fields are filled, and services only when the business has none.
create or replace function public.lead_claim_on_business()
returns trigger language plpgsql security definer set search_path = public as $$
declare tok text; l leads%rowtype; p jsonb; mob text; i int := 0; s jsonb; added int := 0;
begin
  select u.raw_user_meta_data->>'lead' into tok from auth.users u where u.id = new.owner_id;
  if tok is null or tok = '' then return null; end if;
  select * into l from leads where token = tok and business_id is null for update;
  if l.id is null then return null; end if;
  update leads set business_id = new.id,
    stage = case when stage in ('new', 'attempt', 'contacted', 'lost') then 'signed' else stage end
  where id = l.id;
  insert into lead_events (lead_id, kind, body, by_user) values (l.id, 'system', 'Εγγράφηκε μέσα από τον σύνδεσμο του lead.', null);

  p := coalesce(l.profile, '{}'::jsonb);
  mob := case when regexp_replace(coalesce(l.phone, ''), '\D', '', 'g') ~ '^(30)?69\d{8}$' then l.phone end;
  perform set_config('tutumu.trusted', 'on', true);
  update businesses b set
    description = case when b.description = '' then coalesce(p->>'description', '') else b.description end,
    brands = case when cardinality(b.brands) = 0 and jsonb_typeof(p->'brands') = 'array'
      then array(select jsonb_array_elements_text(p->'brands')) else b.brands end,
    mobile = case when b.mobile = '' and mob is not null then mob else b.mobile end,
    phone = case when b.phone = '' then coalesce(p->>'landline', case when mob is null then l.phone end, '') else b.phone end,
    email = case when b.email = '' then coalesce(l.email, '') else b.email end,
    website = case when b.website = '' then coalesce(l.website, '') else b.website end,
    facebook = case when b.facebook = '' then coalesce(l.facebook, '') else b.facebook end,
    instagram = case when b.instagram = '' then coalesce(l.instagram, '') else b.instagram end
  where b.id = new.id;

  if jsonb_typeof(p->'services') = 'array' and not exists (select 1 from services where business_id = new.id) then
    for s in select * from jsonb_array_elements(p->'services') loop
      if exists (select 1 from job_kinds where kind = s->>'kind') then
        insert into services (business_id, name, kind, position) values (new.id, left(s->>'name', 120), s->>'kind', i);
        i := i + 1; added := added + 1;
      end if;
    end loop;
  end if;
  if added > 0 or p ? 'description' then
    insert into lead_events (lead_id, kind, body, by_user)
    values (l.id, 'system', format('Η σελίδα γέμισε από το έτοιμο προφίλ (%s υπηρεσίες).', added), null);
  end if;
  return null;
end $$;

-- The business opened its ready page (called from the page in the browser, not by link-preview bots; the admin's own
-- views are skipped by the app). One timeline row per 12 hours; a cold lead becomes «Κανονικό».
create or replace function public.lead_page_seen(p_token text)
returns void language plpgsql security definer set search_path = public as $$
declare l leads%rowtype;
begin
  select * into l from leads where token = p_token and business_id is null and length(p_token) >= 16;
  if l.id is null then return; end if;
  if exists (select 1 from lead_events where lead_id = l.id and kind = 'system' and body like 'Άνοιξε την έτοιμη σελίδα%' and at > now() - interval '12 hours') then return; end if;
  insert into lead_events (lead_id, kind, body, by_user)
  values (l.id, 'system', 'Άνοιξε την έτοιμη σελίδα' || case when l.heat = 'cold' then ' (Κρύο → Κανονικό).' else '.' end, null);
  if l.heat = 'cold' then update leads set heat = 'normal' where id = l.id; end if;
end $$;
revoke all on function public.lead_page_seen(text) from public;
grant execute on function public.lead_page_seen(text) to anon, authenticated;
