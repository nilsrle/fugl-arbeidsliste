-- Data slik en familie hadde det i versjon 1.0.12, før det fantes flere barn.
-- Ukene har en ren dato som id, og alt hører til det ene barnet.

update public.settings set
  anchor_date = '2026-11-27',
  bonus_amount = 70,
  bonus_chores = 2,
  payer_mode = 'alternate_mor',
  fugl_reminder_weekday = 4,
  fugl_reminder_hour = 19,
  ntfy_fugl = 'fugl-emne',
  ntfy_nils = 'nils-emne'
where id = 1;

insert into public.allowed_emails (email, role, display_name) values
  ('nils@gammel.no', 'parent', 'Nils'),
  ('fugl@gammel.no', 'child', 'Fugl');

insert into public.duties (id, title, position) values ('seng', 'Re opp sengen', 0);

insert into public.periods (id, start_date, end_date, period_index, closed, requirements_frozen, bonus_awarded) values
  ('2026-11-27', '2026-11-27', '2026-12-04', 0, true, true, true),
  ('2026-12-11', '2026-12-11', '2026-12-18', 1, false, false, false);

insert into public.chore_instances (id, period_id, chore_id, origin_period_id, title, amount_kr, status, checked, eget_omrade) values
  ('i-2026-11-27-bad', '2026-11-27', 'bad', '2026-11-27', 'Vask badet oppe', 80, 'approved', true, false),
  ('i-2026-11-27-gang', '2026-11-27', 'gang', '2026-11-27', 'Vask og rydd skogangen', 70, 'missed', false, false),
  ('i-2026-11-27-klaer-1', '2026-12-11', 'klaer-1', '2026-11-27', 'Brett klær', 40, 'open', false, true);

insert into public.payouts (id, period_id, amount_kr, chore_kr, bonus_kr, payer, paid, paid_at) values
  ('p-2026-11-27', '2026-11-27', 150, 80, 70, 'mor', true, '2026-12-04T18:00:00Z');

insert into public.duty_checks (id, duty_id, day, done) values ('seng|2026-12-01', 'seng', '2026-12-01', true);
insert into public.reminder_log (day) values ('2026-12-01');

-- Kontoene som var logget inn. Den siste står ikke lenger i familielisten.
insert into auth.users (id, email, email_confirmed_at) values
  ('a1111111-1111-1111-1111-111111111111', 'nils@gammel.no', now()),
  ('a2222222-2222-2222-2222-222222222222', 'fugl@gammel.no', now()),
  ('a3333333-3333-3333-3333-333333333333', 'borte@gammel.no', now());
insert into public.members (user_id, email, role, display_name) values
  ('a1111111-1111-1111-1111-111111111111', 'nils@gammel.no', 'parent', 'Nils'),
  ('a2222222-2222-2222-2222-222222222222', 'fugl@gammel.no', 'child', 'Fugl'),
  ('a3333333-3333-3333-3333-333333333333', 'borte@gammel.no', 'parent', 'Borte')
on conflict (user_id) do nothing;
