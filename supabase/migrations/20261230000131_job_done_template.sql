-- complete_booking() had fallen back to the old notify() (no template, no link): the driver got «Αξιολόγησε την …»
-- without the button to the review. Send the `job_done` template again, linked to the review form of this job.
do $do$
declare d text := pg_get_functiondef('public.complete_booking(uuid,text,text,date,integer,numeric,text,boolean,integer,text[])'::regprocedure); o text := d;
begin
  d := replace(d, $a$perform public.notify(bk.owner_id, 'Αξιολόγησε την ' || bname, 'Η εργασία «' || t || '» ολοκληρώθηκε και γράφτηκε στο βιβλίο service.');$a$,
    $a$if bk.owner_id is not null then
    perform public.notify_tpl(bk.owner_id, 'job_done', jsonb_build_object('επιχείρηση', bname, 'εργασία', t), '/rantevou?kritiki=' || aid);
  end if;$a$);
  if d = o then raise exception 'complete_booking patch did not apply'; end if;
  execute d;
end $do$;
