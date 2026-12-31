-- TikTok link next to Facebook and Instagram on the business profile (owner 31/12/2026)
alter table public.businesses add column if not exists tiktok text not null default '';
