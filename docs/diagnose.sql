-- Kjør i Supabase → SQL Editor som postgres (database-eier).
-- auth.uid() er tom her, så family_role() og member_role() sier ingenting om Nils.
-- Appen viser forelder når members.role er parent i familien som er åpen.
-- Skriving krever en rad i members med user_id = auth.uid(), samme family_id som raden
-- og rollen parent. Mangler den, oppdateres 0 rader.

-- Familiene og hvor mange barn og kontoer hver har.
select
  f.id as familie,
  f.name as navn,
  (select count(*) from public.children c where c.family_id = f.id) as barn,
  (select count(*) from public.members m where m.family_id = f.id) as medlemmer,
  (select count(*) from public.allowed_emails a where a.family_id = f.id) as i_familielisten
from public.families f
order by f.id;

-- Hver innlogget konto, familiene den er med i, og om e-posten står i familielisten der.
select
  u.id as auth_user_id,
  u.email as auth_email,
  length(u.email) as auth_lengde,
  u.email_confirmed_at is not null as bekreftet,
  m.family_id as familie,
  m.user_id as member_user_id,
  m.email as member_email,
  m.via as medlem_via,
  a.email as allowed_email,
  length(a.email) as allowed_lengde,
  (u.id = m.user_id) as user_id_er_lik,
  (m.email = a.email) as epost_er_helt_lik,
  (lower(m.email) = lower(a.email)) as epost_er_lik_uten_store_bokstaver,
  m.role as member_rolle,
  a.role as allowed_rolle,
  m.child_id as member_barn,
  a.child_id as allowed_barn
from auth.users u
left join public.members m on m.user_id = u.id
left join public.allowed_emails a on a.family_id = m.family_id and lower(a.email) = lower(u.email)
order by u.created_at, m.family_id;

-- E-poster i familielisten som ingen har logget inn med ennå.
select a.family_id as familie, a.email, a.role, a.child_id
from public.allowed_emails a
where not exists (
  select 1 from public.members m where m.family_id = a.family_id and lower(m.email) = lower(a.email)
)
order by a.family_id, a.email;

select family_id as familie, id, title, amount_kr, position
from public.chores
order by family_id, position;

select polname, polcmd, pg_get_expr(polqual, polrelid) as using_uttrykk, pg_get_expr(polwithcheck, polrelid) as check_uttrykk
from pg_policy
join pg_class on pg_class.oid = pg_policy.polrelid
where pg_class.relname = 'chores';

select tgname, pg_get_triggerdef(t.oid) as definisjon
from pg_trigger t
where t.tgrelid = 'public.chores'::regclass
  and not t.tgisinternal;

-- Fra 1.9.0: varslene fra databasen. notify er false når pg_net mangler. Da får de voksne ikke
-- varsel når barnet sender inn uken eller et anbud. Slå på pg_net under Database → Extensions.
select version, notify, updated_at from public.schema_version;
select to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is not null as pg_net_finnes;

-- Hvor mange som har emne, per familie. Emnene selv vises ikke.
select family_id as familie, count(*) as voksne, count(*) filter (where ntfy_topic <> '') as med_emne
from public.adults
group by family_id
order by family_id;
