-- Sparemål (fra 1.8.0). Fugl lager og endrer sitt eget mål med child_action. Kari, søsken i samme
-- familie, ser det ikke. Foreldrene ser det, men skriver ikke i tabellen. Fremdriften regnes ut i
-- appen og testes i js/logic.test.js. Fugl er barn i to familier (06), så Fugl sier hvilket barn.

set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select test.throws_with($$select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', ' ', 'target_kr', 500))$$,
  'skriv hva du sparer til', 'Et mål uten navn');
select test.throws_with($$select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', repeat('x', 41), 'target_kr', 500))$$,
  'kan ha 40 tegn', 'Et mål med for langt navn');
select test.throws_with($$select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', 'Sykkel', 'target_kr', 'mye'))$$,
  'skriv beløpet', 'Et mål med beløp som ikke er et tall');
select test.throws_with($$select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', 'Sykkel', 'target_kr', 0))$$,
  'skriv beløpet', 'Et mål til 0 kr');
select test.throws_with($$select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', 'Sykkel', 'target_kr', 50001))$$,
  'skriv beløpet', 'Et mål over 50 000 kr');
select test.throws_with($$select public.child_action('end_goal', jsonb_build_object('child_id', 'fugl'))$$,
  'ikke noe sparemål', 'Avslutte et mål som ikke finnes');
select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', '  Sykkel  ', 'target_kr', 1500));
select test.throws($$insert into public.goals (id, family_id, child_id, title, target_kr) values ('g-juks', 'f-1', 'fugl', 'Juks', 1)$$,
  'Fugl skriver et mål direkte i tabellen');
update public.goals set target_kr = 1 where child_id = 'fugl';
reset role;
select test.logout();

select test.ok((select count(*) from public.goals where child_id = 'fugl' and ended_at is null) = 1, 'Fugl har ett mål');
select test.ok((select title = 'Sykkel' and target_kr = 1500 and family_id = 'f-1' and started_at > now() - interval '1 hour'
  from public.goals where child_id = 'fugl'), 'Målet har navnet uten mellomrom, beløpet, familien og tiden det ble satt');
create temporary table malstart as select id, started_at from public.goals where child_id = 'fugl';

-- Endrer Fugl navnet eller beløpet, teller fremdriften fortsatt fra da målet ble satt.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', 'Ny sykkel', 'target_kr', 2000));
reset role;
select test.logout();
select test.ok((select g.title = 'Ny sykkel' and g.target_kr = 2000 and g.started_at = m.started_at and g.id = m.id
  from public.goals g join malstart m on m.id = g.id), 'Endringen beholder målet og tiden det ble satt');
select test.throws($$insert into public.goals (id, family_id, child_id, title, target_kr) values ('g-to', 'f-1', 'fugl', 'To', 10)$$,
  'Et barn har bare ett mål om gangen');

-- Kari er søsken i samme familie. Hun ser ikke Fugls mål, og hennes eget mål er hennes.
set role authenticated;
select test.login('77777777-7777-7777-7777-777777777777');
select test.ok((select count(*) from public.goals) = 0, 'Kari ser ikke Fugls mål');
select public.child_action('set_goal', jsonb_build_object('title', 'Bok', 'target_kr', 200));
select test.ok((select count(*) from public.goals) = 1, 'Kari ser sitt eget mål');
reset role;
select test.logout();
select test.ok((select target_kr from public.goals where child_id = 'fugl' and ended_at is null) = 2000, 'Karis mål endret ikke Fugls');

-- Nils ser målene i familien, men skriver ikke i dem. En forelder i en annen familie ser dem ikke.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.ok((select count(*) from public.goals where child_id in ('fugl', 'kari')) = 2, 'Nils ser barnas mål');
select test.throws($$insert into public.goals (id, family_id, child_id, title, target_kr) values ('g-nils', 'f-1', 'fugl', 'Nils', 10)$$,
  'Nils skriver et mål direkte i tabellen');
select test.throws_with($$select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', 'Nils', 'target_kr', 10))$$,
  'bare barnet', 'Nils bruker barnets handling');
reset role;
select test.logout();

set role authenticated;
select test.login('88888888-8888-8888-8888-888888888888');
select test.ok((select count(*) from public.goals where family_id = 'f-1') = 0, 'En forelder i en annen familie ser ikke målene');
reset role;
select test.logout();

set role anon;
select test.login(null, 'anon');
select test.throws($$select * from public.goals$$, 'anon leser sparemålene');
reset role;
select test.logout();

-- Et avsluttet mål teller ikke lenger. Det neste starter på nytt.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select public.child_action('end_goal', jsonb_build_object('child_id', 'fugl'));
select public.child_action('set_goal', jsonb_build_object('child_id', 'fugl', 'title', 'Fotball', 'target_kr', 300));
reset role;
select test.logout();
select test.ok((select count(*) from public.goals where child_id = 'fugl') = 2, 'Det gamle målet står igjen');
select test.ok((select ended_at is not null from public.goals g join malstart m on m.id = g.id), 'Det gamle målet er avsluttet');
select test.ok((select title = 'Fotball' and id not in (select id from malstart)
  from public.goals where child_id = 'fugl' and ended_at is null), 'Det nye målet er et nytt mål');
