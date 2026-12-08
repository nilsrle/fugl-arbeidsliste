-- Hvem kan lese, skrive og kalle funksjonene.
-- Nils er forelder, Fugl er barn, Fremmed står ikke i familielisten,
-- og Ubekreftet står der, men har ikke bekreftet e-posten.

insert into public.allowed_emails (family_id, email, role, display_name, child_id) values
  ('f-1', 'nils@test.no', 'parent', 'Nils', null),
  ('f-1', 'fugl@test.no', 'child', 'Fugl', 'fugl'),
  ('f-1', 'ubekreftet@test.no', 'parent', 'Ubekreftet', null)
on conflict do nothing;

-- Testene skal ikke avhenge av datoen de kjøres. Fugls uke starter i dag.
update public.children set anchor_date = (now() at time zone 'Europe/Oslo')::date where id = 'fugl';

insert into auth.users (id, email, email_confirmed_at) values
  ('11111111-1111-1111-1111-111111111111', 'nils@test.no', now()),
  ('22222222-2222-2222-2222-222222222222', 'fugl@test.no', now()),
  ('33333333-3333-3333-3333-333333333333', 'fremmed@test.no', now()),
  ('44444444-4444-4444-4444-444444444444', 'ubekreftet@test.no', null)
on conflict (id) do nothing;

-- Uten innlogging, med den offentlige nøkkelen.
set role anon;
select test.login(null, 'anon');
select test.throws('select count(*) from public.chores', 'anon leser oppgavene');
select test.throws('select count(*) from public.allowed_emails', 'anon leser familielisten');
select test.throws('select count(*) from public.settings', 'anon leser innstillingene');
select test.throws('select count(*) from public.families', 'anon leser familiene');
select test.throws('select count(*) from public.adults', 'anon leser de voksne');
select test.throws('select count(*) from public.schema_version', 'anon leser versjonen');
select test.throws('select public.maintain_periods()', 'anon kaller maintain_periods');
select test.throws($$select public.child_action('maintain', '{}'::jsonb)$$, 'anon kaller child_action');
select test.throws('select public.set_my_reminder(1, 18)', 'anon endrer påminnelsen');
select test.throws('select public.claim_membership()', 'anon kaller claim_membership');
select test.throws('select public.member_role()', 'anon kaller member_role');
select test.throws('select count(*) from public.app_settings', 'anon leser innstillingene for appen');
select test.throws('select count(*) from public.join_codes', 'anon leser kodene');
select test.throws('select count(*) from public.code_attempts', 'anon leser forsøkene med kode');
select test.throws($$select public.create_family('A', 'B', 'C')$$, 'anon kaller create_family');
select test.throws($$select public.create_join_code('f-1', 'parent')$$, 'anon kaller create_join_code');
select test.throws($$select public.redeem_code('AAAAA-AAAAA')$$, 'anon kaller redeem_code');
select test.throws($$select public.remove_code_member('f-1', '11111111-1111-1111-1111-111111111111')$$, 'anon kaller remove_code_member');
select test.throws($$select public.normalize_code('a')$$, 'anon kaller normalize_code');
select test.throws($$select public.code_hash('a')$$, 'anon kaller code_hash');
select test.throws($$select public.restore_family('f-1')$$, 'anon kaller restore_family');
select test.throws($$select public.send_back('x', array['y'], 'Gjør det igjen')$$, 'anon kaller send_back');
select test.throws('select public.purge_deleted_families()', 'anon kaller purge_deleted_families');
select test.throws('select public.reminder_ran()', 'anon kaller reminder_ran');
select test.throws('select count(*) from public.deleted_members', 'anon leser medlemskapene i slettede familier');
reset role;
select test.logout();

-- Innlogget, men ikke i familielisten. 13-tilbakesending.sql sjekker send_back for Fremmed.
set role authenticated;
select test.login('33333333-3333-3333-3333-333333333333');
select test.ok((public.claim_membership() ->> 'ok')::boolean = false, 'Fremmed får ingen rolle');
select test.ok(public.member_role() is null, 'Fremmed har ingen rolle');
select test.ok((select count(*) from public.chores) = 0, 'Fremmed ser ingen oppgaver');
select test.ok((select count(*) from public.allowed_emails) = 0, 'Fremmed ser ikke familielisten');
select test.ok((select count(*) from public.settings) = 0, 'Fremmed ser ikke innstillingene');
select test.ok((select count(*) from public.families) = 0, 'Fremmed ser ingen familie');
select test.ok((select count(*) from public.adults) = 0, 'Fremmed ser ingen voksne');
select test.ok((select count(*) from public.members) = 0, 'Fremmed ser ingen medlemmer');
select test.throws('select public.maintain_periods()', 'Fremmed kaller maintain_periods');
select test.throws($$select public.child_action('maintain', '{}'::jsonb)$$, 'Fremmed kaller child_action');
select test.throws('select public.set_my_reminder(1, 18)', 'Fremmed endrer påminnelsen');
select test.throws('select public.purge_deleted_families()', 'Fremmed kaller purge_deleted_families');
select test.throws('select public.reminder_ran()', 'Fremmed kaller reminder_ran');
select test.throws_with($$select public.restore_family('f-1')$$, 'fant ikke familien', 'Fremmed henter tilbake en familie');
update public.chores set amount_kr = 1 where id = 'bad';
reset role;
select test.logout();
select test.ok((select amount_kr from public.chores where id = 'bad') = 80, 'Fremmed kunne ikke endre beløpet');

-- I familielisten, men e-posten er ikke bekreftet.
set role authenticated;
select test.login('44444444-4444-4444-4444-444444444444');
select test.ok((public.claim_membership() ->> 'ok')::boolean = false, 'Ubekreftet får ingen rolle');
select test.ok(public.member_role() is null, 'Ubekreftet har ingen rolle');
select test.ok((select count(*) from public.chores) = 0, 'Ubekreftet ser ingen oppgaver');
reset role;
select test.logout();

-- Forelderen.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
-- Fra 1.11.0 blir ingen med av seg selv (SEC-06). E-posten i familielisten er en invitasjon.
select test.ok((public.claim_membership() ->> 'ok')::boolean = false, 'Nils blir ikke med av seg selv');
select test.ok((public.claim_membership() -> 'invites' -> 0 ->> 'family_id') = 'f-1', 'Nils er invitert til familien');
select test.ok((public.claim_membership() -> 'invites' -> 0 ->> 'family_name') = 'Mamma og Nils', 'Invitasjonen har familiens navn');
select test.ok(public.family_role('f-1') is null, 'Nils har ingen rolle før han har sagt ja');
select test.ok((select count(*) from public.chores) = 0, 'Nils ser ingen oppgaver før han har sagt ja');
select test.throws_with($$select public.accept_invite('f-2')$$, 'fant ikke invitasjonen', 'Nils godtar en invitasjon han ikke har');
select test.ok((public.accept_invite('f-1') ->> 'role') = 'parent', 'Nils sier ja');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Nils får rolle');
select test.ok(jsonb_array_length(public.claim_membership() -> 'invites') = 0, 'Nils har ingen flere invitasjoner');
select test.ok(public.member_role() = 'parent', 'Nils er forelder');
select test.ok(public.family_role('f-1') = 'parent', 'Nils er forelder i familien');
update public.schema_version set version = '0.0.1';
select test.ok((select version from public.schema_version) <> '0.0.1', 'En forelder kan ikke endre versjonen heller');
select test.ok((select name from public.families) = 'Mamma og Nils', 'Nils ser familien sin');
update public.families set reminder_hour = 20 where id = 'f-1';
select test.ok((select reminder_hour from public.families where id = 'f-1') = 20, 'Nils endrer familiens påminnelse');
update public.families set reminder_hour = 18 where id = 'f-1';
select test.ok((select count(*) from public.settings) = 0, 'Ingen leser de gamle innstillingene direkte');
select test.ok((select array_agg(name order by position) from public.adults) = array['Nils', 'Mamma'], 'Nils ser de voksne i familien');
update public.adults set ntfy_topic = 'nils-test' where id = 'nils';
select test.ok((select ntfy_topic from public.adults where id = 'nils') = 'nils-test', 'Nils endrer sitt emne');
insert into public.adults (family_id, id, name, position) values ('f-1', 'bestemor', 'Bestemor', 2);
update public.children set payer_mode = 'alternate_bestemor' where id = 'fugl';
select test.ok((select payer_mode from public.children where id = 'fugl') = 'alternate_bestemor', 'Bestemor kan betale etter tur');
select test.throws($$update public.children set payer_mode = 'Hvem som helst' where id = 'fugl'$$, 'En betaler som ikke er en id');
update public.children set payer_mode = 'nils' where id = 'fugl';
delete from public.adults where id = 'bestemor';
select test.throws($$insert into public.adults (family_id, id, name) values ('f-1', 'tom', ' ')$$, 'En voksen uten navn');
select test.ok((select count(*) from public.chores) = 7, 'Nils ser oppgavene');
select test.ok((select count(*) from public.allowed_emails) >= 3, 'Nils ser familielisten');
update public.chores set amount_kr = 95 where id = 'bad';
select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Nils endrer beløpet');
update public.children set bonus_amount = 60 where id = 'fugl';
select test.ok((select bonus_amount from public.children where id = 'fugl') = 60, 'Nils endrer bonusen');
select public.maintain_periods();
select test.ok((select count(*) from public.chore_instances where status = 'open') > 0, 'Vedlikeholdet laget oppgaver for uken');
select test.throws($$select public.child_action('maintain', '{}'::jsonb)$$, 'Nils kaller barnets handlinger');
-- De interne funksjonene kan ingen innlogget bruker kalle, heller ikke en forelder.
select test.throws($$select public.shared_claimer('bad', 'fugl', current_date, current_date)$$, 'Nils kaller shared_claimer');
select test.throws($$select public.apply_checked('x', true, '[]'::jsonb, current_date)$$, 'Nils kaller apply_checked');
select test.throws($$select public.place_missions('fugl', 'x')$$, 'Nils kaller place_missions');
reset role;
select test.logout();

-- Barnet.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Fugl får rolle');
select test.ok(public.member_role() = 'child', 'Fugl er barn');
select test.ok((select count(*) from public.chores) = 7, 'Fugl ser oppgavene');
select test.ok((select count(*) from public.chore_instances) > 0, 'Fugl ser ukens oppgaver');
update public.chores set amount_kr = 1000 where id = 'bad';
select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Fugl kan ikke endre beløpet');
update public.children set bonus_amount = 1000 where id = 'fugl';
select test.ok((select bonus_amount from public.children where id = 'fugl') = 60, 'Fugl kan ikke endre bonusen');
select test.ok(public.family_role('f-1') = 'child', 'Fugl er barn i familien');
select test.ok((select count(*) from public.families) = 1, 'Fugl ser familien sin');
update public.families set reminder_hour = 3, ntfy_nils = 'juks' where id = 'f-1';
select test.ok((select reminder_hour from public.families where id = 'f-1') = 18, 'Fugl kan ikke endre familiens innstillinger');
select test.throws($$insert into public.families (id, name) values ('juks', 'Juks')$$, 'Fugl lager en familie');
-- SEC-02: emnene til de voksne får varsler om alle barna. Barnet ser dem ikke, heller ikke de gamle i families.
select test.ok((select count(*) from public.adults) = 0, 'Fugl ser ikke de voksne og emnene deres');
select test.ok((select ntfy_nils || ntfy_mor from public.families where id = 'f-1') = '', 'Fugl ser ikke de gamle emnene');
update public.adults set name = 'Juks', ntfy_topic = 'juks' where id = 'nils';
select test.throws($$insert into public.adults (family_id, id, name) values ('f-1', 'juks', 'Juks')$$, 'Fugl legger til en voksen');
select test.ok((select version from public.schema_version) ~ '^\d+\.\d+\.\d+$', 'Fugl leser versjonen av databasen');
update public.schema_version set version = '0.0.1';
select test.ok((select version from public.schema_version) <> '0.0.1', 'Fugl kan ikke endre versjonen');
-- OPS-03: bare påminnelsen sier når den kjørte. Ingen innlogget kan late som den har kjørt.
select test.throws('select public.reminder_ran()', 'Fugl kaller reminder_ran');
update public.schema_version set reminder_ran_at = now();
select test.ok((select reminder_ran_at is null from public.schema_version), 'Fugl kan ikke sette når påminnelsen kjørte');
update public.chore_instances set status = 'approved' where status <> 'approved';
select test.ok((select count(*) from public.chore_instances where status = 'approved') = 0, 'Fugl kan ikke godkjenne selv');
select test.throws($$insert into public.chores (id, title, amount_kr) values ('juks', 'Juks', 999)$$, 'Fugl lager en oppgave');
select test.throws($$insert into public.payouts (id, period_id, amount_kr, payer) values ('juks', 'x', 999, 'nils')$$, 'Fugl lager en utbetaling');
select test.throws($$insert into public.allowed_emails (email, role) values ('venn@test.no', 'parent')$$, 'Fugl legger til en forelder');
select test.throws($$insert into public.periods (id, start_date, end_date, period_index) values ('juks', '2030-01-04', '2030-01-11', 99)$$, 'Fugl lager en uke direkte');
select public.child_action('maintain', '{}'::jsonb);
select public.set_my_reminder(3, 19);
select test.ok((select reminder_weekday from public.children where id = 'fugl') = 3, 'Fugl velger sin egen påminnelse');
reset role;
select test.logout();
select test.ok((select name || '|' || ntfy_topic from public.adults where family_id = 'f-1' and id = 'nils') = 'Nils|nils-test',
  'Fugl kunne ikke endre de voksne');

-- Påminnelsesskriptet bruker service-nøkkelen. Den leser de samme tabellene som scripts/remind.mjs
-- og skriver i påminnelsesloggen, også når Supabase ikke har gitt service_role tilgang av seg selv.
set role service_role;
select test.login(null, 'service_role');
select public.maintain_periods();
select test.ok((select count(*) from public.chores) = 7, 'Service-nøkkelen ser oppgavene');
select test.ok((select count(*) from public.families) >= 1, 'Service-nøkkelen ser familiene');
select test.ok((select count(*) from public.adults) >= 1, 'Service-nøkkelen ser de voksne');
select test.ok((select count(*) from public.children) >= 1, 'Service-nøkkelen ser barna');
select test.ok((select count(*) from public.periods) >= 1, 'Service-nøkkelen ser ukene');
select test.ok((select count(*) from public.chore_instances) >= 1, 'Service-nøkkelen ser oppgavene i uken');
insert into public.reminder_log (family_id, child_id, day) values ('f-1', 'fugl', '2000-01-01') on conflict do nothing;
select test.ok((select count(*) from public.reminder_log where day = '2000-01-01') = 1, 'Service-nøkkelen skriver i påminnelsesloggen');
-- NOTIFY-01: påminnelsen lagrer hvem som ikke fikk varselet (fra 1.19.0). Bare den kolonnen kan endres.
update public.reminder_log set retry = array['0123456789abcdef'] where day = '2000-01-01';
select test.ok((select retry from public.reminder_log where day = '2000-01-01') = array['0123456789abcdef'],
  'Service-nøkkelen lagrer hvem som skal få varselet igjen');
select test.throws($$update public.reminder_log set day = '2000-01-02' where day = '2000-01-01'$$,
  'Service-nøkkelen endrer dagen i påminnelsesloggen');
-- OPS-07: merket slettes når varselet feiler, så neste kjøring prøver igjen (fra 1.18.0).
delete from public.reminder_log where day = '2000-01-01';
select test.ok((select count(*) from public.reminder_log where day = '2000-01-01') = 0, 'Service-nøkkelen sletter et merke i påminnelsesloggen');
select test.throws($$delete from public.chores where id = 'bad'$$, 'Service-nøkkelen sletter en oppgave');
select test.ok(public.purge_deleted_families() = 0, 'Service-nøkkelen kan slette for godt det som er gammelt');
select public.reminder_ran();
reset role;
select test.logout();
select test.ok((select reminder_ran_at > now() - interval '1 minute' from public.schema_version), 'Påminnelsen lagrer når den kjørte');
delete from public.reminder_log where day = '2000-01-01';

-- SQL Editor i Supabase har ingen innlogging, men skal kunne kjøre vedlikeholdet.
select public.maintain_periods();

-- Sanntid: slettinger filtreres ikke av RLS. E-postlisten og medlemskapene skal ikke være med.
select test.ok(
  not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public'
      and tablename in ('allowed_emails', 'members', 'settings')
  ),
  'E-postlisten, medlemskapene og innstillingene er ikke i sanntid'
);
select test.ok(
  (select count(*) from pg_publication_tables
   where pubname = 'supabase_realtime' and schemaname = 'public'
     and tablename in ('families', 'adults', 'children', 'chores', 'duties', 'periods', 'chore_instances', 'payouts', 'duty_checks', 'missions')) = 10,
  'Tabellene appen viser, er i sanntid'
);
select test.ok(to_regclass('public.members_user') is null, 'Den overflødige indeksen members_user er borte');
