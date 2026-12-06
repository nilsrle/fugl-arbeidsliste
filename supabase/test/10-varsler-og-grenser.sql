-- Varsler fra databasen og grenser mot misbruk (1.9.0). Familien Vik (f-6) har barnet Lea og de
-- voksne Mor, Far og Bestefar. Bestefar har ikke noe emne. I testene lagrer net.http_post det som ville
-- blitt sendt, i test.ntfy (supabase/test/supabase.sql). Lea har sin egen uke som starter i dag.

create temporary table idag as select (now() at time zone 'Europe/Oslo')::date as d;
grant select on idag to authenticated;
delete from test.ntfy;

-- Som formatKr og formatRange i js/logic.js.
select test.ok(public.format_kr(80) = '80 kr', 'format_kr uten tusenskille');
select test.ok(public.format_kr(1250) = '1' || chr(160) || '250 kr', 'format_kr med tusenskille');
select test.ok(public.format_kr(1000000) = '1' || chr(160) || '000' || chr(160) || '000 kr', 'format_kr med to tusenskiller');
select test.ok(public.format_range('2026-12-11', '2026-12-18') = '11.–18. desember', 'format_range i samme måned');
select test.ok(public.format_range('2026-11-27', '2026-12-04') = '27. november – 4. desember', 'format_range over to måneder');
select test.ok(public.format_range('2026-12-28', '2027-01-04') = '28. desember 2026 – 4. januar 2027', 'format_range over nyttår');
select test.ok((select notify from public.schema_version), 'Databasen kan sende varsler når net.http_post finnes');

insert into public.families (id, name) values ('f-6', 'Familien Vik');
insert into public.adults (family_id, id, name, ntfy_topic, position) values
  ('f-6', 'mor', 'Mor', 'vik-mor', 0),
  ('f-6', 'far', 'Far', 'vik-far', 1),
  ('f-6', 'bestefar', 'Bestefar', '', 2);
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days)
  select 'lea', 'f-6', 'Lea', 0, d, 7, 6 from idag;
insert into public.chores (id, family_id, child_id, title, amount_kr, position) values
  ('vik-klaer-a', 'f-6', 'lea', 'Brett klær', 40, 0),
  ('vik-klaer-b', 'f-6', 'lea', 'Brett klær', 1250, 1),
  ('vik-bil', 'f-6', 'lea', 'Vask bilen', 50, 2);
insert into public.allowed_emails (family_id, email, role, display_name, child_id) values
  ('f-6', 'far@vik.no', 'parent', 'Far', null),
  ('f-6', 'lea@vik.no', 'child', 'Lea', 'lea');
insert into auth.users (id, email, email_confirmed_at) values
  ('bbbbbbbb-0000-0000-0000-000000000006', 'lea@vik.no', now()),
  ('bbbbbbbb-0000-0000-0000-000000000016', 'far@vik.no', now());

-- Ingen innlogget kan sende varsler med databasen, heller ikke anon.
set role anon;
select test.login(null, 'anon');
select test.throws($$select public.send_ntfy(array['vik-mor'], 'Juks', 'Juks', '')$$, 'anon kaller send_ntfy');
reset role;
select test.logout();

-- Lea sender inn uken. Varselet går til de voksne med emne, fra databasen.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000006');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Lea får rolle');
select public.child_action('maintain', '{}'::jsonb);
select test.ok((select count(*) from public.adults) = 0, 'Lea ser ikke de voksne og emnene deres');
select test.throws($$select public.send_ntfy(array['vik-mor'], 'Juks', 'Juks', '')$$, 'Lea kaller send_ntfy');
select test.throws($$select public.notify_adults('lea', 'Juks', 'Juks', '')$$, 'Lea kaller notify_adults');
select test.throws($$select public.format_kr(1)$$, 'Lea kaller format_kr');
select test.throws($$select public.format_range(current_date, current_date)$$, 'Lea kaller format_range');
-- En innsending som avvises, sender ikke noe varsel.
select test.throws_with($$select public.child_action('submit_week', jsonb_build_object('period_id', (select 'lea_' || d from idag)))$$,
  'huk av', 'Lea sender inn uten å ha huket av');
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select 'i-lea_' || d || '-vik-klaer-b' from idag), 'checked', true));
select public.child_action('set_checked', jsonb_build_object(
  'instance_id', (select 'i-lea_' || d || '-vik-bil' from idag), 'checked', true));
select public.child_action('submit_week', jsonb_build_object('period_id', (select 'lea_' || d from idag)));
reset role;
select test.logout();

select test.ok((select array_agg(body->>'topic' order by body->>'topic') from test.ntfy) = array['vik-far', 'vik-mor'],
  'Innsendingen varsler de to voksne med emne, én gang');
select test.ok((select bool_and(url = 'https://ntfy.sh/') from test.ntfy), 'Varselet går til ntfy.sh');
select test.ok((select body->>'title' from test.ntfy where body->>'topic' = 'vik-mor') = 'Venter på godkjenning', 'Tittelen er som før');
select test.ok((select body->'tags' from test.ntfy where body->>'topic' = 'vik-mor') = '["hatched_chick"]'::jsonb, 'Merket er som før');
select test.ok(
  (select body->>'message' from test.ntfy where body->>'topic' = 'vik-mor')
    = 'Lea har sendt inn uken ' || (select public.format_range(start_date, end_date) from public.periods where child_id = 'lea') || '.'
      || E'\n\nBrett klær (2/2) (1' || chr(160) || E'250 kr)\nVask bilen (50 kr)'
      || E'\n\nIkke gjort, og gir ikke penger:\nBrett klær (1/2)',
  'Varselet har oppgavene, beløpene og det som ikke ble gjort');
delete from test.ntfy;

-- Lea sender et anbud, og svarer ja og nei på motbud.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000006');
select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Hylla', 'problem', 'Hylla henger skjevt.', 'solution', 'Skru den fast.', 'price_kr', 80));
select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Gjerdet', 'problem', 'Gjerdet er grått.', 'solution', 'Male det.', 'price_kr', 300));
reset role;
select test.logout();
select test.ok((select count(*) from test.ntfy where body->>'title' = 'Nytt anbud fra Lea') = 4, 'To anbud varsler to voksne hver');
select test.ok(
  (select body->>'message' from test.ntfy where body->>'topic' = 'vik-far' and body->>'message' like 'Hylla%')
    = E'Hylla: 80 kr\n\nProblemet: Hylla henger skjevt.\nLøsningen: Skru den fast.\n\nSvar under Godkjenn.',
  'Anbudet står i varselet');
select test.ok((select body->'tags' from test.ntfy limit 1) = '["bulb"]'::jsonb, 'Anbudet har lyspære');
delete from test.ntfy;

update public.missions set status = 'countered', offer_kr = 60, decided_at = now() where child_id = 'lea' and title = 'Hylla';
update public.missions set status = 'countered', offer_kr = 200, decided_at = now() where child_id = 'lea' and title = 'Gjerdet';
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000006');
select public.child_action('answer_offer', jsonb_build_object(
  'mission_id', (select id from public.missions where title = 'Hylla'), 'accept', true));
select public.child_action('answer_offer', jsonb_build_object(
  'mission_id', (select id from public.missions where title = 'Gjerdet'), 'accept', false));
reset role;
select test.logout();
select test.ok(
  (select body->>'message' from test.ntfy where body->>'topic' = 'vik-mor' and body->>'title' = 'Lea sa ja til motbudet') = 'Hylla: 60 kr.',
  'Ja til motbudet varsler med beløpet');
select test.ok(
  (select body->>'message' from test.ntfy where body->>'topic' = 'vik-mor' and body->>'title' = 'Lea sa nei takk til motbudet')
    = 'Gjerdet. Anbudet er trukket.',
  'Nei takk varsler også');
select test.ok((select count(*) from test.ntfy) = 4, 'To svar varsler to voksne hver');
delete from test.ntfy;

-- Feiler sendingen, går barnets handling likevel gjennom.
create or replace function net.http_post(
  url text, body jsonb default '{}'::jsonb, params jsonb default '{}'::jsonb,
  headers jsonb default '{}'::jsonb, timeout_milliseconds integer default 5000
) returns bigint
language plpgsql as $$
begin
  raise exception 'ntfy.sh svarer ikke';
end $$;
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000006');
select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Sykkelen', 'problem', 'Kjedet hopper av.', 'solution', 'Stramme kjedet.', 'price_kr', 40));
reset role;
select test.logout();
select test.ok(exists (select 1 from public.missions where child_id = 'lea' and title = 'Sykkelen'), 'Anbudet er lagret selv om varselet feilet');
create or replace function net.http_post(
  url text, body jsonb default '{}'::jsonb, params jsonb default '{}'::jsonb,
  headers jsonb default '{}'::jsonb, timeout_milliseconds integer default 5000
) returns bigint
language sql as $$
  insert into test.ntfy (url, body) values (url, body) returning id
$$;

-- Uten pg_net sendes ingenting, og handlingen går gjennom.
alter function net.http_post(text, jsonb, jsonb, jsonb, integer) rename to http_post_borte;
select test.ok(public.send_ntfy(array['vik-mor'], 'Test', 'Test', '') = 0, 'Uten pg_net sendes ingenting');
alter function net.http_post_borte(text, jsonb, jsonb, jsonb, integer) rename to http_post;
select test.ok(public.send_ntfy(array['vik-mor', ' vik-mor ', '', null], 'Test', 'Test', 'a,b') = 1, 'Samme emne får ett varsel');
select test.ok((select body->'tags' from test.ntfy) = '["a", "b"]'::jsonb, 'Merkene blir en liste');
delete from test.ntfy;

-- Grenser per døgn: 20 anbud og 20 sparemål. Lea trekker hvert anbud, så hun har under 5 som venter.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000006');
select public.child_action('withdraw_mission', jsonb_build_object('mission_id', (select id from public.missions where title = 'Sykkelen')));
do $$
declare
  n int;
  made int := (select count(*) from public.missions where child_id = 'lea');
begin
  for n in made + 1 .. 20 loop
    perform public.child_action('propose_mission', jsonb_build_object(
      'title', 'Anbud ' || n, 'problem', 'p', 'solution', 's', 'price_kr', 10));
    perform public.child_action('withdraw_mission', jsonb_build_object(
      'mission_id', (select id from public.missions where child_id = 'lea' and title = 'Anbud ' || n)));
  end loop;
  for n in 1 .. 20 loop
    perform public.child_action('set_goal', jsonb_build_object('title', 'Mål ' || n, 'target_kr', 100));
    perform public.child_action('end_goal', '{}'::jsonb);
  end loop;
end $$;
select test.throws_with($$select public.child_action('propose_mission', jsonb_build_object(
  'title', 'Ett til', 'problem', 'p', 'solution', 's', 'price_kr', 10))$$,
  'det siste døgnet', 'Anbud nummer 21 samme døgn');
select test.throws_with($$select public.child_action('set_goal', jsonb_build_object('title', 'Ett til', 'target_kr', 100))$$,
  'det siste døgnet', 'Sparemål nummer 21 samme døgn');
reset role;
select test.logout();

-- Forelderen ser emnene. Store rader og for mange rader avvises.
set role authenticated;
select test.login('bbbbbbbb-0000-0000-0000-000000000016');
select test.accept_invites();
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Far får rolle');
select test.ok((select array_agg(ntfy_topic order by position) from public.adults) = array['vik-mor', 'vik-far', ''], 'Far ser emnene til de voksne');
select test.throws($$select public.send_ntfy(array['vik-mor'], 'Juks', 'Juks', '')$$, 'Far kaller send_ntfy');
select test.throws_with($$insert into public.chores (id, family_id, child_id, title, amount_kr) values ('vik-lang', 'f-6', 'lea', repeat('a', 201), 10)$$,
  'chores_size_check', 'En oppgave med for langt navn');
select test.throws_with($$insert into public.chores (id, family_id, child_id, title, amount_kr, instructions) values ('vik-lang', 'f-6', 'lea', 'Lang', 10, repeat('a', 10001))$$,
  'chores_size_check', 'En oppgave med for lang forklaring');
select test.throws_with($$insert into public.chores (id, family_id, child_id, title, amount_kr, instruction_image) values ('vik-lang', 'f-6', 'lea', 'Bilde', 10, repeat('a', 400001))$$,
  'chores_size_check', 'En oppgave med for stort bilde');
select test.throws_with($$insert into public.chores (id, family_id, child_id, title, amount_kr, done_criteria)
  select 'vik-lang', 'f-6', 'lea', 'Punkter', 10, jsonb_agg('punkt ' || n) from generate_series(1, 31) n$$,
  'chores_size_check', 'En oppgave med 31 punkter');
select test.throws_with($$update public.chore_instances set review_note = repeat('a', 2001) where child_id = 'lea'$$,
  'chore_instances_size_check', 'En beskjed som er for lang');
select test.throws_with($$update public.periods set feedback = repeat('a', 2001) where child_id = 'lea'$$,
  'periods_size_check', 'En tilbakemelding som er for lang');
select test.throws_with($$update public.children set name = repeat('a', 61) where id = 'lea'$$,
  'children_size_check', 'Et barn med for langt navn');
-- DATA-05: oppholdet må være kortere enn syklusen, ellers kan to uker være åpne samtidig.
select test.throws_with($$update public.children set stay_days = cycle_days where id = 'lea'$$,
  'children_stay_check', 'Et barn som er hos dere hele syklusen');
select test.throws_with($$update public.children set cycle_days = 2, stay_days = 5 where id = 'lea'$$,
  'children_stay_check', 'Et opphold som er lengre enn syklusen');
select test.throws_with($$insert into public.duties (id, family_id, title) values ('vik-lang', 'f-6', repeat('a', 201))$$,
  'duties_size_check', 'En plikt med for langt navn');
select test.throws_with($$insert into public.allowed_emails (family_id, email, role, display_name) values ('f-6', 'lang@vik.no', 'parent', repeat('a', 81))$$,
  'allowed_emails_size_check', 'En konto med for langt navn');
select test.throws_with($$update public.families set ntfy_mor = repeat('a', 201) where id = 'f-6'$$,
  'families_size_check', 'Et gammelt emne som er for langt');
insert into public.chores (id, family_id, child_id, title, amount_kr, instructions)
  values ('vik-lang', 'f-6', 'lea', repeat('a', 200), 10, repeat('a', 10000));
select test.ok(exists (select 1 from public.chores where id = 'vik-lang'), 'En oppgave akkurat innenfor grensen lagres');
delete from public.chores where id = 'vik-lang';

-- Antall per familie.
insert into public.duties (id, family_id, title) select 'vik-plikt-' || n, 'f-6', 'Plikt ' || n from generate_series(1, 50) n;
select test.throws_with($$insert into public.duties (id, family_id, title) values ('vik-plikt-51', 'f-6', 'En til')$$,
  'høyst 50 hverdagsplikter', 'Plikt nummer 51');
insert into public.duties (id, family_id, title) values ('vik-plikt-1', 'f-6', 'Ny tittel')
  on conflict (id) do update set title = excluded.title;
select test.ok((select title from public.duties where id = 'vik-plikt-1') = 'Ny tittel', 'En plikt som finnes, kan lagres når grensen er nådd');
select test.throws_with($$insert into public.duties (id, family_id, title) select 'vik-ny-' || n, 'f-6', 'Ny' from generate_series(1, 2) n$$,
  'høyst 50 hverdagsplikter', 'Flere nye plikter i én lagring');
delete from public.duties where family_id = 'f-6';

insert into public.chores (id, family_id, child_id, title, amount_kr)
  select 'vik-oppgave-' || n, 'f-6', 'lea', 'Oppgave ' || n, 10 from generate_series(4, 200) n;
select test.throws_with($$insert into public.chores (id, family_id, child_id, title, amount_kr) values ('vik-oppgave-201', 'f-6', 'lea', 'En til', 10)$$,
  'høyst 200 oppgaver', 'Oppgave nummer 201');
delete from public.chores where id like 'vik-oppgave-%';

insert into public.adults (family_id, id, name, position) select 'f-6', 'voksen-' || n, 'Voksen ' || n, n from generate_series(4, 6) n;
select test.throws_with($$insert into public.adults (family_id, id, name, position) values ('f-6', 'voksen-7', 'Voksen 7', 7)$$,
  'høyst 6 voksne', 'Voksen nummer 7');
delete from public.adults where family_id = 'f-6' and id like 'voksen-%';

insert into public.allowed_emails (family_id, email, role, display_name)
  select 'f-6', 'konto' || n || '@vik.no', 'parent', 'Konto ' || n from generate_series(3, 30) n;
select test.throws_with($$insert into public.allowed_emails (family_id, email, role) values ('f-6', 'konto31@vik.no', 'parent')$$,
  'høyst 30 kontoer', 'Konto nummer 31');
delete from public.allowed_emails where family_id = 'f-6' and email like 'konto%';

insert into public.children (id, family_id, name, position, anchor_date)
  select 'vik-barn-' || n, 'f-6', 'Barn ' || n, n, '2099-01-01' from generate_series(2, 12) n;
select test.throws_with($$insert into public.children (id, family_id, name, position) values ('vik-barn-13', 'f-6', 'Barn 13', 13)$$,
  'høyst 12 barn', 'Barn nummer 13');
reset role;
select test.logout();
delete from public.children where id like 'vik-barn-%';

-- Grensene gjelder én familie. Familien Mamma og Nils kan fortsatt legge til.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
insert into public.duties (id, family_id, title) values ('f1-ekstra', 'f-1', 'Ekstra');
select test.ok(exists (select 1 from public.duties where id = 'f1-ekstra'), 'En annen familie er ikke berørt');
delete from public.duties where id = 'f1-ekstra';
reset role;
select test.logout();
