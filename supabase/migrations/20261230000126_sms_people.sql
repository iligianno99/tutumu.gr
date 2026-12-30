-- SMS open for everyone (owner, 30/12/2026, after the test reached him) and who has them on or off:
-- profiles.sms_opt_out_at (set by the mark_sms_opt_out trigger) and admin_sms_people() for Μηνύματα → SMS.
alter table public.profiles add column if not exists sms_opt_out_at timestamptz;
create or replace function public.mark_sms_opt_out() returns trigger language plpgsql as $$
begin
  if new.sms_opt_out is distinct from old.sms_opt_out then new.sms_opt_out_at := now(); end if;
  return new;
end $$;
drop trigger if exists mark_sms_opt_out on public.profiles;
create trigger mark_sms_opt_out before update of sms_opt_out on public.profiles for each row execute function public.mark_sms_opt_out();

create or replace function public.admin_sms_people() returns table (id uuid, name text, role text, business text, has_mobile boolean, opt_out boolean, changed_at timestamptz, sms_sent bigint, last_sms timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  return query
  select p.id, p.name, p.role::text, (select b.name from businesses b where b.owner_id = p.id order by b.created_at limit 1),
    public.user_sms_phone(p.id) is not null, p.sms_opt_out, p.sms_opt_out_at,
    (select count(*) from sms_log l where l.user_id = p.id and l.status = 'sent'),
    (select max(l.sent_at) from sms_log l where l.user_id = p.id and l.status = 'sent')
  from profiles p
  where p.role in ('owner', 'business') and p.email not like 'test-%'
  order by p.sms_opt_out desc, p.sms_opt_out_at desc nulls last, p.created_at desc;
end $$;
revoke execute on function public.admin_sms_people() from public, anon;
grant execute on function public.admin_sms_people() to authenticated;

update public.sms_settings set mode = 'all', updated_at = now();
