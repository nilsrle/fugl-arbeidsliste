-- Anne sender tilbake mens Bjørns godkjenning ikke er ferdig lagret. send_back venter på låsen på uken,
-- ser at ryddingen er godkjent, og lagrer ingenting.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000001');
select test.throws_with($$select public.send_back('tiril_2099-01-15', array['i-tiril_2099-01-15-t-rydde'], 'Støvsug også')$$,
  'uken er endret', 'Anne sender tilbake samtidig som Bjørn godkjenner');
