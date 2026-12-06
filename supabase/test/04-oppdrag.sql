-- Barnas egne oppdrag. Kari ser et problem, foreslår en løsning og en pris.
-- En forelder godkjenner, gir motbud eller avslår. Et godkjent oppdrag kommer i Karis uke.
-- Kari har sin egen uke som starter i dag, så testen ikke avhenger av datoen.

create temporary table idag as select (now() at time zone 'Europe/Oslo')::date as d;
grant select on idag to authenticated;

-- Nils legger til Kari og kontoen hennes.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
insert into public.children (id, name, position, anchor_date, cycle_days, stay_days)
  select 'kari', 'Kari', 2, d, 7, 6 from idag;
insert into public.allowed_emails (email, role, display_name, child_id) values
  ('kari@test.no', 'child', 'Kari', 'kari');
reset role;
select test.logout();
insert into auth.users (id, email, email_confirmed_at) values
  ('77777777-7777-7777-7777-777777777777', 'kari@test.no', now())
on conflict (id) do nothing;

-- Kari sender et anbud.
set role authenticated;
select test.login('77777777-7777-7777-7777-777777777777');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Kari får rolle');
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', ' ', 'problem', 'p', 'solution', 's', 'price_kr', 40))$$,
  'skriv hva du vil fikse', 'Et anbud uten navn');
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Knotten', 'problem', '', 'solution', 's', 'price_kr', 40))$$,
  'skriv hva problemet er', 'Et anbud uten problem');
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Knotten', 'problem', 'p', 'solution', '', 'price_kr', 40))$$,
  'skriv hvordan du vil løse det', 'Et anbud uten løsning');
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Knotten', 'problem', 'p', 'solution', 's', 'price_kr', 'mye'))$$,
  'skriv prisen', 'Et anbud med pris som ikke er et tall');
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Knotten', 'problem', 'p', 'solution', 's', 'price_kr', 0))$$,
  'skriv prisen', 'Et anbud til 0 kr');
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Knotten', 'problem', 'p', 'solution', 's', 'price_kr', 20000))$$,
  'skriv prisen', 'Et anbud over 10 000 kr');
select public.child_action('propose_mission', jsonb_build_object(
  'title', ' Fikse knotten ', 'problem', 'Knotten på skapet faller av.', 'solution', 'Skru den fast.', 'price_kr', 40));
select test.ok((select count(*) from public.missions) = 1, 'Kari ser anbudet sitt');
select test.ok((select title from public.missions) = 'Fikse knotten', 'Navnet er uten mellomrom rundt');
select test.ok((select status from public.missions) = 'proposed', 'Anbudet venter på svar');
select test.ok((select child_id from public.missions) = 'kari', 'Anbudet er Karis');
select test.ok((select id from public.missions) ~ '^m-[0-9a-f]{32}$', 'Anbudet får en id fra databasen');
-- Kari kan ikke svare på sitt eget anbud eller lage et forbi child_action.
update public.missions set status = 'accepted', amount_kr = 40;
select test.ok((select status from public.missions) = 'proposed', 'Kari godkjenner ikke sitt eget anbud');
select test.throws($$insert into public.missions (id, child_id, title, problem, solution, price_kr, status, amount_kr)
  values ('m-egen', 'kari', 'Egen', 'p', 's', 10, 'accepted', 10)$$, 'Kari lager et godkjent oppdrag selv');
select test.throws($$select public.place_missions('kari', (select 'kari_' || d from idag))$$, 'Kari kaller place_missions');
reset role;
select test.logout();

-- Søsken ser ikke hverandres anbud.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select test.ok((select count(*) from public.missions) = 0, 'Fugl ser ikke Karis anbud');
select test.throws($$select public.child_action('withdraw_mission', jsonb_build_object(
  'mission_id', (select id from public.missions limit 1)))$$, 'Fugl trekker Karis anbud');
reset role;
select test.logout();

create temporary table anbud as select id from public.missions where child_id = 'kari';
grant select on anbud to authenticated;

-- Nils godkjenner med upsert, slik appen lagrer. Prisen og teksten er Karis.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.ok((select count(*) from public.missions) = 1, 'Nils ser anbudet');
select test.throws_with($$insert into public.missions (id, child_id, title, problem, solution, price_kr)
  values ('m-nils', 'kari', 'Fra Nils', 'p', 's', 10)$$, 'kommer fra barnet', 'Nils lager et anbud');
insert into public.missions (id, child_id, title, problem, solution, price_kr, status, amount_kr, decided_at)
  select id, 'kari', 'Endret navn', 'p', 's', 999, 'accepted', 999, now() from anbud
  on conflict (id) do update set
    title = excluded.title, price_kr = excluded.price_kr, status = excluded.status,
    amount_kr = excluded.amount_kr, decided_at = excluded.decided_at;
select test.ok((select status from public.missions) = 'accepted', 'Nils godkjenner anbudet');
select test.ok((select amount_kr from public.missions) = 40, 'Godkjent beløp er Karis pris');
select test.ok((select title from public.missions) = 'Fikse knotten', 'Nils endrer ikke Karis tekst');
select test.ok((select price_kr from public.missions) = 40, 'Nils endrer ikke Karis pris');
reset role;
select test.logout();

-- Neste gang appen åpnes, kommer oppdraget i Karis uke.
set role authenticated;
select test.login('77777777-7777-7777-7777-777777777777');
select public.child_action('maintain', '{}'::jsonb);
select test.ok(exists (select 1 from public.chore_instances i, anbud a, idag where i.mission_id = a.id
  and i.id = 'i-kari_' || d || '-' || a.id), 'Oppdraget kommer i Karis uke');
select test.ok((select amount_kr from public.chore_instances where mission_id is not null) = 40, 'Oppdraget er verdt 40 kr');
select test.ok((select instructions from public.chore_instances where mission_id is not null) = 'Skru den fast.', 'Løsningen er beskrivelsen');
select test.ok((select status from public.chore_instances where mission_id is not null) = 'open', 'Oppdraget er åpent');
select test.ok((select instance_id from public.missions) = (select id from public.chore_instances where mission_id is not null), 'Anbudet vet hvilken oppgave det ble');
select public.child_action('maintain', '{}'::jsonb);
select test.ok((select count(*) from public.chore_instances where mission_id is not null) = 1, 'Oppdraget kommer bare én gang');
update public.chore_instances set mission_id = null, amount_kr = 500 where mission_id is not null;
select test.ok((select amount_kr from public.chore_instances, anbud where mission_id = anbud.id) = 40, 'Kari endrer ikke oppdraget eller beløpet');

-- Motbud: Kari må si ja før oppdraget starter.
select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Vaske bilen', 'problem', 'Bilen er skitten.', 'solution', 'Vaske den med svamp.', 'price_kr', '100'));
select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Male gjerdet', 'problem', 'Gjerdet flasser.', 'solution', 'Male det.', 'price_kr', 500));
select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Rydde boden', 'problem', 'Boden er full.', 'solution', 'Kaste og sortere.', 'price_kr', 80));
select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Lufte hunden', 'problem', 'Hunden kjeder seg.', 'solution', 'Gå en lang tur.', 'price_kr', 30));
reset role;
select test.logout();

set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.throws_with($$update public.missions set status = 'countered', offer_kr = 100 where title = 'Vaske bilen'$$,
  'annet beløp', 'Et motbud som er det samme som prisen');
update public.missions set status = 'countered', offer_kr = 60, parent_note = 'Bare utsiden.', decided_at = now()
  where title = 'Vaske bilen';
select test.throws_with($$update public.missions set status = 'accepted' where title = 'Vaske bilen'$$,
  'anbudet er endret', 'Nils godtar sitt eget motbud');
select test.throws_with($$update public.missions set status = 'rejected', parent_note = ' ' where title = 'Male gjerdet'$$,
  'skriv en kort beskjed', 'Et avslag uten beskjed');
update public.missions set status = 'rejected', parent_note = 'Det gjør vi til våren.' where title = 'Male gjerdet';
reset role;
select test.logout();
select test.ok((select decided_at is not null from public.missions where title = 'Male gjerdet'), 'Avslaget får et tidspunkt');
select test.ok(not exists (select 1 from public.chore_instances where title = 'Vaske bilen'), 'Et motbud kommer ikke i uken før Kari svarer');

set role authenticated;
select test.login('77777777-7777-7777-7777-777777777777');
select test.ok((select parent_note from public.missions where title = 'Vaske bilen') = 'Bare utsiden.', 'Kari ser beskjeden i motbudet');
select test.ok((select offer_kr from public.missions where title = 'Vaske bilen') = 60, 'Kari ser motbudet');
select test.throws_with($$select public.child_action('answer_offer', jsonb_build_object(
  'mission_id', (select id from public.missions where title = 'Rydde boden'), 'accept', true))$$,
  'ingen ny pris', 'Kari godtar et anbud som ikke har motbud');
select public.child_action('answer_offer', jsonb_build_object(
  'mission_id', (select id from public.missions where title = 'Vaske bilen'), 'accept', true));
select test.ok((select status from public.missions where title = 'Vaske bilen') = 'accepted', 'Kari sier ja til motbudet');
select test.ok((select amount_kr from public.missions where title = 'Vaske bilen') = 60, 'Motbudet er beløpet');
select test.ok((select amount_kr from public.chore_instances where title = 'Vaske bilen') = 60, 'Bilen kommer i uken med en gang, til 60 kr');

-- Kari trekker et anbud. Et svar fra en gammel skjerm hos Nils blir avvist.
select public.child_action('withdraw_mission', jsonb_build_object(
  'mission_id', (select id from public.missions where title = 'Lufte hunden')));
select test.ok((select status from public.missions where title = 'Lufte hunden') = 'withdrawn', 'Kari trekker anbudet');
select test.throws_with($$select public.child_action('withdraw_mission', jsonb_build_object(
  'mission_id', (select id from public.missions where title = 'Vaske bilen')))$$,
  'kan ikke trekkes tilbake', 'Kari trekker et godkjent oppdrag');
reset role;
select test.logout();

set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.throws_with($$update public.missions set status = 'accepted', amount_kr = 30 where title = 'Lufte hunden'$$,
  'anbudet er endret', 'Nils godkjenner et anbud Kari har trukket');
-- Nils avlyser bilen. Den åpne oppgaven forsvinner fra Karis uke.
update public.missions set status = 'rejected', parent_note = 'Avlyst.' where title = 'Vaske bilen';
select test.ok(not exists (select 1 from public.chore_instances where title = 'Vaske bilen'), 'Avlyst oppdrag forsvinner fra uken');
select test.ok((select instance_id from public.missions where title = 'Vaske bilen') is null, 'Avlyst oppdrag har ingen oppgave');
reset role;
select test.logout();

-- Grensen: fem anbud som venter.
set role authenticated;
select test.login('77777777-7777-7777-7777-777777777777');
select public.child_action('propose_mission', jsonb_build_object('title', 'Idé 2', 'problem', 'p', 'solution', 's', 'price_kr', 10));
select public.child_action('propose_mission', jsonb_build_object('title', 'Idé 3', 'problem', 'p', 'solution', 's', 'price_kr', 10));
select public.child_action('propose_mission', jsonb_build_object('title', 'Idé 4', 'problem', 'p', 'solution', 's', 'price_kr', 10));
select public.child_action('propose_mission', jsonb_build_object('title', 'Idé 5', 'problem', 'p', 'solution', 's', 'price_kr', 10));
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Idé 6', 'problem', 'p', 'solution', 's', 'price_kr', 10))$$,
  'allerede 5 forslag', 'Det sjette anbudet som venter');

-- Kari gjør knotten og sender inn uken.
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select instance_id from public.missions where title = 'Fikse knotten'), 'checked', true));
select public.child_action('submit_week', jsonb_build_object('period_id', (select 'kari_' || d from idag)));
select test.ok((select status from public.chore_instances where title = 'Fikse knotten') = 'pending', 'Knotten venter på godkjenning');
reset role;
select test.logout();

set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.throws_with($$update public.missions set status = 'rejected', parent_note = 'Avlyst.' where title = 'Fikse knotten'$$,
  'allerede sendt inn', 'Nils avlyser et oppdrag som er sendt inn');
-- Godkjent etter at uken er sendt inn: venter til Karis neste uke.
update public.missions set status = 'accepted' where title = 'Rydde boden';
select public.maintain_periods();
select test.ok((select instance_id from public.missions where title = 'Rydde boden') is null, 'Et oppdrag kommer ikke i en uke som er sendt inn');
reset role;
select test.logout();

-- Uten innlogging ser ingen anbudene.
set role anon;
select test.login(null, 'anon');
select test.throws('select count(*) from public.missions', 'anon leser anbudene');
reset role;
select test.logout();
