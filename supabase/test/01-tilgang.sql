-- Hvem kan lese, skrive og kalle funksjonene.
-- Nils er forelder, Fugl er barn, Fremmed står ikke i familielisten,
-- og Ubekreftet står der, men har ikke bekreftet e-posten.

insert into public.allowed_emails (email, role, display_name) values
  ('nils@test.no', 'parent', 'Nils'),
  ('fugl@test.no', 'child', 'Fugl'),
  ('ubekreftet@test.no', 'parent', 'Ubekreftet')
on conflict (email) do nothing;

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
select test.throws('select public.maintain_periods()', 'anon kaller maintain_periods');
select test.throws($$select public.child_action('maintain', '{}'::jsonb)$$, 'anon kaller child_action');
select test.throws('select public.set_my_reminder(1, 18)', 'anon endrer påminnelsen');
select test.throws('select public.claim_membership()', 'anon kaller claim_membership');
select test.throws('select public.member_role()', 'anon kaller member_role');
reset role;
select test.logout();

-- Innlogget, men ikke i familielisten.
set role authenticated;
select test.login('33333333-3333-3333-3333-333333333333');
select test.ok((public.claim_membership() ->> 'ok')::boolean = false, 'Fremmed får ingen rolle');
select test.ok(public.member_role() is null, 'Fremmed har ingen rolle');
select test.ok((select count(*) from public.chores) = 0, 'Fremmed ser ingen oppgaver');
select test.ok((select count(*) from public.allowed_emails) = 0, 'Fremmed ser ikke familielisten');
select test.ok((select count(*) from public.settings) = 0, 'Fremmed ser ikke innstillingene');
select test.throws('select public.maintain_periods()', 'Fremmed kaller maintain_periods');
select test.throws($$select public.child_action('maintain', '{}'::jsonb)$$, 'Fremmed kaller child_action');
select test.throws('select public.set_my_reminder(1, 18)', 'Fremmed endrer påminnelsen');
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
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Nils får rolle');
select test.ok(public.member_role() = 'parent', 'Nils er forelder');
select test.ok((select count(*) from public.chores) = 7, 'Nils ser oppgavene');
select test.ok((select count(*) from public.allowed_emails) >= 3, 'Nils ser familielisten');
update public.chores set amount_kr = 95 where id = 'bad';
select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Nils endrer beløpet');
update public.settings set bonus_amount = 60 where id = 1;
select test.ok((select bonus_amount from public.settings where id = 1) = 60, 'Nils endrer bonusen');
select public.maintain_periods();
select test.ok((select count(*) from public.chore_instances where status = 'open') > 0, 'Vedlikeholdet laget oppgaver for uken');
select test.throws($$select public.child_action('maintain', '{}'::jsonb)$$, 'Nils kaller barnets handlinger');
reset role;
select test.logout();

-- Barnet.
set role authenticated;
select test.login('22222222-2222-2222-2222-222222222222');
select test.ok((public.claim_membership() ->> 'ok')::boolean, 'Fugl får rolle');
select test.ok(public.member_role() = 'child', 'Fugl er barn');
select test.ok((select count(*) from public.chores) = 7, 'Fugl ser oppgavene');
select test.ok((select count(*) from public.chore_instances) > 0, 'Fugl ser ukens oppgaver');
update public.chores set amount_kr = 1000 where id = 'bad';
select test.ok((select amount_kr from public.chores where id = 'bad') = 95, 'Fugl kan ikke endre beløpet');
update public.settings set bonus_amount = 1000 where id = 1;
select test.ok((select bonus_amount from public.settings where id = 1) = 60, 'Fugl kan ikke endre bonusen');
update public.chore_instances set status = 'approved' where status <> 'approved';
select test.ok((select count(*) from public.chore_instances where status = 'approved') = 0, 'Fugl kan ikke godkjenne selv');
select test.throws($$insert into public.chores (id, title, amount_kr) values ('juks', 'Juks', 999)$$, 'Fugl lager en oppgave');
select test.throws($$insert into public.payouts (id, period_id, amount_kr, payer) values ('juks', 'x', 999, 'nils')$$, 'Fugl lager en utbetaling');
select test.throws($$insert into public.allowed_emails (email, role) values ('venn@test.no', 'parent')$$, 'Fugl legger til en forelder');
select test.throws($$insert into public.periods (id, start_date, end_date, period_index) values ('juks', '2030-01-04', '2030-01-11', 99)$$, 'Fugl lager en uke direkte');
select public.child_action('maintain', '{}'::jsonb);
select public.set_my_reminder(3, 19);
select test.ok((select fugl_reminder_weekday from public.settings where id = 1) = 3, 'Fugl velger sin egen påminnelse');
reset role;
select test.logout();

-- Påminnelsesskriptet bruker service-nøkkelen.
set role service_role;
select test.login(null, 'service_role');
select public.maintain_periods();
select test.ok((select count(*) from public.chores) = 7, 'Service-nøkkelen ser oppgavene');
reset role;
select test.logout();

-- SQL Editor i Supabase har ingen innlogging, men skal kunne kjøre vedlikeholdet.
select public.maintain_periods();
