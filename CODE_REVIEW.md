# Kodegjennomgang: KryssAv

| | |
| --- | --- |
| Dato | 5. desember 2026 |
| Versjon | Grenen `claude/determined-franklin-l8krbp` på commit `08622c2` (1.17.1). `main` er på 1.17.0. |
| Omfang | `js/`, `css/`, `index.html`, `sw.js`, `supabase/schema.sql`, `scripts/` og `worker/`. Mest tid på reglene for uker, innsending, godkjenning, påminnelser og oppdrag, og på påminnelsesskriptet. |
| Metode | Lest koden og fulgt dataflyten. Kjørt testene. Bekreftet de nye logiske feilene med et lite skript mot `js/logic.js`, med et oppdiktet barn. |
| Ikke gjort | Ingen tester mot produksjonsdatabasen eller den publiserte siden. Ingen endringer i koden. Databasetestene er ikke kjørt her, men de gikk gjennom i GitHub Actions på `main` (1.17.0), og 1.17.1 endrer ikke databasen. |
| Forrige gjennomgang | 1.11.0: `git show 1151f86:CODE_REVIEW.md`. Funnene derfra står med ny status i [vedlegg A](#vedlegg-a-funn-fra-1110-og-status). ID-ene er de samme. |
| Ny funksjonalitet | Forslagene fra søket på nett står i [`docs/funksjonsforslag.md`](docs/funksjonsforslag.md). |

**Oppdatert 6. desember 2026:** LOGIC-01, LOGIC-02, LOGIC-03, OPS-07, PERF-05, DATA-05 og TEXT-01 er rettet i 1.18.0. Se `CHANGELOG.md`. Resten er åpent.

**Oppdatert 8. desember 2026:** En ekstern gjennomgang av 1.18.1 fant åtte feil. Sju er bekreftet og rettet i 1.19.0. Den åttende er bekreftet, men ikke endret. Se [vedlegg C](#vedlegg-c-ekstern-gjennomgang-av-1181).

Status på funnene:

- **Bekreftet**: sett i koden og bekreftet ved kjøring.
- **Bekreftet i kode**: følger direkte av koden, men er ikke kjørt.
- **Må sjekkes**: avhenger av en innstilling som ikke kan ses herfra.
- **Rettet i 1.18.0**: rettet og dekket av tester.

---

## 1. Sammendrag

KryssAv er en statisk PWA i ren JavaScript med Supabase som database. Siden 1.11.0 har appen fått myk sletting med angrefrist, tilbakesending i én transaksjon, påminnelse som startes fra Cloudflare, kortere koder for voksne, ny designprofil og barnevennlige ord i Oppdrag.

Databasen er fortsatt den sterkeste delen. `approve_week` er et godt eksempel. Den låser uken, sjekker at det som godkjennes, fortsatt venter, regner beløpet og bonusen på nytt, og stopper hvis forelderens skjerm er gammel. To foreldre kan ikke godkjenne den samme uken to ganger.

Denne gjennomgangen fant ingen nye kritiske feil. Den fant fire logiske feil som familien vil merke. Alle fire er rettet i 1.18.0:

1. **En uke uten oppgaver nullstiller rekken** (LOGIC-01). En ferieuke der forelderen har fjernet oppgavene, tar fra barnet streaken og neste antrekk til fuglen.
2. **Påminnelsen teller oppgaver som er huket av** (LOGIC-02). Et barn som har huket av alt, men ikke sendt inn, får høre «Du har fortsatt 7 oppgaver».
3. **Én feil i påminnelsesskriptet stopper resten** (OPS-07). Feiler lagringen av loggen, kan barnet få det samme varselet mange ganger, og familiene etter får ingen påminnelse.
4. **Påminnelsesskriptet henter all historikk hver halvtime** (PERF-05). Med bilder i oppgavene vokser dette for hver uke og hver familie.

To ting fra forrige gjennomgang må fortsatt på plass før andre familier slipper til: egen e-posttjeneste (OPS-04) og automatisk sikkerhetskopi (DATA-03).

### Modenhet

| Område | Nivå (1–5) | Endring siden 1.11.0 |
| --- | --- | --- |
| Arkitektur | **3** | Uendret. `app.js` er vokst fra 2 033 til 2 119 linjer, og `schema.sql` er 3 007 linjer. |
| Sikkerhet | **3** | Databasen er nivå 4. Nettleseren mangler fortsatt CSP og eget Supabase-bibliotek (SEC-09). |
| Testdekning | **3** | 151 enhetstester (117 før). Nye tester for logoene, avkrysningen og ordene barnet ser. Fortsatt ingen tester for `app.js` eller ende-til-ende. |
| Lesbarhet | **4** | Uendret. Regler og valg står forklart i koden og i `docs/`. |
| Universell utforming | **4** | Ny: 48 × 48 px avkrysning, synlig fokus, 4,5:1 kontrast, 200 % tekst og høy kontrast i Windows. |

### Det som er bra

- **Godkjenning og tilbakesending er transaksjoner** (`approve_week`, `send_back`). Beløp, bonus og betaler sjekkes i databasen.
- **Barnet endrer bare gjennom `child_action`**, som sjekker barnet, familien og grensene.
- **Datoen kommer fra databasen.** `submitted_on` settes til norsk dato i `guard_instance`, så en telefon med feil klokke kan ikke flytte en innsending.
- **Myk sletting med sju dagers angrefrist** og nedlasting før sletting.
- **Påminnelsen startes fra Cloudflare** og kjører i GitHub Actions. Den lagrer når den kjørte. Foreldrene får en gul stripe når den har stoppet.

---

## 2. Kontroller som er kjørt

| Kontroll | Resultat |
| --- | --- |
| `npm test` (Node 22) | 151 av 151 gikk gjennom |
| `node scripts/build-site.mjs` | Bygget gikk gjennom |
| Databasetestene | Ikke kjørt her. Grønne i GitHub Actions for `main` på 1.17.0. 1.17.1 endrer ikke databasen. |
| Skript mot `js/logic.js` | Bekreftet LOGIC-01 og LOGIC-02 med et oppdiktet barn. Se under. |

---

## 3. Logiske feil (P1: bør rettes i neste versjon)

### LOGIC-01 · En uke uten oppgaver nullstiller rekken

**Status:** Rettet i 1.18.0. Bekreftet før rettingen. En uke der barnet ikke hadde noe å gjøre (`periodIsEmpty`), verken teller eller bryter rekken, og står som «Ingen oppgaver» under Uker. Pause per barn (F-01) er ikke bygget.

**Hvor:** `js/logic.js:816` (`periodQualifies`) og `js/logic.js:862` (`streakInfo`).

**Hva skjer:** `periodQualifies` sier nei når barnet ikke har noen egne oppgaver i uken (`own.length === 0`). `streakInfo` nullstiller rekken for hver stengt uke som ikke er hel. En tom uke teller derfor som en uke barnet ikke klarte.

Det skjer når:

- en forelder fjerner alle oppgavene i en ferieuke
- søsken har tatt alle de felles oppgavene, så barnet ikke har noen egne igjen

**Bekreftet slik:** Et barn med én hel og godkjent uke har streak 1. Forelderen fjerner oppgavene før neste uke. Etter den tomme uken er streaken 0.

**Konsekvens:** Barnet mister streaken og neste antrekk til fuglen uten å ha gjort noe galt. Bonusen gjelder hver uke for seg og påvirkes ikke. Appen sier ikke hvorfor. Teksten «Denne uken ble ikke hel» vises bare når noe er «Ikke gjort».

**Forslag:** La en uke uten egne oppgaver være nøytral i `streakInfo`. Den skal verken telle eller nullstille. Gjør det samme i visningen av ukene. Legg også inn pause for et barn (F-01 i `docs/funksjonsforslag.md`), så en ferieuke er et valg og ikke et hull.

### LOGIC-02 · Påminnelsen teller oppgaver som er huket av

**Status:** Rettet i 1.18.0. Bekreftet før rettingen. Påminnelsen teller bare det som ikke er huket av. Er alt huket av, står det «Du har huket av alt. Husk å trykke Fullfør uke.». Med innsending ved ukeslutt kommer det da ingen påminnelse.

**Hvor:** `js/logic.js:1701` (`reminderPlan`).

**Hva skjer:** Påminnelsen teller alle oppgaver med status `open`. En oppgave som er huket av, men ikke sendt inn, har fortsatt status `open`.

**Bekreftet slik:** Et barn som har huket av alle 7 oppgavene, får «Hei Fugl! Du har fortsatt 7 oppgaver denne uken. Du rekker det.»

**Konsekvens:** Barnet får feil beskjed og tror at appen ikke har lagret avhukingen. Det viktigste, å sende inn uken, står ikke i varselet.

**Forslag:**

- Tell bare det som ikke er huket av.
- Er alt huket av, si «Du har huket av alt. Husk å sende inn uken.»
- Er uken alt sendt inn, send ingenting (som nå).
- Legg inn en test for hver av de tre.

### LOGIC-03 · Påminnelsen kommer bare én fast ukedag, aldri siste dag

**Status:** Rettet i 1.18.0. Påminnelsen kommer også på ukens siste dag, med tittelen «Siste dag i uken». Mer → Varsler viser ikke hvilke dager den kommer for hvert barn, men forklaringen sier det.

**Hvor:** `js/logic.js:1701` (`reminderPlan`).

**Hva skjer:** Påminnelsen sendes bare på den valgte ukedagen, og bare hvis barnet er hos familien den dagen.

**Konsekvens:**

- Er den valgte ukedagen ikke med i barnets uke, kommer det aldri noen påminnelse. Det gjelder for eksempel korte opphold eller en endret plan.
- Den mest nyttige påminnelsen, siste dag før uken stenges, finnes ikke.

**Forslag:** Send en påminnelse på ukens siste dag i tillegg, når noe ikke er sendt inn. Vis i Mer → Varsler hvilke dager påminnelsen faktisk kommer for hvert barn.

### OPS-07 · Én feil i påminnelsesskriptet stopper resten og gir doble varsler

**Status:** Rettet i 1.18.0. Dagen merkes før varselet sendes, og merket slettes hvis ntfy svarer feil. En feil for ett barn eller én familie blir en advarsel, og `reminder_ran` kalles alltid etter løkken. Testet i `scripts/remind.test.mjs` med en falsk Supabase og en falsk ntfy.

**Hvor:** `scripts/remind.mjs:176` og `:198`. Feilen fanges av `fail` (`:24`), som avslutter skriptet.

**Hva skjer:** Etter at varselet er sendt, lagres en rad i `reminder_log` eller `pay_reminders`. Feiler den lagringen, kaster `rest` en feil som ingen fanger. Skriptet stopper med en gang.

**Konsekvens:**

- Barnet har fått varselet, men dagen er ikke merket. Neste kjøring sender det på nytt. Påminnelsen kjører flere ganger i timen, og vinduet er tre timer, så det kan bli mange like varsler.
- Familiene etter i listen får ingen påminnelse.
- `markRan` kjøres ikke, så foreldrene får den gule stripen selv om påminnelsen kjører.

**Forslag:**

- Fang feilen per barn og per familie, tell den og gå videre.
- Kjør `markRan` i en `finally`.
- Skriv gjerne loggraden før varselet sendes, og slett den hvis ntfy svarer feil. Da sendes varselet høyst én gang.

### PERF-05 · Påminnelsen henter all historikk for alle familier hver halvtime

**Status:** Rettet i 1.18.0. Skriptet henter bare åpne oppgaver uten bilder og dagens logg, og ikke ukene eller katalogen. `reminder_log` og `pay_reminders` ryddes ikke, men de er små og leses ikke lenger i sin helhet (`pay_reminders` leses med to kolonner).

**Hvor:** `scripts/remind.mjs:84-92`.

**Hva skjer:** Hver kjøring henter alle familier, oppgaver, uker, alle `chore_instances` og hele `reminder_log`. `chore_instances` har bildet i hver ukeoppgave (`instruction_image`, se PERF-04).

**Konsekvens:** Kjøringen blir tregere og henter mer data for hver uke og hver familie, minst 48 ganger i døgnet. Til slutt treffer den grensen for dataoverføring i Supabase eller tidsgrensen for jobben i GitHub Actions.

**Forslag:**

- Hent bare uker som ikke er stengt eller som sluttet i går.
- Hent bare oppgavene i de ukene, uten `instruction_image`.
- Hent bare dagens rader i `reminder_log`.
- Rydd `reminder_log` og `pay_reminders` etter for eksempel 90 dager.

### DATA-05 · Databasen godtar et opphold som er like langt som syklusen

**Status:** Rettet i 1.18.0 med `children_stay_check`. Krever at `schema.sql` kjøres på nytt.

**Hvor:** `supabase/schema.sql:128` har `stay_days >= 0`, men ingen grense oppover. `normalizeChild` i `js/logic.js` begrenser til `cycleDays - 1`.

**Konsekvens:** Skrives `stay_days` lik eller større enn `cycle_days` rett mot databasen, overlapper to uker på samme dag. Da kan to uker være åpne samtidig. Appen viser en annen plan enn databasen bruker, fordi appen retter verdien når den leser.

**Forslag:** `check (stay_days < cycle_days)`, lagt på med `not valid` og sjekket etterpå, slik som de andre grensene.

---

## 4. Andre forbedringer (P2: backlog)

| ID | Fil | Hva | Forslag |
| --- | --- | --- | --- |
| LOGIC-04 | `js/logic.js:1596` (`payerReminders`) | Den som skal betale, får bare én påminnelse per utbetaling. Glemmer de den, kommer det ikke flere. | Påminn igjen etter en uke, høyst tre ganger. |
| LOGIC-05 | `js/logic.js:540` (`payerFor`) | Annenhver betaler regnes fra ukens nummer (`period.index`). Flytter en forelder startdatoen, kan rekkefølgen snu for de neste ukene. | Regn fra datoen, eller vis hvem som betaler de neste ukene når startdatoen endres. |
| CODE-05 | `js/app.js:499-507`, `:380-401` | I prøvemodus kalles aldri `remember()`, så `baseline` er tom. Feiler lagringen (for eksempel fullt `localStorage` med bilder), står endringen igjen på skjermen uten å være lagret. | Kall `remember()` etter `loadLocal()`, og rull tilbake til `before` i `commit`. |
| UX-02 | `js/app.js:255` | Datoskiftet sjekkes bare når siden tegnes på nytt. En telefon som står åpen over natten, viser gårsdagen til noen trykker. | Sjekk datoen med en tidtaker hvert minutt, eller ved `focus`. |
| PERF-06 | `js/app.js:322` (`persist`) | Hver lagring hos en forelder spør databasen om rollen (`familyRole`) før den lagrer. Det er ett ekstra kall hver gang. | Spør én gang ved innlasting. Databasen stopper uansett feil rolle med RLS. |
| TEXT-01 | `supabase/schema.sql` (`child_action`) | Noen feilmeldinger fra databasen sier fortsatt «anbud», «motbud» eller «oppdraget» til barnet. Se 1.17.1 i `CHANGELOG.md`. | **Rettet i 1.18.0.** Barnet ser «forslag» og «ny pris». |
| PRIV-03 | `index.html:16-18` | DM Sans lastes fra Google Fonts fra 1.17.0. Google får IP-adressen til hver bruker. Funnet fra 1.11.0 er derfor fortsatt åpent, nå med en ny skrift. | Legg skriftfilen i repoet. Det gjør også CSP enklere (SEC-09). |

---

## 5. Konkret handlingsplan

1. ~~**Rett LOGIC-01 og LOGIC-02** med tester.~~ Gjort i 1.18.0, sammen med LOGIC-03. Begge er små endringer i `js/logic.js`. Teksten i påminnelsen står bare der, i `reminderPlan`.
2. ~~**Gjør påminnelsesskriptet robust og lett (OPS-07, PERF-05).**~~ Gjort i 1.18.0. Fang feil per familie, kjør `markRan` til slutt, og hent bare det som trengs.
3. **Egen e-posttjeneste (OPS-04)** når kryssav.no er på plass, og **automatisk sikkerhetskopi (DATA-03)**.
4. ~~**Grense i databasen for opphold og syklus (DATA-05)**, sammen med TEXT-01.~~ Gjort i 1.18.0.
5. **CSP, eget Supabase-bibliotek og skriften i repoet (SEC-09, PRIV-03)** når siden flyttes til Cloudflare.

---

## Vedlegg A: Funn fra 1.11.0 og status

| ID | Tittel | Status i 1.17.1 |
| --- | --- | --- |
| OPS-03 | Påminnelsene ble nesten aldri sendt | Rettet i 1.14.0: Cloudflare starter påminnelsen, og foreldrene ser når den kjørte sist. Se OPS-07 og PERF-05 for nye svakheter i skriptet. |
| OPS-04 | E-postkoden kommer bare frem til Supabase-teamet | Delvis rettet i 1.15.0: appen sier hvorfor. Egen SMTP venter på domenet. |
| DATA-03 | Sletting kan ikke angres, og ingen automatisk sikkerhetskopi | Delvis rettet i 1.12.0: myk sletting i sju dager og nedlasting før sletting. Automatisk sikkerhetskopi gjenstår. |
| OPS-05 | Databasen og appen publiseres hver for seg | Åpen |
| SEC-09 | Tredjepartskode uten integritet, ingen CSP, innlogging i `localStorage` | Åpen |
| PRIV-02 | Kontoene i Supabase Auth slettes aldri | Åpen |
| ARC-04 | `app.js` er for stor og uten tester | Åpen. Filen er større nå. |
| PERF-04 | Hele familien lastes på nytt, og bilder kopieres inn i hver uke | Åpen. Gjør PERF-05 verre. |
| DATA-04 | Lagringen går i mange steg uten transaksjon | Delvis rettet: godkjenning og tilbakesending er transaksjoner fra 1.13.0. Vanlig lagring er det ikke. |
| ARC-01 | Reglene finnes både i JavaScript og SQL | Åpen |
| CI-02 | `main` er ikke beskyttet, ingen linting eller typesjekk | Må sjekkes for beskyttelsen. Linting og typesjekk mangler fortsatt. |
| SEC-11 | Koden for en voksen er et ihendehavertegn | Rettet i 1.15.0: 5 minutter og varsel til de voksne |
| SEC-13 | En forelder kan endre `created_by` | Rettet i 1.15.0 |
| CODE-03 | To trykk på «Send kode» sender to e-poster | Rettet i 1.15.0 |
| CODE-04 | Familien ligger igjen på telefonen etter utlogging | Rettet i 1.15.0 |
| PRIV-03 | Skriftene lastes fra Google | Åpen. Gjelder nå DM Sans. |
| SEC-07, SEC-10, SEC-12, SEC-14, PRIV-04, OPS-06, PERF-03, ARC-03, ARC-05, TEST-02, UX-01, INFO-01 | Se `git show 1151f86:CODE_REVIEW.md` | Ikke vurdert på nytt i denne gjennomgangen. Ingen av dem er rettet i CHANGELOG etter 1.11.0. |

## Vedlegg B: Begrensninger

- Innstillingene i Supabase, Cloudflare og GitHub er ikke sett.
- Den publiserte siden og produksjonsdatabasen er ikke testet. Det ble ikke gjort aktive sikkerhetstester.
- `child_action`, RLS-reglene og sletting er lest i forrige gjennomgang og bare stikkprøvd nå.
- Linjenumrene gjelder commit `08622c2`.

## Vedlegg C: Ekstern gjennomgang av 1.18.1

8. desember 2026. Hvert funn er sjekket i koden. Hver retting har en test som feiler uten rettingen.

| ID | Funn | Status |
| --- | --- | --- |
| LIVE-01 | Barnets telefon lastet familien om og om igjen. Innlastingen kaller `child_action('maintain')`, `maintain_periods` skrev åpne uker selv uten endring, og hver skriving ga en ny hendelse fra sanntid. | Rettet i 1.19.0. `maintain_periods` skriver bare når `requirements` eller `menu_created` er forskjellig. Test: `14-sanntid-og-betaler.sql` teller oppdateringer. |
| SAVE-01 | `saveCloud` sendte hele raden for voksne, barn, oppgaver, plikter og familien. To foreldre som endret hvert sitt felt, overskrev hverandre med gamle verdier. | Rettet i 1.19.0. Alle tabellene sender bare kolonnene som er endret. Endrer begge samme felt, vinner den siste. Test: `memoryDb` i `js/storage.test.js`. |
| PAY-01 | `approve_week` sjekket at betaleren var en voksen i familien, ikke at det var den uken skulle ha nå. | Rettet i 1.19.0 med `payer_for` i databasen. Test: `14-sanntid-og-betaler.sql`. Se også LOGIC-05. |
| AUTH-01 | `TOKEN_REFRESHED` lastet familien på nytt og tegnet skjermen, så teksten i et åpent skjema ble borte. | Rettet i 1.19.0 (`authNeedsReload`). Test: `js/live.test.js`. |
| NOTIFY-01 | Feilet ntfy for én mottaker, ble merket slettet, og neste kjøring sendte påminnelsen til alle på nytt. | Rettet i 1.19.0. De som feilet, lagres som hash i `reminder_log.retry`, og bare de får varselet neste gang. Test: `scripts/remind.test.mjs`. |
| BUILD-01 | `node scripts/build-site.mjs js` slettet kildemappen. | Rettet i 1.19.0 (`checkTarget`). Test: `scripts/build-site.test.mjs`. |
| SW-01 | Feilet `cache.put`, fikk siden den gamle kopien i stedet for det nye svaret fra nettet. | Rettet i 1.19.0. Test: `scripts/sw.test.mjs`. |
| DEMO-01 | Konkrete standardverdier i den offentlige koden: barnet «Fugl» med ankerdato 2026-11-27 og 14/7-plan (`DEFAULT_CHILD` i `js/logic.js`), standarddatoen i `schema.sql` og eksempeladressene `bytt-ut-…@gmail.com`. | Bekreftet, ikke endret. Nye familier får dagens dato og 7/6 fra `create_family`, så verdiene brukes bare i prøvemodus, som reserve og i første oppsett. Navnene står i `CLAUDE.md`, og testene bygger på datoen. Venter på at eieren bestemmer om datoen og planen skal byttes med noe nøytralt. |

Forslag fra samme gjennomgang, ikke gjort:

| Forslag | Vurdering |
| --- | --- |
| Lagre endring i katalogen og de åpne kopiene i én databasefunksjon | Samme som DATA-04. Krever en ny RPC. SAVE-01 gjør at to foreldre ikke lenger overskriver hverandre, men et brudd midt i lagringen kan fortsatt gi katalogen uten kopiene. |
| Last uken som går nå, for seg, og historikken etterpå | Samme som PERF-04. Gir mest når familien har mange uker. |
| Tester i nettleser | Krever Playwright som utviklingsavhengighet. Gjør ARC-04 mindre farlig. |
| Første oppsett uten eksempeladresser i `schema.sql` | Lav risiko: Gmail tillater ikke bindestrek, så `bytt-ut-…@gmail.com` kan ikke være en ekte konto. Kan gjøres sammen med DEMO-01. |
