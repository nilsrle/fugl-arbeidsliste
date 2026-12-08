-- Tilbakesending og godkjenning fra to telefoner (send_back, FUGL-02). Familien Fjell (f-7) er oppdiktet:
-- barnet Tiril og de voksne Anne og Bjørn, som begge er foreldre. Uken 2099-01-01 er ikke over, og
-- tre oppgaver venter. Uken 2026-01-02 er over, og to oppgaver venter. Barnet får ingen bonus.
-- Ankerdatoen er langt frem, så vedlikeholdet lager ingen ny uke. Ukene legges inn her.

insert into public.families (id, name) values ('f-7', 'Familien Fjell');
insert into public.adults (family_id, id, name, position) values
  ('f-7', 'anne', 'Anne', 0),
  ('f-7', 'bjorn', 'Bjørn', 1);
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days, bonus_amount, bonus_chores)
  values ('tiril', 'f-7', 'Tiril', 0, '2099-01-01', 7, 6, 0, 0);
insert into public.allowed_emails (family_id, email, role, display_name) values
  ('f-7', 'anne@fjell.test', 'parent', 'Anne'),
  ('f-7', 'bjorn@fjell.test', 'parent', 'Bjørn');
insert into auth.users (id, email, email_confirmed_at) values
  ('bbbbbbbb-0000-0000-0000-000000000001', 'anne@fjell.test', now()),
  ('bbbbbbbb-0000-0000-0000-000000000002', 'bjorn@fjell.test', now());
-- Ukens betaler er valgt på uken (payer_override): Anne den ene uken og Bjørn den andre.
insert into public.periods (id, family_id, child_id, start_date, end_date, period_index, menu_created, closed, payer_override) values
  ('tiril_2099-01-01', 'f-7', 'tiril', '2099-01-01', '2099-01-07', 1, true, true, 'anne'),
  ('tiril_2026-01-02', 'f-7', 'tiril', '2026-01-02', '2026-01-08', 0, true, true, 'bjorn');
insert into public.chore_instances (
  id, period_id, child_id, chore_id, origin_period_id, title, amount_kr, status, checked, submitted_on, criteria_done
)
  select 'i-' || o.period || '-' || o.chore, o.period, 'tiril', o.chore, o.period, o.title, o.kr, o.status,
         o.status = 'pending', case when o.status = 'pending' then o.sent end,
         case when o.status = 'pending' then '["Ferdig"]'::jsonb else '[]'::jsonb end
  from (values
    ('tiril_2099-01-01', 't-rydde', 'Rydd rommet', 40, 'pending', date '2099-01-03'),
    ('tiril_2099-01-01', 't-oppvask', 'Ta oppvasken', 30, 'pending', date '2099-01-03'),
    ('tiril_2099-01-01', 't-blomster', 'Vann blomstene', 20, 'pending', date '2099-01-04'),
    ('tiril_2099-01-01', 't-sykkel', 'Vask sykkelen', 25, 'open', null),
    ('tiril_2026-01-02', 't-rydde', 'Rydd rommet', 40, 'pending', date '2026-01-08'),
    ('tiril_2026-01-02', 't-oppvask', 'Ta oppvasken', 30, 'pending', date '2026-01-08')
  ) as o(period, chore, title, kr, status, sent);

create temporary table fjell (navn text primary key, payout jsonb, ids text[]);
grant select on fjell to authenticated;
insert into fjell values
  ('alle tre',
   '{"id": "pay-tiril_2099-01-01-a1", "period_id": "tiril_2099-01-01", "amount_kr": 90, "bonus_kr": 0, "chore_kr": 90, "payer": "anne"}',
   array['i-tiril_2099-01-01-t-rydde', 'i-tiril_2099-01-01-t-oppvask', 'i-tiril_2099-01-01-t-blomster']),
  ('to som venter',
   '{"id": "pay-tiril_2099-01-01-a2", "period_id": "tiril_2099-01-01", "amount_kr": 50, "bonus_kr": 0, "chore_kr": 50, "payer": "anne"}',
   array['i-tiril_2099-01-01-t-oppvask', 'i-tiril_2099-01-01-t-blomster']),
  ('forrige uke',
   '{"id": "pay-tiril_2026-01-02-a1", "period_id": "tiril_2026-01-02", "amount_kr": 70, "bonus_kr": 0, "chore_kr": 70, "payer": "bjorn"}',
   array['i-tiril_2026-01-02-t-rydde', 'i-tiril_2026-01-02-t-oppvask']),
  ('forrige uke, en igjen',
   '{"id": "pay-tiril_2026-01-02-a2", "period_id": "tiril_2026-01-02", "amount_kr": 30, "bonus_kr": 0, "chore_kr": 30, "payer": "bjorn"}',
   array['i-tiril_2026-01-02-t-oppvask']);

-- Begge foreldrene godtar invitasjonen.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000001');
select test.accept_invites();
select test.ok(public.family_role('f-7') = 'parent', 'Anne er forelder i Fjell');
select test.login('bbbbbbbb-0000-0000-0000-000000000002');
select test.accept_invites();
select test.ok(public.family_role('f-7') = 'parent', 'Bjørn er forelder i Fjell');
reset role;
select test.logout();

-- Familietilhørighet: en som ikke er med i noen familie, et barn og en forelder i en annen familie
-- får ikke sende tilbake.
set role authenticated;
select test.login('33333333-3333-3333-3333-333333333333');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-rydde'], 'Gjør det igjen')$$,
  'bare en forelder', 'Fremmed sender tilbake i Fjell');
select test.login('22222222-2222-2222-2222-222222222222');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-rydde'], 'Gjør det igjen')$$,
  'bare en forelder', 'Fugl sender tilbake i en annen familie');
select test.login('aaaaaaaa-0000-0000-0000-000000000005');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-rydde'], 'Gjør det igjen')$$,
  'bare en forelder', 'En forelder i Strand sender tilbake i Fjell');
-- En forelder kan ikke ta med en oppgave fra sin egen familie i Fjells uke, eller omvendt.
select test.throws_with($$select public.send_back('mia_2026-01-05', array['i-tiril_2099-01-01-t-rydde'], 'Gjør det igjen')$$,
  'uken er endret', 'Strand sender tilbake en oppgave fra Fjell via sin egen uke');
reset role;
select test.logout();

-- Det som ikke stemmer, stoppes, og ingenting blir lagret.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000001');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-rydde'], '   ')$$,
  'skriv én konkret beskjed', 'Tilbakesending uten beskjed');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-rydde'], repeat('x', 2001))$$,
  'høyst 2000 tegn', 'Tilbakesending med en beskjed som er for lang');
select test.throws_with($$select public.send_back('tiril_2099-01-01', '{}', 'Gjør det igjen')$$,
  'velg oppgaven', 'Tilbakesending uten oppgaver');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-sykkel'], 'Gjør det igjen')$$,
  'uken er endret', 'Tilbakesending av en oppgave som ikke er sendt inn');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-rydde', 'i-tiril_2026-01-02-t-rydde'], 'Gjør det igjen')$$,
  'uken er endret', 'Tilbakesending med en oppgave fra en annen uke');
select test.throws_with($$select public.send_back('finnes-ikke', array['i-tiril_2099-01-01-t-rydde'], 'Gjør det igjen')$$,
  'bare en forelder', 'Tilbakesending i en uke som ikke finnes');
reset role;
select test.logout();
select test.ok((select count(*) from public.chore_instances where period_id = 'tiril_2099-01-01' and status = 'pending') = 3,
  'Etter avviste forsøk venter alle tre oppgavene fortsatt');
select test.ok((select feedback is null and closed from public.periods where id = 'tiril_2099-01-01'),
  'Etter avviste forsøk er uken uendret');

-- Gyldig tilbakesending: oppgaven blir åpen igjen, og uken åpnes, så Tiril kan rette og sende inn på nytt.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000001');
select test.ok(
  public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-rydde', 'i-tiril_2099-01-01-t-rydde'], '  Støvsug under sengen også.  ')
    = '{"missed": false}'::jsonb,
  'Anne sender tilbake rydding av rommet');
reset role;
select test.logout();
select test.ok((
  select status = 'open' and not checked and criteria_done = '[]'::jsonb and submitted_on is null
    and review_note = 'Støvsug under sengen også.'
  from public.chore_instances where id = 'i-tiril_2099-01-01-t-rydde'),
  'Oppgaven er åpen, uten avhuking, med beskjeden uten mellomrom');
select test.ok((select feedback = 'Støvsug under sengen også.' and not closed from public.periods where id = 'tiril_2099-01-01'),
  'Uken har beskjeden og er åpen igjen');

-- Rekkefølge 1: Anne sendte tilbake først. Bjørn har ikke lastet inn og godkjenner alle tre.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000002');
select test.throws_with($$select public.approve_week(payout, ids) from fjell where navn = 'alle tre'$$,
  'uken er endret', 'Bjørn godkjenner en oppgave Anne har sendt tilbake');
select test.ok(not exists (select 1 from public.payouts where family_id = 'f-7'), 'Ingen utbetaling etter den gamle godkjenningen');
-- Etter ny innlasting godkjenner Bjørn de to som venter.
select public.approve_week(payout, ids) from fjell where navn = 'to som venter';
reset role;
select test.logout();
select test.ok((select status from public.chore_instances where id = 'i-tiril_2099-01-01-t-rydde') = 'open',
  'Oppgaven Anne sendte tilbake, er fortsatt åpen');
select test.ok((select count(*) from public.chore_instances where period_id = 'tiril_2099-01-01' and status = 'approved') = 2,
  'De to som ventet, er godkjent');

-- Rekkefølge 2: Bjørn godkjente først. Anne har ikke lastet inn og sender tilbake oppvasken.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000001');
select test.throws_with($$select public.send_back('tiril_2099-01-01', array['i-tiril_2099-01-01-t-oppvask'], 'Tørk av benken')$$,
  'uken er endret', 'Anne sender tilbake en oppgave Bjørn har godkjent');
-- En eldre app lagrer med vanlig skriving. Den kan ikke overstyre godkjenningen eller godkjenne selv.
select test.throws_with($$update public.chore_instances set status = 'open', review_note = 'Tørk av benken' where id = 'i-tiril_2099-01-01-t-oppvask'$$,
  'allerede godkjent', 'Vanlig lagring sender tilbake en godkjent oppgave');
select test.throws_with($$update public.chore_instances set amount_kr = 300 where id = 'i-tiril_2099-01-01-t-oppvask'$$,
  'allerede godkjent', 'Vanlig lagring endrer beløpet på en godkjent oppgave');
select test.throws_with($$update public.chore_instances set status = 'approved' where id = 'i-tiril_2099-01-01-t-rydde'$$,
  'bare «Godkjenn»', 'Vanlig lagring godkjenner en oppgave');
select test.throws_with($$insert into public.chore_instances (id, period_id, child_id, chore_id, origin_period_id, title, amount_kr, status)
  values ('i-tiril_2099-01-01-t-juks', 'tiril_2099-01-01', 'tiril', 't-juks', 'tiril_2099-01-01', 'Juks', 500, 'approved')$$,
  'bare «Godkjenn»', 'Vanlig lagring legger inn en godkjent oppgave');
-- Det forelderen ellers gjør med vanlig lagring, virker som før.
update public.chore_instances set title = 'Vask sykkelen og hjelmen', amount_kr = 35 where id = 'i-tiril_2099-01-01-t-sykkel';
reset role;
select test.logout();
select test.ok((select status = 'approved' and review_note is null from public.chore_instances where id = 'i-tiril_2099-01-01-t-oppvask'),
  'Oppvasken er fortsatt godkjent, uten beskjed');
select test.ok((select amount_kr from public.chore_instances where id = 'i-tiril_2099-01-01-t-oppvask') = 30,
  'Beløpet på oppvasken er uendret');
select test.ok((select amount_kr = 50 and chore_kr = 50 from public.payouts where id = 'pay-tiril_2099-01-01-a2'),
  'Utbetalingen er uendret');
select test.ok((select title = 'Vask sykkelen og hjelmen' and amount_kr = 35 from public.chore_instances where id = 'i-tiril_2099-01-01-t-sykkel'),
  'Anne endrer fortsatt en åpen oppgave med vanlig lagring');

-- Tiril sender inn ryddingen på nytt. En eldre app kan fortsatt sende tilbake en oppgave som venter.
update public.chore_instances set status = 'pending', checked = true, criteria_done = '["Ferdig"]', submitted_on = '2099-01-05'
  where id = 'i-tiril_2099-01-01-t-rydde';
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000002');
update public.chore_instances set status = 'open', checked = false, review_note = 'Sengen også'
  where id = 'i-tiril_2099-01-01-t-rydde';
reset role;
select test.logout();
select test.ok((select status = 'open' and review_note = 'Sengen også' from public.chore_instances where id = 'i-tiril_2099-01-01-t-rydde'),
  'En eldre app sender tilbake en oppgave som venter');

-- Uken som er over: det som sendes tilbake, blir «Ikke gjort» og gir ingen penger. Uken forblir stengt.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000002');
select test.ok(public.send_back('tiril_2026-01-02', array['i-tiril_2026-01-02-t-rydde'], 'Rommet var ikke ryddet') = '{"missed": true}'::jsonb,
  'Bjørn avviser ryddingen etter at uken er over');
-- Anne har den gamle skjermen og godkjenner begge.
select test.login('bbbbbbbb-0000-0000-0000-000000000001');
select test.throws_with($$select public.approve_week(payout, ids) from fjell where navn = 'forrige uke'$$,
  'uken er endret', 'Anne godkjenner en oppgave Bjørn har avvist');
select test.throws_with($$update public.chore_instances set status = 'open' where id = 'i-tiril_2026-01-02-t-rydde'$$,
  'avsluttet', 'Vanlig lagring åpner en oppgave som ikke ble gjort');
select public.approve_week(payout, ids) from fjell where navn = 'forrige uke, en igjen';
reset role;
select test.logout();
select test.ok((
  select status = 'missed' and not checked and criteria_done = '[]'::jsonb and submitted_on is null and review_note = 'Rommet var ikke ryddet'
  from public.chore_instances where id = 'i-tiril_2026-01-02-t-rydde'),
  'Ryddingen er «Ikke gjort», med beskjeden');
select test.ok((select closed and feedback is null from public.periods where id = 'tiril_2026-01-02'),
  'Uken er fortsatt stengt, og godkjenningen etterpå fjernet beskjeden');
select test.ok(not exists (select 1 from public.payouts where id = 'pay-tiril_2026-01-02-a1'),
  'Den gamle godkjenningen ga ingen utbetaling');

-- En godkjent oppgave og utbetalingen sier det samme i hver uke: like mange kroner.
select test.ok(not exists (
  select 1 from public.periods p
  where p.family_id = 'f-7'
    and (select coalesce(sum(amount_kr), 0) from public.chore_instances where period_id = p.id and status = 'approved')
      is distinct from (select coalesce(sum(chore_kr), 0) from public.payouts where period_id = p.id)
), 'Godkjente oppgaver og utbetalinger stemmer i hver uke i Fjell');
select test.ok((select count(*) from public.payouts where family_id = 'f-7') = 2, 'Fjell har to utbetalinger');
