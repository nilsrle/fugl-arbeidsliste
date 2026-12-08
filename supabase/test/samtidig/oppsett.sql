-- To telefoner som lagrer samtidig (FUGL-02). Kjøres av scripts/test-db.sh etter 13-tilbakesending.sql,
-- med familien Fjell derfra. To nye uker der to oppgaver venter. Forsøkene ligger i en vanlig tabell,
-- fordi hver fil har sin egen tilkobling.
insert into public.periods (id, family_id, child_id, start_date, end_date, period_index, menu_created, closed, payer_override) values
  ('tiril_2099-01-08', 'f-7', 'tiril', '2099-01-08', '2099-01-14', 2, true, true, 'anne'),
  ('tiril_2099-01-15', 'f-7', 'tiril', '2099-01-15', '2099-01-21', 3, true, true, 'bjorn');
insert into public.chore_instances (
  id, period_id, child_id, chore_id, origin_period_id, title, amount_kr, status, checked, submitted_on
)
  select 'i-' || o.period || '-' || o.chore, o.period, 'tiril', o.chore, o.period, o.title, o.kr, 'pending', true, o.sent
  from (values
    ('tiril_2099-01-08', 't-rydde', 'Rydd rommet', 40, date '2099-01-10'),
    ('tiril_2099-01-08', 't-oppvask', 'Ta oppvasken', 30, date '2099-01-10'),
    ('tiril_2099-01-15', 't-rydde', 'Rydd rommet', 40, date '2099-01-17'),
    ('tiril_2099-01-15', 't-oppvask', 'Ta oppvasken', 30, date '2099-01-17')
  ) as o(period, chore, title, kr, sent);

drop table if exists test.samtidig;
create table test.samtidig (navn text primary key, payout jsonb, ids text[]);
grant select on test.samtidig to authenticated;
insert into test.samtidig values
  ('uke 8',
   '{"id": "pay-tiril_2099-01-08-a1", "period_id": "tiril_2099-01-08", "amount_kr": 70, "bonus_kr": 0, "chore_kr": 70, "payer": "anne"}',
   array['i-tiril_2099-01-08-t-rydde', 'i-tiril_2099-01-08-t-oppvask']),
  ('uke 15',
   '{"id": "pay-tiril_2099-01-15-a1", "period_id": "tiril_2099-01-15", "amount_kr": 70, "bonus_kr": 0, "chore_kr": 70, "payer": "bjorn"}',
   array['i-tiril_2099-01-15-t-rydde', 'i-tiril_2099-01-15-t-oppvask']);
