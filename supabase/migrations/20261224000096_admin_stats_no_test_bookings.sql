-- admin_stats: bookings (and so completed, no-shows, reviews in the bookings figures) leave out «(Test)» businesses,
-- like admin_jobs() and admin_biz_usage() (owner, 24/12). Patches the live definition in place.
do $$
declare
  d text := pg_get_functiondef('public.admin_stats(date,date)'::regprocedure);
  old text := 'join all_biz ab on ab.id = b.business_id where b.created_at';
begin
  if position(old in d) = 0 then raise exception 'admin_stats: bookings clause not found'; end if;
  execute replace(d, old, 'join all_biz ab on ab.id = b.business_id where ab.name !~* ''\(test\)'' and b.created_at');
end $$;
