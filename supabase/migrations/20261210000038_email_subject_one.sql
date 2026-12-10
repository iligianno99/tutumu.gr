-- Migration 37 added email_subject(text, text default ''); the old one-argument version made calls ambiguous.
drop function if exists public.email_subject(text);
