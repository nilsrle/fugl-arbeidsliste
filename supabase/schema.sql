-- Fugls arbeidsliste
-- Kjør hele filen i Supabase → SQL Editor.
-- Bytt ut de tre eksempel-e-postene nederst FØR noen logger inn.
-- Du kan kjøre filen på nytt. Det som allerede finnes, blir ikke overskrevet.

create table if not exists public.allowed_emails (
  email text primary key,
  role text not null check (role in ('parent', 'child')),
  display_name text not null default ''
);

create table if not exists public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  role text not null check (role in ('parent', 'child')),
  display_name text not null default ''
);

create table if not exists public.settings (
  id int primary key default 1 check (id = 1),
  anchor_date date not null default '2026-12-11',
  cycle_days int not null default 14,
  stay_days int not null default 7,
  bonus_amount int not null default 50,
  bonus_chores int not null default 3,
  payer_mode text not null default 'nils',
  reminder_weekday int not null default 2,
  reminder_hour int not null default 18,
  fugl_reminder_weekday int,
  fugl_reminder_hour int,
  ntfy_nils text not null default '',
  ntfy_mor text not null default '',
  ntfy_fugl text not null default ''
);

create table if not exists public.chores (
  id text primary key,
  title text not null,
  amount_kr int not null check (amount_kr >= 0),
  position int not null default 0,
  active boolean not null default true,
  done_criteria jsonb not null default '[]'::jsonb,
  instructions text not null default '',
  instruction_image text,
  eget_omrade boolean not null default false,
  choice_group text,
  choice_pick int
);

create table if not exists public.duties (
  id text primary key,
  title text not null,
  position int not null default 0,
  active boolean not null default true
);

create table if not exists public.periods (
  id text primary key,
  start_date date not null,
  end_date date not null,
  period_index int not null,
  payer_override text,
  bonus_awarded boolean not null default false,
  feedback text,
  picks jsonb not null default '{}'::jsonb,
  requirements jsonb not null default '{"fixedIds":[],"groups":[]}'::jsonb,
  requirements_frozen boolean not null default false,
  menu_created boolean not null default false,
  closed boolean not null default false
);

create table if not exists public.chore_instances (
  id text primary key,
  period_id text not null references public.periods (id) on delete cascade,
  chore_id text,
  origin_period_id text not null,
  title text not null,
  amount_kr int not null check (amount_kr >= 0),
  done_criteria jsonb not null default '[]'::jsonb,
  criteria_done jsonb not null default '[]'::jsonb,
  instructions text not null default '',
  instruction_image text,
  eget_omrade boolean not null default false,
  choice_group text,
  sort_order int not null default 0,
  status text not null check (status in ('open', 'pending', 'approved', 'missed')),
  checked boolean not null default false,
  submitted_on date,
  review_note text
);

create unique index if not exists chore_instances_one_per_period
  on public.chore_instances (period_id, chore_id);

create table if not exists public.payouts (
  id text primary key,
  period_id text not null,
  amount_kr int not null,
  bonus_kr int not null default 0,
  chore_kr int not null default 0,
  payer text not null,
  detail jsonb not null default '[]'::jsonb,
  paid boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.duty_checks (
  id text primary key,
  duty_id text not null,
  day date not null,
  done boolean not null default true
);

create table if not exists public.reminder_log (
  day date primary key
);

alter table public.allowed_emails enable row level security;
alter table public.members enable row level security;
alter table public.settings enable row level security;
alter table public.chores enable row level security;
alter table public.duties enable row level security;
alter table public.periods enable row level security;
alter table public.chore_instances enable row level security;
alter table public.payouts enable row level security;
alter table public.duty_checks enable row level security;
alter table public.reminder_log enable row level security;

create or replace function public.member_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.members where user_id = auth.uid()
$$;

create or replace function public.claim_membership()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  user_email text;
begin
  select lower(email) into user_email from auth.users where id = auth.uid();
  if user_email is null then
    raise exception 'ikke innlogget';
  end if;
  insert into public.members (user_id, email, role, display_name)
  select auth.uid(), user_email, allowed.role, allowed.display_name
  from public.allowed_emails allowed
  where lower(allowed.email) = user_email
  on conflict (user_id) do update
    set email = excluded.email,
        role = excluded.role,
        display_name = excluded.display_name;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.members (user_id, email, role, display_name)
  select new.id, lower(new.email), allowed.role, allowed.display_name
  from public.allowed_emails allowed
  where lower(allowed.email) = lower(new.email)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

do $$
begin
  drop trigger if exists on_auth_user_created on auth.users;
  create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();
exception
  when insufficient_privilege then
    raise notice 'Hoppet over trigger på auth.users. Appen kaller claim_membership ved innlogging.';
end $$;

create or replace function public.set_my_reminder(weekday int, hour int)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.member_role() is null then
    raise exception 'ikke medlem';
  end if;
  if weekday is null or hour is null then
    update public.settings set fugl_reminder_weekday = null, fugl_reminder_hour = null where id = 1;
    return;
  end if;
  if weekday < 0 or weekday > 6 or hour < 0 or hour > 23 then
    raise exception 'ugyldig tid';
  end if;
  update public.settings
    set fugl_reminder_weekday = weekday,
        fugl_reminder_hour = hour
    where id = 1;
end;
$$;

create or replace function public.guard_instance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  role text;
  chore public.chores%rowtype;
begin
  if auth.uid() is null or public.member_role() = 'parent' then
    return new;
  end if;
  role := public.member_role();
  if role is distinct from 'child' then
    raise exception 'ikke medlem';
  end if;
  if tg_op = 'INSERT' then
    if new.status not in ('open', 'missed') then
      raise exception 'barn kan ikke opprette godkjente oppgaver';
    end if;
    if new.chore_id is null then
      raise exception 'oppgaven må finnes i listen';
    end if;
    select * into chore from public.chores where id = new.chore_id and active;
    if not found then
      raise exception 'ukjent oppgave';
    end if;
    new.amount_kr := chore.amount_kr;
    new.title := chore.title;
    new.done_criteria := chore.done_criteria;
    new.instructions := chore.instructions;
    new.instruction_image := chore.instruction_image;
    new.eget_omrade := chore.eget_omrade;
  else
    if old.status = 'approved' or new.status = 'approved' then
      raise exception 'bare en forelder kan godkjenne';
    end if;
    if old.status = 'missed' and new.status is distinct from 'missed' then
      raise exception 'stengte oppgaver kan ikke åpnes igjen av barnet';
    end if;
    if old.status = 'pending' and new.status is distinct from 'pending' then
      raise exception 'bare en forelder kan sende tilbake';
    end if;
    if new.status not in ('open', 'pending', 'missed') then
      raise exception 'ugyldig status';
    end if;
    new.amount_kr := old.amount_kr;
    new.title := old.title;
    new.origin_period_id := old.origin_period_id;
    new.chore_id := old.chore_id;
    new.period_id := old.period_id;
    new.done_criteria := old.done_criteria;
    new.instructions := old.instructions;
    new.instruction_image := old.instruction_image;
    new.eget_omrade := old.eget_omrade;
  end if;
  return new;
end;
$$;

create or replace function public.guard_period()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.member_role() = 'parent' then
    return new;
  end if;
  if public.member_role() is distinct from 'child' then
    raise exception 'ikke medlem';
  end if;
  if tg_op = 'INSERT' then
    new.bonus_awarded := false;
    new.payer_override := null;
    new.feedback := null;
  else
    new.bonus_awarded := old.bonus_awarded;
    new.payer_override := old.payer_override;
    new.feedback := old.feedback;
    if old.closed and new.closed = false then
      raise exception 'bare en forelder kan åpne uken igjen';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_instance on public.chore_instances;
create trigger guard_instance
  before insert or update on public.chore_instances
  for each row execute function public.guard_instance();

drop trigger if exists guard_period on public.periods;
create trigger guard_period
  before insert or update on public.periods
  for each row execute function public.guard_period();

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.claim_membership() to authenticated;
grant execute on function public.set_my_reminder(int, int) to authenticated;
revoke all on all tables in schema public from anon;

drop policy if exists members_read on public.members;
create policy members_read on public.members
  for select to authenticated
  using (user_id = auth.uid() or public.member_role() is not null);

drop policy if exists emails_read on public.allowed_emails;
create policy emails_read on public.allowed_emails
  for select to authenticated using (public.member_role() is not null);
drop policy if exists emails_write on public.allowed_emails;
create policy emails_write on public.allowed_emails
  for all to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings
  for select to authenticated using (public.member_role() is not null);
drop policy if exists settings_write on public.settings;
create policy settings_write on public.settings
  for all to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');

drop policy if exists chores_read on public.chores;
create policy chores_read on public.chores
  for select to authenticated using (public.member_role() is not null);
drop policy if exists chores_write on public.chores;
create policy chores_write on public.chores
  for all to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');

drop policy if exists duties_read on public.duties;
create policy duties_read on public.duties
  for select to authenticated using (public.member_role() is not null);
drop policy if exists duties_write on public.duties;
create policy duties_write on public.duties
  for all to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');

drop policy if exists periods_read on public.periods;
create policy periods_read on public.periods
  for select to authenticated using (public.member_role() is not null);
drop policy if exists periods_insert on public.periods;
create policy periods_insert on public.periods
  for insert to authenticated with check (public.member_role() is not null);
drop policy if exists periods_update on public.periods;
create policy periods_update on public.periods
  for update to authenticated
  using (public.member_role() is not null)
  with check (public.member_role() is not null);
drop policy if exists periods_delete on public.periods;
create policy periods_delete on public.periods
  for delete to authenticated using (public.member_role() = 'parent');

drop policy if exists instances_read on public.chore_instances;
create policy instances_read on public.chore_instances
  for select to authenticated using (public.member_role() is not null);
drop policy if exists instances_insert on public.chore_instances;
create policy instances_insert on public.chore_instances
  for insert to authenticated with check (public.member_role() is not null);
drop policy if exists instances_update on public.chore_instances;
create policy instances_update on public.chore_instances
  for update to authenticated
  using (public.member_role() is not null)
  with check (public.member_role() is not null);
drop policy if exists instances_delete on public.chore_instances;
create policy instances_delete on public.chore_instances
  for delete to authenticated
  using (
    public.member_role() = 'parent'
    or (public.member_role() = 'child' and status = 'open')
  );

drop policy if exists payouts_read on public.payouts;
create policy payouts_read on public.payouts
  for select to authenticated using (public.member_role() is not null);
drop policy if exists payouts_write on public.payouts;
create policy payouts_write on public.payouts
  for all to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');

drop policy if exists checks_read on public.duty_checks;
create policy checks_read on public.duty_checks
  for select to authenticated using (public.member_role() is not null);
drop policy if exists checks_write on public.duty_checks;
create policy checks_write on public.duty_checks
  for all to authenticated
  using (public.member_role() is not null)
  with check (public.member_role() is not null);

drop policy if exists reminder_read on public.reminder_log;
create policy reminder_read on public.reminder_log
  for select to authenticated using (public.member_role() is not null);

insert into public.settings (id) values (1) on conflict (id) do nothing;

insert into public.chores (id, title, amount_kr, position, done_criteria, instructions) values
  ('bad', 'Vask badet oppe', 80, 0, '["Speil klart","Håndkle på krok","Søppel tømt"]'::jsonb,
    'Spray speilet og vasken, tørk over, og heng håndkleet på kroken. Bytt pose hvis søppelet er fullt.'),
  ('gang', 'Vask og rydd skogangen', 70, 1, '["Sko på plass","Gulvet er ryddet"]'::jsonb,
    'Sett skoene på plass og kost eller tørk gulvet.'),
  ('oppvask-1', 'Ta ut av oppvaskmaskin', 50, 2, '["Alt er tatt ut","Bestikk i skuffen"]'::jsonb,
    'Tøm maskinen og sett ting der de pleier å stå.'),
  ('oppvask-2', 'Ta ut av oppvaskmaskin', 50, 3, '["Alt er tatt ut","Bestikk i skuffen"]'::jsonb,
    'Tøm maskinen og sett ting der de pleier å stå.'),
  ('klaer-1', 'Brett klær', 40, 4, '["Klærne er brettet","Lagt der de skal være"]'::jsonb,
    'Brett de rene klærne og legg dem i skapet eller skuffen.'),
  ('klaer-2', 'Brett klær', 40, 5, '["Klærne er brettet","Lagt der de skal være"]'::jsonb,
    'Brett de rene klærne og legg dem i skapet eller skuffen.'),
  ('middag', 'Hjelp til med middag', 40, 6, '["Du har hjulpet med det du ble bedt om","Ryddet etter deg"]'::jsonb,
    'Spør Mamma eller Nils hva du kan hjelpe med. Gjør det, og rydd det du har brukt.')
on conflict (id) do nothing;

-- Bytt ut adressene med de ekte Google-kontoene.
insert into public.allowed_emails (email, role, display_name) values
  ('bytt-ut-nils@gmail.com', 'parent', 'Nils'),
  ('bytt-ut-mamma@gmail.com', 'parent', 'Mamma'),
  ('bytt-ut-fugl@gmail.com', 'child', 'Fugl')
on conflict (email) do nothing;

do $$
declare
  tab text;
begin
  foreach tab in array array[
    'allowed_emails', 'members', 'settings', 'chores', 'duties',
    'periods', 'chore_instances', 'payouts', 'duty_checks', 'reminder_log'
  ]
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tab);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;
