-- Area boundaries for the CRM map (admin only, like area_geo): the administrative area around an
-- area's stored point, from OpenStreetMap reverse lookup (coordinates only), simplified GeoJSON.
alter table public.area_geo
  add column if not exists shape jsonb,
  add column if not exists shape_name text,
  add column if not exists shape_at timestamptz;
