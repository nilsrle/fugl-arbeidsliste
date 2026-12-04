# For agenter

Dette er inngangen for Cursor, Claude Code, Gemini, Copilot og andre agenter. Les denne filen før du endrer noe. `docs/arkitektur.md` har mer om dataflyt og database. `docs/regler.md` er reglene med brukerens ord. `README.md` er for mennesker.

## Hva appen er

Statisk, mobil PWA uten byggesteg. Fugl huker av gjøremål. Mamma og Nils godkjenner og endrer listen. GitHub Pages serverer rotmappen. Supabase er databasen når `js/config.js` er fylt ut. Uten det er appen i prøvemodus og bruker `localStorage`.

## Språk og navn

- Appen heter Fugleappen. Fugl er barnet, så «Hei, Fugl» og «Se Fugls side» handler om henne, ikke om appen. Repoet og adressen heter fortsatt `fugl-arbeidsliste`.
- Brukergrensesnittet er norsk bokmål, kort og hverdagslig.
- Maskoten heter fuglen. Skriv aldri kylling eller kyllingen.
- Husholdningen er Mamma og Nils. Nils er stefar. Kall ham ikke pappa eller far. Den andre voksne heter Mamma, ikke mor eller moren.
- Teksten i barnets uke er nøyaktig «Du er hos Mamma og Nils denne uken» når hun er der.

## Forretningsregler

Ikke endre disse uten å oppdatere tester, `docs/regler.md`, README og CHANGELOG.

- Hver oppgave har sitt eget beløp i kroner. Bare det en forelder godkjenner, teller.
- Bonus er et fast beløp når et valgt antall oppgaver er godkjent i perioden. Standard er 50 kr ved 3 oppgaver. Den gis én gang per periode.
- Streak er antall hele perioder på rad. Den gir ikke penger. Fuglen får nye antrekk etter 1, 3, 6, 10 og 15 hele uker.
- En hel uke betyr at alt i den ukens liste ble sendt inn innen periodens sluttdato og senere godkjent. Én «ikke gjort» bryter streaken.
- «Fullfør uke» krever minst én avhuket oppgave. Avhukede blir `pending`. Uavhukede blir `missed` og gir 0 kr. De flyttes ikke til neste uke.
- Tar perioden slutt uten innsending, blir åpne oppgaver `missed`, også om de var huket av.
- Neste periode bygges på nytt fra katalogen. Ingen carry-over.
- Beløp på noe som er sendt inn, godkjent eller stengt, endres ikke når katalogen endres. Åpne rader oppdateres med en gang.
- Samvær: ankerdato `2026-11-27`, `stayDays` 7, `cycleDays` 14. Aktiv uke er fra og med ankomstdag til og med avreisedag. 2. desember 2026 ligger i uken 27. november–4. desember. Neste aktive uke er 11.–18. desember.
- Hverdagsplikter gir ikke penger og teller ikke på Fullfør uke. Avhukingen gjelder den dagen.
- To oppgaver med samme navn er to rader, vist som (1/2) og (2/2). «En gang til» lager en kopi.

## Roller og lagring

- `parent`: Mamma eller Nils. Kan skrive oppgaver, beløp, innstillinger, godkjenning og utbetaling.
- `child`: Fugl. Skriver ikke tabellene selv. Alt går gjennom RPC `child_action`.
- Medlemskap kommer fra `claim_membership`. Den returnerer `{ ok, message }` og kaster ikke. E-posten må være bekreftet og finnes i `allowed_emails` (små bokstaver). Ellers slettes medlemsraden i det samme kallet, og slettingen blir stående fordi funksjonen returnerer i stedet for å kaste. `member_role()` gir bare en rolle når e-posten fortsatt står i `allowed_emails`.
- Forelder lagrer med diff i `saveCloud`: bare endrede rader upsertes, og svaret må inneholde like mange rader som ble sendt. Tomt svar eller RLS-feil (`42501`) blir en synlig feilmelding med e-post og rolle. Ikke svelg den feilen.
- `persist` gjør ingenting stille hvis rollen ikke er forelder. Den kaster.
- Prøvemodus (`mode === "local"`) skriver bare `localStorage`. Banneret skal si at brukeren ikke er innlogget.
- Innlogget visning skal vise «Innlogget som <e-post> · Forelder» eller «· Fugl». Barnets startside viser ikke den linjen. Den ligger under Meg og i foreldrevisningen.
- Et beløp må være et helt tall, `parseAmountKr`. Mellomrom og et avsluttende «kr» fjernes, så «80 kr» blir 80. «80,5» avvises og blir ikke 0.

## Filkart

| Fil | Ansvar |
| --- | --- |
| `index.html` | Skall, PWA-meta, laster `js/config.js` og modulen `js/app.js`. |
| `css/app.css` | Mobil layout, dock, prøvemodus-banner. |
| `js/config.js` | Offentlig Supabase-URL og publishable/anon-nøkkel. Ingen hemmelighet. |
| `js/app.js` | Oppstart, innlogging, hendelser, `persist`, `childDo`, service worker, `beforeinstallprompt`. |
| `js/logic.js` | Rene regler: uker, beløp, bonus, streak, innsending, påminnelse, og om installasjonsvalget skal vises (`installOffer`). |
| `js/logic.test.js` | Tester for `js/logic.js`. |
| `js/render.js` | HTML for barn, forelder, innlogging og avvist konto. |
| `js/storage.js` | `localStorage`, `loadCloud`, `saveCloud`, feiltekst når skriving avvises. |
| `js/storage.test.js` | Tester at endret beløp er med i skriveplanen, og at avvist svar kaster. |
| `js/map.js` | Tilstand ↔ database-rader. |
| `js/bird.js` | SVG for fuglen. |
| `js/notify.js` | POST til ntfy.sh. |
| `sw.js` | Nettverk først med `cache: no-cache`, deretter lokal kopi hvis telefonen er offline. Cache `fugl-v11`. |
| `manifest.webmanifest`, `icons/` | PWA-ikoner. `start_url` og `scope` er `./`, så de virker under `/fugl-arbeidsliste/`. Ikke bruk `/`. |
| `supabase/schema.sql` | Tabeller, RLS, triggere, `claim_membership`, `child_action`, `maintain_periods`. Kan kjøres på nytt uten å endre familiens data. Standardoppgaver og eksempeladresser legges bare inn første gang. |
| `supabase/test/supabase.sql` | Det Supabase har fra før (rollene `anon`, `authenticated`, `service_role`, `auth.users`, `auth.uid()`), pluss testhjelperne `test.ok`, `test.throws`, `test.login` og `test.logout`. Kjøres bare i testene. |
| `supabase/test/01-tilgang.sql` | Hvem kan lese, skrive og kalle funksjonene: anon, fremmed, ubekreftet, forelder, barn og service-nøkkelen. |
| `supabase/test/02-familiedata.sql` | Legger inn en godkjenning og en utbetalt ukeslønn, og sletter en standardoppgave og eksempeladressene. |
| `supabase/test/99-etter-ny-kjoring.sql` | Kjøres etter at `schema.sql` er kjørt på nytt oppå data. Sjekker at ingenting er tilbakestilt. |
| `scripts/test-db.sh` | Lager databasen `fugl_test`, kjører `schema.sql` to ganger, testene, `schema.sql` igjen og `*etter-ny-kjoring*`, og sletter databasen. |
| `scripts/remind.mjs` | Påminnelse fra GitHub Actions. Bruker service role bare her, aldri i nettleseren. Skriver `::warning::` når hemmelighetene mangler. |
| `.github/workflows/pages.yml` | Publiserer rotmappen til GitHub Pages ved push til `main`, etter at `npm test` har gått gjennom. Opplasting og publisering er to jobber i samme kjøring. Bare publiseringsjobben har `pages: write` og `id-token: write`. Dette er den eneste publiseringen. |
| `.github/workflows/reminder.yml` | Kjører `scripts/remind.mjs` 17 og 47 minutter over hver time. To kjøringer går aldri samtidig (`concurrency: reminder`). |
| `.github/workflows/test.yml` | `npm test` og `npm run test:db` mot en Postgres 16-tjeneste, ved push til `main` og i pull requests. |
| `docs/diagnose.sql` | Spørringer Nils kan kjøre i SQL Editor for å se e-post, user_id, roller og beløp. |

## Dataflyt

1. `boot` i `js/app.js`. Uten URL og nøkkel i `window.FUGL_CONFIG`: prøvemodus og `loadLocal`. Med konfigurasjon: Supabase-klient, Google eller e-postkode, deretter `claim_membership`.
2. `loadCloud` leser tabellene. Forelder kjører `materialize` og lagrer hvis det mangler perioder eller instanser.
3. Klikk og skjema går til `commit`. Den endrer tilstanden i `js/logic.js` og kaller `persist`.
4. Barnet i skyen kaller `childDo` → `child_action`. Deretter leses tilstanden på nytt.
5. Realtime kan laste på nytt, men ikke mens en lagring pågår, skjemaet er åpent, eller like etter en vellykket lagring. Feiler lagringen, vises det forrige beløpet igjen.
6. `renderApp` tegner på nytt. Barnets fane er `oppgaver` eller `meg`. Forelder har `oppgaver`, `godkjenning`, `penger`, `uker`, `mer`.

## Supabase, kort

Tabeller: `allowed_emails`, `members`, `settings`, `chores`, `duties`, `periods`, `chore_instances`, `payouts`, `duty_checks`, `reminder_log`.

RLS: innlogget medlem kan lese. Bare `member_role() = 'parent'` kan skrive katalog, innstillinger, utbetalinger og e-poster. Barn skriver perioder og instanser via `child_action`, ikke direkte. `member_role()` er `security definer`, kobler `members` med `allowed_emails` og returnerer `allowed.role`.

RPC: `claim_membership`, `child_action` (`maintain`, `set_checked`, `set_criterion`, `move`, `pick`, `unpick`, `submit_week`, `set_duty`), `maintain_periods`, `set_my_reminder`.

Postgres lar alle kalle nye funksjoner, og Supabase gir i tillegg `anon` rett til dem. Nederst i `schema.sql` tas `execute` fra `public` og `anon` for hver RPC, og gis til `authenticated` (og `service_role` der det trengs). Legger du til en RPC, legg den inn der og i `supabase/test/01-tilgang.sql`. `maintain_periods` uten bruker slipper bare gjennom med service-nøkkelen eller uten JWT (SQL Editor).

Detaljene står i `docs/arkitektur.md`.

## Barnets skjerm

- Oppgaver: samme topp som Meg, med ikon, «Hei, Fugl» og fuglen. Trykk på fuglen sier «Du er en fugl!». Under det kommer det kompakte ukesbanneret, gjøremålene, eventuelle valg, hverdagsplikter uten forklaringstekst, og «Fullfør uke».
- Meg: streak, opptjent, utbetalt, ikke utbetalt, fuglen og antrekk, reir, «Slik virker uken», påminnelse, installasjonsvalget, og hvem som er innlogget.
- Fanene ligger `position: fixed` nederst, to store knapper. Easter egg er snakkeboblen «Du er en fugl!» på fugleikonet under Meg.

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
- Ingen RPC skal kunne kalles av `anon`. Databasetestene sjekker det.

## Når du endrer oppførsel

Oppdater i samme endring: `README.md`, `CHANGELOG.md`, og `docs/regler.md` hvis en regel endres. Oppdater denne filen og `docs/arkitektur.md` hvis flyten, filkartet eller databasen endres. Kjør `npm test`, og `npm run test:db` hvis databasen endres.
