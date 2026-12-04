# Arkitektur

Appen er statiske filer. Det finnes ingen pakker i nettleseren utover `supabase-js`, som hentes fra `esm.sh` når innloggingen er slått på. Versjonen er 2.120.0 fordi den godtar både `sb_publishable_` og eldre anon-nøkkel.

## Tilstand

Ett JavaScript-objekt, bygget av `blankState` i `js/logic.js`:

- `settings` med `anchorDate`, `cycleDays`, `stayDays`, `bonusAmount`, `bonusChores`, `payerMode` og påminnelse
- `chores` katalogen foreldrene redigerer
- `duties` hverdagsplikter
- `periods` nøklet på startdato, for eksempel `2026-11-27`
- `instances` radene Fugl ser i en uke
- `payouts`, `dutyChecks`, `reminderLog`, `allowedEmails`

`materialize(state, today)` oppretter manglende perioder frem til i dag, lager åpne instanser for aktive uker og stenger uker som er over. Den endrer ikke beløp i katalogen tilbake til standardverdiene.

`js/map.js` oversetter mellom dette objektet og radene i Postgres. `planCloudSave` i `js/storage.js` sammenligner før og etter. Bare rader som faktisk er endret, sendes.

## Hvem som skriver

| Handling | Prøvemodus | Forelder i skyen | Fugl i skyen |
| --- | --- | --- | --- |
| Endre katalog, beløp, innstillinger | `localStorage` | `saveCloud` | ikke lov |
| Huke av, velge, sende inn uke | `localStorage` | Bare forhåndsvisning, lagres ikke | `child_action` |
| Godkjenne og betale | `localStorage` | `saveCloud` | ikke lov |

`saveCloud` bruker `planCloudSave` og upsert-er med `onConflict`. Nye og endrede rader må komme tilbake. Færre rader enn forventet ved endring, eller feilkode `42501`, kaster. Kommer ikke alle slettede rader tilbake, leses de på nytt. Ligger en rad fortsatt der, kastes en feil. Er den borte og rollen er forelder, er slettingen ferdig. `js/app.js` legger e-post og rolle på feilen og viser den. Feiler lagringen, settes tilstanden tilbake til det som sist ble bekreftet, så skjermen ikke viser et beløp som ikke er lagret. En vellykket lagring setter et kort opphold før realtime får lese på nytt. Oppholdet nullstilles hvis lagringen feiler.

`claim_membership` er `security definer` og returnerer `{ ok, message }`. Den leser `auth.users`, krever `email_confirmed_at`, og krever at små bokstaver av e-posten finnes i `allowed_emails`. Treffer den ikke, slettes `members`-raden, og funksjonen returnerer `ok: false` med e-posten i meldingen. Slettingen blir stående, fordi et unntak i samme transaksjon ville rullet den tilbake. Appen viser da «Ingen rolle». `member_role()` slår opp rollen i `allowed_emails` for den innloggede brukeren, så en gjenglemt medlemsrad uten familieliste ikke gir tilgang.

## RLS

`member_role()` er `security definer`. Den kobler `members` med `allowed_emails` på e-post og returnerer `allowed.role` for `auth.uid()`. Uten treff i familielisten er rollen tom.

- Lesing: alle medlemmer.
- Katalog, plikter, innstillinger, utbetalinger, tillatte e-poster: skriving bare for `parent`.
- Perioder og instanser: direkte skriving bare for `parent`. Barnet bruker `child_action`.
- Triggere på `chore_instances` og `periods` slipper en forelder gjennom. For et barn fryser de beløp, tittel og godkjenning. Et barn kan ikke sette status til `approved`.
- `anon` har ingen tabellrettigheter og kan ikke kalle noen RPC. Postgres gir `public` rett til å kalle nye funksjoner, og Supabase gir `anon` det samme. Nederst i `schema.sql` tas `execute` fra begge for `member_role`, `set_my_reminder`, `claim_membership`, `maintain_periods` og `child_action`.
- `maintain_periods` krever et medlem når det finnes en bruker. Uten bruker slipper den bare gjennom med service-nøkkelen (rollen `service_role` i `request.jwt.claims`) eller uten JWT, som i SQL Editor. Flagget `fugl.trusted` settes først etter sjekken.

Standardoppgavene og eksempeladressene legges bare inn når `settings` ikke har noen rad, altså første gang. Å kjøre filen på nytt setter ikke beløpene tilbake og legger ikke tilbake oppgaver eller adresser som er slettet. Utbetalinger, uker, godkjenninger, hverdagsplikter og påminnelsesloggen har ingen setninger i filen som endrer eksisterende rader.

## `child_action`

Bare rollen `child`. Den kaller `maintain_periods` først. Handlinger: `maintain`, `set_checked`, `set_criterion`, `move`, `pick`, `unpick`, `submit_week`, `set_duty`. Innsending følger de samme reglene som `submitWeek` i `js/logic.js`: avhuket blir `pending`, resten av de åpne blir `missed`, uken stenges.

## Skjermer

`js/render.js` velger visning fra `role` og `preview`.

Barnets fane `oppgaver` har samme topp som Meg: ikon, «Hei, Fugl» og fuglen, med easter egget «Du er en fugl!». Under det ligger ukesbanner og gjøremålslisten, pluss «Fullfør uke» når uken er åpen og har åpne oppgaver. Før noe er huket av, står det «Huk av det du har gjort» på den grå knappen. Fanen `meg` har streak, penger, fuglen, forklaringene, påminnelsen og innloggingslinjen. Docken er `nav.dock.two` og er festet til bunnen.

Forelder har dock med Oppgaver, Godkjenn, Penger, Uker og Mer. Oppgavelisten åpner et skjema. Beløpsfeltet heter `amount`. Lagre sender skjemaet `save-chore`.

## Service worker

`sw.js` bruker `skipWaiting` og `clients.claim`. Nettverkskall til html, js, css og manifest går med `cache: "no-cache"`, så GitHub Pages sitt `max-age=600` ikke blir stående. Er telefonen offline, brukes den lagrede kopien. `CACHE` er `fugl-v11`. `index.html` har et importkart som gir `app.js`, `storage.js`, `logic.js`, `map.js`, `render.js`, `bird.js`, `notify.js` og `config.js` adressen `?v=11`. Uten det henter `app.js` `storage.js` uten versjon, og den gamle workeren eller HTTP-cachen kan levere den forrige lagringskoden.

Lagring av et beløp går slik: skjemaet `save-chore` leser feltet `amount` fra selve inputen, `upsertChore` setter `amountKr`, og et øyeblikksbilde tatt før endringen brukes som `before` i `planCloudSave`. Deler `before` og `after` samme objekt, blir diffen tom, ingenting sendes, og appen ville sagt «Lagret.» uten å røre `amount_kr`. `choreToRow` skriver kolonnen `amount_kr`, og `saveCloud` upsert-er raden i `public.chores` med `onConflict: id`. Svaret fra `.select()` må inneholde alle radene, og `amount_kr` må være det samme heltallet som ble sendt. `null` er ikke 0. Tom liste, som PostgREST gir når 0 rader treffes, er en feil. Før skrivingen sjekkes `member_role()`. Appen kan vise forelder fra `members.role` selv om den funksjonen ikke returnerer `parent`, og da oppdateres 0 rader uten at Postgres kaster.

## Sjekk av innlogging

`docs/diagnose.sql` kan kjøres i SQL Editor. Den viser `auth.users`, `allowed_emails`, `members` og `chores.amount_kr`. Rollen i appen kommer fra `members.role`. Skriving krever at `member_role()` finner samme e-post i `allowed_emails` og returnerer `parent`.

## Påminnelse

`.github/workflows/reminder.yml` kjører `scripts/remind.mjs` 17 og 47 minutter over hver time med `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY`. GitHub kan starte en planlagt kjøring sent eller hoppe over den, og har mest kø på hel time. `concurrency: reminder` gjør at to kjøringer aldri går samtidig. Skriptet kaller `maintain_periods` og sender ntfy når `reminderPlan` sier at klokken er innenfor vinduet: valgt ukedag, fra valgt time og `REMINDER_WINDOW_HOURS` (3) timer frem, aldri etter midnatt. `reminder_log` har dagen, så påminnelsen går bare én gang. Mangler hemmelighetene, skriver skriptet `::warning::` og avslutter uten feil. Manuell kjøring setter `FORCE=1` og varsler selv om klokken ikke er inne, uten å bruke opp dagens påminnelse.

## Tester

`npm test` kjører Node sitt innebygde testløp. Domenetester ligger i `js/logic.test.js`. `js/storage.test.js` kjører `saveCloud` mot en falsk klient: nytt beløp skal sendes, tomt upsert-svar og RLS-feil skal kaste, og en sletting som alt er borte skal gå gjennom.

`npm run test:db` kjører `scripts/test-db.sh` mot en vanlig Postgres. `supabase/test/supabase.sql` lager det Supabase har fra før: rollene `anon`, `authenticated` og `service_role`, `auth.users` og `auth.uid()`, og de samme standardrettighetene som gir `anon` tilgang til alt nytt i `public`. Uten de standardrettighetene ville testene ikke sett hullet i `maintain_periods`. Deretter kjøres `schema.sql` to ganger, så testfilene i nummerrekkefølge, så `schema.sql` en gang til oppå dataene, og til slutt `*etter-ny-kjoring*.sql`.

En test bytter bruker med `set role` og `test.login(uid, rolle)`, som setter `request.jwt.claims` slik PostgREST gjør. `test.ok` kaster hvis betingelsen ikke er sann. `test.throws` kaster hvis setningen *ikke* feiler. Første feil stopper kjøringen med `TEST FEILET: ...`.

`.github/workflows/test.yml` kjører begge testene mot en Postgres 16-tjeneste ved push til `main` og i pull requests. `pages.yml` kjører `npm test` før opplastingen.
