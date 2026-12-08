-- A review marks its job as reviewed. guard_activity kept "reviewed" unchanged for the owner,
-- so the update from guard_review was undone; trusted database functions now set a flag for it.
create or replace function public.guard_activity() returns trigger
language plpgsql security definer set search_path = public as $$
declare is_owner boolean; is_biz boolean;
begin
  if auth.uid() is null or public.is_admin() or coalesce(current_setting('tutumu.trusted', true), '') = 'on' then return new; end if;
  is_owner := public.owns_car(new.car_id);
  is_biz := new.business_id is not null and new.business_id in (select my_business_ids());

  if tg_op = 'INSERT' then
    if is_biz and not is_owner then
      if not public.kind_allowed_for_business(new.business_id, new.kind) then
        raise exception 'Αυτός ο τύπος εργασίας δεν αντιστοιχεί στην επιχείρηση';
      end if;
      new.owner_comment := '';
      new.reviewed := false;
    elsif is_owner then
      new.business_comment := '';
      new.reviewed := true;
      new.booking_id := null;
    end if;
    return new;
  end if;

  -- UPDATE
  if is_biz and not is_owner then
    new.owner_comment := old.owner_comment;
    new.reviewed := old.reviewed;
    new.car_id := old.car_id;
    new.business_id := old.business_id;
    new.booking_id := old.booking_id;
    if new.kind <> old.kind and not public.kind_allowed_for_business(new.business_id, new.kind) then
      raise exception 'Αυτός ο τύπος εργασίας δεν αντιστοιχεί στην επιχείρηση';
    end if;
  elsif is_owner then
    new.business_comment := old.business_comment;
    new.reviewed := old.reviewed;
    new.car_id := old.car_id;
    new.booking_id := old.booking_id;
    if old.booking_id is not null or (old.business_id is not null and old.created_by <> auth.uid()) then
      -- recorded by a business: the owner can only comment and mark it important
      new.kind := old.kind; new.title := old.title; new.done_on := old.done_on;
      new.km := old.km; new.cost := old.cost; new.business_id := old.business_id;
    end if;
  end if;
  return new;
end $$;

create or replace function public.guard_review() returns trigger
language plpgsql security definer set search_path = public as $$
declare a activities;
begin
  select * into a from activities where id = new.activity_id;
  if a.id is null or a.business_id is null or not public.owns_car(a.car_id) then
    raise exception 'Κριτική μόνο για εργασία επιχείρησης στο δικό σου όχημα';
  end if;
  new.owner_id := auth.uid();
  new.business_id := a.business_id;
  select split_part(name, ' ', 1) into new.author_name from profiles where id = auth.uid();
  perform set_config('tutumu.trusted', 'on', true);
  update activities set reviewed = true where id = a.id;
  perform set_config('tutumu.trusted', '', true);
  return new;
end $$;
