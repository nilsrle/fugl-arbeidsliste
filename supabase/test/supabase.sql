-- Det Supabase har fra før, og som supabase/schema.sql bruker.
-- Bare for databasetestene i en vanlig Postgres. Kjøres aldri i Supabase.

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

create schema if not exists auth;

create table if not exists auth.users (
  id uuid primary key,
  email text,
  email_confirmed_at timestamptz
);

-- Samme oppslag som Supabase: PostgREST legger JWT-en i request.jwt.claims.
create or replace function auth.uid() returns uuid
language sql stable as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.sub', true),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
    ), ''
  )::uuid
$$;

create or replace function auth.role() returns text
language sql stable as $$
  select nullif(
    coalesce(
      current_setting('request.jwt.claim.role', true),
      nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
    ), ''
  )::text
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    perform set_config('client_min_messages', 'error', true);
    create publication supabase_realtime;
  end if;
end $$;

-- Supabase gir anon og authenticated tilgang til alt nytt i public.
-- Uten dette ville testene ikke sett at anon kan kalle funksjonene.
-- Nyere prosjekter gir ikke service_role den samme tilgangen, så det gjør ikke testene heller.
-- Da må schema.sql selv gi påminnelsen det den trenger.
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;

-- Hjelpere for testene.
create schema if not exists test;

-- I stedet for pg_net: net.http_post lagrer det som ville blitt sendt, i test.ntfy.
create schema if not exists net;
create table if not exists test.ntfy (
  id bigserial primary key,
  url text not null,
  body jsonb not null
);
create or replace function net.http_post(
  url text,
  body jsonb default '{}'::jsonb,
  params jsonb default '{}'::jsonb,
  headers jsonb default '{}'::jsonb,
  timeout_milliseconds integer default 5000
) returns bigint
language sql as $$
  insert into test.ntfy (url, body) values (url, body) returning id
$$;

create or replace function test.ok(condition boolean, label text) returns void
language plpgsql as $$
begin
  if condition is not true then
    raise exception 'TEST FEILET: %', label;
  end if;
end $$;

create or replace function test.throws(statement text, label text) returns void
language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    return;
  end;
  raise exception 'TEST FEILET: % skulle ha blitt avvist', label;
end $$;

-- Som throws, men feilmeldingen må også inneholde teksten.
create or replace function test.throws_with(statement text, message text, label text) returns void
language plpgsql as $$
declare
  got text;
begin
  begin
    execute statement;
  exception when others then
    got := sqlerrm;
  end;
  if got is null then
    raise exception 'TEST FEILET: % skulle ha blitt avvist', label;
  end if;
  if position(message in got) = 0 then
    raise exception 'TEST FEILET: % ga «%», ventet «%»', label, got, message;
  end if;
end $$;

-- Logger inn som en bruker, slik PostgREST gjør. Kall «set role» før dette.
create or replace function test.login(uid uuid, jwt_role text default 'authenticated') returns void
language sql as $$
  select set_config(
    'request.jwt.claims',
    jsonb_strip_nulls(jsonb_build_object('sub', uid, 'role', jwt_role))::text,
    false
  )
$$;

create or replace function test.logout() returns void
language sql as $$
  select set_config('request.jwt.claims', '', false)
$$;

-- Fra 1.11.0 blir ingen med i en familie av seg selv. Den som er logget inn, godtar alle invitasjonene sine.
create or replace function test.accept_invites() returns void
language plpgsql as $$
declare
  invite jsonb;
begin
  for invite in select jsonb_array_elements(public.claim_membership() -> 'invites') loop
    perform public.accept_invite(invite ->> 'family_id');
  end loop;
end $$;

grant usage on schema test to anon, authenticated, service_role;
grant execute on all functions in schema test to anon, authenticated, service_role;
