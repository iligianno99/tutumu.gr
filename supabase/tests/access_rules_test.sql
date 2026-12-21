-- Access-rule test. Runs as one DO block and always ends with RAISE, so every row it creates is rolled back.
-- Run it in the SQL editor of the dev project and read the RESULT line: each check says what it wants.
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); x uuid:=gen_random_uuid(); y uuid:=gen_random_uuid();
bx uuid; byy uuid; ca uuid; cb uuid; t timestamptz; out text:=''; n int; ok boolean; v numeric; aid uuid;
begin
  insert into auth.users (id,instance_id,aud,role,email,raw_user_meta_data) values
   (a,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','a@t.test','{"name":"Άννα Α","role":"owner"}'),
   (b,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','b@t.test','{"name":"Βασίλης Β","role":"owner"}'),
   (x,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','x@t.test','{"name":"Χ","role":"business"}'),
   (y,'00000000-0000-0000-0000-000000000000','authenticated','authenticated','y@t.test','{"name":"Υ","role":"business"}');
  insert into businesses (owner_id,slug,name,types,status,open_days,capacity) values (x,'tx','Συνεργείο Χ','{Γενικό συνεργείο}','active','{0,1,2,3,4,5,6}',1) returning id into bx;
  insert into businesses (owner_id,slug,name,types,status,open_days,capacity) values (y,'ty','Detailing Υ','{Car detailing}','active','{0,1,2,3,4,5,6}',1) returning id into byy;
  t := ((date_trunc('day', now() at time zone 'Europe/Athens') + interval '2 days 10 hours') at time zone 'Europe/Athens');

  -- owner A
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true); execute 'set local role authenticated';
  insert into cars (owner_id,brand,model,plate,km) values (a,'VW','Polo','ΑΑΑ1111',1000) returning id into ca;
  insert into car_due_dates values (ca,'kteo',current_date+20);
  insert into activities (car_id,kind,title,done_on,km) values (ca,'custom','Δική μου',current_date-5,1000);
  insert into bookings (car_id,owner_id,business_id,starts_at,ends_at) values (ca,a,bx,t,t+interval '1 hour');
  insert into bookings (car_id,owner_id,business_id,starts_at,ends_at) values (ca,a,byy,t,t+interval '1 hour');
  begin insert into bookings (car_id,owner_id,business_id,starts_at,ends_at) values (ca,a,bx,t+interval '30 min',t+interval '90 min'); out:=out||'FAIL overbooking allowed; '; exception when others then out:=out||'ok capacity; '; end;
  execute 'reset role';

  -- owner B
  perform set_config('request.jwt.claims', json_build_object('sub',b,'role','authenticated')::text, true); execute 'set local role authenticated';
  insert into cars (owner_id,brand,model,plate) values (b,'Opel','Corsa','ΒΒΒ2222') returning id into cb;
  select count(*) into n from activities where car_id=ca; out:=out||'B sees A jobs='||n||' (want 0); ';
  select count(*) into n from cars; out:=out||'B cars='||n||' (want 1); ';
  begin insert into activities (car_id,kind,title,done_on) values (ca,'custom','hack',current_date); out:=out||'FAIL B wrote on A car; '; exception when others then out:=out||'ok B blocked; '; end;
  execute 'reset role';

  -- business X
  perform set_config('request.jwt.claims', json_build_object('sub',x,'role','authenticated')::text, true); execute 'set local role authenticated';
  insert into activities (car_id,business_id,kind,title,done_on,km,cost,business_comment,important) values (ca,bx,'oil','Λάδια',current_date,1500,80,'5W30',true) returning id into aid;
  begin insert into activities (car_id,business_id,kind,title,done_on) values (ca,bx,'detailing','x',current_date); out:=out||'FAIL kind not checked; '; exception when others then out:=out||'ok kind checked; '; end;
  begin insert into activities (car_id,business_id,kind,title,done_on) values (cb,bx,'oil','x',current_date); out:=out||'FAIL X wrote on unserved car; '; exception when others then out:=out||'ok unserved blocked; '; end;
  select count(*) into n from car_due_dates; out:=out||'X sees due='||n||' (want 0); ';
  select count(*) into n from cars; out:=out||'X cars='||n||' (want 1); ';
  select count(*) into n from activities; out:=out||'X jobs='||n||' (want 1); ';
  select count(*) into n from profiles where id<>x; out:=out||'X profiles='||n||' (want 1); ';
  update bookings set status='approved' where business_id=bx;
  begin update businesses set status='active', stats='{"views":999}' where id=bx; select (stats->>'views')::int into n from businesses where id=bx; out:=out||'X stats views='||n||' (want 0); '; end;
  execute 'reset role';

  -- business Y (detailing): sees its own wash + X's important oil, not A's own entry
  perform set_config('request.jwt.claims', json_build_object('sub',y,'role','authenticated')::text, true); execute 'set local role authenticated';
  insert into activities (car_id,business_id,kind,title,done_on) values (ca,byy,'wash','Πλύσιμο',current_date);
  select count(*) into n from activities; out:=out||'Y jobs='||n||' (want 2: own wash + X important); '; select count(*) into n from bookings; out:=out||'Y bookings='||n||' (want 1); ';
  execute 'reset role';
  -- owner A: sees all 3, cannot change the business's cost; due date advanced by oil job
  perform set_config('request.jwt.claims', json_build_object('sub',a,'role','authenticated')::text, true); execute 'set local role authenticated';
  select count(*) into n from activities; out:=out||'A jobs='||n||' (want 3); ';
  update activities set cost=1, owner_comment='σχόλιο' where id=aid; select cost into v from activities where id=aid; out:=out||'A edit biz cost -> '||v||' (want 80); ';
  select count(*) into n from car_due_dates where car_id=ca and kind='oil'; out:=out||'oil due created='||n||'; ';
  select km into n from cars where id=ca; out:=out||'km='||n||' (want 1500); ';
  select count(*) into n from notifications; out:=out||'A notifications='||n||'; ';
  -- migration 70: no role/email changes on your own profile, no cron jobs, no other people's cars
  begin update profiles set email='victim@t.test' where id=a; out:=out||'A email change ALLOWED (want blocked); '; exception when others then out:=out||'ok email locked; '; end;
  begin update profiles set role='admin' where id=a; out:=out||'A role change ALLOWED (want blocked); '; exception when others then out:=out||'ok role locked; '; end;
  begin perform booking_reminders(); out:=out||'A ran cron ALLOWED (want blocked); '; exception when others then out:=out||'ok cron locked; '; end;
  out:=out||'A next km of B car='||coalesce(next_service_km(cb)::text,'null')||' (want null); ';
  execute 'reset role';
  raise exception 'RESULT: %', out;
end $$;
