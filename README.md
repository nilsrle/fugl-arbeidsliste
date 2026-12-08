# KryssAv

En enkel, mobil arbeidsliste for barna i familien. Fugl var den første. Barna huker av oppgaver på telefonen sin. Mamma og Nils godkjenner, ser hva som er tjent, og kan endre listen fra sin egen telefon.

En familie kan ha flere barn. Hvert barn har sin egen ukeplan, sine egne oppgaver, sin egen bonus og sine egne penger. Noen oppgaver kan være felles. Da tar barnet som gjør den først, oppgaven.

Siden er statisk og skal ligge på GitHub Pages:

https://nilsrle.github.io/kryssav/

Appen skal flytte til kryssav.no når domenet er på plass. Den het Fugleappen til og med 1.15.0. Se [Navnet KryssAv](#navnet-kryssav).

Før Supabase er koblet på, virker appen i prøvemodus. Da lagres alt bare på den telefonen du bruker.

## Slik brukes den

Barnet logger inn med Google-kontoen sin eller en kode på e-post. Startsiden har «Hei» og barnets navn med fuglen ved siden av, og under det et kompakt ukesbanner med siste dag for å sende inn, for eksempel «Siste dag fredag, om 2 dager». Så kommer listen over gjøremål. Øverst i listen står hva som er tjent og hvor mange som er gjort, for eksempel «150 av 370 kr» og «2 av 7 gjort», med en stolpe. Hver oppgave er én rad med en boks til venstre, ikonet, navnet og beløpet under navnet. Boksen er stor nok for tommelen. Huket av blir den hvit hake på petrolgrønt, og raden blir lys grønn. Den første som ikke er huket av, er merket «Neste». Trykk på resten av raden, så folder punktene i «ferdig når» og «Slik gjør du det» seg ut. Det som venter på godkjenning, har en lys oransje «Venter». På nettbrett står uken til venstre og listen til høyre. Nederst ligger fanene Oppgaver, Oppdrag og Meg, alltid synlige. Under Oppdrag kan barnet foreslå egne arbeidsoppgaver med en pris. Før det første anbudet står tre eksempler. Fanen Meg har fuglen med neste antrekk og bonusen øverst, så lommeboken, reiret, sparemålet, «Det jeg har fått til», forklaringene og påminnelsen. Under sparemålet skriver barnet hva det sparer til og hva det koster. Stolpen fylles med det barnet tjener fra målet ble satt. Barnet kan endre navnet og beløpet, og lage et nytt mål når det første er nådd. «Det jeg har fått til» har én linje per uke som er godkjent, med oppgavene, beløpet, bonusen, takken og om uken var hel og er betalt. Før den første hele uken står det hvilket antrekk fuglen får, ikke «0 uker på rad». Lommeboken viser med store tall hva barnet har til gode, og under det hva det har tjent denne uken, denne måneden og totalt. Hun velger selv rekkefølge med «Endre rekkefølge» og når i uken hun gjør oppgavene. Noen oppgaver kan være merket «velg X av disse». Ett eget område kan følge henne hver uke, som en fast oppgave i den nye listen.

Når hun er fornøyd, trykker hun **Fullfør uke**. Da sendes de avhukede oppgavene til godkjenning. Er noe ikke huket av, sier knappen hva som skjer, for eksempel «Send inn 2 av 7 · 150 kr» og «5 oppgaver blir stengt og gir 0 kr». En forelder godkjenner, eller sender én oppgave tilbake med en beskjed til akkurat den oppgaven. Først når en forelder godkjenner, telles pengene. Forelderen kan skrive en kort takk. Neste gang barnet åpner appen, innen en uke, feirer fuglen med beløpet og takken. Feiringen vises én gang.

Foreldre ser fanene Oppgaver, Godkjenn, Penger, Uker og Mer. Øverst står logoen, familiens navn og ett kort per barn: om barnet er hos dere, siste dag i uken, hvor mange som er gjort, hva som venter og hva barnet har til gode. Med flere barn trykker de på kortet for å velge barnet i Oppgaver, Penger og Uker. Under Oppgaver viser «Denne uken» hva barnet har igjen, først det som gjenstår og så det som er gjort. Derfra legger de til, endrer, sletter og flytter oppgaver, setter beløp og ikon, ser historikk og markerer utbetaling som betalt. Penger har den samme lommeboken som barnet ser, barnets sparemål, og under det utbetalingene. Godkjenn viser det som venter fra alle barna, med navn, og anbudene barna har sendt. Hver oppgave er godkjent som standard og viser punktene barnet huket av, for eksempel «3 av 3 punkter». Knappen sier hvor mange og hvor mye, for eksempel «Godkjenn 7 · 420 kr» med bonusen. Godkjenningen lagres samlet: oppgavene, bonusen og utbetalingen lagres sammen eller ikke i det hele tatt. Har barnet sendt inn mer imens, ber appen forelderen se over og godkjenne på nytt. Endrer en forelder en oppgave mens barnet huker av, blir avhukingen stående. Under står det som er godkjent, men ikke betalt, som «Nils betaler 420 kr», med «Kopier beløp», «Åpne Vipps» og «Marker som betalt». «Kopier beløp» kopierer bare tallet, så det kan limes inn i Vipps eller nettbanken. «Åpne Vipps» kopierer tallet og åpner Vipps-appen. Mottakeren velger du i Vipps, fordi Vipps ikke har en lenke som fyller inn mottaker og beløp for private overføringer. Har noe ventet fra dagen før eller lenger, står det hvor lenge, for eksempel «Ubetalt i 1 dag». Den som skal betale, får da også en påminnelse.

## Regler

### Ukene barnet er hos dere

Hvert barn har en ukeplan: første dag, hvor mange dager oppholdet varer, og hvor mange dager det går fra én uke til den neste. Et oppdiktet eksempel: Ola er hos familien Berg annenhver uke, fra fredag til fredag. Første uke er fredag 1. januar 2027 til og med fredag 8. januar. Så er han borte 8.–15. januar, hos Berg 15.–22. januar, borte til 29. januar, og deretter 29. januar–5. februar. Så hopper det 14 dager av gangen. 6. januar 2027 er midt i den første uken, så appen sier «Du er hos Berg denne uken». Listen og fristen hører til den uken, og påminnelsen kommer på dagen familien har valgt (tirsdag som standard) i en uke barnet er der.

En uke teller som «her» på ankomstdagen og på avreisedagen. Dagene imellom er barnet et annet sted. Appen sier om barnet er her, og når neste uke starter.

Startdato, lengde på oppholdet og avstanden mellom ukene kan endres for hvert barn under Mer → Barna. Søsken kan ha ulik plan, for eksempel en uke hver uke for det ene og annenhver uke for det andre.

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

Samme navn to ganger er to egne oppgaver. De vises som (1/2) og (2/2). Hver kan ha sitt beløp og sin forklaring. Forelder åpner oppgaven og trykker «Lag en kopi». Kopien åpnes, så den kan endres med en gang.

Foreldre kan endre beløpene. Beløpet som gjelder, er det som sto på oppgaven da den ble sendt inn. Senere endringer gjelder åpne oppgaver og fremtidige uker, ikke det som allerede er sendt inn eller godkjent.

Bonus: når et valgt antall oppgaver er godkjent i samme uke, legges et bonusbeløp på. Standard er 50 kr når 3 oppgaver er godkjent. Bonusen gis én gang per uke. Både antall og beløp kan endres. Det finnes ingen pengebonus for flere uker på rad.

Bonusen settes for hvert barn.

Hvem som betaler, kan være alltid Nils, alltid Mamma, eller annenhver uke, og settes for hvert barn. En enkelt uke kan overstyres under Uker. Mamma og Nils er de voksne i husholdningen. De voksne står under Mer → Familien, sammen med familiens navn. En familie kan ha flere voksne. Da går «etter tur» på rundgang mellom dem.

Er en godkjent utbetaling ikke markert som betalt dagen etter, får den som skal betale, én påminnelse om den. Den kommer på familiens tid for påminnelser, standard klokken 18.

Sparemål: barnet har ett sparemål om gangen. Det som teller, er det barnet har tjent siden målet ble satt: alt som er godkjent fra da av, med bonus, betalt eller ikke. Det som var tjent før, teller ikke. Endrer barnet navnet eller beløpet, teller det fortsatt fra da målet ble satt. Et nytt mål starter på null. Foreldrene ser målet under Penger, men bare barnet kan endre det. Søsken ser ikke hverandres mål.

### Flere barn og felles oppgaver

- Legg til et barn under Mer → Barna. Barnet får navn, ukeplan, bonus, hvem som betaler, påminnelse og sitt eget ntfy-emne.
- En oppgave er for ett barn eller felles. Velg det under «Hvem gjør den?» når du redigerer oppgaven. Nye oppgaver hører til barnet som er valgt øverst.
- En felles oppgave står hos alle barna som har uke. Barnet som huker den av først, tar den. Den forsvinner da fra søsknenes liste, og bare det barnet får pengene.
- Angrer barnet og fjerner haken, kommer oppgaven tilbake hos søsknene, så lenge uken deres ikke er sendt inn eller over.
- En felles oppgave kan ikke være eget område eller ligge i en valggruppe.
- En oppgave et søsken har tatt, teller ikke mot uken til de andre. Den gjør ikke uken hel alene, og den bryter ikke rekken.
- Hverdagsplikter er for ett barn eller for alle barna. Hvert barn huker av sine egne.
- Barna ser bare sine egne oppgaver, uker, plikter og penger. De ser ikke søsknenes. Foreldre ser alt.
- Oppgaver, uker og penger hører til barnet. Slettes barnet, slettes de også. Se [Slette et barn eller hele familien](#slette-et-barn-eller-hele-familien).

### Egne oppdrag

Barnet kan se et problem, finne en løsning og gi foreldrene et anbud. Det gjøres under fanen Oppdrag. Inne i fanen ser barnet ordene «arbeidsoppgave», «forslag» og «ny pris», fordi barn ikke skjønner «anbud» og «motbud». Foreldrene ser «oppdrag», «anbud» og «motbud» under Godkjenn.

- Et anbud har hva barnet vil fikse, hva problemet er, hvordan det skal løses, og en pris i hele kroner (1–10 000).
- Et barn kan ha 5 anbud som venter på svar. Et anbud som venter, kan trekkes tilbake.
- Foreldrene svarer under Godkjenn. De kan godkjenne prisen, gi et motbud med en annen pris, eller avslå. Et avslag må ha en kort beskjed. Et motbud kan ha en beskjed.
- Et motbud må barnet si ja til før oppdraget starter. Sier barnet nei takk, er anbudet trukket.
- Et godkjent oppdrag blir en ekstra oppgave i barnets liste, merket «Din arbeidsoppgave». Er barnet hos Mamma og Nils og uken ikke sendt inn, kommer det med en gang. Ellers kommer det når neste uke starter.
- Oppdraget sendes inn med Fullfør uke og godkjennes som de andre oppgavene. Det gir beløpet som ble avtalt, og teller mot bonusen.
- Et oppdrag gjør ikke uken hel. Blir det ikke gjort, gir det 0 kr, men streaken brytes ikke. Det kommer ikke tilbake neste uke.
- En forelder kan avlyse et godkjent oppdrag så lenge det ikke er sendt inn.
- Foreldrene får varsel når et anbud kommer og når barnet svarer på et motbud. Barnet får varsel når foreldrene svarer.

### Fullfør uke

Knappen sender inn det hun har huket av, og stenger uken. Før noe er huket av, står det «Huk av det du har gjort» på knappen. Er alt huket av, står det «Fullfør uke · 370 kr». Er noe ikke huket av, står det for eksempel «Send inn 2 av 7 · 150 kr», og under «5 oppgaver blir stengt og gir 0 kr». Når ingen oppgaver er åpne lenger, vises den ikke. Ukesbanneret viser siste dag: «Siste dag i dag», «Siste dag i morgen» eller for eksempel «Siste dag fredag, om 2 dager».

- Oppgaver hun har huket av, blir «venter på godkjenning».
- Oppgaver hun ikke har huket av, blir «ikke gjort». De gir ingen penger.
- Neste uke starter med en helt ny liste. Ingenting blir med videre.
- Hun kan ikke åpne de stengte oppgavene igjen selv.

Hvis uken tar slutt uten at hun har trykket Fullfør uke, stenges den likevel. Som standard gir da ingen av de åpne oppgavene penger, heller ikke om hun hadde huket dem av uten å sende inn.

En forelder kan slå på **Ved ukeslutt: send inn det som er huket av** under Mer → Familien. Valget gjelder alle barna i familien. Da sendes det hun har huket av, inn av seg selv dagen etter siste dag, som om hun trykket Fullfør uke på siste dag. Det teller også for uker på rad. En oppgave der et punkt mangler, sendes ikke inn. Det som ikke er huket av, blir «ikke gjort» og gir 0 kr, som før. Innsendingen skjer neste gang appen åpnes, eller når påminnelsen kjører i GitHub Actions. Det sendes ikke eget varsel om den. Oppgavene står under Godkjenn.

En forelder sender én oppgave tilbake om gangen, med «Send tilbake» på raden og en beskjed til akkurat den oppgaven. Resten blir godkjent med knappen under:

- Er uken fortsatt i gang, åpnes akkurat den oppgaven igjen. Hun retter og trykker Fullfør uke på nytt.
- Er uken over, heter knappen «Avvis». Oppgaven blir ikke godkjent. Den gir ingen penger, og den flyttes ikke til neste uke.

To voksne kan se på den samme uken fra hver sin telefon. Den som lagrer først, bestemmer. Har den andre allerede godkjent eller sendt tilbake, lagres ingenting, appen laster uken på nytt og sier at uken er endret. Barnet får varsel bare når tilbakesendingen er lagret.

Penger skrives først når en forelder godkjenner. Da varsles den som skal betale, og barnet varsles om at det ble godkjent. En takk fra forelderen står ikke i varselet, bare i appen. Foreldre ser ubetalte beløp under Godkjenn og Penger og kan markere dem som betalt.

### Uker på rad

Tallet under fanen Meg er antall uker på rad der hele listen ble sendt inn innen uken var slutt, og deretter godkjent. Det gir ikke penger. Det er bare for å se at hun holder det gående. Før den første hele uken vises ikke tallet. Da står det hvilket antrekk den første hele uken gir fuglen.

En uke der noe ble stengt som «ikke gjort», bryter rekken. En uke som venter på godkjenning, kan fortsatt telle hvis alt var sendt inn i tide og blir godkjent.

En uke der barnet ikke har noe å gjøre, verken teller eller bryter rekken. Det gjelder for eksempel en ferieuke der dere har fjernet oppgavene, eller en uke der søsken tok alle de felles oppgavene. Under Uker står det «Ingen oppgaver». En uke med et valg barnet ikke tok, bryter rekken som før.

Fuglen får nye antrekk etter 1, 3, 6, 10 og 15 hele uker. Reiret fylles med én mynt for hver 100 kr som er godkjent, høyst 12. Teksten under reiret sier hva det betyr.

### Valg, eget område og hverdagsplikter

- Oppgaver uten valggruppe ligger alltid i ukens liste.
- Oppgaver med samme valggruppenavn er en meny. Hun velger så mange som foreldrene har satt, for eksempel 1 av 2. Tallet gjelder hele gruppen.
- «Eget område» er en fast oppgave som legges inn på nytt hver uke. Den flyttes ikke over hvis den ikke blir gjort.
- Hverdagsplikter er en egen, kort liste. De gir ikke penger og teller ikke på Fullfør uke. Avhukingen der gjelder bare den dagen.

### Hva som skjer når foreldre endrer listen

- Ny oppgave, nytt navn, nytt beløp, ny forklaring eller ny rekkefølge gjelder åpne oppgaver med en gang, og alle uker som ikke er stengt.
- En uke som er sendt inn eller stengt, beholder oppgavene slik de var.
- Sletting fjerner oppgaven fra åpne uker. Det som allerede er sendt inn, blir liggende til det er godkjent eller avvist.
- Neste uke bygges fra listen slik den ser ut når uken starter.

## Arkitektur

Alt brukeren ser, er statiske filer: `index.html`, `personvern.html`, `css/app.css`, `js/`, ikonene, skriften i `fonts/` og Supabase-biblioteket i `vendor/`. Ingenting lastes fra andre nettsteder. Farger, skrift, logoer og ikoner er beskrevet i [docs/designprofil.md](docs/designprofil.md), og fargene endres i `:root` øverst i `css/app.css`. Byggesteget kopierer bare de filene til mappen som publiseres (`scripts/build-site.mjs`). Reglene for uker, penger, streak og stenging ligger i `js/logic.js`, og testes med `node --test`.

Når `js/config.js` har Supabase-URL og den offentlige nøkkelen, logger familien inn med Google eller en engangskode på e-post, via Supabase Auth. Et barn kan også logge inn med en kode fra en voksen, uten e-post. Bare e-postadresser i `allowed_emails` og telefoner som har brukt en kode, får en rad i `members`, med rollen `parent` eller `child`. Radbeskyttelse (RLS) i `supabase/schema.sql` gjør at:

- hver familie bare ser og endrer sitt eget. Databasen kan ha flere familier, og en konto kan være med i flere
- foreldre kan lese alt i familien, og et barn kan bare lese sine egne oppgaver, uker, plikter og penger, pluss de felles oppgavene og pliktene. Barnet ser ikke de voksne og emnene deres
- barnet kan huke av, velge rekkefølge, velge i valggrupper, huke av hverdagsplikter, sende inn uken, sette sin egen påminnelse og sende, trekke og svare på sine egne anbud
- barnet ikke kan godkjenne, endre beløp, betale eller endre oppgavelisten
- foreldre kan alt det
- ingenting kan leses eller kalles uten innlogging, heller ikke vedlikeholdet av ukene
- ingen familie kan fylle databasen: tekst har en øvre lengde, og en familie kan ha høyst 12 barn, 200 oppgaver, 50 hverdagsplikter, 30 kontoer og 6 voksne. Et barn kan sende høyst 20 anbud og lage høyst 20 sparemål i døgnet
- en ny familie kan bare opprettes når det er slått på, og bare av en konto med bekreftet e-post. Koder for å bli med lagres bare som hash, gjelder i 15 minutter (en kode for en voksen i 5), kan brukes én gang, og den som prøver seg frem, stoppes etter 10 feil forsøk. Når en voksen kommer inn med kode, får de andre voksne varsel

Uten konfigurasjon brukes `localStorage` på telefonen. Da finnes en bryter med hvert barn og Forelder, så alle visningene kan prøves. Den bryteren finnes ikke når innloggingen er på.

Varsler sendes til [ntfy.sh](https://ntfy.sh). Det en forelder gjør (godkjenner, sender tilbake, svarer på et anbud), varsles fra forelderens telefon. Det barnet gjør (sender inn uken, sender et anbud, svarer på et motbud), varsles fra databasen med pg_net, så barnets telefon aldri trenger emnene til de voksne. Påminnelsen midt i uken og på ukens siste dag kjører som et GitHub Actions-oppdrag (`scripts/remind.mjs`), som en liten Cloudflare Worker starter to ganger i timen (`worker/remind.js`). Foreldrene ser når det kjørte sist. Det sjekker klokken i Oslo og sender fra timen som er valgt og inntil to timer etter, hvis GitHub er sent ute. Hvert barn får sin egen påminnelse, høyst én gang per dag og aldri etter midnatt. Dagen merkes før varselet sendes, så en feil i databasen aldri gir det samme varselet flere ganger. Svarer ntfy feil for noen, prøver neste kjøring igjen bare for dem, så de andre ikke får varselet to ganger. En feil for én familie stopper ikke de andre. Den som skal betale, får en påminnelse dagen etter en godkjenning som ikke er markert som betalt. Oppdraget stenger også uker som er gått ut, selv om ingen har åpnet appen. Har familien valgt det, sender det samtidig inn det som er huket av. En familie som er slettet, får ingen påminnelser, og etter sju dager sletter oppdraget den for godt.

## Kjøre lokalt

```bash
npm test
python3 -m http.server 4173
```

Åpne http://127.0.0.1:4173/

`npm test` tester reglene, lagringen, påminnelsens adresse og feilmeldinger, at tekst fra databasen aldri blir HTML på skjermen, og at bygget til GitHub Pages bare har appens filer.

Databasetestene kjører `supabase/schema.sql` i en tom Postgres og sjekker hvem som kan lese, skrive og kalle funksjonene, at søsken ikke ser hverandres data, at to familier ikke ser eller rører hverandres data, hvordan felles oppgaver tas, og hva som skjer ved ukeslutt. De oppgraderer også en database fra 1.0.12 og sjekker at alt blir Fugls og familien Mamma og Nils. De trenger en lokal Postgres der brukeren `postgres` har passordet `postgres`, eller `PGHOST`, `PGUSER` og `PGPASSWORD` satt til noe annet:

```bash
npm run test:db
```

Begge testene kjører i GitHub Actions ved hver push til `main` og i pull requests (`.github/workflows/test.yml`). Publiseringen stopper hvis `npm test` eller databasetestene feiler. Handlingene i arbeidsflytene er låst til en bestemt commit, bortsett fra de to som laster opp og publiserer til Pages.

På localhost kan du legge `?dato=2027-01-06` etter adressen for å se appen som om det var den dagen. Det virker ikke på GitHub Pages.

## GitHub Pages

Workflow-filen `.github/workflows/pages.yml` publiserer appen når noe pushes til `main`. Den har to jobber: `build` tester, bygger og laster opp filene, og `deploy` publiserer dem.

Bare filene appen trenger, publiseres: de to sidene, skriptene, stilarket, manifestet, service workeren og ikonene. `scripts/build-site.mjs` kopierer dem til mappen `_site`, og det er den som lastes opp. README, `supabase/`, `docs/`, `worker/`, testene, skriptene og `package.json` ligger bare i repoet. Bygget stopper hvis en side, manifestet, `sw.js` eller et skript peker på en fil som ikke er med. Lager du en ny fil som appen laster, skriv den inn i `SITE_FILES` i `scripts/build-site.mjs`. Du kan bygge selv med `node scripts/build-site.mjs` og se hva som er med i `_site`. Bygget tømmer mappen det skriver til, så det stopper hvis mappen er repoet, en mappe over det eller en annen mappe i repoet enn `_site`.

Før 1.13.0 ble hele repoet publisert. Filene er borte fra nettstedet etter neste publisering, men de ligger fortsatt i Git-historikken.

Det du må gjøre én gang i GitHub:

1. Åpne repoet `nilsrle/kryssav`.
2. Gå til Settings → Pages.
3. Under Build and deployment, sett Source til **GitHub Actions**.
4. Merge pull requesten til `main`.
5. Vent til oppdraget «Publiser til GitHub Pages» er grønt.
6. Siden skal da ligge på https://nilsrle.github.io/kryssav/

Første gangen kan GitHub spørre om miljøet `github-pages` skal godkjennes. Godkjenn det.

Hvis `deploy` feiler med «No artifacts named "github-pages"», har GitHub ikke rukket å vise opplastingen ennå. Åpne kjøringen under Actions og trykk **Re-run failed jobs**. Da publiseres de samme filene uten ny opplasting.

## Det du må gjøre selv

Appen kan ikke opprette Google- eller Supabase-prosjektet for deg.

1. Skru på GitHub Pages med kilde **GitHub Actions**, som over.
2. Opprett et Supabase-prosjekt og kjør `supabase/schema.sql`. Legg inn e-posten din i familielisten, som vist under [Supabase](#supabase).
3. Lim inn Project URL og den offentlige nøkkelen i `js/config.js`, og push til `main`. Både ny publishable-nøkkel (`sb_publishable_...`) og eldre anon-nøkkel (`eyJ...`) virker. Secret- og service_role-nøkkelen skal aldri ligge der.
4. Lag en Google OAuth-klient og slå på Google-innlogging i Supabase. Legg inn adressene under.
5. Installer ntfy, lag et hemmelig emne for hver voksen og hvert barn, og lim dem inn under Mer.
6. Legg inn `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY` som hemmeligheter i GitHub, hvis påminnelsen skal gå av seg selv. Sett opp workeren i Cloudflare som starter den. Se [Start påminnelsen fra Cloudflare](#start-påminnelsen-fra-cloudflare).
7. Valgfritt: slå på innlogging med kode for barn uten e-post, og la andre familier opprette seg selv. Se [Nye familier og koder](#nye-familier-og-koder).
8. Før andre familier slipper til: slå på sjekken mot roboter. Se [CAPTCHA med Cloudflare Turnstile](#captcha-med-cloudflare-turnstile).

Publishable-nøkkelen og den eldre anon-nøkkelen er laget for å ligge i nettleseren. Secret-nøkkelen og service_role-nøkkelen skal bare ligge som hemmelighet i GitHub, aldri i `js/config.js`.

## Supabase

1. Gå til https://supabase.com og opprett et gratis prosjekt.
2. Åpne SQL Editor, lim inn hele `supabase/schema.sql`, og kjør.
3. Legg inn din egen Google-adresse som forelder i den første familien (`f-1`), i SQL Editor. Bytt ut adressen og navnet:

   ```sql
   insert into public.allowed_emails (family_id, email, role, display_name)
     values ('f-1', 'din.adresse@example.com', 'parent', 'Nils');
   ```

   Logg inn i appen med den adressen og trykk «Bli med». Fra 1.19.0 legger `schema.sql` ikke inn eksempeladresser. Det første barnet heter Fugl og starter i dag med én uke om gangen. Navnet og ukeplanen endres under Mer → Barna.
4. Du kan også legge til adressene senere i appen, under Mer → Konto og personvern, når du selv er logget inn som forelder. En barnekonto må kobles til et barn. Velg barnet i det samme skjemaet. Har familien bare ett barn, kobles en barnekonto uten barn til det barnet når `schema.sql` kjøres. Fra 1.11.0 blir ingen med av seg selv. Den som står i listen, ser «Invitasjon» når den logger inn, og trykker «Bli med» eller «Nei takk». «Nei takk» fjerner e-posten fra listen. Fjerner du en e-post, mister den kontoen tilgangen med en gang. Appen spør først. Fjernes en forelder, eller blir en forelder barn, får de voksne et varsel med navnet og hvem som gjorde det. Du kan ikke fjerne din egen konto eller gjøre den til en barnekonto. Det må den andre forelderen gjøre, så familien alltid har minst én forelder. I SQL Editor kan du fortsatt endre alt.
5. Kjør `supabase/schema.sql` på nytt hvis du allerede har kjørt en eldre utgave. Filen kan kjøres flere ganger. Den endrer ikke oppgaver, beløp, uker, godkjenninger eller utbetalinger som finnes. Standardoppgavene legges bare inn første gang. Når en ny versjon endrer databasen, sier `CHANGELOG.md` at filen må kjøres på nytt, og når. Kjør den da i Supabase → SQL Editor. GitHub Pages oppdaterer bare nettsiden, ikke databasen. Til det er gjort, sier appen at databasen ikke er oppdatert.
6. Fra versjon 1.1.0 kan familien ha flere barn. Første gang den nye filen kjøres, lages barnet Fugl av de gamle innstillingene: ukeplan, bonus, betaler, Fugls påminnelse og Fugls emne. Alle oppgaver, plikter, uker, godkjenninger og utbetalinger blir Fugls. Ukene får ny id med barnet foran, for eksempel `fugl_2027-01-01`. Utbetalingene beholder sin id og følger med.
   Fra versjon 1.4.0 kan databasen ha flere familier. Første gang den nye filen kjøres, blir alt dere har, familien «Mamma og Nils» med id `f-1`. Påminnelsen og emnene til Mamma og Nils flyttes dit fra innstillingene. Appen ser lik ut for dere. En ny familie lages foreløpig i SQL Editor, som vist under.
   Fra versjon 1.5.0 står de voksne i familien i en egen liste. Første gang den nye filen kjøres, blir Nils og Mamma de voksne i familien `f-1`, med emnene de hadde. Hvem som betaler for hvert barn, er det samme som før.
   Fra versjon 1.6.0 kan en utbetaling ha en takk fra forelderen (`payouts.thanks`), og familien kan velge innsending ved ukeslutt (`families.auto_submit`, av som standard).
   Fra versjon 1.7.0 lagres en godkjenning samlet av databasefunksjonen `approve_week`. Til `schema.sql` er kjørt på nytt, lagrer appen godkjenningen som før. Databasen har også en versjon. Er den eldre enn appen, får foreldrene en gul stripe øverst om å kjøre `schema.sql` på nytt.
   Fra versjon 1.8.0 har barna sparemål (`goals`), og påminnelsen husker hvilke utbetalinger den har minnet om (`pay_reminders`). Til `schema.sql` er kjørt på nytt, mangler sparemålet, og den som betaler, får ingen påminnelse. Resten virker.
   Fra versjon 1.10.0 kan en familie opprettes i appen, og en forelder kan lage koder for å bli med. Det krever at `schema.sql` er kjørt. Se [Nye familier og koder](#nye-familier-og-koder). Til den er kjørt, sier appen at databasen ikke kjenner koder ennå.
   Fra versjon 1.11.0 må den som står i familielisten, svare ja før kontoen blir med. Kontoer som allerede er med, merker ingen forskjell. En forelder kan slette et barn eller hele familien i appen. Til `schema.sql` er kjørt, sier appen at databasen ikke er oppdatert når noen prøver.
   Fra versjon 1.12.0 kan en slettet familie hentes tilbake i sju dager. Kjør `schema.sql` før appen publiseres. Databasen virker også med 1.11.0 av appen, men 1.12.0 av appen sier at slettingen kan angres, og det stemmer ikke før `schema.sql` er kjørt.
   Fra versjon 1.13.0 lagres «Send tilbake» av databasefunksjonen `send_back`, og en godkjent oppgave kan ikke endres med vanlig lagring. Kjør `schema.sql` **før** appen publiseres. 1.12.0 av appen virker med den nye databasen. Med en eldre database sier 1.13.0 av appen at databasen ikke er oppdatert når en forelder sender tilbake, og ingenting lagres. Godkjenning virker.
   Fra versjon 1.15.0 gjelder en kode for en voksen i 5 minutter, og de voksne får varsel når en ny forelder kommer inn med kode. Hvem som opprettet en familie, kan ikke endres fra appen. Kjør `schema.sql`. Rekkefølgen er fri: 1.14.0 av appen virker med den nye databasen, og 1.15.0 av appen virker med den gamle, men da får foreldrene en gul stripe om å kjøre `schema.sql`.
   Fra versjon 1.14.0 lagrer påminnelsen når den kjørte (`reminder_ran`). Foreldrene ser tidspunktet under Mer → Varsler, og får en gul stripe når det er mer enn tre timer siden. Kjør `schema.sql`. 1.13.0 av appen virker med den nye databasen. Med en eldre database går påminnelsen som før, og loggen får en gul advarsel om at tidspunktet ikke er lagret.
   Fra versjon 1.19.0 sjekker `approve_week` at betaleren er den uken skal ha nå, barnets telefon laster ikke lenger familien om og om igjen, og påminnelsen husker hvem som ikke fikk varselet (`reminder_log.retry`). Kjør `schema.sql`. Rekkefølgen er fri. Med den gamle databasen får foreldrene en gul stripe, barnets telefon laster familien hele tiden som før, og påminnelsen sletter merket når ntfy svarer feil for alle. Fikk bare noen varselet, står det en advarsel i loggen.
   Fra versjon 1.20.0 kopieres bildet til en oppgave ikke lenger inn i hver uke, tilgangsreglene sjekker tilgangen én gang per spørring, og `claim_membership` skriver bare når noe er endret. Kjør `schema.sql`. Rekkefølgen er fri. 1.19.0 av appen virker med den nye databasen, men viser ikke bildet i ukene før appen er oppdatert. Med den gamle databasen får foreldrene en gul stripe.
   Fra versjon 1.9.0 ser barna ikke emnene til de voksne, og databasen sender varslene som starter hos barnet. `schema.sql` slår på utvidelsen pg_net. Kan den ikke det, står det en advarsel i SQL Editor, og foreldrene får en gul stripe. Slå da på pg_net i Supabase → Database → Extensions, og kjør filen på nytt. Barna kan ha sett emnene før, så lag gjerne nye emner for de voksne under Mer → Varsler → Avansert, og abonner på dem i ntfy. Til `schema.sql` er kjørt, varsler barnets telefon som før.
   ```sql
   -- En ny familie med ett barn og en forelder, laget for hånd. Fra 1.10.0 kan forelderen gjøre dette i appen.
   -- Id-ene må være nye: små bokstaver, tall og bindestrek.
   insert into public.families (id, name) values ('f-2', 'Familien Berg');
   insert into public.adults (family_id, id, name, position) values ('f-2', 'mor', 'Mor', 0);
   insert into public.children (id, family_id, name, position, payer_mode) values ('per', 'f-2', 'Per', 0, 'mor');
   insert into public.allowed_emails (family_id, email, role, display_name, child_id) values
     ('f-2', 'forelder@eksempel.no', 'parent', 'Mor', null),
     ('f-2', 'per@eksempel.no', 'child', 'Per', 'per');
   ```

   Navnet på familien står i barnas uke, for eksempel «Per er hos Familien Berg denne uken». Forelderen logger inn, legger til oppgavene og flere voksne i appen. Samme e-post kan stå i flere familier. Da åpner appen den familien som var åpen sist på telefonen, og «Familier» under Mer eller Meg bytter.
7. Gå til Project Settings → API Keys. Kopier Project URL og den offentlige nøkkelen. Det kan være den nye **publishable**-nøkkelen (`sb_publishable_...`) eller den eldre **anon**-nøkkelen (`eyJ...`). Begge virker i appen.
8. Lim dem inn i `js/config.js` i feltet `supabaseAnonKey`:

```js
window.KRYSSAV_CONFIG = {
  supabaseUrl: "https://DITT-PROSJEKT.supabase.co",
  supabaseAnonKey: "sb_publishable_...",
  codeLogin: false,
  turnstileSiteKey: "",
};
```

9. Commit og push. Ikke lim inn `sb_secret_...` eller `service_role`.

Etter dette må alle logge inn. Prøvedata fra telefonen blir ikke kopiert over.

### Nye familier og koder

Fra 1.10.0 kan en forelder lage en kode under Mer → Konto og personvern, for et barn eller en voksen. Koden har 10 tegn, for eksempel `7K3QM-X9P2D`, og kan brukes én gang. En kode for et barn gjelder i 15 minutter. En kode for en voksen gjelder i 5 minutter, fordi den som bruker den, blir forelder og ser alt. Appen spør derfor før den lager en slik kode, og viser den med en advarsel. Når en voksen kommer inn med kode, får de andre voksne varsel. En e-post som står som barn i familien, kan ikke bruke en kode for en voksen. Koden lagres bare som en hash. Den som har logget inn, skriver koden der appen sier «Har du fått en kode?», eller under Mer eller Meg → «Bli med i en annen familie med kode».

- En voksen logger inn med e-post eller Google først. E-posten havner i familielisten, og kan fjernes der som før.
- Et barn med e-post gjør det samme.
- Et barn uten e-post kan logge inn med koden rett fra innloggingssiden. Det krever to ting:
  1. Slå på **Allow anonymous sign-ins** i Supabase → Authentication → Sign In / Providers.
  2. Sett `codeLogin: true` i `js/config.js`, og push.

  Telefonen blir en konto uten e-post i Supabase. Den er med til en forelder trykker «Fjern» under «Telefoner som logget inn med kode». Logger barnet ut, trengs en ny kode. Supabase begrenser hvor mange slike kontoer som kan lages fra samme nettverk (30 i timen som standard, under Authentication → Rate Limits).
- Den som skriver feil kode 10 ganger i løpet av en time, må vente. Det er også en grense på 300 feil forsøk til sammen på 10 minutter.

Nye familier er av som standard. Slik lar du alle som logger inn med en bekreftet e-post, opprette sin egen familie:

```sql
update public.app_settings set open_families = true;
```

Kjør det i SQL Editor. Da viser appen «Opprett en ny familie» til den som ikke er med i noen familie, og under Mer. Den som oppretter, blir forelder, og barnet som skrives inn, blir det første barnet. Familien starter uten oppgaver. En konto kan opprette høyst 3 familier, og det kan lages høyst 30 nye familier i timen til sammen. Sett verdien til `false` for å stenge igjen. Familiene som finnes, beholdes.

Åpner du for andre familier, slå på CAPTCHA først. Se under.

### CAPTCHA med Cloudflare Turnstile

Fra 1.11.0 kan innloggingen med e-postkode og med kode fra en voksen ha en sjekk mot roboter. Den er av til `turnstileSiteKey` i `js/config.js` har en verdi. De fleste ser ingenting. Vil Cloudflare at personen trykker, dukker en liten boks opp nederst på skjermen. Google-innloggingen har ingen slik sjekk.

Rekkefølgen er viktig. Lim inn secret key i Supabase før site key er publisert, og stopper Supabase all innlogging med e-post og kode. Feiler Turnstile i nettleseren, sender appen innloggingen uten token. Da virker den så lenge secret key ikke er lagt inn i Supabase, og avvises etterpå.

KryssAv har gjort alle fire stegene: site key for `nilsrle.github.io` ligger i `js/config.js` fra 1.11.0, og secret key er lagt inn i Supabase. En eldre versjon av appen sender ikke token, så e-postkoden og koden fra en voksen virker ikke der før 1.11.0 er publisert. Google-innloggingen virker.

1. Cloudflare → Turnstile → Add widget. Legg inn vertsnavnet appen ligger på, for eksempel `nilsrle.github.io`, og `localhost` hvis du tester lokalt. Velg **Managed**.
2. Kopier **site key** inn i `turnstileSiteKey` i `js/config.js`, og push. Site key er offentlig.
3. Vent til GitHub Pages har publisert, og sjekk at du fortsatt kan logge inn med e-postkoden.
4. Supabase → Authentication → Attack Protection. Slå på CAPTCHA, velg **Turnstile by Cloudflare**, og lim inn **secret key**. Secret key skal aldri ligge i repoet.

Vil du slå det av igjen, gjør det i motsatt rekkefølge: først Supabase, så `turnstileSiteKey: ""`.

### Slette et barn eller hele familien

- Et barn: Mer → Barna, trykk på barnet og «Slett …» nederst. Ukene, utbetalingene, anbudene, sparemålene, kontoene og oppgavene bare barnet har, slettes. Felles oppgaver blir. Har barnet tatt en felles oppgave i en uke som ikke er stengt, blir den ledig for søsknene igjen. Det siste barnet kan ikke slettes alene.
- Hele familien: Mer → Konto og personvern → «Slett hele familien». Skriv familiens navn. Fra 1.12.0 kommer ingen inn i familien lenger, kodene slettes, og de voksne med emne får varsel. I sju dager ser foreldrene «Slettet familie» med «Angre sletting» når de logger inn. Den som trykker, henter tilbake familien med alle som var med. Etter sju dager slettes alt for godt, også kontoene i familien. Det skjer neste gang noen logger inn eller påminnelsen kjører. Kontoene i Supabase blir, men er ikke lenger med i noen familie.
- Før et barn eller familien slettes, laster telefonen ned alt familien har som en JSON-fil (`kryssav-…-for-sletting.json`), slik som «Last ned» under Mer → Konto og personvern. Et barn kan ikke hentes tilbake i appen, men alt barnet hadde, står i filen.
- En forelder som vil skade, kan fortsatt slette rader én og én. Ta derfor sikkerhetskopi som beskrevet i [docs/sikkerhetskopi.md](docs/sikkerhetskopi.md).

### Personvern

`personvern.html` er personvernerklæringen. Den lenkes fra innloggingen, «Ikke med ennå», Mer → Konto og personvern og Meg. Endrer appen hva den lagrer, eller hvilke tjenester den bruker, oppdater både den og «Hva appen lagrer» i `js/render.js`. Datoen står øverst.

## Google-innlogging

1. Gå til https://console.cloud.google.com og lag et prosjekt, eller bruk et du har.
2. APIs & Services → OAuth consent screen. Velg External. Fyll inn appnavnet «KryssAv» og din e-post.
3. Mens appen står i test, legg inn de tre Gmail-adressene som testbrukere. Da slipper du Google-verifisering.
4. APIs & Services → Credentials → Create credentials → OAuth client ID → Web application.
5. Under Authorized redirect URIs, legg inn nøyaktig:
   `https://DITT-PROSJEKT.supabase.co/auth/v1/callback`
6. Kopier Client ID og Client secret.
7. I Supabase: Authentication → Sign In / Providers → Google. Lim inn ID og secret, og slå provideren på.
8. Authentication → Providers → Email. La e-post være på, og slå på **Confirm email**. Det er engangskoden Fugl og dere bruker fra hjemskjerm-ikonet. Ikke skru av bekreftelse: ellers kan noen registrere seg selv med en adresse som står i familielisten.
9. Authentication → URL Configuration:
   - Site URL: `https://nilsrle.github.io/kryssav/`
   - Redirect URLs, én per linje:
     - `https://nilsrle.github.io/kryssav/`
     - `http://127.0.0.1:4173/`
     - `http://localhost:4173/`

På iPhone:

1. Åpne https://nilsrle.github.io/kryssav/ i Safari.
2. Del → Legg til på Hjem-skjerm.
3. Åpne ikonet. Trykk **Send kode**, og skriv koden fra e-posten inn i appen. Ikke trykk på lenken i e-posten hvis den åpner Safari. Koden lagres i hjemskjerm-appen.
4. Google-knappen kan fortsatt havne i Safari, fordi iPhone holder hjemskjerm-appen og Safari adskilt. Bruk koden fra ikonet.

Får noen ikke e-postkoden, sier appen hvorfor. Uten egen e-posttjeneste (SMTP) i Supabase sendes koden bare til medlemmer av Supabase-teamet, og appen ber da om Google-innlogging eller en kode fra en voksen. Se OPS-04 i [CODE_REVIEW.md](CODE_REVIEW.md).

Innloggingssiden har e-postkoden øverst. Under en linje med «eller» ligger den store hvite knappen **Logg inn med Google** med Googles G. Åpnes appen fra hjemskjermen på iPhone eller iPad, står det under Google-knappen at Google kan åpne Safari, og at koden fra e-posten er det som virker. På Android, PC og i Safari står det ingen slik forklaring.

Åpnes siden i Safari, viser appen «Legg appen på Hjem-skjerm» på innloggingssiden, under Meg og under Mer. Trykk på den for en kort veiledning. På Android og PC viser Chrome og Edge i stedet knappen **Installer app** når nettleseren tilbyr det. Valget er skjult når appen er åpnet fra hjemskjermen.

E-postadressen må stå i familielisten, og den må være bekreftet. Første gang trykker personen «Bli med» på invitasjonen. En ubekreftet registrering får ikke se oppgavene.

Øverst på innloggingssiden står det kort hva appen er, for den som lander der uten å vite det. Nederst er en lenke til personvernerklæringen.

## Varsling og påminnelse

1. Installer appen ntfy på telefonene som skal få beskjed.
2. I KryssAv, under Mer → Varsler → «Avansert: emner i ntfy», trykk Lag ved emnet til hver voksen, og trykk Lagre varsler. Det lager et langt, tilfeldig navn. Barnas emner står på hvert barn under Mer → Barna.
3. I ntfy, abonner på emnet. Nils abonnerer på sitt, Mamma på sitt, hvert barn på sitt. Barna ser ikke emnene til de voksne.
4. Trykk «Send testvarsel». Det går til alle emnene. Varslene når barnet sender inn uken eller et anbud, kommer fra databasen og krever pg_net (se over). Står det en gul stripe om pg_net, kommer de ikke.
5. Standard påminnelse er tirsdag klokken 18, norsk tid. En forelder kan gi et barn en annen tid under Mer → Barna, og barnet kan velge selv under Meg. Beskjeden går til barnet og de voksne, hvis emnene er fylt inn, og bare når barnet er hos Mamma og Nils og uken ikke er sendt inn. Den kommer også på siste dag i barnets uke, med tittelen «Siste dag i uken», til samme klokkeslett. Den teller bare oppgaver som ikke er huket av. Er alt huket av, står det «Du har huket av alt. Husk å trykke Fullfør uke.». Har familien slått på innsending ved ukeslutt, kommer det da ingen påminnelse. Hvert barn får høyst én påminnelse om dagen.
6. Den som skal betale, får en påminnelse dagen etter at noe er godkjent og ikke markert som betalt. Den kommer på familiens tid for påminnelser (standard klokken 18), hvilken som helst ukedag, og bare én gang per utbetaling. Den går bare til den voksne som skal betale, og bare hvis den voksne har et emne. Har flere barn noe til gode, står alt i én melding.

For at påminnelsen skal gå uten at noen har appen åpen:

1. GitHub-repoet → Settings → Secrets and variables → Actions.
2. Legg inn `SUPABASE_URL`. Det er Project URL, den samme som i `js/config.js`, for eksempel `https://xxxx.supabase.co`. Står det `/rest/v1/` til slutt, virker den også.
3. Legg inn `SUPABASE_SERVICE_ROLE_KEY` fra Supabase → Project Settings → API Keys. Det er den eldre `service_role`-nøkkelen eller en secret-nøkkel (`sb_secret_...`). Dette er den hemmelige nøkkelen. Den skal bare ligge her, aldri i `js/config.js`.
4. Sett opp workeren i Cloudflare som starter oppdraget «Påminnelse» to ganger i timen. Se [Start påminnelsen fra Cloudflare](#start-påminnelsen-fra-cloudflare). GitHub har også en plan, 17 og 47 minutter over hver time, men GitHub starter planlagte oppdrag når det passer GitHub. I desember 2026 ble det bare én eller to kjøringer i døgnet. Planen er derfor bare en reserve. Påminnelsen sendes fra timen som er valgt og inntil to timer etter, så en kjøring som kommer litt sent, når den likevel.
5. Du kan også kjøre oppdraget manuelt med Run workflow. Kryss av for «Send testvarsel nå …» for å sende et testvarsel til hvert barn med åpne oppgaver, uten å bruke opp den vanlige påminnelsen samme dag. Uten krysset er det en vanlig kjøring som bare sender når det er tid. Fra 1.14.0 er det ikke krysset av når du åpner Run workflow. Før det var hver manuelle kjøring et testvarsel. Påminnelsen om betaling følger alltid den vanlige regelen.

Uten disse hemmelighetene virker varsler som sendes mens noen bruker appen, men ikke den automatiske påminnelsen. En vanlig kjøring, fra workeren, planen eller Run workflow uten kryss, feiler da med rødt under Actions, så det synes. Et testvarsel startet for hånd får bare et gult varsel. Loggen viser antall varsler som er sendt, ikke barnas navn. Er repoet offentlig, kan alle lese loggen. Feiler et kall til Supabase, står bare tabellen eller funksjonen, HTTP-statusen og feilkoden der, for eksempel `children → 403 (42501)`, aldri svaret fra Supabase.

Fra 1.14.0 lagrer hver kjøring når den kjørte. Under Mer → Varsler står «Påminnelsen kjørte sist 5. desember kl. 14.08» (for eksempel). Er det mer enn tre timer siden, får foreldrene en gul stripe øverst. Da kan en påminnelse ha falt bort. Se under Actions i GitHub og under workerens cron-kjøringer i Cloudflare. Et utløpt token er en mulig grunn.

To kjøringer går aldri samtidig. Fra 1.20.0 stopper GitHub en kjøring etter 10 minutter. En vanlig kjøring tar under et halvt minutt. Før kunne en kjøring som hang, holde alle de neste tilbake i seks timer.

Feiler kjøringen, står årsaken i loggen på linjen med rødt merke:

- «Adressen i SUPABASE_URL ser feil ut»: lim inn Project URL på nytt.
- «Supabase avviste nøkkelen»: `SUPABASE_SERVICE_ROLE_KEY` er den offentlige nøkkelen eller skrevet feil.
- «Service-nøkkelen får ikke lese tabellene» eller «Databasen er ikke oppdatert»: kjør hele `supabase/schema.sql` på nytt i Supabase → SQL Editor.

### Start påminnelsen fra Cloudflare

GitHub starter planlagte oppdrag sent eller ikke i det hele tatt (OPS-03 i [CODE_REVIEW.md](CODE_REVIEW.md)). En liten Cloudflare Worker starter derfor oppdraget «Påminnelse» 8 og 38 minutter over hver time. Workeren ber bare GitHub kjøre oppdraget. Påminnelsen kjører fortsatt i GitHub Actions, og nøkkelen til Supabase ligger bare der. Cloudflares gratisplan holder, og kontoen fra Turnstile kan brukes.

Sett den opp når 1.14.0 er på `main`. Før det tar ikke oppdraget imot starten fra workeren.

1. Lag et token i GitHub: profilbildet → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token.
   - Gi det et navn, for eksempel «KryssAv påminnelse», og en utløpsdato. Skriv datoen i kalenderen. Når tokenet er utløpt, stopper påminnelsen, og foreldrene får den gule stripen etter tre timer.
   - Repository access: «Only select repositories», og velg bare dette repoet.
   - Repository permissions: «Actions: Read and write». Ingenting annet. «Metadata: Read-only» kommer med av seg selv.
   - Kopier tokenet. Det vises bare én gang.
2. Cloudflare → Workers & Pages → Create application → Start with Hello World!. Kall den `kryssav-paminnelse`, og trykk Deploy. Navnet står også i `worker/wrangler.jsonc`. Bruker du Wrangler, må navnet der være det samme som i Cloudflare. Ellers får du to workere, og påminnelsen starter to ganger.
3. Trykk Edit code. Erstatt alt med innholdet i [`worker/remind.js`](worker/remind.js), og trykk Deploy. Trykk Raw på GitHub for å kopiere filen uten linjenumre.
4. I workeren: Settings → Variables and Secrets → Add. Velg typen Secret, skriv navnet `GITHUB_TOKEN`, og lim inn tokenet. Lagre. Heter repoet noe annet enn `nilsrle/kryssav`, legg også inn `GITHUB_REPO` som tekst, for eksempel `eier/repo`.
5. Under Settings, legg til en Cron Trigger med `8,38 * * * *`. Det er 8 og 38 minutter over hver time.
6. Valgfritt: under Settings → Domains & Routes, trykk på workers.dev og Preview URLs og velg Disable. Workeren trenger ingen adresse. Står adressen på, svarer den bare 404 og starter ingenting.
7. Vent til neste halvtime. Under Actions i GitHub skal det komme en kjøring av «Påminnelse» med «workflow_dispatch». I appen står det under Mer → Varsler når påminnelsen kjørte sist.

Menyene i Cloudflare kan hete litt annerledes enn her. Bruker du Wrangler, ligger oppsettet i [`worker/wrangler.jsonc`](worker/wrangler.jsonc): kjør `npx wrangler deploy` og `npx wrangler secret put GITHUB_TOKEN` i mappen `worker`. `compatibility_date` i filen er den samme som i Cloudflare. Endre den bare med vilje, og test workeren etterpå.

Svarer GitHub med en feil, blir cron-kjøringen rød i Cloudflare, og feilen står i workerens logg med HTTP-statusen og hva som er galt:

- 401: tokenet er feil eller utløpt. Lag et nytt, og lagre det som `GITHUB_TOKEN`.
- 403 eller 404: tokenet mangler «Actions: Read and write» på repoet, eller `GITHUB_REPO` er feil.
- 422: `main` har ikke `reminder.yml` fra 1.14.0 eller nyere.

Tokenet kan starte, avbryte og slette kjøringer i dette repoet, men ikke lese hemmelighetene eller endre koden. Workeren starter aldri et testvarsel, men den som har tokenet, kan gjøre det. Lekker tokenet, slett det i GitHub og lag et nytt.
## Endre oppgaver, beløp og ukeplan

Alt gjøres i appen, på en telefon som er logget inn som forelder. Endrer noen noe på en annen telefon mens du skriver i et skjema eller lagrer, lastes endringen inn når du er ferdig. Det du har skrevet, blir stående. Under Mer → Konto og personvern står «Innlogget som … · Forelder». Er du ikke innlogget, står det «Prøvemodus · lagres bare her» i en gul stripe øverst. Beløpet skrives som et helt tall. Trykk Lagre. Kommer det en rød melding, ble beløpet ikke skrevet til Supabase. Etter en ny versjon: lukk hjemskjerm-appen helt og åpne den igjen, så telefonen ikke bruker et gammelt eksemplar.

## Sikkerhetskopi

Alt familien har lagt inn, også det barna har til gode, ligger bare i Supabase. På gratisplanen tar ikke Supabase en kopi du kan laste ned. Ta en egen kopi en gang i uken og legg den et privat sted, aldri i repoet. Hvordan står i `docs/sikkerhetskopi.md`, sammen med hvordan du legger den tilbake.

Hvis beløpet i databasen ikke endrer seg, kjør `docs/diagnose.sql` i Supabase → SQL Editor. Der må `auth_user_id` være lik `member_user_id`, og `member_email` må være helt lik `allowed_email`, med rollen `parent` i begge. Appen kan vise forelder fra `members` selv om databasen ikke gir den rollen ved skriving. Da oppdateres ingen rad, og den nye versjonen sier ifra.

- Oppgaver: med flere barn velger du barnet med kortet øverst. Listen viser barnets oppgaver og de felles. Trykk «Endre rekkefølge» for pilene opp og ned, og «Ferdig» når du er ferdig. Trykk på raden for å endre navn, kroner, hvem som gjør den og «ferdig når». Ikon, forklaring, bilde («Velg bilde»), eget område og valggruppe ligger under «Flere valg». «Lag en kopi» i skjemaet legger inn samme oppgave en gang til i uken. Legg til nederst. Nye oppgaver hører til barnet som er valgt.
- Hverdagsplikter ligger under oppgavene. Trykk på en plikt for å endre navnet eller hvem den gjelder: ett barn eller alle barna.
- Mer har fire deler. Familien: familiens navn, de voksne og «Ved ukeslutt: send inn det som er huket av». Barna: startdato, hvem som betaler, påminnelse og emne for hvert barn, og bonusen under «Flere valg». Varsler: hvem som får varsler, standard påminnelse, «Send testvarsel», og de voksnes emner under «Avansert». Konto og personvern: kontoene, innloggingen, hvilke tjenester appen bruker, «Hva appen lagrer», lenken til personvernerklæringen, nedlasting av alt familien har i appen som JSON eller utbetalingene som CSV, og «Slett hele familien» nederst. Barnet ser «Dette vet appen om meg» nederst på Meg.
- Hvem som betaler én bestemt uke, ligger under Uker.

Trykk på «?» ved en overskrift for å se forklaringen.

Ikon: velg et av ikonene, eller «Auto». Med «Auto» gjetter appen ut fra navnet, for eksempel et badekar for «Vask badet» og en tallerken for oppvask. Finner den ingenting, blir det en stjerne. Et oppdrag barnet har foreslått, har alltid en lyspære.

Valggruppe: skriv samme gruppenavn på oppgavene barnet kan velge mellom, og hvor mange det skal velge. Tallet du lagrer, gjelder alle oppgavene i gruppen. La feltet stå tomt hvis oppgaven alltid skal med.

Et nytt barn starter med uken det er i nå. Setter du første dag i første uke tilbake i tid for å treffe samværet, lages ingen gamle uker.

## Navnet KryssAv

Appen het Fugleappen til og med 1.15.0. Fra 1.16.0 heter den KryssAv. Navnet står i fanen i nettleseren, under ikonet på hjemskjermen, øverst på innloggingssiden, i personvernerklæringen, i testvarselet og i navnet på filene som lastes ned. Maskoten heter fortsatt fuglen.

Navnene brukerne ikke ser, er også byttet, fordi ingen brukte appen ennå:

- Det som lagres på telefonen, heter `kryssav-v1`, `kryssav-familie`, `kryssav-barn`, `kryssav-rolle` og `kryssav-sett-utbetaling`. Det som var lagret under de gamle `fugl-`-navnene, blir ikke flyttet. Prøvedata og valgt familie og barn er derfor borte første gang 1.16.0 åpnes. Innloggingen blir stående, fordi Supabase lagrer den under sitt eget navn.
- Hurtigbufferen heter `kryssav-v…`. De gamle `fugl-v…`-cachene slettes.
- Oppsettet i `js/config.js` heter `window.KRYSSAV_CONFIG`.
- Eksportfilene har formatet `kryssav-eksport`.
- Nye emner i ntfy begynner med `kryssav-`. Emnene som allerede er lagret, virker som før.
- Workeren i `worker/wrangler.jsonc` heter `kryssav-paminnelse`.

Repoet het `fugl-arbeidsliste` til og med 1.18.0. Fra 1.18.1 heter det `kryssav`, se [Ny adresse](#ny-adresse). Databasen bruker fortsatt `fugl.` i noen interne innstillinger. Barnet Fugl har id-en `fugl`.

Dette må du endre selv:

1. Google Cloud: velg prosjektet øverst, åpne ☰ → APIs & Services → OAuth consent screen (i nyere utgaver Google Auth Platform) → Branding. Skriv «KryssAv» i App name, og trykk Save. Navnet står på Googles side der brukeren gir appen tilgang. Når brukeren velger konto, viser Google ofte Supabase-adressen (`…supabase.co`) i stedet.
2. Supabase → Authentication → Emails: står Fugleappen i emnet eller teksten i en av e-postene, bytt det til KryssAv.
3. Workeren `fugleappen-paminnelse` i Cloudflare virker som før, og navnet vises ingen steder. Vil du ha det nye navnet, åpne workeren → Settings. Kan navnet endres der, skriv `kryssav-paminnelse`, og lim inn `worker/remind.js` på nytt. Ellers lag en ny worker med stegene i [Start påminnelsen fra Cloudflare](#start-påminnelsen-fra-cloudflare). Den trenger et nytt token, fordi Cloudflare ikke viser det gamle. Når den nye har startet påminnelsen, slett den gamle workeren og det gamle tokenet. La aldri begge stå, for da starter påminnelsen to ganger.
4. På iPhone står det gamle navnet under ikonet til appen legges på Hjem-skjerm på nytt. Det må gjøres uansett, fordi adressen er ny fra 1.18.1. Se [Ny adresse](#ny-adresse).

## Ny adresse

Repoet het `nilsrle/fugl-arbeidsliste` til og med 1.18.0. Det heter nå `nilsrle/kryssav`, og appen ligger på https://nilsrle.github.io/kryssav/ . Den gamle adressen gir «404» fra GitHub, og den sender ikke videre. I nettleseren blir innloggingen og det som er lagret med, fordi begge adressene ligger under `nilsrle.github.io`. På iPhone har hver app på Hjem-skjerm sin egen lagring, så der må dere logge inn på nytt med koden fra e-posten. Varslene i ntfy virker som før, fordi emnene ikke er knyttet til adressen.

Dette må du gjøre én gang:

1. Supabase → Authentication → URL Configuration. Sett Site URL til `https://nilsrle.github.io/kryssav/`. Under Redirect URLs, legg til `https://nilsrle.github.io/kryssav/` og slett `https://nilsrle.github.io/fugl-arbeidsliste/`. Ellers sender Google-innloggingen og lenkene i e-posten til den gamle adressen. Koden i e-posten virker som før.
2. Hver telefon: slett ikonet på Hjem-skjerm, åpne https://nilsrle.github.io/kryssav/ og legg appen på Hjem-skjerm på nytt. Logg inn, og velg barn eller voksen igjen. Ikonet med den gamle adressen viser bare «404».
3. Cloudflare: workeren starter `nilsrle/kryssav` fra 1.18.1. Har du lagt inn `GITHUB_REPO` under Settings → Variables and Secrets, sett den til `nilsrle/kryssav` eller slett den. Lim så inn `worker/remind.js` på nytt, og trykk Deploy. Tokenet trenger ikke endres, fordi GitHub kjenner igjen repoet etter at det har fått nytt navn.
4. Google Cloud trenger ingen endring. Google sender tilbake til Supabase, ikke til appen.

Når appen flytter til kryssav.no, må punkt 1 og 2 gjøres én gang til.

## Utseende og logo

Fra 1.17.0 følger appen designprofilen i [docs/designprofil.md](docs/designprofil.md): petrol til knapper og avkrysning, oransje til små fremhevinger, krem bakgrunn, blekk til tekst, skriften DM Sans og logoen med fuglen som et kryss. Fuglen i appen er den samme som i logoen, med de samme antrekkene som før.

- Farger, skriftstørrelser, avstander og hjørner endres i `:root` øverst i `css/app.css`. Designprofilen har kontrasten for hver farge og sier hva mer som må endres sammen med dem.
- Det nye ikonet på hjemskjermen kommer på iPhone først når appen legges på Hjem-skjerm på nytt. På Android kan Chrome bytte det selv etter en stund.

## Flytte til Vercel eller Netlify

Siden har ingen absolutte stier, og byggesteget bare kopierer filer. Du kan koble det samme repoet til Vercel eller Netlify med byggekommandoen `node scripts/build-site.mjs _site` og publiseringsmappen `_site`. Publiser ikke rotmappen, for da kommer README, SQL og testene med.

Etterpå:

1. Sett den nye adressen som Site URL i Supabase.
2. Legg den nye adressen inn under Redirect URLs. Behold GitHub Pages-adressen til du er ferdig med flyttingen.
3. Google-klienten peker fortsatt bare på Supabase (`.../auth/v1/callback`). Den trenger ikke ny adresse.
4. Du kan skru av GitHub Pages-oppdraget hvis du ikke lenger vil publisere der. Påminnelses-oppdraget kan bli stående.

## Videre endringer

Les `AGENTS.md` før du endrer noe. Der står arkitektur, filkart, dataflyt og reglene agenten må følge. Lengre forklaring av skjema og lagring ligger i `docs/arkitektur.md`. Oppdater README, `docs/regler.md` og `CHANGELOG.md` i samme endring når oppførselen endres.

Siste kodegjennomgang står i [CODE_REVIEW.md](CODE_REVIEW.md), med funn og en handlingsplan. Forslag til ny funksjonalitet, med kilder, står i [docs/funksjonsforslag.md](docs/funksjonsforslag.md).
