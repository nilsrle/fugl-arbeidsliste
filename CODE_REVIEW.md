# Kodegjennomgang: KryssAv, ytelse og optimalisering

| | |
| --- | --- |
| Dato | 8. desember 2026 |
| Versjon | `main` på commit `79465de` (1.19.0). Produksjonsdatabasen er også 1.19.0. |
| Omfang | Hele appen, med vekt på ytelse: innlasting og sanntid (`js/app.js`, `js/storage.js`, `js/live.js`), reglene som kjøres ved hver tegning (`js/logic.js`, `js/render.js`), service workeren og filene som lastes ved oppstart (`sw.js`, `index.html`), og databasen (`supabase/schema.sql`: tilgangsregler, indekser, `claim_membership`, `maintain_periods` og sanntid). |
| Metode | Statistikk fra produksjonsdatabasen, bare lest (se del 2). Lokale målinger med oppdiktede familier og datoer, i Node 22 og Postgres 16. Lest koden og fulgt dataflyten fra en hendelse i sanntid til skjermen er tegnet. |
| Ikke gjort | Ingen skriving til produksjonsdatabasen, ingen lasttester mot den og ingen aktive sikkerhetstester. Ingen målinger på en ekte telefon. Ingen endringer i koden. |
| Rettet | I 1.20.0, samme dag. Se [del 7](#7-rettet-i-1200). Funnene under er beskrevet slik de var i 1.19.0. |
| Forrige gjennomgang | 1.17.1, med vedlegg C for den eksterne gjennomgangen av 1.18.1: `git show 79465de:CODE_REVIEW.md`. Status for de åpne funnene derfra står i [vedlegg A](#vedlegg-a-funn-fra-forrige-gjennomgang-og-status). ID-ene er de samme. |

Status på funnene:

- **Målt**: tallene kommer fra produksjonsdatabasen eller fra en lokal måling.
- **Bekreftet i kode**: følger direkte av koden, men er ikke målt.
- **Må sjekkes**: avhenger av noe som ikke kan ses herfra.

---

## 1. Sammendrag

Appen er rask i dag. Familien har 3 kontoer, 7 oppgaver og 2 uker i databasen, og ingen bilder. Den største kostnaden i databasen er Supabase sin egen sanntidstjeneste, og den er også liten: 340 sekunder databasetid fordelt på 58 773 kall siden statistikken ble nullstilt 2. desember.

Problemene kommer når familien får historikk og bilder. Mye av arbeidet vokser med antall uker, og hver endring laster hele familien på nytt. De viktigste funnene, etter hvor mye de betyr:

1. **Bildet til en oppgave kopieres inn i hver uke, og alt lastes ned ved hver innlasting** (PERF-07). Etter ett år med tre bilder per barn er én innlasting 48 MB, mot 0,5 MB uten bilder. Det merkes i datatrafikken på telefonen og i kvoten hos Supabase. Ingen i familien har lagt inn bilder ennå, så dette kan rettes før det skjer.
2. **Hver hendelse fra sanntid laster hele familien på nytt** (PERF-08). Det er 16–18 kall og all historikken, hver gang noen huker av, godkjenner eller lagrer. Det gjelder også ens egne lagringer.
3. **Tilgangsreglene i databasen kjøres én gang per rad** (DB-01). Med tre års historikk tar lesingen av oppgavene i ukene 14,5 ms, mot 2,3 ms med en regel som sjekker tilgangen én gang. Opptellingen av radene koster nesten like mye en gang til (PERF-09).
4. **`claim_membership` skriver medlemsraden ved hver innlasting** (DB-02). 738 oppdateringer av 3 rader.

Ingen av funnene gir gale beløp eller gal tilgang. De gjelder ytelse, datatrafikk og drift.

### Det som er bra

- **Databasen gjør de tunge jobbene riktig.** `approve_week` og `send_back` er transaksjoner med lås. `maintain_periods` skriver bare når noe er endret (LIVE-01), og påminnelsen henter bare kolonnene den trenger (PERF-05).
- **Tabellene har indekser på `family_id`.** Alle lesinger fra appen er avgrenset til familien og sortert på primærnøkkelen.
- **Sanntid er avgrenset per familie** (`family_id=eq.…` i `subscribeFamily`), og flere hendelser blir én innlasting (`js/live.js`).
- **Lagringen sender bare det som er endret** (SAVE-01), og like endringer på mange rader sendes samlet.

---

## 2. Kontroller og målinger

| Kontroll | Resultat |
| --- | --- |
| `npm test` (Node 22) | 166 av 166 gikk gjennom |
| Databasetestene (`scripts/test-db.sh`, lokal Postgres 16) | Alle gikk gjennom |
| Advisors i Supabase (ytelse og sikkerhet) | Se DB-01, DB-03 og DB-05 |
| Produksjonsdatabasen, bare lesing | `pg_stat_user_tables`, `pg_stat_statements` (siden 2. desember), `pg_policies`, `pg_index`, publiseringen for sanntid, funksjonene for tilgang og API-loggen for siste døgn. Ingen e-poster, emner eller nøkler er lest ut eller gjengitt her. |
| Lokal måling av appen | Et skript bygger en oppdiktet familie med to barn og 7 oppgaver hver. Det går gjennom 52 eller 156 uker med avhuking, innsending og godkjenning, og måler `materialize`, `renderApp`, `structuredClone`, `JSON.stringify` og størrelsen på tabellene. Med og uten et bilde på 150 kB på tre av oppgavene. |
| Lokal måling av databasen | `schema.sql` i en tom database, med 312 uker og 2 184 oppgaver i ukene for to oppdiktede barn. `EXPLAIN ANALYZE` som innlogget forelder, med og uten tilgangsregler. |

### Tallene fra appen

Målt i Node 22 på en PC. En vanlig telefon er gjerne 3–5 ganger tregere.

| Måling | 52 uker, uten bilder | 52 uker, med bilder | 156 uker, med bilder |
| --- | --- | --- | --- |
| Tabellene som JSON (det som lastes ned) | 514 kB | 48 MB | 143 MB |
| · av det oppgavene i ukene | 424 kB | 47 MB | 142 MB |
| `materialize` | 1,9 ms | 1,9 ms | 16,2 ms |
| `structuredClone(state)` | 1,4 ms | 55 ms | 153 ms |
| `JSON.stringify` to ganger (sjekken i `refreshMemberBody`) | 1,9 ms | 175 ms | 569 ms |
| `renderApp`, fanen Uker | 14,6 ms | 11,8 ms | 38,5 ms |
| HTML for fanen Uker | 55 kB | 55 kB | 160 kB |

### Tallene fra produksjonsdatabasen

| Hva | Tall |
| --- | --- |
| `members` | 3 rader, 738 oppdateringer, 22 078 sekvensielle søk |
| `allowed_emails` | 3 rader, 25 188 sekvensielle søk |
| `periods` | 2 rader, 466 oppdateringer (de fleste før LIVE-01 ble rettet) |
| Sanntid (`list_changes`) | 58 773 kall, 340 s, i snitt 5,8 ms |
| `maintain_periods` | 156 kall, i snitt 61 ms |
| `claim_membership` | 693 kall, i snitt 2,1 ms |
| `child_action` | 424 kall, i snitt 2,6 ms |
| Lesing av hele tabeller uten familie og uten sortering | Rundt 716 kall per tabell, se OBS-01 |
| Plass | Alle tabellene er under 110 kB. `chore_instances` er 104 kB, altså ingen bilder. |

---

## 3. Funn (P1: bør rettes før flere familier tas inn, eller før noen legger inn bilder)

### PERF-07 · Bildet kopieres inn i hver uke og lastes ned ved hver innlasting

**Status:** Målt lokalt. I produksjonen er det ingen bilder ennå.

**Hvor:** `js/logic.js:641` (ny oppgave i uken) og `:1193` (oppgaven endres), `supabase/schema.sql:1638-1646` (`maintain_periods`) og `child_action` (`'pick'`, rundt `:1939`), `js/render.js:771` (bildet vises fra kopien). Grensen er 400 000 tegn per bilde i begge tabellene (`schema.sql:995-1001`). Appen krymper bildet til rundt 180 000 tegn (`js/app.js:756`).

**Hva skjer:** Når en forelder legger et bilde på en oppgave, kopieres bildet inn i oppgaven i hver ny uke. Kopien blir liggende etter at uken er over. `loadCloud` leser alle kolonnene i alle ukene (`select("*")`). Med tre bilder per barn vokser én innlasting med rundt 45 MB per år. Hos en forelder gjør hver innlasting også `structuredClone` og to `JSON.stringify` av hele familien. Det tar 230 ms etter ett år på en PC, og mer på en telefon. Supabase teller den utgående trafikken mot kvoten i planen.

**Forslag:**

1. Bildet ligger bare på oppgaven i katalogen (`chores.instruction_image`). Oppgaven i uken viser bildet fra katalogen via `chore_id`. Slutt å kopiere i `logic.js`, `maintain_periods` og `child_action`.
2. En migrering i `schema.sql` setter `instruction_image = null` i `chore_instances`. Kolonnen kan stå til eldre versjoner av appen er borte.
3. Senere, hvis det trengs: legg bildene i Supabase Storage og lagre bare adressen. Da lastes bildet bare når det vises, og nettleseren kan hurtigbufre det.

En slettet oppgave mister da bildet i gamle uker. Historikken trenger ikke bildet.

**Innsats:** Liten til middels. Krever en ny databaseversjon og tester for at bildet vises i uken.

### PERF-08 · Hver hendelse fra sanntid laster hele familien på nytt

**Status:** Bekreftet i kode. Størrelsen er målt lokalt (tabellen i del 2).

**Hvor:** `js/app.js:157-161` (`reloads` kaller `queueRefresh`), `js/app.js:576-683` (`refreshMemberBody`) og `js/storage.js:471-487` (`loadCloud`).

**Hva skjer:** En hendelse fra sanntid kjører hele innloggingsflyten på nytt:

| Steg | Kall |
| --- | --- |
| `claim_membership` | 1 (skriver også, se DB-02) |
| `members` | 1 |
| `loadFamilies` | 0–1 |
| Barn: `child_action('maintain')` | 1 |
| `loadCloud`: 12 tabeller, med opptelling | 12 eller flere |
| Forelder: `schema_version` og kontoene med kode | 2 |
| Forelder: `family_role` og lagring, hvis `materialize` endret noe | 0–2 |

Det er 16–18 kall og all historikken, hver gang. Ens egne lagringer kommer også tilbake som hendelser. De venter til 4 sekunder etter lagringen (`quietUntil`, `js/app.js:327`), og så lastes alt på nytt. Når barnet huker av fem oppgaver, laster barnets telefon og hver forelder som har appen åpen, hele familien én gang hver.

**Forslag, i rekkefølge:**

1. En hendelse fra sanntid laster bare dataene: `reloadCloud()`, `materialize` og `render`. `claim_membership`, `members`, `schema_version` og kontoene med kode lastes ved innlogging, når appen kommer tilbake fra bakgrunnen (`visibilitychange`) og når dagen er ny.
2. Last bare tabellene hendelsen gjelder. Hendelsen fra Supabase sier hvilken tabell det gjelder (`table`). En avhuking trenger bare `chore_instances` og `periods`.
3. Last uken som går nå og de siste 8–12 ukene ved oppstart. Eldre uker lastes når fanen Uker åpnes. Det var også et forslag i den eksterne gjennomgangen av 1.18.1.

**Innsats:** Punkt 1 er lite. Punkt 2 og 3 er middels og trenger tester for at ingenting blir stående gammelt.

---

## 4. Funn (P2: bør gjøres når familien får historikk)

### DB-01 · Tilgangsreglene kjøres én gang per rad

**Status:** Målt lokalt. Advisors i Supabase melder det samme for `members_read`.

**Hvor:** Reglene i `supabase/schema.sql:663-780` og `:1476`. Funksjonene `sees_child`, `is_parent` og `is_member` (`schema.sql:376-470`).

**Hva skjer:** Reglene kaller en funksjon med en kolonne fra raden, for eksempel `sees_child(child_id)`. Da kan ikke Postgres sjekke tilgangen én gang. Funksjonen kjøres for hver rad, med et oppslag i `members` og `children` hver gang. `members_read` bruker `auth.uid()` direkte, og Supabase melder det som `auth_rls_initplan`.

Regelen `*_write` er `for all` på åtte tabeller. Den gjelder derfor også når noen leser, så Postgres sjekker både `*_read` og `*_write` for hver rad (`multiple_permissive_policies`).

Lokalt, 2 184 oppgaver i ukene, innlogget forelder:

| Spørring | Med reglene i dag | Uten regler | Regel som sjekker én gang |
| --- | --- | --- | --- |
| Første side, 1 000 rader | 14,5 ms | 0,8 ms | 2,3 ms |
| `count(*)` | 12,1 ms | – | 0,4 ms |

**Forslag:** To nye funksjoner som returnerer listene én gang, for eksempel `my_parent_families()` og `my_child_ids()` (`stable`, `security definer`). Reglene blir da `family_id = any ((select public.my_parent_families()))` og `child_id = any ((select public.my_child_ids()))`. Med `select` rundt blir kallet en InitPlan som kjøres én gang per spørring. `guard_family` sørger allerede for at `family_id` på raden er familien til barnet. Del `*_write` i `insert`, `update` og `delete`. Bruk `(select auth.uid())` i `members_read`.

Reglene skal bety det samme som før. `supabase/test/01-tilgang.sql` og `03-flere-barn.sql` dekker hvem som ser hva, og må gå gjennom uendret.

**Innsats:** Middels. Ingen endring i appen.

### PERF-09 · Hver side telles på nytt

**Status:** Målt lokalt.

**Hvor:** `js/storage.js:455-466` (`selectAll` med `count: "exact"`) og `:444-450` (`readAllPages`).

**Hva skjer:** Med `count: "exact"` teller PostgREST alle radene i tillegg til å lese siden, med de samme reglene. For oppgavene i ukene koster opptellingen nesten like mye som selve lesingen (12,1 ms mot 14,5 ms lokalt). Det gjelder 12 tabeller ved hver innlasting.

**Forslag:** Fjern opptellingen. `readAllPages` stopper når en side har færre rader enn `PAGE_SIZE`. `PAGE_SIZE` må ikke være større enn «Max rows» i Supabase (1 000 som standard).

**Innsats:** Liten. Testene for `readAllPages` må endres.

### DB-02 · `claim_membership` skriver ved hver innlasting

**Status:** Målt i produksjonen.

**Hvor:** `supabase/schema.sql:1318` (`purge_deleted_families`) og `:1361-1365` (oppdateringen av `members`).

**Hva skjer:** Funksjonen oppdaterer medlemsraden hver gang, også når ingenting er endret. I produksjonen er det 738 oppdateringer av 3 rader på 693 kall. Hver oppdatering lager en ny versjon av raden som autovacuum må rydde bort. Funksjonen kjører også `purge_deleted_families` hver gang. Familielisten søkes med `lower(email)`, og det finnes ingen indeks for det. Det gir 25 188 sekvensielle søk i `allowed_emails`. Med mange familier blir hvert søk et søk i alle familienes e-poster.

**Forslag:**

1. Legg til `and (m.email, m.role, m.display_name, m.child_id) is distinct from (user_email, a.role, a.display_name, a.child_id)` i oppdateringen.
2. La påminnelsen alene kjøre `purge_deleted_families`. Den kjører rundt 50 ganger i døgnet og gjør det allerede.
3. `create index allowed_emails_lower_email on public.allowed_emails (lower(email))`.
4. Kall `claim_membership` bare ved innlogging (PERF-08, punkt 1).

**Innsats:** Liten. Ny databaseversjon.

### DB-03 · Ingen indeks på `child_id`

**Status:** Meldt av advisors i Supabase. Bekreftet i `pg_index`.

**Hvor:** `chore_instances`, `periods`, `payouts`, `chores`, `duties`, `duty_checks`, `members`, `allowed_emails` og `join_codes` har fremmednøkkel på `child_id` uten indeks. Det samme gjelder `families.created_by`, `deleted_members.family_id` og `reminder_log.family_id`.

**Hva skjer:** I dag er tabellene så små at det ikke betyr noe. Med mange familier blir oppslag per barn sekvensielle søk. Det gjelder `maintain_periods`, `child_action`, påminnelsen og slettingen av et barn, som må sjekke alle tabellene som peker på barnet.

**Forslag:** Indekser på de store tabellene: `chore_instances (child_id)`, `periods (child_id, start_date)`, `payouts (child_id)` og `duty_checks (child_id)`. La de små tabellene være. Advisors melder også ni indekser som aldri er brukt. De skal stå. Tabellene er bare for små til at Postgres bruker dem ennå.

**Innsats:** Liten.

### PERF-10 · Reglene og skjermen vokser raskere enn historikken

**Status:** Målt lokalt.

**Hvor:** `js/app.js:259` (`render` kjører `materialize` hver gang), `js/logic.js:803` (`periodQualifies` for hver uke), `js/logic.js:806-808`, `js/logic.js:1683` (`periodSummaries`) og `js/render.js:1318` (`weeksTab`).

**Hva skjer:** Hvert trykk tegner hele appen på nytt (`innerHTML`) og kjører `materialize` først. `materialize` går gjennom alle ukene, og for hver uke søker den gjennom oppgavene i alle ukene (`state.instances.filter` og `.some`). Tre ganger så mye historikk gir åtte ganger så lang tid: 1,9 ms etter ett år og 16 ms etter tre år. Fanen Uker viser alle ukene, 160 kB HTML etter tre år. På en telefon blir det fort 100 ms per trykk.

**Forslag:**

1. Hopp over uker som er stengt og har låste krav (`closed` og `requirementsFrozen`) i `materializeChild`. De kan ikke endre seg.
2. Lag et oppslag fra uke til oppgaver (`Map`) én gang per `materialize` og én gang per tegning, i stedet for å søke i hele listen for hver uke.
3. Fanen Uker viser de siste 12 ukene og en knapp «Vis eldre uker».

**Innsats:** Liten til middels. Testene for reglene dekker det meste.

### PERF-11 · Oppstarten venter på nettet

**Status:** Bekreftet i kode.

**Hvor:** `sw.js:65-82`, `index.html:16-18` og `js/storage.js:178`.

**Hva skjer:**

- Service workeren henter hver fil fra nettet først, med `cache: "no-cache"`, og bruker kopien bare når nettet feiler. På dårlig mobildekning venter oppstarten på rundt 15 forespørsler før noe vises, uten tidsgrense. Filene har `?v=32` i adressen, og innholdet bak en slik adresse endrer seg aldri.
- Skriften lastes som et stilark fra Google Fonts i `<head>`. Det stopper tegningen til Google har svart.
- Supabase-biblioteket lastes fra esm.sh når appen starter. Service workeren hurtigbufrer det ikke, så det hentes fra nettleserens vanlige buffer eller fra esm.sh.

**Forslag:**

1. Cache først for filer med `?v=` i adressen, med eksakt treff og uten `ignoreSearch`. Nett først bare for selve siden (`navigate`) og `sw.js`. Rettingen av SW-01 gjelder fortsatt, og en ny versjon har nye adresser.
2. Legg DM Sans (woff2) og Supabase-biblioteket i repoet. Det løser også PRIV-03 og en del av SEC-09.
3. `<link rel="modulepreload">` for modulene, så nettleseren ikke må lese `app.js` før den henter resten.

**Innsats:** Middels. Punkt 2 legger filer fra andre inn i repoet og må godkjennes først.

---

## 5. Andre funn (P3: backlog)

| ID | Hvor | Hva | Forslag |
| --- | --- | --- | --- |
| PERF-12 | `js/storage.js:350`, `:360` | `upsert(...).select()` og `update(...).select()` svarer med hele radene. Med bilder i ukene (PERF-07) kommer bildet tilbake ved hver lagring. `confirmUpsert` trenger bare antallet, og for katalogen `id`, `title` og `amount_kr`. | `.select(key)`, og `.select("id,title,amount_kr")` for `chores`. |
| PERF-06 | `js/app.js:322` (`persist`) | Hver lagring hos en forelder spør om rollen først. Fra forrige gjennomgang, fortsatt åpent. | Spør ved innlasting. RLS stopper uansett feil rolle. |
| RT-01 | `supabase/schema.sql:1276-1279`, `js/app.js:540` | `reminder_log` er med i publiseringen for sanntid, men appen lytter ikke på den. Hver påminnelse blir da en endring sanntid må lese og forkaste. | Ta `reminder_log` ut av listen i `schema.sql`, eller lytt på den. |
| RT-02 | Sanntid | `postgres_changes` på 11 tabeller er den største kostnaden i databasen (340 s siden 2. desember). Supabase sjekker hver endring mot reglene for hver mottaker. | Når det er mange familier: én melding per familie med Broadcast fra en trigger i databasen (`realtime.send`), og ingen `postgres_changes`. Ikke nødvendig nå. |
| DB-04 | `pg_stat_statements` | `maintain_periods` tar 61 ms i snitt i produksjonen, men 5 ms lokalt med tre års historikk. | Mål på nytt om en uke. Statistikken har kall fra før LIVE-01 ble rettet. Ingen endring nå. |
| DB-05 | Advisors, sikkerhet | Triggerfunksjonene (`guard_*`, `handle_new_user`, `notify_parent_removed`, `sync_allowed_member`) kan kalles av `PUBLIC`. Et direkte kall feiler, så det er rydding, ikke et hull. | `revoke execute on function … from public` for triggerfunksjonene. |
| OBS-01 | `pg_stat_statements` | Rundt 716 lesinger av hele tabeller uten familie og uten sortering, og like mange av `settings?id=eq.1`. Dagens app leser med `family_id` og sortering, og det gjør påminnelsen også. API-loggen for siste døgn har bare trafikk fra påminnelsen. | **Må sjekkes.** Kan være en gammel versjon av appen i hurtigbufferen på en telefon, eller tester fra før familiene kom. Se etter `settings` i API-loggen. |

---

## 6. Handlingsplan

1. **PERF-07 før noen legger inn et bilde.** Én databaseversjon: slutt å kopiere bildet, nullstill kopiene og vis bildet fra katalogen.
2. **PERF-08 punkt 1, PERF-09 og DB-02** i samme versjon. Små endringer som fjerner 4–6 av kallene ved hver hendelse og nesten halvparten av databasetiden for lesingen.
3. **DB-01 og DB-03** i én databaseversjon, med tilgangstestene uendret.
4. **PERF-10** når familien har et halvt år med historikk.
5. **PERF-11** sammen med SEC-09 og PRIV-03, når siden flyttes til eget domene.
6. **PERF-08 punkt 2 og 3** og **RT-02** når det er flere familier.

---

## 7. Rettet i 1.20.0

Alle funnene er gått gjennom. De fleste er rettet. Tre er bevisst ikke gjort, med begrunnelse under. `npm test` (189 tester) og databasetestene går gjennom. Den nye testfilen `supabase/test/15-ytelse.sql` dekker endringene i databasen. Tilgangstestene (`01-tilgang.sql`, `03-flere-barn.sql`) er uendret.

| ID | Status | Hva er gjort |
| --- | --- | --- |
| PERF-07 | Rettet | Forslag 1 og 2. Bildet kopieres ikke inn i uken i `js/logic.js`, `maintain_periods` eller `child_action('pick')`. `instructionImageOf` i `js/render.js` viser bildet fra katalogen, og kopien bare når oppgaven er slettet. `schema.sql` setter `chore_instances.instruction_image` til `null` hver gang den kjøres. Forslag 3 (Supabase Storage) er ikke gjort. |
| PERF-08 | Punkt 1 og 2 rettet | En hendelse fra sanntid kjører ikke innloggingen på nytt. `refreshRows` leser bare radene hendelsene gjelder, med id, og en sletting fjerner raden uten å lese. Etter et brudd i sanntid leses alle tabellene. Det forelderen lagrer, legges inn i radene appen har lest (`applySaved`). Etter en handling hos barnet og en vurdering leses bare tabellene de endrer. **Punkt 3 er ikke gjort:** uker på rad, saldoen, nedlastingen og fanen Uker trenger alle ukene. Med PERF-07 og punkt 2 lastes historikken bare ved oppstart, når appen kommer tilbake fra bakgrunnen og når dagen er ny. |
| DB-01 | Rettet | `member_families()`, `parent_families()` og `visible_children()`, og reglene bruker `in (select …)`. (`= any ((select …))` med en tabell som svar virker ikke i Postgres.) `*_write` er delt i `insert`, `update` og `delete`. `members_read` bruker `(select auth.uid())`. Lokalt: første side 2,2 ms mot 14,5 ms, `count(*)` 0,7 ms mot 12,1 ms. |
| PERF-09 | **Ikke endret, med vilje** | Uten opptellingen kan ikke `readAllPages` skille en siste side fra en side Supabase har kortet ned fordi «Max rows» er lavere enn `PAGE_SIZE`. Da ville appen lest for lite uten å si fra, og `materialize` kunne laget rader som finnes. Etter DB-01 koster opptellingen 0,7 ms. |
| DB-02 | Rettet | Forslag 1, 3 og 4, og forslag 2 delvis: `claim_membership` rydder slettede familier bare når det finnes en som er eldre enn sju dager. Oppdateringen hopper over rader uten endring. Indeks på `lower(email)`. |
| DB-03 | Rettet | Indekser på `chore_instances (child_id)`, `periods (child_id, start_date)`, `payouts (child_id)`, `duty_checks (child_id)` og `reminder_log (family_id)`. |
| PERF-10 | Rettet | `materialize` hopper over stengte uker med låste krav og ingen åpne oppgaver. `indexInstances` slår opp oppgavene i hver uke én gang i `streakInfo`, `periodSummaries` og `weeksAchieved`. Fanen Uker viser de siste 12 ukene og «Vis eldre uker», og Penger de siste 12 betalte utbetalingene og «Vis eldre utbetalinger». Profileringen viste at det meste av tiden for en tegning gikk til å lage nye `Intl`-formater for hvert beløp og hver dato. De lages nå én gang. |
| PERF-11 | Rettet | Forslag 1, 2 og 3. Filer med `?v=`, `fonts/` og `vendor/` kommer fra kopien. Siden og `config.js` hentes fra nettet først, med kopien etter 3 sekunder. DM Sans og Supabase-biblioteket ligger i repoet, med lisensene. `modulepreload` for modulene. Sjekket i Chromium: ingen forespørsler til andre nettsteder, skriften er DM Sans, og appen starter uten nett. |
| PERF-12 | Rettet | `returnedColumns`: `id,title,amount_kr` for katalogen, ellers nøkkelen. Familiens rad svarer med `id`. |
| PERF-06 | Rettet | Rollen spørres bare når lagringen feiler, for å forklare feilen. |
| RT-01 | Rettet | `reminder_log` er tatt ut av publiseringen. |
| RT-02 | Ikke gjort | Ikke nødvendig med én familie, og kan ikke testes lokalt. Vurderes når det er flere familier. |
| DB-04 | Venter | Mål på nytt om en uke, som foreslått. |
| DB-05 | Rettet | `execute` er tatt fra `public`, `anon` og `authenticated` for triggerfunksjonene. |
| OBS-01 | Sjekket, ikke funnet | API-loggen for siste døgn har ingen forespørsler til `settings`, bare påminnelsen (`node`) og ett kall med `curl` fra gjennomgangen. Ingen nettleser har brukt appen det døgnet. Telleren i `pg_stat_statements` gikk likevel fra 716 til 727 mellom to målinger. Loggen går bare ett døgn tilbake, så kallene kom trolig før det. Den eneste kjente kilden er en gammel versjon av appen i hurtigbufferen på en telefon. Ingen kode i repoet leser `settings`. Sjekk telleren igjen om en uke. Stiger den, se i loggen for det døgnet. |

### Tallene etter 1.20.0

Den samme målingen som i del 2, med 156 uker og uten bilder:

| Måling | 1.19.0 | 1.20.0 |
| --- | --- | --- |
| `materialize` | 15,6 ms | 0,9 ms |
| `renderApp`, Oppgaver | 14,5 ms | 0,7 ms |
| `renderApp`, Godkjenn | 34,2 ms | 2,0 ms |
| `renderApp`, Penger | 35,0 ms | 1,8 ms |
| `renderApp`, Uker | 40,2 ms | 1,2 ms |
| HTML for fanen Uker | 160 kB | 14 kB |
| Første side med oppgaver fra databasen (lokalt) | 14,5 ms | 2,2 ms |
| `count(*)` av oppgavene (lokalt) | 12,1 ms | 0,7 ms |

I målingen er ingen utbetalinger betalt, så Godkjenn og Penger viser fortsatt alle 312. I en familie som betaler, er listene korte.

Produksjonsdatabasen er fortsatt 1.19.0 til `schema.sql` er kjørt der.

---

## Vedlegg A: Funn fra forrige gjennomgang og status

| ID | Tittel | Status |
| --- | --- | --- |
| PERF-04 | Hele familien lastes på nytt, og bilder kopieres inn i hver uke | Delt i PERF-07 (bildene) og PERF-08 (innlastingen). Rettet i 1.20.0, unntatt PERF-08 punkt 3. |
| PERF-06 | Rollen sjekkes før hver lagring | Rettet i 1.20.0 |
| OPS-04 | E-postkoden kommer bare frem til Supabase-teamet | Delvis rettet i 1.15.0. Egen SMTP venter på domenet. |
| DATA-03 | Ingen automatisk sikkerhetskopi | Delvis rettet i 1.12.0 med myk sletting og nedlasting. Automatisk sikkerhetskopi gjenstår. |
| DATA-04 | Lagringen går i mange steg uten transaksjon | Delvis rettet: godkjenning og tilbakesending er transaksjoner. Vanlig lagring er det ikke. |
| OPS-05 | Databasen og appen publiseres hver for seg | Åpen |
| SEC-09 | Tredjepartskode uten integritet, ingen CSP | Delvis rettet i 1.20.0: Supabase-biblioteket og skriften ligger i repoet (PERF-11). Turnstile lastes fortsatt fra Cloudflare når CAPTCHA er på. CSP gjenstår. |
| PRIV-02 | Kontoene i Supabase Auth slettes aldri | Åpen |
| PRIV-03 | Skriften lastes fra Google | Rettet i 1.20.0 (PERF-11) |
| ARC-01 | Reglene finnes både i JavaScript og SQL | Åpen. PERF-07 ble endret begge steder i 1.20.0. |
| ARC-04 | `app.js` er for stor og uten tester | Åpen |
| CI-02 | `main` er ikke beskyttet, ingen linting eller typesjekk | Åpen. Beskyttelsen må sjekkes. |
| LOGIC-04, LOGIC-05, CODE-05, UX-02 | Se `git show 79465de:CODE_REVIEW.md`, del 4 | Åpne. Ikke vurdert på nytt. |
| OPS-03, SEC-11, SEC-13, CODE-03, CODE-04 | Fra 1.11.0 | Rettet i 1.14.0 og 1.15.0. Se `git show 79465de:CODE_REVIEW.md`, vedlegg A. |
| LOGIC-01, LOGIC-02, LOGIC-03, OPS-07, PERF-05, DATA-05, TEXT-01 | Fra 1.17.1 | Rettet i 1.18.0 |
| LIVE-01, SAVE-01, PAY-01, AUTH-01, NOTIFY-01, BUILD-01, SW-01, DEMO-01 | Ekstern gjennomgang av 1.18.1 | Rettet i 1.19.0. Funksjonene i produksjonen er de samme som i `schema.sql`. Effekten av LIVE-01 er ikke målt der ennå (se vedlegg B). |

## Vedlegg B: Begrensninger

- Statistikken i `pg_stat_statements` og `pg_stat_user_tables` er samlet siden 2. desember, før 1.19.0. Noen tall gjelder derfor også eldre versjoner. Tellerne for tabellene så ikke ut til å følge med: påminnelsen oppdaterte `schema_version` mens gjennomgangen pågikk, uten at telleren endret seg. Les tallene som størrelsesorden.
- Målingene av appen er gjort i Node på en PC. Tegningen i nettleseren (DOM) er ikke målt, og ingenting er målt på en telefon.
- Målingene av databasen er gjort lokalt i Postgres 16. Produksjonen kjører Postgres 17 hos Supabase. Det er forholdet mellom tallene som teller, ikke tallene selv.
- Innstillingene i Supabase (for eksempel «Max rows»), Cloudflare og GitHub er ikke sett.
- Linjenumrene i del 3–5 gjelder commit `79465de`.
- Tallene i del 7 er målt lokalt på samme måte som i del 2. Ingenting er målt på en telefon eller i produksjonen etter rettingene.
