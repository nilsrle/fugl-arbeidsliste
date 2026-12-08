-- Ytelse (1.20.0). Familien Berg (f-15) er oppdiktet: barnet Sanna og forelderen Ola. Sannas uke starter i dag.

create temporary table idag15 as select (now() at time zone 'Europe/Oslo')::date as d;
grant select on idag15 to authenticated;

insert into public.families (id, name) values ('f-15', 'Familien Berg');
insert into public.adults (family_id, id, name, position) values ('f-15', 'ola', 'Ola', 0);
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days)
  select 'sanna', 'f-15', 'Sanna', 0, d, 7, 6 from idag15;
insert into public.chores (id, family_id, child_id, title, amount_kr, position, instruction_image, choice_group, choice_pick) values
  ('berg-seng', 'f-15', 'sanna', 'Re opp sengen', 20, 0, 'data:image/jpeg;base64,AAAA', null, null),
  ('berg-gulv', 'f-15', 'sanna', 'Vask gulvet', 40, 1, 'data:image/jpeg;base64,BBBB', 'Velg én', 1),
  ('berg-hylle', 'f-15', 'sanna', 'Tørk støv', 30, 2, null, 'Velg én', 1);
insert into public.allowed_emails (family_id, email, role, display_name, child_id) values
  ('f-15', 'ola@berg.test', 'parent', 'Ola', null),
  ('f-15', 'sanna@berg.test', 'child', 'Sanna', 'sanna');
insert into auth.users (id, email, email_confirmed_at) values
  ('ffffffff-0000-0000-0000-000000000001', 'ola@berg.test', now()),
  ('ffffffff-0000-0000-0000-000000000002', 'sanna@berg.test', now());

-- PERF-07: bildet ligger bare på oppgaven i katalogen. Uken får ingen kopi, verken fra vedlikeholdet
-- eller når barnet velger en oppgave i en valggruppe.
set role authenticated;
select test.login('ffffffff-0000-0000-0000-000000000002');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Sanna får rolle');
select public.child_action('maintain', '{}'::jsonb);
select public.child_action('pick', jsonb_build_object('period_id', (select 'sanna_' || d from idag15), 'chore_id', 'berg-gulv'));
reset role;
select test.logout();
select test.ok(exists (select 1 from public.chore_instances, idag15 where id = 'i-sanna_' || d || '-berg-seng'), 'Uken har den faste oppgaven');
select test.ok(exists (select 1 from public.chore_instances, idag15 where id = 'i-sanna_' || d || '-berg-gulv'), 'Sanna har valgt gulvet');
select test.ok(not exists (select 1 from public.chore_instances where family_id = 'f-15' and instruction_image is not null),
  'Ingen oppgave i uken har en kopi av bildet');
select test.ok((select instruction_image from public.chores where id = 'berg-seng') like 'data:image/%', 'Bildet står fortsatt på oppgaven');

-- En kopi fra før 1.20.0 tømmes når schema.sql kjøres på nytt (se 99-etter-ny-kjoring.sql).
update public.chore_instances set instruction_image = 'data:image/jpeg;base64,CCCC'
  where id = (select 'i-sanna_' || d || '-berg-seng' from idag15);

-- DB-02: claim_membership skriver ikke medlemsraden når ingenting er endret.
set role authenticated;
select test.login('ffffffff-0000-0000-0000-000000000001');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Ola får rolle');
reset role;
select test.logout();

begin;
create temporary table for_innlasting on commit drop as
  select coalesce(sum(n_tup_upd), 0) as members
  from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'members';
set role authenticated;
select test.login('ffffffff-0000-0000-0000-000000000001');
select public.claim_membership();
select public.claim_membership();
reset role;
select test.logout();
select test.ok((select coalesce(sum(n_tup_upd), 0) from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'members')
  = (select members from for_innlasting), 'claim_membership uten endring oppdaterer ingen medlemsrad');
commit;

-- Endres navnet i familielisten, følger medlemsraden med.
update public.allowed_emails set display_name = 'Ola B.' where family_id = 'f-15' and email = 'ola@berg.test';
set role authenticated;
select test.login('ffffffff-0000-0000-0000-000000000001');
select public.claim_membership();
reset role;
select test.logout();
select test.ok((select display_name from public.members where family_id = 'f-15' and email = 'ola@berg.test') = 'Ola B.',
  'Medlemsraden får det nye navnet');

-- DB-01: ingen regel kaller en funksjon med en kolonne fra raden, og ingen gjelder alt («for all»).
select test.ok(not exists (
  select 1 from pg_policies
  where schemaname = 'public'
    and (coalesce(qual, '') ~ '(is_parent|is_member|sees_child)\(' or coalesce(with_check, '') ~ '(is_parent|is_member|sees_child)\(')
), 'Ingen regel kaller is_parent, is_member eller sees_child for hver rad');
select test.ok(not exists (select 1 from pg_policies where schemaname = 'public' and cmd = 'ALL'), 'Ingen regel er «for all»');
select test.ok(not exists (
  select 1 from pg_policies
  where schemaname = 'public' and coalesce(qual, '') ~ 'auth\.uid\(\)' and coalesce(qual, '') !~ 'SELECT auth\.uid\(\)'
), 'auth.uid() står i select i reglene');

-- Ola ser Sannas uke, og Sanna ser sin egen. En fremmed ser ingenting.
set role authenticated;
select test.login('ffffffff-0000-0000-0000-000000000001');
select test.ok((select count(*) from public.chore_instances where family_id = 'f-15') = 2, 'Ola ser begge oppgavene i Sannas uke');
select test.ok((select count(*) from public.chores where family_id = 'f-15') = 3, 'Ola ser katalogen');
reset role;
select test.logout();
set role authenticated;
select test.login('ffffffff-0000-0000-0000-000000000002');
select test.ok((select count(*) from public.chore_instances where family_id = 'f-15') = 2, 'Sanna ser sine oppgaver');
select test.ok((select count(*) from public.adults where family_id = 'f-15') = 0, 'Sanna ser ikke de voksne');
reset role;
select test.logout();
set role authenticated;
select test.login('33333333-3333-3333-3333-333333333333');
select test.ok((select count(*) from public.chore_instances where family_id = 'f-15') = 0, 'En fremmed ser ingen oppgaver');
select test.ok((select count(*) from public.chores where family_id = 'f-15') = 0, 'En fremmed ser ikke katalogen');
reset role;
select test.logout();

-- DB-02 og DB-03: indeksene finnes.
select test.ok(to_regclass('public.allowed_emails_lower_email') is not null, 'Familielisten har indeks på lower(email)');
select test.ok(to_regclass('public.chore_instances_child') is not null, 'Oppgavene i ukene har indeks på barnet');
select test.ok(to_regclass('public.periods_child') is not null, 'Ukene har indeks på barnet');
select test.ok(to_regclass('public.payouts_child') is not null, 'Utbetalingene har indeks på barnet');
select test.ok(to_regclass('public.duty_checks_child') is not null, 'Pliktene har indeks på barnet');

-- DB-05: ingen kan kalle triggerfunksjonene direkte.
select test.ok(not exists (
  select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prorettype = 'trigger'::regtype
    and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'))
), 'Innloggede og anon kan ikke kalle triggerfunksjonene');
select test.ok(has_function_privilege('authenticated', 'public.parent_families()', 'execute'), 'Innloggede kan bruke listene i reglene');
select test.ok(not has_function_privilege('anon', 'public.parent_families()', 'execute'), 'anon kan ikke kalle listene');

-- RT-01: reminder_log er ikke med i sanntid.
select test.ok(not exists (
  select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reminder_log'
), 'reminder_log er ikke med i sanntid');
select test.ok(exists (
  select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chore_instances'
), 'Oppgavene i ukene er fortsatt med i sanntid');
