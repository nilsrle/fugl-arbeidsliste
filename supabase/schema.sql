-- KryssAv
-- Kjør hele filen i Supabase → SQL Editor.
-- Første gang: legg inn e-posten din i familielisten etterpå. Se «Første oppsett» i README.
-- Du kan kjøre filen på nytt. Det som allerede finnes, blir ikke overskrevet.
-- Fra 1.1.0 kan familien ha flere barn. Første gang filen kjøres etter det, blir alt som finnes
-- barnet «fugl» sitt, og ukene får nye id-er (2026-01-02 blir fugl_2026-01-02).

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
  anchor_date date not null default ((now() at time zone 'Europe/Oslo')::date),
  cycle_days int not null default 7,
  stay_days int not null default 6,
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

-- Hvert barn har sin egen ukeplan, bonus, betaler, påminnelse og varslingsemne.
create table if not exists public.children (
  id text primary key,
  name text not null,
  position int not null default 0,
  anchor_date date not null default ((now() at time zone 'Europe/Oslo')::date),
  cycle_days int not null default 7 check (cycle_days between 2 and 60),
  stay_days int not null default 6 check (stay_days >= 0),
  bonus_amount int not null default 50 check (bonus_amount >= 0),
  bonus_chores int not null default 3 check (bonus_chores >= 0),
  payer_mode text not null default 'nils' check (payer_mode in ('nils', 'mor', 'alternate_nils', 'alternate_mor')),
  reminder_weekday int check (reminder_weekday between 0 and 6),
  reminder_hour int check (reminder_hour between 0 and 23),
  ntfy_topic text not null default ''
);

-- Fra 1.19.0 starter et nytt barn i dag med én uke om gangen, som i create_family. Før var standarden
-- en fast dato og annenhver uke (DEMO-01).
alter table public.children alter column anchor_date set default ((now() at time zone 'Europe/Oslo')::date);
alter table public.children alter column cycle_days set default 7;
alter table public.children alter column stay_days set default 6;

-- Barnekontoen i familielisten peker på barnet. For en forelder er den tom.
alter table public.allowed_emails add column if not exists child_id text references public.children (id) on delete set null;
-- Tom child_id på en oppgave eller plikt betyr felles.
alter table public.chores add column if not exists child_id text references public.children (id);
-- Ikonet foreldrene har valgt. Tom betyr at appen gjetter fra navnet.
alter table public.chores add column if not exists icon text check (icon is null or char_length(icon) <= 16);
alter table public.duties add column if not exists child_id text references public.children (id);
alter table public.periods add column if not exists child_id text references public.children (id);
alter table public.chore_instances add column if not exists child_id text references public.children (id);
-- Felles oppgave: den som huker av først, tar den. Søsken med uke samtidig får status taken.
alter table public.chore_instances add column if not exists shared boolean not null default false;
alter table public.chore_instances add column if not exists taken_by text;
alter table public.payouts add column if not exists child_id text references public.children (id);
-- En kort takk fra forelderen ved godkjenning. Barnet ser den i feiringen. Den sendes ikke i varsler.
alter table public.payouts add column if not exists thanks text check (thanks is null or char_length(thanks) <= 200);
alter table public.duty_checks add column if not exists child_id text references public.children (id);
alter table public.reminder_log add column if not exists child_id text references public.children (id);

alter table public.chore_instances drop constraint if exists chore_instances_status_check;
alter table public.chore_instances add constraint chore_instances_status_check
  check (status in ('open', 'pending', 'approved', 'missed', 'taken'));

-- Barnas egne oppdrag. Barnet ser et problem, foreslår en løsning og en pris (et anbud).
-- En forelder godkjenner, gir motbud eller avslår. Et motbud må barnet si ja til.
-- Et godkjent oppdrag blir en ekstra oppgave i barnets åpne uke, eller i neste uke.
create table if not exists public.missions (
  id text primary key,
  child_id text not null references public.children (id),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  problem text not null check (char_length(btrim(problem)) between 1 and 500),
  solution text not null check (char_length(btrim(solution)) between 1 and 500),
  price_kr int not null check (price_kr between 1 and 10000),
  offer_kr int check (offer_kr between 1 and 10000),
  amount_kr int check (amount_kr between 1 and 10000),
  status text not null default 'proposed'
    check (status in ('proposed', 'countered', 'accepted', 'rejected', 'withdrawn')),
  parent_note text check (char_length(parent_note) <= 500),
  instance_id text,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index if not exists missions_child on public.missions (child_id, status);

-- Oppgaven et godkjent oppdrag ble til. Et oppdrag kommer i én uke, aldri to.
alter table public.chore_instances add column if not exists mission_id text references public.missions (id);
create unique index if not exists chore_instances_one_per_mission
  on public.chore_instances (mission_id) where mission_id is not null;

-- Flere familier (fra 1.4.0). Alt hører til én familie. En konto kan være med i flere familier,
-- med én rad i members per familie. Familiens innstillinger ligger i families. settings brukes ikke lenger.
create table if not exists public.families (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  name text not null default '' check (char_length(name) <= 60),
  reminder_weekday int not null default 2 check (reminder_weekday between 0 and 6),
  reminder_hour int not null default 18 check (reminder_hour between 0 and 23),
  ntfy_nils text not null default '',
  ntfy_mor text not null default '',
  created_at timestamptz not null default now()
);
-- Fra 1.5.0 ligger emnene til de voksne i public.adults. ntfy_nils og ntfy_mor brukes ikke lenger.
-- Fra 1.6.0: auto_submit betyr at det som er huket av, sendes inn av seg selv ved ukeslutt. Av som standard.
alter table public.families add column if not exists auto_submit boolean not null default false;

-- De voksne i familien: de som betaler ukeslønnen og får varsler. Id-en gjelder i familien og står
-- i children.payer_mode («nils» eller «alternate_nils»), periods.payer_override og payouts.payer.
create table if not exists public.adults (
  family_id text not null references public.families (id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9][a-z0-9-]{0,39}$'),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  ntfy_topic text not null default '' check (char_length(ntfy_topic) <= 200),
  position int not null default 0,
  primary key (family_id, id)
);

-- Versjonen av denne filen, én rad. Den settes nederst i filen. Appen sammenligner den med DB_VERSION
-- i js/storage.js og sier fra til foreldrene når filen ikke er kjørt etter en oppdatering.
-- Alle innloggede kan lese den. Bare SQL Editor kan endre versjonen.
create table if not exists public.schema_version (
  id boolean primary key default true check (id),
  version text not null,
  updated_at timestamptz not null default now()
);
-- Fra 1.9.0: om databasen kan sende varsler med pg_net. Settes nederst i filen, sammen med versjonen.
-- Er den false, får foreldrene beskjed i appen om å slå på pg_net.
alter table public.schema_version add column if not exists notify boolean not null default false;
-- Fra 1.14.0 (OPS-03): når påminnelsen sist kjørte. Bare reminder_ran() setter den, og bare påminnelsen
-- (service_role) kan kalle den. Foreldrene får en gul stripe når den er mer enn tre timer gammel.
alter table public.schema_version add column if not exists reminder_ran_at timestamptz;
alter table public.schema_version enable row level security;
drop policy if exists schema_version_read on public.schema_version;
create policy schema_version_read on public.schema_version
  for select to authenticated using (true);

-- Påminnelsene til den som betaler (fra 1.8.0). Én rad per utbetaling som har fått påminnelse, så den
-- bare kommer én gang. Bare påminnelsen i GitHub Actions (service_role) bruker tabellen. RLS er på
-- uten regler, så ingen innlogget kan lese eller endre den. Raden forsvinner med utbetalingen.
create table if not exists public.pay_reminders (
  payout_id text primary key references public.payouts (id) on delete cascade,
  family_id text not null references public.families (id) on delete cascade,
  sent_at timestamptz not null default now()
);
create index if not exists pay_reminders_family on public.pay_reminders (family_id);
alter table public.pay_reminders enable row level security;

-- Sparemål (fra 1.8.0). Barnet har ett mål om gangen, og lager og endrer det med child_action.
-- Fremdriften regnes ut i appen: det barnet har tjent fra started_at. ended_at settes når målet er
-- avsluttet. Barnet ser bare sine egne mål, foreldrene alle i familien. Ingen skriver direkte i tabellen.
create table if not exists public.goals (
  id text primary key,
  family_id text not null references public.families (id) on delete cascade,
  child_id text not null references public.children (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 40),
  target_kr int not null check (target_kr between 1 and 50000),
  started_at timestamptz not null default now(),
  ended_at timestamptz
);
create unique index if not exists goals_one_active on public.goals (child_id) where ended_at is null;
create index if not exists goals_family on public.goals (family_id);
alter table public.goals enable row level security;

-- Innstillinger for hele appen (fra 1.10.0), én rad. open_families sier om alle som logger inn med en
-- bekreftet e-post, kan opprette en ny familie (create_family). Av som standard. Slå på i SQL Editor:
--   update public.app_settings set open_families = true;
-- Alle innloggede kan lese raden. Ingen kan endre den fra appen.
create table if not exists public.app_settings (
  id boolean primary key default true check (id),
  open_families boolean not null default false
);
insert into public.app_settings (id) values (true) on conflict (id) do nothing;
alter table public.app_settings enable row level security;
drop policy if exists app_settings_read on public.app_settings;
create policy app_settings_read on public.app_settings
  for select to authenticated using (true);

-- Koder for å bli med i en familie (fra 1.10.0). En forelder lager en kode med create_join_code, og den
-- som får koden, bruker den med redeem_code. Bare en hash av koden lagres. Koden gjelder i 15 minutter
-- og kan brukes én gang. RLS er på uten regler: bare funksjonene leser og skriver tabellen.
create table if not exists public.join_codes (
  code_hash text primary key,
  family_id text not null references public.families (id) on delete cascade,
  role text not null check (role in ('parent', 'child')),
  child_id text references public.children (id) on delete cascade,
  created_by uuid,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid,
  check ((role = 'child') = (child_id is not null))
);
create index if not exists join_codes_family on public.join_codes (family_id, created_at);
alter table public.join_codes enable row level security;

-- Feil forsøk på en kode, så ingen kan prøve seg frem. Ryddes etter et døgn.
create table if not exists public.code_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  at timestamptz not null default now()
);
create index if not exists code_attempts_user on public.code_attempts (user_id, at);
create index if not exists code_attempts_at on public.code_attempts (at);
alter table public.code_attempts enable row level security;

-- Betaleren er en voksen i familien, fast eller etter tur. Før 1.5.0 var det bare Nils og Mamma.
alter table public.children drop constraint if exists children_payer_mode_check;
alter table public.children add constraint children_payer_mode_check
  check (payer_mode ~ '^(alternate_)?[a-z0-9][a-z0-9-]{0,39}$');

alter table public.children add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.chores add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.duties add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.periods add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.chore_instances add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.payouts add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.duty_checks add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.reminder_log add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.missions add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.allowed_emails add column if not exists family_id text references public.families (id) on delete cascade;
alter table public.members add column if not exists family_id text references public.families (id) on delete cascade;
-- Barnet en barnekonto er i familien, og hvordan kontoen kom inn. email: e-posten står i familielisten.
alter table public.members add column if not exists child_id text references public.children (id) on delete set null;
alter table public.members add column if not exists via text not null default 'email';
alter table public.members drop constraint if exists members_via_check;
alter table public.members add constraint members_via_check check (via in ('email', 'code', 'creator'));
-- Fra 1.10.0: når kontoen kom inn i familien. Foreldrene ser det for telefoner som logget inn med kode.
alter table public.members add column if not exists created_at timestamptz not null default now();
-- Fra 1.10.0: kontoen som opprettet familien i appen (create_family). Tom for familier fra SQL Editor.
alter table public.families add column if not exists created_by uuid references auth.users (id) on delete set null;
-- Fra 1.12.0 (DATA-03): en slettet familie står i sju dager før den slettes for godt, så en forelder kan
-- angre (restore_family). Imens ligger medlemskapene i deleted_members, så ingen har tilgang til familien.
-- deleted_by er navnet på den som slettet, slik familien kjente det. purge_deleted_families sletter for godt.
alter table public.families add column if not exists deleted_at timestamptz;
alter table public.families add column if not exists deleted_by text;
create index if not exists families_deleted on public.families (deleted_at) where deleted_at is not null;
create table if not exists public.deleted_members (
  user_id uuid not null references auth.users (id) on delete cascade,
  family_id text not null references public.families (id) on delete cascade,
  email text not null default '',
  role text not null check (role in ('parent', 'child')),
  display_name text not null default '',
  child_id text,
  via text not null default 'email',
  created_at timestamptz not null default now(),
  primary key (user_id, family_id)
);

alter table public.families enable row level security;
alter table public.deleted_members enable row level security;
alter table public.adults enable row level security;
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
alter table public.children enable row level security;
alter table public.missions enable row level security;

-- Familien et barn hører til.
create or replace function public.child_family(target text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select family_id from public.children where id = target
$$;

-- Om den innloggede kontoen er med i familien, og om den er forelder der.
create or replace function public.is_member(f text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.members where user_id = auth.uid() and family_id = f)
$$;

create or replace function public.is_parent(f text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.members where user_id = auth.uid() and family_id = f and role = 'parent')
$$;

-- Rollen i én familie: parent, child eller tom.
create or replace function public.family_role(f text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.members where user_id = auth.uid() and family_id = f
$$;

-- Rollen når kontoen har samme rolle i alle familiene sine. For eldre versjoner av appen og docs/diagnose.sql.
create or replace function public.member_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when count(distinct role) = 1 then min(role) end
  from public.members
  where user_id = auth.uid()
$$;

-- Barnet en barnekonto hører til, når kontoen er barn i én familie. Tom for foreldre.
create or replace function public.my_child_id()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when count(*) = 1 then min(child_id) end
  from public.members
  where user_id = auth.uid() and role = 'child'
$$;

-- Barnet kontoen handler som. Med p_child: bare hvis kontoen er det barnet.
-- Uten: barnet, hvis kontoen er barn i én familie.
create or replace function public.my_child(p_child text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case
    when nullif(p_child, '') is not null then (
      select child_id from public.members
      where user_id = auth.uid() and role = 'child' and child_id = p_child
      limit 1
    )
    else (
      select case when count(*) = 1 then min(child_id) end
      from public.members
      where user_id = auth.uid() and role = 'child'
    )
  end
$$;

-- En forelder ser alle barna i sin familie. Et barn ser bare seg selv.
create or replace function public.sees_child(target text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select target is not null and exists (
    select 1
    from public.members m
    join public.children c on c.family_id = m.family_id
    where m.user_id = auth.uid() and c.id = target and (m.role = 'parent' or m.child_id = target)
  )
$$;

-- Fra 1.20.0 (DB-01): listene tilgangsreglene bruker. En regel som kaller is_parent(family_id) eller
-- sees_child(child_id), kjøres for hver rad, med et oppslag i members hver gang. Reglene skriver nå
-- family_id in (select public.parent_families()). Listen avhenger ikke av raden, så Postgres regner den
-- ut én gang per spørring og slår opp i den (hashed SubPlan). Listene gir de samme radene som funksjonene over.
create or replace function public.member_families()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select family_id from public.members where user_id = auth.uid()
$$;

create or replace function public.parent_families()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select family_id from public.members where user_id = auth.uid() and role = 'parent'
$$;

-- Barna kontoen ser: alle barna i familiene der den er forelder, og seg selv der den er barn.
create or replace function public.visible_children()
returns setof text
language sql
stable
security definer
set search_path = public
as $$
  select c.id
  from public.members m
  join public.children c on c.family_id = m.family_id
  where m.user_id = auth.uid() and (m.role = 'parent' or m.child_id = c.id)
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Fra 1.11.0 blir ingen med i en familie av seg selv (SEC-06). En e-post i familielisten er en
  -- invitasjon som må godtas i appen (accept_invite). Triggeren står igjen så den kan kjøres på nytt.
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

-- p_child er barnet kontoen er i den familien som er åpen. Uten p_child gjelder barnet kontoen er i én familie.
drop function if exists public.set_my_reminder(int, int);
create or replace function public.set_my_reminder(weekday int, hour int, p_child text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me text := public.my_child(p_child);
begin
  if me is null then
    raise exception 'bare et barn kan velge sin egen påminnelse';
  end if;
  if weekday is null or hour is null then
    update public.children set reminder_weekday = null, reminder_hour = null where id = me;
    return;
  end if;
  if weekday < 0 or weekday > 6 or hour < 0 or hour > 23 then
    raise exception 'ugyldig tid';
  end if;
  update public.children
    set reminder_weekday = weekday,
        reminder_hour = hour
    where id = me;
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
  if current_setting('fugl.trusted', true) = '1' or auth.uid() is null then
    return new;
  end if;
  if public.is_parent(new.family_id) then
    -- FUGL-02: Bare approve_week godkjenner, og send_back sender tilbake. De setter fugl.review til uken.
    -- Den vanlige lagringen fra en gammel skjerm kan ikke endre en oppgave som er godkjent eller ikke
    -- gjort, og kan ikke godkjenne selv. Da ville oppgaven og utbetalingen sagt hver sin ting.
    if coalesce(current_setting('fugl.review', true), '') = new.period_id then
      return new;
    end if;
    if tg_op = 'INSERT' then
      if new.status = 'approved' then
        raise exception 'bare «Godkjenn» i appen kan godkjenne en oppgave';
      end if;
      return new;
    end if;
    if old.status = 'approved' and (new.status is distinct from old.status
        or new.amount_kr is distinct from old.amount_kr or new.period_id is distinct from old.period_id) then
      raise exception 'oppgaven er allerede godkjent. Last inn siden på nytt';
    end if;
    if new.status = 'approved' and old.status is distinct from 'approved' then
      raise exception 'bare «Godkjenn» i appen kan godkjenne en oppgave. Last inn siden på nytt';
    end if;
    if old.status = 'missed' and new.status is distinct from old.status then
      raise exception 'oppgaven er avsluttet. Last inn siden på nytt';
    end if;
    return new;
  end if;
  if not public.sees_child(new.child_id) then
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
  new.mission_id := old.mission_id;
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
  if current_setting('fugl.trusted', true) = '1' or auth.uid() is null or public.is_parent(new.family_id) then
    return new;
  end if;
  if not public.sees_child(new.child_id) then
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

-- Påminnelsen i GitHub Actions (scripts/remind.mjs) bruker service-nøkkelen. Nyere Supabase-prosjekter
-- gir ikke service_role tilgang til tabellene av seg selv, så den får her det skriptet trenger:
-- lese familiene, de voksne, barna, oppgavene, ukene og utbetalingene, og skrive i de to påminnelsesloggene.
-- Fra 1.18.0 kan den også slette i loggene (OPS-07): dagen merkes før varselet sendes, og merket slettes
-- hvis ntfy svarer feil, så neste kjøring prøver igjen. service_role går forbi RLS og brukes aldri i nettleseren.
grant usage on schema public to service_role;
grant select on public.families, public.adults, public.children, public.chores, public.periods,
  public.chore_instances, public.reminder_log, public.payouts, public.pay_reminders to service_role;
grant insert, delete on public.reminder_log, public.pay_reminders to service_role;
-- Fra 1.19.0 lagrer påminnelsen i retry hvem som ikke fikk dagens varsel, så neste kjøring bare prøver
-- dem igjen, og de andre ikke får det samme varselet to ganger (NOTIFY-01). Emnet lagres ikke, bare de
-- første 16 tegnene av en SHA-256 av det, så et barn som leser loggen, ikke ser de voksnes emner.
alter table public.reminder_log add column if not exists retry text[] not null default '{}';
grant update (retry) on public.reminder_log to service_role;
-- Loggen for betaling er bare for påminnelsen.
revoke all on public.pay_reminders from anon, authenticated;

-- Alt er per familie. parent_families() er familiene der kontoen er forelder, member_families() alle
-- familiene den er med i, og visible_children() barna den ser. Fra 1.20.0 (DB-01) regnes listene ut én
-- gang per spørring. «for all» er delt i insert, update og delete, så en lesing
-- bare sjekker regelen for lesing.
drop policy if exists members_read on public.members;
create policy members_read on public.members
  for select to authenticated
  using (user_id = (select auth.uid()) or family_id in (select public.parent_families()));

drop policy if exists families_read on public.families;
create policy families_read on public.families
  for select to authenticated using (id in (select public.member_families()));
drop policy if exists families_write on public.families;
create policy families_write on public.families
  for update to authenticated
  using (id in (select public.parent_families()))
  with check (id in (select public.parent_families()));

-- Bare foreldrene ser de voksne og emnene deres (fra 1.9.0). Emnene får varsler om alle barna, så et
-- barn som kjente dem, kunne fulgt med på søskens penger og anbud og sendt falske varsler. Det barnet
-- gjør, varsles fra databasen (notify_adults), så barnets telefon trenger ikke emnene.
drop policy if exists adults_read on public.adults;
create policy adults_read on public.adults
  for select to authenticated using (family_id in (select public.parent_families()));
drop policy if exists adults_write on public.adults;
drop policy if exists adults_insert on public.adults;
create policy adults_insert on public.adults
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists adults_update on public.adults;
create policy adults_update on public.adults
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists adults_delete on public.adults;
create policy adults_delete on public.adults
  for delete to authenticated using (family_id in (select public.parent_families()));

-- Foreldre ser hele listen. Et barn ser bare kontoen som hører til seg selv, ikke søsknenes.
drop policy if exists emails_read on public.allowed_emails;
create policy emails_read on public.allowed_emails
  for select to authenticated
  using (family_id in (select public.parent_families()) or (child_id is not null and child_id in (select public.visible_children())));
drop policy if exists emails_write on public.allowed_emails;
drop policy if exists emails_insert on public.allowed_emails;
create policy emails_insert on public.allowed_emails
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists emails_update on public.allowed_emails;
create policy emails_update on public.allowed_emails
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists emails_delete on public.allowed_emails;
create policy emails_delete on public.allowed_emails
  for delete to authenticated using (family_id in (select public.parent_families()));

-- settings er erstattet av families. Uten policy kan ingen innlogget bruker lese eller endre den.
-- Der står fortsatt ntfy-emnene fra før 1.4.0, og de skal ikke kunne leses av en annen familie.
drop policy if exists settings_read on public.settings;
drop policy if exists settings_write on public.settings;

drop policy if exists children_read on public.children;
create policy children_read on public.children
  for select to authenticated using (id in (select public.visible_children()));
drop policy if exists children_write on public.children;
drop policy if exists children_insert on public.children;
create policy children_insert on public.children
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists children_update on public.children;
create policy children_update on public.children
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists children_delete on public.children;
create policy children_delete on public.children
  for delete to authenticated using (family_id in (select public.parent_families()));

drop policy if exists chores_read on public.chores;
create policy chores_read on public.chores
  for select to authenticated
  using (child_id in (select public.visible_children()) or (child_id is null and family_id in (select public.member_families())));
drop policy if exists chores_write on public.chores;
drop policy if exists chores_insert on public.chores;
create policy chores_insert on public.chores
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists chores_update on public.chores;
create policy chores_update on public.chores
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists chores_delete on public.chores;
create policy chores_delete on public.chores
  for delete to authenticated using (family_id in (select public.parent_families()));

drop policy if exists duties_read on public.duties;
create policy duties_read on public.duties
  for select to authenticated
  using (child_id in (select public.visible_children()) or (child_id is null and family_id in (select public.member_families())));
drop policy if exists duties_write on public.duties;
drop policy if exists duties_insert on public.duties;
create policy duties_insert on public.duties
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists duties_update on public.duties;
create policy duties_update on public.duties
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists duties_delete on public.duties;
create policy duties_delete on public.duties
  for delete to authenticated using (family_id in (select public.parent_families()));

drop policy if exists periods_read on public.periods;
create policy periods_read on public.periods
  for select to authenticated using (child_id in (select public.visible_children()));
drop policy if exists periods_delete on public.periods;
create policy periods_delete on public.periods
  for delete to authenticated using (family_id in (select public.parent_families()));

drop policy if exists instances_read on public.chore_instances;
create policy instances_read on public.chore_instances
  for select to authenticated using (child_id in (select public.visible_children()));

drop policy if exists payouts_read on public.payouts;
create policy payouts_read on public.payouts
  for select to authenticated using (child_id in (select public.visible_children()));
drop policy if exists payouts_write on public.payouts;
drop policy if exists payouts_insert on public.payouts;
create policy payouts_insert on public.payouts
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists payouts_update on public.payouts;
create policy payouts_update on public.payouts
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists payouts_delete on public.payouts;
create policy payouts_delete on public.payouts
  for delete to authenticated using (family_id in (select public.parent_families()));

drop policy if exists checks_read on public.duty_checks;
create policy checks_read on public.duty_checks
  for select to authenticated using (child_id in (select public.visible_children()));

drop policy if exists reminder_read on public.reminder_log;
create policy reminder_read on public.reminder_log
  for select to authenticated using (child_id in (select public.visible_children()));

-- Barnet leser sine egne anbud og lager dem med child_action. En forelder svarer.
drop policy if exists missions_read on public.missions;
create policy missions_read on public.missions
  for select to authenticated using (child_id in (select public.visible_children()));
drop policy if exists missions_write on public.missions;
drop policy if exists missions_insert on public.missions;
create policy missions_insert on public.missions
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists missions_update on public.missions;
create policy missions_update on public.missions
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists missions_delete on public.missions;
create policy missions_delete on public.missions
  for delete to authenticated using (family_id in (select public.parent_families()));

-- Barnet leser sine egne sparemål. Søsken ser ikke hverandres. Bare child_action skriver.
drop policy if exists goals_read on public.goals;
create policy goals_read on public.goals
  for select to authenticated using (child_id in (select public.visible_children()));

-- Standardoppgavene legges bare inn første gang, når innstillingene ikke finnes. Ellers ville en
-- oppgave familien har slettet, kommet tilbake ved hver ny kjøring. Fra 1.19.0 legges ingen
-- eksempeladresser inn. Den første e-posten legges inn for hånd (README, «Første oppsett»).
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
      'Spør en voksen hva du kan hjelpe med. Gjør det, og rydd det du har brukt.')
  on conflict (id) do nothing;
end $$;

-- Innstillingene er fra før det fantes flere barn. I en ny database gir de det første barnet dagens
-- dato og én uke om gangen (fra 1.19.0, DEMO-01).
alter table public.settings alter column anchor_date set default ((now() at time zone 'Europe/Oslo')::date);
alter table public.settings alter column cycle_days set default 7;
alter table public.settings alter column stay_days set default 6;

-- Fra ett barn til flere. Kjøres bare når det ikke finnes noe barn eller noen familie ennå: ved første
-- kjøring etter oppdateringen, og i en helt ny database. Det første barnet får ukeplan, bonus, betaler,
-- egen påminnelse og varslingsemne fra innstillingene, og alle oppgaver og plikter blir hennes.
do $$
declare
  s public.settings%rowtype;
begin
  if exists (select 1 from public.children) or exists (select 1 from public.families) then
    return;
  end if;
  select * into s from public.settings where id = 1;
  insert into public.children (
    id, name, position, anchor_date, cycle_days, stay_days, bonus_amount, bonus_chores,
    payer_mode, reminder_weekday, reminder_hour, ntfy_topic
  ) values (
    'fugl', 'Fugl', 0,
    coalesce(s.anchor_date, (now() at time zone 'Europe/Oslo')::date), coalesce(s.cycle_days, 7), coalesce(s.stay_days, 6),
    coalesce(s.bonus_amount, 50), coalesce(s.bonus_chores, 3), coalesce(s.payer_mode, 'nils'),
    s.fugl_reminder_weekday, s.fugl_reminder_hour, coalesce(s.ntfy_fugl, '')
  );
  update public.chores set child_id = 'fugl' where child_id is null;
  update public.duties set child_id = 'fugl' where child_id is null;
end $$;

-- Rader fra før det fantes flere barn, hører til barnet uken tilhører, ellers det første barnet.
do $$
declare
  first_child text;
begin
  select id into first_child from public.children order by position, id limit 1;
  update public.periods set child_id = first_child where child_id is null;
  update public.chore_instances i set child_id = p.child_id
    from public.periods p
    where i.child_id is null and p.id = i.period_id;
  update public.chore_instances set child_id = first_child where child_id is null;
  update public.payouts x set child_id = p.child_id
    from public.periods p
    where x.child_id is null and p.id = x.period_id;
  update public.payouts set child_id = first_child where child_id is null;
  update public.duty_checks set child_id = first_child where child_id is null;
  update public.reminder_log set child_id = first_child where child_id is null;
  -- Har familien bare ett barn, hører en barnekonto uten barn til det.
  if (select count(*) from public.children) = 1 then
    update public.allowed_emails set child_id = first_child where role = 'child' and child_id is null;
  end if;
end $$;

-- Ukene får barnet i id-en, så to barn kan ha uke fra samme dag: 2026-01-02 blir fugl_2026-01-02.
-- Bare id-er som er en ren dato, er gamle. Oppgaver, utbetalinger og «startet i uke» følger med.
-- Id-ene til oppgavene og utbetalingene endres ikke.
do $$
begin
  if not exists (select 1 from public.periods where id ~ '^\d{4}-\d{2}-\d{2}$') then
    return;
  end if;
  alter table public.chore_instances drop constraint if exists chore_instances_period_id_fkey;
  update public.chore_instances i set period_id = p.child_id || '_' || p.id
    from public.periods p
    where i.period_id = p.id and p.id ~ '^\d{4}-\d{2}-\d{2}$';
  update public.chore_instances i set origin_period_id = p.child_id || '_' || p.id
    from public.periods p
    where i.origin_period_id = p.id and p.id ~ '^\d{4}-\d{2}-\d{2}$';
  update public.payouts x set period_id = p.child_id || '_' || p.id
    from public.periods p
    where x.period_id = p.id and p.id ~ '^\d{4}-\d{2}-\d{2}$';
  update public.periods set id = child_id || '_' || id where id ~ '^\d{4}-\d{2}-\d{2}$';
end $$;

-- Endres en ukes id senere, følger oppgavene med.
alter table public.chore_instances drop constraint if exists chore_instances_period_id_fkey;
alter table public.chore_instances add constraint chore_instances_period_id_fkey
  foreign key (period_id) references public.periods (id) on update cascade on delete cascade;

-- Avhukede plikter har barnet i id-en: plikt|barn|dag.
update public.duty_checks set id = duty_id || '|' || child_id || '|' || day::text
  where id = duty_id || '|' || day::text;

-- Alt som hører til et barn, må ha barnet. En gammel app som ikke vet om barna, blir avvist
-- i stedet for å lage uker uten barn.
alter table public.periods alter column child_id set not null;
alter table public.chore_instances alter column child_id set not null;
alter table public.payouts alter column child_id set not null;
alter table public.duty_checks alter column child_id set not null;
alter table public.reminder_log alter column child_id set not null;

-- En felles oppgave er én vanlig oppgave: ikke eget område og ikke i en valggruppe.
alter table public.chores drop constraint if exists chores_felles_check;
alter table public.chores add constraint chores_felles_check
  check (child_id is not null or (not eget_omrade and nullif(btrim(choice_group), '') is null));

-- Påminnelsen sendes én gang per barn per dag.
do $$
begin
  if exists (
    select 1 from pg_constraint
    where conname = 'reminder_log_pkey' and conrelid = 'public.reminder_log'::regclass and array_length(conkey, 1) = 1
  ) then
    alter table public.reminder_log drop constraint reminder_log_pkey;
    alter table public.reminder_log add constraint reminder_log_pkey primary key (child_id, day);
  end if;
end $$;

-- Flere familier: alt som fantes før 1.4.0, blir familien «Mamma og Nils» (f-1). Familiens
-- påminnelse og ntfy-emner flyttes fra settings. En konto som ikke lenger står i familielisten,
-- hadde ingen tilgang før heller, og blir ikke med.
do $$
begin
  if not exists (select 1 from public.families)
    and (exists (select 1 from public.settings) or exists (select 1 from public.children)) then
    insert into public.families (id, name, reminder_weekday, reminder_hour, ntfy_nils, ntfy_mor)
    select 'f-1', 'Mamma og Nils',
      coalesce(s.reminder_weekday, 2), coalesce(s.reminder_hour, 18),
      coalesce(s.ntfy_nils, ''), coalesce(s.ntfy_mor, '')
    from (select 1) one
    left join public.settings s on s.id = 1;
  end if;
  if not exists (select 1 from public.families where id = 'f-1') then
    return;
  end if;
  update public.children set family_id = 'f-1' where family_id is null;
  update public.chores set family_id = 'f-1' where family_id is null;
  update public.duties set family_id = 'f-1' where family_id is null;
  update public.periods set family_id = 'f-1' where family_id is null;
  update public.chore_instances set family_id = 'f-1' where family_id is null;
  update public.payouts set family_id = 'f-1' where family_id is null;
  update public.duty_checks set family_id = 'f-1' where family_id is null;
  update public.reminder_log set family_id = 'f-1' where family_id is null;
  update public.missions set family_id = 'f-1' where family_id is null;
  update public.allowed_emails set family_id = 'f-1' where family_id is null;
  delete from public.members m
    where m.family_id is null
      and not exists (select 1 from public.allowed_emails a where lower(a.email) = lower(m.email));
  update public.members m
    set family_id = a.family_id, role = a.role, child_id = a.child_id, via = 'email'
    from public.allowed_emails a
    where m.family_id is null and lower(a.email) = lower(m.email);
end $$;

-- Fra 1.5.0: Nils og Mamma blir de voksne i familien f-1, med emnene de hadde. Bare når familien ikke
-- har noen voksne ennå. Appen lar ikke familien fjerne den siste voksne.
do $$
begin
  if exists (select 1 from public.families where id = 'f-1')
    and not exists (select 1 from public.adults where family_id = 'f-1') then
    insert into public.adults (family_id, id, name, ntfy_topic, position)
    select 'f-1', 'nils', 'Nils', f.ntfy_nils, 0 from public.families f where f.id = 'f-1'
    union all
    select 'f-1', 'mor', 'Mamma', f.ntfy_mor, 1 from public.families f where f.id = 'f-1';
  end if;
end $$;

-- Fra 1.9.0: de gamle emnene i families tømmes når de er flyttet til de voksne. Alle i familien kan
-- lese families, også barna.
update public.families f
  set ntfy_nils = '', ntfy_mor = ''
  where (f.ntfy_nils <> '' or f.ntfy_mor <> '')
    and exists (select 1 from public.adults a where a.family_id = f.id);

alter table public.children alter column family_id set not null;
alter table public.chores alter column family_id set not null;
alter table public.duties alter column family_id set not null;
alter table public.periods alter column family_id set not null;
alter table public.chore_instances alter column family_id set not null;
alter table public.payouts alter column family_id set not null;
alter table public.duty_checks alter column family_id set not null;
alter table public.reminder_log alter column family_id set not null;
alter table public.missions alter column family_id set not null;
alter table public.allowed_emails alter column family_id set not null;
alter table public.members alter column family_id set not null;

-- Grenser mot misbruk (fra 1.9.0). Alle familiene deler databasen, så ingen skal kunne skrive
-- vilkårlig store rader. Grensene er romslige. Appen har lavere grenser i skjemaene (LIMITS i
-- js/logic.js). Regelen legges på uten å sjekke gamle rader (not valid), og sjekkes etterpå.
-- Er en gammel rad for stor, står det en advarsel i SQL Editor. Nye og endrede rader må holde seg
-- innenfor grensen.
do $$
declare
  rule record;
begin
  for rule in
    select * from (values
      ('chores', 'chores_size_check',
        'char_length(title) <= 200 and char_length(instructions) <= 10000'
        || ' and char_length(coalesce(instruction_image, '''')) <= 400000'
        || ' and char_length(done_criteria::text) <= 10000'
        || ' and (jsonb_typeof(done_criteria) <> ''array'' or jsonb_array_length(done_criteria) <= 30)'
        || ' and char_length(coalesce(choice_group, '''')) <= 80'),
      ('chore_instances', 'chore_instances_size_check',
        'char_length(title) <= 200 and char_length(instructions) <= 10000'
        || ' and char_length(coalesce(instruction_image, '''')) <= 400000'
        || ' and char_length(done_criteria::text) <= 10000 and char_length(criteria_done::text) <= 10000'
        || ' and char_length(coalesce(choice_group, '''')) <= 80'
        || ' and char_length(coalesce(review_note, '''')) <= 2000'),
      ('duties', 'duties_size_check', 'char_length(title) <= 200'),
      ('periods', 'periods_size_check',
        'char_length(coalesce(feedback, '''')) <= 2000 and char_length(picks::text) <= 20000'
        || ' and char_length(requirements::text) <= 20000'),
      ('payouts', 'payouts_size_check', 'char_length(detail::text) <= 20000 and char_length(payer) <= 80'),
      ('children', 'children_size_check', 'char_length(name) <= 60 and char_length(ntfy_topic) <= 200'),
      ('allowed_emails', 'allowed_emails_size_check', 'char_length(email) <= 254 and char_length(display_name) <= 80'),
      ('members', 'members_size_check', 'char_length(email) <= 254 and char_length(display_name) <= 80'),
      ('families', 'families_size_check', 'char_length(ntfy_nils) <= 200 and char_length(ntfy_mor) <= 200')
    ) as r (tab, name, expr)
  loop
    execute format('alter table public.%I drop constraint if exists %I', rule.tab, rule.name);
    execute format('alter table public.%I add constraint %I check (%s) not valid', rule.tab, rule.name, rule.expr);
    begin
      execute format('alter table public.%I validate constraint %I', rule.tab, rule.name);
    exception when check_violation then
      raise warning 'Noen rader i % er større enn grensen i %. De kan leses, men ikke endres før de er kortere.',
        rule.tab, rule.name;
    end;
  end loop;
end $$;

-- DATA-05 (fra 1.18.0): oppholdet er kortere enn syklusen, som i normalizeChild i js/logic.js. Ellers
-- overlapper to uker, og to uker kan være åpne samtidig. Regelen legges på uten å sjekke gamle rader
-- (not valid), og sjekkes etterpå. Er en gammel rad feil, står det en advarsel i SQL Editor. Appen retter
-- verdien neste gang barnet lagres.
do $$
begin
  alter table public.children drop constraint if exists children_stay_check;
  alter table public.children add constraint children_stay_check check (stay_days < cycle_days) not valid;
  begin
    alter table public.children validate constraint children_stay_check;
  exception when check_violation then
    raise warning 'Et barn er like mange dager hos dere som hele syklusen, eller flere. Lagre barnet under Mer → Barna, så rettes det.';
  end;
end $$;

-- Én rad per konto og familie. Samme e-post kan stå i familielisten til flere familier.
do $$
begin
  if (select array_length(conkey, 1) from pg_constraint
      where conname = 'members_pkey' and conrelid = 'public.members'::regclass) = 1 then
    alter table public.members drop constraint members_pkey;
    alter table public.members add constraint members_pkey primary key (user_id, family_id);
  end if;
  if (select array_length(conkey, 1) from pg_constraint
      where conname = 'allowed_emails_pkey' and conrelid = 'public.allowed_emails'::regclass) = 1 then
    alter table public.allowed_emails drop constraint allowed_emails_pkey;
    alter table public.allowed_emails add constraint allowed_emails_pkey primary key (family_id, email);
  end if;
end $$;
alter table public.members drop constraint if exists members_email_key;
-- Fra 1.10.0 har en telefon som logget inn med kode, ingen e-post (email er tom). Flere slike kan være
-- med i samme familie, så indeksen gjelder bare rader med e-post.
do $$
begin
  if exists (
    select 1 from pg_index
    where indexrelid = to_regclass('public.members_family_email') and indpred is null
  ) then
    drop index public.members_family_email;
  end if;
end $$;
create unique index if not exists members_family_email on public.members (family_id, lower(email)) where email <> '';

-- Primærnøkkelen (user_id, family_id) dekker oppslag på user_id, så en egen indeks trengs ikke.
drop index if exists public.members_user;
create index if not exists children_family on public.children (family_id);
create index if not exists chores_family on public.chores (family_id);
create index if not exists duties_family on public.duties (family_id);
create index if not exists periods_family on public.periods (family_id);
create index if not exists chore_instances_family on public.chore_instances (family_id);
create index if not exists payouts_family on public.payouts (family_id);
create index if not exists duty_checks_family on public.duty_checks (family_id);
create index if not exists missions_family on public.missions (family_id);
-- Fra 1.20.0 (DB-02 og DB-03). claim_membership og invitasjonene søker i familielisten med lower(email),
-- på tvers av familiene. Oppslag per barn (maintain_periods, child_action, påminnelsen og sletting av et
-- barn) bruker child_id. Uten indeks blir det et søk gjennom hele tabellen når det er mange familier.
create index if not exists allowed_emails_lower_email on public.allowed_emails (lower(email));
create index if not exists chore_instances_child on public.chore_instances (child_id);
create index if not exists periods_child on public.periods (child_id, start_date);
create index if not exists payouts_child on public.payouts (child_id);
create index if not exists duty_checks_child on public.duty_checks (child_id);
create index if not exists reminder_log_family on public.reminder_log (family_id);

-- Hver rad hører til familien til barnet den gjelder, og alt den peker på, må være i samme familie.
-- En familie kan heller ikke ta en id den andre familien vil bruke senere: nye uker, oppgaver i uken,
-- utbetalinger og avhukede plikter må ha id-en appen og databasen lager selv, med barnet eller uken i.
-- Raden finnes fra før (upsert av en gammel rad): da sjekkes ikke id-en, bare familien.
create or replace function public.guard_family()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fam text;
  other text;
  other_child text;
  known boolean := false;
begin
  if tg_op = 'UPDATE' and old.family_id is not null and new.family_id is distinct from old.family_id then
    raise exception 'en rad kan ikke flyttes til en annen familie';
  end if;
  if tg_table_name not in ('children', 'adults') then
    if new.child_id is not null then
      fam := public.child_family(new.child_id);
      if fam is null then
        raise exception 'barnet finnes ikke';
      end if;
      if new.family_id is not null and new.family_id <> fam then
        raise exception 'barnet hører til en annen familie';
      end if;
      new.family_id := fam;
    end if;
  end if;
  -- En eldre versjon av appen sender ikke familien. Er kontoen med i én familie, gjelder den.
  if new.family_id is null and auth.uid() is not null then
    select min(family_id) into fam from public.members where user_id = auth.uid() having count(*) = 1;
    new.family_id := fam;
  end if;
  if new.family_id is null then
    raise exception 'raden mangler familie';
  end if;
  fam := new.family_id;

  if tg_table_name not in ('allowed_emails', 'reminder_log', 'adults') then
    execute format('select exists (select 1 from public.%I where id = $1)', tg_table_name) into known using new.id;
  end if;

  if tg_table_name in ('children', 'chores', 'duties') then
    if tg_op = 'INSERT' and not known and new.id !~ '^[a-z0-9][a-z0-9-]{0,63}$' then
      raise exception 'ugyldig id. Bruk små bokstaver, tall og bindestrek';
    end if;
  elsif tg_table_name = 'periods' then
    if tg_op = 'INSERT' and not known and new.id is distinct from new.child_id || '_' || new.start_date::text then
      raise exception 'uken må ha id-en barn_startdato';
    end if;
  elsif tg_table_name = 'chore_instances' then
    select family_id, child_id into other, other_child from public.periods where id = new.period_id;
    if other is distinct from fam or other_child is distinct from new.child_id then
      raise exception 'oppgaven og uken hører ikke sammen';
    end if;
    if new.chore_id is not null then
      select family_id into other from public.chores where id = new.chore_id;
      if found and other <> fam then
        raise exception 'oppgaven hører til en annen familie';
      end if;
    end if;
    if new.mission_id is not null then
      select family_id into other from public.missions where id = new.mission_id;
      if found and other <> fam then
        raise exception 'oppdraget hører til en annen familie';
      end if;
    end if;
    if new.taken_by is not null and public.child_family(new.taken_by) is distinct from fam then
      raise exception 'barnet som tok oppgaven, hører til en annen familie';
    end if;
    if new.origin_period_id is not null then
      select family_id into other from public.periods where id = new.origin_period_id;
      if found and other <> fam then
        raise exception 'uken oppgaven startet i, hører til en annen familie';
      end if;
    end if;
    if tg_op = 'INSERT' and not known
      and new.id is distinct from 'i-' || new.period_id || '-' || coalesce(new.chore_id, new.mission_id, '') then
      raise exception 'oppgaven i uken må ha id-en i-uke-oppgave';
    end if;
  elsif tg_table_name = 'payouts' then
    select family_id, child_id into other, other_child from public.periods where id = new.period_id;
    if found and (other <> fam or other_child is distinct from new.child_id) then
      raise exception 'utbetalingen og uken hører ikke sammen';
    end if;
    if tg_op = 'INSERT' and not known and left(new.id, char_length('pay-' || new.period_id || '-')) is distinct from 'pay-' || new.period_id || '-' then
      raise exception 'utbetalingen må ha id-en pay-uke-…';
    end if;
  elsif tg_table_name = 'duty_checks' then
    select family_id into other from public.duties where id = new.duty_id;
    if (found and other <> fam) or (not found and not known) then
      raise exception 'plikten hører til en annen familie';
    end if;
    if tg_op = 'INSERT' and not known
      and new.id is distinct from new.duty_id || '|' || new.child_id || '|' || new.day::text then
      raise exception 'avhukingen må ha id-en plikt|barn|dag';
    end if;
  elsif tg_table_name = 'missions' then
    if new.instance_id is not null then
      select family_id into other from public.chore_instances where id = new.instance_id;
      if found and other <> fam then
        raise exception 'oppgaven hører til en annen familie';
      end if;
    end if;
  end if;
  return new;
end;
$$;

do $$
declare
  tab text;
begin
  foreach tab in array array[
    'children', 'chores', 'duties', 'periods', 'chore_instances', 'payouts',
    'duty_checks', 'reminder_log', 'missions', 'allowed_emails', 'adults'
  ]
  loop
    execute format('drop trigger if exists guard_family on public.%I', tab);
    execute format(
      'create trigger guard_family before insert or update on public.%I for each row execute function public.guard_family()',
      tab
    );
  end loop;
end $$;

-- Hvor mange barn, oppgaver, plikter, kontoer og voksne en familie kan ha (fra 1.9.0). Det samme
-- står i LIMITS og MAX_ADULTS i js/logic.js. Gjelder bare nye rader: en upsert av en rad som finnes,
-- slipper gjennom. Kjøres etter guard_family (navnene sorteres), så family_id er satt.
create or replace function public.guard_family_size()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  most int;
  label text;
  have int;
  known boolean;
begin
  case tg_table_name
    when 'children' then most := 12; label := 'barn';
    when 'chores' then most := 200; label := 'oppgaver';
    when 'duties' then most := 50; label := 'hverdagsplikter';
    when 'allowed_emails' then most := 30; label := 'kontoer';
    when 'adults' then most := 6; label := 'voksne';
  end case;
  if tg_table_name = 'allowed_emails' then
    select exists (select 1 from public.allowed_emails where family_id = new.family_id and email = new.email) into known;
  elsif tg_table_name = 'adults' then
    select exists (select 1 from public.adults where family_id = new.family_id and id = new.id) into known;
  else
    execute format('select exists (select 1 from public.%I where id = $1)', tg_table_name) into known using new.id;
  end if;
  if known then
    return new;
  end if;
  -- To lagringer samtidig skal ikke gå forbi grensen.
  perform pg_advisory_xact_lock(hashtext('fugl-size|' || tg_table_name || '|' || new.family_id));
  execute format('select count(*) from public.%I where family_id = $1', tg_table_name) into have using new.family_id;
  if have >= most then
    raise exception 'familien kan ha høyst % %', most, label;
  end if;
  return new;
end;
$$;

do $$
declare
  tab text;
begin
  foreach tab in array array['children', 'chores', 'duties', 'allowed_emails', 'adults']
  loop
    execute format('drop trigger if exists guard_family_size on public.%I', tab);
    execute format(
      'create trigger guard_family_size before insert on public.%I for each row execute function public.guard_family_size()',
      tab
    );
  end loop;
end $$;

-- Sanntid for tabellene appen viser. Slettinger i sanntid filtreres ikke av RLS, så
-- e-postlisten, medlemskapene og den gamle innstillingstabellen er ikke med:
-- da ville alle innloggede fått e-posten og familien når en konto fjernes.
do $$
declare
  tab text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach tab in array array[
    'families', 'adults', 'children', 'chores', 'duties',
    'periods', 'chore_instances', 'payouts', 'duty_checks', 'missions', 'goals'
  ]
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tab);
    exception when duplicate_object then
      null;
    end;
  end loop;
  -- reminder_log er ute fra 1.20.0 (RT-01). Appen lytter ikke på den, og hver påminnelse ga sanntid en
  -- endring å lese og forkaste.
  foreach tab in array array['allowed_emails', 'members', 'settings', 'reminder_log']
  loop
    if exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tab
    ) then
      execute format('alter publication supabase_realtime drop table public.%I', tab);
    end if;
  end loop;
end $$;

-- Medlemskap krever bekreftet e-post. Slettingen må committes, så funksjonen
-- returnerer jsonb i stedet for å kaste: en exception ville rullet slettingen tilbake.
-- Kontoen får én rad i members for hver familie der e-posten står i familielisten.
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
  invites jsonb;
  deleted jsonb;
  deleted_message constant text := 'Familien er slettet. Du kan angre i sju dager.';
begin
  -- Fra 1.12.0: familier som ble slettet for mer enn sju dager siden, slettes for godt her og i påminnelsen.
  -- En feil her skal ikke stoppe innloggingen. Da prøver påminnelsen eller neste innlogging igjen.
  -- Fra 1.20.0 (DB-02) bare når det finnes noe å slette. Blokken med exception er en egen transaksjon
  -- inne i transaksjonen, og den kostet noe ved hver innlasting, også når det ikke var noe å slette.
  if exists (select 1 from public.families where deleted_at < now() - interval '7 days') then
    begin
      perform public.purge_deleted_families();
    exception when others then
      raise warning 'purge_deleted_families: %', sqlerrm;
    end;
  end if;
  -- Slettede familier der kontoen var forelder. De kan hentes tilbake med restore_family.
  select coalesce(jsonb_agg(jsonb_build_object(
      'family_id', f.id, 'family_name', f.name, 'deleted_at', f.deleted_at,
      'purge_at', f.deleted_at + interval '7 days', 'deleted_by', coalesce(f.deleted_by, '')
    ) order by f.deleted_at desc, f.id), '[]'::jsonb)
    into deleted
    from public.deleted_members d
    join public.families f on f.id = d.family_id
    where d.user_id = auth.uid() and d.role = 'parent' and f.deleted_at is not null;
  select lower(email), email_confirmed_at into user_email, confirmed_at
  from auth.users where id = auth.uid();
  if coalesce(user_email, '') = '' or confirmed_at is null then
    delete from public.members where user_id = auth.uid() and via = 'email';
    -- En telefon som logget inn med kode (fra 1.10.0), har ingen e-post, men er med i familien.
    if exists (select 1 from public.members where user_id = auth.uid()) then
      return jsonb_build_object('ok', true, 'deleted', deleted);
    end if;
    if jsonb_array_length(deleted) > 0 then
      return jsonb_build_object('ok', false, 'deleted', deleted, 'message', deleted_message);
    end if;
    if coalesce(user_email, '') = '' then
      return jsonb_build_object(
        'ok', false,
        'message', 'Denne telefonen er ikke med i noen familie ennå. Skriv inn koden du har fått av en voksen.'
      );
    end if;
    return jsonb_build_object(
      'ok', false,
      'message', format('E-posten %s er ikke bekreftet, så kontoen fikk ingen rolle.', user_email)
    );
  end if;
  -- En familie som har fjernet e-posten fra familielisten, gir ikke lenger tilgang.
  delete from public.members m
    where m.user_id = auth.uid() and m.via = 'email'
      and not exists (
        select 1 from public.allowed_emails a
        where a.family_id = m.family_id and lower(a.email) = user_email
      );
  -- Medlemskapene som finnes, følger familielisten: rolle, navn og barn. Fra 1.20.0 (DB-02) bare når noe
  -- er forskjellig. Før ble raden skrevet ved hver innlasting, 738 ganger for 3 rader i familiens database.
  update public.members m
    set email = user_email, role = a.role, display_name = a.display_name, child_id = a.child_id
    from public.allowed_emails a
    where m.user_id = auth.uid() and m.via = 'email'
      and a.family_id = m.family_id and lower(a.email) = user_email
      and (m.email, m.role, m.display_name, m.child_id) is distinct from (user_email, a.role, a.display_name, a.child_id);
  -- Fra 1.11.0 (SEC-06): står e-posten i familielisten til en familie kontoen ikke er med i, er det en
  -- invitasjon. Den må godtas med accept_invite. Ingen blir med i en familie uten å ha sagt ja.
  select coalesce(jsonb_agg(jsonb_build_object(
      'family_id', a.family_id, 'family_name', f.name, 'role', a.role, 'child_name', coalesce(c.name, '')
    ) order by f.name, a.family_id), '[]'::jsonb)
    into invites
    from public.allowed_emails a
    join public.families f on f.id = a.family_id and f.deleted_at is null
    left join public.children c on c.id = a.child_id
    where lower(a.email) = user_email
      and not exists (select 1 from public.members m where m.user_id = auth.uid() and m.family_id = a.family_id);
  if not exists (select 1 from public.members where user_id = auth.uid()) then
    return jsonb_build_object(
      'ok', false,
      'invites', invites,
      'deleted', deleted,
      'message', case
        when jsonb_array_length(invites) > 0 then 'Du er invitert til en familie. Velg om du vil bli med.'
        when jsonb_array_length(deleted) > 0 then deleted_message
        else format('E-posten %s ligger ikke i familielisten, så kontoen fikk ingen rolle.', user_email) end
    );
  end if;
  return jsonb_build_object('ok', true, 'invites', invites, 'deleted', deleted);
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
    delete from public.members
      where family_id = old.family_id and lower(email) = lower(old.email) and via = 'email';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  update public.members
    set role = new.role, display_name = new.display_name, email = lower(new.email), child_id = new.child_id
    where family_id = new.family_id and lower(email) = lower(new.email) and via = 'email';
  return new;
end;
$$;

drop trigger if exists sync_allowed_member on public.allowed_emails;
create trigger sync_allowed_member
  after update or delete on public.allowed_emails
  for each row execute function public.sync_allowed_member();

-- En forelder kan ikke fjerne sin egen konto eller gjøre seg selv til barn fra appen. Den som gjør det,
-- er alltid forelder selv, så familien har alltid minst én forelder igjen. SQL Editor (uten innlogget
-- bruker) kan fortsatt alt, for eksempel legge inn den første e-posten.
create or replace function public.guard_own_account()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    return coalesce(new, old);
  end if;
  -- delete_family sletter alle kontoene, også sin egen.
  if tg_op = 'DELETE' and coalesce(current_setting('fugl.delete_family', true), '') = old.family_id then
    return old;
  end if;
  if tg_op = 'UPDATE' and new.role = old.role and lower(new.email) = lower(old.email) then
    return new;
  end if;
  if exists (
    select 1 from public.members
    where user_id = auth.uid() and family_id = old.family_id and lower(email) = lower(old.email)
  ) then
    raise exception 'du kan ikke fjerne din egen konto eller endre rollen din. Be en annen forelder gjøre det';
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists guard_own_account on public.allowed_emails;
create trigger guard_own_account
  before update or delete on public.allowed_emails
  for each row execute function public.guard_own_account();

-- Barnet skriver ikke direkte i uker og oppgaver. Handlingene under sjekker reglene.
drop policy if exists periods_insert on public.periods;
create policy periods_insert on public.periods
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists periods_update on public.periods;
create policy periods_update on public.periods
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));

drop policy if exists instances_insert on public.chore_instances;
create policy instances_insert on public.chore_instances
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists instances_update on public.chore_instances;
create policy instances_update on public.chore_instances
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists instances_delete on public.chore_instances;
create policy instances_delete on public.chore_instances
  for delete to authenticated using (family_id in (select public.parent_families()));

drop policy if exists checks_write on public.duty_checks;
drop policy if exists checks_insert on public.duty_checks;
create policy checks_insert on public.duty_checks
  for insert to authenticated with check (family_id in (select public.parent_families()));
drop policy if exists checks_update on public.duty_checks;
create policy checks_update on public.duty_checks
  for update to authenticated
  using (family_id in (select public.parent_families()))
  with check (family_id in (select public.parent_families()));
drop policy if exists checks_delete on public.duty_checks;
create policy checks_delete on public.duty_checks
  for delete to authenticated using (family_id in (select public.parent_families()));

-- Barnet som har tatt en felles oppgave i en uke som overlapper. Avhuket, venter eller godkjent teller.
create or replace function public.shared_claimer(p_chore text, p_child text, p_start date, p_end date)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select o.child_id
  from public.chore_instances o
  join public.periods op on op.id = o.period_id
  where o.chore_id = p_chore and o.shared and o.child_id <> p_child
    and o.family_id = public.child_family(p_child)
    and ((o.status = 'open' and o.checked) or o.status in ('pending', 'approved'))
    and op.start_date <= p_end and op.end_date >= p_start
  order by o.child_id
  limit 1
$$;

-- Legger godkjente oppdrag som ikke har fått en uke ennå, i barnets åpne uke.
-- Kalles bare fra maintain_periods og child_action, med en uke som er åpen i dag.
create or replace function public.place_missions(p_child text, p_period text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.chore_instances (
    id, period_id, child_id, chore_id, mission_id, origin_period_id, shared, taken_by, title, amount_kr,
    done_criteria, criteria_done, instructions, instruction_image, eget_omrade, choice_group,
    sort_order, status, checked
  )
  select
    'i-' || p_period || '-' || m.id, p_period, p_child, null, m.id, p_period, false, null, m.title, m.amount_kr,
    '[]'::jsonb, '[]'::jsonb, m.solution, null, false, null,
    1000, 'open', false
  from public.missions m
  where m.child_id = p_child and m.status = 'accepted' and m.instance_id is null
  on conflict do nothing;
  update public.missions m
    set instance_id = i.id
    from public.chore_instances i
    where i.mission_id = m.id and m.child_id = p_child and m.status = 'accepted' and m.instance_id is null;
end;
$$;

create or replace function public.maintain_periods()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  kid public.children%rowtype;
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
  elsif not exists (select 1 from public.members where user_id = auth.uid()) then
    raise exception 'ikke medlem';
  end if;
  perform set_config('fugl.trusted', '1', true);

  -- En innlogget bruker vedlikeholder bare sine egne familier. Service-nøkkelen og SQL Editor tar alle.
  -- Har familien slått på auto_submit, sendes det som er huket av og har alle punktene sjekket, inn
  -- som om barnet trykket på ukens siste dag. Resten blir «Ikke gjort». forfeitOpen i js/logic.js
  -- gjør det samme. Endres regelen, må begge endres.
  update public.chore_instances i
    set status = 'pending', submitted_on = p.end_date, review_note = null
    from public.periods p
    join public.families f on f.id = p.family_id
    where i.period_id = p.id and i.status = 'open' and i.checked and p.end_date < today and f.auto_submit
      and not exists (
        select 1 from jsonb_array_elements_text(i.done_criteria) needed
        where not (i.criteria_done ? needed)
      )
      and (auth.uid() is null or public.is_member(p.family_id));
  update public.chore_instances i
    set status = 'missed', checked = false, criteria_done = '[]'::jsonb
    from public.periods p
    where i.period_id = p.id and i.status = 'open' and p.end_date < today
      and (auth.uid() is null or public.is_member(p.family_id));
  update public.periods
    set closed = true, requirements_frozen = true
    where end_date < today and closed = false
      and (auth.uid() is null or public.is_member(family_id));

  for kid in
    select * from public.children
    where auth.uid() is null or public.is_member(family_id)
    order by family_id, position, id
  loop
    if today < kid.anchor_date then
      continue;
    end if;
    days := today - kid.anchor_date;
    idx := days / kid.cycle_days;
    pos := days % kid.cycle_days;
    if pos > kid.stay_days then
      continue;
    end if;
    period_start := kid.anchor_date + (idx * kid.cycle_days);
    period_end := period_start + kid.stay_days;
    period_key := kid.id || '_' || period_start::text;

    insert into public.periods (id, child_id, start_date, end_date, period_index)
    values (period_key, kid.id, period_start, period_end, idx)
    on conflict (id) do nothing;

    if exists (select 1 from public.periods where id = period_key and not closed) then
      perform public.place_missions(kid.id, period_key);
    end if;

    if exists (select 1 from public.periods where id = period_key and (closed or requirements_frozen)) then
      continue;
    end if;

    -- Felles oppgaver er bare barnets egen families.
    select coalesce(jsonb_agg(id order by position), '[]'::jsonb) into fixed_ids
    from public.chores
    where active and family_id = kid.family_id and (child_id is null or child_id = kid.id)
      and (eget_omrade or nullif(btrim(choice_group), '') is null);

    select coalesce(jsonb_agg(jsonb_build_object('name', choice_group, 'pick', least(coalesce(pick, 1), chores))), '[]'::jsonb)
      into group_json
    from (
      select choice_group,
             min(choice_pick) as pick,
             count(*) as chores
      from public.chores
      where active and family_id = kid.family_id and (child_id is null or child_id = kid.id)
        and not eget_omrade and nullif(btrim(choice_group), '') is not null
      group by choice_group
    ) grouped;

    -- Bare når noe er endret. En oppdatering uten endring gir likevel en hendelse i sanntid, og barnets
    -- app lastet da familien på nytt, kjørte vedlikeholdet igjen og fikk en ny hendelse, i det uendelige
    -- (fra 1.19.0, LIVE-01).
    update public.periods
      set requirements = jsonb_build_object('fixedIds', fixed_ids, 'groups', group_json),
          menu_created = true
      where id = period_key and not requirements_frozen and not closed
        and (requirements is distinct from jsonb_build_object('fixedIds', fixed_ids, 'groups', group_json)
          or menu_created is distinct from true);

    insert into public.chore_instances (
      id, period_id, child_id, chore_id, origin_period_id, shared, taken_by, title, amount_kr,
      done_criteria, criteria_done, instructions, instruction_image, eget_omrade, choice_group,
      sort_order, status, checked
    )
    select
      'i-' || period_key || '-' || c.id,
      period_key, kid.id, c.id, period_key, c.child_id is null, claim.claimer, c.title, c.amount_kr,
      c.done_criteria, '[]'::jsonb, c.instructions, null, c.eget_omrade, null,
      c.position, case when claim.claimer is null then 'open' else 'taken' end, false
    from public.chores c
    cross join lateral (
      select case when c.child_id is null
        then public.shared_claimer(c.id, kid.id, period_start, period_end)
      end as claimer
    ) claim
    where c.active and c.family_id = kid.family_id and (c.child_id is null or c.child_id = kid.id)
      and (c.eget_omrade or nullif(btrim(c.choice_group), '') is null)
      and not exists (
        select 1 from public.chore_instances i
        where i.period_id = period_key and i.chore_id = c.id
      );
  end loop;
end;
$$;

-- Huker av eller angrer på en oppgave. En felles oppgave tas fra søsken med uke samtidig,
-- og kommer tilbake hos dem hvis barnet angrer mens uken deres fortsatt er åpen.
create or replace function public.apply_checked(p_id text, p_checked boolean, p_done jsonb, p_today date)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item public.chore_instances%rowtype;
  period public.periods%rowtype;
begin
  select * into item from public.chore_instances where id = p_id;
  select * into period from public.periods where id = item.period_id;
  if p_checked and not item.checked and item.shared
    and public.shared_claimer(item.chore_id, item.child_id, period.start_date, period.end_date) is not null then
    raise exception 'et søsken har allerede tatt denne oppgaven';
  end if;
  update public.chore_instances
    set checked = p_checked,
        criteria_done = p_done,
        review_note = case when p_checked then null else review_note end
    where id = item.id;
  if not item.shared or p_checked = item.checked then
    return;
  end if;
  if p_checked then
    update public.chore_instances o
      set status = 'taken', taken_by = item.child_id, checked = false, criteria_done = '[]'::jsonb
      from public.periods op
      where op.id = o.period_id and o.chore_id = item.chore_id and o.shared
        and o.family_id = item.family_id
        and o.child_id <> item.child_id and o.status = 'open'
        and op.start_date <= period.end_date and op.end_date >= period.start_date;
  else
    update public.chore_instances o
      set status = 'open', taken_by = null
      from public.periods op
      where op.id = o.period_id and o.chore_id = item.chore_id and o.status = 'taken'
        and o.family_id = item.family_id
        and o.taken_by = item.child_id and not op.closed and op.end_date >= p_today
        and op.start_date <= period.end_date and op.end_date >= period.start_date;
  end if;
end;
$$;

-- Varsler fra databasen (fra 1.9.0). Når barnet sender inn uken, sender et anbud eller svarer på et
-- motbud, varsles de voksne herfra. Barnets telefon kan da ikke lese emnene deres (adults_read).
-- pg_net sender etter at handlingen er lagret. Rulles handlingen tilbake, sendes ingenting.
-- Uten pg_net sendes ingenting, og schema_version.notify blir false, så foreldrene får beskjed.
do $$
begin
  create extension if not exists pg_net with schema extensions;
exception when others then
  raise warning 'pg_net er ikke slått på (%). Slå det på i Supabase → Database → Extensions og kjør filen på nytt. Uten pg_net får de voksne ikke varsel når barnet sender inn uken.', sqlerrm;
end $$;

-- Sender ett varsel til hvert emne med ntfy.sh. Feiler sendingen, stopper ikke barnets handling.
create or replace function public.send_ntfy(p_topics text[], p_title text, p_body text, p_tags text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  topic text;
  sent int := 0;
begin
  if to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is null then
    return 0;
  end if;
  for topic in
    select distinct btrim(t) from unnest(p_topics) t where btrim(coalesce(t, '')) <> ''
  loop
    execute 'select net.http_post($1, $2, ''{}''::jsonb, $3, 5000)'
      using 'https://ntfy.sh/',
        jsonb_build_object(
          'topic', topic, 'title', p_title, 'message', p_body,
          'tags', to_jsonb(string_to_array(coalesce(p_tags, ''), ','))
        ),
        '{"Content-Type": "application/json"}'::jsonb;
    sent := sent + 1;
  end loop;
  return sent;
exception when others then
  raise warning 'varselet ble ikke sendt: %', sqlerrm;
  return 0;
end;
$$;

-- Varsler alle de voksne i barnets familie som har et emne.
create or replace function public.notify_adults(p_child text, p_title text, p_body text, p_tags text)
returns int
language sql
security definer
set search_path = public
as $$
  select public.send_ntfy(
    array(
      select a.ntfy_topic from public.adults a
      where a.family_id = public.child_family(p_child) and a.ntfy_topic <> ''
      order by a.position, a.id
    ),
    p_title, p_body, p_tags
  )
$$;

-- Som formatKr i js/logic.js: 1 250 kr.
create or replace function public.format_kr(amount int)
returns text
language sql
immutable
set search_path = public
as $$
  select regexp_replace(coalesce(amount, 0)::text, '(\d)(?=(\d{3})+$)', '\1' || chr(160), 'g') || ' kr'
$$;

-- Som formatRange i js/logic.js: 27. november–4. desember.
create or replace function public.format_range(p_start date, p_end date)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when date_trunc('month', p_start) = date_trunc('month', p_end) then
      extract(day from p_start)::int || '.–' || extract(day from p_end)::int || '. ' || m[extract(month from p_start)::int]
    when extract(year from p_start) = extract(year from p_end) then
      extract(day from p_start)::int || '. ' || m[extract(month from p_start)::int] || ' – '
        || extract(day from p_end)::int || '. ' || m[extract(month from p_end)::int]
    else
      extract(day from p_start)::int || '. ' || m[extract(month from p_start)::int] || ' ' || extract(year from p_start)::int
        || ' – ' || extract(day from p_end)::int || '. ' || m[extract(month from p_end)::int] || ' ' || extract(year from p_end)::int
  end
  from (select array['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august',
    'september', 'oktober', 'november', 'desember'] as m) months
$$;

create or replace function public.child_action(action text, payload jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  today date := (now() at time zone 'Europe/Oslo')::date;
  -- Barnet i payload.child_id, eller barnet kontoen er i én familie.
  me text := public.my_child(payload->>'child_id');
  instance public.chore_instances%rowtype;
  period public.periods%rowtype;
  chore public.chores%rowtype;
  neighbor public.chore_instances%rowtype;
  group_name text;
  group_pick int;
  picked int;
  criterion text;
  done_list jsonb;
  all_done boolean;
  mission public.missions%rowtype;
  m_title text;
  m_problem text;
  m_solution text;
  m_price int;
  g_title text;
  g_target int;
  n_name text;
  n_lines text;
  n_missed text;
begin
  if me is null then
    if not exists (select 1 from public.members where user_id = auth.uid() and role = 'child') then
      raise exception 'bare barnet kan gjøre dette';
    end if;
    if nullif(payload->>'child_id', '') is null
      and exists (select 1 from public.members where user_id = auth.uid() and role = 'child' and child_id is null) then
      raise exception 'kontoen er ikke koblet til et barn. En forelder må velge barnet under Mer → Kontoer.';
    end if;
    raise exception 'velg hvilket barn du er';
  end if;
  perform set_config('fugl.trusted', '1', true);
  perform public.maintain_periods();

  if action = 'maintain' then
    return;
  elsif action in ('set_checked', 'set_criterion') then
    select * into instance from public.chore_instances where id = payload->>'instance_id' and child_id = me;
    if instance.id is not null and instance.shared then
      -- Lås alle kopiene i samme rekkefølge, så to søsken ikke tar samme oppgave samtidig.
      perform 1 from public.chore_instances
        where chore_id = instance.chore_id and shared and family_id = instance.family_id
        order by id for update;
      select * into instance from public.chore_instances where id = instance.id;
    end if;
    if instance.status = 'taken' then
      raise exception 'et søsken har allerede tatt denne oppgaven';
    end if;
    if instance.id is null or instance.status <> 'open' then
      raise exception 'oppgaven kan ikke endres';
    end if;
    select * into period from public.periods where id = instance.period_id;
    if period.closed or today < period.start_date or today > period.end_date then
      raise exception 'uken er ikke åpen';
    end if;
    if action = 'set_checked' then
      if coalesce((payload->>'checked')::boolean, false) then
        perform public.apply_checked(instance.id, true, instance.done_criteria, today);
      else
        perform public.apply_checked(instance.id, false, '[]'::jsonb, today);
      end if;
      return;
    end if;
    criterion := payload->>'criterion';
    if not (instance.done_criteria ? criterion) then
      raise exception 'punktet finnes ikke';
    end if;
    if coalesce((payload->>'done')::boolean, false) then
      select coalesce(jsonb_agg(distinct value), '[]'::jsonb) into done_list
      from jsonb_array_elements_text(instance.criteria_done || jsonb_build_array(criterion));
    else
      select coalesce(jsonb_agg(value), '[]'::jsonb) into done_list
      from jsonb_array_elements_text(instance.criteria_done) value
      where value <> criterion;
    end if;
    all_done := not exists (
      select 1 from jsonb_array_elements_text(instance.done_criteria) needed
      where not (done_list ? needed)
    );
    if all_done = instance.checked then
      update public.chore_instances set criteria_done = done_list where id = instance.id;
    else
      perform public.apply_checked(instance.id, all_done, done_list, today);
    end if;
  elsif action = 'move' then
    select * into instance from public.chore_instances
      where id = payload->>'instance_id' and child_id = me and status = 'open';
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
    select * into period from public.periods where id = payload->>'period_id' and child_id = me;
    select * into chore from public.chores
      where id = payload->>'chore_id' and active and child_id = me;
    if period.id is null or chore.id is null or period.closed or today < period.start_date or today > period.end_date then
      raise exception 'uken er ikke åpen';
    end if;
    group_name := nullif(btrim(chore.choice_group), '');
    if chore.eget_omrade or group_name is null then
      raise exception 'oppgaven er ikke et valg';
    end if;
    select least(coalesce(min(choice_pick), 1), count(*)::int) into group_pick
    from public.chores
    where active and child_id = me and not eget_omrade and btrim(choice_group) = group_name;
    select count(*) into picked from public.chore_instances
      where period_id = period.id and choice_group = group_name and status <> 'missed';
    if picked >= group_pick then
      raise exception 'du kan ikke velge flere';
    end if;
    if exists (select 1 from public.chore_instances where period_id = period.id and chore_id = chore.id) then
      raise exception 'den er allerede valgt';
    end if;
    insert into public.chore_instances (
      id, period_id, child_id, chore_id, origin_period_id, shared, title, amount_kr, done_criteria, criteria_done,
      instructions, instruction_image, eget_omrade, choice_group, sort_order, status, checked
    ) values (
      'i-' || period.id || '-' || chore.id, period.id, me, chore.id, period.id, false, chore.title, chore.amount_kr,
      chore.done_criteria, '[]'::jsonb, chore.instructions, null, false, group_name,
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
        and child_id = me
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
      where p.id = payload->>'period_id' and p.child_id = me;
  elsif action = 'submit_week' then
    select * into period from public.periods where id = payload->>'period_id' and child_id = me;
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
    -- Samme tekst som appen sendte før 1.9.0. To oppgaver med samme navn blir (1/2) og (2/2).
    select
      string_agg(x.label || ' (' || public.format_kr(x.amount_kr) || ')', E'\n' order by x.sort_order, x.id)
        filter (where x.status = 'pending'),
      string_agg(x.label, E'\n' order by x.sort_order, x.id)
        filter (where x.status = 'missed' and x.submitted_on is null)
      into n_lines, n_missed
      from (
        select i.id, i.status, i.submitted_on, i.amount_kr, i.sort_order,
          case when count(*) over same_title > 1
            then i.title || ' (' || row_number() over (same_title order by coalesce(c.position, i.sort_order), i.id)
              || '/' || count(*) over same_title || ')'
            else i.title
          end as label
        from public.chore_instances i
        left join public.chores c on c.id = i.chore_id
        where i.period_id = period.id
        window same_title as (partition by lower(btrim(i.title)))
      ) x;
    select name into n_name from public.children where id = me;
    perform public.notify_adults(me, 'Venter på godkjenning',
      n_name || ' har sendt inn uken ' || public.format_range(period.start_date, period.end_date) || '.'
        || E'\n\n' || coalesce(n_lines, '')
        || coalesce(E'\n\nIkke gjort, og gir ikke penger:\n' || n_missed, ''),
      'hatched_chick');
  elsif action = 'set_duty' then
    if not exists (
      select 1 from public.duties
      where id = payload->>'duty_id' and active and (child_id is null or child_id = me)
        and family_id = public.child_family(me)
    ) then
      raise exception 'plikten finnes ikke';
    end if;
    if coalesce((payload->>'done')::boolean, false) then
      insert into public.duty_checks (id, duty_id, child_id, day, done)
      values (payload->>'duty_id' || '|' || me || '|' || today::text, payload->>'duty_id', me, today, true)
      on conflict (id) do update set done = true;
    else
      delete from public.duty_checks
        where duty_id = payload->>'duty_id' and child_id = me and day = today;
    end if;
  elsif action = 'propose_mission' then
    m_title := btrim(coalesce(payload->>'title', ''));
    m_problem := btrim(coalesce(payload->>'problem', ''));
    m_solution := btrim(coalesce(payload->>'solution', ''));
    if m_title = '' then
      raise exception 'skriv hva du vil fikse';
    end if;
    if char_length(m_title) > 80 then
      raise exception 'navnet kan ha 80 tegn';
    end if;
    if m_problem = '' then
      raise exception 'skriv hva problemet er';
    end if;
    if m_solution = '' then
      raise exception 'skriv hvordan du vil løse det';
    end if;
    if char_length(m_problem) > 500 or char_length(m_solution) > 500 then
      raise exception 'problemet og løsningen kan ha 500 tegn hver';
    end if;
    if coalesce(payload->>'price_kr', '') !~ '^[0-9]{1,5}$' then
      raise exception 'skriv prisen som et helt tall, for eksempel 50';
    end if;
    m_price := (payload->>'price_kr')::int;
    if m_price < 1 or m_price > 10000 then
      raise exception 'skriv prisen som et helt tall, for eksempel 50';
    end if;
    -- Lås barnet, så to anbud samtidig ikke går forbi grensen.
    perform 1 from public.children where id = me for update;
    if (select count(*) from public.missions where child_id = me and status in ('proposed', 'countered')) >= 5 then
      raise exception 'du har allerede 5 forslag som venter på svar';
    end if;
    -- Mot misbruk: et barn som trekker og sender på nytt, kan ikke fylle databasen eller varsle i ett.
    if (select count(*) from public.missions where child_id = me and created_at > now() - interval '1 day') >= 20 then
      raise exception 'du har sendt 20 forslag det siste døgnet. Prøv igjen i morgen';
    end if;
    insert into public.missions (id, child_id, title, problem, solution, price_kr)
    values ('m-' || replace(gen_random_uuid()::text, '-', ''), me, m_title, m_problem, m_solution, m_price);
    select name into n_name from public.children where id = me;
    perform public.notify_adults(me, 'Nytt anbud fra ' || n_name,
      m_title || ': ' || public.format_kr(m_price) || E'\n\nProblemet: ' || m_problem
        || E'\nLøsningen: ' || m_solution || E'\n\nSvar under Godkjenn.',
      'bulb');
  elsif action = 'withdraw_mission' then
    update public.missions
      set status = 'withdrawn', decided_at = now()
      where id = payload->>'mission_id' and child_id = me and status in ('proposed', 'countered');
    if not found then
      raise exception 'forslaget kan ikke trekkes tilbake';
    end if;
  elsif action = 'answer_offer' then
    select * into mission from public.missions
      where id = payload->>'mission_id' and child_id = me and status = 'countered'
      for update;
    if mission.id is null then
      raise exception 'det er ingen ny pris å svare på';
    end if;
    if coalesce((payload->>'accept')::boolean, false) then
      update public.missions
        set status = 'accepted', amount_kr = offer_kr, decided_at = now()
        where id = mission.id;
      select * into period from public.periods
        where child_id = me and start_date <= today and end_date >= today and not closed;
      if period.id is not null then
        perform public.place_missions(me, period.id);
      end if;
    else
      update public.missions set status = 'withdrawn', decided_at = now() where id = mission.id;
    end if;
    select name into n_name from public.children where id = me;
    if coalesce((payload->>'accept')::boolean, false) then
      perform public.notify_adults(me, n_name || ' sa ja til motbudet',
        mission.title || ': ' || public.format_kr(mission.offer_kr) || '.', 'handshake');
    else
      perform public.notify_adults(me, n_name || ' sa nei takk til motbudet',
        mission.title || '. Anbudet er trukket.', 'hatched_chick');
    end if;
  elsif action = 'set_goal' then
    -- Lager et sparemål, eller endrer navnet og beløpet på målet barnet har. started_at endres ikke.
    g_title := btrim(coalesce(payload->>'title', ''));
    if g_title = '' then
      raise exception 'skriv hva du sparer til';
    end if;
    if char_length(g_title) > 40 then
      raise exception 'navnet på målet kan ha 40 tegn';
    end if;
    if coalesce(payload->>'target_kr', '') !~ '^[0-9]{1,6}$' then
      raise exception 'skriv beløpet som et helt tall fra 1 til 50 000, for eksempel 500';
    end if;
    g_target := (payload->>'target_kr')::int;
    if g_target < 1 or g_target > 50000 then
      raise exception 'skriv beløpet som et helt tall fra 1 til 50 000, for eksempel 500';
    end if;
    -- Lås barnet, så to forsøk samtidig ikke lager to mål.
    perform 1 from public.children where id = me for update;
    update public.goals set title = g_title, target_kr = g_target where child_id = me and ended_at is null;
    if not found then
      -- Mot misbruk: et nytt mål i ett kan ikke fylle databasen.
      if (select count(*) from public.goals where child_id = me and started_at > now() - interval '1 day') >= 20 then
        raise exception 'du har laget 20 sparemål det siste døgnet. Prøv igjen i morgen';
      end if;
      insert into public.goals (id, family_id, child_id, title, target_kr)
        select 'g-' || replace(gen_random_uuid()::text, '-', ''), c.family_id, me, g_title, g_target
        from public.children c where c.id = me;
    end if;
  elsif action = 'end_goal' then
    update public.goals set ended_at = now() where child_id = me and ended_at is null;
    if not found then
      raise exception 'du har ikke noe sparemål';
    end if;
  else
    raise exception 'ukjent handling';
  end if;
end;
$$;

-- Hvem som betaler uken, med de samme reglene som payerFor i js/logic.js (fra 1.19.0, PAY-01).
-- Endres regelen der, må den endres her. Ukens valg (payer_override) går foran barnets betaler.
-- «alternate_x» går på rundgang blant de voksne i rekkefølge, med x først. En voksen som ikke finnes
-- lenger, blir den første.
create or replace function public.payer_for(per public.periods, kid public.children)
returns text
language plpgsql
stable
set search_path = public
as $$
declare
  ids text[];
  n int;
  mode text := coalesce(kid.payer_mode, '');
  start text;
  first int;
begin
  select coalesce(array_agg(id order by position, id collate "C"), '{}') into ids
    from public.adults where family_id = per.family_id;
  n := cardinality(ids);
  if coalesce(per.payer_override, '') <> '' and (n = 0 or per.payer_override = any(ids)) then
    return per.payer_override;
  end if;
  if mode like 'alternate\_%' then
    start := substr(mode, char_length('alternate_') + 1);
    if n < 2 then
      return coalesce(ids[1], start);
    end if;
    first := coalesce(array_position(ids, start), 1) - 1;
    return ids[((first + coalesce(per.period_index, 0)) % n) + 1];
  end if;
  if mode <> '' and (n = 0 or mode = any(ids)) then
    return mode;
  end if;
  return coalesce(ids[1], 'nils');
end;
$$;

-- Forelderen godkjenner uken i én transaksjon: oppgavene, bonusen, uken og utbetalingen lagres
-- sammen eller ikke i det hele tatt. Reglene er de samme som i approvePending i js/logic.js.
-- p_ids er oppgavene forelderen så. Har barnet sendt inn mer, eller er noe sendt tilbake imens,
-- stopper funksjonen, så forelderen ikke godkjenner noe annet enn det skjermen viste.
-- Beløpene regnes ut her. Stemmer de ikke med det appen viste, stopper funksjonen også.
create or replace function public.approve_week(p_payout jsonb, p_ids text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  per public.periods%rowtype;
  kid public.children%rowtype;
  waiting text[];
  wanted text[];
  chore_sum int;
  approved_count int;
  bonus int := 0;
  who text := p_payout->>'payer';
  note text := nullif(btrim(coalesce(p_payout->>'thanks', '')), '');
  lines jsonb := p_payout->'detail';
  changed int;
begin
  select * into per from public.periods where id = p_payout->>'period_id' for update;
  if not found or not public.is_parent(per.family_id) then
    raise exception 'bare en forelder kan godkjenne uken';
  end if;

  select coalesce(array_agg(id order by id), '{}'), coalesce(sum(amount_kr), 0)::int into waiting, chore_sum
    from public.chore_instances where period_id = per.id and status = 'pending';
  if cardinality(waiting) = 0 then
    raise exception 'ingenting venter';
  end if;
  select coalesce(array_agg(distinct x order by x), '{}') into wanted from unnest(coalesce(p_ids, '{}')) x;
  if waiting is distinct from wanted then
    raise exception 'uken er endret siden du åpnet den. Se over og godkjenn på nytt';
  end if;

  -- Samme lås som send_back: uken over. Ble en oppgave endret etter at listen ble lest, stopper
  -- godkjenningen i stedet for å godkjenne noe som ikke venter lenger (FUGL-02).
  perform set_config('fugl.review', per.id, true);
  update public.chore_instances set status = 'approved', review_note = null
    where id = any(waiting) and status = 'pending';
  get diagnostics changed = row_count;
  if changed <> cardinality(waiting) then
    raise exception 'uken er endret siden du åpnet den. Se over og godkjenn på nytt';
  end if;
  perform set_config('fugl.review', '', true);

  -- Bonusen gis én gang per uke, når nok oppgaver er godkjent (bonusFor).
  select count(*) into approved_count from public.chore_instances where period_id = per.id and status = 'approved';
  -- Låst, så betaleren ikke byttes mens godkjenningen lagres.
  select * into kid from public.children where id = per.child_id for share;
  if not per.bonus_awarded and kid.bonus_chores > 0 and kid.bonus_amount > 0 and approved_count >= kid.bonus_chores then
    bonus := kid.bonus_amount;
  end if;
  if (p_payout->>'chore_kr') is distinct from chore_sum::text
    or (p_payout->>'bonus_kr') is distinct from bonus::text
    or (p_payout->>'amount_kr') is distinct from (chore_sum + bonus)::text then
    raise exception 'beløpet er endret siden du åpnet uken. Se over og godkjenn på nytt';
  end if;
  if exists (select 1 from public.adults where family_id = per.family_id)
    and not exists (select 1 from public.adults where family_id = per.family_id and id = who) then
    raise exception 'den som skal betale, finnes ikke i familien';
  end if;
  -- Har en annen forelder byttet betaler imens, er skjermen gammel. Ellers fikk den gamle betaleren
  -- utbetalingen og påminnelsen (PAY-01).
  if who is distinct from public.payer_for(per, kid) then
    raise exception 'den som skal betale, er endret siden du åpnet uken. Se over og godkjenn på nytt';
  end if;
  if jsonb_typeof(lines) is distinct from 'array' then
    lines := '[]'::jsonb;
  end if;

  update public.periods
    set bonus_awarded = bonus_awarded or bonus > 0, feedback = null
    where id = per.id;
  -- Id-en er laget av oppgavene som godkjennes, slik som før. Finnes raden, lages ingen ny.
  insert into public.payouts (
    id, family_id, period_id, child_id, amount_kr, bonus_kr, chore_kr, payer, detail, paid, paid_at, created_at, thanks
  ) values (
    p_payout->>'id', per.family_id, per.id, per.child_id, chore_sum + bonus, bonus, chore_sum, who, lines,
    false, null, now(), left(note, 200)
  )
  on conflict (id) do nothing;
end;
$$;

-- Send tilbake (fra 1.13.0, FUGL-02). En forelder sender én eller flere oppgaver som venter, tilbake
-- med en beskjed. Samme lås på uken som approve_week, så en godkjenning og en tilbakesending fra to
-- telefoner aldri blandes: den som kommer sist, ser at uken er endret, og ingenting lagres.
-- Er uken ikke over, blir oppgaven åpen igjen, og barnet kan rette og sende inn på nytt. Er den over,
-- blir oppgaven «Ikke gjort» og gir ingen penger. sendBack i js/logic.js har de samme reglene.
-- Returnerer {"missed": true} når uken er over.
create or replace function public.send_back(p_period text, p_ids text[], p_note text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  per public.periods%rowtype;
  wanted text[];
  note text := btrim(coalesce(p_note, ''));
  over boolean;
  changed int;
begin
  select * into per from public.periods where id = p_period for update;
  if not found or not public.is_parent(per.family_id) then
    raise exception 'bare en forelder kan sende tilbake';
  end if;
  if note = '' then
    raise exception 'skriv én konkret beskjed';
  end if;
  if char_length(note) > 2000 then
    raise exception 'beskjeden kan ha høyst 2000 tegn';
  end if;
  select coalesce(array_agg(distinct x order by x), '{}') into wanted from unnest(coalesce(p_ids, '{}')) x;
  if cardinality(wanted) = 0 then
    raise exception 'velg oppgaven som må gjøres på nytt';
  end if;
  -- Alle oppgavene må være i uken og fortsatt vente. Er en godkjent, sendt tilbake eller endret
  -- av en annen, er skjermen gammel.
  if (select count(*) from public.chore_instances where period_id = per.id and id = any(wanted) and status = 'pending')
      <> cardinality(wanted) then
    raise exception 'uken er endret siden du åpnet den. Se over og prøv på nytt';
  end if;

  over := per.end_date < (now() at time zone 'Europe/Oslo')::date;
  perform set_config('fugl.review', per.id, true);
  update public.chore_instances
    set status = case when over then 'missed' else 'open' end,
        checked = false, criteria_done = '[]'::jsonb, submitted_on = null, review_note = note
    where id = any(wanted) and period_id = per.id and status = 'pending';
  get diagnostics changed = row_count;
  if changed <> cardinality(wanted) then
    raise exception 'uken er endret siden du åpnet den. Se over og prøv på nytt';
  end if;
  update public.periods set feedback = note, closed = over where id = per.id;
  perform set_config('fugl.review', '', true);
  return jsonb_build_object('missed', over);
end;
$$;

-- En forelder svarer på et anbud, men endrer det ikke. Svaret må passe til det barnet ser nå:
-- har barnet trukket anbudet eller svart på et motbud, blir et svar fra en gammel skjerm avvist.
create or replace function public.guard_mission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('fugl.trusted', true) = '1' or auth.uid() is null then
    return new;
  end if;
  if not public.is_parent(new.family_id) then
    raise exception 'bare en forelder kan svare på et anbud';
  end if;
  if tg_op = 'INSERT' then
    -- Lagringen bruker upsert. Finnes anbudet, blir det en oppdatering, og den sjekkes under.
    if exists (select 1 from public.missions where id = new.id) then
      return new;
    end if;
    raise exception 'et anbud kommer fra barnet';
  end if;
  new.child_id := old.child_id;
  new.title := old.title;
  new.problem := old.problem;
  new.solution := old.solution;
  new.price_kr := old.price_kr;
  new.created_at := old.created_at;
  if new.status = old.status then
    new.offer_kr := old.offer_kr;
    new.amount_kr := old.amount_kr;
    new.parent_note := old.parent_note;
    new.decided_at := old.decided_at;
    if old.status <> 'accepted' then
      new.instance_id := old.instance_id;
    end if;
    return new;
  end if;
  if old.status = 'proposed' and new.status = 'accepted' then
    new.amount_kr := old.price_kr;
    new.offer_kr := null;
  elsif old.status = 'proposed' and new.status = 'countered' then
    if new.offer_kr is null or new.offer_kr = old.price_kr then
      raise exception 'motbudet må være et annet beløp enn prisen';
    end if;
    new.amount_kr := null;
    new.instance_id := null;
  elsif old.status = 'proposed' and new.status = 'rejected' then
    if nullif(btrim(coalesce(new.parent_note, '')), '') is null then
      raise exception 'skriv en kort beskjed om hvorfor';
    end if;
    new.instance_id := null;
  elsif old.status = 'accepted' and new.status = 'rejected' then
    -- Avlys: bare så lenge oppdraget ikke er sendt inn. Den åpne oppgaven forsvinner.
    if exists (select 1 from public.chore_instances where mission_id = old.id and status <> 'open') then
      raise exception 'oppdraget er allerede sendt inn eller stengt';
    end if;
    delete from public.chore_instances where mission_id = old.id and status = 'open';
    new.instance_id := null;
  else
    raise exception 'anbudet er endret. Last inn siden på nytt';
  end if;
  if new.decided_at is null then
    new.decided_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists guard_mission on public.missions;
create trigger guard_mission
  before insert or update on public.missions
  for each row execute function public.guard_mission();

-- Opprett familie (fra 1.10.0). Den som er logget inn med en bekreftet e-post, lager en ny familie
-- med seg selv som forelder og voksen, og med det første barnet. Bare når app_settings.open_families
-- er på. Høyst 3 familier per konto, og høyst 30 nye familier i timen til sammen, mot misbruk.
-- Barnet får en uke fra i dag og hver uke etter, med den nye voksne som betaler. Familien har ingen
-- oppgaver ennå. Returnerer id-en til familien.
create or replace function public.create_family(p_name text, p_adult text, p_child text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  user_email text;
  confirmed timestamptz;
  fam text := 'f-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  adult_id text := 'v-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  kid text := 'b-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
  f_name text := btrim(coalesce(p_name, ''));
  a_name text := btrim(coalesce(p_adult, ''));
  c_name text := btrim(coalesce(p_child, ''));
begin
  if uid is null then
    raise exception 'logg inn først';
  end if;
  if not coalesce((select open_families from public.app_settings where id), false) then
    raise exception 'appen tar ikke imot nye familier ennå';
  end if;
  select lower(email), email_confirmed_at into user_email, confirmed from auth.users where id = uid;
  if coalesce(user_email, '') = '' or confirmed is null then
    raise exception 'logg inn med en bekreftet e-post for å opprette en familie';
  end if;
  if f_name = '' then
    raise exception 'skriv navnet på familien';
  end if;
  if char_length(f_name) > 60 then
    raise exception 'navnet på familien kan ha 60 tegn';
  end if;
  if a_name = '' then
    raise exception 'skriv navnet ditt';
  end if;
  if char_length(a_name) > 40 then
    raise exception 'navnet ditt kan ha 40 tegn';
  end if;
  if c_name = '' then
    raise exception 'skriv navnet på barnet';
  end if;
  if char_length(c_name) > 40 then
    raise exception 'navnet på barnet kan ha 40 tegn';
  end if;
  perform pg_advisory_xact_lock(hashtext('fugl-ny-familie|' || uid::text));
  if (select count(*) from public.families where created_by = uid) >= 3 then
    raise exception 'du kan opprette høyst 3 familier';
  end if;
  perform pg_advisory_xact_lock(hashtext('fugl-ny-familie'));
  if (select count(*) from public.families where created_at > now() - interval '1 hour') >= 30 then
    raise exception 'mange nye familier akkurat nå. Prøv igjen om en time';
  end if;

  insert into public.families (id, name, created_by) values (fam, f_name, uid);
  insert into public.adults (family_id, id, name, position) values (fam, adult_id, a_name, 0);
  insert into public.children (id, family_id, name, position, anchor_date, cycle_days, stay_days, payer_mode)
    values (kid, fam, c_name, 0, (now() at time zone 'Europe/Oslo')::date, 7, 6, adult_id);
  insert into public.allowed_emails (family_id, email, role, display_name) values (fam, user_email, 'parent', a_name);
  insert into public.members (user_id, family_id, email, role, display_name, via)
    values (uid, fam, user_email, 'parent', a_name, 'email');
  return fam;
end;
$$;

-- Koden lagres bare som hash. Små bokstaver, mellomrom og bindestrek tåles, og O, I og L leses som 0, 1 og 1.
create or replace function public.normalize_code(p_code text)
returns text
language sql
immutable
set search_path = public
as $$
  select translate(upper(regexp_replace(coalesce(p_code, ''), '[^0-9A-Za-z]', '', 'g')), 'OIL', '011')
$$;

create or replace function public.code_hash(p_code text)
returns text
language sql
immutable
set search_path = public
as $$
  select encode(sha256(convert_to(p_code, 'UTF8')), 'hex')
$$;

-- En forelder lager en kode for et barn i familien eller for en forelder. Koden har 10 tegn fra 32
-- (50 biter tilfeldighet) og kan brukes én gang. Høyst 20 koder per familie i døgnet. En kode for et barn
-- gjelder i 15 minutter. En kode for en voksen gir full tilgang til familien, og gjelder fra 1.15.0 bare
-- i 5 minutter (SEC-11).
create or replace function public.create_join_code(p_family text, p_role text, p_child text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  raw bytea := uuid_send(gen_random_uuid());
  alphabet constant text := '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  code text := '';
  pos int;
  until timestamptz;
begin
  if not public.is_parent(p_family) then
    raise exception 'bare en forelder kan lage en kode';
  end if;
  until := now() + case when p_role = 'parent' then interval '5 minutes' else interval '15 minutes' end;
  if p_role is null or p_role not in ('parent', 'child') then
    raise exception 'velg hvem koden er for';
  end if;
  if p_role = 'child' and (p_child is null or public.child_family(p_child) is distinct from p_family) then
    raise exception 'velg barnet koden er for';
  end if;
  if p_role = 'parent' then
    p_child := null;
  end if;
  perform pg_advisory_xact_lock(hashtext('fugl-kode|' || p_family));
  -- Koder som gikk ut for mer enn et døgn siden, trengs ikke lenger. Ryddes for alle familiene.
  delete from public.join_codes where expires_at < now() - interval '1 day';
  if (select count(*) from public.join_codes where family_id = p_family and created_at > now() - interval '1 day') >= 20 then
    raise exception 'familien har laget 20 koder det siste døgnet. Prøv igjen i morgen';
  end if;
  -- Byte 6 har versjonen til uuid-en i de øverste bitene. De fem nederste bitene i de andre er tilfeldige.
  foreach pos in array array[0, 1, 2, 3, 4, 5, 7, 8, 9, 10]
  loop
    code := code || substr(alphabet, get_byte(raw, pos) % 32 + 1, 1);
  end loop;
  insert into public.join_codes (code_hash, family_id, role, child_id, created_by, expires_at)
    values (public.code_hash(code), p_family, p_role, p_child, auth.uid(), until);
  return jsonb_build_object('code', substr(code, 1, 5) || '-' || substr(code, 6, 5), 'expires_at', until);
end;
$$;

-- Bruker en kode. Returnerer { ok, message } eller { ok, family_id, role } og kaster ikke, så et feil
-- forsøk blir lagret. Høyst 10 feil forsøk per konto i timen, og 300 til sammen på ti minutter.
-- En kode for en forelder krever en bekreftet e-post: e-posten legges i familielisten, og de voksne i
-- familien får varsel (fra 1.15.0, SEC-11). Varselet har familiens navn og hvem som laget koden, ikke e-posten.
-- En kode for et barn: med e-post legges den i familielisten som barnets konto. Uten e-post (logget
-- inn med kode) blir telefonen med i familien som barnet (via = 'code').
create or replace function public.redeem_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  code text := public.normalize_code(p_code);
  jc public.join_codes%rowtype;
  user_email text;
  confirmed timestamptz;
  kid_name text;
  fam_name text;
  maker text;
  wrong constant text := 'Koden er feil, brukt eller for gammel. Be en voksen om en ny kode.';
begin
  if uid is null then
    return jsonb_build_object('ok', false, 'message', 'Logg inn først.');
  end if;
  if (select count(*) from public.code_attempts where user_id = uid and at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('ok', false, 'message', 'For mange feil forsøk. Vent en time, og prøv igjen.');
  end if;
  if (select count(*) from public.code_attempts where at > now() - interval '10 minutes') >= 300 then
    return jsonb_build_object('ok', false, 'message', 'Mange prøver koder akkurat nå. Vent litt, og prøv igjen.');
  end if;
  if char_length(code) = 10 then
    select * into jc from public.join_codes where code_hash = public.code_hash(code) for update;
  end if;
  if jc.code_hash is null or jc.used_at is not null or jc.expires_at < now() then
    insert into public.code_attempts (user_id) values (uid);
    delete from public.code_attempts where at < now() - interval '1 day';
    return jsonb_build_object('ok', false, 'message', wrong);
  end if;
  if exists (select 1 from public.members where user_id = uid and family_id = jc.family_id) then
    return jsonb_build_object('ok', false, 'message', 'Du er allerede med i denne familien.');
  end if;
  select lower(email), email_confirmed_at into user_email, confirmed from auth.users where id = uid;
  if coalesce(user_email, '') = '' or confirmed is null then
    user_email := null;
  end if;

  if jc.role = 'parent' then
    if user_email is null then
      return jsonb_build_object('ok', false, 'message',
        'En kode for en voksen må brukes av en konto med e-post. Logg inn med Google eller e-post, og prøv igjen.');
    end if;
    -- SEC-11: et barn som har sett koden, blir ikke forelder. Står e-posten som barn i familien, brukes
    -- ikke koden, og den kan fortsatt brukes av den voksne.
    if exists (select 1 from public.allowed_emails
               where family_id = jc.family_id and lower(email) = user_email and role = 'child') then
      return jsonb_build_object('ok', false, 'message',
        'E-posten står som barn i familien. Be en forelder endre den under Mer → Konto og personvern.');
    end if;
    insert into public.allowed_emails (family_id, email, role, display_name)
      values (jc.family_id, user_email, 'parent', '')
      on conflict (family_id, email) do update set role = 'parent', child_id = null;
    insert into public.members (user_id, family_id, email, role, display_name, via)
      values (uid, jc.family_id, user_email, 'parent', '', 'email');
    -- Den nye forelderen har ikke emne ennå, så varselet går bare til de som var der fra før.
    select name into fam_name from public.families where id = jc.family_id;
    select nullif(btrim(display_name), '') into maker
      from public.members where user_id = jc.created_by and family_id = jc.family_id;
    perform public.send_ntfy(
      array(
        select a.ntfy_topic from public.adults a
        where a.family_id = jc.family_id and a.ntfy_topic <> ''
        order by a.position, a.id
      ),
      'Ny forelder',
      format('En ny forelder er med i %s med en kode%s. Var det ikke meningen, fjern kontoen under Mer → Konto og personvern.',
        coalesce(fam_name, 'familien'), case when maker is null then '' else format(' fra %s', maker) end),
      'warning'
    );
  else
    select name into kid_name from public.children where id = jc.child_id;
    if user_email is not null then
      insert into public.allowed_emails (family_id, email, role, display_name, child_id)
        values (jc.family_id, user_email, 'child', kid_name, jc.child_id)
        on conflict (family_id, email) do update set role = 'child', child_id = excluded.child_id;
      insert into public.members (user_id, family_id, email, role, display_name, child_id, via)
        values (uid, jc.family_id, user_email, 'child', kid_name, jc.child_id, 'email');
    else
      if (select count(*) from public.members where family_id = jc.family_id and via = 'code') >= 30 then
        return jsonb_build_object('ok', false, 'message',
          'Familien har 30 telefoner som har logget inn med kode. En forelder kan fjerne en under Mer → Konto og personvern.');
      end if;
      insert into public.members (user_id, family_id, email, role, display_name, child_id, via)
        values (uid, jc.family_id, '', 'child', kid_name, jc.child_id, 'code');
    end if;
  end if;
  update public.join_codes set used_at = now(), used_by = uid where code_hash = jc.code_hash;
  return jsonb_build_object('ok', true, 'family_id', jc.family_id, 'role', jc.role);
end;
$$;

-- En forelder fjerner en telefon som logget inn med kode. Telefonen mister tilgangen med en gang.
create or replace function public.remove_code_member(p_family text, p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_parent(p_family) then
    raise exception 'bare en forelder kan fjerne en telefon';
  end if;
  delete from public.members where family_id = p_family and user_id = p_user and via = 'code';
  if not found then
    raise exception 'fant ikke telefonen';
  end if;
end;
$$;

-- Godta en invitasjon (fra 1.11.0, SEC-06). E-posten må være bekreftet og stå i familielisten.
create or replace function public.accept_invite(p_family text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  user_email text;
  confirmed timestamptz;
  invite public.allowed_emails%rowtype;
begin
  if uid is null then
    raise exception 'logg inn først';
  end if;
  select lower(email), email_confirmed_at into user_email, confirmed from auth.users where id = uid;
  if coalesce(user_email, '') = '' or confirmed is null then
    raise exception 'logg inn med en bekreftet e-post for å godta invitasjonen';
  end if;
  select a.* into invite from public.allowed_emails a
    join public.families f on f.id = a.family_id and f.deleted_at is null
    where a.family_id = p_family and lower(a.email) = user_email;
  if invite.family_id is null then
    raise exception 'fant ikke invitasjonen. Den kan være trukket tilbake';
  end if;
  insert into public.members (user_id, family_id, email, role, display_name, child_id, via)
    values (uid, p_family, user_email, invite.role, invite.display_name, invite.child_id, 'email')
    on conflict (user_id, family_id) do nothing;
  return jsonb_build_object('family_id', p_family, 'role', invite.role);
end;
$$;

-- Si nei takk til en invitasjon. E-posten fjernes fra familielisten, så forelderen ser at den er borte.
create or replace function public.decline_invite(p_family text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  user_email text;
  confirmed timestamptz;
begin
  if uid is null then
    raise exception 'logg inn først';
  end if;
  select lower(email), email_confirmed_at into user_email, confirmed from auth.users where id = uid;
  if coalesce(user_email, '') = '' or confirmed is null then
    raise exception 'logg inn med en bekreftet e-post for å svare på invitasjonen';
  end if;
  if exists (select 1 from public.members where user_id = uid and family_id = p_family) then
    raise exception 'du er allerede med i familien. Be en forelder fjerne kontoen';
  end if;
  perform set_config('fugl.quiet_removal', 'on', true);
  delete from public.allowed_emails where family_id = p_family and lower(email) = user_email;
  if not found then
    raise exception 'fant ikke invitasjonen';
  end if;
  perform set_config('fugl.quiet_removal', '', true);
end;
$$;

-- De voksne får varsel når en forelder fjernes eller blir gjort til barn (SEC-06). Navnet sendes,
-- ikke e-posten. Ikke når hele familien slettes, eller når den inviterte selv sier nei takk.
create or replace function public.notify_parent_removed()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  fam_name text;
  removed text := coalesce(nullif(btrim(old.display_name), ''), 'En forelder');
  remover text;
begin
  if old.role <> 'parent' or auth.uid() is null then
    return null;
  end if;
  if tg_op = 'UPDATE' and new.role = 'parent' then
    return null;
  end if;
  if coalesce(current_setting('fugl.delete_family', true), '') = old.family_id
    or coalesce(current_setting('fugl.quiet_removal', true), '') = 'on' then
    return null;
  end if;
  select name into fam_name from public.families where id = old.family_id;
  if fam_name is null then
    return null;
  end if;
  select nullif(btrim(display_name), '') into remover
    from public.members where user_id = auth.uid() and family_id = old.family_id;
  perform public.send_ntfy(
    array(
      select a.ntfy_topic from public.adults a
      where a.family_id = old.family_id and a.ntfy_topic <> ''
      order by a.position, a.id
    ),
    'En forelder er fjernet',
    format('%s er ikke lenger forelder i %s.%s Var det ikke meningen, legg e-posten inn igjen under Mer → Konto og personvern.',
      removed, fam_name, case when remover is null then '' else format(' Endret av %s.', remover) end),
    'warning'
  );
  return null;
end;
$$;

drop trigger if exists notify_parent_removed on public.allowed_emails;
create trigger notify_parent_removed
  after update of role or delete on public.allowed_emails
  for each row execute function public.notify_parent_removed();

-- Slett et barn med alt som er barnets (fra 1.11.0). Bare en forelder. Det siste barnet slettes ikke:
-- da slettes hele familien. En felles oppgave barnet hadde tatt i en uke som ikke er stengt, blir
-- ledig for søsknene igjen.
create or replace function public.delete_child(p_family text, p_child text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_parent(p_family) then
    raise exception 'bare en forelder kan slette et barn';
  end if;
  if p_child is null or public.child_family(p_child) is distinct from p_family then
    raise exception 'fant ikke barnet';
  end if;
  perform pg_advisory_xact_lock(hashtext('fugl-slett|' || p_family));
  if (select count(*) from public.children where family_id = p_family) < 2 then
    raise exception 'familien må ha minst ett barn. Slett hele familien i stedet';
  end if;
  update public.chore_instances o
    set status = case when op.closed or o.status <> 'taken' then o.status else 'open' end, taken_by = null
    from public.periods op
    where op.id = o.period_id and o.family_id = p_family and o.taken_by = p_child and o.child_id <> p_child;
  delete from public.chore_instances
    where child_id = p_child or period_id in (select id from public.periods where child_id = p_child);
  delete from public.missions where child_id = p_child;
  delete from public.payouts where child_id = p_child;
  delete from public.duty_checks where child_id = p_child;
  delete from public.reminder_log where child_id = p_child;
  delete from public.periods where child_id = p_child;
  delete from public.chores where child_id = p_child;
  delete from public.duties where child_id = p_child;
  delete from public.allowed_emails where family_id = p_family and child_id = p_child;
  delete from public.members where family_id = p_family and child_id = p_child;
  delete from public.children where id = p_child;
end;
$$;

-- Slett hele familien (fra 1.11.0). Bare en forelder, og navnet må skrives for å bekrefte.
-- Fra 1.12.0 (DATA-03) står familien i sju dager før den slettes for godt. Medlemskapene flyttes til
-- deleted_members, så ingen har tilgang imens, kodene slettes, og de voksne får varsel. En forelder i
-- familien kan angre med restore_family. purge_deleted_families sletter for godt, med alt som har family_id.
create or replace function public.delete_family(p_family text, p_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  fam_name text;
  remover text;
  topics text[];
begin
  if not public.is_parent(p_family) then
    raise exception 'bare en forelder kan slette familien';
  end if;
  select name into fam_name from public.families where id = p_family for update;
  -- En annen forelder kan ha slettet familien mens vi ventet på raden.
  if not public.is_parent(p_family) then
    raise exception 'familien er allerede slettet';
  end if;
  if lower(btrim(coalesce(p_name, ''))) is distinct from lower(btrim(fam_name)) then
    raise exception 'skriv navnet på familien nøyaktig slik det står, for å slette den';
  end if;
  select nullif(btrim(display_name), '') into remover
    from public.members where user_id = auth.uid() and family_id = p_family;
  topics := array(
    select a.ntfy_topic from public.adults a
    where a.family_id = p_family and a.ntfy_topic <> ''
    order by a.position, a.id
  );
  insert into public.deleted_members (user_id, family_id, email, role, display_name, child_id, via, created_at)
    select user_id, family_id, email, role, display_name, child_id, via, created_at
    from public.members where family_id = p_family
    on conflict (user_id, family_id) do nothing;
  delete from public.members where family_id = p_family;
  delete from public.join_codes where family_id = p_family;
  perform set_config('fugl.family_deletion', p_family, true);
  update public.families set deleted_at = now(), deleted_by = remover where id = p_family;
  perform set_config('fugl.family_deletion', '', true);
  perform public.send_ntfy(
    topics,
    'Familien er slettet',
    format('%s er slettet%s. Alt slettes for godt om sju dager. Var det ikke meningen, logg inn i appen og trykk «Angre sletting».',
      fam_name, case when remover is null then '' else format(' av %s', remover) end),
    'warning'
  );
end;
$$;

-- Angre slettingen av en familie (fra 1.12.0). Bare en konto som var forelder i familien da den ble
-- slettet, og bare de første sju dagene. Medlemskapene kommer tilbake slik de var.
create or replace function public.restore_family(p_family text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  fam public.families%rowtype;
  restorer text;
begin
  if uid is null then
    raise exception 'logg inn først';
  end if;
  select nullif(btrim(display_name), '') into restorer
    from public.deleted_members where user_id = uid and family_id = p_family and role = 'parent';
  if not found then
    raise exception 'fant ikke familien. Bare en forelder i familien kan angre slettingen';
  end if;
  select * into fam from public.families where id = p_family for update;
  if fam.deleted_at is null then
    raise exception 'familien er allerede hentet tilbake';
  end if;
  if fam.deleted_at < now() - interval '7 days' then
    raise exception 'fristen for å angre er ute';
  end if;
  insert into public.members (user_id, family_id, email, role, display_name, child_id, via, created_at)
    select user_id, family_id, email, role, display_name, child_id, via, created_at
    from public.deleted_members where family_id = p_family
    on conflict do nothing;
  delete from public.deleted_members where family_id = p_family;
  perform set_config('fugl.family_deletion', p_family, true);
  update public.families set deleted_at = null, deleted_by = null where id = p_family;
  perform set_config('fugl.family_deletion', '', true);
  perform public.send_ntfy(
    array(
      select a.ntfy_topic from public.adults a
      where a.family_id = p_family and a.ntfy_topic <> ''
      order by a.position, a.id
    ),
    'Familien er hentet tilbake',
    format('%s er hentet tilbake%s. Alt er som før slettingen.',
      fam.name, case when restorer is null then '' else format(' av %s', restorer) end),
    'white_check_mark'
  );
  return jsonb_build_object('family_id', p_family);
end;
$$;

-- Påminnelsen kaller denne når den har kjørt (fra 1.14.0, OPS-03). Bare service-nøkkelen kan kalle den.
create or replace function public.reminder_ran()
returns void
language sql
security definer
set search_path = public
as $$
  update public.schema_version set reminder_ran_at = now() where id;
$$;

-- Sletter for godt familiene som ble slettet for mer enn sju dager siden, med alt som har family_id
-- (on delete cascade). Kalles fra claim_membership og fra påminnelsen (service-nøkkelen), aldri fra appen.
-- Kontoene i Supabase Auth blir stående.
create or replace function public.purge_deleted_families()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  fam text;
  purged int := 0;
begin
  for fam in
    select id from public.families
    where deleted_at < now() - interval '7 days'
    for update skip locked
  loop
    perform set_config('fugl.delete_family', fam, true);
    delete from public.families where id = fam;
    purged := purged + 1;
  end loop;
  perform set_config('fugl.delete_family', '', true);
  return purged;
end;
$$;

-- Bare delete_family og restore_family endrer deleted_at og deleted_by. En forelder som oppdaterer
-- familien direkte, kan ikke sette en gammel dato og få familien slettet for godt med en gang.
create or replace function public.guard_family_deletion()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(current_setting('fugl.family_deletion', true), '') is distinct from new.id then
    new.deleted_at := old.deleted_at;
    new.deleted_by := old.deleted_by;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_family_deletion on public.families;
create trigger guard_family_deletion
  before update on public.families
  for each row execute function public.guard_family_deletion();

-- SEC-13 (fra 1.15.0): hvem som opprettet familien og når, endres ikke fra appen. Ellers kunne en forelder
-- gi bort en familie (created_by) og opprette flere enn create_family tillater. SQL Editor og Supabase selv
-- (uten innlogget bruker) kan endre dem, for eksempel når en konto slettes og created_by blir null.
create or replace function public.guard_family_creator()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if current_setting('fugl.trusted', true) = '1' or auth.uid() is null then
    return new;
  end if;
  new.created_by := old.created_by;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists guard_family_creator on public.families;
create trigger guard_family_creator
  before update on public.families
  for each row execute function public.guard_family_creator();

-- Postgres lar alle (public) kalle nye funksjoner, og Supabase gir i tillegg anon rett til dem.
-- Ingen av disse skal kunne kalles uten innlogging. Triggerfunksjonene kan ikke kalles direkte.
revoke execute on function public.member_role() from public, anon;
revoke execute on function public.my_child_id() from public, anon;
revoke execute on function public.sees_child(text) from public, anon;
revoke execute on function public.is_member(text) from public, anon;
revoke execute on function public.is_parent(text) from public, anon;
revoke execute on function public.family_role(text) from public, anon;
-- Bare for funksjonene over. Ingen innlogget bruker skal kalle disse direkte.
revoke execute on function public.shared_claimer(text, text, date, date) from public, anon, authenticated;
revoke execute on function public.apply_checked(text, boolean, jsonb, date) from public, anon, authenticated;
revoke execute on function public.place_missions(text, text) from public, anon, authenticated;
revoke execute on function public.payer_for(public.periods, public.children) from public, anon, authenticated;
revoke execute on function public.child_family(text) from public, anon, authenticated;
revoke execute on function public.my_child(text) from public, anon, authenticated;
-- Varslene sendes bare fra child_action. Ingen innlogget bruker skal kunne sende med databasen.
revoke execute on function public.send_ntfy(text[], text, text, text) from public, anon, authenticated;
revoke execute on function public.notify_adults(text, text, text, text) from public, anon, authenticated;
revoke execute on function public.format_kr(int) from public, anon, authenticated;
revoke execute on function public.format_range(date, date) from public, anon, authenticated;
revoke execute on function public.normalize_code(text) from public, anon, authenticated;
revoke execute on function public.code_hash(text) from public, anon, authenticated;
revoke execute on function public.create_family(text, text, text) from public, anon;
revoke execute on function public.create_join_code(text, text, text) from public, anon;
revoke execute on function public.redeem_code(text) from public, anon;
revoke execute on function public.remove_code_member(text, uuid) from public, anon;
revoke execute on function public.accept_invite(text) from public, anon;
revoke execute on function public.decline_invite(text) from public, anon;
revoke execute on function public.delete_child(text, text) from public, anon;
revoke execute on function public.delete_family(text, text) from public, anon;
revoke execute on function public.restore_family(text) from public, anon;
-- Bare påminnelsen (service-nøkkelen) og funksjonene i databasen sletter for godt.
revoke execute on function public.purge_deleted_families() from public, anon, authenticated;
revoke execute on function public.reminder_ran() from public, anon, authenticated;
revoke execute on function public.set_my_reminder(int, int, text) from public, anon;
revoke execute on function public.claim_membership() from public, anon;
revoke execute on function public.maintain_periods() from public, anon;
revoke execute on function public.child_action(text, jsonb) from public, anon;
revoke execute on function public.approve_week(jsonb, text[]) from public, anon;
revoke execute on function public.send_back(text, text[], text) from public, anon;
grant execute on function public.member_role() to authenticated, service_role;
grant execute on function public.my_child_id() to authenticated, service_role;
grant execute on function public.sees_child(text) to authenticated, service_role;
grant execute on function public.is_member(text) to authenticated, service_role;
grant execute on function public.is_parent(text) to authenticated, service_role;
grant execute on function public.family_role(text) to authenticated, service_role;
grant execute on function public.set_my_reminder(int, int, text) to authenticated;
grant execute on function public.claim_membership() to authenticated;
grant execute on function public.maintain_periods() to authenticated, service_role;
grant execute on function public.child_action(text, jsonb) to authenticated;
grant execute on function public.approve_week(jsonb, text[]) to authenticated;
grant execute on function public.send_back(text, text[], text) to authenticated;
grant execute on function public.create_family(text, text, text) to authenticated;
grant execute on function public.create_join_code(text, text, text) to authenticated;
grant execute on function public.redeem_code(text) to authenticated;
grant execute on function public.remove_code_member(text, uuid) to authenticated;
grant execute on function public.accept_invite(text) to authenticated;
grant execute on function public.decline_invite(text) to authenticated;
grant execute on function public.delete_child(text, text) to authenticated;
grant execute on function public.delete_family(text, text) to authenticated;
grant execute on function public.restore_family(text) to authenticated;
grant execute on function public.purge_deleted_families() to service_role;
grant execute on function public.reminder_ran() to service_role;
-- Listene for tilgangsreglene (DB-01, fra 1.20.0).
revoke execute on function public.member_families() from public, anon;
revoke execute on function public.parent_families() from public, anon;
revoke execute on function public.visible_children() from public, anon;
grant execute on function public.member_families() to authenticated, service_role;
grant execute on function public.parent_families() to authenticated, service_role;
grant execute on function public.visible_children() to authenticated, service_role;
-- Triggerfunksjonene kjøres av databasen, aldri direkte (DB-05, fra 1.20.0). Et direkte kall feilet også
-- før, men Supabase meldte at alle kunne kalle dem. Retten trengs ikke for at triggeren skal kjøre.
revoke execute on function public.guard_family() from public, anon, authenticated;
revoke execute on function public.guard_family_creator() from public, anon, authenticated;
revoke execute on function public.guard_family_deletion() from public, anon, authenticated;
revoke execute on function public.guard_family_size() from public, anon, authenticated;
revoke execute on function public.guard_instance() from public, anon, authenticated;
revoke execute on function public.guard_mission() from public, anon, authenticated;
revoke execute on function public.guard_own_account() from public, anon, authenticated;
revoke execute on function public.guard_period() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.notify_parent_removed() from public, anon, authenticated;
revoke execute on function public.sync_allowed_member() from public, anon, authenticated;
-- Kodene og forsøkene er bare for funksjonene over. Det samme gjelder medlemskapene i slettede familier.
revoke all on public.join_codes, public.code_attempts, public.deleted_members from anon, authenticated;

-- Fra 1.20.0 (PERF-07) ligger bildet bare på oppgaven i katalogen. Appen viser det derfra. Kopiene i ukene
-- tømmes, så de ikke lastes ned ved hver innlasting. Bare rader som har et bilde, endres.
update public.chore_instances set instruction_image = null where instruction_image is not null;

-- Til slutt: versjonen. Den settes bare når resten av filen har gått gjennom.
-- notify sier om pg_net finnes, så foreldrene får beskjed hvis varslene fra databasen ikke kan sendes.
insert into public.schema_version (id, version, notify)
  values (true, '1.20.0', to_regprocedure('net.http_post(text,jsonb,jsonb,jsonb,integer)') is not null)
  on conflict (id) do update set version = excluded.version, notify = excluded.notify, updated_at = now();

