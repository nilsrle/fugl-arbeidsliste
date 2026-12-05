-- To familier i samme database. Familien Berg (f-2) har barnet Per, Mor er forelder der,
-- og Fugl har et hjem hos Berg også. Ingen familie skal se eller røre den andres data,
-- og en konto kan være med i flere familier.

create temporary table nå as select (now() at time zone 'Europe/Oslo')::date as d;
grant select on nå to authenticated;

-- Familien opprettes i SQL Editor. I appen kommer det senere.
insert into public.families (id, name) values ('f-2', 'Familien Berg');
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days)
  select 'per', 'f-2', 'Per', 0, d, 7, 6 from nå;
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days)
  select 'fugl-berg', 'f-2', 'Fugl', 1, d, 7, 6 from nå;
insert into public.chores (id, family_id, child_id, title, amount_kr, position) values
  ('berg-bad', 'f-2', 'per', 'Vask badet', 60, 0),
  ('berg-felles', 'f-2', null, 'Bær ved', 30, 1);
insert into public.duties (id, family_id, child_id, title, position) values
  ('berg-tenner', 'f-2', null, 'Puss tennene', 0);
insert into public.allowed_emails (family_id, email, role, display_name, child_id) values
  ('f-2', 'mor@to.no', 'parent', 'Mor', null),
  ('f-2', 'per@to.no', 'child', 'Per', 'per'),
  ('f-2', 'fugl@test.no', 'child', 'Fugl', 'fugl-berg');
insert into auth.users (id, email, email_confirmed_at) values
  ('88888888-8888-8888-8888-888888888888', 'mor@to.no', now()),
  ('99999999-9999-9999-9999-999999999999', 'per@to.no', now())
on conflict (id) do nothing;

select test.ok((select family_id from public.allowed_emails where email = 'per@to.no') = 'f-2', 'Pers konto hører til Berg');
select test.ok((select count(*) from public.allowed_emails where email = 'fugl@test.no') = 2, 'Fugl står i familielisten til begge');
select test.throws($$insert into public.chores (id, family_id, child_id, title, amount_kr) values ('feil', 'f-2', 'fugl', 'Feil', 1)$$,
  'En oppgave i Berg for et barn i den andre familien');
select test.throws($$insert into public.allowed_emails (family_id, email, role, child_id) values ('f-2', 'feil@to.no', 'child', 'ola')$$,
  'En konto i Berg koblet til et barn i den andre familien');
select test.throws_with($$update public.children set family_id = 'f-2' where id = 'ola'$$,
  'annen familie', 'Et barn flyttes til en annen familie');

-- Mor, forelder i Berg.
set role authenticated;
select test.login('88888888-8888-8888-8888-888888888888');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Mor får rolle');
select test.ok(public.member_role() = 'parent', 'Mor er forelder');
select test.ok(public.family_role('f-2') = 'parent', 'Mor er forelder i Berg');
select test.ok(public.family_role('f-1') is null, 'Mor er ikke med i den andre familien');
select test.ok((select array_agg(id) from public.families) = array['f-2'], 'Mor ser bare Berg');
select test.ok((select array_agg(id order by id) from public.children) = array['fugl-berg', 'per'], 'Mor ser bare barna i Berg');
select test.ok(not exists (select 1 from public.chores where family_id <> 'f-2'), 'Mor ser bare oppgavene i Berg');
select test.ok(not exists (select 1 from public.duties where family_id <> 'f-2'), 'Mor ser bare pliktene i Berg');
select test.ok(not exists (select 1 from public.allowed_emails where family_id <> 'f-2'), 'Mor ser bare familielisten i Berg');
select test.ok(not exists (select 1 from public.members where family_id <> 'f-2'), 'Mor ser bare medlemmene i Berg');
select test.ok(not exists (select 1 from public.periods), 'Mor ser ingen uker før vedlikeholdet');
select test.ok(not exists (select 1 from public.payouts), 'Mor ser ingen utbetalinger');
select test.ok(not exists (select 1 from public.adults), 'Mor ser ingen voksne i den andre familien');
-- Samme id på en voksen kan finnes i to familier.
insert into public.adults (family_id, id, name, position) values ('f-2', 'nils', 'Mor', 0);
insert into public.adults (id, name, position) values ('far', 'Far', 1);
select test.ok((select array_agg(family_id || ':' || id order by position) from public.adults) = array['f-2:nils', 'f-2:far'], 'Mor legger til de voksne i Berg');
select test.throws($$insert into public.adults (family_id, id, name) values ('f-1', 'juks', 'Juks')$$, 'Mor legger til en voksen i den andre familien');
select test.throws($$update public.adults set family_id = 'f-1' where id = 'far'$$, 'Mor flytter en voksen til den andre familien');
update public.adults set name = 'Juks' where family_id = 'f-1';

select public.maintain_periods();
select test.ok((select count(distinct child_id) from public.chore_instances) = 2, 'Vedlikeholdet laget uker for begge barna i Berg');

-- Mor kan ikke endre den andre familien.
update public.chores set amount_kr = 1 where id = 'bad';
update public.children set bonus_amount = 1 where id = 'fugl';
update public.families set name = 'Juks' where id = 'f-1';
delete from public.allowed_emails where email = 'nils@test.no';
delete from public.periods where child_id = 'fugl';
select test.throws($$insert into public.children (id, family_id, name) values ('juks', 'f-1', 'Juks')$$, 'Mor legger til et barn i den andre familien');
select test.throws($$insert into public.allowed_emails (family_id, email, role) values ('f-1', 'mor@to.no', 'parent')$$,
  'Mor legger seg selv til i den andre familien');
select test.throws($$insert into public.chores (id, title, amount_kr) values ('bad', 'Juks', 1)
  on conflict (id) do update set title = excluded.title$$, 'Mor overskriver en oppgave i den andre familien');
select test.throws($$update public.chores set family_id = 'f-1' where id = 'berg-bad'$$, 'Mor flytter en oppgave til den andre familien');

-- Mor kan ikke ta en id den andre familien kommer til å bruke.
select test.throws_with($$insert into public.periods (id, child_id, start_date, end_date, period_index)
  values ('fugl_2030-01-04', 'per', '2030-01-04', '2030-01-11', 99)$$, 'barn_startdato', 'Mor tar Fugls fremtidige uke');
select test.throws($$insert into public.periods (id, child_id, start_date, end_date, period_index)
  values ('fugl_2030-01-04', 'fugl', '2030-01-04', '2030-01-11', 99)$$, 'Mor lager en uke for et barn i den andre familien');
select test.throws_with($$insert into public.chore_instances (id, period_id, child_id, chore_id, title, amount_kr)
  select 'i-' || p.id || '-bad', p.id, 'per', 'bad', 'Juks', 1 from public.periods p where p.child_id = 'per'$$,
  'annen familie', 'Mor legger den andre familiens oppgave i Pers uke');
select test.throws_with($$insert into public.chore_instances (id, period_id, child_id, chore_id, title, amount_kr)
  select 'i-fremtid-berg-bad', p.id, 'per', 'berg-bad', 'Juks', 1 from public.periods p where p.child_id = 'per'$$,
  'i-uke-oppgave', 'Mor lager en oppgave i uken med en annen id');
select test.throws_with($$insert into public.payouts (id, period_id, child_id, amount_kr, payer)
  select 'p-juks', p.id, 'per', 1, 'nils' from public.periods p where p.child_id = 'per'$$,
  'pay-uke', 'Mor lager en utbetaling med en annen id');
select test.throws_with($$insert into public.duty_checks (id, duty_id, child_id, day, done)
  select 'tenner|per|' || d, 'tenner', 'per', d, true from nå$$,
  'annen familie', 'Mor huker av den andre familiens plikt');
select test.throws_with($$insert into public.duty_checks (id, duty_id, child_id, day, done)
  select 'berg-tenner|fugl|' || d, 'berg-tenner', 'per', d, true from nå$$,
  'plikt|barn|dag', 'Mor huker av en plikt med et annet barn i id-en');
insert into public.payouts (id, period_id, child_id, amount_kr, chore_kr, bonus_kr, payer)
  select 'pay-' || p.id || '-berg', p.id, 'per', 60, 60, 0, 'nils' from public.periods p where p.child_id = 'per';
select test.ok((select family_id from public.payouts where id like 'pay-per_%-berg') = 'f-2', 'Mor lager en utbetaling i Berg');
select test.throws_with($$select public.child_action('maintain', '{}'::jsonb)$$, 'bare barnet', 'Mor kaller barnets handlinger');
reset role;
select test.logout();

select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Mor endret ikke beløpet i den andre familien');
select test.ok((select bonus_amount from public.children where id = 'fugl') = 60, 'Mor endret ikke bonusen i den andre familien');
select test.ok((select name from public.families where id = 'f-1') = 'Mamma og Nils', 'Mor endret ikke navnet på den andre familien');
select test.ok((select name from public.adults where family_id = 'f-1' and id = 'nils') = 'Nils', 'Mor endret ikke de voksne i den andre familien');
select test.ok((select title from public.chores where id = 'bad') = 'Vask badet oppe', 'Mor overskrev ikke oppgaven');
select test.ok(exists (select 1 from public.allowed_emails where email = 'nils@test.no'), 'Mor fjernet ikke Nils');
select test.ok(exists (select 1 from public.periods where child_id = 'fugl'), 'Mor slettet ikke Fugls uker');
select test.ok(not exists (select 1 from public.chore_instances where chore_id = 'berg-felles' and family_id <> 'f-2'),
  'Den felles oppgaven i Berg havnet ikke hos barna i den andre familien');
select test.ok(not exists (select 1 from public.chore_instances where chore_id in ('soppel', 'post') and family_id = 'f-2'),
  'De felles oppgavene i den andre familien havnet ikke i Berg');
select test.ok((select count(*) from public.chore_instances where chore_id = 'berg-felles') = 2, 'Begge barna i Berg har den felles oppgaven');

-- Nils ser ikke Berg.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.ok((select array_agg(id) from public.families) = array['f-1'], 'Nils ser bare sin egen familie');
select test.ok(not exists (select 1 from public.children where family_id = 'f-2'), 'Nils ser ikke barna i Berg');
select test.ok(not exists (select 1 from public.chore_instances where family_id = 'f-2'), 'Nils ser ikke ukene i Berg');
select test.ok(not exists (select 1 from public.allowed_emails where family_id = 'f-2'), 'Nils ser ikke familielisten i Berg');
select test.ok(not exists (select 1 from public.adults where family_id = 'f-2'), 'Nils ser ikke de voksne i Berg');
-- En eldre app sender ikke familien. Nils er bare med i én familie, så den gjelder.
insert into public.chores (id, title, amount_kr, position) values ('gammel-app', 'Fra en eldre app', 10, 20);
select test.ok((select family_id from public.chores where id = 'gammel-app') = 'f-1', 'En rad uten familie fra en eldre app havner i Nils sin familie');
delete from public.chores where id = 'gammel-app';
reset role;
select test.logout();

-- Per, barn i Berg.
set role authenticated;
select test.login('99999999-9999-9999-9999-999999999999');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Per får rolle');
select test.ok(public.my_child_id() = 'per', 'Per er koblet til Per');
select test.ok((select array_agg(id) from public.children) = array['per'], 'Per ser bare seg selv');
select test.ok(not exists (select 1 from public.chores where family_id <> 'f-2'), 'Per ser ikke oppgavene i den andre familien');
select test.ok(not exists (select 1 from public.duties where family_id <> 'f-2'), 'Per ser ikke pliktene i den andre familien');
select public.child_action('maintain', '{}'::jsonb);
select test.throws($$select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select 'i-fugl_' || d || '-soppel' from nå), 'checked', true))$$, 'Per huker av en oppgave i den andre familien');
select test.throws($$select public.child_action('set_duty', jsonb_build_object('duty_id', 'tenner', 'done', true))$$,
  'Per huker av en plikt i den andre familien');
select public.child_action('set_duty', jsonb_build_object('duty_id', 'berg-tenner', 'done', true));
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'berg-felles'), 'checked', true));
reset role;
select test.logout();
select test.ok((select status from public.chore_instances where child_id = 'fugl-berg' and chore_id = 'berg-felles') = 'taken',
  'Den felles oppgaven forsvinner hos Fugl i Berg når Per tar den');
select test.ok(exists (select 1 from public.duty_checks, nå where id = 'berg-tenner|per|' || d and family_id = 'f-2'), 'Pers tannpuss er i Berg');

-- Fugl er med i begge familiene og velger hvilket barn hun er.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Fugl får rolle i begge');
select test.ok((select count(*) from public.members where user_id = auth.uid()) = 2, 'Fugl er med i to familier');
select test.ok(public.member_role() = 'child', 'Fugl er barn i begge');
select test.ok(public.my_child_id() is null, 'Med to barn er det ikke ett bestemt barn');
select test.ok((select array_agg(id order by id) from public.children) = array['fugl', 'fugl-berg'], 'Fugl ser seg selv i begge familiene');
select test.ok((select array_agg(id order by id) from public.families) = array['f-1', 'f-2'], 'Fugl ser begge familiene');
select test.ok(not exists (select 1 from public.children where id in ('per', 'ola')), 'Fugl ser ikke søsknene');
select test.throws_with($$select public.child_action('maintain', '{}'::jsonb)$$, 'velg hvilket barn', 'Fugl sier ikke hvilket barn');
select test.throws_with($$select public.child_action('maintain', jsonb_build_object('child_id', 'per'))$$,
  'velg hvilket barn', 'Fugl later som hun er Per');
select public.child_action('maintain', jsonb_build_object('child_id', 'fugl-berg'));
select test.throws_with($$select public.child_action('set_duty', jsonb_build_object('child_id', 'fugl-berg', 'duty_id', 'tenner', 'done', true))$$,
  'finnes ikke', 'Fugl i Berg huker av en plikt fra den andre familien');
select public.child_action('set_duty', jsonb_build_object('child_id', 'fugl-berg', 'duty_id', 'berg-tenner', 'done', true));
select test.throws($$select public.set_my_reminder(1, 7)$$, 'Fugl velger påminnelse uten å si hvilket barn');
select public.set_my_reminder(1, 7, 'fugl-berg');
reset role;
select test.logout();
select test.ok(exists (select 1 from public.duty_checks, nå where id = 'berg-tenner|fugl-berg|' || d), 'Fugl huket av tannpussen i Berg');
select test.ok((select reminder_hour from public.children where id = 'fugl-berg') = 7, 'Fugl valgte påminnelse i Berg');
select test.ok((select reminder_weekday from public.children where id = 'fugl') = 3, 'Påminnelsen i den andre familien er uendret');

-- Mor blir med i den andre familien også. Da må appen si hvilken familie en ny rad er for.
insert into public.allowed_emails (family_id, email, role, display_name) values ('f-1', 'mor@to.no', 'parent', 'Mor');
set role authenticated;
select test.login('88888888-8888-8888-8888-888888888888');
select test.accept_invites();
select test.ok((select count(*) from public.families) = 2, 'Mor ser begge familiene');
select test.throws_with($$insert into public.chores (id, title, amount_kr) values ('hvor', 'Hvor', 1)$$,
  'mangler familie', 'Mor sier ikke hvilken familie oppgaven er for');
insert into public.chores (id, family_id, title, amount_kr, position) values ('hvor', 'f-1', 'Hvor', 1, 30);
select test.ok((select family_id from public.chores where id = 'hvor') = 'f-1', 'Mor lager en oppgave i den andre familien');
delete from public.chores where id = 'hvor';
reset role;
select test.logout();

-- Familien Mamma og Nils fjerner Mor igjen. Hun er fortsatt med i Berg.
delete from public.allowed_emails where family_id = 'f-1' and email = 'mor@to.no';
select test.ok(not exists (select 1 from public.members where email = 'mor@to.no' and family_id = 'f-1'), 'Mor er ute av den andre familien');
select test.ok(exists (select 1 from public.members where email = 'mor@to.no' and family_id = 'f-2'), 'Mor er fortsatt med i Berg');

-- Påminnelsesskriptet ser alle familiene.
set role service_role;
select test.login(null, 'service_role');
select public.maintain_periods();
select test.ok((select count(*) from public.families) = 2, 'Service-nøkkelen ser begge familiene');
reset role;
select test.logout();
