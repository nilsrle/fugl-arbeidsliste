-- Data som en familie har lagt inn over tid: en godkjent oppgave, en utbetalt ukeslønn,
-- en slettet standardoppgave og fjernede eksempeladresser.
-- 99-etter-ny-kjoring.sql sjekker at alt står likt etter at schema.sql er kjørt på nytt.

-- Badet ble godkjent før approve_week fantes. Fra 1.13.0 kan en forelder ikke godkjenne med vanlig
-- lagring (FUGL-02), så den gamle godkjenningen legges inn uten innlogging.
update public.chore_instances
  set status = 'approved', checked = true
  where chore_id = 'bad';
select test.ok((select status from public.chore_instances where chore_id = 'bad') = 'approved', 'Badet er godkjent');

set role authenticated;
select test.login('11111111-1111-1111-1111-111111111111');

insert into public.payouts (id, period_id, child_id, amount_kr, chore_kr, bonus_kr, payer, paid, paid_at)
select 'pay-' || id || '-test', id, child_id, 145, 95, 50, 'nils', true, '2026-12-04T18:00:00Z'
from public.periods
order by start_date
limit 1;
select test.ok((select paid from public.payouts where id like 'pay-%-test'), 'Nils betaler ukeslønnen');
select test.ok((select family_id from public.payouts where id like 'pay-%-test') = 'f-1', 'Ukeslønnen hører til familien');
update public.payouts set thanks = 'Takk for at du tok badet så grundig!' where id like 'pay-%-test';
select test.ok((select thanks from public.payouts where id like 'pay-%-test') like 'Takk for%', 'Nils skriver en takk på utbetalingen');
select test.throws($$update public.payouts set thanks = repeat('x', 201) where id like 'pay-%-test'$$, 'En takk som er for lang');

update public.chores set icon = '🧽' where id = 'bad';
select test.ok((select icon from public.chores where id = 'bad') = '🧽', 'Nils velger et ikon for badet');
select test.throws($$update public.chores set icon = repeat('x', 40) where id = 'bad'$$, 'Et ikon som er for langt');

delete from public.chores where id = 'middag';
select test.ok(not exists (select 1 from public.chores where id = 'middag'), 'Nils sletter en standardoppgave');

delete from public.allowed_emails where email like 'bytt-ut-%';
select test.ok(not exists (select 1 from public.allowed_emails where email like 'bytt-ut-%'), 'Nils fjerner eksempeladressene');

reset role;
select test.logout();
