-- «Δεν χρειάζεται» επόμενο βήμα (owner 31/12/2026: e.g. a lead we talk to often on Instagram): leads.next_skip holds the reason;
-- such a lead leaves «Χωρίς επόμενο βήμα». Setting a next date clears it.
alter table leads add column if not exists next_skip text;
create or replace function public.lead_clear_next_skip() returns trigger language plpgsql set search_path = public as $$
begin
  if new.next_at is not null then new.next_skip := null; end if;
  return new;
end $$;
drop trigger if exists lead_clear_next_skip on leads;
create trigger lead_clear_next_skip before insert or update of next_at on leads for each row execute function public.lead_clear_next_skip();
