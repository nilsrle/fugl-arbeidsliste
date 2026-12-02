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

Seed-innlegget i `schema.sql` bruker `on conflict do nothing`. Å kjøre filen på nytt setter ikke standardbeløpene tilbake.

## `child_action`

Bare rollen `child`. Den kaller `maintain_periods` først. Handlinger: `maintain`, `set_checked`, `set_criterion`, `move`, `pick`, `unpick`, `submit_week`, `set_duty`. Innsending følger de samme reglene som `submitWeek` i `js/logic.js`: avhuket blir `pending`, resten av de åpne blir `missed`, uken stenges.

## Skjermer

`js/render.js` velger visning fra `role` og `preview`.

Barnets fane `oppgaver` skal bare inneholde ukesbanner og gjøremålslisten, pluss «Fullfør uke» når uken er åpen. Fanen `meg` har streak, penger, fuglen, forklaringene, påminnelsen og innloggingslinjen. Docken er `nav.dock.two` og er festet til bunnen.

Forelder har dock med Oppgaver, Godkjenn, Penger, Uker og Mer. Oppgavelisten åpner et skjema. Beløpsfeltet heter `amount`. Lagre sender skjemaet `save-chore`.

## Service worker

`sw.js` cacher med nettverk først og faller tilbake til cache når telefonen er offline. `CACHE` er `fugl-v4`. `index.html` henter `app.js?v=4`. En adresse med spørretegn går utenom den gamle workeren, som bare fanger kall uten søkestreng. Registreringen bruker `updateViaCache: "none"` og laster siden på nytt når en ny worker tar over en side som allerede hadde en worker.

Lagring av et beløp går slik: skjemaet `save-chore` leser feltet `amount`, `upsertChore` setter `amountKr`, `choreToRow` skriver kolonnen `amount_kr`, og `saveCloud` upsert-er raden i `public.chores` med `onConflict: id`. Svaret fra `.select()` må inneholde raden, og `amount_kr` i svaret må være det samme tallet som ble sendt. Tomt svar eller et svar med det gamle beløpet, uten feilfelt, er likevel en feil. Det var slik den publiserte utgaven før `fugl-v4` kunne si at lagringen gikk bra selv om ingen rad ble endret.

## Sjekk av innlogging

`docs/diagnose.sql` kan kjøres i SQL Editor. Den viser `auth.users`, `allowed_emails`, `members` og `chores.amount_kr`. Rollen i appen kommer fra `members.role`. Skriving krever at `member_role()` finner samme e-post i `allowed_emails` og returnerer `parent`.

## Påminnelse

`.github/workflows/reminder.yml` kjører `scripts/remind.mjs` hver time med `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY`. Skriptet kaller `maintain_periods` og sender ntfy bare når `reminderPlan` sier at timen treffer. Manuell kjøring setter `FORCE=1` og varsler selv om klokken ikke er inne, uten å bruke opp dagens påminnelse.

## Tester

`npm test` kjører Node sitt innebygde testløp. Domenetester ligger i `js/logic.test.js`. `js/storage.test.js` kjører `saveCloud` mot en falsk klient: nytt beløp skal sendes, tomt upsert-svar og RLS-feil skal kaste, og en sletting som alt er borte skal gå gjennom.
