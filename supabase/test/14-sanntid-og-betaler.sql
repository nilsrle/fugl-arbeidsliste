-- Vedlikehold uten endring og ukens betaler (1.19.0). Familien Haug (f-14) er oppdiktet: barnet Nora
-- og de voksne Kari og Per. Noras uke starter i dag, og Per og Kari betaler annenhver uke, Per først.

create temporary table idag as select (now() at time zone 'Europe/Oslo')::date as d;
grant select on idag to authenticated;

insert into public.families (id, name) values ('f-14', 'Familien Haug');
insert into public.adults (family_id, id, name, position) values
  ('f-14', 'kari', 'Kari', 0),
  ('f-14', 'per', 'Per', 1);
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days, payer_mode)
  select 'nora', 'f-14', 'Nora', 0, d, 7, 6, 'alternate_per' from idag;
insert into public.chores (id, family_id, child_id, title, amount_kr, position, choice_group, choice_pick) values
  ('haug-oppvask', 'f-14', 'nora', 'Ta oppvasken', 30, 0, null, null),
  ('haug-stove', 'f-14', 'nora', 'Støvsug stuen', 40, 1, 'Velg én', 1),
  ('haug-vinduer', 'f-14', 'nora', 'Vask vinduene', 50, 2, 'Velg én', 1);
insert into public.allowed_emails (family_id, email, role, display_name, child_id) values
  ('f-14', 'kari@haug.test', 'parent', 'Kari', null),
  ('f-14', 'nora@haug.test', 'child', 'Nora', 'nora');
insert into auth.users (id, email, email_confirmed_at) values
  ('eeeeeeee-0000-0000-0000-000000000001', 'kari@haug.test', now()),
  ('eeeeeeee-0000-0000-0000-000000000002', 'nora@haug.test', now());

-- LIVE-01: barnets app kjører vedlikeholdet hver gang den laster familien. Den første kjøringen lager
-- uken. Den andre skal ikke skrive noe, for hver oppdatering gir en hendelse i sanntid, og hendelsen
-- får appen til å laste familien og kjøre vedlikeholdet igjen.
set role authenticated;
select test.login('eeeeeeee-0000-0000-0000-000000000002');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Nora får rolle');
select public.child_action('maintain', '{}'::jsonb);
reset role;
select test.logout();
select test.ok((select menu_created and requirements = '{"fixedIds": ["haug-oppvask"], "groups": [{"name": "Velg én", "pick": 1}]}'::jsonb
  from public.periods, idag where id = 'nora_' || d), 'Den første kjøringen lager uken med kravene');

begin;
create temporary table for_andre on commit drop as
  select coalesce(sum(n_tup_upd), 0) as periods,
         (select coalesce(sum(n_tup_upd), 0) from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'chore_instances') as instances
  from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'periods';
set role authenticated;
select test.login('eeeeeeee-0000-0000-0000-000000000002');
select public.child_action('maintain', '{}'::jsonb);
select public.child_action('maintain', '{}'::jsonb);
reset role;
select test.logout();
select test.ok((select coalesce(sum(n_tup_upd), 0) from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'periods')
  = (select periods from for_andre), 'Vedlikehold uten endring oppdaterer ingen uke');
select test.ok((select coalesce(sum(n_tup_upd), 0) from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'chore_instances')
  = (select instances from for_andre), 'Vedlikehold uten endring oppdaterer ingen oppgave');
commit;

-- Endres katalogen, oppdateres kravene igjen, men bare én gang.
begin;
create temporary table for_endring on commit drop as
  select coalesce(sum(n_tup_upd), 0) as periods
  from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'periods';
update public.chores set choice_group = null where id = 'haug-stove';
set role authenticated;
select test.login('eeeeeeee-0000-0000-0000-000000000002');
select public.child_action('maintain', '{}'::jsonb);
select public.child_action('maintain', '{}'::jsonb);
reset role;
select test.logout();
select test.ok((select coalesce(sum(n_tup_upd), 0) from pg_stat_xact_user_tables where schemaname = 'public' and relname = 'periods')
  = (select periods from for_endring) + 1, 'En endring i katalogen gir én oppdatering av uken, ikke to');
select test.ok((select requirements -> 'fixedIds' = '["haug-oppvask", "haug-stove"]'::jsonb from public.periods, idag where id = 'nora_' || d),
  'Kravene har den nye faste oppgaven');
commit;
update public.chores set choice_group = 'Velg én' where id = 'haug-stove';

-- PAY-01: betaleren regnes ut som payerFor i js/logic.js.
create temporary table uker (id text, family_id text, child_id text, period_index int, payer_override text);
insert into uker values
  ('u0', 'f-14', 'nora', 0, null),
  ('u1', 'f-14', 'nora', 1, null),
  ('u2', 'f-14', 'nora', 2, null),
  ('valgt', 'f-14', 'nora', 0, 'kari'),
  ('borte', 'f-14', 'nora', 1, 'sven');
create function pg_temp.betaler(uke text, modus text) returns text language plpgsql as $$
declare
  per public.periods;
  kid public.children;
begin
  select u.id, u.family_id, u.child_id, u.period_index, u.payer_override
    into per.id, per.family_id, per.child_id, per.period_index, per.payer_override
    from uker u where u.id = uke;
  kid.payer_mode := modus;
  return public.payer_for(per, kid);
end $$;
select test.ok(pg_temp.betaler('u0', 'alternate_per') = 'per', 'Annenhver, Per først: Per i uke 0');
select test.ok(pg_temp.betaler('u1', 'alternate_per') = 'kari', 'Annenhver, Per først: Kari i uke 1');
select test.ok(pg_temp.betaler('u2', 'alternate_per') = 'per', 'Annenhver, Per først: Per i uke 2');
select test.ok(pg_temp.betaler('u1', 'alternate_borte') = 'per', 'Annenhver med en voksen som er borte: den første er start');
select test.ok(pg_temp.betaler('u0', 'kari') = 'kari', 'Alltid Kari');
select test.ok(pg_temp.betaler('u0', 'nils') = 'kari', 'En betaler som ikke finnes, blir den første voksne');
select test.ok(pg_temp.betaler('valgt', 'alternate_per') = 'kari', 'Ukens valg går foran barnets betaler');
select test.ok(pg_temp.betaler('borte', 'alternate_per') = 'kari', 'Et valg av en voksen som er borte, gjelder ikke');

-- Godkjenningen må ha ukens betaler. Nora har huket av og sendt inn oppvasken i dag, uke 0, så Per betaler.
set role authenticated;
select test.login('eeeeeeee-0000-0000-0000-000000000002');
select public.child_action('set_checked', jsonb_build_object('instance_id', (select 'i-nora_' || d || '-haug-oppvask' from idag), 'checked', true));
select public.child_action('submit_week', jsonb_build_object('period_id', (select 'nora_' || d from idag)));
reset role;
select test.logout();

create temporary table haug (navn text primary key, payout jsonb, ids text[]);
grant select on haug to authenticated;
insert into haug
  select o.navn,
         jsonb_build_object('id', 'pay-nora_' || d || '-' || o.navn, 'period_id', 'nora_' || d, 'amount_kr', 30, 'bonus_kr', 0,
           'chore_kr', 30, 'payer', o.payer),
         array['i-nora_' || d || '-haug-oppvask']
  from idag, (values ('kari', 'kari'), ('per', 'per')) as o(navn, payer);

-- Kari åpnet godkjenningen mens Kari var valgt for uken. Så valgte en annen forelder Per igjen.
-- Godkjenningen med Kari stoppes, og ingenting lagres.
update public.periods set payer_override = 'per' where id = (select 'nora_' || d from idag);
set role authenticated;
select test.login('eeeeeeee-0000-0000-0000-000000000001');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Kari får rolle');
select test.throws_with($$select public.approve_week(payout, ids) from haug where navn = 'kari'$$,
  'den som skal betale, er endret', 'Godkjenning med en betaler som ikke lenger er ukens betaler');
reset role;
select test.logout();
select test.ok((select status from public.chore_instances, idag where id = 'i-nora_' || d || '-haug-oppvask') = 'pending',
  'Oppgaven venter fortsatt etter den avviste godkjenningen');
select test.ok(not exists (select 1 from public.payouts where family_id = 'f-14'), 'Ingen utbetaling etter den avviste godkjenningen');

-- Med ukens betaler går det.
set role authenticated;
select test.login('eeeeeeee-0000-0000-0000-000000000001');
select public.approve_week(payout, ids) from haug where navn = 'per';
reset role;
select test.logout();
select test.ok((select payer from public.payouts where family_id = 'f-14') = 'per', 'Utbetalingen har ukens betaler');

-- NOTIFY-01: bare påminnelsen kan si hvem som skal få varselet igjen. En forelder kan lese loggen, men
-- ikke endre den.
insert into public.reminder_log (family_id, child_id, day) select 'f-14', 'nora', d from idag;
set role authenticated;
select test.login('eeeeeeee-0000-0000-0000-000000000001');
select test.ok((select count(*) from public.reminder_log where child_id = 'nora') = 1, 'Kari ser dagens påminnelse');
update public.reminder_log set retry = array['juks'] where child_id = 'nora';
reset role;
select test.logout();
select test.ok((select retry from public.reminder_log where child_id = 'nora') = '{}', 'Kari kan ikke endre hvem som får varselet igjen');

-- Et barn uten ukeplan starter i dag med én uke om gangen, som i create_family (DEMO-01).
select test.ok((select column_default from information_schema.columns
    where table_schema = 'public' and table_name = 'children' and column_name = 'anchor_date') not like '%2026%',
  'Barnets startdato har ingen fast dato som standard');
insert into public.children (id, family_id, name, position) values ('haug-ny', 'f-14', 'Ny', 1);
select test.ok((select anchor_date = (now() at time zone 'Europe/Oslo')::date and cycle_days = 7 and stay_days = 6
    from public.children where id = 'haug-ny'), 'Et nytt barn starter i dag med én uke om gangen');
delete from public.children where id = 'haug-ny';
