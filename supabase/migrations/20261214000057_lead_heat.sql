-- How warm a sales lead is (the admin's own judgement): cold / normal / hot.
alter table public.leads add column if not exists heat text not null default 'normal'
  check (heat in ('cold', 'normal', 'hot'));
create index if not exists leads_heat_idx on public.leads (heat);
