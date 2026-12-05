-- Ukeslutt med og uten valget «Ved ukeslutt: send inn det som er huket av» (families.auto_submit).
-- Familien Lund (f-3) har valget på, familien Dal (f-4) har det av. Begge barna har en uke som
-- sluttet i går, med én oppgave huket av og ferdig, én huket av der et punkt mangler, og én som
-- ikke er huket av. js/logic.test.js tester den samme regelen i appen.

create temporary table uke as
  select (now() at time zone 'Europe/Oslo')::date - 7 as fra,
         (now() at time zone 'Europe/Oslo')::date - 1 as til;

select test.ok(not (select auto_submit from public.families where id = 'f-2'), 'Valget er av som standard');

-- Startdatoen er langt frem, så vedlikeholdet lager ingen ny uke. Uken som er over, legges inn her.
insert into public.families (id, name, auto_submit) values
  ('f-3', 'Familien Lund', true),
  ('f-4', 'Familien Dal', false);
insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days) values
  ('lise', 'f-3', 'Lise', 0, '2099-01-01', 7, 6),
  ('tor', 'f-4', 'Tor', 0, '2099-01-01', 7, 6);
insert into public.periods (id, family_id, child_id, start_date, end_date, period_index, menu_created)
  select b.child || '_' || uke.fra, b.family, b.child, uke.fra, uke.til, 0, true
  from uke, (values ('lise', 'f-3'), ('tor', 'f-4')) as b(child, family);
insert into public.chore_instances (
  id, period_id, child_id, chore_id, origin_period_id, title, amount_kr, done_criteria, criteria_done, status, checked
)
  select 'i-' || p.id || '-' || o.chore, p.id, p.child_id, o.chore, p.id, o.title, o.kr, o.need::jsonb, o.done::jsonb, 'open', o.checked
  from public.periods p
  cross join (values
    ('ferdig', 'Støvsug rommet', 40, '["Under sengen"]', '["Under sengen"]', true),
    ('halv', 'Vask bilen', 50, '["Felgene", "Vinduene"]', '["Felgene"]', true),
    ('glemt', 'Bær ut papiret', 20, '[]', '[]', false)
  ) as o(chore, title, kr, need, done, checked)
  where p.child_id in ('lise', 'tor');

select public.maintain_periods();

-- Lund: det som er huket av og ferdig, sendes inn på ukens siste dag.
select test.ok((select status from public.chore_instances where child_id = 'lise' and chore_id = 'ferdig') = 'pending',
  'Lise: det som er huket av, sendes inn ved ukeslutt');
select test.ok((select submitted_on from public.chore_instances, uke where child_id = 'lise' and chore_id = 'ferdig') = (select til from uke),
  'Lise: innsendingen får ukens siste dag');
select test.ok((select checked from public.chore_instances where child_id = 'lise' and chore_id = 'ferdig'),
  'Lise: oppgaven er fortsatt huket av');
select test.ok((select status from public.chore_instances where child_id = 'lise' and chore_id = 'halv') = 'missed',
  'Lise: en oppgave der et punkt mangler, sendes ikke inn');
select test.ok((select criteria_done from public.chore_instances where child_id = 'lise' and chore_id = 'halv') = '[]'::jsonb,
  'Lise: punktene på det som ikke ble sendt inn, nullstilles');
select test.ok((select status from public.chore_instances where child_id = 'lise' and chore_id = 'glemt') = 'missed',
  'Lise: det som ikke er huket av, er ikke gjort');
select test.ok((select closed and requirements_frozen from public.periods where child_id = 'lise'), 'Lise: uken er stengt');

-- Dal: dagens regel. Hele uken stenges, også det som er huket av.
select test.ok((select count(*) from public.chore_instances where child_id = 'tor' and status = 'missed') = 3,
  'Tor: uten valget blir alt i uken ikke gjort');
select test.ok(not exists (select 1 from public.chore_instances where child_id = 'tor' and checked),
  'Tor: ingenting står huket av');
select test.ok((select closed from public.periods where child_id = 'tor'), 'Tor: uken er stengt');

-- En ny kjøring endrer ingenting.
select public.maintain_periods();
select test.ok((select status from public.chore_instances where child_id = 'lise' and chore_id = 'ferdig') = 'pending',
  'Lise: innsendingen står etter neste vedlikehold');

-- Bare en forelder kan slå valget av og på.
set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');
update public.families set auto_submit = true where id = 'f-1';
select test.ok((select auto_submit from public.families where id = 'f-1'), 'Nils slår på innsending ved ukeslutt');
reset role;
select test.logout();

set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
update public.families set auto_submit = false where id = 'f-1';
reset role;
select test.logout();
select test.ok((select auto_submit from public.families where id = 'f-1'), 'Fugl kan ikke slå av valget');
