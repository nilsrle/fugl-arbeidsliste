# Sikkerhetskopi og gjenoppretting

Alt familien har lagt inn, ligger bare i Supabase: oppgaver, uker, godkjenninger og utbetalinger. Det barna har til gode, finnes ikke andre steder. Denne siden sier hva Supabase tar vare på, hvordan du tar en egen kopi, og hvordan du legger den tilbake.

## Hva Supabase tar vare på

Se under Supabase → Database → Backups i prosjektet ditt. Det som står der, gjelder.

- På gratisplanen tas det ingen sikkerhetskopi du kan laste ned. Supabase sier at de kan slutte å ta daglige kopier av gratisprosjekter.
- Pro og høyere tar en kopi hver dag. Pro har de siste 7 dagene, Team 14 og Enterprise opptil 30.
- Gjenoppretting til et bestemt tidspunkt (Point-in-Time Recovery) koster ekstra.

Kilder: [Database Backups](https://supabase.com/docs/guides/platform/backups), [Free plan backups](https://supabase.com/kb/faqs/platform/free-plan-backups), [Production Checklist](https://supabase.com/docs/guides/deployment/going-into-prod). Sjekket 5. desember 2026 med søk. Sidene kunne ikke leses i sin helhet, så se etter i Supabase før du stoler på tallene.

Er prosjektet på gratisplanen, er den egne kopien under den eneste.

## Det appen selv tar vare på (fra 1.12.0)

- En familie som slettes med «Slett hele familien», står i sju dager. En forelder i familien kan trykke «Angre sletting». Etter sju dager slettes den for godt (`purge_deleted_families`).
- Før et barn eller en familie slettes, laster telefonen ned alt familien har som JSON. Filen kan leses, men appen kan ikke legge den tilbake.
- Dette hjelper mot feiltrykk, ikke mot en forelder som sletter rader én og én, eller mot feil i databasen. Den egne kopien under trengs fortsatt.

## Egen kopi en gang i uken

En kopi har e-postadressene og barnas navn. Den skal ligge et privat sted, for eksempel en kryptert mappe på din egen maskin. Den skal aldri inn i repoet, som er offentlig, og aldri bli en artefakt i GitHub Actions, som andre kan laste ned.

Du trenger [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) og adressen til databasen. Adressen finner du under **Connect** øverst i prosjektet. Den har passordet til databasen i seg, så den skal heller ikke inn i repoet.

Supabase sin veiledning er [Backup and Restore using the CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore). Kommandoene under er slik de står der etter det vi vet. Sjekk dem mot veiledningen første gang.

```bash
supabase db dump --db-url "$SUPABASE_DB_URL" -f roles.sql --role-only
supabase db dump --db-url "$SUPABASE_DB_URL" -f schema.sql
supabase db dump --db-url "$SUPABASE_DB_URL" -f data.sql --use-copy --data-only
```

- `supabase db dump` hopper over det Supabase styrer selv, som `auth` og `storage`. Kontoene i `auth.users` er altså ikke med. Det gjør ikke noe: ved innlogging lages medlemskapet på nytt fra `allowed_emails` (`claim_membership`).
- Bruk ikke `pg_dump` rett mot Supabase. Da kommer Supabase sine egne deler med, og gjenopprettingen feiler på rettigheter.
- Legg filene i en mappe med datoen i navnet. Behold de fire siste ukene.

Et bilde som er valgt i appen, ligger i selve raden (`instruction_image`), så det er med i `data.sql`. En bildeadresse som starter med `https://`, er bare en lenke, og bildet er ikke med.

## Raskere kopi av det viktigste

Mangler du CLI-en, kan du i Supabase → Table Editor laste ned hver tabell som CSV. De viktigste er `payouts`, `periods`, `chore_instances`, `chores`, `children`, `adults`, `families`, `allowed_emails` og `goals`. En slik kopi er lettere å lese, men vanskeligere å legge tilbake.

## Gjenoppretting

### Noen rader er slettet eller endret ved en feil

1. Finn radene i den siste kopien (`data.sql` eller CSV).
2. Legg dem inn igjen i Supabase → SQL Editor med `insert ... on conflict (id) do nothing`, så rader som finnes, ikke endres.
3. Kjør `supabase/schema.sql` på nytt hvis du er usikker på om alt henger sammen. Den endrer ikke data som finnes.

### Hele prosjektet er borte eller ødelagt

1. Lag et nytt prosjekt i Supabase.
2. Legg tilbake kopien med `psql`, som i Supabase sin veiledning. Rollene og skjemaet først, så dataene. Sjekk kommandoen mot veiledningen før du kjører den.
3. Kjør hele `supabase/schema.sql` i SQL Editor. Den legger til det som mangler, og setter `schema_version`.
4. Sett opp innloggingen som i README (Google og e-post, Redirect URLs).
5. Bytt `url` og `anonKey` i `js/config.js` til det nye prosjektet, og push til `main`.
6. Bytt `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY` under GitHub → Settings → Secrets and variables → Actions.
7. Logg inn som forelder og se at ukene, utbetalingene og det barna har til gode, stemmer.

På Pro kan du i stedet velge en dag under Database → Backups og gjenopprette den. Da erstattes hele databasen med kopien fra den dagen, også det som er lagt inn etterpå.

## Sjekk at kopien virker

En kopi du aldri har prøvd, er ikke en kopi. Prøv gjenopprettingen i et eget testprosjekt en gang i halvåret, og se at utbetalingene er med.
