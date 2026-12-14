-- Social profiles of a lead (handle or URL) and contact log kinds for social messages.
alter table public.leads
  add column if not exists facebook text check (length(facebook) <= 200),
  add column if not exists instagram text check (length(instagram) <= 200),
  add column if not exists tiktok text check (length(tiktok) <= 200);
alter table public.lead_events drop constraint if exists lead_events_kind_check;
alter table public.lead_events add constraint lead_events_kind_check
  check (kind in ('note', 'call', 'email', 'sms', 'viber', 'whatsapp', 'meeting', 'stage', 'system', 'messenger', 'instagram', 'tiktok'));
