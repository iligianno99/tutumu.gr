-- The tyres date is now «Έλεγχος ελαστικών»: a check every year, set a year after any tyre job
-- (full or partial change, or a front-rear rotation). The last real change is shown from the service book.
-- Existing dates are left as they are.
update job_kinds set months = 12, due_label = 'Έλεγχος ελαστικών' where kind = 'tyres';
