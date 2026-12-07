-- Check job visibility on the row itself, so INSERT … RETURNING works
-- (a function that looks the row up by id cannot see it yet).
drop policy "activity: who may see" on public.activities;
create policy "activity: who may see" on public.activities for select using (
  public.owns_car(car_id)
  or business_id in (select public.my_business_ids())
  or (important and public.business_serves_car(car_id))
  or public.is_admin());
