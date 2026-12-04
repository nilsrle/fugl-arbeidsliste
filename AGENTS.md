# For agenter

Dette er inngangen for Cursor, Claude Code, Gemini, Copilot og andre agenter. Les denne filen før du endrer noe. `docs/arkitektur.md` har mer om dataflyt og database. `docs/regler.md` er reglene med brukerens ord. `README.md` er for mennesker.

## Hva appen er

Statisk, mobil PWA uten byggesteg. Barna huker av gjøremål. Mamma og Nils godkjenner og endrer listen. En familie kan ha flere barn. Fugl er det første, med id `fugl`. GitHub Pages serverer rotmappen. Supabase er databasen når `js/config.js` er fylt ut. Uten det er appen i prøvemodus og bruker `localStorage`.

## Språk og navn

- Appen heter Fugleappen. Fugl er det første barnet. «Hei, {navn}» og «Se {navn}s side» bruker barnets navn, ikke appens. `possessive` i `js/render.js` lager «Fugls» og «Mads'». Repoet og adressen heter fortsatt `fugl-arbeidsliste`.
- Brukergrensesnittet er norsk bokmål, kort og hverdagslig.
- Maskoten heter fuglen. Skriv aldri kylling eller kyllingen.
- Husholdningen er Mamma og Nils. Nils er stefar. Kall ham ikke pappa eller far. Den andre voksne heter Mamma, ikke mor eller moren.
- Teksten i barnets uke er nøyaktig «Du er hos Mamma og Nils denne uken» når barnet er der. Foreldrene ser «{navn} er hos Mamma og Nils denne uken».

## Forretningsregler

Ikke endre disse uten å oppdatere tester, `docs/regler.md`, README og CHANGELOG.

- Hver oppgave har sitt eget beløp i kroner. Bare det en forelder godkjenner, teller.
- Bonus er et fast beløp når et valgt antall oppgaver er godkjent i perioden. Standard er 50 kr ved 3 oppgaver. Den gis én gang per periode. Antall og beløp settes per barn.
- Streak er antall hele perioder på rad. Den gir ikke penger. Fuglen får nye antrekk etter 1, 3, 6, 10 og 15 hele uker.
- En hel uke betyr at alt i den ukens liste ble sendt inn innen periodens sluttdato og senere godkjent. Én «ikke gjort» bryter streaken.
- «Fullfør uke» krever minst én avhuket oppgave. Avhukede blir `pending`. Uavhukede blir `missed` og gir 0 kr. De flyttes ikke til neste uke.
- Tar perioden slutt uten innsending, blir åpne oppgaver `missed`, også om de var huket av.
- Neste periode bygges på nytt fra katalogen. Ingen carry-over.
- Beløp på noe som er sendt inn, godkjent eller stengt, endres ikke når katalogen endres. Åpne rader oppdateres med en gang.
- Samvær er per barn. Fugl: ankerdato `2026-11-27`, `stayDays` 7, `cycleDays` 14. Aktiv uke er fra og med ankomstdag til og med avreisedag. 2. desember 2026 ligger i uken 27. november–4. desember. Neste aktive uke er 11.–18. desember. Søsken kan ha en annen plan, og to barn kan ha uke fra samme dag.
- Hverdagsplikter gir ikke penger og teller ikke på Fullfør uke. Avhukingen gjelder den dagen.
- To oppgaver med samme navn er to rader, vist som (1/2) og (2/2). «En gang til» lager en kopi.

## Flere barn

- `children` har navn, ukeplan (`anchorDate`, `cycleDays`, `stayDays`), bonus, `payerMode`, egen påminnelse og `ntfyTopic`. `settings` har bare det som gjelder hele familien: standard påminnelse og emnene til Nils og Mamma.
- Oppgaver og plikter har `childId`. Tom betyr felles (oppgave) eller alle barna (plikt). `choresFor` og `dutiesFor` gir barnets egne pluss de felles.
- Ukens id er `${childId}_${start}`, for eksempel `fugl_2026-11-27`. Understrek fordi `,.:()` er reservert i filtrene til PostgREST. Instans- og utbetalings-id-er endres ikke.
- Felles oppgave betyr «én jobb, ett barn». Hvert barn med uke får en kopi med `shared: true`. Huker et barn av, får søskens åpne kopier i uker som overlapper status `taken` og `takenBy`. Fjernes haken, åpnes de igjen hvis søskens uke ikke er stengt og ikke er over. `taken` teller ikke i innsending, bonus eller streak, og en uke med bare `taken` er ikke hel. Barnet ser ikke oppgaver et søsken har tatt. Blir en felles kopi ferdig fordi en forelder fjerner et kriterium (`applyChoreToOpen`), tar den første kopien oppgaven på samme måte, så to søsken ikke får betalt for den samme.
- En felles oppgave kan ikke være eget område eller i en valggruppe. `upsertChore` avviser det, og databasen har `chores_felles_check`.
- Antallet barnet skal velge i en valggruppe, er det minste `choicePick` i gruppen (`groupsOf`), som `min(choice_pick)` i `maintain_periods` og `child_action('pick')`. `upsertChore` setter tallet som lagres, på alle barnets oppgaver i gruppen.
- `materialize` lager ikke uker som er over i ettertid, akkurat som `maintain_periods`. Et nytt barn med første uke i fortiden eller en flyttet startdato får derfor ikke en historikk med uker som aldri fantes. En åpen uke fra før startdatoen ble flyttet, stenges når den er over.
- Hverdagsplikter: `dutyChecks[barn][dag][plikt]`, og i databasen id `plikt|barn|dag`. Påminnelsesloggen: `barn|dag`, og primærnøkkel `(child_id, day)`.
- Et barn kan ikke slettes i appen.

## Egne oppdrag

- Barnet sender et anbud: `title`, `problem`, `solution`, `priceKr` (helt tall 1–10 000). `validateMission` i `js/logic.js` og `child_action('propose_mission')` har de samme feilmeldingene. Høyst `MAX_OPEN_MISSIONS` (5) som venter (`proposed` eller `countered`) per barn.
- Status: `proposed` → `accepted` (forelder godkjenner, `amountKr = priceKr`), `countered` (forelder gir motbud `offerKr`, aldri lik prisen), `rejected` (forelder avslår, `parentNote` er påkrevd) eller `withdrawn` (barnet trekker). `countered` → `accepted` (barnet sier ja, `amountKr = offerKr`) eller `withdrawn` (nei takk). `accepted` → `rejected` med «Avlyst.» så lenge oppgaven er åpen.
- Et godkjent oppdrag blir én instans med `missionId`, `choreId: null`, id `i-${periodId}-${missionId}`, `sortOrder` 1000 og løsningen som forklaring. `placeMissions` legger den i barnets åpne uke (ikke stengt, i dag innenfor uken). Ellers venter den til neste uke. `missions.instanceId` peker tilbake. Ett oppdrag kommer i én uke, aldri to (`chore_instances_one_per_mission`).
- En oppdragsinstans telles i penger og bonus som andre godkjente instanser. `countsForWeek` holder den utenfor `periodQualifies` og `waitingOnApproval`, så den verken gjør uken hel eller bryter streaken når den blir `missed`.
- `missionStage` gir `waiting` for et godkjent oppdrag uten instans, ellers instansens status.

## Roller og lagring

- `parent`: Mamma eller Nils. Kan skrive oppgaver, beløp, innstillinger, godkjenning og utbetaling.
- `child`: et barn. `allowed_emails.child_id` kobler kontoen til barnet, og `my_child_id()` gir barnet. Skriver ikke tabellene selv. Alt går gjennom RPC `child_action`, som bare rører barnets egne rader. Det gjelder også anbudene. En barnekonto uten barn får beskjed om at en forelder må koble den under Mer → Kontoer.
- Medlemskap kommer fra `claim_membership`. Den returnerer `{ ok, message }` og kaster ikke. E-posten må være bekreftet og finnes i `allowed_emails` (små bokstaver). Ellers slettes medlemsraden i det samme kallet, og slettingen blir stående fordi funksjonen returnerer i stedet for å kaste. `member_role()` gir bare en rolle når e-posten fortsatt står i `allowed_emails`.
- Forelder lagrer med diff i `saveCloud`: bare endrede rader upsertes, og svaret må inneholde like mange rader som ble sendt. Tomt svar eller RLS-feil (`42501`) blir en synlig feilmelding med e-post og rolle. Ikke svelg den feilen.
- `persist` lagrer ikke for et barn i skyen. Barnets endringer er allerede skrevet av `child_action` eller `set_my_reminder`. For alle andre som ikke er forelder, kaster den.
- Prøvemodus (`mode === "local"`) skriver bare `localStorage`. Banneret skal si at brukeren ikke er innlogget.
- Innlogget visning skal vise «Innlogget som <e-post> · Forelder» eller «· <barnets navn>». Barnets startside viser ikke den linjen. Den ligger under Meg og i foreldrevisningen.
- Et beløp må være et helt tall, `parseAmountKr`. Mellomrom og et avsluttende «kr» fjernes, så «80 kr» blir 80. «80,5» avvises og blir ikke 0.

## Filkart

| Fil | Ansvar |
| --- | --- |
| `index.html` | Skall, PWA-meta, laster `js/config.js` og modulen `js/app.js`. |
| `css/app.css` | Mobil layout, dock, prøvemodus-banner. |
| `js/config.js` | Offentlig Supabase-URL og publishable/anon-nøkkel. Ingen hemmelighet. |
| `js/app.js` | Oppstart, innlogging, hendelser, `persist`, `childDo`, `activeChild`, service worker, `beforeinstallprompt`. `unsavedInput` sier om noe er skrevet i et skjema uten å være sendt. Da lastes siden ikke på nytt. |
| `js/logic.js` | Rene regler: barn, uker, beløp, bonus, streak, lommebok (`walletFor`), ikoner (`guessIcon`, `choreIcon`, `instanceIcon`), felles oppgaver, egne oppdrag, innsending, påminnelse, flytting av gamle data (`upgradeLegacyState`), og om installasjonsvalget skal vises (`installOffer`). |
| `js/logic.test.js` | Tester for `js/logic.js`. |
| `js/render.js` | HTML for barn (oppgaverader, lommebok), forelder, ikonvalg, barnevelger, barneskjema, anbud (barnets fane Oppdrag og «Anbud» under Godkjenn), innlogging og avvist konto. |
| `js/storage.js` | `localStorage`, `loadCloud`, `saveCloud`, feiltekst når skriving avvises. `selectAll` og `readAllPages` leser en tabell side for side. |
| `js/storage.test.js` | Tester at endret beløp er med i skriveplanen, at avvist svar kaster, at barn og anbud kommer likt tilbake og lagres i riktig rekkefølge, og at lesingen får med alle radene når databasen gir færre per svar. |
| `js/map.js` | Tilstand ↔ database-rader. |
| `js/bird.js` | SVG for fuglen. |
| `js/notify.js` | POST til ntfy.sh. |
| `sw.js` | Nettverk først med `cache: no-cache`, deretter lokal kopi hvis telefonen er offline. Bare en sideåpning får forsiden som reserve, aldri et skript eller stilark. Cache `fugl-v15`. |
| `manifest.webmanifest`, `icons/` | PWA-ikoner. `start_url` og `scope` er `./`, så de virker under `/fugl-arbeidsliste/`. Ikke bruk `/`. |
| `supabase/schema.sql` | Tabeller, RLS, triggere (også `guard_mission` og `guard_own_account`), `claim_membership`, `child_action`, `maintain_periods`, `place_missions`, `my_child_id`, `sees_child`, `shared_claimer`, `apply_checked`, og flyttingen fra ett barn til flere. Kan kjøres på nytt uten å endre familiens data. Standardoppgaver og eksempeladresser legges bare inn første gang. |
| `supabase/test/supabase.sql` | Det Supabase har fra før (rollene `anon`, `authenticated`, `service_role`, `auth.users`, `auth.uid()`), pluss testhjelperne `test.ok`, `test.throws`, `test.throws_with`, `test.login` og `test.logout`. Kjøres bare i testene. |
| `supabase/test/01-tilgang.sql` | Hvem kan lese, skrive og kalle funksjonene: anon, fremmed, ubekreftet, forelder, barn og service-nøkkelen. |
| `supabase/test/02-familiedata.sql` | Legger inn en godkjenning og en utbetalt ukeslønn, og sletter en standardoppgave og eksempeladressene. |
| `supabase/test/03-flere-barn.sql` | Fugl og Ola: egne uker, felles oppgave som tas og gis tilbake, at søsken ikke ser eller rører hverandres data, plikter, valg og påminnelse per barn, og en barnekonto uten barn. |
| `supabase/test/04-oppdrag.sql` | Kari sender anbud. Forelder godkjenner med upsert, gir motbud og avslår. Barnet sier ja til motbud og trekker anbud. Oppdraget kommer i uken én gang. Svar fra en gammel skjerm og avlysning etter innsending avvises. Søsken ser ikke anbudene. |
| `supabase/test/05-kontoer.sql` | En forelder kan ikke fjerne sin egen konto eller gjøre seg selv til barn, men kan endre navnet sitt og fjerne en annen forelder. SQL Editor kan alt. |
| `supabase/test/fixtures/schema-1.0.12.sql` | `schema.sql` fra 1.0.12, før det fantes flere barn. Bare for migreringstesten. Ikke endre den. |
| `supabase/test/migrering/` | `01-gammel.sql` legger inn data slik 1.0.12 hadde dem. `02-sjekk.sql` sjekker at alt er blitt Fugls etter at den nye `schema.sql` er kjørt. |
| `supabase/test/99-etter-ny-kjoring.sql` | Kjøres etter at `schema.sql` er kjørt på nytt oppå data. Sjekker at ingenting er tilbakestilt. |
| `scripts/test-db.sh` | Lager databasen `fugl_test`, kjører `schema.sql` to ganger, testene, `schema.sql` igjen og `*etter-ny-kjoring*`. Deretter `fugl_migrering`: 1.0.12, gamle data, ny `schema.sql` og `migrering/02-sjekk.sql`, to ganger. Sletter databasene. |
| `scripts/remind.mjs` | Påminnelse fra GitHub Actions, én per barn. Bruker service role bare her, aldri i nettleseren. Skriver `::warning::` når hemmelighetene mangler. Leser tabellene side for side med `readAllPages`. |
| `.github/workflows/pages.yml` | Publiserer rotmappen til GitHub Pages ved push til `main`, etter at `npm test` har gått gjennom. Opplasting og publisering er to jobber i samme kjøring. Bare publiseringsjobben har `pages: write` og `id-token: write`. Dette er den eneste publiseringen. |
| `.github/workflows/reminder.yml` | Kjører `scripts/remind.mjs` 17 og 47 minutter over hver time. To kjøringer går aldri samtidig (`concurrency: reminder`). |
| `.github/workflows/test.yml` | `npm test` og `npm run test:db` mot en Postgres 16-tjeneste, ved push til `main` og i pull requests. |
| `docs/diagnose.sql` | Spørringer Nils kan kjøre i SQL Editor for å se e-post, user_id, roller og beløp. |

## Dataflyt

1. `boot` i `js/app.js`. Uten URL og nøkkel i `window.FUGL_CONFIG`: prøvemodus og `loadLocal`. Med konfigurasjon: Supabase-klient, Google eller e-postkode, deretter `claim_membership`.
2. `loadCloud` leser tabellene side for side (`selectAll`, sortert på primærnøkkelen). Supabase gir høyst `max_rows` rader per svar (1000) og sier ikke fra om resten. Forelder kjører `materialize` og lagrer hvis det mangler perioder eller instanser. Feiler den lagringen, vises listen med feilen, ikke «Ingen rolle».
3. Klikk og skjema går til `commit`. Den endrer tilstanden i `js/logic.js` og kaller `persist`.
4. Barnet i skyen henter barnet med `my_child_id`, og kaller `childDo` → `child_action`. Deretter leses tilstanden på nytt. Feiler handlingen, leses den også på nytt, og meldingen vises.
5. `activeChild()` er barnekontoens barn, ellers barnet som er valgt (`ui.childId`, lagret som `fugl-barn`), ellers det første.
6. Realtime kan laste på nytt, men ikke mens en lagring pågår, skjemaet er åpent, noe er skrevet i et skjema uten å være sendt, eller like etter en vellykket lagring. Listen lastes også på nytt når appen kommer tilbake i forgrunnen, og når datoen har skiftet siden sist den ble lastet. Da lagres en ny uke fra databasen, ikke bare på skjermen. Feiler lagringen, vises det forrige beløpet igjen.
   En ny service worker laster siden på nytt, men ikke når noe er skrevet uten å være sendt, eller et anbud ikke kom frem.
7. `renderApp` tegner på nytt. Barnets fane er `oppgaver`, `oppdrag` eller `meg`. Forelder har `oppgaver`, `godkjenning`, `penger`, `uker`, `mer`. Oppgaver, Penger og Uker viser barnet som er valgt. Godkjenning og Mer gjelder hele familien.

## Supabase, kort

Tabeller: `allowed_emails`, `members`, `settings`, `children`, `chores`, `duties`, `periods`, `chore_instances`, `payouts`, `duty_checks`, `reminder_log`, `missions`.

RLS: forelder kan lese alt. Et barn leser bare sin egen rad i `children`, sine egne uker, instanser, utbetalinger, plikter og påminnelser (`sees_child`), pluss felles oppgaver og plikter. I `allowed_emails` og `members` ser barnet bare sin egen konto. Bare `member_role() = 'parent'` kan skrive katalog, innstillinger, utbetalinger og e-poster. Barn skriver perioder, instanser og anbud via `child_action`, ikke direkte. `missions` leses med `sees_child`, og bare en forelder skriver. `guard_mission` lar en forelder bare svare: tekst og pris er barnets, og et svar fra en gammel skjerm (barnet har trukket anbudet eller svart på motbudet) avvises med «anbudet er endret». En forelder kan ikke lage et anbud. `guard_own_account` hindrer en innlogget forelder i å fjerne sin egen konto eller endre sin egen rolle, så det alltid er minst én forelder igjen. SQL Editor kan alt. `member_role()` er `security definer`, kobler `members` med `allowed_emails` og returnerer `allowed.role`.

RPC: `claim_membership`, `child_action` (`maintain`, `set_checked`, `set_criterion`, `move`, `pick`, `unpick`, `submit_week`, `set_duty`, `propose_mission`, `withdraw_mission`, `answer_offer`), `maintain_periods`, `set_my_reminder`, `my_child_id`. `shared_claimer`, `apply_checked` og `place_missions` er interne: ingen innlogget bruker kan kalle dem.

Postgres lar alle kalle nye funksjoner, og Supabase gir i tillegg `anon` rett til dem. Nederst i `schema.sql` tas `execute` fra `public` og `anon` for hver RPC, og gis til `authenticated` (og `service_role` der det trengs). Legger du til en RPC, legg den inn der og i `supabase/test/01-tilgang.sql`. `maintain_periods` uten bruker slipper bare gjennom med service-nøkkelen eller uten JWT (SQL Editor).

Detaljene står i `docs/arkitektur.md`.

## Barnets skjerm

- Oppgaver: samme topp som Meg, med ikon, «Hei, {navn}» og fuglen. Trykk på fuglen sier «Du er en fugl!». Under det kommer det kompakte ukesbanneret, «X av Y gjort» med en `<progress>`, gjøremålene, eventuelle valg, hverdagsplikter uten forklaringstekst, og «Fullfør uke».
- Hver oppgave er én rad (`choreRow`): avhuking, ikon, navn, en linje under (punkter, «Ditt område», «Felles», beløp når den venter eller er godkjent) og beløp eller status. Trykk på raden folder ut punktene, «Slik gjør du det» og «Velg bort» (`ui.expandedId`, én rad om gangen). En beskjed fra en forelder står alltid synlig. Pilene opp og ned vises bare i «Endre rekkefølge» (`ui.reorder`), og da er avhukingen skjult.
- Oppdrag: motbud å svare på, skjemaet «Nytt anbud» med forklaringen bak «?», og «Dine anbud». Teksten i skjemaet blir stående hvis sendingen feiler (`ui.missionDraft`). Prikken på fanen viser motbud som venter.
- Meg: lommeboken (`walletCard`: til gode, utbetalt hittil, tjent denne eller forrige uke, i måneden og totalt, og hva som venter på godkjenning), streak, fuglen og antrekk, reir, «Utbetalinger» (de 10 siste), «Slik virker uken» (det som gjelder denne uken, reglene bak «?»), påminnelse, installasjonsvalget, og hvem som er innlogget.
- Lange forklaringer ligger bak en «?» ved overskriften (`helpTitle` og `helpBox` i `js/render.js`). Det gjelder «Nytt anbud», «Slik virker uken», og hos forelderen Oppgaver, Hverdagsplikter, Ukeplan, Barna, Varsling med ntfy og Kontoer. `data-action="help"` viser og skjuler boksen i `app.js` uten `render()`, så tekst i et skjema blir stående. `ui.helpOpen` husker hvilke som er åpne. Skriv nye forklaringer på samme måte, og la det som gjelder akkurat nå, stå synlig.
- Ikonet til en oppgave er `chores.icon`, et av `CHORE_ICONS`. Tomt betyr at `guessIcon` gjetter fra navnet. Et oppdrag har alltid `MISSION_ICON`. Bruk `choreIcon` og `instanceIcon`, ikke `chore.icon` direkte.
- Fanene ligger `position: fixed` nederst, tre store knapper. Easter egg er snakkeboblen «Du er en fugl!» på fugleikonet under Meg.

## Kjøre og teste

```bash
npm test
npm run test:db
npm start
```

`npm test` er `node --test` og tar med `js/logic.test.js` og `js/storage.test.js`. `npm run test:db` trenger en lokal Postgres (standard `postgres`/`postgres` på localhost, ellers `PGHOST`, `PGUSER`, `PGPASSWORD`). Kjør den når du endrer `supabase/schema.sql`. Åpne http://127.0.0.1:4173/ . På localhost virker `?dato=2026-12-02`. Det virker ikke på GitHub Pages.

Prøvemodus lokalt krever tom `supabaseUrl` og `supabaseAnonKey`. Den publiserte `js/config.js` er fylt ut, så den vanlige serveren viser innlogging. Ikke tøm nøkkelen i en commit for å teste.

## Deploy

Push til `main` kjører `.github/workflows/pages.yml`, som laster opp rotmappen. Siden er https://nilsrle.github.io/fugl-arbeidsliste/ . Sier publiseringen «No artifacts named "github-pages"», har GitHubs liste over artifacts ikke rukket å vise opplastingen ennå. Kjør da bare den feilede jobben på nytt med «Re-run failed jobs». Ikke legg tilbake et Jekyll-oppdrag. Det publiserte etter den statiske siden og lot telefonen bli stående på gammel JavaScript. Det oppdaterer bare frontend. Etter merge av databaseendringer må hele `supabase/schema.sql` kjøres på nytt i Supabase → SQL Editor. Ikke innfør et byggesystem uten å endre workflow og README. Øk `CACHE` i `sw.js` og `?v=` i `index.html` sitt importkart når klientene skal slippe gammel kode. Importkartet må ta med `storage.js` og de andre modulene, ikke bare `app.js`.

## Sikkerhet

- `js/config.js` skal bare ha Project URL og offentlig nøkkel (`sb_publishable_...` eller eldre anon `eyJ...`).
- Aldri legg `service_role`, `sb_secret_` eller en hemmelig nøkkel i frontend, repo eller logger.
- `SUPABASE_SERVICE_ROLE_KEY` hører bare hjemme som GitHub Actions-hemmelighet for `scripts/remind.mjs`.
- Ikke svekk RLS for å få en lagring til å virke. Fiks rollen eller feilmeldingen.
- Barn skal ikke kunne godkjenne, endre beløp eller skrive hele tabellen.
- Et barn skal ikke kunne lese eller endre et søskens oppgaver, uker, plikter, penger eller anbud. `supabase/test/03-flere-barn.sql` og `04-oppdrag.sql` sjekker det.
- Et barn skal ikke kunne godkjenne sitt eget anbud eller sette beløpet på et oppdrag.
- Ingen RPC skal kunne kalles av `anon`. Databasetestene sjekker det.

## Når du endrer oppførsel

Oppdater i samme endring: `README.md`, `CHANGELOG.md`, og `docs/regler.md` hvis en regel endres. Oppdater denne filen og `docs/arkitektur.md` hvis flyten, filkartet eller databasen endres. Kjør `npm test`, og `npm run test:db` hvis databasen endres.
