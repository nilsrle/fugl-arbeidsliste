# Kodegjennomgang: Fugleappen

| | |
| --- | --- |
| Dato | 5. desember 2026 (startet 00:30 norsk tid) |
| Versjon | `main` på commit `3519f41` (1.5.0, «Flere familier» fase 2) |
| Omfang | Hele repoet: `js/`, `css/`, `index.html`, `sw.js`, `manifest.webmanifest`, `supabase/` (skjema og tester), `scripts/`, `.github/workflows/`, `docs/`, README, AGENTS.md |
| Metode | Lest all kode og fulgt dataflyten fra klikk til database og tilbake. Kjørt testene, sett etter hemmeligheter i git-historikken, sjekket appen i Chromium i prøvemodus og regnet ut fargekontrast. Lest loggen fra siste kjøring av påminnelsen i GitHub Actions. |
| Ikke gjort | Ingen aktive tester mot produksjonsdatabasen eller den publiserte siden. Ingen endringer i koden og ingen commits. |
| Oppfølging | 1.6.0 retter eller demper funnene som er merket «Rettet i 1.6.0» eller «Delvis rettet i 1.6.0» i oversikten under. Resten står i fase B og C. |

Status på funnene:

- **Bekreftet**: sett i koden og bekreftet ved kjøring, logg, test eller dokumentasjon.
- **Bekreftet i kode**: følger direkte av koden, men er ikke kjørt.
- **Potensiell svakhet**: avhenger av noe som ikke kunne sjekkes herfra.
- **Forslag**: en subjektiv forbedring, ikke en feil.

---

## 1. Kartlegging

### Teknologi og struktur

| Del | Hva det er |
| --- | --- |
| Frontend | Statisk PWA uten byggesteg. ES-moduler i nettleseren med importkart og `?v=17` for cache. Rundt 209 kB egen JavaScript og 18 kB CSS, ukomprimert. |
| Moduler | `logic.js` (1730 linjer, rene regler), `render.js` (981, HTML som tekst), `app.js` (1356, hendelser, innlogging og lagring), `storage.js` (413, Supabase og localStorage), `map.js` (385, tilstand ↔ rader), `bird.js`, `notify.js` |
| Backend | Supabase: Postgres med RLS, PL/pgSQL-funksjoner (`child_action`, `maintain_periods`, `claim_membership` …), PostgREST, Realtime og Auth (Google OAuth og e-postkode, PKCE) |
| Varsler | ntfy.sh, publisert direkte fra telefonene. Påminnelsen sendes fra GitHub Actions (`scripts/remind.mjs` med service role). |
| Hosting | GitHub Pages fra `main`, publisert av `pages.yml`. Repoet er offentlig. |
| Avhengigheter | Ingen npm-pakker. Ved kjøretid hentes `@supabase/supabase-js@2.120.0` fra esm.sh og fontene fra Google Fonts. |
| Tester | `node --test` (77 tester for `logic.js` og `storage.js`). `scripts/test-db.sh` kjører `schema.sql` mot Postgres 16 med SQL-tester for tilgang, familier, oppdrag, flytting fra 1.0.12 og ny kjøring. |
| CI | `test.yml` (enhets- og databasetester), `pages.yml` (enhetstester, så publisering), `reminder.yml` (cron 17 og 47 over hver time) |

### Datamodell og tilgang

- 15 tabeller. Alt hører til en familie (`family_id NOT NULL` på 11 tabeller). Medlemskap ligger i `members (user_id, family_id)`, og tilgangen kommer fra `allowed_emails`.
- RLS er på i alle tabeller.
  - Lesing går gjennom `is_member`, `is_parent` og `sees_child`.
  - Skriving krever `is_parent(family_id)`.
  - Barn skriver bare gjennom `child_action`, som sjekker barnet med `my_child`.
- Vaktene er triggere:
  - `guard_family`: radene holder seg i én familie, og id-formatet sjekkes.
  - `guard_instance`, `guard_period`, `guard_mission`: hva et barn eller en forelder kan endre.
  - `guard_own_account`: en forelder kan ikke fjerne seg selv.
- RPC-er er tatt fra `anon` og `public`. Interne funksjoner er tatt fra `authenticated`.

### Dataflyt i korte trekk

1. `boot` lager Supabase-klienten, kaller `claim_membership`, leser `members` og velger én familie.
2. `loadCloud` leser 12 tabeller for familien, med all historikk, side for side.
3. Forelderen endrer tilstanden i minnet (`logic.js`). `saveCloud` lager en diff mot forrige tilstand og sender hele rader tabell for tabell med upsert og sletting.
4. Barnet kaller `child_action`. Etterpå leses hele familien på nytt.
5. En Realtime-kanal på hele `public`-skjemaet laster alt på nytt ved hver endring.
6. Varsler går fra telefonen rett til ntfy.sh. Påminnelsen leser alle familier med service role og publiserer til ntfy.

---

## 2. Kontroller som er kjørt

| Kontroll | Resultat |
| --- | --- |
| `npm test` (Node 22.23.5) | 77 av 77 gikk gjennom (118 ms) |
| `npm run test:db` (PostgreSQL 16.15, lokalt) | Alle databasetestene gikk gjennom, også flyttingen fra 1.0.12 og ny kjøring av `schema.sql` oppå data |
| `node --check` på alle `.js` og `.mjs` | Ingen syntaksfeil |
| Linting og typesjekk | Ikke satt opp i prosjektet. Ingenting å kjøre uten å installere pakker, og det er ikke gjort uten godkjenning. |
| `npm audit` | Kan ikke kjøres: prosjektet har ingen avhengigheter og ingen lockfile (`ENOLOCK`). Avhengigheten fra esm.sh er ikke revidert, fordi esm.sh ikke kan nås fra denne økten. |
| Hemmeligheter i git-historikken (50 commits) | Ingen treff på `sb_secret_`, service role-JWT eller lignende |
| Bygg | Det finnes ikke noe byggesteg. Siden ble servert lokalt og åpnet uten feil i konsollen. |
| Nettleser (Chromium, Playwright, 390×844, prøvemodus) | Fokus, ARIA, etiketter og knappestørrelse sjekket. Se A11Y-01 og A11Y-03. |
| Kontrast (WCAG-formelen) | Regnet ut for fargene i `css/app.css`. Se A11Y-02. |
| GitHub Actions | Sett på kjøringene av påminnelsen og lest loggen fra 4. desember 21:29 UTC. Se OPS-01. |

---

## 3. Funn

### Oversikt

| ID | Tittel | Kategori | Grad | Status |
| --- | --- | --- | --- | --- |
| OPS-01 | Påminnelsen virker ikke i produksjon og feiler stille | Produksjon | **High** | Delvis rettet i 1.6.0: feiler nå synlig. 1.6.1 gir `service_role` tilgang til tabellene og tydelige feilmeldinger. Virker når `schema.sql` er kjørt på nytt. |
| SEC-01 | Slettinger i sanntid sender e-poster og id-er til alle familier | Sikkerhet, personvern | Medium | Rettet i 1.6.0 |
| SEC-02 | Barn kan lese de voksnes ntfy-emner og dermed søskens varsler | Tilgangskontroll | Medium | Rettet i 1.9.0: bare foreldre leser `adults`, og databasen varsler med pg_net |
| SEC-03 | Supabase-biblioteket lastes fra esm.sh uten integritetskontroll | Leverandørkjede | Medium | Bekreftet i kode |
| SEC-04 | Barnas navn og samværsstatus havner i offentlige Actions-logger | Personvern | Medium | Rettet i 1.6.0 |
| DATA-01 | Forelderens lagring kan overskrive barnets avhuking | Dataintegritet | Medium | Rettet i 1.7.0: bare endrede kolonner sendes for uker og oppgaver |
| DATA-02 | Godkjenning lagres ikke samlet, så utbetalingen kan mangle | Dataintegritet | Medium | Rettet i 1.7.0: `approve_week` lagrer alt i én transaksjon. |
| ARC-01 | Reglene for uker og oppgaver finnes både i JavaScript og SQL | Arkitektur | Medium | Bekreftet i kode |
| PERF-01 | Bilder kopieres inn i hver ukeoppgave, og all historikk lastes hver gang | Ytelse | Medium | Bekreftet i kode |
| A11Y-01 | Fokus forsvinner ved hver handling | Universell utforming | Medium | Rettet i 1.6.0 |
| A11Y-02 | For lav kontrast på hovedknappene | Universell utforming | Medium | Rettet i 1.6.0 |
| PRIV-01 | Ingen personvernerklæring, sletting eller eksport | Personvern | Medium | Delvis rettet i 1.7.0: eksport og «Hva appen lagrer» finnes. Sletting i appen og en personvernerklæring gjenstår. |
| OPS-02 | Ingen rutine for sikkerhetskopi og gjenoppretting | Produksjon | Medium | Delvis rettet i 1.7.0: rutinen står i `docs/sikkerhetskopi.md`. Planen i Supabase og kopien må sjekkes og tas i bruk. |
| SEC-05 | Ingen Content Security Policy og ikke noe vern mot innramming | Sikkerhet | Low | Bekreftet |
| SEC-06 | Tilgang gis med e-post: en forelder kan legge inn og fjerne hvem som helst | Tilgangskontroll | Low | Rettet i 1.11.0: invitasjonen må godtas, og de voksne får varsel når en forelder fjernes |
| SEC-07 | Varsler med barnas data går i klartekst via ntfy.sh | Personvern | Low | Bekreftet i kode |
| SEC-08 | Ingen grenser mot misbruk når appen åpnes for alle | Misbruk, ressurser | Low | Rettet i 1.9.0 og 1.11.0: grenser for lengde og antall, og Turnstile (CAPTCHA) i appen. Må slås på i Cloudflare og Supabase |
| ARC-02 | Databaseendringer: én fil kjøres for hånd, uten versjon og med døde definisjoner | Teknisk gjeld | Low | Rettet i 1.7.0: `schema_version` og ingen døde definisjoner. Filen kjøres fortsatt for hånd. |
| ARC-03 | Id-ene til barn, oppgaver og plikter er felles for alle familier | Datamodell | Low | Bekreftet |
| PERF-02 | Alt lastes på nytt ved hver sanntidshendelse, og `materialize` kjører ved hver tegning | Ytelse | Low | Bekreftet i kode |
| PERF-03 | `maintain_periods` går gjennom alle familiers åpne oppgaver ved hver barnehandling | Ytelse | Low | Bekreftet i kode |
| A11Y-03 | Skjermleser får ikke vite om meldinger, aktiv fane og hovedinnhold | Universell utforming | Low | Rettet i 1.6.0 |
| UX-01 | Appen åpner ikke uten nett når den er koblet til Supabase | PWA | Low | Bekreftet i kode |
| TEST-01 | Hull i testene, og publiseringen venter ikke på databasetestene | Testing | Low | Delvis rettet: publiseringen kjører databasetestene (1.6.0), og `js/render.test.js` tester escaping (1.7.0). Tester for `app.js`, `sw.js`, nettleser og lint gjenstår. |
| CI-01 | Actions er ikke låst til versjon, mangler `permissions`, og `main` er ikke beskyttet | Leverandørkjede, CI | Low | Delvis rettet i 1.6.0: `checkout` og `setup-node` er låst, og påminnelsen har `permissions`. Pages-handlingene og beskyttelse av `main` gjenstår. |
| CODE-01 | Hardkodet «Fugl», Nils og Mamma som standard også for nye familier | Kodekvalitet | Low | Delvis rettet i 1.9.0: tekstene. Standarddata for en ny familie kommer med «Opprett familie» |
| CODE-02 | Små robusthetsfeil i `app.js` | Kodekvalitet | Low | Rettet i 1.6.0 |
| INFO-01 | Gamle kolonner og tabellen `settings` har fortsatt de voksnes emner | Teknisk gjeld | Informational | Bekreftet |
| INFO-02 | Indeksen `members_user` er overflødig | Database | Informational | Rettet i 1.6.0 |

**Antall:** Critical 0 · High 1 · Medium 12 · Low 14 · Informational 2 (29 i alt).

### Det som er bra

Dette er ikke funn, men det påvirker vurderingen:

- **Tilgangskontrollen ligger i databasen.** RLS er på i hver tabell. Barn skriver bare gjennom én RPC som sjekker barnet. Tilgangen er testet med egne SQL-tester for anon, fremmed, ubekreftet, forelder, barn, søsken og en annen familie.
- **Escaping er gjennomført.** All tekst fra brukere går gjennom `escapeHtml` i `render.js`. Bildeadresser filtreres med `safeImage`. Ingen funn av XSS.
- **Ingen hemmeligheter i repoet.** Service role-nøkkelen finnes bare som GitHub-hemmelighet.
- **Lagringen er bekreftet.** `saveCloud` krever at Supabase returnerer like mange rader som ble sendt. En stille avvisning fra RLS blir en synlig feil.
- **Dokumentasjonen er svært god.** AGENTS.md, `docs/arkitektur.md`, `docs/regler.md` og CHANGELOG er oppdatert og presise.
- **Databaseskjemaet kan kjøres på nytt.** Det er testet med data og med flytting fra en gammel versjon.

---

### OPS-01 · Påminnelsen virker ikke i produksjon og feiler stille

- **Kategori:** Produksjonsklarhet, funksjonell feil
- **Alvorlighetsgrad:** High
- **Fil:** `scripts/remind.mjs:10-14`, `.github/workflows/reminder.yml:4-6`
- **Beskrivelse:** Loggen fra siste planlagte kjøring (4. desember 21:29 UTC) viser `##[warning]SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY mangler … Ingen påminnelse er sendt.`
  - Skriptet avslutter med `process.exit(0)`, så kjøringen er grønn.
  - Cron-oppsettet ber om 48 kjøringer i døgnet. GitHub startet bare 3 planlagte kjøringer fra 3. desember 19:12 til 4. desember 21:29 UTC.
  - Påminnelsen sendes bare innenfor 3 timer etter valgt tid. Med så få kjøringer bommer den på vinduet de fleste dager, selv når hemmelighetene finnes.
- **Utdrag:**
  ```js
  if (!url || !key) {
    console.log("::warning::SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY mangler …");
    process.exit(0);
  }
  ```
- **Konsekvens:** Ingen barn får påminnelse, og foreldrene tror funksjonen virker. GitHub slår dessuten av planlagte jobber i offentlige repoer etter 60 dager uten aktivitet i repoet.
- **Anbefalt løsning:**
  1. Legg inn de to hemmelighetene. Rett SEC-04 først, så navnene ikke havner i den offentlige loggen.
  2. La en planlagt kjøring uten hemmeligheter feile med rødt merke.
  3. Flytt timeren til Supabase på sikt. `pg_cron` med `pg_net` kan kalle ntfy fra databasen, og da blir tidspunktet presist og uavhengig av køen i GitHub.
- **Forslag til kodeendring:**
  ```js
  if (!url || !key) {
    console.log("::error::SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY mangler. Ingen påminnelse er sendt.");
    process.exit(process.env.GITHUB_EVENT_NAME === "schedule" ? 1 : 0);
  }
  ```
- **Arbeidsmengde:**
  - XS: hemmeligheter og avslutningskode.
  - M: flytte timeren til `pg_cron`.

### SEC-01 · Slettinger i sanntid sender e-poster og id-er til alle familier

- **Kategori:** Sikkerhet (Broken Access Control, A01), personvern
- **Alvorlighetsgrad:** Medium
- **Fil:** `js/app.js:368-370`, `supabase/schema.sql:979-994`
- **Beskrivelse:**
  - Appen abonnerer på alle endringer i hele `public`-skjemaet, uten tabell og uten filter.
  - Alle tabellene er lagt i `supabase_realtime`, også `allowed_emails` og `members`.
  - Supabase sier at slettinger i Postgres Changes ikke filtreres av RLS, fordi raden er borte når tilgangen skulle sjekkes. Hendelsen har primærnøkkelen til raden.
  - Primærnøkkelen er `(family_id, email)` i `allowed_emails`, `(user_id, family_id)` i `members` og `<barn>_<dato>` i `periods`.
  - Alle kan opprette en konto med e-postkode (`shouldCreateUser: true`) og abonnere uten å være med i en familie.
- **Utdrag:**
  ```js
  client.channel("fugl-live")
    .on("postgres_changes", { event: "*", schema: "public" }, () => scheduleReload())
    .subscribe();
  ```
- **Dokumentasjon:** Supabase, «Realtime: Postgres Changes Troubleshooting» (https://supabase.com/docs/guides/troubleshooting/realtime-postgres-changes-troubleshooting) og «Postgres Changes» (https://supabase.com/docs/guides/realtime/postgres-changes). Lest gjennom nettsøk, fordi supabase.com ikke kan nås fra denne økten.
- **Konsekvens:**
  - Når en forelder fjerner en konto, får alle som er innlogget i appen e-postadressen og familie-id-en.
  - Når en uke slettes, får de barnets id og datoen.
  - Alle klienter i alle familier laster dessuten alt på nytt ved hver sletting hos en annen familie (se PERF-02).
  - Risikoen er lav i piloten og øker når appen åpnes for flere.
- **Anbefalt løsning:**
  1. Ta `allowed_emails` og `members` ut av publiseringen. Appen trenger ikke sanntid for dem.
  2. Abonner per tabell med filter på familien, og først når familien er valgt.
  3. Vurder på sikt Broadcast fra databasen med private kanaler per familie, der tilgangen styres av RLS.
- **Forslag til kodeendring:**
  ```sql
  do $$
  declare tab text;
  begin
    foreach tab in array array['allowed_emails', 'members', 'settings'] loop
      if exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = tab) then
        execute format('alter publication supabase_realtime drop table public.%I', tab);
      end if;
    end loop;
  end $$;
  ```
  Ta også de tre tabellene ut av listen på linje 983–986.
  ```js
  function subscribeFamily() {
    const f = familyId();
    if (!f) return;
    const channel = client.channel(`fugl-${f}`);
    for (const table of ["families", "adults", "children", "chores", "duties", "periods", "chore_instances", "payouts", "duty_checks", "missions"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table, filter: table === "families" ? `id=eq.${f}` : `family_id=eq.${f}` }, () => scheduleReload());
    }
    channel.subscribe();
  }
  ```
  Slettinger kan fortsatt komme fra andre familier, men da bare med id-er til oppgaver og uker, ikke e-poster.
- **Arbeidsmengde:** S
- **Status:** Bekreftet. Koden og publiseringen er lest, og oppførselen er bekreftet i dokumentasjonen til Supabase. Det er ikke testet mot produksjonsprosjektet. Om `anon` (ikke innlogget) også får slettingene, kunne ikke verifiseres.

### SEC-02 · Barn kan lese de voksnes ntfy-emner og dermed søskens varsler

- **Kategori:** Tilgangskontroll, sidekanal
- **Alvorlighetsgrad:** Medium
- **Fil:**
  - `supabase/schema.sql:529-532` (`adults_read`)
  - `js/app.js:877-881`, `1144-1148`, `912-916` (varsler til de voksne)
  - `js/notify.js`
- **Beskrivelse:**
  - `adults_read` lar alle i familien lese `adults.ntfy_topic`, også barn. Det er gjort fordi barnets telefon selv varsler de voksne.
  - De voksnes emner får alle varsler i familien: «Ola har sendt inn uken … (beløp)», «Nytt anbud fra Ola: … Problemet: …» og «Ola skal ha penger».
  - Den som kjenner emnet, kan abonnere på ntfy.sh og sende falske varsler.
  - AGENTS.md sier: «Et barn skal ikke kunne lese eller endre et søskens oppgaver, uker, plikter, penger eller anbud.»
- **Konsekvens:** Et barn som ser i nettverksfanen eller i svaret fra `loadCloud`, kan følge med på søskens penger og anbud. Barnet kan også sende falske meldinger til foreldrene, for eksempel «Venter på godkjenning». Regelen om at søsken ikke ser hverandre, gjelder dermed ikke for varslene.
- **Anbefalt løsning:**
  1. Vis `ntfy_topic` bare for foreldre.
  2. La databasen sende varslene som starter hos barnet. Da trenger barnets telefon aldri emnet.
- **Forslag til kodeendring:**
  ```sql
  -- Barn ser de voksnes navn, ikke emnene.
  revoke select on public.adults from authenticated;
  grant select (family_id, id, name, position) on public.adults to authenticated;
  -- Foreldrene leser emnene gjennom en funksjon som sjekker rollen.
  create or replace function public.adult_topics(f text) returns table (id text, ntfy_topic text)
  language sql stable security definer set search_path = public as $$
    select a.id, a.ntfy_topic from public.adults a where a.family_id = f and public.is_parent(f)
  $$;
  -- I child_action('submit_week' / 'propose_mission' / 'answer_offer'): send varselet herfra.
  -- perform net.http_post('https://ntfy.sh/', jsonb_build_object('topic', a.ntfy_topic, 'title', …, 'message', …))
  --   from public.adults a where a.family_id = public.child_family(me) and a.ntfy_topic <> '';
  ```
  `loadCloud` må da velge kolonnene for `adults` uten `select("*")`. Forelderen må hente emnene med `adult_topics`.
- **Arbeidsmengde:** M
- **Status:** Rettet i 1.9.0, men enklere enn forslaget. Barnets skjermer trenger ikke navnene til de voksne, så `adults_read` er bare `is_parent`, og forelderens lesing og lagring er som før. `child_action` varsler fra databasen med pg_net (`notify_adults` og `send_ntfy`). De gamle emnene i `families` tømmes. Testet i `supabase/test/01-tilgang.sql` og `10-varsler-og-grenser.sql`.

### SEC-03 · Supabase-biblioteket lastes fra esm.sh uten integritetskontroll

- **Kategori:** Leverandørkjede (A06, A08)
- **Alvorlighetsgrad:** Medium
- **Fil:** `js/storage.js:165`, `index.html:16-18`
- **Beskrivelse:**
  - `createClient` henter `https://esm.sh/@supabase/supabase-js@2.120.0` ved kjøretid.
  - Versjonen er låst, men innholdet bygges av esm.sh, og det finnes ingen hash som sjekker hva som kommer.
  - Koden som lastes, får tilgang til sesjonen i `localStorage` og alt den innloggede kan gjøre.
  - Fontene lastes fra Google.
- **Konsekvens:** Hvis esm.sh blir kompromittert eller bygger pakken på nytt med en ondsinnet underavhengighet, får angriperen full kontroll i alle familier. Det gjelder lesing, godkjenning og utbetaling i forelderens navn.
- **Anbefalt løsning:**
  1. Legg en ferdig bygget kopi av biblioteket i repoet, for eksempel `js/vendor/supabase-js-2.120.0.mjs`.
  2. Sjekk den inn, se på diffen ved oppgradering, og la service workeren cache den.
  3. Last fontene selv fra repoet. Det gir også personvern (ingen IP til Google) og lasting uten nett (UX-01).
- **Forslag til kodeendring:**
  ```js
  // js/storage.js
  const { createClient: create } = await import("./vendor/supabase-js-2.120.0.mjs");
  ```
  Bygg filen én gang lokalt med esbuild. Det krever en utviklingsavhengighet, som må godkjennes. Legg filen i `ASSETS` i `sw.js` og i importkartet.
- **Arbeidsmengde:** S
- **Status:** Bekreftet i kode. Innholdet fra esm.sh er ikke revidert, fordi esm.sh ikke kan nås herfra.

### SEC-04 · Barnas navn og samværsstatus havner i offentlige Actions-logger

- **Kategori:** Personvern (A09, logging av sensitiv informasjon)
- **Alvorlighetsgrad:** Medium
- **Fil:** `scripts/remind.mjs:101`, `106`, `111`, `119`
- **Beskrivelse:**
  - Repoet er offentlig, og loggene fra Actions kan leses av andre.
  - `remind.mjs` skriver `${child.name}: ingen påminnelse (${plan.reason})` for hvert barn i hver familie.
  - `reason` er for eksempel `ikke-hos-oss`. Loggen viser dermed hvilke uker barnet er hos hvem, for alle familier, hver halvtime.
- **Konsekvens:** Barnas navn og samværsmønster blir offentlige. Det skjer ikke i dag, fordi skriptet stopper før dette (OPS-01). Det skjer i det øyeblikket hemmelighetene legges inn.
- **Anbefalt løsning:**
  - Logg bare tall, for eksempel «3 familier, 5 barn, 1 påminnelse sendt».
  - Logg aldri navn, id-er eller årsaker per barn.
  - Vurder også å gjøre repoet privat. GitHub Pages fra et privat repo krever en betalt plan.
- **Forslag til kodeendring:**
  ```js
  const counts = { sent: 0, skipped: 0, failed: 0 };
  // … i løkken:
  if (!plan.send) { counts.skipped += 1; continue; }
  // …
  console.log(`Påminnelser: ${counts.sent} sendt, ${counts.skipped} ikke nå, ${counts.failed} feilet (${families.length} familier).`);
  ```
- **Arbeidsmengde:** XS
- **Status:** Potensiell svakhet, bekreftet i kode. Den blir aktiv når OPS-01 rettes.

### DATA-01 · Forelderens lagring kan overskrive barnets avhuking

- **Kategori:** Dataintegritet, race condition
- **Alvorlighetsgrad:** Medium
- **Fil:**
  - `js/logic.js:1089-1119` (`applyChoreToOpen`)
  - `js/storage.js:229-241`, `300-303` (diff og upsert av hele rader)
  - `js/app.js:471` (ingen omlasting mens et skjema er åpent)
- **Beskrivelse:** Forelderen sender hele rader fra sin egen kopi av tilstanden. Slik kan barnets avhuking forsvinne:
  1. Forelderen åpner «Rediger oppgave». `ui.screen` er satt, så sanntid laster ikke inn på nytt.
  2. Barnet huker av samme oppgave imens. `checked` og `criteria_done` lagres i databasen.
  3. Forelderen lagrer. `applyChoreToOpen` endrer tittel og beløp på de åpne kopiene, og diffen sender hele raden med den gamle `checked = false`.
  4. Upsert overskriver barnets avhuking.

  Det samme gjelder alle rader forelderen endrer mens barnet endrer samme rad.
- **Konsekvens:** Barnet har huket av og ser det forsvinne. Hvis uken sendes inn rett etterpå, blir oppgaven «Ikke gjort» og gir 0 kr. Vinduet er lite, men det treffer akkurat når foreldrene redigerer.
- **Anbefalt løsning:**
  - La databasen oppdatere de åpne kopiene av en oppgave, med en RPC som bare rører katalogfeltene.
  - Eller send bare kolonnene som er endret.
  - Med `updated_at` på radene kan klienten oppdage konflikter.
- **Forslag til kodeendring:**
  ```sql
  create or replace function public.apply_chore_to_open(p_chore text) returns void
  language sql security definer set search_path = public as $$
    update public.chore_instances i
       set title = c.title, amount_kr = c.amount_kr, instructions = c.instructions,
           instruction_image = c.instruction_image, done_criteria = c.done_criteria,
           criteria_done = (select coalesce(jsonb_agg(x), '[]') from jsonb_array_elements(i.criteria_done) x where c.done_criteria @> jsonb_build_array(x))
      from public.chores c
     where c.id = p_chore and i.chore_id = c.id and i.status in ('open', 'taken')
       and public.is_parent(c.family_id)
  $$;
  ```
  Klienten kaller denne etter at `chores` er lagret, og sender ikke selv instansene for en endret oppgave.
- **Arbeidsmengde:** M
- **Status:** Rettet i 1.7.0. `saveCloud` sender bare kolonnene som er endret for `periods` og `chore_instances` som finnes. Testet med falsk klient i `js/storage.test.js`, ikke mot en ekte Supabase.

### DATA-02 · Godkjenning lagres ikke samlet, så utbetalingen kan mangle

- **Kategori:** Dataintegritet, feilhåndtering
- **Alvorlighetsgrad:** Medium
- **Fil:** `js/storage.js:386-409` (`saveCloud`), `js/logic.js:1005-1047` (`approvePending`)
- **Beskrivelse:**
  - En godkjenning er tre skrivinger i hver sin forespørsel, i denne rekkefølgen:
    1. `periods` (`bonus_awarded`)
    2. `chore_instances` (`approved`)
    3. `payouts`
  - Hvis nettet faller mellom 2 og 3, er oppgavene godkjent uten utbetaling.
  - `commit` setter tilstanden tilbake på skjermen, men databasen beholder det som kom inn.
  - `approvePending` virker bare på `pending`, så forelderen kan ikke godkjenne på nytt.
- **Konsekvens:** Penger barnet har tjent, mangler i lommeboken. Bonusen kan også være merket som gitt uten å være betalt.
- **Anbefalt løsning:**
  - Kort sikt: lagre `payouts` før `periods` og `chore_instances`. Id-en til utbetalingen er laget av id-ene til oppgavene som venter, så en ny godkjenning gir samme rad (idempotent), og bonusen regnes ut på nytt.
  - Lang sikt: én RPC `approve_week(period_id)` som gjør alt i én transaksjon i databasen.
- **Forslag til kodeendring:**
  ```js
  await applyPlan(client, "duties", plan.duties, "id", familyId);
  // Utbetalingen først: feiler resten, kan forelderen godkjenne på nytt og få samme rad.
  await applyPlan(client, "payouts", plan.payouts, "id", familyId);
  await applyPlan(client, "periods", plan.periods, "id", familyId);
  ```
  Sjekk at en ny uke (periode) aldri får en utbetaling i samme lagring. `guard_family` krever ikke at uken finnes for en utbetaling, men barnet må finnes.
- **Arbeidsmengde:**
  - XS: rekkefølgen.
  - M: RPC-en.
- **Status:** Rettet i 1.7.0 med `approve_week`, testet i `supabase/test/08-godkjenning.sql`.

### ARC-01 · Reglene for uker og oppgaver finnes både i JavaScript og SQL

- **Kategori:** Arkitektur, DRY
- **Alvorlighetsgrad:** Medium
- **Fil:**
  - `js/logic.js:561-765` (`materialize`, `ensureInstances`, `placeMissions`, `sharedClaimer`, `forfeitOpen`)
  - `supabase/schema.sql:1151-1359` (`shared_claimer`, `place_missions`, `maintain_periods`, `apply_checked`)
  - `js/logic.js:964-1003` mot `schema.sql:1527-1555` (innsending)
- **Beskrivelse:**
  - Barnets handlinger går gjennom SQL-reglene.
  - Forelderens app lager uker og oppgaver med JavaScript-reglene og lagrer resultatet.
  - De to må gi nøyaktig samme id-er, samme felles-logikk og samme stenging. Testene sjekker hver side for seg, men ingen test sammenligner dem.
- **Konsekvens:** En endring på bare én side gir data som ikke stemmer. Eksempler er et ekstra oppdrag i feil uke, en felles oppgave betalt to ganger, eller en uke stengt ulikt. Feilen blir synlig først i en familie med flere barn.
- **Anbefalt løsning:**
  - La databasen være eneste kilde for å lage uker og kopier.
  - Forelderen kaller `maintain_periods` (som barnet) og lagrer ikke selv uker og instanser som `materialize` har laget.
  - Behold `materialize` bare for prøvemodus.
  - Inntil da: en test som kjører samme scenario gjennom begge og sammenligner radene.
- **Forslag til kodeendring:** I `refreshMemberBody` for forelderen: `await client.rpc("maintain_periods")` før `reloadCloud()`, og fjern `persist()` etter `materialize`. `render()` bør ikke endre tilstanden (`app.js:190`). La `materialize` gjelde bare `mode === "local"`.
- **Arbeidsmengde:** L
- **Status:** Bekreftet i kode

### PERF-01 · Bilder kopieres inn i hver ukeoppgave, og all historikk lastes hver gang

- **Kategori:** Ytelse, ressursbruk
- **Alvorlighetsgrad:** Medium
- **Fil:**
  - `js/app.js:496-517` (bilder opptil ca. 180 000 tegn base64)
  - `js/logic.js:605`, `1104`, `supabase/schema.sql:1297` (kopi til hver instans)
  - `js/storage.js:346-384` (`select *` av all historikk)
  - `scripts/remind.mjs:51-59` (alle familier)
- **Beskrivelse:**
  - Et bilde på en oppgave blir kopiert til `chore_instances.instruction_image` for hver uke og hvert barn.
  - `loadCloud` leser alle instanser med alle kolonner ved oppstart, ved hver barnehandling og ved hver sanntidshendelse.
  - `remind.mjs` leser alle familiers instanser hver halvtime.
- **Konsekvens:** Fem oppgaver med bilde gir rundt 52 × 5 × 180 kB ≈ 47 MB per barn per år, lastet ned på nytt hver gang. Mobildata, batteri, kvoten i Supabase (egress og lagring) og tiden det tar å åpne appen vokser lineært med historikken.
- **Anbefalt løsning:**
  1. Ikke kopier bildet til instansene. Vis bildet fra `chores` (eller fra Storage, som er planlagt i fase 4).
  2. Velg kolonner eksplisitt.
  3. Les bare de siste ukene pluss summer for lommeboken (`walletFor`), eller la databasen regne ut summene.
- **Forslag til kodeendring:**
  ```js
  // logic.js snapshotFromChore og applyChoreToOpen
  instructionImage: null, // bildet hentes fra oppgaven i katalogen
  // render.js choreRow
  const image = safeImage(item.instructionImage || vm.state.chores.find((c) => c.id === item.choreId)?.instructionImage);
  ```
  I `maintain_periods`: sett `instruction_image` til `null` i insert. I `remind.mjs`: `select=id,period_id,family_id,status` for `chore_instances`.
- **Arbeidsmengde:** S for å slutte å kopiere, M for å begrense historikken.
- **Status:** Bekreftet i kode. Tallene er regnet ut, ikke målt.

### A11Y-01 · Fokus forsvinner ved hver handling

- **Kategori:** Universell utforming (WCAG 2.4.3 og 2.4.7)
- **Alvorlighetsgrad:** Medium
- **Fil:** `js/app.js:185-194` (`render` erstatter `root.innerHTML`)
- **Beskrivelse:** Hver handling tegner hele appen på nytt. Testet i Chromium: med fokus på «Ikke ferdig: Vask badet oppe» og mellomrom flyttet fokus seg til `BODY`.
- **Konsekvens:** Den som bruker tastatur, bryter eller skjermleser, mister plassen etter hvert trykk og må lete seg frem igjen gjennom hele siden. Det gjør appen tung å bruke for barn med motoriske vansker eller synsnedsettelse.
- **Anbefalt løsning:** Husk elementet som hadde fokus (`data-action` og `data-id`), og sett fokus tilbake etter tegningen.
- **Forslag til kodeendring:**
  ```js
  function focusKey() {
    const el = document.activeElement;
    if (!el?.dataset?.action) return null;
    const id = el.dataset.id ? `[data-id="${CSS.escape(el.dataset.id)}"]` : "";
    return `[data-action="${CSS.escape(el.dataset.action)}"]${id}`;
  }
  function render() {
    const key = focusKey();
    // … som før …
    root.innerHTML = renderApp(viewModel());
    if (key) root.querySelector(key)?.focus({ preventScroll: true });
  }
  ```
- **Arbeidsmengde:** S
- **Status:** Bekreftet

### A11Y-02 · For lav kontrast på hovedknappene

- **Kategori:** Universell utforming (WCAG 1.4.3 og 1.4.11)
- **Alvorlighetsgrad:** Medium
- **Fil:** `css/app.css:405-415` (`.primary`), `242` (`.pill.coral`), `340`, `472-479` (`.help-btn`, `.dot`), `350`, `383` (fokusramme)
- **Beskrivelse:** Utregnet kontrast (krav i parentes):
  - Hvit på korall `#ff7455`: 2,66:1 (4,5:1). Gjelder «Fullfør uke», «Send kode», «Hurra», `?` og tallprikken.
  - `.pill.coral`: 4,48:1 (4,5:1).
  - Korall fokusramme mot bakgrunnen: 2,39:1 (3:1).
- **Konsekvens:** Den viktigste knappen i appen er vanskelig å lese i sollys og for svaksynte.
- **Anbefalt løsning:** En mørkere korall på flatene med hvit tekst. `#c23f26` gir 5,21:1 med hvit og 4,67:1 mot bakgrunnen. Eventuelt mørk tekst (`--ink`) på dagens korall, som gir 4,53:1.
- **Forslag til kodeendring:**
  ```css
  :root { --coral-strong: #c23f26; }
  .primary, .dock button.primary, .help-btn[aria-expanded="true"], .dot { background: var(--coral-strong); }
  .primary { box-shadow: 0 8px 0 #9a3220; }
  .pill.coral { color: #a83a26; } /* 5,27:1 */
  .file-btn:focus-within, .icon-choice input:focus-visible + span { outline-color: var(--coral-strong); }
  ```
- **Arbeidsmengde:** XS
- **Status:** Bekreftet ved utregning

### PRIV-01 · Ingen personvernerklæring, sletting eller eksport

- **Kategori:** Personvern (GDPR art. 13, 15, 17 og 20, og barns personvern)
- **Alvorlighetsgrad:** Medium
- **Fil:**
  - Hele løsningen
  - AGENTS.md: «Et barn kan ikke slettes i appen.»
  - Ingen `families` delete-policy
- **Beskrivelse:** Appen behandler personopplysninger om barn: navn, samværsplan, penger, anbud med fritekst og e-post.
  - Det finnes ingen personvernerklæring, ingen måte å slette et barn, en konto eller en familie på, og ingen eksport.
  - Opplysningene sendes til Supabase (region ikke verifisert), ntfy.sh (varsler i klartekst, SEC-07), Google (fonter og innlogging), esm.sh og GitHub (logger, SEC-04).
- **Konsekvens:** Det er greit nok i en lukket pilot med kjente familier, men ikke for åpen registrering («hvem som helst potensielt»). Foresatte har krav på innsyn, sletting og informasjon.
- **Anbefalt løsning:** Fase 4 i planen.
  - En personvernside.
  - «Slett familien» (cascade finnes allerede på `family_id`).
  - Eksport som JSON for familien.
  - Dataminimering i varsler.
  - Selvhostede fonter.
  - Avklar region og databehandleravtale med Supabase.
- **Forslag til kodeendring:**
  ```sql
  create or replace function public.delete_family(f text) returns void
  language plpgsql security definer set search_path = public as $$
  begin
    if not public.is_parent(f) then raise exception 'bare en forelder kan slette familien'; end if;
    delete from public.families where id = f; -- cascade tar resten
  end $$;
  ```
  Legg den i listen over `revoke` og `grant` nederst i `schema.sql` og i `01-tilgang.sql`.
- **Arbeidsmengde:** M
- **Status:** Delvis rettet i 1.7.0. Familiens data kan lastes ned som JSON og CSV, foreldrene ser «Hva appen lagrer», og barnet ser «Dette vet appen om meg». Sletting av barn og familie i appen, en full personvernerklæring og databehandleravtaler gjenstår.

### OPS-02 · Ingen rutine for sikkerhetskopi og gjenoppretting

- **Kategori:** Produksjonsklarhet
- **Alvorlighetsgrad:** Medium
- **Fil:** README.md, docs (ingenting om backup)
- **Beskrivelse:**
  - Det står ingenting om sikkerhetskopi, gjenoppretting eller planen i Supabase.
  - Hva prosjektet har av backup og gjenoppretting til et tidspunkt (PITR), kunne ikke sjekkes herfra.
  - Penger til gode (`payouts`) og historikk finnes bare i databasen.
- **Konsekvens:** Hvis en feil i en lagring, en slettet tabell eller et tapt prosjekt rammer databasen, kan familiens historikk og det barna har til gode være borte.
- **Anbefalt løsning:**
  - Sjekk og dokumenter hva planen gir.
  - Ta i tillegg en ukentlig `pg_dump` til et privat sted. Det kan ikke være en offentlig Actions-artefakt.
  - Skriv en kort gjenopprettingsrutine i `docs/`.
- **Arbeidsmengde:** S
- **Status:** Delvis rettet i 1.7.0. Rutinen for kopi og gjenoppretting står i `docs/sikkerhetskopi.md`. Oppsettet i Supabase kunne fortsatt ikke verifiseres, og kopien må tas i bruk.

### SEC-05 · Ingen Content Security Policy og ikke noe vern mot innramming

- **Kategori:** Sikkerhetsheadere (A05)
- **Alvorlighetsgrad:** Low
- **Fil:** `index.html`
- **Beskrivelse:** GitHub Pages lar oss ikke sette headere. Det finnes ingen `<meta http-equiv="Content-Security-Policy">`. Escapingen er god, men en CSP er det neste laget om noe slipper gjennom, og den begrenser hvor data kan sendes. Innramming (clickjacking) kan ikke stoppes med meta. Det krever en header eller hosting med headere.
- **Konsekvens:** Det er ikke noe ekstra vern hvis XSS eller en kompromittert avhengighet slipper inn.
- **Forslag til kodeendring:** Etter SEC-03, med fonter og bibliotek fra eget opphav:
  ```html
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'sha256-<hash av importkartet>'; connect-src 'self' https://<prosjekt>.supabase.co wss://<prosjekt>.supabase.co https://ntfy.sh; img-src 'self' data: https:; style-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'">
  ```
- **Arbeidsmengde:** S
- **Status:** Bekreftet

### SEC-06 · Tilgang gis med e-post: en forelder kan legge inn og fjerne hvem som helst

- **Kategori:** Tilgangskontroll, forretningslogikk
- **Alvorlighetsgrad:** Low
- **Fil:**
  - `supabase/schema.sql:544-548` (`emails_write`)
  - `1000-1044` (`claim_membership`)
  - `515-518` (`members_read`)
- **Beskrivelse:**
  - En forelder kan legge inn hvilken som helst e-post som forelder eller barn i sin familie. Når den personen logger inn, blir kontoen med i familien.
  - Forelderen ser da `user_id` og om personen har logget inn.
  - En forelder kan fjerne den andre forelderen. Det er tilsiktet, men gir ingen gjenoppretting hvis en konto blir overtatt.
- **Konsekvens:** Lav i en pilot. Med åpne familier kan en ukjent «familie» legge inn e-posten til noen og se om personen bruker appen.
- **Anbefalt løsning:** Fase 3 erstatter e-postlisten med koder for å bli med. La ny tilgang kreve at personen godtar invitasjonen (`via = 'code'`). Varsle de andre foreldrene når en forelder fjernes.
- **Arbeidsmengde:** Del av fase 3
- **Status:** Rettet i 1.11.0. En e-post i familielisten er bare en invitasjon. `claim_membership` legger ikke inn medlemskap, og `handle_new_user` gjør ingenting. Personen ser familiens navn og svarer «Bli med» (`accept_invite`) eller «Nei takk» (`decline_invite`, som fjerner e-posten). En ukjent familie kan fortsatt legge inn e-posten til noen, men ser ikke `user_id` eller om personen bruker appen før personen har sagt ja. Når en forelder fjernes eller blir barn, får de voksne varsel med navnet og hvem som gjorde det (`notify_parent_removed`). `supabase/test/12-sletting-og-invitasjoner.sql` tester det.

### SEC-07 · Varsler med barnas data går i klartekst via ntfy.sh

- **Kategori:** Personvern, tredjepart
- **Alvorlighetsgrad:** Low
- **Fil:** `js/notify.js`, `js/app.js:877-881`, `912-921`, `1144-1148`, `scripts/remind.mjs:104`
- **Beskrivelse:**
  - Varslene inneholder barnets navn, beløp og fritekst fra anbud og fra foreldrene.
  - De sendes til den offentlige ntfy.sh, og emnet er eneste beskyttelse.
  - «Lag» gir et godt emne (72 bit tilfeldig, `app.js:705-710`), men feltet godtar også korte emner som kan gjettes, og forklaringen sier bare «langt, hemmelig».
- **Konsekvens:** Den som gjetter eller ser et emne, kan lese varslene og sende falske. Opplysningene lagres en periode hos en tredjepart.
- **Anbefalt løsning:**
  - Avvis emner kortere enn for eksempel 16 tegn.
  - Ta fritekst ut av varslene. Skriv «Nytt anbud fra X» og la detaljene stå i appen.
  - Vurder egen ntfy-server med tilgangsstyring, eller Web Push.
- **Arbeidsmengde:** S
- **Status:** Bekreftet i kode

### SEC-08 · Ingen grenser mot misbruk når appen åpnes for alle

- **Kategori:** Misbruk, ressursbruk (A04)
- **Alvorlighetsgrad:** Low (Medium ved åpen registrering)
- **Fil:**
  - `supabase/schema.sql`: kolonner uten lengdegrense, blant annet `chores.title`, `instructions`, `instruction_image`, `done_criteria`, `periods.feedback`, `chore_instances.review_note`, `allowed_emails.display_name`
  - `js/app.js:1100` (`shouldCreateUser: true`)
- **Beskrivelse:**
  - En forelder kan skrive vilkårlig store rader og vilkårlig mange rader i sin familie.
  - Det finnes ingen grense per familie og ingen CAPTCHA på innlogging.
  - Alle familier deler samme database og kvote.
- **Konsekvens:** I piloten skjer ingenting. Med åpen registrering kan én familie fylle databasen eller kvoten for utgående trafikk, og appen stopper for alle (DoS).
- **Anbefalt løsning:**
  - Legg `check (char_length(...) <= N)` på tekstkolonnene.
  - Sett en grense på `instruction_image` (for eksempel 250 000 tegn) eller flytt bildet til Storage med kvote.
  - Begrens antall barn, oppgaver og plikter per familie med en trigger.
  - Slå på CAPTCHA i Supabase Auth før åpning.
- **Arbeidsmengde:** S
- **Status:** Delvis rettet i 1.9.0. Sjekkregler på lengden (`*_size_check`, bildet høyst 400 000 tegn), `guard_family_size` på antall per familie, og høyst 20 anbud og sparemål per barn i døgnet. Appen har de samme antallene (`LIMITS`). I 1.11.0 kan appen sende et Turnstile-token med e-postkoden og innloggingen med kode (`turnstileSiteKey` i `js/config.js`). Det virker først når site key er lagt inn i appen og secret key i Supabase → Authentication → Attack Protection. Google-innloggingen har ingen CAPTCHA, men Google har sin egen sjekk.

### ARC-02 · Databaseendringer: én fil kjøres for hånd, uten versjon og med døde definisjoner

- **Kategori:** Teknisk gjeld, migrering
- **Alvorlighetsgrad:** Low
- **Fil:** `supabase/schema.sql:352` og `1046` (`handle_new_user`), `410` og `1637` (`guard_instance`), `471` og `1687` (`guard_period`)
- **Beskrivelse:**
  - `schema.sql` (1822 linjer) kjøres for hånd i SQL Editor etter hver publisering.
  - Det finnes ingen versjon i databasen, så appen gjetter på «utdatert» ut fra feilmeldinger (`outdatedDatabase`, regex).
  - Tre funksjoner er definert to ganger. Den første versjonen er død kode som overskrives lenger ned. Den eldste `guard_instance` bruker for eksempel fortsatt `member_role()`.
- **Konsekvens:** Det er lett å glemme å kjøre skjemaet, og appen viser «Databasen er ikke oppdatert». Døde definisjoner villeder den som leser filen.
- **Anbefalt løsning:**
  - Fjern de første definisjonene.
  - Legg til `create table schema_version (version text)` som settes nederst i filen. Appen kan da sammenligne med sin egen versjon og gi presis beskjed.
- **Arbeidsmengde:** S
- **Status:** Rettet i 1.7.0. `schema_version` settes nederst i filen, appen sammenligner med `DB_VERSION`, og de tre funksjonene står én gang. Filen kjøres fortsatt for hånd.

### ARC-03 · Id-ene til barn, oppgaver og plikter er felles for alle familier

- **Kategori:** Datamodell
- **Alvorlighetsgrad:** Low
- **Fil:** `supabase/schema.sql:38-58`, `122-135` (primærnøkkel `id`). Se også AGENTS.md: «Id-ene … er felles for alle familiene.»
- **Beskrivelse:**
  - `guard_family` sjekker om en id finnes hos hvem som helst (`known`).
  - En familie kan få feilmelding om en id som en annen familie har.
  - Standardoppgavene (`bad`, `gang` …) kan ikke brukes i en ny familie.
- **Konsekvens:** Fase 3 må lage nye id-er for alle standarddata. Gjennom feilmeldingene kan en familie finne ut om en id finnes hos en annen. Det er lite verdt, fordi id-ene er tilfeldige.
- **Anbefalt løsning:** Det er greit som det er. Ved en senere stor endring: sammensatt nøkkel `(family_id, id)` som i `adults`.
- **Arbeidsmengde:** L
- **Status:** Bekreftet

### PERF-02 · Alt lastes på nytt ved hver sanntidshendelse, og `materialize` kjører ved hver tegning

- **Kategori:** Ytelse
- **Alvorlighetsgrad:** Low
- **Fil:** `js/app.js:185-194`, `368-370`, `470-477`, `js/storage.js:330-343`
- **Beskrivelse:**
  - Hver hendelse gir 12 spørringer med `count: "exact"`.
  - Hver tegning kjører `materialize` over all historikk for alle barn.
  - Med SEC-01 lastes alt også på nytt når andre familier sletter noe.
- **Konsekvens:** Ingen merkbar effekt i dag. Kostnaden vokser med historikk og antall familier.
- **Anbefalt løsning:**
  - Filtrer abonnementet (SEC-01).
  - Bruk `count: "exact"` bare når en side er full.
  - Kjør `materialize` ved lasting og endring, ikke i `render()`.
- **Arbeidsmengde:** S
- **Status:** Bekreftet i kode

### PERF-03 · `maintain_periods` går gjennom alle familiers åpne oppgaver ved hver barnehandling

- **Kategori:** Ytelse, database
- **Alvorlighetsgrad:** Low
- **Fil:** `supabase/schema.sql:1226-1239`
- **Beskrivelse:**
  - `update chore_instances … where … and (auth.uid() is null or public.is_member(p.family_id))` kalles fra `child_action` ved hver avhuking.
  - `is_member` er `security definer` og kan ikke slås sammen med spørringen. Den kjøres derfor per rad over alle familiers åpne instanser.
- **Konsekvens:** Barnets avhuking blir tregere jo flere familier databasen har.
- **Anbefalt løsning:**
  - Avgrens til kontoens familier først.
  - Indeks på uker som er åpne.
- **Forslag til kodeendring:**
  ```sql
  with mine as (select family_id from public.members where user_id = auth.uid())
  update public.chore_instances i set …
    from public.periods p
   where i.period_id = p.id and i.status = 'open' and p.end_date < today
     and (auth.uid() is null or p.family_id in (select family_id from mine));
  create index if not exists periods_open on public.periods (end_date) where not closed;
  ```
- **Arbeidsmengde:** S
- **Status:** Bekreftet i kode. Ikke målt.

### A11Y-03 · Skjermleser får ikke vite om meldinger, aktiv fane og hovedinnhold

- **Kategori:** Universell utforming (WCAG 4.1.3, 1.3.1 og 2.4.1)
- **Alvorlighetsgrad:** Low
- **Fil:** `js/render.js:174-186` (`notice`), `622-624` (`dockButton`), `78-85` (ingen `<main>` i appvisningen)
- **Beskrivelse:** Testet i Chromium:
  - Ingen element har `aria-live`, `role="status"` eller `role="alert"`. Snakkeboblen er unntaket.
  - Aktiv fane er bare markert med klassen `on`.
  - Appvisningen har ingen `<main>`.
- **Konsekvens:** «Lagret.», «Koden stemte ikke» og andre feilmeldinger blir ikke lest opp.
- **Forslag til kodeendring:**
  ```js
  const error = vm.error && vm.authView !== "denied" ? `<div class="note" role="alert">${e(vm.error)}</div>` : "";
  const ok = vm.notice ? `<div class="note ok" role="status">${e(vm.notice)}</div>` : "";
  // dockButton
  `<button … class="${current === tab ? "on" : ""}" ${current === tab ? 'aria-current="page"' : ""}>`
  ```
  Pakk siden i `<main>` i `childView` og `parentView`.
- **Arbeidsmengde:** XS
- **Status:** Bekreftet

### UX-01 · Appen åpner ikke uten nett når den er koblet til Supabase

- **Kategori:** PWA, robusthet
- **Alvorlighetsgrad:** Low
- **Fil:** `sw.js:20-24` (bare filer fra eget opphav caches), `js/storage.js:165`, `js/app.js:347-355`
- **Beskrivelse:**
  - Service workeren cacher appens egne filer.
  - Supabase-biblioteket kommer fra esm.sh og caches ikke.
  - Uten nett feiler `createClient`, og brukeren ser «Fikk ikke kontakt med innloggingen».
  - Ingen data vises offline.
- **Konsekvens:** Appen gir ingen offline-opplevelse, selv om den er installerbar. Barnet kan ikke se listen i en butikk eller på hytta uten dekning.
- **Anbefalt løsning:**
  - Biblioteket fra eget opphav (SEC-03).
  - Lagre siste tilstand i `localStorage` og vis den skrivebeskyttet med et banner når nettet mangler.
- **Arbeidsmengde:** M
- **Status:** Bekreftet i kode

### TEST-01 · Hull i testene, og publiseringen venter ikke på databasetestene

- **Kategori:** Testing, CI
- **Alvorlighetsgrad:** Low
- **Fil:** `js/*.test.js`, `.github/workflows/pages.yml:21-23`
- **Beskrivelse:** Logikken og databasen er godt testet. Dette mangler:
  - Tester for `render.js`. Ingen test sjekker at fritekst blir escapet, så en regresjon blir XSS.
  - Tester for `app.js`.
  - Tester for `sw.js` og `remind.mjs`.
  - End-to-end i nettleser.
  - En test som sammenligner JS- og SQL-reglene (ARC-01).
  - Lint og typesjekk.

  `pages.yml` kjører bare `npm test`. Publiseringen går selv om databasetestene i `test.yml` feiler.
- **Konsekvens:** Feil i det brukeren ser og i påminnelsen oppdages først i produksjon.
- **Anbefalt løsning:**
  - En test som sender `<img onerror>` gjennom alle felt i `renderApp` og sjekker at det ikke blir HTML.
  - En Playwright-røyktest i prøvemodus i CI. Playwright finnes på GitHubs maskiner.
  - `// @ts-check` med JSDoc.
  - La publiseringen vente på `test.yml`, med `workflow_run` eller én felles workflow.
- **Arbeidsmengde:** M
- **Status:** Delvis rettet. Databasetestene stopper publiseringen (1.6.0), og `js/render.test.js` tester escaping på alle skjermene (1.7.0).

### CI-01 · Actions er ikke låst til versjon, mangler `permissions`, og `main` er ikke beskyttet

- **Kategori:** Leverandørkjede, CI/CD
- **Alvorlighetsgrad:** Low
- **Fil:** `.github/workflows/*.yml`
- **Beskrivelse:**
  - `actions/checkout@v4`, `setup-node@v4`, `upload-pages-artifact@v3` og `deploy-pages@v4` er referert med tagg, ikke med SHA.
  - Loggen advarer om at Node 20-actions er avviklet.
  - `reminder.yml` har ingen `permissions:` og får standardrettighetene til `GITHUB_TOKEN`.
  - `main` har ingen branch protection, ifølge API-et.
- **Konsekvens:** En kompromittert tagg kan kjøre kode med tilgang til service role-hemmeligheten i `reminder.yml`.
- **Forslag til kodeendring:**
  ```yaml
  permissions:
    contents: read
  # …
  - uses: actions/checkout@<full SHA> # v4.x
  ```
  Slå på branch protection med krav om grønne tester.
- **Arbeidsmengde:** XS
- **Status:** Bekreftet

### CODE-01 · Hardkodet «Fugl», Nils og Mamma som standard også for nye familier

- **Kategori:** Kodekvalitet, hardkodede verdier
- **Alvorlighetsgrad:** Low
- **Fil:**
  - `js/render.js:937` («for eksempel «Fugl er hos …»»)
  - `js/logic.js:19-27` (`DEFAULT_ADULTS`, `DEFAULT_FAMILY_NAME`)
  - `js/logic.js:188` («Spør Mamma eller Nils»)
  - `js/logic.js:333-336` (`adultsOf` faller tilbake på Nils og Mamma)
  - `DEFAULT_CHILD.anchorDate` er `2026-11-27`
- **Beskrivelse:** Det stemmer for familien `f-1` og prøvemodus. En ny familie i fase 3 uten voksne vil vise Nils og Mamma som betalere, og hjelpeteksten nevner Fugl.
- **Konsekvens:** Andre familier får feil navn. Det strider også mot ånden i AGENTS.md: «Skriv aldri «Mamma og Nils» rett i koden.»
- **Anbefalt løsning:**
  - Bruk barnets navn i hjelpeteksten.
  - La `adultsOf` gi en tom liste for en familie fra databasen.
  - Lag nøytrale standarddata når en familie opprettes i fase 3.
- **Arbeidsmengde:** S
- **Status:** Delvis rettet i 1.9.0. Hjelpeteksten bruker det første barnets navn, familienavnet har et nøytralt eksempel, og standardoppgaven sier «Spør en voksen». `adultsOf` gir allerede en tom liste for en familie fra databasen uten voksne (`stateFromTables`). Mamma og Nils er fortsatt standard i prøvemodus og for `f-1`. Nøytrale standarddata for en ny familie kommer med «Opprett familie».

### CODE-02 · Små robusthetsfeil i `app.js`

- **Kategori:** Kodekvalitet, edge cases
- **Alvorlighetsgrad:** Low
- **Fil:** `js/app.js:328`, `746-747`, `834-840`
- **Beskrivelse:**
  - `JSON.parse(localStorage.getItem("fugl-sett-utbetaling"))` står uten `try`. En ødelagt verdi kaster inne i `refreshMemberBody`, og brukeren får «Ingen rolle».
  - `toggle` leser `instance.checked` uten å sjekke at instansen finnes. Etter en omlasting kan den mangle, og da blir det `TypeError`.
  - «Slett plikt» spør ikke om bekreftelse, i motsetning til «Slett oppgave».
- **Forslag til kodeendring:**
  ```js
  function readSeen() { try { return new Set(JSON.parse(localStorage.getItem("fugl-sett-utbetaling") || "[]")); } catch { return new Set(); } }
  // toggle
  const instance = state.instances.find((item) => item.id === button.dataset.id);
  if (!instance) return;
  // delete-duty
  if (!confirm("Slette plikten?")) return;
  ```
- **Arbeidsmengde:** XS
- **Status:** Bekreftet i kode

### INFO-01 · Gamle kolonner og tabellen `settings` har fortsatt de voksnes emner

- **Kategori:** Teknisk gjeld, dataminimering
- **Alvorlighetsgrad:** Informational
- **Fil:** `supabase/schema.sql:21-36`, `190-191`, `769-774`
- **Beskrivelse:** `families.ntfy_nils` og `ntfy_mor` er ikke i bruk fra 1.5.0, men har fortsatt emnene og kan leses av alle i familien. `settings` er ikke i bruk.
- **Anbefalt løsning:** Tøm kolonnene når 1.5.0 har vært ute en stund (`update families set ntfy_nils = '', ntfy_mor = ''`). Fjern dem og `settings` senere.
- **Arbeidsmengde:** XS

### INFO-02 · Indeksen `members_user` er overflødig

- **Kategori:** Database
- **Alvorlighetsgrad:** Informational
- **Fil:** `supabase/schema.sql:840`
- **Beskrivelse:** Primærnøkkelen `(user_id, family_id)` starter med `user_id`, så `members_user (user_id)` gir ingenting ekstra og koster litt ved skriving.
- **Anbefalt løsning:** `drop index if exists public.members_user;`
- **Arbeidsmengde:** XS

---

## 4. Sluttrapport

### 4.1 Executive summary

Fugleappen er en liten, godt dokumentert PWA med en gjennomtenkt sikkerhetsmodell.

**Det som er bra:**

- Tilgangskontrollen ligger i databasen, ikke i appen.
- Barnas handlinger går gjennom én kontrollert funksjon.
- Testene dekker både reglene og hvem som får lese og skrive.
- Det finnes ingen kritiske sårbarheter. XSS, SQL-injeksjon og manglende RLS ble ikke funnet.

**Det som må rettes:**

- **Drift:** Påminnelsen har aldri virket i produksjon, og ingen har fått beskjed (OPS-01).
- **Lekkasjer mellom familier og søsken:**
  - Sanntid sender slettinger, med e-poster, til alle innloggede (SEC-01).
  - Barna kan lese foreldrenes varsler om søsken (SEC-02).
- **Integritet:** Lagringen fra forelderen er ikke transaksjonell, så avhukinger og utbetalinger kan gå tapt i sjeldne tilfeller (DATA-01, DATA-02).
- **Skalering:** Modellen «last alt, lagre diff» med bilder i hver ukeoppgave tåler ikke mange familier og lang historikk (PERF-01).

Appen passer for piloten med kjente familier når kravene i 4.10 er oppfylt. Før åpen registrering må sikkerhet, personvern og drift på plass.

### 4.2 Antall funn per alvorlighetsgrad

| Critical | High | Medium | Low | Informational | Totalt |
| --- | --- | --- | --- | --- | --- |
| 0 | 1 | 12 | 14 | 2 | 29 |

### 4.3 De fem viktigste funnene

1. **OPS-01**: Påminnelsen er død i produksjon, og jobben er grønn.
2. **SEC-01**: Slettinger i sanntid sender e-poster og id-er på tvers av familier.
3. **SEC-02**: Barn kan lese foreldrenes ntfy-emner og dermed søskens penger og anbud.
4. **DATA-02 og DATA-01**: Lagringen er ikke transaksjonell. Utbetalinger og avhukinger kan gå tapt.
5. **SEC-04 og PRIV-01**: Barnas navn og samvær havner i offentlig logg når påminnelsen slås på. Det finnes ingen personvernerklæring og ingen sletting.

### 4.4 Samlet sikkerhetsvurdering

**Moderat god.**

- Kjernen er solid:
  - RLS på alle tabeller.
  - Rettighetene er tatt fra `anon`.
  - `security definer` med fast `search_path`.
  - Vakter mot flytting mellom familier.
  - Testet tilgang for alle roller.
  - Gjennomført escaping.
  - Ingen hemmeligheter i koden eller historikken.
- Svakhetene ligger rundt kjernen, i kanaler som går utenom RLS:
  - Realtime-slettinger (SEC-01).
  - ntfy-emner (SEC-02).
  - Offentlige logger (SEC-04).
  - Tredjepartskode uten integritet (SEC-03).
  - Ingen CSP (SEC-05).
- Den farligste kombinasjonen er SEC-03 sammen med SEC-05: et kompromittert esm.sh gir full kontroll i alle familier uten noe ekstra vern. Sannsynligheten er lav, men konsekvensen er høy, og tiltaket er billig.
- Fra en angripers ståsted, med SEC-01 og åpen registrering: hvem som helst kan registrere seg og samle e-postadresser fra andre familier over tid.

### 4.5 Vurdering av teknisk gjeld

**Moderat.**

- Koden er ryddig, konsekvent navngitt og godt kommentert på norsk. Reglene er rene funksjoner.
- Gjelden ligger i:
  - Dobbel implementasjon av reglene (ARC-01).
  - Én stor, manuelt kjørt `schema.sql` med døde definisjoner (ARC-02).
  - Store filer: `logic.js` 1730 linjer, `app.js` 1356, `render.js` 981.
  - Lagring fra klienten tabell for tabell uten transaksjon.
  - Gamle kolonner (INFO-01).
- Ingen av delene haster i piloten. ARC-01 og lagringsmodellen bør likevel ryddes før fase 3 gjør appen større.

### 4.6 Vurdering av produksjonsklarhet

**Ikke klar for åpen produksjon. Klar for pilot med forbehold.**

- Det som mangler:
  - Overvåking. Feil vises bare hos brukeren.
  - Påminnelsen virker ikke (OPS-01).
  - Rutine for sikkerhetskopi (OPS-02).
  - Personvern (PRIV-01).
  - Versjonering av databasen (ARC-02).
  - Branch protection (CI-01).
- Det som er på plass:
  - Publisering med tester.
  - Tilbakerulling er enkel: tilbakestill en commit, og Pages publiserer på nytt.
  - `schema.sql` er testet for ny kjøring og for flytting fra gammel versjon.
- Når eksterne tjenester faller ut:
  - Faller esm.sh ut, kan ingen logge inn (UX-01).
  - Faller ntfy.sh ut, feiler bare varslene, med en synlig melding.
  - Faller Supabase ut, viser appen en feil og ingen data.

### 4.7 Prioritert tiltaksplan

**Fase A: nå, under én dag til sammen**

1. SEC-04: logg bare tall i `remind.mjs`.
2. OPS-01: legg inn hemmelighetene, og la en manglende hemmelighet gi rødt merke.
3. SEC-01: ta `allowed_emails`, `members` og `settings` ut av sanntid, og filtrer abonnementet per familie.
4. DATA-02: lagre utbetalinger før uker og oppgaver.
5. A11Y-02 og A11Y-03: farger, `role="alert"` og `role="status"`, `aria-current`.
6. CODE-02 og CI-01: små rettelser og `permissions:`.

**Fase B: før fase 3 (flere familier i appen)**

1. SEC-02: emnene bare for foreldre, og varsler fra databasen.
2. SEC-03 og SEC-05: biblioteket og fontene fra eget opphav, pluss CSP.
3. PERF-01: slutt å kopiere bilder, og velg kolonner.
4. DATA-01: RPC for å oppdatere åpne kopier.
5. A11Y-01: behold fokus etter tegning.
6. CODE-01: nøytrale standarder for nye familier.
7. OPS-02: sikkerhetskopi og gjenopprettingsrutine.

**Fase C: før åpen registrering**

1. PRIV-01: personvernside, sletting og eksport.
2. SEC-08: grenser og CAPTCHA.
3. SEC-06: invitasjon med kode som må godtas.
4. ARC-01: databasen som eneste kilde for uker.
5. ARC-02: skjemaversjon.
6. TEST-01: E2E og test av escaping.
7. Påminnelsen flyttes til `pg_cron`.

### 4.8 Quick wins

Hver av disse tar under en time:

- SEC-04 (logg tall)
- OPS-01 (hemmeligheter og avslutningskode)
- DATA-02 (rekkefølge i `saveCloud`)
- A11Y-02 (fargevariabel)
- A11Y-03 (ARIA)
- CODE-02 (`try`, sjekk av instans, bekreftelse)
- CI-01 (`permissions:`)
- INFO-02 (slett indeks)
- SEC-01, delen med publiseringen (én `do`-blokk i `schema.sql`)

### 4.9 Anbefalte langsiktige forbedringer

- **Forretningsoperasjoner i databasen:** godkjenning, innsending, oppdatering av katalog og opprettelse av uker som RPC-er i én transaksjon. Klienten blir et tynt lag, og ARC-01, DATA-01 og DATA-02 forsvinner.
- **Lesing som skalerer:** les bare det som vises (siste uker), og la databasen regne summene for lommeboken.
- **Varsler fra serveren:** `pg_net` og `pg_cron` i stedet for telefonene og GitHub Actions. Det gir presise påminnelser og ingen emner på barnas telefoner.
- **Bilder i Supabase Storage** med policy per familie.
- **Versjonerte migreringer** eller skjemaversjon, og publisering som venter på alle tester.
- **Hosting med headere** (for eksempel Cloudflare Pages eller Netlify) hvis CSP-headere og vern mot innramming blir viktig. Dette bør ikke gjøres før det er et konkret behov.

### 4.10 Begrensninger i gjennomgangen

**Ikke verifisert:**

- Innstillinger i Supabase-prosjektet: Auth (SMTP-grenser, CAPTCHA, utløpstid for JWT), status for Google OAuth-samtykke, plan, backup og PITR, region, og om produksjonsdatabasen er lik `schema.sql`.
- Om `anon` får slettinger i sanntid (SEC-01). Oppførselen for innloggede er bekreftet i dokumentasjonen til Supabase, ikke testet mot produksjonsprosjektet.
- GitHub-innstillinger: HTTPS på Pages og standardrettighetene til Actions, fordi API-et ble stoppet av proxyen. At hemmelighetene mangler, er utledet fra loggen.
- Den publiserte siden på github.io, esm.sh, ntfy.sh og supabase.com kunne ikke nås fra denne økten (nettverket er begrenset). Innholdet fra esm.sh er ikke revidert.

**Ikke gjort, med vilje eller fordi det mangler verktøy:**

- Ingen aktive sikkerhetstester mot produksjon.
- Ingen lasttest.
- Ingen linting eller typesjekk, fordi det ikke er satt opp og installasjon ikke var godkjent.
- Ingen avhengighetsrevisjon, fordi det ikke finnes noen lockfile.
- Bare Chromium er testet, ikke Safari eller Firefox.

Tallene i PERF-01 er regnet ut, ikke målt. DATA-01 er utledet fra koden og ikke gjenskapt mot en database.

---

## 5. Score

| Kategori | Score | Begrunnelse |
| --- | --- | --- |
| Informasjonssikkerhet | **68** | RLS-modellen, vaktene og tilgangstestene er solide. Escaping er gjennomført, og det finnes ingen hemmeligheter. Trekk for lekkasjer utenom RLS (SEC-01, SEC-02, SEC-04), tredjepartskode uten integritet og ingen CSP. |
| Kodekvalitet | **72** | Ryddig, lesbar og godt kommentert. Reglene er rene funksjoner. Trekk for dobbel logikk, store filer, døde SQL-definisjoner og ikke-transaksjonell lagring. |
| Arkitektur | **65** | Enkel og passende stack for formålet. Trekk for regler på to steder, forretningstransaksjoner i klienten, «last alt»-modellen og globale id-er. Det holder for noen få familier, ikke for åpen bruk. |
| Ytelse | **62** | Raskt i dag. Bildekopier, full historikk ved hver hendelse og spørringer over alle familier skalerer dårlig. |
| Vedlikeholdbarhet | **75** | Svært god dokumentasjon (AGENTS.md, arkitektur, regler, CHANGELOG) og gode tester. Ingen byggesteg. Trekk for størrelsen på filene og den manuelle databaseprosessen. |
| Testdekning | **68** | 77 enhetstester og grundige databasetester, også for tilgang og flytting fra gammel versjon. Ingen tester av grensesnittet, ingen E2E og ingen tester for påminnelsen eller service workeren. |
| Produksjonsklarhet | **48** | Påminnelsen virker ikke. Ingen overvåking, ingen dokumentert backup, ingen personvernerklæring og manuell databaseoppdatering. Publisering og tilbakerulling er enkle. |

## 6. Samlet vurdering

**GO WITH CONDITIONS** for piloten med kjente familier, på disse vilkårene:

1. Fase A i 4.7 er gjort: SEC-04 før OPS-01, deretter SEC-01 og DATA-02.
2. Familiene i piloten vet at varslene går via ntfy.sh, og at data om barna ligger hos Supabase.

**NO-GO for åpen registrering** («hvem som helst») inntil fase B og C er gjort, særlig SEC-02, SEC-03, SEC-08, PRIV-01 og OPS-02.
