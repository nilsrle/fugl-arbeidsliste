-- Etter at den nye schema.sql er kjørt oppå dataene fra 1.0.12.

select test.ok((select count(*) from public.children) = 1, 'Det gamle barnet ble ett barn');
select test.ok((select name from public.children where id = 'fugl') = 'Fugl', 'Barnet heter Fugl');
select test.ok((select anchor_date from public.children where id = 'fugl') = '2026-11-27', 'Ukeplanen er flyttet til barnet');
select test.ok((select bonus_amount from public.children where id = 'fugl') = 70, 'Bonusen er flyttet til barnet');
select test.ok((select bonus_chores from public.children where id = 'fugl') = 2, 'Antall oppgaver for bonus er flyttet');
select test.ok((select payer_mode from public.children where id = 'fugl') = 'alternate_mor', 'Hvem som betaler, er flyttet');
select test.ok((select reminder_weekday from public.children where id = 'fugl') = 4, 'Fugls påminnelsesdag er flyttet');
select test.ok((select reminder_hour from public.children where id = 'fugl') = 19, 'Fugls påminnelsestime er flyttet');
select test.ok((select ntfy_topic from public.children where id = 'fugl') = 'fugl-emne', 'Fugls varslingsemne er flyttet');
select test.ok((select ntfy_nils from public.settings where id = 1) = 'nils-emne', 'Nils sitt emne står i familiens innstillinger');

select test.ok(not exists (select 1 from public.chores where child_id is distinct from 'fugl'), 'Alle oppgavene er Fugls');
select test.ok((select child_id from public.duties where id = 'seng') = 'fugl', 'Plikten er Fugls');
select test.ok((select child_id from public.allowed_emails where email = 'fugl@gammel.no') = 'fugl', 'Barnekontoen er koblet til Fugl');
select test.ok((select child_id from public.allowed_emails where email = 'nils@gammel.no') is null, 'Forelderen er ikke koblet til et barn');

select test.ok(not exists (select 1 from public.periods where id ~ '^\d{4}-\d{2}-\d{2}$'), 'Ingen uke har gammel id');
select test.ok(exists (select 1 from public.periods where id = 'fugl_2026-11-27' and child_id = 'fugl' and closed and bonus_awarded), 'Den stengte uken er beholdt');
select test.ok(exists (select 1 from public.periods where id = 'fugl_2026-12-11' and child_id = 'fugl'), 'Den neste uken er beholdt');

select test.ok((select period_id from public.chore_instances where id = 'i-2026-11-27-bad') = 'fugl_2026-11-27', 'Oppgaven følger uken');
select test.ok((select status from public.chore_instances where id = 'i-2026-11-27-bad') = 'approved', 'Godkjenningen er beholdt');
select test.ok((select status from public.chore_instances where id = 'i-2026-11-27-gang') = 'missed', 'Det som ikke ble gjort, er beholdt');
select test.ok((select period_id from public.chore_instances where id = 'i-2026-11-27-klaer-1') = 'fugl_2026-12-11', 'Eget område ligger i neste uke');
select test.ok((select origin_period_id from public.chore_instances where id = 'i-2026-11-27-klaer-1') = 'fugl_2026-11-27', 'Eget område husker uken det startet');
select test.ok(not exists (select 1 from public.chore_instances where child_id is distinct from 'fugl'), 'Alle oppgavene i ukene er Fugls');
select test.ok(not exists (select 1 from public.chore_instances where shared), 'Ingen gamle oppgaver er felles');

select test.ok((select period_id from public.payouts where id = 'p-2026-11-27') = 'fugl_2026-11-27', 'Ukeslønnen følger uken');
select test.ok((select child_id from public.payouts where id = 'p-2026-11-27') = 'fugl', 'Ukeslønnen er Fugls');
select test.ok((select amount_kr from public.payouts where id = 'p-2026-11-27') = 150, 'Beløpet er beholdt');
select test.ok((select paid from public.payouts where id = 'p-2026-11-27'), 'Ukeslønnen er fortsatt betalt');
select test.ok((select paid_at from public.payouts where id = 'p-2026-11-27') = '2026-12-04T18:00:00Z', 'Betalingstidspunktet er beholdt');

select test.ok(exists (select 1 from public.duty_checks where id = 'seng|fugl|2026-12-01' and child_id = 'fugl'), 'Plikten har barnet i id-en');
select test.ok(not exists (select 1 from public.duty_checks where id = 'seng|2026-12-01'), 'Den gamle plikt-id-en er borte');
select test.ok(exists (select 1 from public.reminder_log where child_id = 'fugl' and day = '2026-12-01'), 'Påminnelsen er Fugls');
select test.ok((
  select array_agg(a.attname order by a.attname)
  from pg_constraint c
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
  where c.conname = 'reminder_log_pkey'
) = array['child_id', 'day']::name[], 'Påminnelsen sendes én gang per barn per dag');

-- En gammel app i nettleserens hurtigbuffer vet ikke om barna og blir avvist.
select test.throws($$insert into public.periods (id, start_date, end_date, period_index) values ('2027-01-01', '2027-01-01', '2027-01-08', 3)$$,
  'En uke uten barn');
select test.throws($$insert into public.reminder_log (day) values ('2026-12-02')$$, 'En påminnelse uten barn');

-- Vedlikeholdet fungerer etter migreringen.
select public.maintain_periods();
select test.ok(not exists (select 1 from public.periods where id ~ '^\d{4}-\d{2}-\d{2}$' or id like 'fugl_fugl_%'), 'Vedlikeholdet lager uker med ny id');
