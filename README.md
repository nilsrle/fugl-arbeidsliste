# Fugleappen

En enkel, mobil arbeidsliste for Fugl. Hun huker av oppgaver på telefonen sin. Mamma og Nils godkjenner, ser hva som er tjent, og kan endre listen fra sin egen telefon.

Siden er statisk og skal ligge på GitHub Pages:

https://nilsrle.github.io/fugl-arbeidsliste/

Før Supabase er koblet på, virker appen i prøvemodus. Da lagres alt bare på den telefonen du bruker.

## Slik brukes den

Fugl logger inn med Google-kontoen sin. Startsiden har toppen med ikon, «Hei, Fugl» og fuglen, og under det et kompakt ukesbanner og listen over gjøremål. Nederst ligger fanene Oppgaver og Meg, alltid synlige. Fanen Meg har streak, opptjente penger, fuglen med antrekk, forklaringene og påminnelsen. Hun velger selv rekkefølge og når i uken hun gjør oppgavene. Noen oppgaver kan være merket «velg X av disse». Ett eget område kan følge henne hver uke, som en fast oppgave i den nye listen.

Når hun er fornøyd, trykker hun **Fullfør uke**. Da sendes de avhukede oppgavene til godkjenning. En forelder godkjenner, eller sender tilbake med én konkret beskjed. Først når en forelder godkjenner, telles pengene.

Foreldre ser fanene Oppgaver, Godkjenn, Penger, Uker og Mer. Derfra legger de til, endrer, sletter og flytter oppgaver, setter beløp, ser historikk og markerer utbetaling som betalt.

## Regler

### Uker hos Mamma og Nils

Fugl er hos Mamma og Nils annenhver uke, fra fredag til fredag. Første uke er fredag 27. november 2026 til og med fredag 4. desember 2026. Så er hun borte 4.–11. desember, hos Mamma og Nils 11.–18. desember, borte til 25. desember, og deretter 25. desember–1. januar. Så hopper det 14 dager av gangen. 2. desember 2026 er midt i den første uken, så appen sier «Du er hos Mamma og Nils denne uken». Listen og fristen hører til den uken, og påminnelsen kommer på tirsdagen i en uke hun er der.

En uke teller som «her» på ankomstdagen og på avreisedagen. Dagene imellom er hun et annet sted. Appen sier om hun er her, og når neste uke starter.

Startdato, lengde på oppholdet og avstanden mellom ukene kan endres under Mer.

### Penger

Hver oppgave har sitt eget beløp i kroner. Fugl tjener beløpet for hver oppgave som blir godkjent, også når hun ikke gjør hele listen.

Standardoppgavene er:

| Oppgave | Beløp |
| --- | ---: |
| Vask badet oppe | 80 kr |
| Vask og rydd skogangen | 70 kr |
| Ta ut av oppvaskmaskin (1/2) | 50 kr |
| Ta ut av oppvaskmaskin (2/2) | 50 kr |
| Brett klær (1/2) | 40 kr |
| Brett klær (2/2) | 40 kr |
| Hjelp til med middag | 40 kr |

Samme navn to ganger er to egne oppgaver. De vises som (1/2) og (2/2). Hver kan ha sitt beløp og sin forklaring. Forelder trykker «En gang til» for å legge inn en kopi.

Foreldre kan endre beløpene. Beløpet som gjelder, er det som sto på oppgaven da den ble sendt inn. Senere endringer gjelder åpne oppgaver og fremtidige uker, ikke det som allerede er sendt inn eller godkjent.

Bonus: når et valgt antall oppgaver er godkjent i samme uke, legges et bonusbeløp på. Standard er 50 kr når 3 oppgaver er godkjent. Bonusen gis én gang per uke. Både antall og beløp kan endres. Det finnes ingen pengebonus for flere uker på rad.

Hvem som betaler, kan være alltid Nils, alltid Mamma, eller annenhver uke. En enkelt uke kan overstyres under Uker. Mamma og Nils er de voksne i husholdningen.

### Fullfør uke

Knappen sender inn det hun har huket av, og stenger uken. Før noe er huket av, står det «Huk av det du har gjort» på knappen. Når ingen oppgaver er åpne lenger, vises den ikke.

- Oppgaver hun har huket av, blir «venter på godkjenning».
- Oppgaver hun ikke har huket av, blir «ikke gjort». De gir ingen penger.
- Neste uke starter med en helt ny liste. Ingenting blir med videre.
- Hun kan ikke åpne de stengte oppgavene igjen selv.

Hvis uken tar slutt uten at hun har trykket Fullfør uke, stenges den likevel. Da gir ingen av de åpne oppgavene penger, heller ikke om hun hadde huket dem av uten å sende inn.

En forelder kan sende en oppgave tilbake med én beskjed:

- Er uken fortsatt i gang, åpnes akkurat den oppgaven igjen. Hun retter og trykker Fullfør uke på nytt.
- Er uken over, blir oppgaven ikke godkjent. Den gir ingen penger, og den flyttes ikke til neste uke.

Penger skrives først når en forelder godkjenner. Da varsles den som skal betale, og Fugl varsles om at det ble godkjent. Foreldre ser ubetalte beløp og kan markere dem som betalt.

### Uker på rad

Tallet under fanen Meg er antall uker på rad der hele listen ble sendt inn innen uken var slutt, og deretter godkjent. Det gir ikke penger. Det er bare for å se at hun holder det gående.

En uke der noe ble stengt som «ikke gjort», bryter rekken. En uke som venter på godkjenning, kan fortsatt telle hvis alt var sendt inn i tide og blir godkjent.

Fuglen får nye antrekk etter 1, 3, 6, 10 og 15 hele uker. Reiret fylles med mynter etter hvor mye som er godkjent.

### Valg, eget område og hverdagsplikter

- Oppgaver uten valggruppe ligger alltid i ukens liste.
- Oppgaver med samme valggruppenavn er en meny. Hun velger så mange som foreldrene har satt, for eksempel 1 av 2.
- «Eget område» er en fast oppgave som legges inn på nytt hver uke. Den flyttes ikke over hvis den ikke blir gjort.
- Hverdagsplikter er en egen, kort liste. De gir ikke penger og teller ikke på Fullfør uke. Avhukingen der gjelder bare den dagen.

### Hva som skjer når foreldre endrer listen

- Ny oppgave, nytt navn, nytt beløp, ny forklaring eller ny rekkefølge gjelder åpne oppgaver med en gang, og alle uker som ikke er stengt.
- En uke som er sendt inn eller stengt, beholder oppgavene slik de var.
- Sletting fjerner oppgaven fra åpne uker. Det som allerede er sendt inn, blir liggende til det er godkjent eller avvist.
- Neste uke bygges fra listen slik den ser ut når uken starter.

## Arkitektur

Alt brukeren ser, er statiske filer: `index.html`, `css/app.css` og `js/`. Det er ingen byggestein. Reglene for uker, penger, streak og stenging ligger i `js/logic.js`, og testes med `node --test`.

Når `js/config.js` har Supabase-URL og den offentlige nøkkelen, logger familien inn med Google via Supabase Auth. Bare e-postadresser i `allowed_emails` får en rad i `members`, med rollen `parent` eller `child`. Radbeskyttelse (RLS) i `supabase/schema.sql` gjør at:

- begge roller kan lese familiens data
- barnet kan huke av, velge rekkefølge, sende inn uken og sette sin egen påminnelse
- barnet ikke kan godkjenne, endre beløp, betale eller endre oppgavelisten
- foreldre kan alt det
- ingen ting kan leses eller kalles uten innlogging, heller ikke vedlikeholdet av ukene

Uten konfigurasjon brukes `localStorage` på telefonen. Da finnes en bryter mellom Fugl og Forelder, så begge visningene kan prøves. Den bryteren finnes ikke når innloggingen er på.

Varsler sendes til [ntfy.sh](https://ntfy.sh) rett fra telefonen når en uke sendes inn, godkjennes eller sendes tilbake. Påminnelse midt i uken kjører som et GitHub Actions-oppdrag to ganger i timen (`scripts/remind.mjs`). Det sjekker klokken i Oslo og sender fra timen som er valgt og inntil to timer etter, hvis GitHub er sent ute. Den sendes bare én gang per dag og aldri etter midnatt. Oppdraget stenger også uker som er gått ut, selv om ingen har åpnet appen.

## Kjøre lokalt

```bash
npm test
python3 -m http.server 4173
```

Åpne http://127.0.0.1:4173/

Databasetestene kjører `supabase/schema.sql` i en tom Postgres og sjekker hvem som kan lese, skrive og kalle funksjonene. De trenger en lokal Postgres der brukeren `postgres` har passordet `postgres`, eller `PGHOST`, `PGUSER` og `PGPASSWORD` satt til noe annet:

```bash
npm run test:db
```

Begge testene kjører i GitHub Actions ved hver push til `main` og i pull requests (`.github/workflows/test.yml`). Publiseringen stopper hvis `npm test` feiler.

På localhost kan du legge `?dato=2026-12-15` etter adressen for å se en uke hun er hos Mamma og Nils. Det virker ikke på GitHub Pages.

## GitHub Pages

Workflow-filen `.github/workflows/pages.yml` publiserer repoet når noe pushes til `main`. Den har to jobber: `build` laster opp filene, og `deploy` publiserer dem.

Det du må gjøre én gang i GitHub:

1. Åpne repoet `nilsrle/fugl-arbeidsliste`.
2. Gå til Settings → Pages.
3. Under Build and deployment, sett Source til **GitHub Actions**.
4. Merge pull requesten til `main`.
5. Vent til oppdraget «Publiser til GitHub Pages» er grønt.
6. Siden skal da ligge på https://nilsrle.github.io/fugl-arbeidsliste/

Første gangen kan GitHub spørre om miljøet `github-pages` skal godkjennes. Godkjenn det.

Hvis `deploy` feiler med «No artifacts named "github-pages"», har GitHub ikke rukket å vise opplastingen ennå. Åpne kjøringen under Actions og trykk **Re-run failed jobs**. Da publiseres de samme filene uten ny opplasting.

## Det du må gjøre selv

Appen kan ikke opprette Google- eller Supabase-prosjektet for deg.

1. Skru på GitHub Pages med kilde **GitHub Actions**, som over.
2. Opprett et Supabase-prosjekt og kjør `supabase/schema.sql`. Bytt ut de tre eksempel-e-postene.
3. Lim inn Project URL og den offentlige nøkkelen i `js/config.js`, og push til `main`. Både ny publishable-nøkkel (`sb_publishable_...`) og eldre anon-nøkkel (`eyJ...`) virker. Secret- og service_role-nøkkelen skal aldri ligge der.
4. Lag en Google OAuth-klient og slå på Google-innlogging i Supabase. Legg inn adressene under.
5. Installer ntfy, lag tre hemmelige emner, og lim dem inn under Mer.
6. Legg inn `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY` som hemmeligheter i GitHub, hvis påminnelsen skal gå av seg selv.

Publishable-nøkkelen og den eldre anon-nøkkelen er laget for å ligge i nettleseren. Secret-nøkkelen og service_role-nøkkelen skal bare ligge som hemmelighet i GitHub, aldri i `js/config.js`.

## Supabase

1. Gå til https://supabase.com og opprett et gratis prosjekt.
2. Åpne SQL Editor, lim inn hele `supabase/schema.sql`, og kjør.
3. Finn de tre linjene med `bytt-ut-nils@gmail.com`, `bytt-ut-mamma@gmail.com` og `bytt-ut-fugl@gmail.com`. Bytt dem til de ekte Google-adressene før noen logger inn. Mamma og Nils skal ha rollen `parent`. Fugl skal ha rollen `child`.
4. Du kan også legge til adressene senere i appen, under Mer → Familien, når du selv er logget inn som forelder. Fjerner du en e-post der, mister den kontoen tilgangen med en gang.
5. Kjør `supabase/schema.sql` på nytt hvis du allerede har kjørt en eldre utgave. Filen kan kjøres flere ganger. Den endrer ikke oppgaver, beløp, uker, godkjenninger eller utbetalinger som finnes. Standardoppgavene og eksempeladressene legges bare inn første gang. Etter at denne versjonen er merget, må du gjøre det i Supabase → SQL Editor. GitHub Pages oppdaterer bare nettsiden, ikke databasen. Uten det nye skriptet kan en fjernet e-post beholde tilgangen, og vedlikeholdet av ukene kan kalles uten innlogging.
6. Gå til Project Settings → API Keys. Kopier Project URL og den offentlige nøkkelen. Det kan være den nye **publishable**-nøkkelen (`sb_publishable_...`) eller den eldre **anon**-nøkkelen (`eyJ...`). Begge virker i appen.
7. Lim dem inn i `js/config.js` i feltet `supabaseAnonKey`:

```js
window.FUGL_CONFIG = {
  supabaseUrl: "https://DITT-PROSJEKT.supabase.co",
  supabaseAnonKey: "sb_publishable_...",
};
```

8. Commit og push. Ikke lim inn `sb_secret_...` eller `service_role`.

Etter dette må alle logge inn. Prøvedata fra telefonen blir ikke kopiert over.

## Google-innlogging

1. Gå til https://console.cloud.google.com og lag et prosjekt, eller bruk et du har.
2. APIs & Services → OAuth consent screen. Velg External. Fyll inn appnavnet «Fugleappen» og din e-post.
3. Mens appen står i test, legg inn de tre Gmail-adressene som testbrukere. Da slipper du Google-verifisering.
4. APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.
5. Under Authorized redirect URIs, legg inn nøyaktig:
   `https://DITT-PROSJEKT.supabase.co/auth/v1/callback`
6. Kopier Client ID og Client secret.
7. I Supabase: Authentication → Sign In / Providers → Google. Lim inn ID og secret, og slå provideren på.
8. Authentication → Providers → Email. La e-post være på, og slå på **Confirm email**. Det er engangskoden Fugl og dere bruker fra hjemskjerm-ikonet. Ikke skru av bekreftelse: ellers kan noen registrere seg selv med en adresse som står i familielisten.
9. Authentication → URL Configuration:
   - Site URL: `https://nilsrle.github.io/fugl-arbeidsliste/`
   - Redirect URLs, én per linje:
     - `https://nilsrle.github.io/fugl-arbeidsliste/`
     - `http://127.0.0.1:4173/`
     - `http://localhost:4173/`

På iPhone:

1. Åpne https://nilsrle.github.io/fugl-arbeidsliste/ i Safari.
2. Del → Legg til på Hjem-skjerm.
3. Åpne ikonet. Trykk **Send kode**, og skriv koden fra e-posten inn i appen. Ikke trykk på lenken i e-posten hvis den åpner Safari. Koden lagres i hjemskjerm-appen.
4. Google-knappen kan fortsatt havne i Safari, fordi iPhone holder hjemskjerm-appen og Safari adskilt. Bruk koden fra ikonet.

Innloggingssiden har e-postkoden øverst. Under en linje med «eller» ligger den store hvite knappen **Logg inn med Google** med Googles G. Åpnes appen fra hjemskjermen på iPhone eller iPad, står det under Google-knappen at Google kan åpne Safari, og at koden fra e-posten er det som virker. På Android, PC og i Safari står det ingen slik forklaring.

Åpnes siden i Safari, viser appen «Legg appen på Hjem-skjerm» på innloggingssiden, under Meg og under Mer. Trykk på den for en kort veiledning. På Android og PC viser Chrome og Edge i stedet knappen **Installer app** når nettleseren tilbyr det. Valget er skjult når appen er åpnet fra hjemskjermen.

E-postadressen må stå i familielisten, og den må være bekreftet. En ubekreftet registrering får ikke se oppgavene.

## Varsling og påminnelse

1. Installer appen ntfy på telefonene som skal få beskjed.
2. I Fugleappen, under Mer, trykk Lag ved hvert emne. Det lager et langt, tilfeldig navn.
3. I ntfy, abonner på emnet. Nils abonnerer på sitt, Mamma på sitt, Fugl på sitt.
4. Trykk «Send testvarsel».
5. Standard påminnelse er tirsdag klokken 18, norsk tid. Fugl kan velge en annen dag og et annet klokkeslett på sin side. Beskjeden går til Fugl, Nils og Mamma, hvis emnene er fylt inn, og bare når det fortsatt er åpne oppgaver i en uke hun er hos Mamma og Nils.

For at påminnelsen skal gå uten at noen har appen åpen:

1. GitHub-repoet → Settings → Secrets and variables → Actions.
2. Legg inn `SUPABASE_URL` (samme Project URL).
3. Legg inn `SUPABASE_SERVICE_ROLE_KEY` fra Supabase → Project Settings → API. Dette er den hemmelige nøkkelen.
4. Oppdraget «Påminnelse» kjører to ganger i timen, 17 og 47 minutter over. GitHub kan starte det sent eller hoppe over en kjøring. Derfor sendes påminnelsen fra timen som er valgt og inntil to timer etter. Du kan også kjøre det manuelt med Run workflow. Da sendes et testvarsel hvis det finnes åpne oppgaver, uten å bruke opp den vanlige påminnelsen samme dag.

Uten disse hemmelighetene virker varsler som sendes mens noen bruker appen, men ikke den automatiske påminnelsen. Kjøringen i GitHub Actions får da et gult varsel om at hemmelighetene mangler.

## Endre oppgaver, beløp og ukeplan

Alt gjøres i appen, på en telefon som er logget inn som forelder. Øverst står «Innlogget som … · Forelder». Er du ikke innlogget, står det «Ikke innlogget» og at endringene bare lagres på telefonen. Beløpet skrives som et helt tall. Trykk Lagre. Kommer det en rød melding, ble beløpet ikke skrevet til Supabase. Etter en ny versjon: lukk hjemskjerm-appen helt og åpne den igjen, så telefonen ikke bruker et gammelt eksemplar.

Hvis beløpet i databasen ikke endrer seg, kjør `docs/diagnose.sql` i Supabase → SQL Editor. Der må `auth_user_id` være lik `member_user_id`, og `member_email` må være helt lik `allowed_email`, med rollen `parent` i begge. Appen kan vise forelder fra `members` selv om databasen ikke gir den rollen ved skriving. Da oppdateres ingen rad, og den nye versjonen sier ifra.

- Oppgaver: pil opp eller ned flytter med en gang. Trykk på raden for å endre navn, kroner, «ferdig når», forklaring, bilde, eget område eller valggruppe. «En gang til» legger inn samme oppgave en gang til i uken. Legg til nederst.
- Hverdagsplikter ligger under oppgavene.
- Bonus, startdato, hvem som betaler, og standard påminnelse ligger under Mer.
- Hvem som betaler én bestemt uke, ligger under Uker.

Valggruppe: skriv samme gruppenavn på oppgavene hun kan velge mellom, og hvor mange hun skal velge. La feltet stå tomt hvis oppgaven alltid skal med.

## Flytte til Vercel eller Netlify

Siden har ingen byggestein og ingen absolutte stier. Du kan koble det samme repoet til Vercel eller Netlify og publisere rotmappen som den er.

Etterpå:

1. Sett den nye adressen som Site URL i Supabase.
2. Legg den nye adressen inn under Redirect URLs. Behold GitHub Pages-adressen til du er ferdig med flyttingen.
3. Google-klienten peker fortsatt bare på Supabase (`.../auth/v1/callback`). Den trenger ikke ny adresse.
4. Du kan skru av GitHub Pages-oppdraget hvis du ikke lenger vil publisere der. Påminnelses-oppdraget kan bli stående.

## Videre endringer

Les `AGENTS.md` før du endrer noe. Der står arkitektur, filkart, dataflyt og reglene agenten må følge. Lengre forklaring av skjema og lagring ligger i `docs/arkitektur.md`. Oppdater README, `docs/regler.md` og `CHANGELOG.md` i samme endring når oppførselen endres.
