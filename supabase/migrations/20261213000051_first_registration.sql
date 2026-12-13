-- First registration date (άδεια κυκλοφορίας): a private car's first KTEO is due 4 years after it.
alter table public.cars add column first_reg date check (first_reg > '1950-01-01');
