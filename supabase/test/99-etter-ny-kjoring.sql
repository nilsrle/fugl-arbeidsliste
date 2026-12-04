-- Kjøres etter at schema.sql er kjørt på nytt oppå dataene fra de andre testene.
-- Ingenting av det familien har lagt inn, skal forsvinne eller tilbakestilles.

select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Beløpet Nils endret, er beholdt');
select test.ok((select bonus_amount from public.settings where id = 1) = 60, 'Bonusen er beholdt');
select test.ok((select fugl_reminder_weekday from public.settings where id = 1) = 3, 'Fugls påminnelse er beholdt');
select test.ok((select count(*) from public.members where email in ('nils@test.no', 'fugl@test.no')) = 2, 'Medlemmene er beholdt');
select test.ok((select role from public.members where email = 'fugl@test.no') = 'child', 'Fugl er fortsatt barn');
select test.ok((select count(*) from public.allowed_emails where email like '%@test.no') = 3, 'Familielisten er beholdt');

-- Tilgangene skal også være riktige etter en ny kjøring.
set role anon;
select test.login(null, 'anon');
select test.throws('select public.maintain_periods()', 'anon kaller maintain_periods etter ny kjøring');
select test.throws('select count(*) from public.chores', 'anon leser oppgavene etter ny kjøring');
reset role;
select test.logout();

-- Ukeslønn, godkjenninger og slettinger fra 02-familiedata.sql.
select test.ok((select amount_kr from public.payouts where id = 'test-ukeslonn') = 145, 'Ukeslønnen er beholdt');
select test.ok((select paid from public.payouts where id = 'test-ukeslonn'), 'Ukeslønnen er fortsatt betalt');
select test.ok((select paid_at from public.payouts where id = 'test-ukeslonn') = '2026-12-04T18:00:00Z', 'Betalingstidspunktet er beholdt');
select test.ok((select status from public.chore_instances where chore_id = 'bad') = 'approved', 'Godkjenningen er beholdt');
select test.ok(not exists (select 1 from public.chores where id = 'middag'), 'Slettet standardoppgave kommer ikke tilbake');
select test.ok(not exists (select 1 from public.allowed_emails where email like 'bytt-ut-%'), 'Eksempeladressene kommer ikke tilbake');
