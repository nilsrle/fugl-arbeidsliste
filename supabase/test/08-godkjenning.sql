-- Godkjenning i én transaksjon (approve_week). Familien Strand (f-5) har barnet Mia, de voksne
-- Mor og Far, og en uke med tre oppgaver som venter. Bonusen er 30 kr for tre godkjente oppgaver.
-- js/logic.test.js tester de samme reglene i approvePending.

insert into public.families (id, name) values ('f-5', 'Familien Strand');
insert into public.adults (family_id, id, name, position) values
  ('f-5', 'mor', 'Mor', 0),
  ('f-5', 'far', 'Far', 1);
-- Startdatoen er langt frem, så vedlikeholdet lager ingen ny uke. Uken legges inn her.
-- Far betaler Mias uker (payer_mode). Fra 1.19.0 må betaleren i godkjenningen være ukens betaler (PAY-01).
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days, bonus_amount, bonus_chores, payer_mode)
  values ('mia', 'f-5', 'Mia', 0, '2099-01-01', 7, 6, 30, 3, 'far');
insert into public.allowed_emails (family_id, email, role, display_name) values
  ('f-5', 'strand@to.no', 'parent', 'Strand');
insert into auth.users (id, email, email_confirmed_at) values
  ('aaaaaaaa-0000-0000-0000-000000000005', 'strand@to.no', now());
insert into public.periods (id, family_id, child_id, start_date, end_date, period_index, menu_created, closed, feedback)
  values ('mia_2026-01-05', 'f-5', 'mia', '2026-01-05', '2026-01-11', 0, true, true, 'Husk søppelet');
insert into public.chore_instances (
  id, period_id, child_id, chore_id, origin_period_id, title, amount_kr, status, checked, submitted_on, review_note
)
  select 'i-mia_2026-01-05-' || o.chore, 'mia_2026-01-05', 'mia', o.chore, 'mia_2026-01-05', o.title, o.kr, o.status,
         o.status = 'pending', case when o.status = 'pending' then date '2026-01-11' end, o.note
  from (values
    ('m-rydde', 'Rydd rommet', 40, 'pending', 'Gjør det på nytt'),
    ('m-bil', 'Vask bilen', 50, 'pending', null),
    ('m-papir', 'Bær ut papiret', 20, 'pending', null),
    ('m-hund', 'Gå tur med hunden', 30, 'missed', null)
  ) as o(chore, title, kr, status, note);

create temporary table forsok (navn text primary key, payout jsonb, ids text[]);
grant select on forsok to authenticated;
insert into forsok values
  ('riktig',
   '{"id": "pay-mia_2026-01-05-a1", "period_id": "mia_2026-01-05", "child_id": "mia", "amount_kr": 140, "bonus_kr": 30,
     "chore_kr": 110, "payer": "far", "detail": [{"title": "Rydd rommet", "amountKr": 40}], "paid": true,
     "created_at": "2000-01-01T00:00:00Z", "thanks": "  Takk for hjelpen!  "}',
   array['i-mia_2026-01-05-m-papir', 'i-mia_2026-01-05-m-rydde', 'i-mia_2026-01-05-m-bil']),
  ('mangler en',
   '{"id": "pay-mia_2026-01-05-a2", "period_id": "mia_2026-01-05", "amount_kr": 120, "bonus_kr": 30, "chore_kr": 90, "payer": "far"}',
   array['i-mia_2026-01-05-m-rydde', 'i-mia_2026-01-05-m-bil']),
  ('feil beløp',
   '{"id": "pay-mia_2026-01-05-a3", "period_id": "mia_2026-01-05", "amount_kr": 100, "bonus_kr": 0, "chore_kr": 100, "payer": "far"}',
   array['i-mia_2026-01-05-m-rydde', 'i-mia_2026-01-05-m-bil', 'i-mia_2026-01-05-m-papir']),
  ('uten bonus',
   '{"id": "pay-mia_2026-01-05-a4", "period_id": "mia_2026-01-05", "amount_kr": 110, "bonus_kr": 0, "chore_kr": 110, "payer": "far"}',
   array['i-mia_2026-01-05-m-rydde', 'i-mia_2026-01-05-m-bil', 'i-mia_2026-01-05-m-papir']),
  ('fremmed betaler',
   '{"id": "pay-mia_2026-01-05-a5", "period_id": "mia_2026-01-05", "amount_kr": 140, "bonus_kr": 30, "chore_kr": 110, "payer": "nils"}',
   array['i-mia_2026-01-05-m-rydde', 'i-mia_2026-01-05-m-bil', 'i-mia_2026-01-05-m-papir']),
  ('feil id',
   '{"id": "feil", "period_id": "mia_2026-01-05", "amount_kr": 140, "bonus_kr": 30, "chore_kr": 110, "payer": "far"}',
   array['i-mia_2026-01-05-m-rydde', 'i-mia_2026-01-05-m-bil', 'i-mia_2026-01-05-m-papir']),
  ('neste',
   '{"id": "pay-mia_2026-01-05-b1", "period_id": "mia_2026-01-05", "amount_kr": 30, "bonus_kr": 0, "chore_kr": 30, "payer": "far"}',
   array['i-mia_2026-01-05-m-hund']);

-- anon og et barn i en annen familie får ikke godkjenne.
set role anon;
select test.login(null, 'anon');
select test.throws($$select public.approve_week('{}'::jsonb, '{}')$$, 'anon kaller approve_week');
reset role;
select test.logout();

set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select test.throws_with($$select public.approve_week(payout, ids) from forsok where navn = 'riktig'$$,
  'bare en forelder', 'Fugl godkjenner en uke i en annen familie');
reset role;
select test.logout();

-- Forelderen i Strand. Det som ikke stemmer med databasen, stoppes, og ingenting blir lagret.
set role authenticated;
select test.login('aaaaaaaa-0000-0000-0000-000000000005');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Strand får rolle');
select test.throws_with($$select public.approve_week(payout, ids) from forsok where navn = 'mangler en'$$,
  'uken er endret', 'Godkjenning av færre oppgaver enn det som venter');
select test.throws_with($$select public.approve_week(payout, ids) from forsok where navn = 'feil beløp'$$,
  'beløpet er endret', 'Godkjenning med feil beløp');
select test.throws_with($$select public.approve_week(payout, ids) from forsok where navn = 'uten bonus'$$,
  'beløpet er endret', 'Godkjenning uten bonusen barnet har tjent');
select test.throws_with($$select public.approve_week(payout, ids) from forsok where navn = 'fremmed betaler'$$,
  'finnes ikke i familien', 'Godkjenning med en betaler fra en annen familie');
-- Utbetalingen avvises av guard_family til slutt. Da er oppgavene og uken allerede endret i
-- funksjonen, så dette viser at alt rulles tilbake sammen.
select test.throws_with($$select public.approve_week(payout, ids) from forsok where navn = 'feil id'$$,
  'pay-uke', 'Godkjenning med en utbetaling som avvises');
reset role;
select test.logout();

select test.ok((select count(*) from public.chore_instances where period_id = 'mia_2026-01-05' and status = 'pending') = 3,
  'Etter avviste forsøk venter alle tre oppgavene fortsatt');
select test.ok(not exists (select 1 from public.payouts where period_id = 'mia_2026-01-05'),
  'Etter avviste forsøk finnes ingen utbetaling');
select test.ok((select not bonus_awarded and feedback = 'Husk søppelet' from public.periods where id = 'mia_2026-01-05'),
  'Etter avviste forsøk er uken uendret');

-- Riktig godkjenning: alt lagres samlet.
set role authenticated;
select test.login('aaaaaaaa-0000-0000-0000-000000000005');
select public.approve_week(payout, ids) from forsok where navn = 'riktig';
reset role;
select test.logout();

select test.ok((select count(*) from public.chore_instances where period_id = 'mia_2026-01-05' and status = 'approved') = 3,
  'De tre oppgavene er godkjent');
select test.ok(not exists (select 1 from public.chore_instances where period_id = 'mia_2026-01-05' and review_note is not null),
  'Beskjeden fra forrige gang er borte');
select test.ok((select status from public.chore_instances where id = 'i-mia_2026-01-05-m-hund') = 'missed',
  'Det som ikke ble gjort, er ikke godkjent');
select test.ok((select bonus_awarded and feedback is null from public.periods where id = 'mia_2026-01-05'),
  'Uken har fått bonusen, og beskjeden er fjernet');
select test.ok((
  select amount_kr = 140 and chore_kr = 110 and bonus_kr = 30 and payer = 'far' and family_id = 'f-5' and child_id = 'mia'
    and not paid and paid_at is null and created_at > now() - interval '1 hour' and thanks = 'Takk for hjelpen!'
    and detail = '[{"title": "Rydd rommet", "amountKr": 40}]'::jsonb
  from public.payouts where id = 'pay-mia_2026-01-05-a1'),
  'Utbetalingen har beløpene fra databasen, er ikke betalt og har takken uten mellomrom');

-- En ny godkjenning av samme uke: ingenting venter.
set role authenticated;
select test.login('aaaaaaaa-0000-0000-0000-000000000005');
select test.throws_with($$select public.approve_week(payout, ids) from forsok where navn = 'riktig'$$,
  'ingenting venter', 'Den samme uken godkjennes to ganger');
reset role;
select test.logout();
select test.ok((select count(*) from public.payouts where period_id = 'mia_2026-01-05') = 1, 'Det finnes bare én utbetaling');

-- Kommer mer inn senere i samme uke, gis ikke bonusen en gang til.
update public.chore_instances set status = 'pending', checked = true where id = 'i-mia_2026-01-05-m-hund';
set role authenticated;
select test.login('aaaaaaaa-0000-0000-0000-000000000005');
select public.approve_week(payout, ids) from forsok where navn = 'neste';
reset role;
select test.logout();
select test.ok((select amount_kr = 30 and bonus_kr = 0 and payer = 'far' and thanks is null
  from public.payouts where id = 'pay-mia_2026-01-05-b1'), 'Den andre utbetalingen har ingen bonus og ingen takk');

-- Påminnelsen om betaling (fra 1.8.0): service-nøkkelen leser utbetalingene og skriver i sin egen logg.
set role service_role;
select test.login(null, 'service_role');
select test.ok((select count(*) from public.payouts where family_id = 'f-5' and not paid) = 2,
  'Service-nøkkelen ser utbetalingene som ikke er betalt');
insert into public.pay_reminders (payout_id, family_id) values
  ('pay-mia_2026-01-05-a1', 'f-5'),
  ('pay-mia_2026-01-05-b1', 'f-5');
insert into public.pay_reminders (payout_id, family_id) values ('pay-mia_2026-01-05-a1', 'f-5') on conflict do nothing;
select test.ok((select count(*) from public.pay_reminders where family_id = 'f-5') = 2,
  'Service-nøkkelen skriver i loggen for betaling, én rad per utbetaling');
-- Fra 1.18.0 sletter påminnelsen raden igjen når varselet feilet, så neste kjøring prøver igjen (OPS-07).
delete from public.pay_reminders where payout_id = 'pay-mia_2026-01-05-b1';
select test.ok((select count(*) from public.pay_reminders where family_id = 'f-5') = 1,
  'Service-nøkkelen sletter en rad i loggen for betaling');
insert into public.pay_reminders (payout_id, family_id) values ('pay-mia_2026-01-05-b1', 'f-5');
select test.throws($$update public.payouts set paid = true$$, 'Service-nøkkelen endrer en utbetaling');
reset role;
select test.logout();

-- Ingen innlogget leser loggen. Sletter en forelder utbetalingen, forsvinner raden i loggen.
set role authenticated;
select test.login('aaaaaaaa-0000-0000-0000-000000000005');
select test.throws($$select * from public.pay_reminders$$, 'Forelderen leser loggen for betaling');
select test.throws($$insert into public.pay_reminders (payout_id, family_id) values ('pay-mia_2026-01-05-a1', 'f-5')$$,
  'Forelderen skriver i loggen for betaling');
delete from public.payouts where id = 'pay-mia_2026-01-05-b1';
reset role;
select test.logout();
select test.ok(not exists (select 1 from public.pay_reminders where payout_id = 'pay-mia_2026-01-05-b1'),
  'Raden i loggen forsvant med utbetalingen');

set role anon;
select test.login(null, 'anon');
select test.throws($$select * from public.pay_reminders$$, 'anon leser loggen for betaling');
reset role;
select test.logout();
