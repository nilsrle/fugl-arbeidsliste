-- Bjørn godkjenner uken. Uken holdes låst mens Anne sender tilbake.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000002');
begin;
select public.approve_week(payout, ids) from test.samtidig where navn = 'uke 15';
select pg_sleep(3);
commit;
