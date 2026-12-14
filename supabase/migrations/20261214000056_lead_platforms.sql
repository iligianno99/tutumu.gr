-- Competitor platforms a lead already uses (multi-select), plus free text for others.
alter table public.leads add column if not exists platforms text[] not null default '{}';
alter table public.leads add column if not exists platforms_other text check (length(platforms_other) <= 160);
create index if not exists leads_platforms on public.leads using gin (platforms);
