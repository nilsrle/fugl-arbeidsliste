-- Det som ble lagret først, står. Det som kom sist, ble ikke lagret, og ingenting er halvveis.
select test.ok((select status = 'open' and review_note = 'Støvsug også' from public.chore_instances where id = 'i-tiril_2099-01-08-t-rydde'),
  'Uke 8: Annes tilbakesending står');
select test.ok((select status from public.chore_instances where id = 'i-tiril_2099-01-08-t-oppvask') = 'pending',
  'Uke 8: oppvasken venter fortsatt, fordi godkjenningen stoppet');
select test.ok(not exists (select 1 from public.payouts where period_id = 'tiril_2099-01-08'), 'Uke 8: ingen utbetaling');
select test.ok((select count(*) from public.chore_instances where period_id = 'tiril_2099-01-15' and status = 'approved') = 2,
  'Uke 15: Bjørns godkjenning står');
select test.ok((select feedback is null from public.periods where id = 'tiril_2099-01-15')
  and not exists (select 1 from public.chore_instances where period_id = 'tiril_2099-01-15' and review_note is not null),
  'Uke 15: ingen beskjed fra Annes tilbakesending');
select test.ok((select amount_kr from public.payouts where id = 'pay-tiril_2099-01-15-a1') = 70, 'Uke 15: utbetalingen stemmer');
select test.ok(not exists (
  select 1 from public.periods p
  where p.family_id = 'f-7'
    and (select coalesce(sum(amount_kr), 0) from public.chore_instances where period_id = p.id and status = 'approved')
      is distinct from (select coalesce(sum(chore_kr), 0) from public.payouts where period_id = p.id)
), 'Godkjente oppgaver og utbetalinger stemmer i hver uke i Fjell');
drop table test.samtidig;
