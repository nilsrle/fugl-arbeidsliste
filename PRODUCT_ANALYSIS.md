# Produktanalyse og konkurrentanalyse: fugleappen

| | |
| --- | --- |
| Dato | 5. desember 2026 |
| Versjon | `main` på commit `3519f41` (1.5.0, «Flere familier» fase 2) |
| Grunnlag | Hele kodebasen, appen kjørt i prøvemodus i Chromium (390 × 844 px), om lag 30 nettsøk, ukelonn.no lest direkte, funnene i `CODE_REVIEW.md` |
| Status | Analyse og forslag, beskrevet slik appen var i 1.5.0. Tiltaksplanen er godkjent. Fase 1 er gjort i 1.6.0 (se `CHANGELOG.md`), også valget for automatisk innsending i P-10 etter at regelendringen ble godkjent. P-03 er gjort i 1.7.0: godkjenning i én transaksjon (`approve_week`), og forelderen sender bare det som er endret på uker og oppgaver (DATA-01). Første del av P-13 er også med: «Kopier beløp» og «Ubetalt i N dager». Resten av P-13 og P-12 er gjort i 1.8.0. «Åpne Vipps» kopierer beløpet og åpner Vipps, fordi Vipps ikke har en dokumentert lenke med mottaker og beløp for private overføringer. Den som betaler, får påminnelse etter 1 dag, ikke 3, etter brukerens valg. Sparemålet teller det som er tjent siden målet ble satt, også etter brukerens valg. Emoji på målet og en fast prosent som settes av, er ikke laget. Fra P-02 er nedlasting av familiens data og «Hva appen lagrer» med. I 1.11.0 kom resten av P-02 som ikke trenger nye avhengigheter: personvernerklæringen (`personvern.html`), sletting av et barn og av hele familien i appen, og en kort forklaring av appen på innloggingssiden. Fonter og supabase-js fra egen side, varsler uten navn og databehandleravtalene gjenstår. Fra P-15 har barnet fått «Det jeg har fått til». Ukesoppsummering som varsel til foreldrene gjenstår. I 1.9.0 ser barna ikke lenger emnene til de voksne, og databasen har grenser mot misbruk. P-04 er gjort i 1.10.0, uten QR: en familie kan opprettes i appen når det er slått på i Supabase, en forelder lager koder for et barn eller en voksen, et barn kan logge inn med kode uten e-post (Anonymous Sign-Ins), og den som er med i flere familier, kan bytte. Brukeren bestemte at alle som logger inn, kan opprette en familie, og at barnet kan bruke både kode og e-post. Kodegjennomgangen er gjort på nytt for 1.11.0 (`CODE_REVIEW.md`). Den peker på tre ting som må på plass før andre familier slipper til: påminnelsen kjøres for sjelden fra GitHub Actions (OPS-03), e-postkoden trenger trolig egen SMTP (OPS-04), og sletting kan ikke angres (DATA-03). I 1.12.0 kan en slettet familie hentes tilbake i sju dager, og telefonen laster ned alt før noe slettes. |

**Merking av påstander**

- **[V] Verifisert.** Sett direkte i koden, i appen eller på produsentens egen nettside.
- **[K] Kilde.** Hentet fra søkeresultater, App Store-oppføringer, anmeldelser og artikler. URL står oppgitt. Siden er ikke åpnet direkte, se kapittel 14.
- **[Vu] Vurdering.** Min egen faglige vurdering.

Tidsestimater gjelder én utvikler som kjenner kodebasen. 1 dag er en arbeidsdag.

---

## 1. Executive summary

Fugleappen er en liten, reklamefri PWA for ukentlige oppgaver mot kroner. Den er laget for én familie med delt bosted. Barnet er hos Mamma og Nils annenhver uke, og reglene for uken, pengene og godkjenningen følger den planen. Fase 1 og 2 av «flere familier» ligger i databasen. Fase 3, der nye familier kan starte selv, gjenstår.

### Hovedfunn

1. **Appen har en nisje som ingen konkurrent dekker godt: barn med to hjem.** [V] Hvert barn har sin egen ukeplan (startdato, lengde og avstand). Appen sier «Du er hos Mamma og Nils denne uken», sender påminnelse bare i uker barnet er der, og lar de voksne betale etter tur. Ukelønn, den største norske konkurrenten, skriver selv at delt omsorg i dag krever to separate familier og to barnebrukere, og at «saldoer og historikk ikke henger sammen» [V]. KidKarma har «Two-Home Sync» bak betalingsmur [K]. Ingen av dem regner ut hvilken uke barnet er hvor. I Norge har rundt 250 000 barn foreldre som ikke bor sammen, og 43 % av foreldre som har gått fra hverandre har delt bosted [K, SSB/NAV].
2. **«Anbud» er unikt.** [V/K] Barnet ser et problem, foreslår løsning og pris, og foreldrene godkjenner, gir motbud eller avslår. Ingen av de 15 produktene jeg har sett på, har forhandling. Revolut <18 lar barnet «be om» en utfordring [K], og Ukelønn lar foreldrene lage oppdrag [V]. Anbud trener initiativ, verdsetting og forhandling. Det er appens sterkeste pedagogiske særpreg.
3. **Grunnmuren er ikke klar for andre familier.** [V] Påminnelsen har aldri virket i produksjon (OPS-01 i `CODE_REVIEW.md`). En ny familie kan ikke opprette seg selv. Barn trenger e-post for å logge inn. Det finnes ingen personvernerklæring, sletting eller eksport. Dette er forutsetninger, ikke funksjoner.
4. **Hovedkonkurrenten er gratis og norsk.** [V] Ukelønn (CreatorsJourney AS) er gratis, uten reklame og abonnement, og oppgir 19 333 brukere og 9 197 familier. Appen har sparemål, ønskeliste, familietoppliste, maler, aldersforslag, invitasjon med QR-kode og roller som «Bonuspappa». Fugleappen vinner ikke på bredde. Den kan vinne på to hjem, en rettferdig uke og barnets eget initiativ.
5. **Engasjementet har lite å vokse på.** [Vu] Barnet får i dag uker på rad, fem antrekk til fuglen (det siste etter 15 uker) og et reir med mynter. Det mangler et mål barnet selv eier (sparemål), en historikk over hva det har fått til, og en personlig hilsen når foreldrene godkjenner. Feiringen ved godkjenning finnes, men vises bare hvis barnet åpner appen innen 18 timer. Konkurrenter som satser tungt på spill (Joon, Habitica), får kritikk for at barna går lei, og for at spillet tar over for vanen [K]. Anbefalingen er moderat, mestringsorientert spillmekanikk.

### Anbefalt posisjon [Vu]

**«Ukelønn for barn med to hjem, der barnet også kan foreslå jobber.»** Enkel, rettferdig, uten reklame, sporing eller bankbinding. Ikke konkurrer på debetkort, AI-chat eller familiekalender.

### De tre viktigste stegene [Vu]

1. **Gjør grunnmuren trygg.** Påminnelsen må virke, godkjenningen må være atomisk, og familier må få personvernside, sletting og eksport. Tiltakene står i handlingsplanen i `CODE_REVIEW.md`.
2. **Fase 3 med oppstart på under tre minutter.** Opprett familie, legg til barn med ukeplan, velg oppgaver fra maler, og logg barnet inn med kode eller QR i stedet for e-post.
3. **Tre funksjoner med stor verdi.** Sparemål per barn, en godkjenningsskjerm som er lett å forstå, og varsler som virker uten ntfy-appen.

### Score

| Område | Score | Kort begrunnelse |
| --- | ---: | --- |
| Funksjonalitet | 68 | Kjernen er komplett og dypere enn hos de fleste: kriterier, valggrupper, felles oppgaver, anbud, bonus og betaler på rundgang. Sparemål, historikk for barnet, bildebevis, maler og selvbetjent oppstart mangler. |
| Brukervennlighet | 60 | Barnet huker av med ett trykk og sender inn uken med ett trykk. Forelderen godkjenner med to. Godkjenn-skjermen er snudd (avkryssing betyr «send tilbake»), Mer-fanen er teknisk, og oppsettet krever en utvikler. |
| Visuelt design | 72 | Varm, sammenhengende og personlig, med en sjarmerende fugl. Hvit tekst på korall feiler kontrastkravet (2,66:1). Emoji-ikoner ser ulike ut på hver plattform. Overskriften har to fugler. |
| Mobilopplevelse | 68 | Laget for mobil, store trykkflater, bunnmeny og installérbar PWA. Virker ikke uten nett i skymodus. Varsler krever en egen app (ntfy). Finnes ikke i appbutikkene. |
| Brukerengasjement | 52 | Synlige kroner, konfetti, uker på rad og antrekk. Lite å strekke seg etter over tid, ingen feiring ved godkjenning, og påminnelsen virker ikke. |
| Innovasjon | 72 | Anbud med motbud og ukeplan for delt bosted finnes ikke hos konkurrentene. Felles oppgaver «først til mølla» og betaler på rundgang er gode, små oppfinnelser. |
| Personvern og sikkerhet | 58 | Sterk RLS, ingen reklame og ingen sporing. Ingen personvernerklæring, sletting eller eksport. ntfy-emner er offentlige og i klartekst. Tredjeparter som Google Fonts og esm.sh lastes uten avtale eller integritetssjekk. |
| Konkurransedyktighet | 42 | Kan ikke tas i bruk av nye familier i dag, og varsler virker ikke. Står mot en gratis norsk app med appbutikk, maler og QR-innlogging. Nisjen for to hjem er reell, men ikke bygget ut. |
| **Snitt** | **61** | Et sterkt produkt for én familie. Ennå ikke et konkurransedyktig produkt for mange. |

Kapittelet **Avslutning** nederst sier hva som skal til for å bli best i klassen.

---

## 2. Analyse av eksisterende applikasjon

### 2.1 Formål og målgruppe

- [V] Laget for én familie: Mamma og Nils (Nils er stefar) og barnet Fugl, som er hos dem annenhver uke fra fredag til fredag. Formålet er en tydelig avtale om ukens oppgaver, betalt per oppgave og godkjent av en voksen. Reglene står med brukerens ord i `docs/regler.md`.
- [V] Databasen støtter flere familier (`family_id` i alle tabeller, voksne og familienavn per familie). Fase 3, der familier kan opprette seg selv og barn kan logge inn med kode, gjenstår.
- [Vu] Den naturlige målgruppen fremover er familier med delt bosted eller bonusforeldre, med barn fra ca. 8 til 14 år. Barnet må kunne lese kriterier og skrive et anbud. Sekundært passer appen for alle familier som vil betale per oppgave med godkjenning.

### 2.2 Funksjonalitet

| Område | Hva finnes [V] | Hvor |
| --- | --- | --- |
| Ukeplan per barn | Startdato, lengde på oppholdet og avstand mellom uker. Ankomst- og avreisedag teller som «her». | Mer → Barna, `js/logic.js` |
| Oppgaver | Navn, beløp i kroner, punkter for «ferdig når», forklaring, bilde, ikon og rekkefølge. Samme navn flere ganger vises som (1/2) og (2/2). | Oppgaver |
| Valggrupper | «Velg 1 av 2» med et tall som gjelder hele gruppen | Rediger oppgave |
| Eget område | Fast oppgave som legges inn på nytt hver uke | Rediger oppgave |
| Felles oppgaver | Står hos alle barna. Barnet som huker av først, tar den. | Rediger oppgave |
| Hverdagsplikter | Daglig avkrysning uten penger | Oppgaver |
| Fullfør uke | Sender inn det som er huket av og stenger uken. Det som ikke er huket av, blir «ikke gjort». | Barnets Oppgaver |
| Godkjenning | Godkjenn alt som venter, eller send valgte tilbake med én beskjed | Godkjenn |
| Bonus | X kr når N oppgaver er godkjent samme uke, satt per barn | Mer → Barna |
| Betaler | Alltid én voksen eller etter tur, og kan overstyres for én uke | Uker, Mer |
| Lommebok | Til gode, tjent denne uken, denne måneden og totalt, og «Marker som betalt» | Meg, Penger |
| Uker på rad og fuglen | Hele uker på rad. Antrekk etter 1, 3, 6, 10 og 15 uker. Reiret fylles med mynter. | Meg |
| Egne oppdrag (anbud) | Anbud, motbud, avslag med beskjed, høyst 5 ventende og 1–10 000 kr | Oppdrag, Godkjenn |
| Påminnelse | Per barn: ukedag og klokkeslett, sendt med ntfy fra GitHub Actions | Meg, Mer |
| Varsler | ntfy til voksne og barn ved innsending, godkjenning og anbud | `js/notify.js` |
| Flere barn | Barnevelger for foreldre. Barnet ser bare sitt eget. | Øverst i foreldrevisningen |
| Innlogging | Google eller kode på e-post. Tilgang via en liste med e-postadresser. | Startskjerm |
| Prøvemodus | Alt lagres lokalt i nettleseren, og man kan bytte mellom barn og forelder | Uten Supabase |
| PWA | Manifest og service worker. Appen kan installeres. | `manifest.webmanifest`, `sw.js` |
| Hjelp | «?» ved hver seksjon forklarer reglene | Alle skjermer |

### 2.3 Roller og tilgangsstyring

- [V] Det er to roller, forelder og barn, lagret i `members` med `family_id`. Tilgangen styres i databasen med RLS og funksjoner (`is_parent`, `sees_child`, `my_child`). Barnet ser bare sine egne oppgaver, uker og penger. Foreldre ser alt i familien. Barnets handlinger går gjennom `child_action`, så barnet kan ikke endre beløp eller godkjenne selv.
- [V] Medlemskap gis med e-post på en liste (`allowed_emails`). Hvert barn trenger altså e-post eller en Google-konto.
- [Vu] Roller konkurrentene har, mangler. Ukelønn lar voksne velge familierolle, blant annet Bonuspappa, Bonusmamma, Bestemor og Omsorgsperson [V]. Fugleappen har ingen voksen med begrenset rett (for eksempel en besteforelder som bare kan gi oppdrag) og ingen lesetilgang for forelderen i det andre hjemmet. Alle voksne er likestilte foreldre.

### 2.4 Brukerreiser og navigasjon

Barnet har tre faner: Oppgaver, Oppdrag og Meg. Forelderen har fem: Oppgaver, Godkjenn, Penger, Uker og Mer. I tillegg kommer en barnevelger og knappen «Se Fugls side».

Antall trykk, målt i prøvemodus [V]:

| Reise | Trykk | Merknad |
| --- | ---: | --- |
| Barnet huker av en oppgave | 1 | Hele oppgaven hukes av. Punktene kan hukes av hver for seg under ▾. |
| Barnet sender inn uken | 1–2 | Knappen viser beløpet: «Fullfør uke · 150 kr». Er noe ikke gjort, kommer en bekreftelse. |
| Barnet gir et anbud | 6 | Fane, fire felt og Send anbud |
| Forelder godkjenner hele uken | 2 | Fanen Godkjenn og «Godkjenn det som venter» |
| Forelder sender én oppgave tilbake | 4 | Fane, avkryssing, beskjed og «Send valgte tilbake» |
| Forelder markerer betalt | 2 | Penger og «Marker som betalt» |
| Forelder legger til en oppgave | 4+ | Oppgaver, Legg til, skjema og Lagre |
| En ny familie kommer i gang | – | Ikke mulig i appen. Krever Supabase, SQL og en e-postliste (README, «Det du må gjøre selv»). |

[Vu] De daglige reisene er korte, og det er en styrke. Friksjonen ligger i oppstarten, varslene og godkjenningsskjermen. Se kapittel 7.

### 2.5 Design og visuell identitet

- [V] Varm palett med krem, fersken og korall (`#ff7455`) som hovedfarge. Avrundede kort med myk skygge. Overskrifter i Fredoka og brødtekst i Nunito fra Google Fonts. En gul fugl er maskot. Den hilser («Du er en fugl!»), skifter antrekk og lukker øynene fornøyd når uken er sendt. Hver oppgave har en emoji som ikon, og innsending gir konfetti.
- [Vu] Identiteten er mer personlig enn hos konkurrenter som bruker stjerner og mynter. Ukelønn har en fargesterk regnbuetopp, kvadratiske ikoner i farger, avatarer og grønne knapper [V, skjermbilder fra ukelonn.no]. Fugleappen er roligere og mykere. Fuglen er appens sterkeste kjennetegn, men brukes for lite. Den sier lite, reagerer lite og er stort sett pynt.

### 2.6 Teknologi og arkitektur

- [V] Statisk PWA med ES-moduler i ren JavaScript, uten byggesteg, på GitHub Pages. Supabase gir Postgres med RLS, Auth (Google og e-postkode) og Realtime. ntfy.sh sender varsler. GitHub Actions kjører påminnelsen med service role-nøkkelen. Det er 77 enhetstester og egne databasetester.
- [Vu] Stacken er billig å drive og lett å forstå. Den har tre svakheter som berører produktet. Lagringen sammenligner hele staten og sender hele rader, så en forelder kan overskrive barnets avhuking (DATA-01). Godkjenning skrives i flere steg (DATA-02). All historikk og alle bilder lastes ved hver start (PERF-01). Se `CODE_REVIEW.md`.

### 2.7 Mobiltilpasning og PWA

- [V] Laget for mobil først, med bunnmeny og store trykkflater. Manifest og service worker gjør appen installérbar.
- [V] I skymodus virker appen ikke uten nett (UX-01). Varsler krever ntfy-appen og et abonnement på et emne. Web Push brukes ikke.
- [Vu] Det finnes ingen modus for en delt enhet, for eksempel et nettbrett på kjøkkenet der barn uten egen telefon huker av med en kode.

### 2.8 Styrker

1. [V] **Rettferdige, skrevne regler.** Beløpet låses når oppgaven sendes inn. En stengt uke endres ikke. En felles oppgave er én jobb for ett barn. Reglene står i README og `docs/regler.md`.
2. [V] **Delt bosted er bygget inn** i ukeplan, påminnelse og betaler.
3. [V] **Anbud med motbud.** Finnes ikke hos konkurrentene jeg har sett på.
4. [V] **Punkter for «ferdig når»** per oppgave. Det gjør kvaliteten konkret og gir mindre diskusjon.
5. [V] **Betalte oppgaver og ubetalte hverdagsplikter er skilt.** Det er i tråd med rådet om ikke å betale for alt i hjemmet [K, UNSW].
6. [V] **Ingen reklame, analyseverktøy, sporing eller kjøp i appen.**
7. [V] **Barnet har litt styring:** egen rekkefølge, egen påminnelsestid og valg i valggrupper.
8. [V] **Tilgangen er testet i databasen** (RLS og databasetester).

### 2.9 Svakheter

1. [V] Ingen selvbetjent oppstart, og barn trenger e-post.
2. [V] Påminnelsen virker ikke i produksjon. ntfy er teknisk for vanlige foreldre: «Emne for Nils» og knappen «Lag» sier lite.
3. [V] På Godkjenn betyr avkryssing «send tilbake», mens hovedknappen godkjenner alt. Det er lett å misforstå. Forelderen ser ikke punktene eller noe bevis.
4. [V] Lite å strekke seg etter: ingen sparemål, og antrekkene tar slutt etter 15 uker.
5. [V] Barnet ser tall, men ingen historikk over hva det har gjort.
6. [V] Mer-fanen blander familie, barn, voksne, varsling og kontoer.
7. [V] Universell utforming: kontrast, fokus som forsvinner ved hver oppdatering, og statusmeldinger som ikke leses opp (A11Y-01 til 03).
8. [V] Appen blir tregere jo lenger den brukes, fordi all historikk lastes og bilder kopieres inn i hver uke.
9. [V] Navn og oppgaver fra én familie står som standard i koden (Fugl, Mamma og Nils, standardoppgavene). Det preger nye familier (CODE-01).
10. [V] Ingen hjelp til å faktisk betale. Forelderen må huske det selv.

### 2.10 Begrensninger

- [V] Bare norsk og bare kroner.
- [V] Uken er eneste tidsenhet. Det finnes ikke betalte daglige, månedlige eller «N ganger»-oppgaver, slik Ukelønn har [V].
- [V] Ukeplanen kan bare uttrykke «X dager hver Y. dag» fra en startdato. Vanlige samværsordninger som 2-2-5-5, annenhver helg med en ettermiddag midt i uken, eller unntak i ferier lar seg ikke legge inn.
- [V] En uke som slutter uten «Fullfør uke», gir 0 kr, også for det som er huket av. Det er en bevisst regel, men den blir hard når påminnelsen ikke virker.
- [V] Et barn kan ikke slettes, og en familie kan ikke slettes i appen.

### 2.11 Behov som dekkes og ikke dekkes

| Behov | Dekket? |
| --- | --- |
| Vite hva som skal gjøres denne uken | Ja |
| Vite hvilken uke jeg er her | Ja, for dette hjemmet |
| Være enige om hva «ferdig» betyr | Delvis. Punkter, men ikke bilde |
| Bli betalt rettferdig | Ja |
| Huske å betale | Delvis. Til gode vises, men ingen betalingshjelp |
| Bli minnet på | Nei i praksis (OPS-01) |
| Lære å spare mot noe | Nei |
| Ta initiativ og forhandle | Ja (anbud) |
| Henge sammen mellom to hjem | Nei. Bare ett hjem bruker appen |
| Barn uten egen telefon | Nei |
| Se fremgang over tid | Delvis. Liste over uker, ingen oversikt |
| Komme raskt i gang | Nei |

### 2.12 Personvern og sikkerhet

| Tema | Status | Merknad |
| --- | --- | --- |
| GDPR og barns personvern | Svak | [V] Ingen personvernerklæring, ingen barnevennlig forklaring og ingen behandlingsoversikt. Barn under 13 år kan ikke samtykke selv i Norge, og regjeringen har foreslått å heve grensen til 15 år [K]. Appen bør ikke bygge på barnets samtykke, men på avtalen med forelderen. |
| Dataminimering | God | [V] Fornavn, e-post, oppgaver, avkrysninger, beløp og anbudstekst. Ingen fødselsdato, adresse eller telefonnummer. Bilder av hjemmet kan inneholde mer enn nødvendig. |
| Foreldrekontroll | God | [V] Foreldre ser og styrer alt. Barnet kan ikke endre beløp eller godkjenne. |
| Alderstilpasset personvern | Mangler | [V] Ingen forklaring for barnet om hva som lagres og hvem som ser det. |
| Autentisering og tilgang | God med hull | [V] Google og e-postkode med PKCE. Tilgang via e-postliste. Hull: barn kunne lese de voksnes ntfy-emner (SEC-02, rettet i 1.9.0). |
| Isolering mellom familier | God med hull | [V] RLS per familie og testet. Hull: Realtime sender slettede nøkler til alle innloggede (SEC-01). |
| Sletting og eksport | Mangler | [V] Ingen sletting av familie, barn eller konto i appen. Ingen eksport. |
| Tredjeparter | Middels | [V] Supabase (data og innlogging), Google (innlogging og fonter), esm.sh (JavaScript-bibliotek uten integritetssjekk, SEC-03), ntfy.sh (varsler i klartekst på offentlige emner, SEC-07), GitHub (drift og logger, SEC-04). |
| Sporing og analyse | Ingen | [V] Ingen analyseverktøy, informasjonskapsler for reklame eller SDK-er. Det er et reelt fortrinn. |
| Privacy by Design | Delvis | [Vu] God tilgangsmodell, men varsler og fonter går til tredjeparter uten at det er nødvendig. |
| Security by Design | Delvis | [Vu] Sikkerheten ligger i databasen og er testet. CSP, versjonslåste avhengigheter og begrensning på registrering (CAPTCHA) mangler (SEC-05, SEC-08, CI-01). Grenser for størrelse og antall kom i 1.9.0. |

**Mulig personvernfortrinn** [Vu]: Ingen reklame, ingen sporing, ingen bank, data om barnet bare hos familien og en kort, ærlig personvernside på barnespråk. Ukelønn lover også reklamefrihet og GDPR [V], men App Store-oppføringen oppgir at identifikatorer og diagnosedata knyttes til brukeren [K]. Fugleappen kan gå lenger. Den kan vise barnet nøyaktig hva som er lagret, fjerne bilder automatisk etter godkjenning og sende varsler uten innhold.

---

## 3. Markedsanalyse

### 3.1 Segmenter

| Segment | Eksempler | Forretningsmodell |
| --- | --- | --- |
| Norske apper for ukelønn og oppgaver | Ukelønn (internasjonalt kalt «Allowance»), Kroni | Gratis med eier som finansierer den (Ukelønn), eller abonnement (Kroni) |
| Bankenes barneapper | Gimi (Nordea, Swedbank), Spink (SpareBank 1) | Gratis for bankens kunder. Binder familien til banken. |
| Internasjonale kort og banker for barn | Greenlight, BusyKid, Revolut <18, NatWest Rooster Money | Månedsavgift eller bankplan |
| Spill og belønning | Joon, S'moresUp, Homey, Raccoon Kids, Habitica, KidKarma | Gratisversjon med abonnement |
| Familieorganisering | Cozi (oppgaver fra april 2025), Skylight (veggskjerm) | Abonnement, eller maskinvare med abonnement |
| Samvær og to hjem | KidKarma Two-Home Sync, Chorsee, Children's Chore, 2Houses | Abonnement. 2Houses er et samværsverktøy, ikke en oppgaveapp. |
| Rutiner og nevrodivergens | Tiimo, Joon | Abonnement |

### 3.2 Trender

1. **Pengene flytter inn i banken.** [K] Gimi gir oppgaver, sparemål og leksjoner gratis til Nordea-kunder. Revolut <18 har «Challenges» med faste beløp. Greenlight og BusyKid har debetkort. En frittstående app må derfor være bedre på hverdagen og rettferdigheten enn banken. Den kan ikke konkurrere på penger.
2. **Abonnement og betalingsmur rundt belønningen.** [K] S'moresUp Premium, Skylight Plus, Rooster Money, KidKarma, Kroni og Joon låser viktige funksjoner bak abonnement. «Sticker shock» og avgifter går igjen i klagene på Joon og Greenlight.
3. **En gratis norsk aktør med stor base.** [V] Ukelønn er gratis, eies av CreatorsJourney AS og vurderer samarbeid med norske banker.
4. **Ulike grader av spill.** [K] Virtuelt kjæledyr (Joon), rollespill med gruppe (Habitica), mynter og butikk (Raccoon Kids, S'moresUp), uker på rad og app-ikoner i gull, sølv og bronse (Ukelønn). Leverandørene skriver selv at barn ofte mister interessen etter to–tre uker [K, GrowTide, egen reklame].
5. **Mange nye, små apper.** [K] I 2025–2026 har det kommet en rekke nye oppgaveapper (Kroni, Raccoon Kids, GrowTide, KidWins, MokoDo). Terskelen er lav, og mange ligner hverandre. Særpreget må være tydelig.
6. **Regulering.** [K] Den digitale samtykkealderen i Norge er 13 år (personopplysningsloven § 5). Justisdepartementet sendte i juli 2025 på høring et forslag om å heve den til 15. Jeg fant ikke om forslaget er vedtatt. Den britiske Children's Code (ICO) advarer mot «nudging» som utnytter barns psykologi, og anbefaler varsler og merker som ikke brukes overdrevent.
7. **Forskning.** [K] Det finnes lite solid forskning på betaling for husarbeid. En økonomiprofessor ved UNSW peker på at betaling kan fortrenge indre motivasjon, og anbefaler at grunnleggende plikter er ubetalte og at lommepenger holdes for seg. Selvbestemmelsesteorien (autonomi, mestring og tilhørighet) er det vanligste rammeverket. Studier av akkurat husarbeid er få.

### 3.3 Markedsstørrelse i Norge

- [K] Rundt 250 000 barn i alderen 0–17 år hadde i 2022 foreldre som ikke bor sammen. Det er omtrent ett av fire barn (NAV, basert på SSB).
- [K] 43 % av foreldre som har gått fra hverandre, har delt bosted for barna (SSB, undersøkelse fra 2020). Andelen var 8 % i 2002.
- [V] Ukelønn har 9 197 familier siden november 2022. Det gir et realistisk bilde av hvor mange en norsk app i denne kategorien kan nå på fire år. Hjelpesiden sier «over 6 000 norske familier». Ukelønns egne tall spriker altså.

[Vu] Et grovt overslag: 8–14 år er 7 av 18 årskull, altså rundt 95 000 barn med foreldre som ikke bor sammen. Med 43 % delt bosted er rundt 40 000 av dem halve tiden i hvert hjem. Resten har som regel samvær annenhver helg eller mer, og har også to hjem. Det er nok for en nisjeapp, men for lite til å bære et abonnement som eneste inntekt. Det passer en gratis app eller en app med en liten engangskostnad.

---

## 4. Konkurrentanalyse

Jeg har sett på 15 produkter i detalj og fem til kort. Ukelønn er lest direkte på produsentens sider [V]. Det andre bygger på søkeresultater med URL [K]. «Ikke funnet» betyr at søkene ikke ga svar, ikke at funksjonen mangler. Visuelt design er bare vurdert der jeg har sett skjermbilder.

### 4.1 Ukelønn / «Allowance» (Norge, CreatorsJourney AS)

- **Målgruppe:** Barn 6–15 år og foreldrene deres. Mest nyttig fra 6 til 10 år, ifølge produsenten [V].
- **Funksjoner:** [V] Oppdrag med tre belønningstyper (penger, aktiviteter, annet). Engangs-, ukentlige og månedlige oppdrag, og oppdrag som må gjøres et antall ganger. Maler («Velg en mal»: Husarbeid, Rydde/vaske, Mat, Kveldsstell). Daglige påminnelser. Uker på rad og familiestreak. Sparemål («Drømmene mine») med automatisk sparing av en valgt prosent. Ønskeliste. Familietoppliste og topplister mellom familier, som familier kan skjule seg fra. Ukentlig statusoversikt på e-post. Forslag og beløp etter alder (SIFO, Finans Norge). Invitasjon med kode, QR, e-post og SMS. Innlogging med magisk lenke, og QR for barn uten egen enhet. Familieroller som Bonuspappa og Bonusmamma. Konto slettes i appen. Data i Azure Europa.
- **Brukeropplevelse:** [V] «Kom i gang på 3 minutter»: last ned, opprett familie, legg til oppgaver. Fra maler går det raskt å lage oppdrag.
- **Visuelt design:** [V] Fargesterk regnbuetopp, kvadratiske ikoner i farger, avatarer, grønne knapper og en lommebok med kortdesign. Profesjonelt og lekent, men mer generisk enn fuglen.
- **Prismodell:** [V] Gratis. Ingen abonnement, kjøp i appen eller reklame. Eieren vurderer samarbeid med banker.
- **Styrker:** [Vu] Gratis, norsk, bred, i appbutikkene, rask oppstart og maler.
- **Svakheter:** [V] Delt omsorg løses med to separate familier og to barnebrukere, og «saldoer og historikk henger ikke sammen». Krever nett. Familietopplisten skaper sammenligning mellom søsken («Litt sunn søskenrivalisering har aldri skadet noen»).
- **Uklart:** [V] Sidene motsier seg selv. FAQ-en i wikien sier at man kan være med i flere familier og at Vipps åpnes med beløp og barnets nummer ferdig utfylt. Hjelpesiden sier at én bruker kan være med i én familie, og at Vipps-integrasjon «ikke ennå» finnes. Brukertallet er 19 333 brukere og 9 197 familier på forsiden, men «over 6 000 familier» på hjelpesiden.
- **Unikt:** [V] Aldersforslag og beløpstabell. Belønninger som ikke er penger. App-ikoner i gull, sølv og bronse ved familiestreak [K].
- **Tilbakemeldinger:** [V] ⭐ 4,41 i App Store (184 vurderinger), ifølge forsiden.
- **Vanlige klager:** Ikke funnet. Butikkanmeldelsene kunne ikke leses direkte.
- **Etterspurt:** [V] Flere familier for delt omsorg og besteforeldre. Produsenten ber om innspill til dette.
- **Kilder:** https://www.ukelonn.no/, https://www.ukelonn.no/priser, https://www.ukelonn.no/funksjoner, https://www.ukelonn.no/hjelp, https://www.ukelonn.no/wiki/, https://www.ukelonn.no/wiki/faq/general, https://www.ukelonn.no/vilkar, https://apps.apple.com/app/id6444419148

### 4.2 Kroni (Norge, Nilsen Konsult)

- **Målgruppe:** [K] Familier med barn 6–14 år.
- **Funksjoner:** [K] Oppgaver og ukelønn. Språk: engelsk, dansk, bokmål og svensk. Detaljer ellers ikke funnet.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Gratis med kjøp i appen. «Kroni Family» fra 49 til 399 kr, og livstid 1 199 kr.
- **Styrker:** [K] Laget i Norge, lover å være «GDPR-vennlig» og er nordisk fra start.
- **Svakheter:** [K] Ny, med for få vurderinger til å vise snitt. Betalt mot gratis Ukelønn.
- **Unikt, tilbakemeldinger, klager og etterspurt:** Ikke funnet.
- **Kilder:** https://apps.apple.com/no/app/kroni-allowance-chores/id6764500652, https://mwm.ai/apps/kroni-allowance-chores/6764500652

### 4.3 Gimi (Sverige, levert gjennom Nordea og Swedbank)

- **Målgruppe:** [K] Barn fra 7 år (Nordea) og foreldrene deres. Familien må være kunde i banken.
- **Funksjoner:** [K] Saldo på barnets konto, sparemål, lommepenger, husarbeid og oppgaver, utbetaling i mobilen, og over 40 leksjoner og quizer om økonomi. To apper, én for barnet og én for forelderen.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Gratis for Nordea-kunder. Ordinær pris 49 kr i måneden. Reklamefri, og barn kan ikke kjøpe i appen.
- **Styrker:** [K] Ekte penger på ekte konto. Pengeundervisning.
- **Svakheter:** [K] Krever konto i én bestemt bank. [Vu] Oppgavene er et tillegg til bankfunksjonene, ikke kjernen.
- **Unikt:** [K] Quizer og leksjoner om økonomi.
- **Tilbakemeldinger:** [K] ⭐ 4,3 i App Store. Ingen uavhengige norske anmeldelser funnet.
- **Klager og etterspurt:** Ikke funnet.
- **Kilder:** https://www.nordea.no/privat/vare-produkter/nettbank-og-mobilbank/gimi.html, https://www.nordea.com/no/nyheter/inngar-samarbeid-med-lommepenge-app-for-a-styrke-okonomisk-forstaelse-blant-unge, https://apps.apple.com/gb/app/gimi-pocket-money-app/id935778197, https://www.swedbank.se/privat/vara-kundpaket/barn-och-ungdomar/gimi.html

### 4.4 Spink (SpareBank 1)

- **Målgruppe:** [K] Barn fra 6 år med konto i SpareBank 1. Aktiveres med forelderens BankID.
- **Funksjoner:** [K] Saldo og forbruk, betaling til venner som forelderen godkjenner, oppsummering per uke og måned, be foreldrene om penger, og sparemål. Jeg fant ingen bekreftelse på oppgaver eller fast ukelønn.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] En del av bankens tilbud.
- **Styrker:** [K] Ekte betalinger med foreldrekontroll.
- **Svakheter:** [K] Bundet til én bank. Ikke et oppgaveverktøy.
- **Kilder:** https://apps.apple.com/us/app/-/id1211122525, https://www.bytt.no/artikler/forbruker/a-zkjy/bankkort-og-vipps-til-barn-her-er-aldersgrensene-kravene-og-foreldrekontrollen-du-ma-kunne

### 4.5 Revolut <18 (Europa)

- **Målgruppe:** [K] Barn 6–17 år. Forelderen må ha Revolut.
- **Funksjoner:** [K] «Challenges» (oppgaver) med beløp, som engangs eller gjentatt daglig, ukentlig eller månedlig. Barnet kan be om en utfordring, og forelderen godkjenner. Fast lommepenger som trekkes automatisk.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Avhenger av forelderens plan.
- **Styrker:** [K] Penger, oppgaver og betaling i én app.
- **Svakheter:** [Vu] Krever en bestemt bank. Oppgavene er en liten del av appen.
- **Unikt:** [K] Barnet kan foreslå en utfordring. Det er det nærmeste jeg fant anbud, men uten forhandling.
- **Kilder:** https://help.revolut.com/en-AU/help/profile-and-plan/revolut-junior/revolut-junior-for-parents/revolut-18-challenges/, https://www.revolut.com/revolut-under-18-benefits-parents-and-guardians

### 4.6 Greenlight (USA)

- **Målgruppe:** [K] Familier i USA med barn og tenåringer.
- **Funksjoner:** [K] Debetkort, oppgaver, lommepenger, sparing og investering.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Fra 5,99 dollar i måneden, opptil fem kort. Eget kortbilde 9,99 dollar. Nytt kort 3,50 dollar.
- **Styrker:** [K] Barneappen får stort sett gode vurderinger.
- **Svakheter:** [K] Månedsavgift uansett plan. Mange klager på svindel og tvister. Treg kundeservice. BBB-vurdering B.
- **Tilbakemeldinger:** [K] Trustpilot 3,5 av 5 (rundt 5 850 anmeldelser).
- **Klager:** [K] Avgifter, kort som blir avvist, oppfølging av svindel og vanskelig oppsigelse.
- **Kilder:** https://www.trustpilot.com/review/greenlight.com, https://www.finder.com/kids-banking/greenlight, https://creditdonkey.com/greenlight-review.html, https://greenlight.com/best-chore-apps-for-families

### 4.7 BusyKid (USA)

- **Målgruppe:** [K] Barn 5–17 år, opptil 7 barn per familie.
- **Funksjoner:** [K] Oppgaver mot lønn og forhåndsbetalt Visa-kort.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Rundt 48 dollar i året ifølge nyere kilder. Eldre kilder oppgir 12 til 39,99 dollar, og 1 dollar per overføring.
- **Tilbakemeldinger:** [K] Macworld-anmeldelsen er fra 2017 og utdatert.
- **Klager og etterspurt:** Ikke funnet i nye kilder.
- **Kilder:** https://www.finder.com/kids-banking/chores-and-allowance-apps, https://www.creditdonkey.com/busykid-review.html, https://www.macworld.com/article/3212254/busykid-review.html

### 4.8 Joon (USA)

- **Målgruppe:** [K] Barn 6–12 år, særlig barn med ADHD.
- **Funksjoner:** [K] Forelderen gir oppgaver i en egen foreldreapp. Barnet gjør dem og får mynter til å stelle et virtuelt kjæledyr («Doter») i et eget spill. Ingen ukelønn.
- **Brukeropplevelse:** [K] Sterk motivasjon i starten.
- **Visuelt design:** Ikke vurdert.
- **Prismodell:** [K] 12,99 dollar i måneden eller 89,99 dollar i året, med sju dagers prøvetid.
- **Styrker:** [K] Choosing Therapy gir 4,5 av 5 og anbefaler den for barn med ADHD.
- **Svakheter og klager:** [K] Prisen («sticker shock»), trekk etter oppsigelse, og at barna går lei over tid.
- **Unikt:** [K] Kjæledyr som må stelles.
- **Kilder:** https://apps.apple.com/app/id1482225056, https://www.choosingtherapy.com/joon-app-review/, https://neurolaunch.com/joon-app-review/, https://neurolaunch.com/joon-app-price/

### 4.9 S'moresUp (USA)

- **Målgruppe:** [K] Familier med barn fra 6 år.
- **Funksjoner:** [K] Oppgaver og kalender sammen, belønninger og lommepenger. Automatisk fordeling og godkjenning av belønning er Premium.
- **Brukeropplevelse:** [K] Common Sense Media kaller den en «convenient chore and calendar combo».
- **Visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Gratis med Premium til 4,99 dollar i måneden eller 49,99 dollar i året ifølge App Store. Andre kilder oppgir 7,99 dollar i måneden.
- **Tilbakemeldinger:** [K] ⭐ 4,2 i App Store (865 vurderinger).
- **Svakheter:** [K] Sentrale funksjoner ligger bak betalingsmur.
- **Kilder:** https://www.commonsensemedia.org/app-reviews/smoresup-best-chores-app, https://apps.apple.com/us/app/id1287367596, https://smoresup.zendesk.com/hc/en-us/articles/360052790033-S-moresUp-Subscription-Plans-and-Options

### 4.10 Homey (USA)

- **Målgruppe:** [K] Familier med barn fra 6 år.
- **Funksjoner:** [K] Oppgaver og lommepenger, krukker for å bruke, spare og gi bort, og kobling til bank.
- **Brukeropplevelse:** [K] Common Sense Media: «jam-packed with features, but also some bugs».
- **Visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Gratis, eller 4,99 dollar i måneden og 49,99 dollar i året for ubegrenset antall familiemedlemmer.
- **Svakheter:** [K] Feil.
- **Kilder:** https://www.commonsensemedia.org/app-reviews/homey-chores-and-allowance, https://apps.apple.com/us/app/id1033286805

### 4.11 KidKarma (internasjonal)

- **Målgruppe:** [K] Barn fra 2 år til tenåringer. Familier med to hjem trekkes frem.
- **Funksjoner:** [K] Poeng og belønninger, rutiner, uker på rad, og «Co-parent sync» der begge foreldrene ser de samme oppgavene, rekkene og avkrysningene.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Gratis for ett barn. Ubegrensede barn, rutiner, rekker, synkronisering mellom foreldre og avanserte belønninger koster. Prisen ble ikke funnet.
- **Styrker:** [K] Den eneste store appen jeg fant med en egen funksjon for to hjem.
- **Svakheter:** [Vu] Synkroniserer to voksne, men modellerer ikke hvilken uke barnet bor hvor. To hjem er en betalt tilleggsfunksjon.
- **Kilder:** https://apps.apple.com/us/app/id1535173748, https://kidkarma-app.pages.dev/blog/top-co-parenting-apps/ (produsentens egen blogg)

### 4.12 Raccoon Kids (internasjonal, på bokmål)

- **Målgruppe:** [K] Familier med yngre barn.
- **Funksjoner:** [K] Barnet huker av og kan ta bilde som bevis. Forelderen godkjenner hvor som helst. Mynter kan byttes i en butikk som foreldrene fyller, for eksempel filmkveld for 50 mynter.
- **Brukeropplevelse og visuelt design:** Ikke vurdert.
- **Prismodell:** [K] Gratis med kjøp i appen. Rundt 7,99 dollar i måneden. Årspris og livstid oppgis ulikt (49,99 dollar i året og 79,99 dollar for livstid).
- **Unikt:** [K] Bildebevis og belønningsbutikk.
- **Kilder:** https://apps.apple.com/app/id6753752179, https://chatgate.ai/post/raccoon-kids

### 4.13 NatWest Rooster Money (Storbritannia)

- **Målgruppe:** [K] Familier i Storbritannia. Bare britiske kunder siden 31. juli 2023.
- **Funksjoner:** [K] Gratis virtuell saldo og klistremerketavle. Oppgaver, gjentatte ukentlig eller månedlig, er i den betalte planen. Barnet melder fra og forelderen godkjenner. «Open market chores» er oppgaver som ligger åpne for den som vil ta dem.
- **Prismodell:** [K] Gratis sporing, eller Rooster Card for 1,99 pund i måneden og 19,99 pund i året.
- **Kilder:** https://www.roostermoney.com/pricing, https://www.roostermoney.com/feature/chore-app/, https://support.roostermoney.com/en/articles/6292430-how-does-natwest-rooster-money-work, https://www.finder.com/uk/roostermoney-review

### 4.14 Cozi (familieorganisering)

- **Funksjoner:** [K] Familiekalender og lister. «Cozi Chores» kom i april 2025 under Lister og lar familien fordele gjentatte oppgaver per person.
- **Prismodell:** [K] Gratis med reklame. Gold rundt 39 dollar i året. Max med AI-verktøy 79 dollar i året.
- **Svakheter:** [Vu] Ingen belønning eller penger knyttet til oppgavene ble funnet.
- **Kilder:** https://cozi.com/?p=40227, https://apps.apple.com/app/id407108860

### 4.15 Skylight (veggskjerm)

- **Funksjoner:** [K] Berøringsskjerm med kalender, oppgavetavle og lister. Stjerner og belønninger krever Calendar Plus.
- **Prismodell:** [K] Skjerm fra rundt 160 dollar (10″) til 600 dollar (27″). Plus 39 eller 79 dollar i året, kildene er uenige.
- **Klager:** [K] Pris, og at belønningen ligger bak abonnement. Belønningen er bare stjerner, ikke penger.
- **Unikt:** [K] Én felles skjerm i hjemmet, så barn trenger ikke egen telefon.
- **Kilder:** https://greenlight.com/learning-center/reviews/skylight-calendar-review, https://reviewed.com/parenting/content/skylight-calendar-review-perfect-busy-families, https://myskylight.com/how-to-manage-chores-and-family-tasks-with-skylight-calendar

### 4.16 Kort om andre

- **Habitica** [K]: Gjøremål som rollespill. Common Sense Media anbefaler den fra 13 år. En felles gruppe der én glemt oppgave skader alle, gir sosialt press. Kjøp i appen. https://www.commonsensemedia.org/app-reviews/habitica-gamified-task-manager, https://screenwiseapp.com/guides/gamifying-chores-making-daily-tasks-fun
- **Tiimo** [K]: Visuell dagsplan for ADHD og autisme. Begrenset gratisplan, Pro rundt 12 dollar i måneden og familieplan til rundt 120 dollar i året. Klager på rotete dagsvisning og feil. https://apps.apple.com/no/app/id1480220328?l=no, https://neurolaunch.com/tiimo-review/
- **Chorsee** [K]: Oppgaver og lommepenger med annenhver uke og barnemodus. https://apps.apple.com/app/id1611068600
- **Children's Chore** [K]: Kalender for uke på, uke av. URL ikke bevart fra søket.
- **2Houses** [K]: Samværsverktøy for to hjem fra rundt 170 dollar i året, ikke en oppgaveapp. https://www.sheknows.com/parenting/articles/2004742/best-co-parenting-apps/
- **OurHome** [K]: Et tidligere søk tydet på at appen er forlatt (siste oppdatering oktober 2022). Det kunne ikke bekreftes på nytt.

### 4.17 Mønstre på tvers

- [K] **Klagene går igjen:** pris og abonnement, at belønningen ligger bak betalingsmur, at barna går lei etter noen uker, at appene er laget for voksne, og at foreldrene glemmer å betale.
- [K] **«Allowance apps were really just debit cards with a chore list bolted on»**, skriver en produsent på Product Hunt (HabitHero). Oppgavene er ofte et tillegg til et betalingsprodukt.
- [Vu] **Ingen av dem behandler rettferdighet som et eget tema.** Hva skjer med en oppgave som ble glemt? Hva hvis et søsken tok den? Hvilket beløp gjelder hvis det endres? Fugleappen har skrevne svar på alle disse.
- [Vu] **Ingen av dem lar barnet definere en jobb og forhandle prisen.**

---

## 5. Funksjonell sammenligningsmatrise

✅ = ja, ◐ = delvis, ❌ = nei, ? = ikke funnet. Fugleappen og Ukelønn er verifisert [V]. De andre bygger på kildene i kapittel 4 [K].

| Funksjon | Fugleappen | Ukelønn | Kroni | Gimi | Revolut <18 | Greenlight | Joon | S'moresUp | KidKarma | Raccoon Kids | Skylight |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| Gjentakende oppgaver | ✅ ukentlig | ✅ engangs, uke, måned, N ganger | ? | ? | ✅ | ? | ? | ? | ✅ rutiner | ? | ? |
| Ukentlig planlegging med frist | ✅ | ◐ | ? | ? | ◐ | ? | ? | ◐ kalender | ? | ? | ◐ kalender |
| Oppgaver per barn | ✅ | ✅ | ? | ✅ | ✅ | ? | ✅ | ? | ✅ | ? | ✅ |
| Foreldregodkjenning | ✅ | ✅ | ? | ? | ✅ | ? | ? | ◐ Premium | ? | ✅ | ? |
| Belønning som ikke er penger | ◐ antrekk og reir | ✅ aktiviteter, annet | ? | ? | ❌ | ? | ✅ kjæledyr | ✅ | ✅ | ✅ butikk | ◐ stjerner, Plus |
| Poeng eller ukepenger i kroner | ✅ kr | ✅ kr | ✅ | ✅ ekte penger | ✅ ekte penger | ✅ ekte penger | ❌ | ✅ | ? | ◐ mynter | ❌ |
| Prestasjoner og milepæler | ◐ 5 antrekk | ✅ | ? | ? | ? | ? | ✅ | ? | ? | ? | ? |
| Streaks | ✅ hele uker | ✅ og familiestreak | ? | ? | ? | ? | ? | ? | ✅ | ? | ? |
| Varsler og påminnelser | ◐ ntfy, virker ikke i prod | ✅ push, daglig, e-post | ? | ? | ? | ? | ? | ? | ? | ? | ? |
| Familieadministrasjon | ◐ e-postliste | ✅ kode, QR, roller | ? | ✅ to apper | ◐ | ✅ | ✅ foreldreapp | ✅ | ✅ | ? | ✅ |
| Statistikk og historikk | ◐ uker og utbetalinger | ✅ transaksjoner, e-post | ? | ✅ | ✅ | ✅ | ? | ? | ? | ? | ? |
| Personalisering | ◐ ikon og bilde per oppgave | ✅ avatarer, kortdesign | ? | ? | ? | ◐ kortbilde, betalt | ✅ | ? | ? | ? | ✅ |
| Avatarer og karakterer | ◐ én felles fugl | ✅ avatarer | ? | ? | ? | ? | ✅ kjæledyr | ? | ? | ? | ? |
| Motiverende visuelle elementer | ✅ fremdrift, konfetti, reir | ✅ sparemål, streaks | ? | ✅ sparemål | ? | ? | ✅ | ? | ? | ? | ✅ |
| Tilpasset alder | ❌ | ✅ forslag per alder | ◐ 6–14 | ◐ leksjoner | ◐ 6–17 | ◐ | ◐ 6–12 | ? | ✅ 2 år–tenåring | ? | ❌ |
| Deling av oppgaver mellom søsken | ✅ felles, først til mølla | ✅ delte oppgaver | ? | ? | ? | ? | ? | ? | ? | ? | ✅ |
| Offline | ◐ bare i prøvemodus | ❌ krever nett | ? | ? | ? | ? | ? | ? | ? | ? | ◐ |
| Installasjon som mobilapp | ◐ PWA, ikke i butikk | ✅ iOS, Android | ✅ iOS | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ skjerm og app |
| Personvern og sikkerhet | ◐ RLS, ingen sporing, ingen erklæring | ✅ erklæring, sletting, Azure Europa | ◐ «GDPR-vennlig» | ✅ bank | ✅ bank | ◐ klager om svindel | ? | ? | ? | ? | ? |
| **Barnet foreslår jobb og pris** | ✅ anbud og motbud | ❌ | ? | ❌ | ◐ be om oppgave | ? | ❌ | ? | ? | ? | ❌ |
| **Ukeplan for delt bosted** | ✅ per barn | ◐ to familier, ikke koblet | ? | ❌ | ❌ | ❌ | ❌ | ❌ | ◐ to voksne synkronisert | ? | ❌ |
| Sparemål | ❌ | ✅ automatisk prosent | ? | ✅ | ✅ | ✅ | ❌ | ? | ? | ◐ spare mynter | ❌ |
| Bildebevis | ❌ | ? | ? | ? | ? | ? | ? | ? | ? | ✅ | ? |
| Ekte betaling | ❌ | ◐ Vipps, uklart | ? | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Pris | Gratis, egen drift | Gratis | 49–399 kr, livstid 1 199 kr | Gratis for Nordea-kunder | Del av planen | Fra 5,99 $/mnd | 12,99 $/mnd | Gratis og 4,99 $/mnd | Gratis og betalt | Gratis og ca. 7,99 $/mnd | Skjerm og Plus |

### 5.1 Det fugleappen mangler som konkurrentene har

1. Selvbetjent oppstart med invitasjonskode og QR (Ukelønn).
2. Innlogging for barn uten e-post (Ukelønn med QR og magisk lenke).
3. Maler og forslag etter alder (Ukelønn).
4. Sparemål, gjerne med automatisk sparing (Ukelønn, Gimi, Spink, Revolut, Greenlight).
5. Varsler som virker uten en egen app (alle med native app).
6. Belønninger som ikke er penger, som aktiviteter og privilegier (Ukelønn, Raccoon Kids, S'moresUp).
7. Bildebevis (Raccoon Kids).
8. Historikk og ukentlig oppsummering for foreldre (Ukelønn på e-post, Spink).
9. Oppgaver med annen takt enn uke (Ukelønn, Revolut).
10. Sletting av konto i appen og personvernerklæring (Ukelønn).
11. Plass i appbutikkene.

### 5.2 Der fugleappen allerede er bedre

1. **Delt bosted:** ukeplan per barn, påminnelse bare i uker barnet er her, og betaler etter tur.
2. **Anbud** med motbud og avslag med begrunnelse.
3. **Punkter for «ferdig når»** som barnet huker av ett for ett.
4. **Skrevne regler for rettferdighet:** låst beløp, stengt uke, felles oppgave og hva som skjer når listen endres.
5. **Ubetalte hverdagsplikter skilt fra betalte oppgaver.**
6. **Ingen sammenligning mellom søsken.** Barna ser ikke hverandres tall.
7. **Ingen reklame, sporing eller bankbinding**, og ingen funksjoner bak betalingsmur.

---

## 6. SWOT-analyse

| Styrker (internt) | Svakheter (internt) |
| --- | --- |
| Ukeplan for delt bosted per barn [V] | Ingen selvbetjent oppstart, og barn trenger e-post [V] |
| Anbud med motbud, som ingen andre har [V/K] | Påminnelsen virker ikke i produksjon (OPS-01) [V] |
| Skrevne, rettferdige regler og punkter for «ferdig» [V] | Varsler krever ntfy-appen og tekniske emner [V] |
| Ubetalte plikter skilt fra betalte oppgaver [V] | Ingen sparemål, lite progresjon over tid [V] |
| Ingen reklame, sporing eller betalingsmur [V] | Ingen personvernerklæring, sletting eller eksport [V] |
| Testet tilgangskontroll i databasen [V] | Brudd på kontrast og fokus (A11Y-01, A11Y-02) [V] |
| Varm identitet med en egen maskot [V] | Ikke i appbutikkene. Ikke offline i skymodus [V] |
| Billig drift uten byggesteg [V] | Én utvikler. Standardverdier fra én familie i koden [V] |

| Muligheter (eksternt) | Trusler (eksternt) |
| --- | --- |
| Rundt 250 000 barn har foreldre som ikke bor sammen [K] | Ukelønn «vurderer seriøst» flere familier per bruker [V] |
| Ukelønn sier selv at delt omsorg ikke er løst [V] | Bankene legger oppgaver inn i sine barneapper (Gimi) [K] |
| Mange er lei av abonnement og betalingsmur [K] | Mange nye småapper gjør det vanskelig å bli sett [K] |
| Krav om personvern for barn øker (forslag om 15 år, ICO-koden) [K] | Høyere samtykkealder kan kreve mer av innloggingen [K] |
| Bonusfamilier er en voksende og lite betjent gruppe [Vu] | iOS begrenser Web Push til installerte PWA-er [Vu] |
| Samarbeid med familievernkontor eller organisasjoner for delte familier [Vu] | Avhengighet av gratisnivåer og planlagte GitHub-jobber [V] |

[Vu] **Strategisk lesning:** Bruk styrkene (delt bosted, anbud og rettferdige regler) mot muligheten (to hjem er ikke løst) før Ukelønn løser det. Svakhetene i grunnmuren må rettes først. Ellers vil de første familiene utenfor piloten møte en app som ikke minner barnet på noe og ikke kan slettes.

---

## 7. UX- og designvurdering

Vurderingen bygger på appen kjørt i prøvemodus på en skjerm på 390 × 844 px, med alle faner for barn og forelder og en hel uke fra avhuking til godkjenning [V], i tillegg til koden.

### 7.1 Barnets perspektiv

| Tema | Funn |
| --- | --- |
| Førsteinntrykk | [V] Varmt og personlig. «Hei, Fugl» og en fugl som hilser. Toppen har to fugler (logo og maskot) rett ved siden av hverandre. I prøvemodus tar det gule banneret omtrent 15 % av skjermen. |
| Onboarding | [V] Ingen for barnet. Det må logge inn med Google eller e-postkode og forstå «Fullfør uke» ved å lese hjelpetekst eller bekreftelsen. |
| Navigasjon | [V] Tre faner med klare navn. Oppdrag åpner rett på et skjema («Nytt anbud») uten eksempler. |
| Visuell identitet | [V] Sammenhengende og vennlig. |
| Farge og typografi | [V] Fredoka og Nunito er lettleste. Hvit tekst på korall (`#ff7455`) har kontrast 2,66:1 og feiler WCAG AA, også for stor tekst. Det gjelder «Fullfør uke» og «Hurra». Pillen «Venter» er rosa og rød, og rødt leses som en feil. Teksten under fuglen på Meg er liten. |
| Informasjonsstruktur | [V] Oppgaver er tydelig: uke, fremdrift og liste. Meg blander lommebok, uker på rad, fugl, bonus, hjelp og påminnelse. |
| Antall trykk | [V] Ett per oppgave og ett for å sende inn. Svært godt. |
| Brukervennlighet | [V] Kjernen er enkel. Punktene ligger bak ▾, og det er greit. |
| Mobil | [V] God. Store trykkflater og bunnmeny. |
| Universell utforming | [V] Fokus forsvinner ved hver oppdatering, så skjermleser og tastatur hopper til toppen (A11Y-01). Statusmeldinger leses ikke opp (A11Y-03). |
| Alderstilpasning | [Vu] Passer 8–14 år. Barn på 6–7 år kan ikke lese punktene, og det finnes ingen bilder eller lyd i stedet. En 14-åring kan synes fuglen er barnslig, og det finnes ingen roligere modus. |
| Tilbakemelding | [V] Konfetti og «Sendt! En forelder ser på det nå.» ved innsending. Når foreldrene godkjenner, viser appen «Godkjent! Du fikk X kr.» med konfetti, men bare hvis barnet åpner appen innen 18 timer, og bare i skyen, ikke i prøvemodus. Åpner barnet appen senere, skjer ingenting. Det finnes ingen personlig hilsen fra forelderen. Barnet får i tillegg et ntfy-varsel, hvis det er satt opp. *(Rettet 5. desember 2026. Første versjon sa at ingenting skjer i appen ved godkjenning. Det var feil.)* |
| Motivasjon og mestring | [V] Kroner står på hver oppgave og på knappen («Fullfør uke · 150 kr»). Det er konkret. Uker på rad og antrekk gir langsiktighet, men «0 uker på rad, ingen hel uke» og «tomt reir» møter barnet første dag. |
| Intuitivt uten opplæring | [Vu] For det meste. To ting må læres: at uken stenges ved innsending, og at det som er huket av, gir 0 kr hvis uken går ut uten innsending. |

### 7.2 Foreldrenes perspektiv

| Tema | Funn |
| --- | --- |
| Førsteinntrykk | [V] Toppen har fem linjer før innholdet: «Forelder», familienavn, innloggingsstatus, «Se Fugls side» og hvor barnet er denne uken. |
| Onboarding | [V] Krever Supabase, SQL, GitHub Pages, hemmeligheter i GitHub og ntfy (README, «Det du må gjøre selv»). Umulig for vanlige foreldre i dag. |
| Navigasjon | [V] Fem faner. Penger og Uker overlapper delvis. Mer rommer barn, familie, voksne, varsling og kontoer. |
| Oppgavelisten | [V] Hver rad har ↑, ↓ og «En gang til». Det gir mye støy. Redigering skjer ved å trykke på raden, og det er ikke synlig. |
| Godkjenn | [V] Avkryssing betyr «send tilbake», og hovedknappen godkjenner alt som venter. Teksten forklarer det, men må leses. Én beskjed gjelder alle valgte oppgaver. Forelderen ser ikke punktene barnet huket av. |
| Penger | [V] Til gode, tjent, venter på godkjenning, og utbetalinger med «Marker som betalt». Ingen hjelp til å betale. |
| Mer | [V] Ord som «Emne for Nils», «Lag» og «Standard påminnelse» krever forklaring. |
| Antall trykk | [V] Godkjenne en uke tar 2 trykk, og det er svært godt. Å sende én oppgave tilbake tar 4. En ny oppgave tar 4 eller flere. |
| Flere barn | [V] Én barnevelger. Ingen oversikt over alle barna på én skjerm. |
| Universell utforming | [V] Samme funn som for barnet. |

### 7.3 Friksjon i sentrale brukerreiser

| # | Friksjon | Reise | Alvor |
| --- | --- | --- | --- |
| F1 | En ny familie kan ikke starte selv | Oppstart | Blokkerende |
| F2 | Barnet trenger e-post eller Google-konto | Oppstart for barnet | Blokkerende for yngre barn |
| F3 | Varsler krever ntfy-appen og et emne. Påminnelsen virker ikke i produksjon. | Daglig bruk | Høy |
| F4 | Godkjenn-skjermen er snudd: avkryssing betyr «send tilbake» | Godkjenning | Høy |
| F5 | Det som er huket av, gir 0 kr hvis uken går ut uten innsending | Ukeslutt | Høy, særlig uten påminnelse |
| F6 | ↑, ↓ og «En gang til» på hver rad i forelderens liste | Vedlikehold | Middels |
| F7 | Ingen hjelp til å betale etter godkjenning | Utbetaling | Middels |
| F8 | Barnet merker ikke at uken er godkjent hvis det åpner appen mer enn 18 timer senere, og får ingen personlig hilsen | Etter godkjenning | Middels |
| F9 | Mer-fanen er teknisk og lang | Oppsett | Middels |
| F10 | Fokus forsvinner ved hver oppdatering | Alle, med skjermleser eller tastatur | Middels |

### 7.4 Konkrete designforbedringer

| # | Skjerm | Endring |
| --- | --- | --- |
| D1 | Barnets Oppgaver, toppen | Fjern den ene fuglen. La fremdriften vise kroner: «150 av 370 kr · 2 av 7 gjort», og la linjen fylles med små mynter. |
| D2 | Barnets oppgaverad | La «Venter» være gul eller blå, ikke rød. Rødt bør bare brukes for «Send tilbake» og «Ikke gjort». |
| D3 | Fullfør uke | Når noe gjenstår, skal knappen si «Send inn 2 av 7 · 150 kr», og en linje over knappen skal si «5 oppgaver blir stengt». Vis fristen: «3 dager igjen» eller «Siste dag i dag». |
| D4 | Meg | Ny rekkefølge: fuglen og neste antrekk, sparemål (nytt), lommebok og påminnelse. Bytt «0 uker på rad, ingen hel uke» med «Første hele uke gir fuglen en sløyfe». Skriv hva reiret betyr. |
| D5 | Oppdrag | Vis tre eksempler før skjemaet («Noe er ødelagt», «Noe er skittent», «Noe kan bli bedre»), og en liste over egne anbud med status. |
| D6 | Godkjenn | Hver rad er godkjent som standard. «Send tilbake» står på raden og åpner et felt for beskjed til akkurat den oppgaven. Vis punktene barnet huket av, og bildet hvis det finnes. Knappen sier «Godkjenn 7 · 370 kr». Etterpå vises «Nils betaler 370 kr» med «Marker som betalt». |
| D7 | Forelderens Oppgaver | Fjern ↑, ↓ og «En gang til» fra radene. Legg inn modusen «Endre rekkefølge» som barnet allerede har, og flytt «Lag en kopi» inn i redigeringen. Vis en blyant på hver rad. |
| D8 | Forelderens topp | Én linje med familienavn, og under den ett kort per barn: her eller borte, antall gjort, antall som venter og til gode. Det gir også oversikt med flere barn. |
| D9 | Mer | Del i Familien, Barna, Varsler og Konto og personvern. Skjul ntfy-emner under «Avansert». Vis «Varsler er på» med knappen «Send test». |
| D10 | Hele appen | Kontrast: bruk `#c23f26` (5,21:1) for knapper med hvit tekst, eller mørk tekst på korall. Gi fokusringen en mørk farge. Legg til `<main>`, `aria-current` og en `role="status"`-sone for meldinger. Behold fokus etter oppdatering. |
| D11 | Prøvemodus | Gjør banneret til en smal stripe: «Prøvemodus · Bytt til forelder». |
| D12 | Ikoner | [Vu] Emoji ser ulike ut på iOS, Android og Windows. Et lite, eget ikonsett i fuglens strek gir et mer helhetlig uttrykk. Lavere prioritet. |

### 7.5 Spillmekanikk og engasjement

**Prinsipper** [Vu]: Mestring foran press. Barnet konkurrerer med seg selv, ikke med søsken. Ingen tap som straff, ingen tilfeldige premier, ingen daglig rekke og ingen varsler etter kveldstid. Fuglen hviler når barnet er i det andre hjemmet, slik at fravær aldri føles som å svikte. Dette er i tråd med rådene i den britiske Children's Code om nudging og om varsler som ikke brukes overdrevent [K].

| Mekanisme | Hos konkurrenter [K/V] | Anbefaling | Begrunnelse [Vu] |
| --- | --- | --- | --- |
| Nivåer og progresjon | Habitica, Joon | **Ja, mykt.** Fuglen vokser gjennom sesonger (for eksempel høst, vinter og vår) med hele uker, ikke med penger. | Gir noe å strekke seg etter etter 15 uker uten å bli et spill. |
| Erfaringspoeng | Habitica, Raccoon Kids (mynter) | **Nei.** | Kroner er allerede valutaen. To valutaer forvirrer. |
| Digitale belønninger | Ukelønn (app-ikoner), Joon | **Ja.** Antrekk og ting til reiret, låst opp med hele uker og anbud som er fullført. | Bygger på fuglen, som allerede finnes. |
| Prestasjoner og medaljer | Ukelønn | **Få og meningsfulle.** «Første anbud godkjent», «Første uke med alle punkter», «Ti oppgaver uten å bli sendt tilbake». | Belønner kvalitet og initiativ, ikke mengde. |
| Personlige karakterer | Joon (kjæledyr), Ukelønn (avatarer) | **Ja.** Barnet velger fuglens farge og navn. | Eierskap uten å kopiere andres figurer. |
| Opplåsbare elementer | Joon, Habitica | **Ja,** se digitale belønninger. Ingen ting kan kjøpes for kroner. | Ekte penger skal ikke brukes i appen. |
| Ukentlige utfordringer | Revolut (challenges) | **Valgfritt for foreldrene.** «Denne uken: ta et anbud» eller «Alle punkter på badet». | Variasjon uten nye regler for penger. |
| Animasjoner ved fullføring | Mange | **Ja,** små og raske. Fuglen nikker ved avhuking, og det blir en større feiring ved godkjenning (P-08). Respekter `prefers-reduced-motion`, slik appen allerede gjør. | Tilbakemelding der den betyr noe. |
| Visuell fremgang | Ukelønn (sparemål), Gimi | **Ja.** Kroner i ukens fremdrift og et sparemål med fyllingsgrad (P-12). | Gjør penger og mål synlige. |
| Samarbeid i familien | Habitica (gruppe), Ukelønn (familiestreak) | **Ja, uten straff.** Et felles familiemål, for eksempel «30 oppgaver til sammen gir pizzakveld» (P-24). Ingen taper fordi et søsken glemte noe. | Tilhørighet i stedet for rivalisering. |
| Positive tilbakemeldinger | Få | **Ja.** En kort takk fra forelderen følger med godkjenningen (P-08). | Det som betyr mest for barnet, er at en voksen ser innsatsen. |
| Toppliste mellom søsken | Ukelønn | **Nei.** | Skaper press mellom barn. Søsken kan ha ulik alder og ulike uker. |
| Rekke per dag | Mange | **Nei.** | Barnet er borte halve tiden. Ukerekken passer delt bosted. |
| Kjæledyr som blir sultent eller dør | Joon | **Nei.** | Tap og skyld er manipulerende for barn. |

---

## 8. Funksjonelle mangler

### 8.1 Mangler etter alvor

| Alvor | Mangel | Forslag |
| --- | --- | --- |
| Blokkerende | Ny familie kan ikke starte selv | P-04 |
| Blokkerende | Barn uten e-post kan ikke logge inn | P-04 |
| Blokkerende | Påminnelsen virker ikke i produksjon | P-01 |
| Blokkerende før åpen bruk | Personvernerklæring, sletting og eksport mangler | P-02 |
| Viktig | Avhuking kan overskrives, og godkjenning er ikke atomisk | P-03 |
| Viktig | Varsler krever ntfy | P-16 |
| Viktig | Ingen maler eller aldersforslag | P-05 |
| Viktig | Ingen sparemål | P-12 |
| Viktig | Samværsplaner utover «X dager hver Y. dag» kan ikke legges inn | P-20 |
| Viktig | De to hjemmene henger ikke sammen | P-19 |
| Ønskelig | Ingen takk ved godkjenning, og feiringen vises bare innen 18 timer | P-08 |
| Ønskelig | Ingen historikk for barnet | P-15 |
| Ønskelig | Ingen betalingshjelp | P-13 |
| Ønskelig | Ingen bildebevis | P-14 |
| Ønskelig | Ingen fast ukelønn eller oppgaver med månedlig takt | P-18 |
| Ønskelig | Virker ikke uten nett i skymodus | P-17 |
| Ønskelig | Ikke i appbutikkene | P-29 |

### 8.2 Funksjoner som bør forenkles eller fjernes

| # | Funksjon i dag | Anbefaling | Begrunnelse [Vu] |
| --- | --- | --- | --- |
| S-01 | ↑, ↓ og «En gang til» på hver rad i forelderens oppgaveliste | Fjern fra radene. Bruk modusen «Endre rekkefølge» og legg «Lag en kopi» i redigeringen. | Mindre støy, samme funksjon (P-09) |
| S-02 | «Send valgte tilbake» med én felles beskjed | Erstatt med «Send tilbake» per rad og beskjed per oppgave | Lettere å forstå og mer presis tilbakemelding (P-07) |
| S-03 | To varslingsmåter i databasen: de gamle kolonnene `ntfy_nils` og `ntfy_mor`, tabellen `settings` og emner per voksen | Fjern det gamle når P-16 er på plass | Mindre å forstå og vedlikeholde (INFO-01) |
| S-04 | Fem oppgavetyper i samme skjema: vanlig, valggruppe, eget område, felles og hverdagsplikt | Vis vanlig oppgave først. Legg resten under «Flere valg». | Nye foreldre trenger sjelden alle fem den første uken |
| S-05 | Standarddata fra én familie: Fugl, Mamma og Nils og sju standardoppgaver | Fjern som standard. Tilby dem som én av malene i P-05. | En ny familie skal ikke starte med en annen families navn (CODE-01) |
| S-06 | Prøvemodus med stort banner og rollebytte | Behold, men gjør banneret smalt | Prøvemodus er nyttig for å vise appen frem |
| S-07 | Barnets «Endre rekkefølge» | **Behold** | Gir barnet styring over egen uke |
| S-08 | Bonus etter antall godkjente | **Behold**, men flytt innstillingen under «Flere valg» for barnet | Motiverer, men trengs ikke den første dagen |

---

## 9. Innovative forbedringsforslag

Hvert forslag svarer på et konkret behov. Alle bygger på dagens stack: statisk PWA, Supabase med RLS og GitHub Actions. Fullstendige kort står i kapittel 11.

### I-1. To hjem, én uke (P-19 og P-20)

- **Behov:** Barn med delt bosted har to lister, to sett regler og to saldoer, og ingen sammenheng. Ukelønn skriver selv at «saldoer og historikk ikke henger sammen» [V].
- **Idé:** Hvert hjem er sin egen familie med egne oppgaver, godkjenning og penger. En felles samværsplan kobler dem rundt barnet, hvis begge hjem sier ja. Barnet har én innlogging og ser «Denne uken: hos pappa» med det hjemmets liste. Lommeboken viser hvert hjem for seg og en sum.
- **Hvorfor ingen har det:** KidKarma synkroniserer to voksne i samme familie [K]. Ingen modellerer at barnet bor annenhver uke i to familier med hver sin økonomi.
- **Vern:** Ingen data deles mellom hjemmene uten at begge sier ja. Bare planen er felles som standard. Begge kan koble fra når som helst. Dette er avgjørende i familier med konflikt.

### I-2. Anbud 2.0 og «oppdrag til salgs» (P-21)

- **Behov:** Barnet vet ikke alltid hva det kan by på, og foreldre har jobber de gjerne vil ha gjort, men ikke vil pålegge.
- **Idé:** Idéhjelp med tre spørsmål (Hva er ødelagt? Hva er skittent? Hva kan bli bedre?), før- og etterbilde, og at foreldre kan legge ut en jobb med en pris som barnet kan ta eller by på. Det siste ligner «open market chores» hos Rooster Money [K], men med forhandling.
- **Hvorfor det skiller:** Ingen konkurrent lar barnet definere jobben og forhandle prisen.

### I-3. Fredagsprat (P-22)

- **Behov:** Mas om oppgaver ødelegger stemningen. Barnet trenger å reflektere og sette sine egne mål, som støtter autonomi og mestring i selvbestemmelsesteorien [K].
- **Idé:** Når uken er sendt inn, får barnet tre korte spørsmål: hva gikk bra, hva var vanskelig, og hva vil du prøve neste uke. Forelderen ser svarene på Godkjenn og kan svare med én linje. Målet for neste uke vises øverst i listen.
- **Hvorfor det skiller:** Konkurrentene teller oppgaver. Ingen hjelper familien å snakke om dem.

### I-4. Takk som belønning (P-08)

- **Behov:** Det som motiverer barn mest, er at en voksen ser innsatsen. I dag viser appen «Godkjent! Du fikk X kr.» bare hvis barnet åpner den innen 18 timer, og uten noen hilsen fra den voksne.
- **Idé:** Ved godkjenning kan forelderen skrive en kort takk («Badet var skinnende!»). Neste gang barnet åpner appen, feirer fuglen med beløpet og takken.
- **Hvorfor det skiller:** Konkurrentene gir mynter og stjerner. En personlig takk koster ingenting og fortrenger ikke indre motivasjon.

### I-5. Rettferdighetsmåler for foreldre (P-23)

- **Behov:** Med felles oppgaver «først til mølla» kan et yngre eller tregere søsken stadig tape. Det er vanskelig å se for foreldrene.
- **Idé:** Bare foreldrene ser hvor mange oppgaver og kroner hvert barn har hatt mulighet til, og fått, de siste fire ukene. Appen sier fra ved skjevhet («Ola har tatt 9 av 10 felles oppgaver»).
- **Hvorfor det skiller:** Konkurrentene viser topplister til barna. Dette gir foreldrene innsikt uten å skape konkurranse.

### I-6. Familiemål uten tapere (P-24)

- **Behov:** Søsken bør samarbeide, ikke rivalisere.
- **Idé:** Et felles mål som alle bidrar til («30 oppgaver til sammen gir pizzakveld»). Det teller bare det som er gjort, aldri det som ble glemt. Ingen ser hvem som bidro minst.
- **Hvorfor det skiller:** Habitica straffer gruppen når én glemmer [K]. Ukelønn har topplister [V].

### I-7. Fuglen hviler når du er borte (P-25)

- **Behov:** Barn med to hjem skal ikke føle at de svikter i ukene de er borte.
- **Idé:** I ukene barnet er i det andre hjemmet, sover fuglen i reiret og sier «Vi ses fredag!». Ukerekken telles bare i uker barnet er her, slik den allerede gjør. Fuglen kan få sesongantrekk og et navn og en farge barnet velger.
- **Hvorfor det skiller:** Ingen konkurrent tar hensyn til at barnet er borte.

### I-8. Personvern du kan se (en del av P-02)

- **Behov:** Foreldre og barn vet ikke hva en app lagrer om dem.
- **Idé:** Siden «Dette vet appen om meg», skrevet på barnespråk, viser akkurat hva som er lagret, hvem som ser det, og en knapp for å laste det ned. Bilder slettes automatisk 30 dager etter godkjenning. Varsler sier «Du har en ny melding» og ikke barnets navn.
- **Hvorfor det skiller:** Konkurrentene lover GDPR i markedsføringen. Ingen viser det til barnet.

### 9.1 Automatisering

- [V] Finnes allerede: ukene bygges fra planen, uken stenges ved slutt, og påminnelsen sendes bare i uker barnet er her.
- [Vu] Foreslått: Valg om at det som er huket av, sendes inn automatisk ved ukeslutt (P-10). En ukesoppsummering til foreldrene (P-15). Påminnelse til den som skal betale når noe er godkjent og ikke betalt etter tre dager (P-13). Samværsplanen som kalender-feed i Google eller Apple Kalender (P-20).

### 9.2 Kunstig intelligens

- [Vu] **Relevant:** Forslag til punkter for «ferdig når» og et rimelig beløp når forelderen skriver navnet på en ny oppgave (P-26). Bare oppgavenavn og aldersgruppe sendes, aldri navn eller annen data om barnet.
- [Vu] **Ikke relevant:** Chat med barnet, vurdering av bilder, eller automatisk godkjenning. Det svekker forholdet mellom barn og voksen, og det sender barnets data til en tredjepart.

### 9.3 Integrasjoner

- [Vu] **Vipps:** Betalingshjelp fra Penger, se P-13. Det må undersøkes hvilke lenker Vipps tilbyr for private overføringer.
- [Vu] **Kalender:** Samværsplanen som ICS-feed (P-20).
- [Vu] **Web Push** i stedet for ntfy (P-16).
- [Vu] **Ikke anbefalt:** Bankkobling, BankID og debetkort. Det krever konsesjon og binder familien til én bank. Ukelønn har valgt det bort av samme grunn [V].

---

## 10. De 10 viktigste forbedringene

| # | ID | Forbedring | Hvorfor | Prioritet | Fase |
| ---: | --- | --- | --- | --- | --- |
| 1 | P-01 | Påminnelser som virker | Appens løfte om at barnet blir minnet på, holdes ikke i dag | Critical | 1 |
| 2 | P-04 | Selvbetjent oppstart med barnekode | Uten dette kan ingen ny familie ta appen i bruk | Critical | 2 |
| 3 | P-02 | Personvern i praksis | Påkrevd før familier utenfor piloten slipper til | Critical | 2 |
| 4 | P-03 | Avhuking og godkjenning som ikke går tapt | Tapt arbeid eller halv godkjenning ødelegger tilliten til «rettferdig» | High | 2 |
| 5 | P-07 | Godkjenn-skjerm som er lett å forstå | Den viktigste skjermen for foreldrene er i dag snudd | High | 1 |
| 6 | P-05 | Kom i gang på tre minutter | Konkurransekrav: Ukelønn har maler og aldersforslag | High | 2 |
| 7 | P-16 | Varsler uten ntfy | ntfy er for teknisk for de fleste foreldre | High | 2 |
| 8 | P-12 | Sparemål | Det vanligste ønsket i kategorien, og gir barnet et mål å eie | High | 2 |
| 9 | P-19 | To hjem, én uke (med P-20) | Appens tydeligste mulighet til å bli best i en nisje | High | 3 |
| 10 | P-08 | Godkjent-øyeblikk med takk | Lav kostnad, høy effekt på motivasjonen | High | 1 |

---

## 11. Prioritert produktbacklog

### 11.1 Effekt mot innsats

Effekt og innsats er gitt på en skala fra 1 til 5. Høy effekt betyr 4 eller 5. Lav innsats betyr 1 eller 2.

| | **Lav innsats** | **Høy innsats** |
| --- | --- | --- |
| **Høy effekt** | **Quick wins:** P-01, P-07, P-08, P-10, P-12 | **Store prosjekter:** P-02, P-03, P-04, P-05, P-16, P-19, P-20 |
| **Lav effekt** | **Fyll inn ved ledig tid:** P-06, P-09, P-11, P-13, P-15, P-21, P-22, P-23, P-24, P-28 | **Vent eller dropp:** P-14, P-17, P-18, P-25, P-26, P-27, P-29 |

P-06 (universell utforming) har lav innsats og middels effekt for de fleste brukere. Den bør likevel med i fase 1, fordi den er billig og gjør appen brukbar for flere. P-12 (sparemål) er en quick win målt i innsats, men legges i fase 2. Fase 1 holdes til endringer uten nye tabeller, så databasen bare endres én gang før fase 3 av «flere familier».

| ID | Navn | Kategori | Effekt | Innsats | Prioritet | Fase |
| --- | --- | --- | :-: | :-: | --- | :-: |
| P-01 | Påminnelser som virker | Nødvendig | 5 | 1 | Critical | 1 |
| P-02 | Personvern i praksis | Nødvendig | 4 | 3 | Critical | 2 |
| P-03 | Avhuking og godkjenning som ikke går tapt | Nødvendig | 4 | 3 | High | 2 |
| P-04 | Selvbetjent oppstart med barnekode | Nødvendig | 5 | 4 | Critical | 2 |
| P-05 | Kom i gang på tre minutter | Standard | 5 | 3 | High | 2 |
| P-06 | Universell utforming | Nødvendig | 3 | 2 | High | 1 |
| P-07 | Godkjenn-skjerm som er lett å forstå | Quick win | 4 | 2 | High | 1 |
| P-08 | Godkjent-øyeblikk med takk | Quick win | 4 | 2 | High | 1 |
| P-09 | Ryddigere foreldrevisning | Quick win | 3 | 2 | Medium | 1 |
| P-10 | Tydelig ukeslutt | Quick win | 4 | 1 | High | 1 |
| P-11 | Små forbedringer på barnets skjermer | Quick win | 3 | 1 | Medium | 1 |
| P-12 | Sparemål | Standard | 4 | 2 | High | 2 |
| P-13 | Betalingshjelp | Standard | 3 | 2 | Medium | 2 |
| P-14 | Bildebevis som slettes selv | Standard | 3 | 3 | Medium | 4 |
| P-15 | Historikk og ukesoppsummering | Standard | 3 | 2 | Medium | 2 |
| P-16 | Varsler uten ntfy | Standard | 4 | 4 | High | 2 |
| P-17 | Avhuking uten nett | Standard | 2 | 4 | Low | 4 |
| P-18 | Fast ukelønn og annen takt | Standard | 3 | 3 | Medium | 4 |
| P-19 | To hjem, én uke | Strategisk | 5 | 5 | High | 3 |
| P-20 | Samværsplaner som faktisk brukes | Strategisk | 4 | 3 | High | 3 |
| P-21 | Anbud 2.0 og oppdrag til salgs | Strategisk | 3 | 2 | Medium | 3 |
| P-22 | Fredagsprat | Strategisk | 3 | 2 | Medium | 3 |
| P-23 | Rettferdighetsmåler | Strategisk | 2 | 2 | Low | 3 |
| P-24 | Familiemål uten tapere | Strategisk | 3 | 2 | Medium | 3 |
| P-25 | Fuglen som følgesvenn | Strategisk | 3 | 3 | Medium | 3 |
| P-26 | Forslag til punkter og beløp (AI) | Eksperimentell | 2 | 3 | Low | 4 |
| P-27 | Kjøkkenskjerm | Eksperimentell | 3 | 3 | Low | 4 |
| P-28 | Pengetips i små doser | Eksperimentell | 2 | 1 | Low | 4 |
| P-29 | Plass i appbutikkene | Eksperimentell | 3 | 3 | Low | 4 |

### 11.2 Nødvendige forbedringer

#### P-01 Påminnelser som virker

| | |
| --- | --- |
| Beskrivelse | Legg inn `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY` som hemmeligheter i GitHub. La jobben feile synlig når de mangler, i stedet for å avslutte med 0. Fjern barnenavn og årsak fra loggen først (SEC-04), fordi Actions-loggen er offentlig. Test med «Send testvarsel». |
| Brukerbehov | Barnet blir minnet på før uken går ut. Foreldre slipper å mase. |
| Brukerverdi | Høy. Uten påminnelse kan barnet tape en hel ukes penger (F5). |
| Konkurranseverdi | Grunnkrav. Ukelønn sender daglige påminnelser [V]. |
| Inspirasjon | Ukelønn |
| Teknisk kompleksitet | Lav |
| Berørte komponenter | `scripts/remind.mjs`, `.github/workflows/reminder.yml`, README («Varsling og påminnelse») |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Service role-nøkkelen skal bare ligge som hemmelighet i GitHub, aldri i frontend. Loggen skal ikke inneholde navn. |
| Estimert arbeid | 0,5 dag |
| Prioritet | Critical |

#### P-02 Personvern i praksis

| | |
| --- | --- |
| Beskrivelse | En personvernside for voksne og en kortversjon for barn («Dette vet appen om meg»). Sletting av barn, voksen, konto og hele familien. Eksport av familiens data som JSON og CSV. Varsler uten navn eller innhold. Behandlingsoversikt og databehandleravtaler (Supabase, Google, GitHub og ntfy eller Web Push). Fonter og supabase-js serveres fra egen side (SEC-03). |
| Brukerbehov | Foreldre må vite hva som lagres, og kunne ta det med seg eller slette det. |
| Brukerverdi | Middels i hverdagen, høy for tilliten. |
| Konkurranseverdi | Grunnkrav. Ukelønn har sletting i appen og en personvernside [V]. «Personvern du kan se» (I-8) kan gi et fortrinn. |
| Inspirasjon | Ukelønn, ICO Children's Code |
| Teknisk kompleksitet | Middels. Slettingen må gå gjennom alle tabeller med `family_id` og følge reglene i `guard_*`-triggerne. |
| Berørte komponenter | `supabase/schema.sql` (RPC-ene `delete_family`, `delete_child` og `export_family`), `js/app.js`, `js/render.js` (Mer → Konto og personvern), ny `personvern.html`, `index.html` og `js/storage.js` (fonter og bibliotek lokalt) |
| Nye avhengigheter | Ingen. Fontfilene og supabase-js legges i repoet. |
| Sikkerhet og personvern | Sletting skal kreve bekreftelse og bare kunne gjøres av foreldre. Eksporten skal bare gi data fra egen familie, og RLS skal testes for det. |
| Estimert arbeid | 4–6 dager |
| Prioritet | Critical før familier utenfor piloten |

#### P-03 Avhuking og godkjenning som ikke går tapt

| | |
| --- | --- |
| Beskrivelse | Godkjenning blir én databasefunksjon (`approve_week`) som skriver uke, oppgaver og utbetaling i én transaksjon (DATA-02). Forelderens endringer i oppgaver sender bare endrede felt, så en forelder ikke overskriver barnets avhuking (DATA-01). |
| Brukerbehov | Det barnet har gjort, skal aldri forsvinne. Penger skal aldri bli halvveis skrevet. |
| Brukerverdi | Høy, men usynlig når det virker |
| Konkurranseverdi | Indirekte. Feil her ødelegger «rettferdig» som posisjon. |
| Inspirasjon | `CODE_REVIEW.md` |
| Teknisk kompleksitet | Middels |
| Berørte komponenter | `supabase/schema.sql`, `js/storage.js` (`saveCloud`), `js/app.js`, `js/logic.js` (`applyChoreToOpen`), databasetestene |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ny `security definer`-funksjon må sjekke `is_parent` og `family_id`, og testes slik de andre er testet. |
| Estimert arbeid | 3–5 dager |
| Prioritet | High |

#### P-04 Selvbetjent oppstart med barnekode (fase 3)

| | |
| --- | --- |
| Beskrivelse | En forelder som har logget inn, kan opprette en familie. Familien får en invitasjonskode for den andre voksne. Barnet logges inn med en engangskode eller QR som forelderen viser, uten e-post. Familievelger for voksne som er med i flere familier. |
| Brukerbehov | Komme i gang uten hjelp fra en utvikler. Barn uten egen e-post. |
| Brukerverdi | Svært høy. Uten dette kan ingen ny familie bruke appen. |
| Konkurranseverdi | Grunnkrav. Ukelønn har kode, QR, e-post, SMS og magisk lenke [V]. |
| Inspirasjon | Ukelønn, Gimi (to apper som kobles) |
| Teknisk kompleksitet | Høy. Innlogging uten e-post kan bygges med anonym innlogging i Supabase og en kode som kobler brukeren til barnet. Det må sjekkes mot Supabase-dokumentasjonen. |
| Berørte komponenter | `supabase/schema.sql` (`create_family`, tabellen `join_codes` og `redeem_code`), `js/storage.js`, `js/app.js`, `js/render.js` (start og familievelger), `sw.js`, docs |
| Nye avhengigheter | Et lite QR-bibliotek, lagt i repoet. Eller vis koden som tekst først. |
| Sikkerhet og personvern | Koder skal ha minst 40 bit tilfeldighet, gjelde i 15 minutter, kunne brukes én gang, lagres som hash og begrenses i antall forsøk. Bare foreldre kan lage koder. Barnets økt er bundet til ett barn i én familie. Service role-nøkkelen skal aldri i frontend. |
| Estimert arbeid | 8–12 dager |
| Prioritet | Critical |
| Status | Gjort i 1.10.0, uten QR. Koden vises som tekst. CAPTCHA kom i 1.11.0 (Cloudflare Turnstile). Veiviseren for oppsett (P-05) gjenstår. |

#### P-06 Universell utforming

| | |
| --- | --- |
| Beskrivelse | Kontrast: `#c23f26` eller mørk tekst for knapper på korall, og en mørk fokusring (A11Y-02). Fokus beholdes etter hver oppdatering (A11Y-01). `<main>`, `aria-current` på aktiv fane og en `role="status"`-sone for meldinger (A11Y-03). Brødtekst på minst 16 px for barn. |
| Brukerbehov | Alle barn og voksne skal kunne bruke appen, også med skjermleser, tastatur eller nedsatt syn. |
| Brukerverdi | Middels for de fleste, høy for noen |
| Konkurranseverdi | Lav i markedsføring, men et krav for løsninger rettet mot allmennheten. Det bør vurderes juridisk når appen åpnes. |
| Inspirasjon | WCAG 2.1 AA |
| Teknisk kompleksitet | Lav til middels. Å beholde fokus når `innerHTML` byttes krever at fokus lagres og settes tilbake etter `render()`. |
| Berørte komponenter | `css/app.css`, `js/render.js`, `js/app.js` (`render`), `index.html` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen |
| Estimert arbeid | 2–3 dager |
| Prioritet | High |

### 11.3 Quick wins

#### P-07 Godkjenn-skjerm som er lett å forstå

| | |
| --- | --- |
| Beskrivelse | Hver oppgave er godkjent som standard. «Send tilbake» står på raden og åpner et felt for beskjed til akkurat den oppgaven. Raden viser punktene barnet huket av («3 av 3»). Knappen sier «Godkjenn 7 · 370 kr». Etterpå vises hvem som betaler, og «Marker som betalt» (D6). |
| Brukerbehov | Forelderen skal godkjenne riktig uten å lese en forklaring først. |
| Brukerverdi | Høy. Det er forelderens viktigste skjerm. |
| Konkurranseverdi | Middels |
| Inspirasjon | Raccoon Kids (godkjenning med ett trykk) [K] |
| Teknisk kompleksitet | Lav. Logikken for «send tilbake» finnes. Beskjed per oppgave krever at notatet lagres per oppgave og ikke per uke. Sjekk `docs/regler.md` om «én beskjed». |
| Berørte komponenter | `js/render.js` (godkjenningsfanen), `js/app.js`, `js/logic.js`, `js/map.js`, eventuelt `supabase/schema.sql` (notat per oppgave), tester |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen nye |
| Estimert arbeid | 2 dager |
| Prioritet | High |

#### P-08 Godkjent-øyeblikk med takk

| | |
| --- | --- |
| Beskrivelse | Forelderen kan skrive en kort takk ved godkjenning. Neste gang barnet åpner appen, feirer fuglen med beløpet og takken. Feiringen vises én gang. Den finnes allerede uten takk, men bare innen 18 timer. Vinduet bør bli lengre. |
| Brukerbehov | Barnet vil se at innsatsen blir lagt merke til. |
| Brukerverdi | Høy |
| Konkurranseverdi | Middels til høy. Personlig takk er sjelden i kategorien. |
| Inspirasjon | Egen idé (I-4) |
| Teknisk kompleksitet | Lav. Gjenbruk feiringen fra «Sendt!» og lagre takken på uken. |
| Berørte komponenter | `js/render.js`, `js/app.js`, `js/bird.js`, `js/map.js`, `supabase/schema.sql` (felt for takk på `periods`) |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Takken er synlig bare for barnet og foreldrene i familien. Den sendes ikke i varselet. |
| Estimert arbeid | 1–2 dager |
| Prioritet | High |

#### P-09 Ryddigere foreldrevisning

| | |
| --- | --- |
| Beskrivelse | D7, D8, D9 og D11: Fjern ↑, ↓ og «En gang til» fra radene, ett kort per barn i toppen, del Mer i fire deler og gjør prøvemodus-banneret smalt. S-01, S-04 og S-08. |
| Brukerbehov | Mindre støy og raskere oversikt |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels |
| Inspirasjon | Egen vurdering |
| Teknisk kompleksitet | Lav |
| Berørte komponenter | `js/render.js`, `css/app.css`, `js/app.js` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen |
| Estimert arbeid | 2–3 dager |
| Prioritet | Medium |

#### P-10 Tydelig ukeslutt

| | |
| --- | --- |
| Beskrivelse | D3: Knappen sier hva som sendes inn og hva som blir stengt, og fristen vises («3 dager igjen»). I tillegg kommer et valg per familie: «Ved ukeslutt: send inn det som er huket av». Standard er dagens regel. |
| Brukerbehov | Barnet skal ikke tape penger for arbeid som er gjort, bare fordi det glemte et trykk. |
| Brukerverdi | Høy, særlig så lenge påminnelsen er usikker |
| Konkurranseverdi | Middels. Rettferdighet er posisjonen. |
| Inspirasjon | Egen vurdering |
| Teknisk kompleksitet | Lav for visningen. Middels for valget, fordi stengingen skjer i `maintain_periods` og i JavaScript (ARC-01). |
| Berørte komponenter | `js/render.js`, `js/logic.js`, `supabase/schema.sql` (`maintain_periods`), `docs/regler.md`, README |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen nye |
| Estimert arbeid | 1 dag for visningen, 1–2 dager for valget |
| Prioritet | High. Valget endrer en regel, så det krevde godkjenning fra deg. Det er godkjent og gjort i 1.6.0. |

#### P-11 Små forbedringer på barnets skjermer

| | |
| --- | --- |
| Beskrivelse | D1, D2, D4 og D5: én fugl i toppen, kroner i fremdriften, en «Venter»-pille som ikke er rød, ny rekkefølge på Meg, vennligere tekst uten «tomt reir», og eksempler på Oppdrag. |
| Brukerbehov | Barnet skal forstå hvor det står, og bli oppmuntret fra første dag. |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels |
| Inspirasjon | Egen vurdering |
| Teknisk kompleksitet | Lav |
| Berørte komponenter | `js/render.js`, `css/app.css` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen |
| Estimert arbeid | 1 dag |
| Prioritet | Medium |

### 11.4 Konkurransedyktig standardfunksjonalitet

#### P-05 Kom i gang på tre minutter

| | |
| --- | --- |
| Beskrivelse | En veiviser etter P-04: familienavn, første barn med alder og ukeplan («Hver uke», «Annenhver uke fra fredag» eller «Egendefinert»), og oppgaver fra maler med forslag til beløp etter alder. Fugl, Mamma og Nils og standardoppgavene fjernes som standard og blir én mal (S-05). |
| Brukerbehov | En ny familie skal ha en brukbar uke før motivasjonen forsvinner. |
| Brukerverdi | Høy |
| Konkurranseverdi | Høy. Ukelønn lover «Kom i gang på 3 minutter» og har maler og forslag per alder [V]. Malene må lages selv, ikke kopieres. |
| Inspirasjon | Ukelønn |
| Teknisk kompleksitet | Middels |
| Berørte komponenter | `js/render.js`, `js/app.js`, `js/logic.js` (standarddata), `js/storage.js`, ny `js/templates.js`, docs |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Alder lagres som aldersgruppe, ikke fødselsdato (dataminimering). |
| Estimert arbeid | 4–6 dager |
| Prioritet | High |

#### P-12 Sparemål

| | |
| --- | --- |
| Beskrivelse | Barnet lager ett sparemål om gangen med navn, emoji og beløp. Fremdriften fylles av det som er godkjent («til gode») eller av det forelderen markerer som satt av. Valgfritt: en fast prosent av hver godkjenning settes av. Fuglen bygger reiret mot målet. |
| Brukerbehov | Barnet vil spare mot noe konkret. Foreldre vil lære barnet å vente. |
| Brukerverdi | Høy |
| Konkurranseverdi | Grunnkrav i kategorien. Ukelønn, Gimi, Spink, Revolut og Greenlight har det [V/K]. |
| Inspirasjon | Ukelønn («Drømmene mine»), Gimi |
| Teknisk kompleksitet | Lav til middels |
| Berørte komponenter | `supabase/schema.sql` (tabellen `goals` med `family_id`, RLS og `child_action`), `js/logic.js`, `js/map.js`, `js/storage.js`, `js/render.js` (Meg og Penger) |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Barnet kan lage og endre eget mål gjennom `child_action`. Søsken ser ikke hverandres mål. |
| Estimert arbeid | 3 dager |
| Prioritet | High |

#### P-13 Betalingshjelp

| | |
| --- | --- |
| Beskrivelse | Under Penger: «Betal 370 kr» med «Kopier beløp», «Åpne Vipps» og «Marker som betalt» i ett. Den som skal betale, får en påminnelse når noe har stått ubetalt i tre dager. |
| Brukerbehov | Foreldre glemmer å betale [K, vanlig klage]. |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels. Ukelønns sider er uenige om de har Vipps-kobling [V]. |
| Inspirasjon | Ukelønn |
| Teknisk kompleksitet | Lav, hvis det bare er en lenke. Det må undersøkes om Vipps støtter lenker med beløp og mottaker for private overføringer. |
| Berørte komponenter | `js/render.js`, `js/app.js`, `scripts/remind.mjs` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ikke lagre barnets telefonnummer bare for dette. Kopier beløpet i stedet. |
| Estimert arbeid | 1–2 dager |
| Prioritet | Medium |

#### P-14 Bildebevis som slettes selv

| | |
| --- | --- |
| Beskrivelse | Valgfritt per oppgave. Barnet tar bilde når det huker av, og forelderen ser det på Godkjenn. Bildet slettes automatisk 30 dager etter godkjenning. |
| Brukerbehov | Forelderen er ikke hjemme, eller er i det andre hjemmet. |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels. Raccoon Kids har det [K]. |
| Inspirasjon | Raccoon Kids |
| Teknisk kompleksitet | Middels. Krever Supabase Storage, som er planlagt i fase 4 av «flere familier», og gir samtidig en løsning på PERF-01. |
| Berørte komponenter | `supabase/schema.sql` (bøtte og regler), `js/storage.js`, `js/render.js`, `js/app.js`, `scripts/` (sletting), `sw.js` |
| Nye avhengigheter | Ingen utover Supabase Storage |
| Sikkerhet og personvern | Privat bøtte og signerte lenker med kort levetid. Fjern EXIF og posisjon. Gjør bildet mindre i nettleseren. Bilder fra hjemmet kan vise mer enn oppgaven. Skriv det i personvernsiden. |
| Estimert arbeid | 4–6 dager etter Storage |
| Prioritet | Medium |

#### P-15 Historikk og ukesoppsummering

| | |
| --- | --- |
| Beskrivelse | Barnet får «Det jeg har fått til», en tidslinje per uke med oppgaver, beløp, antrekk og takk. Foreldrene får en ukesoppsummering for hvert barn i appen, og som varsel når uken er godkjent. Historikken hentes side for side, så hele historien ikke lastes ved start (PERF-01). |
| Brukerbehov | Se fremgang over tid |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels. Ukelønn sender ukentlig e-post [V]. |
| Inspirasjon | Ukelønn, Spink |
| Teknisk kompleksitet | Lav til middels |
| Berørte komponenter | `js/render.js`, `js/storage.js` (`loadCloud`), `js/logic.js` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen nye |
| Estimert arbeid | 2–3 dager |
| Prioritet | Medium |

#### P-16 Varsler uten ntfy

| | |
| --- | --- |
| Beskrivelse | Standard Web Push gjennom service workeren, med samtykke i appen. ntfy beholdes som valg for dem som vil. Påminnelsen og varslene sendes fra GitHub Actions eller en Supabase Edge Function. |
| Brukerbehov | Varsler som virker uten en ekstra app og uten tekniske emner |
| Brukerverdi | Høy |
| Konkurranseverdi | Grunnkrav. Native apper har push [V/K]. |
| Inspirasjon | Standarden for PWA |
| Teknisk kompleksitet | Middels til høy. På iPhone virker Web Push bare når appen er lagt på Hjem-skjermen. |
| Berørte komponenter | `sw.js`, `js/app.js`, `js/notify.js`, `scripts/remind.mjs`, `supabase/schema.sql` (tabellen `push_subscriptions` med RLS), `.github/workflows/reminder.yml`, docs |
| Nye avhengigheter | `web-push` (Node) på serversiden. VAPID-nøkler som hemmelighet. |
| Sikkerhet og personvern | Innholdet i Web Push er kryptert, i motsetning til ntfy på offentlige emner. Det er bedre for barns data. Abonnementer slettes når enheten logges ut. |
| Estimert arbeid | 6–10 dager |
| Prioritet | High |

#### P-17 Avhuking uten nett

| | |
| --- | --- |
| Beskrivelse | Siste kjente uke lagres lokalt. Avhukinger legges i en kø og sendes når nettet er tilbake. |
| Brukerbehov | Dårlig dekning på hytta eller i kjelleren |
| Brukerverdi | Lav til middels |
| Konkurranseverdi | Lav. Ukelønn krever nett [V]. |
| Inspirasjon | PWA-praksis |
| Teknisk kompleksitet | Høy. Konflikter må løses. Bygger på P-03. |
| Berørte komponenter | `sw.js`, `js/storage.js`, `js/app.js` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Lokale data må slettes ved utlogging. |
| Estimert arbeid | 6–8 dager |
| Prioritet | Low |

#### P-18 Fast ukelønn og annen takt

| | |
| --- | --- |
| Beskrivelse | Et valgfritt fast beløp per uke barnet er her, uavhengig av oppgaver. Oppgaver som gjelder én gang eller én gang i måneden. |
| Brukerbehov | Mange familier gir fast lommepenger og betaler ekstra for større jobber [K, UNSW]. |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels. Revolut og Ukelønn har annen takt [K/V]. |
| Inspirasjon | Revolut, Ukelønn |
| Teknisk kompleksitet | Middels. Uken er eneste tidsenhet i reglene. |
| Berørte komponenter | `js/logic.js`, `supabase/schema.sql`, `js/render.js`, `docs/regler.md` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen nye |
| Estimert arbeid | 4–6 dager |
| Prioritet | Medium |

### 11.5 Strategiske konkurransefortrinn

#### P-19 To hjem, én uke

| | |
| --- | --- |
| Beskrivelse | Se I-1. Barnet kan være med i to familier. En felles samværsplan kobler familiene rundt barnet, hvis begge sier ja. Barnet ser hjemmet for denne uken og en samlet lommebok. |
| Brukerbehov | Én app og én rytme for barn med to hjem |
| Brukerverdi | Svært høy for målgruppen |
| Konkurranseverdi | Svært høy. Ingen har det, og Ukelønn sier selv at de ikke har løst det [V]. |
| Inspirasjon | KidKarma Two-Home Sync [K], Ukelønns egen beskrivelse av behovet [V] |
| Teknisk kompleksitet | Høy. Krever P-04 (familievelger og barnekode), P-03 og P-20. |
| Berørte komponenter | `supabase/schema.sql` (barn i flere familier, tabellen `custody_links`, RLS for felles plan), `js/logic.js`, `js/storage.js`, `js/app.js`, `js/render.js`, `scripts/remind.mjs`, `docs/arkitektur.md`, `docs/regler.md` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Det mest følsomme forslaget. Ingen deling uten at begge sier ja. Bare planen er felles som standard. Kobling fra skal være mulig når som helst. Ingen av hjemmene skal se barnets aktivitet hos det andre. Det bør gjøres en vurdering av personvernkonsekvenser (DPIA) først. |
| Estimert arbeid | 15–25 dager |
| Prioritet | High |

#### P-20 Samværsplaner som faktisk brukes

| | |
| --- | --- |
| Beskrivelse | Ferdige mønstre: uke på uke fra valgfri dag, 2-2-5-5, 2-2-3, annenhver helg med en ettermiddag i uken, og fast bosted. Unntak for jul, sommer og enkeltdager. Planen kan eksporteres som ICS-feed til Google eller Apple Kalender. |
| Brukerbehov | Dagens «X dager hver Y. dag» passer ikke de vanligste ordningene. |
| Brukerverdi | Høy for målgruppen |
| Konkurranseverdi | Høy. Samværsverktøy som 2Houses har kalender, men ingen oppgaver [K]. |
| Inspirasjon | Samværsavtaler i praksis |
| Teknisk kompleksitet | Middels. Reglene for uken finnes både i JavaScript og SQL (ARC-01). Gjør én av dem til fasit først. |
| Berørte komponenter | `js/logic.js` (`periodForDate`), `supabase/schema.sql` (`maintain_periods`), `js/render.js` (Mer → Barna), `docs/regler.md`, tester |
| Nye avhengigheter | Ingen. ICS kan lages uten bibliotek. |
| Sikkerhet og personvern | En ICS-lenke er en hemmelig URL. Den må kunne trekkes tilbake og må ikke inneholde barnets fulle navn. |
| Estimert arbeid | 5–8 dager |
| Prioritet | High |

#### P-21 Anbud 2.0 og oppdrag til salgs

| | |
| --- | --- |
| Beskrivelse | Se I-2. Idéhjelp, før- og etterbilde (når P-14 finnes), og jobber foreldrene legger ut med pris, som barnet kan ta eller by på. |
| Brukerbehov | Barnet vet ikke hva det kan by på. Foreldre har jobber de ikke vil pålegge. |
| Brukerverdi | Middels |
| Konkurranseverdi | Høy. Forsterker det som allerede er unikt. |
| Inspirasjon | Rooster Money («open market chores») [K] |
| Teknisk kompleksitet | Lav til middels. Bygger på tabellen og reglene for anbud. |
| Berørte komponenter | `supabase/schema.sql` (anbud), `js/logic.js`, `js/render.js` (Oppdrag og Godkjenn) |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Jobber til salgs må bare vises for barn i samme familie. |
| Estimert arbeid | 2–3 dager |
| Prioritet | Medium |

#### P-22 Fredagsprat

| | |
| --- | --- |
| Beskrivelse | Se I-3. Tre korte spørsmål etter innsending, svar fra forelderen og ukens eget mål øverst i listen. Helt frivillig. |
| Brukerbehov | Mindre mas og mer refleksjon |
| Brukerverdi | Middels |
| Konkurranseverdi | Høy. Ingen har det. |
| Inspirasjon | Selvbestemmelsesteorien [K] |
| Teknisk kompleksitet | Lav |
| Berørte komponenter | `supabase/schema.sql` (felt på `periods` eller egen tabell), `js/render.js`, `js/app.js`, `js/map.js` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Svarene er barnets egne ord. Bare foreldre i samme familie ser dem. De skal kunne slettes og være med i eksporten. |
| Estimert arbeid | 2–3 dager |
| Prioritet | Medium |

#### P-23 Rettferdighetsmåler

| | |
| --- | --- |
| Beskrivelse | Se I-5. Bare foreldrene ser fordelingen av felles oppgaver og kroner mellom søsken over fire uker. |
| Brukerbehov | Oppdage skjevhet uten å skape konkurranse |
| Brukerverdi | Lav til middels. Gjelder bare familier med flere barn. |
| Konkurranseverdi | Middels |
| Inspirasjon | Egen idé |
| Teknisk kompleksitet | Lav. Dataene finnes. |
| Berørte komponenter | `js/logic.js`, `js/render.js` (Uker eller Penger) |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Skal aldri vises for barn. |
| Estimert arbeid | 1–2 dager |
| Prioritet | Low |

#### P-24 Familiemål uten tapere

| | |
| --- | --- |
| Beskrivelse | Se I-6. Et felles mål der alt som blir gjort teller, og der ingen ser hvem som bidro minst. |
| Brukerbehov | Samarbeid mellom søsken og med de voksne |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels til høy |
| Inspirasjon | Habitica (gruppe) og Ukelønn (familiestreak), men uten straff og topplister |
| Teknisk kompleksitet | Lav |
| Berørte komponenter | `supabase/schema.sql` (tabellen `family_goals`), `js/logic.js`, `js/render.js` |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen nye |
| Estimert arbeid | 2–3 dager |
| Prioritet | Medium |

#### P-25 Fuglen som følgesvenn

| | |
| --- | --- |
| Beskrivelse | Se I-7. Fuglen sover i bortauker, barnet velger farge og navn, og fuglen får sesongantrekk etter 15 uker. Den sier en kort ting ved avhuking og ved godkjenning. |
| Brukerbehov | Noe å glede seg til over tid, uten press |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels. Bygger merkevaren. |
| Inspirasjon | Egen figur. Ikke kopier andres kjæledyr eller figurer. |
| Teknisk kompleksitet | Middels. Mest tegning. |
| Berørte komponenter | `js/bird.js`, `js/render.js`, `css/app.css`, `js/logic.js` (antrekk) |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen |
| Estimert arbeid | 4–6 dager med tegning |
| Prioritet | Medium |

### 11.6 Eksperimentelle funksjoner

#### P-26 Forslag til punkter og beløp (AI)

| | |
| --- | --- |
| Beskrivelse | Når forelderen skriver «Vask badet», foreslår appen tre punkter for «ferdig når» og et beløp for aldersgruppen. Forelderen godtar eller endrer. |
| Brukerbehov | Det er vanskelig å formulere gode punkter. |
| Brukerverdi | Lav til middels |
| Konkurranseverdi | Lav til middels |
| Inspirasjon | Cozi Max (AI-verktøy) [K] |
| Teknisk kompleksitet | Middels. Krever en serverfunksjon som kaller en språkmodell. Det gir en kostnad per kall. |
| Berørte komponenter | Ny Supabase Edge Function, `js/render.js` (redigering) |
| Nye avhengigheter | API for språkmodell (tredjepart) |
| Sikkerhet og personvern | Send bare oppgavenavn og aldersgruppe. Ingen navn eller barnedata. Begrens antall kall per familie. Krever databehandleravtale. |
| Estimert arbeid | 3–4 dager |
| Prioritet | Low. Prøv faste maler (P-05) først. |

#### P-27 Kjøkkenskjerm

| | |
| --- | --- |
| Beskrivelse | En visning for et delt nettbrett. Alle barnas lister for i dag vises, og barnet trykker på sin fugl og en firesifret PIN for å huke av. |
| Brukerbehov | Barn uten egen telefon. Felles oversikt hjemme. |
| Brukerverdi | Middels for familier med små barn |
| Konkurranseverdi | Middels. Skylight selger det som maskinvare [K]. |
| Inspirasjon | Skylight |
| Teknisk kompleksitet | Middels. Nettbrettet trenger en egen, begrenset økt. |
| Berørte komponenter | `js/render.js`, `js/app.js`, `supabase/schema.sql` (begrenset rolle for enheten) |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Enhetens økt kan bare huke av, ikke se penger eller endre noe. PIN begrenses i antall forsøk. |
| Estimert arbeid | 4–6 dager |
| Prioritet | Low |

#### P-28 Pengetips i små doser

| | |
| --- | --- |
| Beskrivelse | Ved godkjenning vises én kort setning om penger tilpasset alder («Spar litt av hver lønn, så vokser det.»). |
| Brukerbehov | Lære om penger uten leksjoner |
| Brukerverdi | Lav |
| Konkurranseverdi | Lav. Gimi har over 40 leksjoner [K]. |
| Inspirasjon | Gimi |
| Teknisk kompleksitet | Lav |
| Berørte komponenter | `js/render.js`, en liste med tips |
| Nye avhengigheter | Ingen |
| Sikkerhet og personvern | Ingen |
| Estimert arbeid | 1 dag |
| Prioritet | Low |

#### P-29 Plass i appbutikkene

| | |
| --- | --- |
| Beskrivelse | Legg PWA-en i Google Play som Trusted Web Activity. App Store krever et native skall, for eksempel Capacitor. |
| Brukerbehov | Foreldre leter i appbutikken, ikke på en nettadresse. |
| Brukerverdi | Middels |
| Konkurranseverdi | Middels til høy for å bli funnet |
| Inspirasjon | Alle konkurrentene |
| Teknisk kompleksitet | Middels for Google Play. Høy for App Store, med gjennomgang og krav til personvernetiketter. |
| Berørte komponenter | `manifest.webmanifest`, nytt Android-prosjekt, `.well-known/assetlinks.json` |
| Nye avhengigheter | Bubblewrap eller Capacitor (verktøy for bygging) |
| Sikkerhet og personvern | Krever personvernerklæring (P-02) og riktige etiketter i butikkene. |
| Estimert arbeid | 3–5 dager for Google Play |
| Prioritet | Low |

### 11.7 Funksjoner som ikke bør implementeres

| # | Funksjon | Hvorfor ikke [Vu] |
| --- | --- | --- |
| N-01 | Toppliste mellom søsken eller familier | Skaper press mellom barn. Søsken har ulik alder og ulike uker. Ukelønn har det, og det er et bevisst skille. |
| N-02 | Debetkort, bankkonto eller betaling i appen | Krever konsesjon fra Finanstilsynet og kontroll av kunder. Bankene gjør det allerede. Ukelønn har valgt det bort [V]. |
| N-03 | Kjæledyr som blir sultent, syk eller dør | Tap og skyld er manipulerende overfor barn (ICO om nudging [K]). |
| N-04 | Tilfeldige premier og lootbokser | Spillmekanikk som ligner pengespill, hører ikke hjemme i en app om penger for barn. |
| N-05 | Reklame, analyseverktøy eller SDK-er som sporer | Ødelegger personvernfortrinnet. |
| N-06 | Chatbot for barnet | Sender barnets data til en tredjepart og erstatter den voksne. |
| N-07 | Erfaringspoeng som egen valuta | Kroner er allerede valutaen. To valutaer forvirrer. |
| N-08 | Rekke per dag | Barnet er borte halve tiden. Daglig press passer ikke delt bosted. |
| N-09 | Familiekalender, handleliste og måltider | Cozi og andre gjør det bedre. Det vanner ut appen. |
| N-10 | Funksjoner bak betalingsmur | Den vanligste klagen i kategorien [K]. Hvis appen skal koste noe, bør det være en liten engangssum eller et frivillig bidrag. |

---

## 12. Anbefalt roadmap

Fasene følger planen for «flere familier». P-04 er fase 3 i den planen, og P-02 og Storage er fase 4. Tiltakene i handlingsplanen i `CODE_REVIEW.md` går parallelt og er nevnt der de er en forutsetning.

### Fase 1: Quick wins (2–3 uker, 10–13 dager)

**Mål:** Appen virker og føles god for dagens familie og for pilotfamiliene.

| Rekkefølge | Tiltak | Merknad |
| ---: | --- | --- |
| 1 | SEC-04, så P-01 | Fjern navn fra loggen før påminnelsen skrus på |
| 2 | P-10, visningen og valget | Valget om automatisk innsending kom etter at regelendringen ble godkjent. Det er av som standard |
| 3 | P-07 | Godkjenn-skjermen |
| 4 | P-08 | Godkjent-øyeblikk med takk |
| 5 | P-06 | Kontrast og fokus |
| 6 | P-11 og P-09 | Barnets skjermer og ryddigere foreldrevisning |

**Ferdig når:** Påminnelsen er levert i fire uker på rad, og en forelder kan godkjenne riktig uten å lese hjelpeteksten.

### Fase 2: Konkurransedyktig produkt (8–10 uker, 35–50 dager)

**Mål:** En ny familie kommer i gang på tre minutter, får varsler og kan stole på dataene.

| Rekkefølge | Tiltak | Avhenger av |
| ---: | --- | --- |
| 1 | P-03 | Ingenting. Gjøres først, så nye funksjoner bygger på trygg lagring. |
| 2 | P-04 (fase 3 av «flere familier») | P-03 |
| 3 | P-05 | P-04 |
| 4 | P-02 (en del av fase 4 av «flere familier») | P-04, fordi sletting og eksport må dekke koder og flere familier |
| 5 | P-16 | P-02, fordi varslene skal være uten innhold fra start |
| 6 | P-12 | Ingenting |
| 7 | P-15 | Henting side for side i `loadCloud` |
| 8 | P-13 | Undersøkelse av lenker fra Vipps |

**Ferdig når:** Fem pilotfamilier har brukt appen i fire uker uten hjelp. Minst 70 % av ukene er sendt inn i tide. Ingen avhuking har gått tapt.

### Fase 3: Differensiering (8–10 uker)

**Mål:** Den beste appen for barn med to hjem, og den eneste der barnet kan by på jobber.

| Rekkefølge | Tiltak | Avhenger av |
| ---: | --- | --- |
| 1 | ARC-01: én fasit for ukereglene | Ingenting |
| 2 | P-20 | ARC-01 |
| 3 | P-19 | P-03, P-04 og P-20. Og en vurdering av personvernkonsekvenser. |
| 4 | P-21, P-22 og P-24 | Ingenting. Kan gjøres i hvilken som helst rekkefølge. |
| 5 | P-25 | Tegning |
| 6 | P-23 | Familier med flere barn i piloten |

**Ferdig når:** Minst tre familier der barnet bor i to hjem, bruker koblingen, og begge hjem sier at den gjør hverdagen enklere.

### Fase 4: Langsiktig utvikling

| Tiltak | Avhenger av |
| --- | --- |
| Bilder i Supabase Storage (fase 4 av «flere familier», løser PERF-01) | P-02 |
| P-14 | Storage |
| P-18 | ARC-01 |
| P-17 | P-03 |
| P-29 | P-02 og P-04 |
| P-27 | P-04 |
| P-26 og P-28 | P-05 (maler først) og P-12 |
| Nynorsk og engelsk | Tekstene samlet på ett sted |
| Samarbeid med organisasjoner for delte familier | Fase 3 |

### Avhengigheter samlet

- **SEC-04** før **P-01**.
- **P-03** før **P-17** og **P-19**.
- **P-04** før **P-05**, **P-19**, **P-27** og **P-29**.
- **P-02** før familier utenfor piloten slipper til, og før **P-29**.
- **ARC-01** før **P-20**, valget i **P-10** og **P-18**.
- **Storage** før **P-14**.
- **P-20** før **P-19**.
- **P-16** gjør **P-08** og **P-13** bedre, men kreves ikke.

### Hva som bør måles

Uten analyseverktøy, bare tall fra familiens egne data og aggregert per familie:

- Andel uker sendt inn i tide
- Andel oppgaver sendt tilbake
- Tid fra innsending til godkjenning
- Tid fra godkjenning til betalt
- Antall anbud per barn per måned, og hvor mange som blir godkjent
- Familier som fortsatt er aktive etter 4 og 12 uker
- Påminnelser som faktisk er levert

---

## 13. Kilder og referanser

Alle kilder ble hentet 4.–5. desember 2026.

### Ukelønn (lest direkte)

- https://www.ukelonn.no/
- https://www.ukelonn.no/priser
- https://www.ukelonn.no/funksjoner
- https://www.ukelonn.no/hjelp
- https://www.ukelonn.no/vilkar
- https://www.ukelonn.no/wiki/
- https://www.ukelonn.no/wiki/faq/general
- https://apps.apple.com/app/id6444419148 (via søk)

### Norske og nordiske konkurrenter

- Kroni: https://apps.apple.com/no/app/kroni-allowance-chores/id6764500652, https://mwm.ai/apps/kroni-allowance-chores/6764500652
- Gimi: https://www.nordea.no/privat/vare-produkter/nettbank-og-mobilbank/gimi.html, https://www.nordea.com/no/nyheter/inngar-samarbeid-med-lommepenge-app-for-a-styrke-okonomisk-forstaelse-blant-unge, https://apps.apple.com/gb/app/gimi-pocket-money-app/id935778197, https://www.swedbank.se/privat/vara-kundpaket/barn-och-ungdomar/gimi.html
- Spink: https://apps.apple.com/us/app/-/id1211122525, https://www.bytt.no/artikler/forbruker/a-zkjy/bankkort-og-vipps-til-barn-her-er-aldersgrensene-kravene-og-foreldrekontrollen-du-ma-kunne
- DNB: https://www.dnb.no/dnbnyheter/no/din-okonomi/lommepenger

### Internasjonale konkurrenter

- Revolut <18: https://help.revolut.com/en-AU/help/profile-and-plan/revolut-junior/revolut-junior-for-parents/revolut-18-challenges/, https://www.revolut.com/revolut-under-18-benefits-parents-and-guardians
- Greenlight: https://www.trustpilot.com/review/greenlight.com, https://www.finder.com/kids-banking/greenlight, https://creditdonkey.com/greenlight-review.html, https://www.consumeraffairs.com/finance/online-banks/greenlight.html
- BusyKid: https://www.finder.com/kids-banking/chores-and-allowance-apps, https://www.creditdonkey.com/busykid-review.html, https://www.macworld.com/article/3212254/busykid-review.html
- Joon: https://apps.apple.com/app/id1482225056, https://www.choosingtherapy.com/joon-app-review/, https://neurolaunch.com/joon-app-review/, https://neurolaunch.com/joon-app-price/
- S'moresUp: https://www.commonsensemedia.org/app-reviews/smoresup-best-chores-app, https://apps.apple.com/us/app/id1287367596, https://smoresup.zendesk.com/hc/en-us/articles/360052790033-S-moresUp-Subscription-Plans-and-Options
- Homey: https://www.commonsensemedia.org/app-reviews/homey-chores-and-allowance, https://apps.apple.com/us/app/id1033286805
- KidKarma: https://apps.apple.com/us/app/id1535173748, https://kidkarma-app.pages.dev/blog/top-co-parenting-apps/
- Raccoon Kids: https://apps.apple.com/app/id6753752179, https://chatgate.ai/post/raccoon-kids
- NatWest Rooster Money: https://www.roostermoney.com/pricing, https://www.roostermoney.com/feature/chore-app/, https://support.roostermoney.com/en/articles/6292430-how-does-natwest-rooster-money-work, https://www.finder.com/uk/roostermoney-review
- Cozi: https://cozi.com/?p=40227, https://apps.apple.com/app/id407108860
- Skylight: https://greenlight.com/learning-center/reviews/skylight-calendar-review, https://reviewed.com/parenting/content/skylight-calendar-review-perfect-busy-families, https://myskylight.com/how-to-manage-chores-and-family-tasks-with-skylight-calendar
- Habitica: https://www.commonsensemedia.org/app-reviews/habitica-gamified-task-manager, https://screenwiseapp.com/guides/gamifying-chores-making-daily-tasks-fun, https://www.internetmatters.org/advice/apps-and-platforms/wellbeing/habitica/
- Tiimo: https://apps.apple.com/no/app/id1480220328?l=no, https://neurolaunch.com/tiimo-review/
- Chorsee: https://apps.apple.com/app/id1611068600
- 2Houses og andre samværsapper: https://www.sheknows.com/parenting/articles/2004742/best-co-parenting-apps/
- Bransjeoversikter: https://greenlight.com/best-chore-apps-for-families, https://growtide.pages.dev/blog/best-chore-apps-for-kids-2026.html, https://www.producthunt.com/p/habithero-gamified-chores/habithero-gamified-chores

### Forskning, regulering og statistikk

- Betaling for husarbeid: https://www.unsw.edu.au/newsroom/news/2026/08/chores-or-no-chores-economic-psychology-of-giving-kids-pocket-money
- Selvbestemmelsesteorien: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC3353314/, https://greatergood.berkeley.edu/article/item/like_chores
- Husarbeid og eksekutive funksjoner: https://www.bps.org.uk/research-digest/doing-more-chores-linked-better-executive-functioning-kids-direction-effect-unclear
- Samtykkealder: https://www.recordinglaw.com/no/world-laws/world-data-privacy-laws/norway-data-privacy-laws/, https://www.medietilsynet.no/globalassets/dokumenter/horinger/2025-horingssvar/medietilsynets-horingssvar--endringer-i-personopplysningsloven--aldersgrense-for-barns-samtykke-ved-bruk-av-informasjonssamfunnstjenester.pdf
- ICO Children's Code om nudging: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/childrens-information/childrens-code-guidance-and-resources/age-appropriate-design-a-code-of-practice-for-online-services/13-nudge-techniques/
- Delt bosted: https://www.ssb.no/befolkning/barn-familier-og-husholdninger/artikler/delt-bosted-for-barn-etter-samlivsbrudd.nye-utviklingstrekk-og-kjennetegn, https://arbeidogvelferd.nav.no/asset/2023/3/02-0323_Arbeid_og_velferd-NAV%20fastsetter%20barnebidraget%20for%20en%20stadig%20mindre,%20men%20s%C3%A5rbar%20gruppe..pdf

### Interne kilder

- Kodebasen på `main` (`3519f41`), særlig `js/logic.js`, `js/render.js`, `js/app.js`, `supabase/schema.sql` og `scripts/remind.mjs`
- `README.md`, `docs/regler.md`, `docs/arkitektur.md` og `AGENTS.md`
- `CODE_REVIEW.md` (funn-ID-er som OPS-01, SEC-01 og A11Y-02)
- Skjermbilder av fugleappen i prøvemodus, tatt 5. desember 2026

---

## 14. Begrensninger i analysen

1. **Nettilgang.** Miljøet tillot bare direkte lesing av ukelonn.no. Alt annet kommer fra søkemotorens sammendrag med URL. App Store, Google Play, Reddit og Trustpilot er ikke åpnet direkte. Påstander merket [K] er derfor ikke kontrollert mot kilden.
2. **Ingen konkurrentapper er installert eller prøvd.** Visuelt design er bare vurdert for fugleappen og for Ukelønn, ut fra skjermbildene på nettsiden.
3. **Priser spriker.** For Skylight, S'moresUp, Raccoon Kids, BusyKid og Joon oppgir kildene ulike priser. Priser i dollar gjelder USA.
4. **Brukerstemmer er tynne.** Klager og ønsker kommer mest fra tredjeparter og produsentenes egne blogger (GrowTide, KidKarma, HabitHero), som også er reklame. Søkene fant ingen Reddit-tråder direkte.
5. **Ukelønns sider motsier hverandre** om flere familier, Vipps og antall familier. Begge versjonene er gjengitt.
6. **Ikke juridisk rådgivning.** Status for forslaget om samtykkealder 15 år ble ikke funnet. Om kravene til universell utforming gjelder appen, må vurderes når den åpnes for andre.
7. **Ingen brukertesting.** UX-vurderingen er gjort av én analytiker i prøvemodus i Chromium på mobilstørrelse. Skymodus med ekte innlogging, Safari på iPhone og skjermleser er ikke prøvd i denne runden. Kontrasttallene er beregnet i kodegjennomgangen.
8. **Estimatene er grove** og gjelder én utvikler som kjenner koden.
9. **Markedsstørrelsen er et grovt overslag** ut fra SSB- og NAV-tall.
10. **Mangler i kildelisten:** URL-en til Children's Chore ble ikke bevart. Om OurHome er lagt ned, kunne ikke bekreftes på nytt.
11. **Markedet endrer seg raskt.** Flere av appene kom i 2025–2026. Analysen gjelder per 5. desember 2026.

---

## Avslutning: hva som skal til for å bli best i klassen

Fugleappen kan ikke bli best på alt. Ukelønn er gratis, bred og i appbutikkene. Bankene har ekte penger. Den kan bli **best for barn med to hjem**, og **best på å gjøre barnet til en bidragsyter, ikke en arbeider**. Det krever sju ting [Vu]:

1. **Virke hver uke.** Påminnelsen må komme, ingen avhuking kan forsvinne, og godkjenningen må skrives helt eller ikke i det hele tatt (P-01 og P-03). Rettferdighet er posisjonen, og den tåler ingen feil i pengene.
2. **Starte på tre minutter.** Opprett familie, legg til barn med samværsplan, velg maler og logg barnet inn med QR (P-04 og P-05).
3. **Eie nisjen for to hjem.** Samværsplaner som passer virkelige avtaler, og to hjem som kan kobles rundt barnet uten å dele mer enn begge vil (P-20 og P-19).
4. **Gjøre barnet til bidragsyter.** Anbud 2.0, fredagsprat og en takk fra en voksen betyr mer enn mynter (P-21, P-22 og P-08).
5. **Personvern barnet kan forstå.** «Dette vet appen om meg», varsler uten innhold, bilder som slettes selv, og ingen sporing (P-02 og P-16).
6. **Være enkel.** Si nei til topplister, kort, kjæledyr som dør, betalingsmur og funksjoner fra familiekalendere (N-01 til N-10). Fjern støy fra skjermene som finnes (S-01 til S-08).
7. **Måle det som betyr noe**, uten analyseverktøy: uker sendt inn i tide, tid til godkjenning og familier som fortsatt er aktive etter 12 uker.

### Forventet score [Vu]

| Område | I dag | Etter fase 2 | Etter fase 3 |
| --- | ---: | ---: | ---: |
| Funksjonalitet | 68 | 78 | 84 |
| Brukervennlighet | 60 | 74 | 78 |
| Visuelt design | 72 | 78 | 82 |
| Mobilopplevelse | 68 | 76 | 78 |
| Brukerengasjement | 52 | 64 | 74 |
| Innovasjon | 72 | 74 | 86 |
| Personvern og sikkerhet | 58 | 78 | 82 |
| Konkurransedyktighet | 42 | 64 | 76 |
| **Snitt** | **61** | **73** | **80** |

Fase 1 og 2 gjør appen konkurransedyktig. Fase 3 gjør den unik. Tiltaksplanen er godkjent, og fase 1 er gjort i 1.6.0. Fase 2, 3 og 4 gjenstår.
