-- Driver extras: consent for promotional messages, self-service account deletion.

-- Consent for promotional messages (GDPR): off unless the driver turns it on. The time is kept as proof.
alter table public.profiles
  add column marketing_opt_in boolean not null default false,
  add column marketing_opt_in_at timestamptz;

-- Sign-up: also store the "send me offers" choice from the sign-up form.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); is_biz boolean := m->>'role' = 'business';
  bname text := trim(coalesce(m->>'business_name', '')); btype text := coalesce(m->>'business_type', '');
  addr text := trim(coalesce(m->>'address', '')); area text;
  mk boolean := not is_biz and coalesce(m->>'marketing', 'false') = 'true';
begin
  insert into public.profiles (id, role, name, phone, email, marketing_opt_in, marketing_opt_in_at)
  values (new.id, case when is_biz then 'business'::user_role else 'owner'::user_role end,
          coalesce(m->>'name', ''), coalesce(m->>'phone', ''), coalesce(new.email, ''),
          mk, case when mk then now() end);
  if is_biz and bname <> '' then
    if not exists (select 1 from business_type_kinds where business_type = btype) then btype := 'Γενικό συνεργείο'; end if;
    area := trim(regexp_replace(split_part(addr, ',', array_length(string_to_array(addr, ','), 1)), '\s*\d[\d\s]*$', ''));
    insert into public.businesses (owner_id, slug, name, types, address, area, mobile, email)
    values (new.id, public.unique_business_slug(bname || ' ' || coalesce(area, '')), bname, array[btype], addr,
            coalesce(area, ''), coalesce(m->>'phone', ''), coalesce(new.email, ''));
  end if;
  return new;
end $$;

-- Changing the choice later keeps the time it was turned on.
create or replace function public.stamp_marketing() returns trigger language plpgsql as $$
begin
  if new.marketing_opt_in is distinct from old.marketing_opt_in then
    new.marketing_opt_in_at := case when new.marketing_opt_in then now() end;
  end if;
  return new;
end $$;
create trigger stamp_marketing before update of marketing_opt_in on public.profiles
  for each row execute function public.stamp_marketing();

-- A driver deletes their own account. Everything of theirs goes with it (cars, jobs, due dates,
-- notifications cascade from the profile). The app removes the photo files first.
-- Admins are removed by hand.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'Δεν έχεις συνδεθεί'; end if;
  if public.is_admin() then raise exception 'Ο λογαριασμός διαχείρισης δεν διαγράφεται από εδώ'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
