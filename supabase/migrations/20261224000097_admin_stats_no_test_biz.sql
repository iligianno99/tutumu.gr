-- admin_stats: «(Test)» businesses are left out of every business figure (new, active, pending, page set-up,
-- views and contacts, bookings), not only bookings (owner, 24/12). Patches the live definition in place.
do $$
declare
  d text := pg_get_functiondef('public.admin_stats(date,date)'::regprocedure);
  old text := 'all_biz as (select b.* from businesses b join real r on r.id = b.owner_id)';
begin
  if position(old in d) = 0 then raise exception 'admin_stats: all_biz clause not found'; end if;
  execute replace(d, old, 'all_biz as (select b.* from businesses b join real r on r.id = b.owner_id where b.name !~* ''\(test\)'')');
end $$;
