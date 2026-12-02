-- Kjør i Supabase → SQL Editor. Der er du database-eier, ikke den innloggede Google-brukeren.
-- auth.uid() er derfor tom, og member_role() svarer ikke for Nils her.
-- Sammenlign e-postene selv. Google-adressen må finnes i allowed_emails med rollen parent,
-- og members må ha samme e-post og rolle. Små og store bokstaver skal være like.

select id, email, email_confirmed_at is not null as bekreftet, created_at
from auth.users
order by created_at;

select email, role, display_name
from public.allowed_emails
order by email;

select user_id, email, role, display_name
from public.members
order by email;

select
  coalesce(m.email, a.email) as epost,
  m.role as medlem_rolle,
  a.role as familie_rolle,
  (m.user_id is not null) as har_medlemsrad,
  (a.email is not null) as star_i_familielisten
from public.members m
full outer join public.allowed_emails a on lower(a.email) = lower(m.email)
order by epost;

select id, title, amount_kr, position
from public.chores
order by position;
