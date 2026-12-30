-- The admin profile had the placeholder mobile 6900000000 and the first test SMS went there.
-- sms_phone() now refuses placeholders (69 followed by the same digit 8 times, or 6912345678).
create or replace function public.sms_phone(p text) returns text language sql immutable as $$
  select case when x is null or x ~ '^3069(\d)\1{7}$' or x = '306912345678' then null else x end
  from (select case when d ~ '^69\d{8}$' then '30' || d when d ~ '^3069\d{8}$' then d when d ~ '^003069\d{8}$' then substr(d, 3) end x
        from (select regexp_replace(coalesce(p, ''), '\D', '', 'g') d) y) z
$$;
