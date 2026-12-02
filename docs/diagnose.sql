-- Kjør i Supabase → SQL Editor som postgres (database-eier).
-- auth.uid() er tom her, så member_role() sier ingenting om Nils.
-- Appen viser forelder når members.role er parent.
-- Skriving krever at member_role() finner members.user_id = auth.uid()
-- og kobler members.email til allowed_emails. Stemmer ikke e-posten, oppdateres 0 rader.

select
  u.id as auth_user_id,
  u.email as auth_email,
  length(u.email) as auth_lengde,
  u.email_confirmed_at is not null as bekreftet,
  m.user_id as member_user_id,
  m.email as member_email,
  length(m.email) as member_lengde,
  a.email as allowed_email,
  length(a.email) as allowed_lengde,
  (u.id = m.user_id) as user_id_er_lik,
  (m.email = a.email) as epost_er_helt_lik,
  (lower(m.email) = lower(a.email)) as epost_er_lik_uten_store_bokstaver,
  m.role as member_rolle,
  a.role as allowed_rolle
from auth.users u
left join public.members m on m.user_id = u.id
left join public.allowed_emails a on lower(a.email) = lower(u.email)
order by u.created_at;

select id, title, amount_kr, position
from public.chores
order by position;

select polname, polcmd, pg_get_expr(polqual, polrelid) as using_uttrykk, pg_get_expr(polwithcheck, polrelid) as check_uttrykk
from pg_policy
join pg_class on pg_class.oid = pg_policy.polrelid
where pg_class.relname = 'chores';

select tgname, pg_get_triggerdef(t.oid) as definisjon
from pg_trigger t
where t.tgrelid = 'public.chores'::regclass
  and not t.tgisinternal;
