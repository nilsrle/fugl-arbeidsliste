-- Kjøres etter at schema.sql er kjørt på nytt oppå dataene fra de andre testene.
-- Ingenting av det familien har lagt inn, skal forsvinne eller tilbakestilles.

select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Beløpet Nils endret, er beholdt');
select test.ok((select icon from public.chores where id = 'bad') = '🧽', 'Ikonet Nils valgte, er beholdt');
select test.ok((select bonus_amount from public.children where id = 'fugl') = 60, 'Bonusen er beholdt');
select test.ok((select reminder_weekday from public.children where id = 'fugl') = 3, 'Fugls påminnelse er beholdt');
select test.ok((select child_id from public.allowed_emails where email = 'fugl@test.no') = 'fugl', 'Fugls konto er fortsatt koblet til Fugl');
select test.ok((select count(*) from public.members where email in ('nils@test.no', 'fugl@test.no', 'ola@test.no')) = 3, 'Medlemmene er beholdt');
select test.ok((select role from public.members where email = 'fugl@test.no') = 'child', 'Fugl er fortsatt barn');
select test.ok((select count(*) from public.allowed_emails where email like '%@test.no') = 5, 'Familielisten er beholdt');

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

-- Barna fra 03-flere-barn.sql.
select test.ok((select count(*) from public.children) = 3, 'Alle barna er beholdt');
select test.ok((select child_id from public.allowed_emails where email = 'ola@test.no') = 'ola', 'Olas konto er fortsatt koblet til Ola');
select test.ok((select reminder_weekday from public.children where id = 'ola') = 2, 'Olas påminnelse er beholdt');
select test.ok((select child_id from public.chores where id = 'hund') = 'ola', 'Olas oppgave er fortsatt hans');
select test.ok((select child_id from public.chores where id = 'soppel') is null, 'Den felles oppgaven er fortsatt felles');
select test.ok((select child_id from public.chores where id = 'bad') = 'fugl', 'Fugls oppgave er fortsatt hennes');
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'soppel') = 'taken', 'Søppelet Fugl tok, er fortsatt tatt');
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'hund') = 'pending', 'Olas innsending venter fortsatt');
select test.ok((select count(*) from public.duty_checks) = 3, 'Pliktene er beholdt');
select test.ok((select count(*) from public.periods where id ~ '^\d{4}-\d{2}-\d{2}$') = 0, 'Ingen uke har gammel id');

-- Karis anbud og oppdrag fra 04-oppdrag.sql.
select test.ok((select count(*) from public.missions where child_id = 'kari') = 9, 'Anbudene er beholdt');
select test.ok((select status from public.missions where title = 'Male gjerdet') = 'rejected', 'Avslaget er beholdt');
select test.ok((select parent_note from public.missions where title = 'Male gjerdet') = 'Det gjør vi til våren.', 'Beskjeden er beholdt');
select test.ok((select status from public.chore_instances where title = 'Fikse knotten') = 'pending', 'Oppdraget som er sendt inn, venter fortsatt');
select test.ok((select count(*) from public.chore_instances where mission_id is not null) = 1, 'Ingen oppdrag har kommet to ganger');
