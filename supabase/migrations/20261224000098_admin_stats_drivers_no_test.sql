-- admin_stats: in the driver figures, a booking counts only with a real business, not a «(Test)» one (owner, 24/12).
do $$
declare
  d text := pg_get_functiondef('public.admin_stats(date,date)'::regprocedure);
  old text := 'exists (select 1 from bookings b where b.owner_id = dr.id) has_booking';
begin
  if position(old in d) = 0 then raise exception 'admin_stats: has_booking clause not found'; end if;
  execute replace(d, old, 'exists (select 1 from bookings b join businesses z on z.id = b.business_id where b.owner_id = dr.id and z.name !~* ''\(test\)'') has_booking');
end $$;
