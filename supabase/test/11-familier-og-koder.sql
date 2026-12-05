-- Opprett familie og koder for å bli med (1.10.0). Kim oppretter familien «Familien Ny» med barnet Lea.
-- Lea logger inn med kode på to telefoner uten e-post. En annen voksen og et barn med e-post blir med
-- med kode. Koder som er feil, brukt eller for gamle, avvises, og den som prøver seg frem, stoppes.

create temporary table ny (navn text primary key, verdi text);
grant select, insert, update on ny to authenticated;

insert into auth.users (id, email, email_confirmed_at) values
  ('cccccccc-0000-0000-0000-000000000001', 'ny@forelder.no', now()),
  ('cccccccc-0000-0000-0000-000000000002', 'ubekreftet@forelder.no', null),
  ('cccccccc-0000-0000-0000-000000000003', null, null),
  ('cccccccc-0000-0000-0000-000000000004', null, null),
  ('cccccccc-0000-0000-0000-000000000005', 'to@forelder.no', now()),
  ('cccccccc-0000-0000-0000-000000000006', 'barn@epost.no', now()),
  ('cccccccc-0000-0000-0000-000000000007', null, null),
  ('cccccccc-0000-0000-0000-000000000008', 'invitert@barn.no', now());

-- Uten innlogging kan ingenting av dette brukes.
set role anon;
select test.login(null, 'anon');
select test.throws($$select public.create_family('A', 'B', 'C')$$, 'anon oppretter en familie');
select test.throws($$select public.create_join_code('f-1', 'parent')$$, 'anon lager en kode');
select test.throws($$select public.redeem_code('AAAAA-AAAAA')$$, 'anon bruker en kode');
select test.throws($$select public.remove_code_member('f-1', '11111111-1111-1111-1111-111111111111')$$, 'anon fjerner en telefon');
select test.throws('select count(*) from public.app_settings', 'anon leser innstillingene for appen');
reset role;
select test.logout();

-- Av som standard. Ingen kan slå det på fra appen.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000001');
select test.ok(not (select open_families from public.app_settings), 'Nye familier er av som standard');
select test.throws_with($$select public.create_family('Familien Ny', 'Kim', 'Lea')$$, 'tar ikke imot nye familier', 'Kim oppretter en familie før det er åpnet');
update public.app_settings set open_families = true;
select test.throws('select * from public.join_codes', 'En innlogget leser kodene');
select test.throws('select * from public.code_attempts', 'En innlogget leser forsøkene');
reset role;
select test.logout();
select test.ok(not (select open_families from public.app_settings), 'En innlogget kan ikke slå på nye familier');

-- SQL Editor slår det på.
update public.app_settings set open_families = true;

set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000002');
select test.throws_with($$select public.create_family('Familien Ny', 'Kim', 'Lea')$$, 'bekreftet e-post', 'En ubekreftet e-post oppretter en familie');
select test.login('cccccccc-0000-0000-0000-000000000003');
select test.throws_with($$select public.create_family('Familien Ny', 'Kim', 'Lea')$$, 'bekreftet e-post', 'En telefon uten e-post oppretter en familie');
reset role;
select test.logout();

-- Kim oppretter familien.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000001');
select test.ok(not (public.claim_membership() ->> 'ok')::boolean, 'Kim er ikke med i noen familie ennå');
select test.throws_with($$select public.create_family(' ', 'Kim', 'Lea')$$, 'navnet på familien', 'En familie uten navn');
select test.throws_with($$select public.create_family(repeat('a', 61), 'Kim', 'Lea')$$, '60 tegn', 'En familie med for langt navn');
select test.throws_with($$select public.create_family('Familien Ny', '', 'Lea')$$, 'navnet ditt', 'En familie uten voksen');
select test.throws_with($$select public.create_family('Familien Ny', 'Kim', null)$$, 'navnet på barnet', 'En familie uten barn');
insert into ny values ('familie', public.create_family('  Familien Ny  ', 'Kim', 'Lea'));
insert into ny select 'barn', id from public.children where family_id = (select verdi from ny where navn = 'familie');
select test.ok(public.family_role((select verdi from ny where navn = 'familie')) = 'parent', 'Kim er forelder i den nye familien');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Kim har en familie nå');
select test.ok(public.family_role((select verdi from ny where navn = 'familie')) = 'parent', 'Kim er fortsatt forelder etter neste innlogging');
select test.ok((select name from public.families where id = (select verdi from ny where navn = 'familie')) = 'Familien Ny', 'Familien har navnet uten mellomrom');
select test.ok((select array_agg(name) from public.adults) = array['Kim'], 'Kim er den voksne i familien');
select test.ok(
  (select name || '|' || cycle_days || '|' || stay_days || '|' || anchor_date from public.children)
    = 'Lea|7|6|' || (now() at time zone 'Europe/Oslo')::date,
  'Lea har uke fra i dag og hver uke');
select test.ok((select payer_mode from public.children) = (select id from public.adults), 'Kim betaler for Lea');
select test.ok((select role from public.allowed_emails where email = 'ny@forelder.no') = 'parent', 'Kim står i familielisten');
select test.ok((select count(*) from public.chores) = 0, 'Den nye familien har ingen oppgaver fra en annen familie');
select test.ok((select count(*) from public.children) = 1, 'Kim ser bare barnet i sin familie');
select public.create_family('Familien To', 'Kim', 'Ola');
select public.create_family('Familien Tre', 'Kim', 'Per');
-- SEC-13: Kim kan ikke gi bort en familie eller endre datoen for å komme under grensen.
update public.families set created_by = null, created_at = '2000-01-01' where id = (select verdi from ny where navn = 'familie');
update public.families set created_by = 'cccccccc-0000-0000-0000-000000000005' where name = 'Familien To';
select test.ok((select count(*) from public.families where created_by = 'cccccccc-0000-0000-0000-000000000001') = 3,
  'Kim kan ikke endre hvem som opprettet familiene');
select test.ok((select created_at > '2001-01-01' from public.families where id = (select verdi from ny where navn = 'familie')),
  'Kim kan ikke endre når familien ble opprettet');
update public.families set name = 'Familien Ny' where id = (select verdi from ny where navn = 'familie');
select test.throws_with($$select public.create_family('Familien Fire', 'Kim', 'Mia')$$, 'høyst 3 familier', 'Kim oppretter en fjerde familie');
reset role;
select test.logout();
select test.ok((select created_by from public.families where id = (select verdi from ny where navn = 'familie')) = 'cccccccc-0000-0000-0000-000000000001',
  'Familien husker hvem som opprettet den');

-- Høyst 30 nye familier i timen til sammen.
insert into public.families (id, name) select 'masse-' || n, 'Masse ' || n from generate_series(1, 30) n;
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000005');
select test.throws_with($$select public.create_family('Familien Fem', 'To', 'Bo')$$, 'mange nye familier', 'Familie nummer 31 i timen');
reset role;
select test.logout();
delete from public.families where id like 'masse-%';

-- Kim lager koder.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000001');
select test.throws_with($$select public.create_join_code((select verdi from ny where navn = 'familie'), 'child', 'fugl')$$,
  'velg barnet', 'En kode for et barn i en annen familie');
select test.throws_with($$select public.create_join_code((select verdi from ny where navn = 'familie'), 'admin')$$,
  'velg hvem', 'En kode for en ukjent rolle');
select test.throws_with($$select public.create_join_code('f-1', 'parent')$$, 'bare en forelder', 'Kim lager en kode for en annen familie');
insert into ny select k, public.create_join_code((select verdi from ny where navn = 'familie'), 'child', (select verdi from ny where navn = 'barn')) ->> 'code'
  from unnest(array['barnekode', 'barnekode2', 'barnekode-epost', 'gammel']) k;
insert into ny select 'forelderkode', public.create_join_code((select verdi from ny where navn = 'familie'), 'parent') ->> 'code';
select test.ok((select bool_and(verdi ~ '^[0-9A-HJKMNP-TV-Z]{5}-[0-9A-HJKMNP-TV-Z]{5}$') from ny where navn like '%kode%' or navn = 'gammel'),
  'Kodene har 10 tegn uten I, L, O og U');
select test.ok((select count(distinct verdi) from ny where navn like '%kode%' or navn = 'gammel') = 5, 'Kodene er forskjellige');
reset role;
select test.logout();
select test.ok(not exists (select 1 from public.join_codes j join ny on j.code_hash in (ny.verdi, public.normalize_code(ny.verdi))),
  'Koden står ikke i databasen, bare en hash');
select test.ok((select count(*) from public.join_codes where code_hash in (select public.code_hash(public.normalize_code(verdi)) from ny)) = 5,
  'Hashen av hver kode er lagret');
-- SEC-11: en kode for en voksen gjelder i 5 minutter, en kode for et barn i 15.
select test.ok((select expires_at - created_at from public.join_codes
  where code_hash = public.code_hash(public.normalize_code((select verdi from ny where navn = 'forelderkode')))) = interval '5 minutes',
  'En kode for en voksen gjelder i 5 minutter');
select test.ok((select expires_at - created_at from public.join_codes
  where code_hash = public.code_hash(public.normalize_code((select verdi from ny where navn = 'barnekode')))) = interval '15 minutes',
  'En kode for et barn gjelder i 15 minutter');

-- Nils i f-1 kan ikke lage koder for den nye familien.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.throws_with($$select public.create_join_code((select verdi from ny where navn = 'familie'), 'parent')$$,
  'bare en forelder', 'Nils lager en kode for en annen familie');
reset role;
select test.logout();

-- Lea logger inn med kode på en telefon uten e-post.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000003');
select test.ok((public.claim_membership() ->> 'message') like '%koden du har fått%', 'En ny telefon blir bedt om koden');
select test.ok(not (public.redeem_code('feil') ->> 'ok')::boolean, 'En feil kode avvises');
-- Små bokstaver, mellomrom og O for 0 tåles.
select test.ok((public.redeem_code(lower(replace(replace((select verdi from ny where navn = 'barnekode'), '-', ' '), '0', 'O'))) ->> 'ok')::boolean,
  'Lea bruker koden');
select test.ok(public.family_role((select verdi from ny where navn = 'familie')) = 'child', 'Telefonen er Lea i familien');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Telefonen beholder familien ved neste innlogging');
select public.child_action('maintain', '{}'::jsonb);
select test.ok((select count(*) from public.periods) = 1, 'Lea har fått uken sin');
select test.ok((select string_agg(name, ',') from public.children) = 'Lea', 'Telefonen ser bare Lea');
select test.ok((select count(*) from public.adults) = 0, 'Telefonen ser ikke de voksne');
select test.ok((select email || '|' || via from public.members) = '|code', 'Telefonen er med uten e-post');
select test.ok((public.redeem_code((select verdi from ny where navn = 'barnekode2')) ->> 'message') like '%allerede med%',
  'En telefon som er med, kan ikke bruke en kode til i samme familie');
reset role;
select test.logout();

-- En kode kan brukes én gang. To telefoner uten e-post kan være med i samme familie.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000004');
select test.ok(not (public.redeem_code((select verdi from ny where navn = 'barnekode')) ->> 'ok')::boolean, 'En brukt kode avvises');
select test.ok((public.redeem_code((select verdi from ny where navn = 'barnekode2')) ->> 'ok')::boolean, 'Lea bruker en ny kode på en telefon til');
reset role;
select test.logout();
select test.ok((select count(*) from public.members where family_id = (select verdi from ny where navn = 'familie') and via = 'code') = 2,
  'To telefoner er med med kode');

-- En kode for en voksen krever e-post. Den som prøver seg frem, stoppes.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000007');
select test.ok((public.redeem_code((select verdi from ny where navn = 'forelderkode')) ->> 'message') like '%konto med e-post%',
  'En telefon uten e-post kan ikke bli forelder');
do $$
begin
  for n in 1..10 loop
    perform public.redeem_code('AAAAA-AAAA' || (n % 10));
  end loop;
end $$;
select test.ok((public.redeem_code((select verdi from ny where navn = 'forelderkode')) ->> 'message') like 'For mange feil forsøk%',
  'Etter 10 feil forsøk virker ikke engang en riktig kode');
reset role;
select test.logout();
select test.ok((select used_at from public.join_codes where code_hash = public.code_hash(public.normalize_code((select verdi from ny where navn = 'forelderkode')))) is null,
  'Koden for en voksen er ikke brukt opp');

-- En voksen med e-post blir med som forelder. De voksne som var der, får varsel (SEC-11).
update public.adults set ntfy_topic = 'kim-emne' where family_id = (select verdi from ny where navn = 'familie');
delete from test.ntfy;
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000005');
select test.ok((public.redeem_code((select verdi from ny where navn = 'forelderkode')) ->> 'role') = 'parent', 'Den andre voksne bruker koden');
reset role;
select test.logout();
select test.ok((select count(*) from test.ntfy) = 1, 'Ett varsel når en ny forelder kommer inn med kode');
select test.ok((select body ->> 'topic' from test.ntfy) = 'kim-emne', 'Varselet går til de voksne som var der');
select test.ok((select body ->> 'message' from test.ntfy) like 'En ny forelder er med i Familien Ny med en kode fra Kim.%',
  'Varselet sier hvilken familie og hvem som laget koden');
select test.ok((select body ->> 'message' not like '%@%' from test.ntfy), 'Varselet har ikke e-posten');
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000005');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Den andre voksne beholder familien ved neste innlogging');
select test.ok(public.family_role((select verdi from ny where navn = 'familie')) = 'parent', 'Den andre voksne er forelder');
select test.ok((select role from public.allowed_emails where email = 'to@forelder.no') = 'parent', 'E-posten står i familielisten');
select test.ok((select count(*) from public.members where via = 'code') = 2, 'Forelderen ser telefonene som logget inn med kode');
select public.remove_code_member((select verdi from ny where navn = 'familie'), 'cccccccc-0000-0000-0000-000000000004');
select test.throws_with($$select public.remove_code_member((select verdi from ny where navn = 'familie'), 'cccccccc-0000-0000-0000-000000000004')$$,
  'fant ikke', 'En telefon som er fjernet');
select test.throws_with($$select public.remove_code_member((select verdi from ny where navn = 'familie'), 'cccccccc-0000-0000-0000-000000000001')$$,
  'fant ikke', 'En konto med e-post fjernes ikke som telefon');
reset role;
select test.logout();
select test.ok(not exists (select 1 from public.members where user_id = 'cccccccc-0000-0000-0000-000000000004'), 'Telefonen er fjernet');

-- Et barn med e-post blir med med kode og står i familielisten.
delete from test.ntfy;
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000006');
select test.ok((public.redeem_code((select verdi from ny where navn = 'barnekode-epost')) ->> 'ok')::boolean, 'Et barn med e-post bruker koden');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Barnet beholder familien ved neste innlogging');
select test.ok(public.family_role((select verdi from ny where navn = 'familie')) = 'child', 'Barnet er barn i familien');
reset role;
select test.logout();
select test.ok(
  (select role || '|' || child_id from public.allowed_emails where email = 'barn@epost.no') = 'child|' || (select verdi from ny where navn = 'barn'),
  'Barnets e-post står i familielisten med barnet');
select test.ok((select count(*) from test.ntfy) = 0, 'En kode for et barn gir ikke varsel om ny forelder');

-- SEC-11: et barn som er invitert med e-post og ser en kode for en voksen, blir ikke forelder.
insert into public.allowed_emails (family_id, email, role, display_name, child_id)
  values ((select verdi from ny where navn = 'familie'), 'invitert@barn.no', 'child', 'Lea', (select verdi from ny where navn = 'barn'));
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000001');
insert into ny select 'forelderkode2', public.create_join_code((select verdi from ny where navn = 'familie'), 'parent') ->> 'code';
reset role;
select test.logout();
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000008');
select test.ok((public.redeem_code((select verdi from ny where navn = 'forelderkode2')) ->> 'message') like 'E-posten står som barn%',
  'Et invitert barn kan ikke bruke en kode for en voksen');
select test.ok(public.family_role((select verdi from ny where navn = 'familie')) is null, 'Barnet ble ikke med som forelder');
reset role;
select test.logout();
select test.ok((select role from public.allowed_emails where email = 'invitert@barn.no') = 'child', 'E-posten står fortsatt som barn');
select test.ok((select used_at is null from public.join_codes
  where code_hash = public.code_hash(public.normalize_code((select verdi from ny where navn = 'forelderkode2')))),
  'Koden kan fortsatt brukes av den voksne');

-- Et barn kan ikke lage koder eller fjerne telefoner.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000003');
select test.throws_with($$select public.create_join_code((select verdi from ny where navn = 'familie'), 'child', (select verdi from ny where navn = 'barn'))$$,
  'bare en forelder', 'Lea lager en kode');
select test.throws_with($$select public.remove_code_member((select verdi from ny where navn = 'familie'), 'cccccccc-0000-0000-0000-000000000003')$$,
  'bare en forelder', 'Lea fjerner en telefon');
reset role;
select test.logout();

-- En kode som er for gammel.
update public.join_codes set expires_at = now() - interval '1 minute'
  where code_hash = public.code_hash(public.normalize_code((select verdi from ny where navn = 'gammel')));
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000004');
select test.ok(not (public.redeem_code((select verdi from ny where navn = 'gammel')) ->> 'ok')::boolean, 'En kode som er for gammel, avvises');
reset role;
select test.logout();

-- Høyst 20 koder per familie i døgnet. Kim har laget 6.
set role authenticated;
select test.login('cccccccc-0000-0000-0000-000000000001');
do $$
begin
  for n in 1..14 loop
    perform public.create_join_code((select verdi from ny where navn = 'familie'), 'parent');
  end loop;
end $$;
select test.throws_with($$select public.create_join_code((select verdi from ny where navn = 'familie'), 'parent')$$,
  '20 koder', 'Kode nummer 21 samme døgn');
reset role;
select test.logout();
