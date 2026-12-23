-- A pasted link sometimes gets the next word glued to it (utm_campaign=fb-omadesΕίναι).
-- Keep only the slug part of a campaign (classify() in lib/channels.ts does the same in the browser);
-- the triggers also catch first touches already stored in visitors' browsers.
create or replace function public.clean_campaign(v text) returns text language sql immutable
as $$ select coalesce(nullif(substring(trim(v) from '^[A-Za-z0-9_.-]+'), ''), nullif(trim(v), '')) $$;

create or replace function public.clean_campaign_row() returns trigger language plpgsql
as $$ begin new.campaign := public.clean_campaign(new.campaign); return new; end $$;

drop trigger if exists clean_campaign on public.site_sessions;
create trigger clean_campaign before insert or update of campaign on public.site_sessions for each row execute function public.clean_campaign_row();
drop trigger if exists clean_campaign on public.signup_sources;
create trigger clean_campaign before insert or update of campaign on public.signup_sources for each row execute function public.clean_campaign_row();

update public.site_sessions set campaign = campaign where campaign !~ '^[A-Za-z0-9_.-]+$';
update public.signup_sources set campaign = campaign where campaign !~ '^[A-Za-z0-9_.-]+$';
