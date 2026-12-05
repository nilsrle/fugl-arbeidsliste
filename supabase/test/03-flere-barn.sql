-- To barn i samme familie: Fugl og Ola. Ola har en annen samværsplan, men uken hans
-- starter samme dag som Fugls. Felles oppgaver tas av barnet som huker av først.
-- Barna ser bare sine egne oppgaver, uker, plikter og penger.

create temporary table dag as select (now() at time zone 'Europe/Oslo')::date as d;
grant select on dag to authenticated;

-- Nils legger til Ola, oppgaver bare for Ola, en felles oppgave og plikter.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
insert into public.children (id, name, position, anchor_date, cycle_days, stay_days)
  select 'ola', 'Ola', 1, d, 7, 6 from dag;
insert into public.allowed_emails (email, role, display_name, child_id) values
  ('ola@test.no', 'child', 'Ola', 'ola');
insert into public.chores (id, child_id, title, amount_kr, position, choice_group, choice_pick) values
  ('hund', 'ola', 'Gå tur med hunden', 30, 10, null, null),
  ('soppel', null, 'Ta ut søppelet', 20, 11, null, null),
  ('rydd-a', 'ola', 'Rydd stuen', 25, 12, 'Rydding', 1),
  ('rydd-b', 'ola', 'Rydd gangen', 25, 13, 'Rydding', 1);
insert into public.duties (id, child_id, title, position) values
  ('tenner', null, 'Puss tennene', 10),
  ('mate-hunden', 'ola', 'Mat hunden', 11);
select test.throws(
  $$insert into public.chores (id, child_id, title, amount_kr, choice_group) values ('felles-valg', null, 'Felles valg', 10, 'Kjøkken')$$,
  'En felles oppgave i en valggruppe');
select test.throws(
  $$insert into public.chores (id, child_id, title, amount_kr, eget_omrade) values ('felles-omrade', null, 'Felles område', 10, true)$$,
  'En felles oppgave som eget område');
select public.maintain_periods();
select test.ok((select count(*) from public.children) = 2, 'Nils ser begge barna');
select test.ok((select count(distinct child_id) from public.chore_instances) = 2, 'Nils ser oppgavene til begge barna');
reset role;
select test.logout();

select test.ok(exists (select 1 from public.periods, dag where id = 'ola_' || d and child_id = 'ola'), 'Ola har sin egen uke');
select test.ok((select shared from public.chore_instances where child_id = 'ola' and chore_id = 'soppel'), 'Søppelet er felles hos Ola');
select test.ok((select shared from public.chore_instances where child_id = 'fugl' and chore_id = 'soppel'), 'Søppelet er felles hos Fugl');
select test.ok(exists (select 1 from public.chore_instances where child_id = 'ola' and chore_id = 'hund'), 'Ola har hunden');
select test.ok(not exists (select 1 from public.chore_instances where child_id = 'fugl' and chore_id = 'hund'), 'Fugl har ikke hunden');
select test.ok(not exists (select 1 from public.chore_instances where child_id = 'ola' and chore_id = 'bad'), 'Ola har ikke Fugls bad');
select test.ok(not exists (select 1 from public.chore_instances where chore_id like 'rydd-%'), 'Valgene er ikke valgt ennå');

-- Ola logger inn og ser bare sitt eget.
insert into auth.users (id, email, email_confirmed_at) values
  ('55555555-5555-5555-5555-555555555555', 'ola@test.no', now())
on conflict (id) do nothing;
set role authenticated;
select test.login('55555555-5555-5555-5555-555555555555');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Ola får rolle');
select test.ok(public.member_role() = 'child', 'Ola er barn');
select test.ok(public.my_child_id() = 'ola', 'Ola er koblet til Ola');
select test.ok((select count(*) from public.children) = 1, 'Ola ser bare seg selv blant barna');
select test.ok(exists (select 1 from public.chores where id = 'soppel'), 'Ola ser den felles oppgaven');
select test.ok(not exists (select 1 from public.chores where id = 'bad'), 'Ola ser ikke Fugls oppgaver');
select test.ok(not exists (select 1 from public.chore_instances where child_id <> 'ola'), 'Ola ser ikke Fugls uke');
select test.ok(not exists (select 1 from public.periods where child_id <> 'ola'), 'Ola ser ikke Fugls uker');
select test.ok((select count(*) from public.payouts) = 0, 'Ola ser ikke Fugls ukeslønn');
select test.ok(exists (select 1 from public.duties where id = 'tenner'), 'Ola ser den felles plikten');
select test.ok((select array_agg(email) from public.allowed_emails) = array['ola@test.no'], 'Ola ser bare sin egen konto');
select test.ok((select array_agg(email) from public.members) = array['ola@test.no'], 'Ola ser bare seg selv blant medlemmene');

select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'soppel'), 'checked', true));
reset role;
select test.logout();
select test.ok((select status from public.chore_instances where child_id = 'fugl' and chore_id = 'soppel') = 'taken', 'Søppelet forsvinner hos Fugl når Ola tar det');
select test.ok((select taken_by from public.chore_instances where child_id = 'fugl' and chore_id = 'soppel') = 'ola', 'Fugl ser at Ola tok søppelet');

-- Fugl kan ikke ta det Ola har tatt, og kan ikke røre Olas ting.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select test.ok(public.my_child_id() = 'fugl', 'Fugl er koblet til Fugl');
select test.ok((select count(*) from public.children) = 1, 'Fugl ser bare seg selv blant barna');
select test.ok(not exists (select 1 from public.chore_instances where child_id <> 'fugl'), 'Fugl ser ikke Olas uke');
select test.ok(not exists (select 1 from public.chores where id = 'hund'), 'Fugl ser ikke Olas oppgaver');
select test.throws_with($$select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'soppel'), 'checked', true))$$,
  'allerede tatt', 'Fugl tar søppelet som Ola har tatt');
select test.throws_with($$select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select 'i-ola_' || d || '-hund' from dag), 'checked', true))$$,
  'kan ikke endres', 'Fugl huker av Olas oppgave');
select test.throws($$select public.child_action('submit_week', jsonb_build_object(
  'period_id', (select 'ola_' || d from dag)))$$, 'Fugl sender inn Olas uke');
select test.throws($$select public.child_action('pick', jsonb_build_object(
  'period_id', (select 'fugl_' || d from dag), 'chore_id', 'rydd-a'))$$, 'Fugl velger Olas oppgave');
select test.throws($$select public.child_action('set_duty', jsonb_build_object('duty_id', 'mate-hunden', 'done', true))$$,
  'Fugl huker av Olas plikt');
select public.child_action('set_duty', jsonb_build_object('duty_id', 'tenner', 'done', true));
reset role;
select test.logout();

-- Ola angrer. Da kommer søppelet tilbake hos Fugl, og Fugl tar det.
set role authenticated;
select test.login('55555555-5555-5555-5555-555555555555');
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'soppel'), 'checked', false));
reset role;
select test.logout();
select test.ok((select status from public.chore_instances where child_id = 'fugl' and chore_id = 'soppel') = 'open', 'Søppelet kommer tilbake hos Fugl når Ola angrer');
select test.ok((select taken_by from public.chore_instances where child_id = 'fugl' and chore_id = 'soppel') is null, 'Ingen har tatt søppelet');

set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'soppel'), 'checked', true));
reset role;
select test.logout();
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'soppel') = 'taken', 'Søppelet forsvinner hos Ola når Fugl tar det');

-- Ola gjør resten av uken sin.
set role authenticated;
select test.login('55555555-5555-5555-5555-555555555555');
select test.throws_with($$select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'soppel'), 'checked', true))$$,
  'allerede tatt', 'Ola tar søppelet som Fugl har tatt');
select public.child_action('pick', jsonb_build_object('period_id', (select 'ola_' || d from dag), 'chore_id', 'rydd-a'));
select test.ok(exists (select 1 from public.chore_instances where chore_id = 'rydd-a'), 'Ola velger å rydde stuen');
select test.throws_with($$select public.child_action('pick', jsonb_build_object(
  'period_id', (select 'ola_' || d from dag), 'chore_id', 'rydd-b'))$$,
  'du kan ikke velge flere', 'Ola velger to i samme gruppe');
select public.child_action('set_duty', jsonb_build_object('duty_id', 'tenner', 'done', true));
select public.child_action('set_duty', jsonb_build_object('duty_id', 'mate-hunden', 'done', true));
select test.ok((select count(*) from public.duty_checks) = 2, 'Ola ser bare sine egne plikter');
select public.set_my_reminder(2, 17);
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'hund'), 'checked', true));
select public.child_action('submit_week', jsonb_build_object('period_id', (select 'ola_' || d from dag)));
reset role;
select test.logout();

select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'hund') = 'pending', 'Olas hund venter på godkjenning');
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'rydd-a') = 'missed', 'Stuen Ola ikke ryddet, er ikke gjort');
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'soppel') = 'taken', 'Søppelet Fugl tok, er fortsatt Fugls');
select test.ok((select count(*) from public.duty_checks, dag where day = d) = 3, 'Plikter huket av per barn');
select test.ok(exists (select 1 from public.duty_checks, dag where id = 'tenner|ola|' || d), 'Olas tannpuss har barnet i id-en');
select test.ok((select reminder_weekday from public.children where id = 'ola') = 2, 'Ola velger sin egen påminnelse');
select test.ok((select reminder_weekday from public.children where id = 'fugl') = 3, 'Fugls påminnelse er uendret');

-- Fugl angrer etter at Olas uke er sendt inn. Søppelet kommer ikke tilbake i en stengt uke.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'soppel'), 'checked', false));
reset role;
select test.logout();
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'soppel') = 'taken', 'Søppelet kommer ikke tilbake i Olas stengte uke');

-- En felles oppgave som kommer til etter at et søsken har tatt den, kommer som tatt.
insert into public.chores (id, family_id, child_id, title, amount_kr, position) values ('post', 'f-1', null, 'Hent posten', 10, 14);
select public.maintain_periods();
update public.chore_instances set checked = true where child_id = 'fugl' and chore_id = 'post';
delete from public.chore_instances where child_id = 'ola' and chore_id = 'post';
update public.periods set closed = false, requirements_frozen = false where child_id = 'ola';
select public.maintain_periods();
select test.ok((select status from public.chore_instances where child_id = 'ola' and chore_id = 'post') = 'taken', 'En ny felles oppgave Fugl har tatt, kommer som tatt hos Ola');
select test.ok((select taken_by from public.chore_instances where child_id = 'ola' and chore_id = 'post') = 'fugl', 'Ola ser at Fugl tok posten');
update public.periods set closed = true, requirements_frozen = true where child_id = 'ola';

-- En barnekonto uten barn får en tydelig feilmelding.
insert into public.allowed_emails (family_id, email, role, display_name) values ('f-1', 'uten-barn@test.no', 'child', 'Uten barn');
insert into auth.users (id, email, email_confirmed_at) values
  ('66666666-6666-6666-6666-666666666666', 'uten-barn@test.no', now());
set role authenticated;
select test.login('66666666-6666-6666-6666-666666666666');
select test.accept_invites();
select test.ok((select count(*) from public.chore_instances) = 0, 'En konto uten barn ser ingen oppgaver');
select test.throws_with($$select public.child_action('maintain', '{}'::jsonb)$$, 'ikke koblet til et barn', 'En konto uten barn bruker appen');
reset role;
select test.logout();
delete from public.members where email = 'uten-barn@test.no';
delete from auth.users where email = 'uten-barn@test.no';
delete from public.allowed_emails where email = 'uten-barn@test.no';
