-- Bjørn godkjenner mens Annes tilbakesending ikke er ferdig lagret. Han leser at ryddingen venter, men
-- når den er lagret, venter den ikke lenger. Da stopper godkjenningen.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000002');
select test.throws_with($$select public.approve_week(payout, ids) from test.samtidig where navn = 'uke 8'$$,
  'uken er endret', 'Bjørn godkjenner samtidig som Anne sender tilbake');
