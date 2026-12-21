-- Security review (December 2026).
-- 1. booking_reminders() is the daily cron job; it was callable by anyone through the API, which would resend
--    «Το ραντεβού σου είναι αύριο» to every driver on each call. Only the cron (postgres) runs it now.
revoke execute on function public.booking_reminders() from public, anon, authenticated;

-- 2. next_service_km(car) read any car's next service km by id. Signed-in users only, and only for a car they may see.
create or replace function public.next_service_km(p_car uuid)
 returns integer language sql stable security definer set search_path to 'public'
as $$
  select a.km + c.service_every_km from activities a join cars c on c.id = a.car_id
  where a.car_id = p_car and a.kind = 'service' and a.km > 0
    and (auth.uid() is null or public.owns_car(p_car) or public.business_serves_car(p_car) or public.is_admin())
  order by a.done_on desc, a.km desc limit 1
$$;
revoke execute on function public.next_service_km(uuid) from public, anon;
grant execute on function public.next_service_km(uuid) to authenticated;

-- 3. A user could change their own profile email through the API: notification emails would then go to someone
--    else, and find_driver() (exact email) would match the wrong person. The app never edits these columns, so
--    email, ref_code and unsub_token change only through trusted code (no auth.uid(): triggers, cron) or an admin.
create or replace function public.guard_profile()
 returns trigger language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role then raise exception 'Δεν επιτρέπεται αλλαγή ρόλου'; end if;
    if new.email is distinct from old.email or new.ref_code is distinct from old.ref_code or new.unsub_token is distinct from old.unsub_token then
      raise exception 'Δεν επιτρέπεται αλλαγή αυτού του στοιχείου';
    end if;
  end if;
  return new;
end $$;

-- Keep profiles.email in step when the sign-in email itself changes (Supabase Auth email change).
create or replace function public.sync_profile_email()
 returns trigger language plpgsql security definer set search_path to 'public'
as $$
begin
  if new.email is distinct from old.email and new.email is not null then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.sync_profile_email() from public, anon, authenticated;
drop trigger if exists sync_profile_email on auth.users;
create trigger sync_profile_email after update of email on auth.users for each row execute function public.sync_profile_email();

-- 4. Escape quotes too (same as esc() in web/lib/emailTemplates.ts).
create or replace function public.html_escape(t text)
 returns text language sql immutable
as $$
  select replace(replace(replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
$$;
