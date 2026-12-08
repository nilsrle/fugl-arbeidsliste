-- Kjøres etter at schema.sql er kjørt på nytt oppå dataene fra de andre testene.
-- Ingenting av det familien har lagt inn, skal forsvinne eller tilbakestilles.

select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Beløpet Nils endret, er beholdt');
select test.ok((select icon from public.chores where id = 'bad') = '🧽', 'Ikonet Nils valgte, er beholdt');
select test.ok((select bonus_amount from public.children where id = 'fugl') = 60, 'Bonusen er beholdt');
select test.ok((select reminder_weekday from public.children where id = 'fugl') = 3, 'Fugls påminnelse er beholdt');
select test.ok((select child_id from public.allowed_emails where family_id = 'f-1' and email = 'fugl@test.no') = 'fugl', 'Fugls konto er fortsatt koblet til Fugl');
select test.ok((select count(*) from public.members where family_id = 'f-1' and email in ('nils@test.no', 'fugl@test.no', 'ola@test.no')) = 3, 'Medlemmene er beholdt');
select test.ok((select role from public.members where family_id = 'f-1' and email = 'fugl@test.no') = 'child', 'Fugl er fortsatt barn');
select test.ok((select child_id from public.members where family_id = 'f-1' and email = 'fugl@test.no') = 'fugl', 'Fugls medlemskap er fortsatt koblet til Fugl');
select test.ok((select count(*) from public.allowed_emails where family_id = 'f-1' and email like '%@test.no') = 5, 'Familielisten er beholdt');

select test.ok((select count(*) from public.schema_version) = 1, 'Versjonen står i én rad');
select test.ok((select reminder_ran_at is not null from public.schema_version), 'Tidspunktet for siste påminnelse er beholdt');

-- Tilgangene skal også være riktige etter en ny kjøring.
set role anon;
select test.login(null, 'anon');
select test.throws('select public.maintain_periods()', 'anon kaller maintain_periods etter ny kjøring');
select test.throws('select count(*) from public.chores', 'anon leser oppgavene etter ny kjøring');
reset role;
select test.logout();

-- Ukeslønn, godkjenninger og slettinger fra 02-familiedata.sql.
select test.ok((select amount_kr from public.payouts where id like 'pay-%-test') = 145, 'Ukeslønnen er beholdt');
select test.ok((select paid from public.payouts where id like 'pay-%-test'), 'Ukeslønnen er fortsatt betalt');
select test.ok((select paid_at from public.payouts where id like 'pay-%-test') = '2026-12-04T18:00:00Z', 'Betalingstidspunktet er beholdt');
select test.ok((select thanks from public.payouts where id like 'pay-%-test') like 'Takk for%', 'Takken er beholdt');
select test.ok((select status from public.chore_instances where chore_id = 'bad') = 'approved', 'Godkjenningen er beholdt');
select test.ok(not exists (select 1 from public.chores where id = 'middag'), 'Slettet standardoppgave kommer ikke tilbake');
select test.ok(not exists (select 1 from public.allowed_emails where email like 'bytt-ut-%'), 'Eksempeladressene kommer ikke tilbake');

-- Barna fra 03-flere-barn.sql.
select test.ok((select count(*) from public.children where family_id = 'f-1') = 3, 'Alle barna er beholdt');
select test.ok((select child_id from public.allowed_emails where email = 'ola@test.no') = 'ola', 'Olas konto er fortsatt koblet til Ola');
select test.ok((select reminder_weekday from public.children where id = 'ola') = 2, 'Olas påminnelse er beholdt');
select test.ok((select child_id from public.chores where id = 'hund') = 'ola', 'Olas oppgave er fortsatt hans');
select test.ok((select child_id from public.chores where id = 'soppel') is null, 'Den felles oppgaven er fortsatt felles');
select test.ok((select child_id from public.chores where id = 'bad') = 'fugl', 'Fugls oppgave er fortsatt hennes');
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'soppel') = 'taken', 'Søppelet Fugl tok, er fortsatt tatt');
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'hund') = 'pending', 'Olas innsending venter fortsatt');
select test.ok((select count(*) from public.duty_checks where family_id = 'f-1') = 3, 'Pliktene er beholdt');
select test.ok((select count(*) from public.periods where id ~ '^\d{4}-\d{2}-\d{2}$') = 0, 'Ingen uke har gammel id');

-- Karis anbud og oppdrag fra 04-oppdrag.sql.
select test.ok((select count(*) from public.missions where child_id = 'kari') = 9, 'Anbudene er beholdt');
select test.ok((select status from public.missions where title = 'Male gjerdet') = 'rejected', 'Avslaget er beholdt');
select test.ok((select parent_note from public.missions where title = 'Male gjerdet') = 'Det gjør vi til våren.', 'Beskjeden er beholdt');
select test.ok((select status from public.chore_instances where title = 'Fikse knotten') = 'pending', 'Oppdraget som er sendt inn, venter fortsatt');
select test.ok((select count(*) from public.chore_instances where mission_id is not null) = 1, 'Ingen oppdrag har kommet to ganger');

-- Familien Berg fra 06-familier.sql.
select test.ok((select count(*) from public.families where id in ('f-1', 'f-2')) = 2, 'Begge familiene er beholdt');
select test.ok((select name from public.families where id = 'f-1') = 'Mamma og Nils', 'Familien heter fortsatt Mamma og Nils');
select test.ok((select reminder_hour from public.families where id = 'f-1') = 18, 'Familiens påminnelse er beholdt');
select test.ok((select count(*) from public.children where family_id = 'f-2') = 2, 'Barna i Berg er fortsatt i Berg');
select test.ok((select family_id from public.chores where id = 'berg-felles') = 'f-2', 'Oppgaven i Berg er fortsatt i Berg');
select test.ok((select count(*) from public.members where email = 'fugl@test.no') = 2, 'Fugl er fortsatt med i begge familiene');
select test.ok((select child_id from public.members where family_id = 'f-2' and email = 'fugl@test.no') = 'fugl-berg', 'Fugl er fortsatt Fugl i Berg');
select test.ok(not exists (select 1 from public.chore_instances where chore_id = 'berg-felles' and family_id <> 'f-2'),
  'Den felles oppgaven i Berg er fortsatt bare i Berg');

-- De voksne fra 1.5.0.
select test.ok((select array_agg(name order by position) from public.adults where family_id = 'f-1') = array['Nils', 'Mamma'], 'De voksne i f-1 er beholdt');
select test.ok((select ntfy_topic from public.adults where family_id = 'f-1' and id = 'nils') = 'nils-test', 'Emnet Nils satte, er beholdt');
select test.ok((select count(*) from public.adults where family_id = 'f-2') = 2, 'De voksne i Berg er beholdt');

-- Ukeslutt fra 07-ukeslutt.sql.
select test.ok((select auto_submit from public.families where id = 'f-1'), 'Valget om innsending ved ukeslutt er beholdt');
select test.ok(not (select auto_submit from public.families where id = 'f-4'), 'Valget er fortsatt av der det var av');
select test.ok((select status from public.chore_instances where child_id = 'lise' and chore_id = 'ferdig') = 'pending',
  'Innsendingen ved ukeslutt venter fortsatt');
select test.ok((select count(*) from public.goals where family_id <> 'f-6') = 3
    and (select count(*) from public.goals where family_id <> 'f-6' and ended_at is null) = 2,
  'Sparemålene er beholdt');
select test.ok((select count(*) from public.pay_reminders) = 1, 'Loggen for betaling er beholdt');

-- Varsler og grenser fra 10-varsler-og-grenser.sql.
select test.ok((select array_agg(ntfy_topic order by position) from public.adults where family_id = 'f-6') = array['vik-mor', 'vik-far', ''],
  'Emnene til de voksne er beholdt');
select test.ok((select notify from public.schema_version), 'Databasen kan fortsatt sende varsler');
select test.ok((select count(*) from pg_constraint where conname like '%\_size\_check' and convalidated) = 9,
  'Grensene for størrelse er sjekket mot alle radene');
select test.ok((select count(*) from pg_trigger where tgname = 'guard_family_size') = 5, 'Grensene for antall er på plass');

-- Familier og koder fra 11-familier-og-koder.sql.
select test.ok((select open_families from public.app_settings), 'Nye familier er fortsatt slått på der det ble slått på');
select test.ok((select count(*) from public.families where created_by = 'cccccccc-0000-0000-0000-000000000001') = 3,
  'Familiene husker fortsatt hvem som opprettet dem');
select test.ok((select array_agg(user_id) from public.members where via = 'code') = array['cccccccc-0000-0000-0000-000000000003'::uuid],
  'Telefonen som logget inn med kode, er fortsatt med');
select test.ok((select count(*) from public.join_codes) = 20, 'Kodene er beholdt');
select test.ok((select count(*) from public.code_attempts) > 0, 'Forsøkene med kode er beholdt');
select test.ok((select count(*) from pg_index where indexrelid = 'public.members_family_email'::regclass and indpred is not null) = 1,
  'En e-post kan bare være med én gang i en familie, men flere telefoner uten e-post kan');

-- Familien Sky ble slettet i 12-sletting-og-invitasjoner.sql. Den er fortsatt slettet, og kan hentes tilbake.
select test.ok((select deleted_at is not null from public.families where id = (select id from test.slettet_familie)),
  'En slettet familie er fortsatt slettet etter ny kjøring');
select test.ok((select count(*) from public.deleted_members where family_id = (select id from test.slettet_familie)) = 1,
  'Medlemskapene i den slettede familien er tatt vare på');
select test.ok(not exists (select 1 from public.members where family_id = (select id from test.slettet_familie)),
  'Ingen har fått tilgang til den slettede familien');

-- PERF-07 (1.20.0): en kopi av bildet i en uke tømmes, og bildet står fortsatt på oppgaven.
select test.ok(not exists (select 1 from public.chore_instances where family_id = 'f-15' and instruction_image is not null),
  'Kopien av bildet i uken er tømt etter ny kjøring');
select test.ok((select instruction_image from public.chores where id = 'berg-seng') like 'data:image/%', 'Bildet står fortsatt på oppgaven etter ny kjøring');
