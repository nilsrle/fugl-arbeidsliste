-- Fugleappen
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
  anchor_date date not null default '2026-11-27',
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
  select allowed.role
  from public.members
  join public.allowed_emails allowed on lower(allowed.email) = lower(members.email)
  where members.user_id = auth.uid()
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

-- Standardoppgavene og eksempeladressene legges bare inn første gang, når innstillingene ikke finnes.
-- Ellers ville en oppgave eller adresse familien har slettet, kommet tilbake ved hver ny kjøring.
do $$
begin
  if exists (select 1 from public.settings where id = 1) then
    return;
  end if;
  insert into public.settings (id) values (1);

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
end $$;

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

-- Medlemskap krever bekreftet e-post. Slettingen må committes, så funksjonen
-- returnerer jsonb i stedet for å kaste: en exception ville rullet slettingen tilbake.
drop function if exists public.claim_membership();
create function public.claim_membership()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  user_email text;
  confirmed_at timestamptz;
begin
  select lower(email), email_confirmed_at into user_email, confirmed_at
  from auth.users where id = auth.uid();
  if user_email is null or confirmed_at is null then
    delete from public.members where user_id = auth.uid();
    return jsonb_build_object(
      'ok', false,
      'message', format('E-posten %s er ikke bekreftet, så kontoen fikk ingen rolle.', coalesce(user_email, 'ukjent'))
    );
  end if;
  if not exists (select 1 from public.allowed_emails where lower(email) = user_email) then
    delete from public.members where user_id = auth.uid();
    return jsonb_build_object(
      'ok', false,
      'message', format('E-posten %s ligger ikke i familielisten, så kontoen fikk ingen rolle.', user_email)
    );
  end if;
  insert into public.members (user_id, email, role, display_name)
  select auth.uid(), user_email, allowed.role, allowed.display_name
  from public.allowed_emails allowed
  where lower(allowed.email) = user_email
  on conflict (user_id) do update
    set email = excluded.email,
        role = excluded.role,
        display_name = excluded.display_name;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is null then
    return new;
  end if;
  insert into public.members (user_id, email, role, display_name)
  select new.id, lower(new.email), allowed.role, allowed.display_name
  from public.allowed_emails allowed
  where lower(allowed.email) = lower(new.email)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

create or replace function public.sync_allowed_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and lower(new.email) is distinct from lower(old.email)) then
    delete from public.members where lower(email) = lower(old.email);
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  update public.members
    set role = new.role, display_name = new.display_name, email = lower(new.email)
    where lower(email) = lower(new.email);
  return new;
end;
$$;

drop trigger if exists sync_allowed_member on public.allowed_emails;
create trigger sync_allowed_member
  after update or delete on public.allowed_emails
  for each row execute function public.sync_allowed_member();

-- Barnet skriver ikke direkte i uker og oppgaver. Handlingene under sjekker reglene.
drop policy if exists periods_insert on public.periods;
create policy periods_insert on public.periods
  for insert to authenticated with check (public.member_role() = 'parent');
drop policy if exists periods_update on public.periods;
create policy periods_update on public.periods
  for update to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');

drop policy if exists instances_insert on public.chore_instances;
create policy instances_insert on public.chore_instances
  for insert to authenticated with check (public.member_role() = 'parent');
drop policy if exists instances_update on public.chore_instances;
create policy instances_update on public.chore_instances
  for update to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');
drop policy if exists instances_delete on public.chore_instances;
create policy instances_delete on public.chore_instances
  for delete to authenticated using (public.member_role() = 'parent');

drop policy if exists checks_write on public.duty_checks;
create policy checks_write on public.duty_checks
  for all to authenticated
  using (public.member_role() = 'parent')
  with check (public.member_role() = 'parent');

create or replace function public.maintain_periods()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  s public.settings%rowtype;
  today date := (now() at time zone 'Europe/Oslo')::date;
  days int;
  idx int;
  pos int;
  period_start date;
  period_end date;
  period_key text;
  fixed_ids jsonb;
  group_json jsonb;
begin
  -- Uten bruker er det bare service-nøkkelen (påminnelsen) og SQL Editor (ingen JWT) som slipper til.
  if auth.uid() is null then
    if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') not in ('', 'service_role') then
      raise exception 'ikke innlogget';
    end if;
  elsif public.member_role() is null then
    raise exception 'ikke medlem';
  end if;
  perform set_config('fugl.trusted', '1', true);
  select * into s from public.settings where id = 1;
  if s.id is null then
    return;
  end if;

  update public.chore_instances i
    set status = 'missed', checked = false, criteria_done = '[]'::jsonb
    from public.periods p
    where i.period_id = p.id and i.status = 'open' and p.end_date < today;
  update public.periods
    set closed = true, requirements_frozen = true
    where end_date < today and closed = false;

  if today < s.anchor_date then
    return;
  end if;
  days := today - s.anchor_date;
  idx := days / s.cycle_days;
  pos := days % s.cycle_days;
  if pos > s.stay_days then
    return;
  end if;
  period_start := s.anchor_date + (idx * s.cycle_days);
  period_end := period_start + s.stay_days;
  period_key := period_start::text;

  insert into public.periods (id, start_date, end_date, period_index)
  values (period_key, period_start, period_end, idx)
  on conflict (id) do nothing;

  if exists (select 1 from public.periods where id = period_key and (closed or requirements_frozen)) then
    return;
  end if;

  select coalesce(jsonb_agg(id order by position), '[]'::jsonb) into fixed_ids
  from public.chores
  where active and (eget_omrade or nullif(btrim(choice_group), '') is null);

  select coalesce(jsonb_agg(jsonb_build_object('name', choice_group, 'pick', least(coalesce(pick, 1), chores))), '[]'::jsonb)
    into group_json
  from (
    select choice_group,
           min(choice_pick) as pick,
           count(*) as chores
    from public.chores
    where active and not eget_omrade and nullif(btrim(choice_group), '') is not null
    group by choice_group
  ) grouped;

  update public.periods
    set requirements = jsonb_build_object('fixedIds', fixed_ids, 'groups', group_json),
        menu_created = true
    where id = period_key and not requirements_frozen and not closed;

  insert into public.chore_instances (
    id, period_id, chore_id, origin_period_id, title, amount_kr, done_criteria, criteria_done,
    instructions, instruction_image, eget_omrade, choice_group, sort_order, status, checked
  )
  select
    'i-' || period_key || '-' || c.id,
    period_key, c.id, period_key, c.title, c.amount_kr, c.done_criteria, '[]'::jsonb,
    c.instructions, c.instruction_image, c.eget_omrade, null, c.position, 'open', false
  from public.chores c
  where c.active and (c.eget_omrade or nullif(btrim(c.choice_group), '') is null)
    and not exists (
      select 1 from public.chore_instances i
      where i.period_id = period_key and i.chore_id = c.id
    );
end;
$$;

create or replace function public.child_action(action text, payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/Oslo')::date;
  instance public.chore_instances%rowtype;
  period public.periods%rowtype;
  chore public.chores%rowtype;
  neighbor public.chore_instances%rowtype;
  group_name text;
  group_pick int;
  picked int;
  criterion text;
  done_list jsonb;
begin
  if public.member_role() is distinct from 'child' then
    raise exception 'bare Fugl kan gjøre dette';
  end if;
  perform set_config('fugl.trusted', '1', true);
  perform public.maintain_periods();

  if action = 'maintain' then
    return;
  elsif action = 'set_checked' then
    select * into instance from public.chore_instances where id = payload->>'instance_id';
    if instance.id is null or instance.status <> 'open' then
      raise exception 'oppgaven kan ikke endres';
    end if;
    select * into period from public.periods where id = instance.period_id;
    if period.closed or today < period.start_date or today > period.end_date then
      raise exception 'uken er ikke åpen';
    end if;
    if coalesce((payload->>'checked')::boolean, false) then
      update public.chore_instances
        set checked = true, criteria_done = done_criteria, review_note = null
        where id = instance.id;
    else
      update public.chore_instances
        set checked = false, criteria_done = '[]'::jsonb
        where id = instance.id;
    end if;
  elsif action = 'set_criterion' then
    criterion := payload->>'criterion';
    select * into instance from public.chore_instances where id = payload->>'instance_id';
    if instance.id is null or instance.status <> 'open' or not (instance.done_criteria ? criterion) then
      raise exception 'punktet finnes ikke';
    end if;
    select * into period from public.periods where id = instance.period_id;
    if period.closed or today < period.start_date or today > period.end_date then
      raise exception 'uken er ikke åpen';
    end if;
    if coalesce((payload->>'done')::boolean, false) then
      select coalesce(jsonb_agg(distinct value), '[]'::jsonb) into done_list
      from jsonb_array_elements_text(instance.criteria_done || jsonb_build_array(criterion));
    else
      select coalesce(jsonb_agg(value), '[]'::jsonb) into done_list
      from jsonb_array_elements_text(instance.criteria_done) value
      where value <> criterion;
    end if;
    update public.chore_instances
      set criteria_done = done_list,
          checked = not exists (
            select 1 from jsonb_array_elements_text(done_criteria) needed
            where not (done_list ? needed)
          ),
          review_note = case when not exists (
            select 1 from jsonb_array_elements_text(done_criteria) needed
            where not (done_list ? needed)
          ) then null else review_note end
      where id = instance.id;
  elsif action = 'move' then
    select * into instance from public.chore_instances where id = payload->>'instance_id' and status = 'open';
    if instance.id is null then
      raise exception 'oppgaven kan ikke flyttes';
    end if;
    select * into neighbor from public.chore_instances
      where period_id = instance.period_id and status = 'open'
        and (
          ((payload->>'direction')::int < 0 and (sort_order < instance.sort_order or (sort_order = instance.sort_order and id < instance.id)))
          or ((payload->>'direction')::int > 0 and (sort_order > instance.sort_order or (sort_order = instance.sort_order and id > instance.id)))
        )
      order by case when (payload->>'direction')::int < 0 then sort_order end desc,
               case when (payload->>'direction')::int > 0 then sort_order end asc
      limit 1;
    if neighbor.id is not null then
      update public.chore_instances set sort_order = neighbor.sort_order where id = instance.id;
      update public.chore_instances set sort_order = instance.sort_order where id = neighbor.id;
    end if;
  elsif action = 'pick' then
    select * into period from public.periods where id = payload->>'period_id';
    select * into chore from public.chores where id = payload->>'chore_id' and active;
    if period.id is null or chore.id is null or period.closed or today < period.start_date or today > period.end_date then
      raise exception 'uken er ikke åpen';
    end if;
    group_name := nullif(btrim(chore.choice_group), '');
    if chore.eget_omrade or group_name is null then
      raise exception 'oppgaven er ikke et valg';
    end if;
    select least(coalesce(min(choice_pick), 1), count(*)::int) into group_pick
    from public.chores
    where active and not eget_omrade and btrim(choice_group) = group_name;
    select count(*) into picked from public.chore_instances
      where period_id = period.id and choice_group = group_name and status <> 'missed';
    if picked >= group_pick then
      raise exception 'du kan ikke velge flere';
    end if;
    if exists (select 1 from public.chore_instances where period_id = period.id and chore_id = chore.id) then
      raise exception 'den er allerede valgt';
    end if;
    insert into public.chore_instances (
      id, period_id, chore_id, origin_period_id, title, amount_kr, done_criteria, criteria_done,
      instructions, instruction_image, eget_omrade, choice_group, sort_order, status, checked
    ) values (
      'i-' || period.id || '-' || chore.id, period.id, chore.id, period.id, chore.title, chore.amount_kr,
      chore.done_criteria, '[]'::jsonb, chore.instructions, chore.instruction_image, false, group_name,
      chore.position, 'open', false
    );
    update public.periods
      set picks = jsonb_set(
        coalesce(picks, '{}'::jsonb),
        array[group_name],
        coalesce(picks->group_name, '[]'::jsonb) || to_jsonb(chore.id),
        true
      )
      where id = period.id;
  elsif action = 'unpick' then
    delete from public.chore_instances
      where period_id = payload->>'period_id'
        and chore_id = payload->>'chore_id'
        and status = 'open'
        and checked = false
        and choice_group is not null;
    update public.periods p
      set picks = (
        select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
        from (
          select key, jsonb_agg(item) as value
          from jsonb_each(coalesce(p.picks, '{}'::jsonb)) groups(key, arr)
          cross join lateral jsonb_array_elements(groups.arr) item
          where item <> to_jsonb(payload->>'chore_id')
          group by key
        ) cleaned
      )
      where p.id = payload->>'period_id';
  elsif action = 'submit_week' then
    select * into period from public.periods where id = payload->>'period_id';
    if period.id is null or period.closed or today < period.start_date or today > period.end_date then
      raise exception 'uken kan ikke sendes inn';
    end if;
    if not exists (
      select 1 from public.chore_instances
      where period_id = period.id and status = 'open' and checked
    ) then
      raise exception 'huk av det du har gjort først';
    end if;
    if exists (
      select 1
      from public.chore_instances i
      cross join lateral jsonb_array_elements_text(i.done_criteria) needed
      where i.period_id = period.id and i.status = 'open' and i.checked
        and not (i.criteria_done ? needed)
    ) then
      raise exception 'sjekk alle punktene først';
    end if;
    update public.chore_instances
      set status = 'pending', submitted_on = today, review_note = null
      where period_id = period.id and status = 'open' and checked;
    update public.chore_instances
      set status = 'missed', checked = false, criteria_done = '[]'::jsonb
      where period_id = period.id and status = 'open';
    update public.periods
      set closed = true, requirements_frozen = true
      where id = period.id;
  elsif action = 'set_duty' then
    if coalesce((payload->>'done')::boolean, false) then
      insert into public.duty_checks (id, duty_id, day, done)
      values (payload->>'duty_id' || '|' || today::text, payload->>'duty_id', today, true)
      on conflict (id) do update set done = true;
    else
      delete from public.duty_checks
        where duty_id = payload->>'duty_id' and day = today;
    end if;
  else
    raise exception 'ukjent handling';
  end if;
end;
$$;

create or replace function public.guard_instance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  chore public.chores%rowtype;
begin
  if current_setting('fugl.trusted', true) = '1' or auth.uid() is null or public.member_role() = 'parent' then
    return new;
  end if;
  if public.member_role() is distinct from 'child' then
    raise exception 'ikke medlem';
  end if;
  if tg_op = 'INSERT' then
    raise exception 'bruk handlingene i appen';
  end if;
  if old.status = 'approved' or new.status = 'approved' or old.status = 'missed' then
    raise exception 'denne oppgaven kan ikke endres';
  end if;
  if old.status = 'pending' and new.status is distinct from 'pending' then
    raise exception 'bare en forelder kan sende tilbake';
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
  new.choice_group := old.choice_group;
  if new.status = 'pending' and old.status is distinct from 'pending' then
    if exists (
      select 1 from jsonb_array_elements_text(new.done_criteria) needed
      where not (new.criteria_done ? needed)
    ) then
      raise exception 'sjekk alle punktene';
    end if;
    new.submitted_on := (now() at time zone 'Europe/Oslo')::date;
  else
    new.submitted_on := old.submitted_on;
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
  if current_setting('fugl.trusted', true) = '1' or auth.uid() is null or public.member_role() = 'parent' then
    return new;
  end if;
  if public.member_role() is distinct from 'child' then
    raise exception 'ikke medlem';
  end if;
  if tg_op = 'INSERT' then
    raise exception 'bruk handlingene i appen';
  end if;
  new.start_date := old.start_date;
  new.end_date := old.end_date;
  new.period_index := old.period_index;
  new.bonus_awarded := old.bonus_awarded;
  new.payer_override := old.payer_override;
  new.feedback := old.feedback;
  new.requirements := old.requirements;
  if old.requirements_frozen then
    new.requirements_frozen := true;
  end if;
  if old.closed and new.closed = false then
    raise exception 'bare en forelder kan åpne uken igjen';
  end if;
  return new;
end;
$$;

-- Postgres lar alle (public) kalle nye funksjoner, og Supabase gir i tillegg anon rett til dem.
-- Ingen av disse skal kunne kalles uten innlogging. Triggerfunksjonene kan ikke kalles direkte.
revoke execute on function public.member_role() from public, anon;
revoke execute on function public.set_my_reminder(int, int) from public, anon;
revoke execute on function public.claim_membership() from public, anon;
revoke execute on function public.maintain_periods() from public, anon;
revoke execute on function public.child_action(text, jsonb) from public, anon;
grant execute on function public.member_role() to authenticated, service_role;
grant execute on function public.set_my_reminder(int, int) to authenticated;
grant execute on function public.claim_membership() to authenticated;
grant execute on function public.maintain_periods() to authenticated, service_role;
grant execute on function public.child_action(text, jsonb) to authenticated;

-- Første uke er 27. nov–4. des 2026. Oppdater bare hvis den gamle standarden fortsatt står.
alter table public.settings alter column anchor_date set default '2026-11-27';
update public.settings set anchor_date = '2026-11-27' where id = 1 and anchor_date = '2026-12-11';
