-- Anne har en eldre app, som sender tilbake med vanlig lagring. Raden holdes låst mens Bjørn godkjenner.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000001');
begin;
update public.chore_instances set status = 'open', checked = false, review_note = 'Støvsug også'
  where id = 'i-tiril_2099-01-08-t-rydde';
select pg_sleep(3);
commit;
