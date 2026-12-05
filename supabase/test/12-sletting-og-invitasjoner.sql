-- Invitasjoner som må godtas (SEC-06), varsel når en forelder fjernes, og sletting av et barn og en hel
-- familie (1.11.0). Sol oppretter familien Himmel med barnet Komet og legger til Nova. Måne blir invitert
-- som forelder. Nova har en konto med e-post og en telefon som logget inn med kode.

create temporary table himmel (navn text primary key, verdi text);
grant select, insert, update on himmel to authenticated;
create temporary table dag as select (now() at time zone 'Europe/Oslo')::date as d;
grant select on dag to authenticated;
delete from test.ntfy;

insert into auth.users (id, email, email_confirmed_at) values
  ('dddddddd-0000-0000-0000-000000000001', 'sol@himmel.no', now()),
  ('dddddddd-0000-0000-0000-000000000002', 'mane@himmel.no', now()),
  ('dddddddd-0000-0000-0000-000000000003', 'nova@himmel.no', now()),
  ('dddddddd-0000-0000-0000-000000000004', null, null),
  ('dddddddd-0000-0000-0000-000000000005', 'ubekreftet@himmel.no', null);

-- Uten innlogging kan ingenting av dette brukes.
set role anon;
select test.login(null, 'anon');
select test.throws($$select public.accept_invite('f-1')$$, 'anon godtar en invitasjon');
select test.throws($$select public.decline_invite('f-1')$$, 'anon sier nei til en invitasjon');
select test.throws($$select public.delete_child('f-1', 'fugl')$$, 'anon sletter et barn');
select test.throws($$select public.delete_family('f-1', 'Mamma og Nils')$$, 'anon sletter en familie');
select test.throws($$select public.restore_family('f-1')$$, 'anon angrer en sletting');
select test.throws($$select public.purge_deleted_families()$$, 'anon sletter for godt');
reset role;
select test.logout();

-- Sol oppretter Himmel, legger til Nova, oppgaver og plikter, og inviterer Måne og Nova.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
insert into himmel values ('familie', public.create_family('Himmel', 'Sol', 'Komet'));
insert into himmel select 'komet', id from public.children;
insert into himmel select 'sol', id from public.adults;
update public.adults set ntfy_topic = 'himmel-sol';
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days, payer_mode)
  select 'himmel-nova', (select verdi from himmel where navn = 'familie'), 'Nova', 1, d, 7, 6, (select verdi from himmel where navn = 'sol') from dag;
insert into public.chores (id, family_id, child_id, title, amount_kr, position) values
  ('himmel-hund', (select verdi from himmel where navn = 'familie'), 'himmel-nova', 'Gå tur med hunden', 30, 0),
  ('himmel-felles', (select verdi from himmel where navn = 'familie'), null, 'Ta ut søppelet', 20, 1);
insert into public.duties (id, family_id, child_id, title, position) values
  ('himmel-tenner', (select verdi from himmel where navn = 'familie'), 'himmel-nova', 'Puss tennene', 0);
insert into public.allowed_emails (family_id, email, role, display_name, child_id) values
  ((select verdi from himmel where navn = 'familie'), 'mane@himmel.no', 'parent', 'Måne', null),
  ((select verdi from himmel where navn = 'familie'), 'nova@himmel.no', 'child', 'Nova', 'himmel-nova'),
  ((select verdi from himmel where navn = 'familie'), 'ubekreftet@himmel.no', 'parent', 'Ubekreftet', null);
select public.maintain_periods();
select test.ok((select count(*) from public.children) = 2, 'Sol ser begge barna');
select test.ok((select count(*) from public.members) = 1, 'Ingen av de inviterte er med før de har sagt ja');
reset role;
select test.logout();

-- Måne er invitert, men er ikke med før hun sier ja. Hun sier nei takk først.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000002');
select test.ok(not (public.claim_membership() ->> 'ok')::boolean, 'Måne blir ikke med av seg selv');
select test.ok((public.claim_membership() ->> 'message') like 'Du er invitert%', 'Måne får vite at hun er invitert');
select test.ok((public.claim_membership() -> 'invites' -> 0 ->> 'family_name') = 'Himmel', 'Invitasjonen har familiens navn');
select test.ok((public.claim_membership() -> 'invites' -> 0 ->> 'role') = 'parent', 'Invitasjonen sier at hun blir forelder');
select test.ok(public.family_role((select verdi from himmel where navn = 'familie')) is null, 'Måne har ingen rolle før hun har sagt ja');
select test.ok((select count(*) from public.children) = 0, 'Måne ser ingen barn før hun har sagt ja');
select public.decline_invite((select verdi from himmel where navn = 'familie'));
select test.ok(jsonb_array_length(public.claim_membership() -> 'invites') = 0, 'Invitasjonen er borte når Måne sier nei');
select test.throws_with($$select public.decline_invite((select verdi from himmel where navn = 'familie'))$$, 'fant ikke', 'Måne sier nei to ganger');
reset role;
select test.logout();
select test.ok(not exists (select 1 from public.allowed_emails where email = 'mane@himmel.no'), 'E-posten er fjernet fra familielisten');
select test.ok((select count(*) from test.ntfy) = 0, 'Et nei takk varsler ikke som om en forelder ble fjernet');

-- Sol inviterer Måne igjen, og nå sier hun ja.
insert into public.allowed_emails (family_id, email, role, display_name)
  values ((select verdi from himmel where navn = 'familie'), 'mane@himmel.no', 'parent', 'Måne');
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000002');
select test.ok((public.accept_invite((select verdi from himmel where navn = 'familie')) ->> 'role') = 'parent', 'Måne sier ja');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Måne er med');
select test.ok(public.family_role((select verdi from himmel where navn = 'familie')) = 'parent', 'Måne er forelder');
select test.throws_with($$select public.decline_invite((select verdi from himmel where navn = 'familie'))$$, 'allerede med', 'Måne sier nei etter å ha sagt ja');
reset role;
select test.logout();

-- En ubekreftet e-post kan ikke svare på en invitasjon.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000005');
select test.throws_with($$select public.accept_invite((select verdi from himmel where navn = 'familie'))$$, 'bekreftet e-post', 'En ubekreftet e-post sier ja');
select test.throws_with($$select public.decline_invite((select verdi from himmel where navn = 'familie'))$$, 'bekreftet e-post', 'En ubekreftet e-post sier nei');
reset role;
select test.logout();

-- Nova sier ja, tar den felles oppgaven, huker av en plikt, sender et anbud og lager et sparemål.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000003');
select test.accept_invites();
select test.ok(public.family_role((select verdi from himmel where navn = 'familie')) = 'child', 'Nova er barn i Himmel');
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select id from public.chore_instances where chore_id = 'himmel-felles'), 'checked', true));
select public.child_action('set_duty', jsonb_build_object('duty_id', 'himmel-tenner', 'done', true));
select public.child_action('propose_mission', jsonb_build_object('title', 'Vask bilen', 'problem', 'Skitten', 'solution', 'Vaske', 'price_kr', 50));
select public.child_action('set_goal', jsonb_build_object('child_id', 'himmel-nova', 'title', 'Ball', 'target_kr', 200));
select test.throws_with($$select public.delete_child((select verdi from himmel where navn = 'familie'), 'himmel-nova')$$,
  'bare en forelder', 'Nova sletter seg selv');
select test.throws_with($$select public.delete_family((select verdi from himmel where navn = 'familie'), 'Himmel')$$,
  'bare en forelder', 'Nova sletter familien');
reset role;
select test.logout();
select test.ok((select status || '|' || taken_by from public.chore_instances where chore_id = 'himmel-felles' and child_id = (select verdi from himmel where navn = 'komet'))
  = 'taken|himmel-nova', 'Søppelet er tatt av Nova hos Komet');

-- Nova logger også inn med kode på en telefon uten e-post.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
insert into himmel select 'kode', public.create_join_code((select verdi from himmel where navn = 'familie'), 'child', 'himmel-nova') ->> 'code';
insert into himmel select 'kode2', public.create_join_code((select verdi from himmel where navn = 'familie'), 'child', 'himmel-nova') ->> 'code';
reset role;
select test.logout();
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000004');
select test.ok((public.redeem_code((select verdi from himmel where navn = 'kode')) ->> 'ok')::boolean, 'Novas telefon bruker koden');
reset role;
select test.logout();
-- En betalt ukeslønn til Nova.
insert into public.payouts (id, family_id, child_id, period_id, amount_kr, payer)
  select 'pay-himmel-nova_' || d || '-test', (select verdi from himmel where navn = 'familie'), 'himmel-nova', 'himmel-nova_' || d, 30,
    (select verdi from himmel where navn = 'sol') from dag;

-- Andre kan ikke slette noe i Himmel.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
select test.throws_with($$select public.delete_child((select verdi from himmel where navn = 'familie'), 'himmel-nova')$$,
  'bare en forelder', 'Nils sletter et barn i en annen familie');
select test.throws_with($$select public.delete_child('f-1', 'himmel-nova')$$, 'fant ikke barnet', 'Nils sletter et barn i en annen familie via sin egen');
select test.throws_with($$select public.delete_family((select verdi from himmel where navn = 'familie'), 'Himmel')$$,
  'bare en forelder', 'Nils sletter en annen familie');
reset role;
select test.logout();

-- Måne sletter Nova. Alt som var Novas, forsvinner. Komets uke er urørt, og søppelet er ledig igjen.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000002');
select public.delete_child((select verdi from himmel where navn = 'familie'), 'himmel-nova');
select test.throws_with($$select public.delete_child((select verdi from himmel where navn = 'familie'), (select verdi from himmel where navn = 'komet'))$$,
  'minst ett barn', 'Måne sletter det siste barnet');
select test.ok((select array_agg(name) from public.children) = array['Komet'], 'Bare Komet er igjen');
reset role;
select test.logout();
select test.ok(not exists (select 1 from public.children where id = 'himmel-nova'), 'Nova er slettet');
select test.ok(not exists (select 1 from public.chores where id = 'himmel-hund'), 'Oppgaven bare Nova hadde, er slettet');
select test.ok(exists (select 1 from public.chores where id = 'himmel-felles'), 'Den felles oppgaven er igjen');
select test.ok(not exists (select 1 from public.duties where id = 'himmel-tenner'), 'Plikten bare Nova hadde, er slettet');
select test.ok(not exists (select 1 from public.periods where child_id = 'himmel-nova'), 'Novas uker er slettet');
select test.ok(not exists (select 1 from public.chore_instances where child_id = 'himmel-nova'), 'Novas oppgaver i ukene er slettet');
select test.ok(not exists (select 1 from public.payouts where child_id = 'himmel-nova'), 'Novas ukeslønn er slettet');
select test.ok(not exists (select 1 from public.duty_checks where child_id = 'himmel-nova'), 'Novas avhukede plikter er slettet');
select test.ok(not exists (select 1 from public.missions where child_id = 'himmel-nova'), 'Novas anbud er slettet');
select test.ok(not exists (select 1 from public.goals where child_id = 'himmel-nova'), 'Novas sparemål er slettet');
select test.ok(not exists (select 1 from public.allowed_emails where email = 'nova@himmel.no'), 'Novas konto er fjernet fra familielisten');
select test.ok(not exists (select 1 from public.members where user_id in ('dddddddd-0000-0000-0000-000000000003', 'dddddddd-0000-0000-0000-000000000004')),
  'Novas konto og telefon er ikke med lenger');
select test.ok(not exists (select 1 from public.join_codes where child_id = 'himmel-nova'), 'Koden for Nova er slettet');
select test.ok((select status from public.chore_instances where chore_id = 'himmel-felles' and child_id = (select verdi from himmel where navn = 'komet'))
  = 'open', 'Søppelet er ledig for Komet igjen');
select test.ok((select taken_by from public.chore_instances where chore_id = 'himmel-felles' and child_id = (select verdi from himmel where navn = 'komet')) is null,
  'Ingen har tatt søppelet');
select test.ok((select count(*) from public.periods where child_id = (select verdi from himmel where navn = 'komet')) > 0, 'Komets uke er urørt');

-- Novas telefon er ute av familien, og koden hun ikke brukte, virker ikke.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000004');
select test.ok(not (public.claim_membership() ->> 'ok')::boolean, 'Novas telefon er ikke med lenger');
select test.ok(not (public.redeem_code((select verdi from himmel where navn = 'kode2')) ->> 'ok')::boolean, 'Den andre koden for Nova virker ikke');
reset role;
select test.logout();

-- Sol fjerner Måne. De voksne med emne får varsel med navnet, ikke e-posten.
delete from test.ntfy;
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
delete from public.allowed_emails where email = 'mane@himmel.no';
reset role;
select test.logout();
select test.ok((select count(*) from test.ntfy) = 1, 'Ett varsel når en forelder fjernes');
select test.ok((select body ->> 'topic' from test.ntfy) = 'himmel-sol', 'Varselet går til de voksne med emne');
select test.ok((select body ->> 'title' from test.ntfy) = 'En forelder er fjernet', 'Varselet sier at en forelder er fjernet');
select test.ok((select body ->> 'message' from test.ntfy) like 'Måne er ikke lenger forelder i Himmel. Endret av Sol.%', 'Varselet sier hvem og av hvem');
select test.ok((select body ->> 'message' not like '%@%' from test.ntfy), 'Varselet har ingen e-post');
select test.ok(not exists (select 1 from public.members where user_id = 'dddddddd-0000-0000-0000-000000000002'), 'Måne er ikke med lenger');

-- Å gjøre en forelder til barn varsler også.
delete from test.ntfy;
insert into public.allowed_emails (family_id, email, role, display_name)
  values ((select verdi from himmel where navn = 'familie'), 'mane@himmel.no', 'parent', 'Måne');
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
update public.allowed_emails set role = 'child', child_id = (select verdi from himmel where navn = 'komet') where email = 'mane@himmel.no';
update public.allowed_emails set display_name = 'Måne B' where email = 'mane@himmel.no';
reset role;
select test.logout();
select test.ok((select count(*) from test.ntfy) = 1, 'Ett varsel når en forelder blir barn, ingen når navnet endres');

-- Sol sletter hele familien. Navnet må skrives. Fra 1.12.0 står familien i sju dager, og en forelder kan angre.
delete from test.ntfy;
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
select test.throws_with($$select public.delete_family((select verdi from himmel where navn = 'familie'), 'Himmelen')$$,
  'skriv navnet', 'Sol skriver feil navn');
-- Datoen for slettingen kan bare settes av delete_family, så ingen kan få familien slettet for godt med en gang.
update public.families set deleted_at = now() - interval '30 days', deleted_by = 'Sol' where id = (select verdi from himmel where navn = 'familie');
select test.ok((select deleted_at is null and deleted_by is null from public.families where id = (select verdi from himmel where navn = 'familie')),
  'En forelder kan ikke sette datoen for slettingen selv');
select public.delete_family((select verdi from himmel where navn = 'familie'), '  himmel ');
select test.ok(not (public.claim_membership() ->> 'ok')::boolean, 'Sol er ikke med i noen familie lenger');
select test.ok((public.claim_membership() ->> 'message') like 'Familien er slettet%', 'Sol får vite at familien er slettet');
select test.ok((public.claim_membership() -> 'deleted' -> 0 ->> 'family_name') = 'Himmel', 'Sol ser familien som er slettet');
select test.ok((public.claim_membership() -> 'deleted' -> 0 ->> 'deleted_by') = 'Sol', 'Det står hvem som slettet');
select test.ok((public.claim_membership() -> 'deleted' -> 0 ->> 'purge_at')::timestamptz > now() + interval '6 days',
  'Det står når familien slettes for godt');
select test.ok((select count(*) from public.families) = 0, 'Sol ser ikke familien imens');
select test.ok((select count(*) from public.children) = 0, 'Sol ser ingen barn imens');
select test.ok((select count(*) from public.chores) = 0, 'Sol ser ingen oppgaver imens');
select test.throws($$select count(*) from public.deleted_members$$, 'Sol leser medlemskapene i slettede familier');
select test.throws($$select public.purge_deleted_families()$$, 'Sol sletter for godt');
select test.throws_with($$select public.delete_family((select verdi from himmel where navn = 'familie'), 'Himmel')$$, 'bare en forelder', 'Sol sletter familien to ganger');
select test.throws_with($$select public.create_join_code((select verdi from himmel where navn = 'familie'), 'parent')$$, 'forelder', 'Sol lager en kode i familien som er slettet');
reset role;
select test.logout();
select test.ok((select deleted_at is not null from public.families where id = (select verdi from himmel where navn = 'familie')), 'Familien står i sju dager');
select test.ok(exists (select 1 from public.children where family_id = (select verdi from himmel where navn = 'familie')), 'Barna står imens');
select test.ok(exists (select 1 from public.periods where family_id = (select verdi from himmel where navn = 'familie')), 'Ukene står imens');
select test.ok(not exists (select 1 from public.members where family_id = (select verdi from himmel where navn = 'familie')), 'Ingen er med i familien imens');
select test.ok((select count(*) from public.deleted_members where family_id = (select verdi from himmel where navn = 'familie')) = 1, 'Medlemskapet til Sol er tatt vare på');
select test.ok(not exists (select 1 from public.join_codes where family_id = (select verdi from himmel where navn = 'familie')), 'Kodene er slettet');
select test.ok((select count(*) from test.ntfy) = 1, 'Ett varsel når familien slettes');
select test.ok((select body ->> 'topic' from test.ntfy) = 'himmel-sol', 'Varselet går til de voksne med emne');
select test.ok((select body ->> 'title' from test.ntfy) = 'Familien er slettet', 'Varselet sier at familien er slettet');
select test.ok((select body ->> 'message' from test.ntfy) like 'Himmel er slettet av Sol. Alt slettes for godt om sju dager.%',
  'Varselet sier hvem som slettet og når alt er borte');

-- Måne er invitert, men var ikke med. Hun ser ikke invitasjonen og kan verken bli med eller angre.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000002');
select test.ok(jsonb_array_length(public.claim_membership() -> 'invites') = 0, 'Måne ser ikke invitasjonen til en slettet familie');
select test.ok(jsonb_array_length(public.claim_membership() -> 'deleted') = 0, 'Måne ser ikke familien som er slettet');
select test.throws_with($$select public.accept_invite((select verdi from himmel where navn = 'familie'))$$, 'fant ikke invitasjonen', 'Måne blir med i en slettet familie');
select test.throws_with($$select public.restore_family((select verdi from himmel where navn = 'familie'))$$, 'fant ikke familien', 'Måne angrer slettingen');
reset role;
select test.logout();

-- Sol angrer. Alt er som før, og de voksne får vite det.
delete from test.ntfy;
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
select test.ok((public.restore_family((select verdi from himmel where navn = 'familie')) ->> 'family_id') = (select verdi from himmel where navn = 'familie'), 'Sol angrer slettingen');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Sol er med igjen');
select test.ok(public.family_role((select verdi from himmel where navn = 'familie')) = 'parent', 'Sol er forelder igjen');
select test.ok(jsonb_array_length(public.claim_membership() -> 'deleted') = 0, 'Ingen familie står som slettet');
select test.ok((select count(*) from public.children) = 1, 'Sol ser Komet igjen');
select test.ok((select count(*) from public.chores where family_id = (select verdi from himmel where navn = 'familie')) > 0, 'Oppgavene er tilbake');
select test.throws_with($$select public.restore_family((select verdi from himmel where navn = 'familie'))$$, 'fant ikke familien', 'Sol angrer to ganger');
reset role;
select test.logout();
select test.ok((select deleted_at is null and deleted_by is null from public.families where id = (select verdi from himmel where navn = 'familie')), 'Familien er ikke merket som slettet');
select test.ok(not exists (select 1 from public.deleted_members where family_id = (select verdi from himmel where navn = 'familie')), 'Medlemskapene er flyttet tilbake');
select test.ok((select count(*) from test.ntfy) = 1, 'Ett varsel når familien hentes tilbake');
select test.ok((select body ->> 'message' from test.ntfy) like 'Himmel er hentet tilbake av Sol.%', 'Varselet sier hvem som hentet den tilbake');

-- Sol sletter igjen. Etter sju dager er det for sent å angre, og påminnelsen sletter alt for godt.
delete from test.ntfy;
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
select public.delete_family((select verdi from himmel where navn = 'familie'), 'Himmel');
reset role;
select test.logout();
select set_config('fugl.family_deletion', (select verdi from himmel where navn = 'familie'), false);
update public.families set deleted_at = now() - interval '8 days' where id = (select verdi from himmel where navn = 'familie');
select set_config('fugl.family_deletion', '', false);
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
select test.throws_with($$select public.restore_family((select verdi from himmel where navn = 'familie'))$$, 'fristen', 'Sol angrer etter sju dager');
reset role;
select test.logout();
set role service_role;
select test.login(null, 'service_role');
select test.ok(public.purge_deleted_families() = 1, 'Påminnelsen sletter familien for godt');
select test.ok(public.purge_deleted_families() = 0, 'Neste gang er det ingenting å slette');
reset role;
select test.logout();
select test.ok(not exists (select 1 from public.families where id = (select verdi from himmel where navn = 'familie')), 'Familien er slettet');
select test.ok(not exists (select 1 from public.children where family_id = (select verdi from himmel where navn = 'familie')), 'Barna er slettet');
select test.ok(not exists (select 1 from public.adults where family_id = (select verdi from himmel where navn = 'familie')), 'De voksne er slettet');
select test.ok(not exists (select 1 from public.chores where family_id = (select verdi from himmel where navn = 'familie')), 'Oppgavene er slettet');
select test.ok(not exists (select 1 from public.periods where family_id = (select verdi from himmel where navn = 'familie')), 'Ukene er slettet');
select test.ok(not exists (select 1 from public.chore_instances where family_id = (select verdi from himmel where navn = 'familie')), 'Oppgavene i ukene er slettet');
select test.ok(not exists (select 1 from public.allowed_emails where family_id = (select verdi from himmel where navn = 'familie')), 'Familielisten er slettet');
select test.ok(not exists (select 1 from public.members where family_id = (select verdi from himmel where navn = 'familie')), 'Medlemskapene er slettet');
select test.ok(not exists (select 1 from public.deleted_members where family_id = (select verdi from himmel where navn = 'familie')), 'De lagrede medlemskapene er slettet');
select test.ok(not exists (select 1 from public.join_codes where family_id = (select verdi from himmel where navn = 'familie')), 'Kodene er slettet');
select test.ok((select count(*) from test.ntfy) = 1, 'Bare varselet om slettingen, ikke ett om hver forelder');
select test.ok(exists (select 1 from public.families where id = 'f-1'), 'De andre familiene er der fortsatt');

-- Sol lager familien Sky og sletter den. Den står fortsatt etter at schema.sql er kjørt på nytt
-- (99-etter-ny-kjoring.sql). claim_membership sletter også for godt det som er eldre enn sju dager.
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
insert into himmel values ('sky', public.create_family('Sky', 'Sol', 'Sky-barn'));
insert into himmel values ('sky2', public.create_family('Sky to', 'Sol', 'Sky-barn'));
select public.delete_family((select verdi from himmel where navn = 'sky'), 'Sky');
select public.delete_family((select verdi from himmel where navn = 'sky2'), 'Sky to');
reset role;
select test.logout();
select set_config('fugl.family_deletion', (select verdi from himmel where navn = 'sky2'), false);
update public.families set deleted_at = now() - interval '8 days' where id = (select verdi from himmel where navn = 'sky2');
select set_config('fugl.family_deletion', '', false);
set role authenticated;
select test.login('dddddddd-0000-0000-0000-000000000001');
select test.ok(jsonb_array_length(public.claim_membership() -> 'deleted') = 1, 'Sol ser bare Sky, ikke den som er for gammel');
reset role;
select test.logout();
select test.ok(not exists (select 1 from public.families where id = (select verdi from himmel where navn = 'sky2')),
  'claim_membership slettet Sky to for godt');
create table if not exists test.slettet_familie as select verdi as id from himmel where navn = 'sky';
