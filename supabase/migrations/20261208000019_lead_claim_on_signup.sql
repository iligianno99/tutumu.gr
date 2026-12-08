-- Link a lead when its business is created from a sign-up that carried the lead token (user metadata "lead"),
-- so it also works when the email must be confirmed before the first sign-in. Replaces the claim_lead() call.
drop function public.claim_lead(text);

create function public.lead_claim_on_business() returns trigger
language plpgsql security definer set search_path = public as $$
declare tok text; l uuid;
begin
  select u.raw_user_meta_data->>'lead' into tok from auth.users u where u.id = new.owner_id;
  if tok is null or tok = '' then return null; end if;
  select id into l from leads where token = tok and business_id is null for update;
  if l is null then return null; end if;
  update leads set business_id = new.id,
    stage = case when stage in ('new', 'contacted', 'demo', 'lost') then 'signed' else stage end
  where id = l;
  insert into lead_events (lead_id, kind, body, by_user) values (l, 'system', 'Εγγράφηκε μέσα από τον σύνδεσμο του lead.', null);
  return null;
end $$;
create trigger lead_claim_on_business after insert on public.businesses for each row execute function public.lead_claim_on_business();
