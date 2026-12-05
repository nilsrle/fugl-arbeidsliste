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

-- Flere familier: alt det gamle er familien Mamma og Nils (f-1).
select test.ok((select count(*) from public.families) = 1, 'Det ble én familie');
select test.ok((select name from public.families where id = 'f-1') = 'Mamma og Nils', 'Familien heter Mamma og Nils');
select test.ok((select ntfy_topic from public.adults where family_id = 'f-1' and id = 'nils') = 'nils-emne', 'Nils sitt emne er flyttet til de voksne');
select test.ok((select ntfy_nils || ntfy_mor from public.families where id = 'f-1') = '', 'De gamle emnene i familien er tømt');
select test.ok((select reminder_weekday from public.families where id = 'f-1') = 2, 'Familiens påminnelsesdag er flyttet');
select test.ok(not exists (select 1 from public.children where family_id <> 'f-1'), 'Barnet er i familien');
select test.ok(not exists (select 1 from public.chores where family_id <> 'f-1'), 'Oppgavene er i familien');
select test.ok(not exists (select 1 from public.duties where family_id <> 'f-1'), 'Pliktene er i familien');
select test.ok(not exists (select 1 from public.periods where family_id <> 'f-1'), 'Ukene er i familien');
select test.ok(not exists (select 1 from public.chore_instances where family_id <> 'f-1'), 'Oppgavene i ukene er i familien');
select test.ok(not exists (select 1 from public.payouts where family_id <> 'f-1'), 'Utbetalingene er i familien');
select test.ok(not exists (select 1 from public.duty_checks where family_id <> 'f-1'), 'Avhukede plikter er i familien');
select test.ok(not exists (select 1 from public.reminder_log where family_id <> 'f-1'), 'Påminnelsene er i familien');
select test.ok(not exists (select 1 from public.allowed_emails where family_id <> 'f-1'), 'Familielisten er i familien');
select test.ok((select family_id from public.members where email = 'nils@gammel.no') = 'f-1', 'Nils er medlem i familien');
select test.ok((select child_id from public.members where email = 'fugl@gammel.no') = 'fugl', 'Fugls medlemskap er koblet til Fugl');
select test.ok(not exists (select 1 from public.members where email = 'borte@gammel.no'), 'En konto som ikke står i familielisten, ble ikke med');

-- Fra 1.5.0 er Nils og Mamma de voksne i familien, med emnene de hadde.
select test.ok((select array_agg(id || ':' || name order by position) from public.adults where family_id = 'f-1') = array['nils:Nils', 'mor:Mamma'], 'Nils og Mamma er de voksne i familien');
select test.ok((select ntfy_topic from public.adults where family_id = 'f-1' and id = 'nils') = 'nils-emne', 'Nils sitt emne er flyttet til de voksne');
select test.ok((select ntfy_topic from public.adults where family_id = 'f-1' and id = 'mor') = '', 'Mamma har ikke noe emne ennå');
select test.ok((select payer_mode from public.children where id = 'fugl') = 'alternate_mor', 'Betaleren er den samme');
