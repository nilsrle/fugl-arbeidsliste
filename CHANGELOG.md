# Endringslogg

## 1.20.0 – 2026-12-08

Rettet funnene fra kodegjennomgangen av 1.19.0, som handlet om ytelse (`CODE_REVIEW.md`, del 7). Gjennomgangen målte produksjonsdatabasen, bare med lesing, og en oppdiktet familie lokalt. Den forrige gjennomgangen ligger i git-historikken (`git show 79465de:CODE_REVIEW.md`).

- **Bildet til en oppgave kopieres ikke lenger inn i hver uke (PERF-07).** Bildet ligger bare på oppgaven i katalogen, og uken viser det derfra. Kopien i en gammel uke vises bare når oppgaven er slettet fra katalogen. `maintain_periods` og `child_action('pick')` lager uker uten bildet, og `schema.sql` tømmer kopiene som finnes. Med tre bilder per barn ville hver innlasting ellers vokst med rundt 45 MB i året.
- **En endring fra sanntid laster bare det den gjelder (PERF-08, punkt 1 og 2).** Før kjørte hver hendelse hele innloggingen på nytt, med 16–18 kall og all historikken. Nå leser appen bare radene hendelsen gjelder, med id. En sletting fjerner raden uten å lese noe. Medlemskapet, versjonen og telefonene med kode lastes ved innlogging, når appen kommer tilbake fra bakgrunnen og når dagen er ny. Har sanntid vært borte, lastes alle tabellene når den er tilbake. Det forelderen nettopp lagret, legges inn i radene appen har lest, så en annen hendelse ikke viser den gamle versjonen. Etter en handling hos barnet og en godkjenning leses bare tabellene den endrer. Nye funksjoner: `loadTables`, `refreshRows` og `applySaved` i `js/storage.js`, og `mergeWork` og `changeFromPayload` i `js/live.js`.
- **Tilgangsreglene i databasen sjekker tilgangen én gang per spørring (DB-01).** Nye funksjoner `member_families()`, `parent_families()` og `visible_children()` gir listene én gang, og reglene bruker `in (select …)`. `*_write` er delt i `insert`, `update` og `delete`, så lesing bare sjekker én regel. `members_read` bruker `(select auth.uid())`. Lokalt, med tre års historikk, tar den første siden med oppgaver 2,2 ms mot 14,5 ms, og opptellingen 0,7 ms mot 12,1 ms. Hvem som ser hva, er det samme. Tilgangstestene er uendret.
- **`claim_membership` skriver bare når noe er endret (DB-02).** Den slettede familien ryddes bare når det finnes en som er eldre enn sju dager. Ny indeks på `lower(email)` i `allowed_emails`.
- **Indekser på `child_id` (DB-03)** i `chore_instances`, `periods` (med `start_date`), `payouts` og `duty_checks`, og på `reminder_log.family_id`.
- **`reminder_log` er tatt ut av sanntid (RT-01).** Appen lyttet ikke på den.
- **Triggerfunksjonene kan ikke kalles direkte (DB-05).** `execute` er tatt fra `public`, `anon` og `authenticated`.
- **Lagringen ber bare om kolonnene den sjekker (PERF-12),** og rollen spørres bare når lagringen feiler, for å forklare feilen (PERF-06). Reglene i databasen stopper feil rolle uansett.
- **Appen regner ikke gjennom hele historikken ved hvert trykk (PERF-10).** `materialize` hopper over stengte uker med låste krav, og reglene for uker på rad og fanen Uker slår opp oppgavene i hver uke én gang (`indexInstances`). Formatene for beløp og datoer lages én gang. Det var mesteparten av tiden. Med tre års historikk tar `materialize` 0,9 ms mot 15,6 ms, og en tegning 0,7–2 ms mot 14–40 ms. Fanen Uker viser de siste 12 ukene og «Vis eldre uker». Penger viser alt som ikke er betalt, og de siste 12 som er betalt, med «Vis eldre utbetalinger».
- **Appen starter uten å vente på nettet (PERF-11, SEC-09 og PRIV-03).** Service workeren gir filer med `?v=` fra kopien, fordi innholdet bak en slik adresse aldri endres. Siden og `config.js` hentes fra nettet først, men kopien brukes hvis nettet ikke svarer innen tre sekunder. DM Sans ligger i `fonts/` med lisensen (OFL), og Supabase-biblioteket i `vendor/` med lisensene (MIT og 0BSD). Ingenting lastes lenger fra Google Fonts eller esm.sh, og personvernerklæringen sier det. `index.html` har `modulepreload` for modulene.
- **En påminnelse som henger, holder ikke de neste tilbake i seks timer.** `reminder.yml` har `timeout-minutes: 10`. En vanlig kjøring tar under et halvt minutt, men uten en grense stoppet GitHub den først etter seks timer, og `concurrency` holdt alle nye kjøringer tilbake så lenge. `actions/checkout` har `persist-credentials: false`, fordi jobben aldri pusher, så GitHubs token ikke ligger igjen i `.git/config` mens skriptet kjører. `worker/wrangler.jsonc` har den samme `compatibility_date` som workeren i Cloudflare (2026-12-05), så `wrangler deploy` ikke endrer den. Koden i workeren i Cloudflare er byttet til den i `worker/remind.js`. `worker/remind.test.mjs` sjekker tidsgrensen og `persist-credentials`.
- Ikke gjort: å laste bare de siste ukene ved oppstart (PERF-08, punkt 3). Uker på rad, saldoen, nedlastingen og fanen Uker trenger alle ukene, og historikken lastes nå bare ved oppstart. Sanntid med Broadcast (RT-02) venter til det er flere familier. Opptellingen av radene (PERF-09) er beholdt: uten den merker ikke appen at Supabase gir færre rader enn den ba om, og etter DB-01 koster den under 1 ms. Se del 7 i `CODE_REVIEW.md`.
- Nye tester: `supabase/test/15-ytelse.sql` (familien Berg, `f-15`) sjekker at ingen uke får bildet, at `claim_membership` ikke skriver uten endring, at ingen regel kaller funksjonen per rad, hvem som ser hva, indeksene, rettighetene og publiseringen. `99-etter-ny-kjoring.sql` sjekker at kopiene er tomme etter en ny kjøring. I `js/`: radene fra sanntid, lagringen som legges inn, uker og utbetalinger bak «Vis eldre», bildet fra katalogen og reglene med og uten oppslag. `scripts/sw.test.mjs` sjekker kopien først, nettet først, tidsgrensen og at versjonen er lik i `sw.js`, `index.html` og `personvern.html`.
- **Databasen er 1.20.0.** Kjør hele `supabase/schema.sql` på nytt i Supabase → SQL Editor. Rekkefølgen er fri. 1.19.0 av appen virker med den nye databasen, men viser ikke bildet i ukene før appen er oppdatert. Til filen er kjørt, får foreldrene en gul stripe, og 1.20.0 av appen virker med den gamle databasen.
- Hurtigbufferen heter `kryssav-v33`, og skriptene hentes som `?v=33`.

## 1.19.0 – 2026-12-08

Rettet åtte funn fra en ekstern kodegjennomgang av 1.18.1. Se vedlegg C i `CODE_REVIEW.md`.

- **Barnets telefon laster ikke lenger familien om og om igjen (LIVE-01).** Når barnet lastet familien, skrev databasen de åpne ukene på nytt, selv om ingenting var endret. Det ga en ny hendelse fra sanntid, og telefonen lastet familien igjen et halvt sekund senere, om og om igjen så lenge appen var åpen. Nå skriver `maintain_periods` bare når noe er endret.
- **To foreldre overskriver ikke hverandre (SAVE-01).** Endrer den ene navnet på et barn og den andre påminnelsen, fra hver sin telefon uten å laste på nytt, blir begge endringene stående. Før ble hele raden sendt, så den siste lagringen satte tilbake det den første hadde endret. Det gjelder voksne, barn, oppgaver, plikter og familiens innstillinger. Endrer begge det samme feltet, vinner den siste.
- **Godkjenning sjekker hvem som skal betale (PAY-01).** Har en annen forelder byttet betaler etter at Godkjenn ble åpnet, godkjennes ingenting, og forelderen får beskjed om å se over og godkjenne på nytt. Ny funksjon `payer_for` i databasen, som regner som `payerFor` i appen.
- **Teksten i et skjema blir ikke borte når innloggingen fornyes (AUTH-01).** Appen laster familien på nytt bare når kontoen er en annen, eller når den logges ut. Før skjedde det også når Supabase fornyet innloggingen, omtrent hver time.
- **Påminnelsen sendes ikke to ganger til de som fikk den (NOTIFY-01).** Svarer ntfy feil for én mottaker, prøver neste kjøring bare den. Ny kolonne `reminder_log.retry` med en hash av emnet, ikke emnet.
- **Bygget sletter ikke kildefilene (BUILD-01).** `scripts/build-site.mjs` stopper hvis målet er repoet, en mappe over det eller en annen mappe i repoet enn `_site`.
- **Service workeren gir det nye svaret selv når hurtigbufferen er full (SW-01).** Før fikk siden den gamle kopien hvis lagringen i cachen feilet.
- **Ingen fast dato eller eksempeladresser i koden (DEMO-01).** Prøvemodus og et nytt barn i databasen starter i dag med én uke om gangen, som en ny familie fra `create_family`. Før var standarden en fast dato og annenhver uke. `schema.sql` legger ikke lenger inn tre eksempeladresser første gang. README viser hvordan den første e-posten legges inn. Skjemaet for et nytt barn foreslår 7 og 6.
- Ikke gjort: forslagene om lagring i én transaksjon, egen innlasting av uken som går nå, og tester i nettleser. De står i `CODE_REVIEW.md`.
- Nye tester: vedlikehold uten endring, `payer_for` og betaler ved godkjenning (`supabase/test/14-sanntid-og-betaler.sql`), to foreldre som lagrer samtidig (`js/storage.test.js`), fornyet innlogging (`js/live.test.js`), varsel som feiler for én mottaker (`scripts/remind.test.mjs`), mål for bygget (`scripts/build-site.test.mjs`), cache som feiler (`scripts/sw.test.mjs`) og standardplanen (`js/logic.test.js`, `02-familiedata.sql`, `14-sanntid-og-betaler.sql`). Testene for godkjenning setter betaleren på uken. Testene av reglene bruker en fast ukeplan (`TEST_PLAN`).
- **Databasen er 1.19.0.** Familiens database i Supabase er alt oppdatert. Andre som har sin egen database, kjører hele `supabase/schema.sql` på nytt i Supabase → SQL Editor. Rekkefølgen er fri. Til filen er kjørt, får foreldrene en gul stripe, barnets telefon laster familien hele tiden som før, og påminnelsen sletter merket som i 1.18.0 når ingen fikk varselet.
- Hurtigbufferen heter `kryssav-v32`, og skriptene hentes som `?v=32`.

## 1.18.1 – 2026-12-06

Repoet heter nå `nilsrle/kryssav`, og appen ligger på https://nilsrle.github.io/kryssav/ . Koden i appen er uendret.

- **Den gamle adressen `https://nilsrle.github.io/fugl-arbeidsliste/` virker ikke lenger.** GitHub gir «404» og sender ikke videre. Legg appen på Hjem-skjerm på nytt fra den nye adressen. På iPhone må dere da logge inn på nytt med koden fra e-posten.
- **Bytt adressen i Supabase → Authentication → URL Configuration** (Site URL og Redirect URLs). Ellers sender Google-innloggingen og lenkene i e-posten til den gamle adressen.
- Workeren starter `nilsrle/kryssav` (`DEFAULT_REPO` i `worker/remind.js` og `GITHUB_REPO` i `worker/wrangler.jsonc`). Lim inn `worker/remind.js` på nytt i Cloudflare. Står `GITHUB_REPO` der med det gamle navnet, bytt den eller slett den. Tokenet trenger ikke endres.
- `package.json` heter `kryssav`.
- README har et nytt avsnitt, «Ny adresse», med stegene. README og AGENTS.md bruker det nye navnet og den nye adressen. Eldre oppføringer i endringsloggen og `docs/kodegjennomgang-2026-12-05.md` beholder det gamle navnet.
- Ingen endring i databasen eller hurtigbufferen. Databasen er fortsatt 1.18.0, og cachen heter fortsatt `kryssav-v31`.

## 1.18.0 – 2026-12-06

Rettet de logiske feilene fra kodegjennomgangen av 1.17.1 (`CODE_REVIEW.md`).

- **En uke uten oppgaver bryter ikke lenger rekken (LOGIC-01).** En uke der barnet ikke hadde noe å gjøre, verken teller eller bryter streaken. Det gjelder en ferieuke der foreldrene fjernet oppgavene, og en uke der søsken tok alle de felles oppgavene. Under Uker står det «Ingen oppgaver». En uke med et valg barnet ikke tok, bryter rekken som før. Ny funksjon `periodIsEmpty` i `js/logic.js`.
- **Påminnelsen teller bare det som ikke er huket av (LOGIC-02).** Har barnet huket av alt uten å sende inn, står det «Du har huket av alt. Husk å trykke Fullfør uke.» i stedet for «Du har fortsatt 7 oppgaver». Har familien slått på innsending ved ukeslutt, kommer det da ingen påminnelse.
- **Påminnelse på siste dag i uken (LOGIC-03).** Påminnelsen kommer også på barnets siste dag, til valgt klokkeslett, med tittelen «Siste dag i uken». Et barn med en kort uke uten den valgte ukedagen får nå også en påminnelse. Høyst én om dagen.
- **Påminnelsesskriptet tåler feil (OPS-07).** Dagen merkes før varselet sendes. Feiler merkingen, sendes ingenting, og neste kjøring prøver igjen. Svarer ntfy feil, slettes merket, så neste kjøring prøver igjen. Før kunne en feil i loggen gi det samme varselet mange ganger, stoppe påminnelsen for de andre familiene og gi foreldrene den gule stripen. Nå blir en feil en advarsel, de andre familiene får sin påminnelse, og tidspunktet lagres. Påminnelsen om betaling gjør det samme.
- **Påminnelsen henter bare det den trenger (PERF-05).** Bare åpne oppgaver, uten bilder og tekst, og bare dagens logg. Ukene og katalogen hentes ikke lenger. Før hentet den all historikk for alle familier hver gang.
- **Databasen godtar ikke et opphold som er like langt som syklusen (DATA-05).** Ny regel `children_stay_check` (`stay_days < cycle_days`), som appen allerede hadde.
- **Barnets feilmeldinger fra databasen sier «forslag» og «ny pris» (TEXT-01).** For eksempel «du har allerede 5 forslag som venter på svar» og «det er ingen ny pris å svare på». Appen sier «Navnet kan ha 80 tegn.».
- Påminnelsen kan slette i sine egne logger (`grant delete` på `reminder_log` og `pay_reminders` til `service_role`).
- Forklaringen under Mer → Varsler og under «Påminn meg» sier at påminnelsen også kommer siste dag.
- `publish` i `js/notify.js` tar en annen server, så testene av påminnelsen aldri sender til ntfy.sh (`NTFY_SERVER`).
- Nye tester: tomme uker, valg som ikke er tatt og felles oppgaver tatt av søsken (`js/logic.test.js`), påminnelsen med avhukede oppgaver, innsending ved ukeslutt og siste dag, merking før varsel, sletting av merket, at en feil ikke stopper de andre familiene og hva som hentes (`scripts/remind.test.mjs`), regelen for opphold og sletting i loggene (`supabase/test/`).
- **Kjør hele `supabase/schema.sql` på nytt i Supabase → SQL Editor.** Databasen er 1.18.0. Rekkefølgen er fri. Til filen er kjørt, får foreldrene en gul stripe, og påminnelsen sender som før, men kan ikke slette et merke når ntfy svarer feil. Da står det en advarsel i loggen.
- Hurtigbufferen heter `kryssav-v31`, og skriptene hentes som `?v=31`.

## 1.17.1 – 2026-12-05

Barnas fane Oppdrag sier ikke lenger «anbud» og «motbud». Barna skjønte ikke ordene. Inne i fanen heter det nå «arbeidsoppgave».

- Fanen heter fortsatt «Oppdrag».
- Skjemaet heter «Foreslå en arbeidsoppgave». Under står «Ser du noe hjemme som bør fikses? Si hva du vil gjøre, og hvor mye du vil ha for det.» Feltene heter «Hva vil du fikse?», «Hva er galt?», «Hvordan vil du fikse det?» og «Hvor mange kroner vil du ha?». Knappen heter «Send forslaget».
- Et motbud heter «Ny pris» hos barnet: «Du ba om 50 kr. En voksen vil gi deg 40 kr. Vil du gjøre det for 40 kr?»
- Listen heter «Arbeidsoppgavene dine». «En forelder ser på anbudet ditt» er nå «En voksen ser på forslaget ditt».
- I barnets liste under Oppgaver er raden merket «Din arbeidsoppgave», ikke «Ditt oppdrag».
- Forklaringen bak «?», beskjedene etter sending, trekking og svar, feilmeldingene i appen og «Dette vet appen om meg» bruker de samme ordene.
- Varslene til barnet heter «Du fikk ja til arbeidsoppgaven», «Ny pris på arbeidsoppgaven din», «Du fikk nei til arbeidsoppgaven» og «Arbeidsoppgaven er avlyst». Varselet om ny pris sier fortsatt «Svar under Oppdrag».
- Foreldrene ser fortsatt «oppdrag», «anbud» og «motbud» under Godkjenn, og varslene til de voksne er de samme.
- Noen sjeldne feilmeldinger kommer fra databasen (`child_action`) og sier fortsatt «anbud», «motbud» eller «oppdraget». Barnet ser dem bare etter 20 forslag på ett døgn, eller når skjermen er gammel. De er ikke endret, fordi det krever at schema.sql kjøres på nytt.
- Ny test: fanen heter Oppdrag, og innholdet i Oppdrag, Oppgaver og Meg sier aldri «oppdrag», «anbud» eller «motbud», i alle utfallene.
- Ny kodegjennomgang av 1.17.1 i `CODE_REVIEW.md`. Den gamle for 1.11.0 ligger i git-historikken (`git show 1151f86:CODE_REVIEW.md`). Nye funn: en uke uten oppgaver nullstiller streaken (LOGIC-01), påminnelsen teller oppgaver som er huket av (LOGIC-02), én feil i påminnelsesskriptet stopper resten og kan gi doble varsler (OPS-07), og påminnelsen henter all historikk hver gang (PERF-05). Ingen av dem er rettet ennå.
- Nytt dokument `docs/funksjonsforslag.md` med forslag til ny funksjonalitet fra et søk på nett, blant annet pause for et barn, påminnelse siste dag og varsler i appen.
- Hurtigbufferen heter `kryssav-v30`, og skriptene hentes som `?v=30`. Databasen er uendret.

## 1.17.0 – 2026-12-05

Ny designprofil. Målet er at barnet raskt finner neste oppgave og krysser den av, og at en forelder raskt ser hva som gjenstår. Alt står i `docs/designprofil.md`.

- Farger, skrift, avstander og hjørner er designtokens i `:root` i `css/app.css`: petrol `#073F3C` til knapper, aktive valg og avkrysning, oransje `#F5A623` til små fremhevinger, krem `#FAF8F2` som bakgrunn og blekk `#172E2D` til tekst, med egne tokens for sekundærtekst, skillelinjer, fokus, feil og fullført. All tekst har minst 4,5:1 i kontrast.
- Skriften er DM Sans fra Google Fonts, med systemfonten som reserve. Fredoka og Nunito er borte.
- Logoene: den liggende øverst hos forelderen og i personvernerklæringen, den stående på innloggingen. Logoen hos forelderen heter «KryssAv» for skjermlesere. Ikonene på hjemskjermen og i fanen er fuglen fra logoen på krem, sjekket med rund og avrundet beskjæring. Fuglen i appen er tegnet på nytt som logo-fuglen, med de samme antrekkene.
- Oppgaveraden: avkrysningen er en egen knapp på 48 x 48 px til venstre. En åpen oppgave har en tydelig petrol ramme. En fullført har hvit hake på petrol og lys grønn rad. Beløpet står under navnet, så navnet får plass. Den første som ikke er huket av, er merket «Neste». Innsendt og godkjent har samme hake, uten å være en knapp. Skjermlesere hører «Ferdig» eller «Ikke ferdig» og om knappen er trykket.
- Forelderen ser «Denne uken» under Oppgaver: barnets oppgaver denne uken, med det som gjenstår først og status med ord. Linjen «har huket av n av m» i katalogen er flyttet dit.
- En uke uten oppgaver sier «Ingen oppgaver denne uken» hos barnet og forelderen.
- Nettbrett, fra 760 px: uken til venstre og oppgavene til høyre, hos barnet og under Oppgaver, Penger og Uker hos forelderen. Radene er høyst 600 px brede. «Send inn» står nederst i oppgavekolonnen.
- Knapper, merkelapper, felt, faner, beskjeder, dialoger og prøvemodus bruker de nye fargene. «Venter» er lys oransje, ikke blå. Med 200 % tekst ruller ingen side sidelengs. I Windows med høy kontrast får haken systemfargene.
- Snakkeboblen «Du er en fugl!» er fjernet. Logoene og fuglen i toppen er ikke lenger knapper.
- Statuslinjen og bakgrunnen når appen starter, er krem (`theme-color` og manifestet).
- Nye tester: avkrysningen og raden (navn, `aria-pressed`, `checked`, én «Neste», to adskilte knapper), tomme uker, «Denne uken», logoene, og at fargene, skriften og logoene står der designprofilen sier.
- Hurtigbufferen heter `kryssav-v29`, og skriptene hentes som `?v=29`. Databasen er uendret.

## 1.16.0 – 2026-12-05

Appen heter KryssAv. Den skal flytte til kryssav.no når domenet er på plass.

- Navnet står i fanen i nettleseren, under ikonet på hjemskjermen, øverst på innloggingssiden, i veiledningen for Hjem-skjerm, i personvernerklæringen og i testvarselet. Maskoten heter fortsatt fuglen, og «Hei, {navn}» bruker barnets navn som før.
- Filene som lastes ned, heter `kryssav-{dag}.json`, `kryssav-utbetalinger-{dag}.csv` og `kryssav-{dag}-for-sletting.json`.
- Beskrivelsen i manifestet er «Oppgaver, godkjenning og lommepenger for barna.».
- Navnene brukerne ikke ser, er også byttet, fordi ingen brukte appen ennå. Det som lagres på telefonen, heter `kryssav-v1`, `kryssav-familie`, `kryssav-barn`, `kryssav-rolle` og `kryssav-sett-utbetaling`. Det som var lagret under `fugl-`-navnene, blir ikke flyttet, så prøvedata og valgt familie og barn er borte første gang 1.16.0 åpnes. Innloggingen blir stående.
- Hurtigbufferen heter `kryssav-v28`, og skriptene hentes som `?v=28`. De gamle `fugl-v…`-cachene slettes når den nye service workeren tar over.
- Oppsettet i `js/config.js` heter `window.KRYSSAV_CONFIG`, og eksportformatet er `kryssav-eksport`.
- Nye emner i ntfy begynner med `kryssav-`, og sanntidskanalen heter `kryssav-{familie}`. Emnene som allerede er lagret, virker som før.
- Workeren heter `kryssav-paminnelse` i `worker/wrangler.jsonc`. Den som ligger i Cloudflare, virker som før. README sier hvordan den kan få nytt navn uten at påminnelsen starter to ganger.
- Nye tester: navnet står riktig i sidene, manifestet, innloggingen og testvarselet, og verken «Fugleappen», `FUGL_CONFIG` eller navn som begynner med `fugl-`, står i filene som publiseres. Service workeren sletter både `fugl-v…` og `kryssav-v…`, men ikke andre cacher.
- Databasen er uendret. `schema.sql` har bare fått nytt navn i første linje, og trenger ikke kjøres. Databasen bruker fortsatt `fugl.` i noen interne innstillinger.
- Utenfor repoet: bytt appnavnet i Google (Branding), og i e-postene i Supabase hvis det gamle navnet står der. Se README, «Navnet KryssAv».

## 1.15.0 – 2026-12-05

Innloggingen og kodene for å bli med, etter funn i `CODE_REVIEW.md`.

- Får noen ikke e-postkoden, sier appen hvorfor (OPS-04). Uten egen e-posttjeneste i Supabase sendes koden bare til medlemmer av Supabase-teamet. Da ber appen om Google-innlogging eller en kode fra en voksen. Appen sier også fra når det er sendt for mange koder, når det må gå et minutt, når adressen ser feil ut, og når nettet er borte. Før sto det bare «Kunne ikke sende koden.». Svaret fra Supabase og e-postadressen står aldri i feilen.
- Flere trykk på «Send kode» sender én e-post, og «Sender koden …» vises mens den venter. Hvert forsøk får sitt eget token fra sjekken mot roboter (CODE-03).
- Ved utlogging glemmer telefonen familien, barnet og hvilke utbetalinger som er feiret (CODE-04). Prøvedataene blir stående.
- En kode for en voksen gjelder i 5 minutter, ikke 15 (SEC-11). Appen spør før den lager koden, og viser den med en advarsel om at den gir full tilgang. De voksne får varselet «Ny forelder» når noen kommer inn med en slik kode, med familiens navn og hvem som laget koden. En e-post som står som barn i familien, kan ikke bruke en kode for en voksen.
- Hvem som opprettet en familie, og når, kan ikke endres fra appen (SEC-13). Før kunne en forelder gi bort en familie og opprette flere enn tre.
- `schema.sql` må kjøres i Supabase → SQL Editor. Rekkefølgen er fri.
- Nye tester: feilmeldingene for e-postkoden, advarselen på koden for en voksen, og i databasen koden for en voksen (5 minutter, varsel, barnets e-post) og `created_by`. Nettlesersjekk av flere trykk, spørsmålet før koden og utloggingen.
- Service workeren bruker `fugl-v27`.

## 1.14.0 – 2026-12-05

Påminnelsen startes fra Cloudflare, og foreldrene ser når den kjørte sist (OPS-03 i `CODE_REVIEW.md`).

- GitHub kjørte den planlagte påminnelsen bare én eller to ganger i døgnet, ikke to ganger i timen. De fleste påminnelsene falt bort, og kjøringene var grønne. Nå starter en Cloudflare Worker (`worker/remind.js`) jobben 8 og 38 minutter over hver time. Workeren ber bare GitHub kjøre `reminder.yml` (`workflow_dispatch`). Påminnelsen kjører fortsatt i GitHub Actions, og nøkkelen til Supabase ligger bare der. Workeren trenger et fine-grained token med «Actions: Read and write» på repoet. Planen i GitHub er beholdt som reserve. Se README, «Start påminnelsen fra Cloudflare».
- Hver kjøring som har lest tabellene og sjekket familiene, lagrer når den kjørte, med den nye databasefunksjonen `reminder_ran`. Bare service-nøkkelen kan kalle den. Under Mer → Varsler står «Påminnelsen kjørte sist …». Er det mer enn tre timer siden, får foreldrene en gul stripe øverst. Barnet ser ingen av delene.
- Run workflow har et valg, «Send testvarsel nå …». Det er ikke krysset av som standard. Før var hver manuelle kjøring et testvarsel. Workeren sender aldri testvarsel.
- Mangler hemmelighetene i GitHub, blir en vanlig kjøring rød også når workeren startet den. Før gjaldt det bare kjøringer fra planen.
- `schema.sql` må kjøres i Supabase → SQL Editor. Rekkefølgen er fri: 1.13.0 av appen virker med den nye databasen, og med den gamle databasen går påminnelsen som før, med en gul advarsel i loggen om at tidspunktet ikke er lagret. Sett opp workeren når 1.14.0 er på `main`.
- Nye tester: tilgangen til `reminder_ran` og at tidspunktet beholdes når `schema.sql` kjøres på nytt (`01-tilgang.sql`, `99-etter-ny-kjoring.sql`), at påminnelsen lagrer tidspunktet og tåler en eldre database (`scripts/remind.test.mjs`), workeren med en falsk `fetch` (`worker/remind.test.mjs`), den gule stripen (`reminderWarning`), tidspunktet i norsk tid (`formatMoment`) og linjen under Varsler.
- Service workeren bruker `fugl-v26`.
- README: stegene for workeren bruker navnene i Cloudflare-dashbordet («Create application → Start with Hello World!»). Å skru av adressen er valgfritt.

## 1.13.0 – 2026-12-05

Rettelser etter kodegjennomgangen av 1.11.0 fra 5. desember (FUGL-01 til FUGL-05). Gjennomgangen står uendret i `docs/kodegjennomgang-2026-12-05.md`.

GitHub Pages publiserer bare appen (FUGL-01):

- `pages.yml` laster ikke lenger opp hele repoet. `scripts/build-site.mjs` kopierer sidene, skriptene, stilarket, manifestet, service workeren og ikonene til `_site`, og bare den publiseres. README, `supabase/`, `docs/`, testene og skriptene er ikke lenger på nettstedet. Adressene er de samme.
- Bygget stopper hvis en side, manifestet, `sw.js` eller et skript peker på en fil som ikke er med. `scripts/build-site.test.mjs` sjekker det, og at README, SQL og tester ikke kommer med.
- Dokumentasjonen bruker et oppdiktet barn, en oppdiktet familie og oppdiktede datoer i eksemplene på ukeplanen. Filene som ble publisert før, ligger fortsatt i Git-historikken.

Godkjenning og tilbakesending fra to telefoner (FUGL-02):

- «Send tilbake» og «Avvis» lagres av den nye databasefunksjonen `send_back`, med samme lås på uken som `approve_week`. Den sjekker at den som sender, er forelder i familien, og at alle oppgavene fortsatt venter. Har en annen forelder godkjent eller sendt tilbake i mellomtiden, lagres ingenting, appen laster uken på nytt og sier at uken er endret. Før gikk tilbakesendingen gjennom den vanlige lagringen, som ikke sjekket hva som var lagret, så en godkjent oppgave kunne bli åpen igjen mens utbetalingen sto.
- `approve_week` godkjenner bare oppgaver som fortsatt venter når de lagres. Sender en annen telefon tilbake samtidig, stopper godkjenningen i stedet for å godkjenne over den.
- Den vanlige lagringen kan ikke lenger endre status, beløp eller uke på en godkjent oppgave, åpne en oppgave som er «ikke gjort», eller godkjenne. Bare `approve_week` og `send_back` endrer en vurdering (`guard_instance` og flagget `fugl.review`).
- Mangler `approve_week` eller `send_back` i databasen, lagrer appen ikke lenger med den vanlige lagringen. Den sier at databasen ikke er oppdatert.
- Barnet får varsel om tilbakesendingen bare når den er lagret, som før.
- Nye databasetester i `13-tilbakesending.sql` med den oppdiktede familien Fjell: tilgang, gyldig tilbakesending, begge rekkefølgene, uke som er over, vanlig lagring som prøver å overstyre, og at godkjente oppgaver og utbetalinger stemmer. `supabase/test/samtidig/` kjører to tilkoblinger samtidig, der den ene holder en lås. Prøvemodus lagrer som før.
- `schema.sql` må kjøres i Supabase → SQL Editor **før** appen publiseres. 1.12.0 av appen virker med den nye databasen. Med den gamle databasen kan 1.13.0 av appen ikke sende tilbake.

Loggen fra påminnelsen har ikke svar fra Supabase (FUGL-03):

- Feiler et kall, skriver `scripts/remind.mjs` bare tabellen eller funksjonen, HTTP-statusen og feilkoden, for eksempel `children → 403 (42501)`, og hintet som før. Før kom hele svaret fra Supabase med i feilmeldingen, og loggen i Actions er offentlig. Et svar som ikke er JSON, og andre feil, skrives uten tekst fra svaret. Kjøringen blir fortsatt rød.
- `scripts/remind.test.mjs` kjører påminnelsen mot en falsk Supabase som svarer med feil og oppdiktede verdier, og sjekker at koden og hintet står i loggen, men ikke verdiene eller nøkkelen.

Endringer fra en annen telefon kommer frem (FUGL-04):

- Kom en endring fra sanntid mens appen lagret, rett etter en lagring, eller mens et skjema var åpent, ble den forkastet. Da så telefonen den ikke før neste endring. Nå venter én innlasting til det er trygt, og flere endringer blir én innlasting. Det som er skrevet i skjemaet, blir stående. Byttes familien, eller logger noen ut, glemmes den.
- Den nye `js/live.js` holder køen. `js/live.test.js` tester den med en falsk klokke.

Bare Fugleappens egne cacher slettes (FUGL-05):

- Når en ny versjon tar over, sletter `sw.js` bare de gamle `fugl-v`-cachene. Før slettet den alle cacher på adressen, også cachene til andre GitHub Pages-sider på samme adresse. `scripts/sw.test.mjs` tester det med falske cacher.

Annet:

- Hurtigbufferen er `fugl-v25`, og skriptene hentes som `?v=25`. `js/live.js` er med i importkartet, i `sw.js` og i bygget.

## 1.12.0 – 2026-12-05

Sletting av en familie kan angres i sju dager, og telefonen laster ned alt familien har før noe slettes (DATA-03 i `CODE_REVIEW.md`). Den nye kodegjennomgangen av 1.11.0 er med.

Myk sletting av en familie:

- «Slett hele familien» sletter ikke lenger alt med en gang. Ingen kommer inn i familien, kodene slettes, og de voksne med emne får «Familien er slettet» med hvem som gjorde det.
- I sju dager ser en forelder som var med, kortet «Slettet familie» med «Angre sletting», både i appen og på startsiden, som da heter «Familien er slettet». Den som angrer, henter tilbake familien med alle som var med, og de voksne får varsel.
- Etter sju dager slettes alt for godt. Det skjer neste gang noen logger inn eller påminnelsen kjører (`purge_deleted_families`). En slettet familie får ingen påminnelser.
- Databasen: `families.deleted_at` og `deleted_by`, tabellen `deleted_members`, de nye `restore_family` og `purge_deleted_families` (bare service-nøkkelen), og vakten `guard_family_deletion`, så ingen kan sette datoen for slettingen selv. `claim_membership` gir listen `deleted`, og invitasjoner til en slettet familie vises ikke og kan ikke godtas. Tilgangen følger `members` som før, så ingen tilgangsregel er endret.

Nedlasting før sletting:

- Før et barn eller familien slettes, laster telefonen ned alt familien har som `fugleappen-{dag}-for-sletting.json`. Det er den samme filen som «Last ned» under Mer → Konto og personvern. Et barn slettes fortsatt for godt med en gang, men alt barnet hadde, står i filen.

Dokumentasjon:

- `CODE_REVIEW.md` er skrevet på nytt for 1.11.0, med modenhet per område, funn etter alvor (P0, P1, P2) og en handlingsplan med fem steg. De tre kritiske: påminnelsen har bare kjørt én til to ganger i døgnet fra GitHub Actions, så de fleste påminnelsene blir aldri sendt (OPS-03). E-postkoden kommer bare frem til medlemmer av Supabase-teamet uten egen SMTP, og det må sjekkes (OPS-04). Sletting av et barn eller en familie kan ikke angres, og det finnes ingen automatisk sikkerhetskopi (DATA-03, delvis rettet her). Funnene fra 1.5.0 står med status i vedlegg A, med de samme ID-ene.
- `PRODUCT_ANALYSIS.md` viser til handlingsplanen i den nye gjennomgangen i stedet for fasene A, B og C, og sier at CAPTCHA kom i 1.11.0.
- README, `personvern.html`, `docs/regler.md`, `docs/arkitektur.md`, `docs/sikkerhetskopi.md` og AGENTS.md beskriver angrefristen. README sa fortsatt at et barn ikke kan slettes i appen. Det er rettet.

Annet:

- Nye databasetester i `12-sletting-og-invitasjoner.sql` og `99-etter-ny-kjoring.sql`, og `01-tilgang.sql` sjekker at `anon` og en fremmed ikke kan kalle de nye funksjonene. `render.test.js` sjekker kortet «Slettet familie» med tekst som prøver å bli HTML.
- Hurtigbufferen er `fugl-v24`, og skriptene hentes som `?v=24`.
- `schema.sql` må kjøres i Supabase → SQL Editor **før** merge. Den virker også med 1.11.0 av appen. Kjøres den etter, sier 1.12.0 av appen at slettingen kan angres, mens databasen fortsatt sletter alt med en gang.

## 1.11.0 – 2026-12-05

Den siste delen før andre familier kan slippe til: ingen blir med i en familie uten å svare ja (SEC-06), en forelder kan slette et barn eller hele familien (P-02), appen har en personvernerklæring, og innloggingen kan ha en sjekk mot roboter med Cloudflare Turnstile (SEC-08). Brukeren valgte Turnstile.

Invitasjoner (SEC-06):

- En e-post i familielisten er nå en invitasjon. Den som logger inn, ser «Invitasjon: Berg vil ha deg med som Ola» og trykker «Bli med» eller «Nei takk». Før ble kontoen med av seg selv.
- `claim_membership` gir listen `invites` og legger ikke inn medlemskap. `accept_invite` legger det inn. `decline_invite` fjerner e-posten fra familielisten. Begge krever bekreftet e-post. `handle_new_user` gjør ingenting lenger.
- Kontoer som allerede er med, merker ingen forskjell. Endres rollen eller barnet i familielisten, følger kontoen med som før.
- Fjernes en forelder fra familielisten, eller blir en forelder barn, får de voksne varselet «En forelder er fjernet» med navnet og hvem som gjorde det. E-posten står ikke i varselet.

Sletting (P-02):

- Mer → Barna, trykk på barnet og «Slett …» nederst. Ukene, utbetalingene, anbudene, sparemålene, pliktene, påminnelsene, kontoene og oppgavene bare barnet har, slettes. Felles oppgaver blir. En felles oppgave barnet hadde tatt i en uke som ikke er stengt, blir ledig igjen. Det siste barnet kan ikke slettes alene. Databasen gjør det i én transaksjon (`delete_child`). I prøvemodus gjør `removeChild` det samme.
- Mer → Konto og personvern → «Slett hele familien». Familiens navn må skrives. `delete_family` sletter alt familien har, uten varsler. Kontoene i Supabase blir, men er ikke med i familien lenger.
- Begge spør først.

Personvern:

- Ny side `personvern.html`: hvem som er ansvarlig og hvordan han nås, at databasen ligger i Irland (EU), hva appen lagrer og hvorfor, hvilke tjenester som får opplysninger, hvor lenge, og hvordan familien ser, tar med, retter og sletter dataene. Lenken står på innloggingen, «Ikke med ennå», Mer → Konto og personvern og Meg.
- «Hva appen lagrer» sier hvor et barn og familien slettes, og at Cloudflare Turnstile ser innloggingen når den er på.

CAPTCHA (SEC-08):

- `turnstileSiteKey` i `js/config.js`. Tom streng betyr av. Site key fra brukerens Cloudflare-konto er lagt inn. Med en site key får e-postkoden og innloggingen med kode et token fra Turnstile. Feiler Turnstile, sendes innloggingen uten token, og Supabase avgjør. De fleste ser ingenting. Vil Cloudflare at personen trykker, kommer en liten boks nederst på skjermen.
- Rekkefølgen står i README: site key i appen først, så secret key i Supabase → Authentication → Attack Protection. Ellers stopper Supabase innloggingen med e-post og kode. Brukeren har lagt inn begge.

Innloggingssiden:

- Øverst står det kort hva appen er: oppgaver hjemme som blir til lommepenger, at barna huker av og voksne godkjenner og betaler, og at barna kan by på egne oppdrag og spare. Brukeren ba om det.

Ellers:

- Nye tester: `supabase/test/12-sletting-og-invitasjoner.sql`, Nils' invitasjon i `01-tilgang.sql`, `removeChild` i `js/logic.test.js`, og invitasjoner, sletting og innloggingen i `js/render.test.js`. De andre databasetestene svarer ja med `test.accept_invites()`.
- Hurtigbufferen er `fugl-v23`, og skriptene hentes som `?v=23`. `personvern.html` er med i hurtigbufferen.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor. Til den er kjørt, blir nye kontoer med av seg selv som før, og sletting gir beskjed om at databasen ikke er oppdatert.

## 1.10.0 – 2026-12-05

Nye familier kan komme i gang uten hjelp (P-04). En forelder kan opprette en familie i appen, lage koder for å bli med, og et barn kan logge inn med kode uten e-post. Den som er med i flere familier, kan bytte. Brukeren bestemte at alle som logger inn, kan opprette en familie, og at barnet kan bruke både kode og e-post.

Opprett en familie:

- `create_family` lager familien, én voksen, det første barnet med uke fra i dag hver uke, og forelderens konto. Den nye familien har ingen oppgaver.
- Det er av til det slås på i SQL Editor: `update public.app_settings set open_families = true;`. Da ser den som ikke er med i noen familie, «Opprett en ny familie». Forelderen ser det også under Mer.
- Bare en konto med bekreftet e-post kan opprette en familie. Høyst 3 per konto og 30 i timen til sammen.

Koder:

- Under Mer → Konto og personvern lager forelderen en kode for et barn eller en voksen. Koden har 10 tegn uten I, L, O og U, gjelder i 15 minutter og kan brukes én gang. Den lagres bare som en hash (`join_codes`). Høyst 20 koder per familie i døgnet.
- Den som ikke er med i noen familie, ser «Ikke med ennå» med feltet for koden. Under Mer og Meg står «Bli med i en annen familie med kode».
- En voksen må ha logget inn med e-post eller Google. E-posten legges i familielisten. Et barn med e-post havner også der.
- Et barn uten e-post kan logge inn med koden rett fra innloggingssiden når `codeLogin: true` står i `js/config.js` og Anonymous Sign-Ins er slått på i Supabase. Telefonen blir med som `via = 'code'`, og forelderen kan fjerne den under «Telefoner som logget inn med kode». Appen spør før en slik telefon logger ut.
- Etter 10 feil forsøk på en konto i timen, eller 300 til sammen på 10 minutter, avvises alle koder en stund (`code_attempts`).
- `claim_membership` beholder medlemskap fra en kode. En konto uten e-post og uten familie blir bedt om koden.

Flere familier:

- Den som er med i flere familier, bytter under Mer (forelder) eller Meg (barn). Rollen kan være forskjellig i hver familie.
- «Hva appen lagrer» og «Dette vet appen om meg» sier hva som lagres om telefoner som logget inn med kode.

Ellers:

- `members` har `created_at`, og `families` har `created_by`. To telefoner uten e-post kan være med i samme familie.
- Nye tester: `supabase/test/11-familier-og-koder.sql`, flere sjekker for `anon` i `01-tilgang.sql` og `99-etter-ny-kjoring.sql`, og tester av skjermene og feilmeldingene i `js/render.test.js` og `js/storage.test.js`.
- Hurtigbufferen er `fugl-v22`, og skriptene hentes som `?v=22`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor. Til den er kjørt, sier appen at databasen ikke kjenner koder og nye familier ennå. Resten virker som før.

## 1.9.0 – 2026-12-05

Grunnmuren før flere familier kan ta appen i bruk: barna ser ikke lenger emnene til de voksne (SEC-02), databasen har grenser mot misbruk (SEC-08), og nye familier får ikke Fugl, Mamma og Nils i tekstene (CODE-01).

Varsler og emner (SEC-02):

- Bare foreldrene kan lese de voksne i `adults`, med emnene deres. Før kunne et barn lese emnene og dermed følge med på varslene om søsknene, og sende falske varsler til foreldrene.
- Varslene som starter hos barnet, sendes nå fra databasen: «Venter på godkjenning» når uken sendes inn, «Nytt anbud fra …» og svaret på et motbud. `child_action` sender dem med pg_net etter at handlingen er lagret. Teksten er den samme som før. Feiler sendingen, går barnets handling likevel gjennom. Rulles handlingen tilbake, sendes ingenting.
- `schema.sql` slår på pg_net. Går ikke det, står det en advarsel i SQL Editor, og foreldrene får en gul stripe i appen om å slå på pg_net i Supabase → Database → Extensions. `schema_version.notify` sier om databasen kan sende.
- De gamle emnene i `families` (`ntfy_nils` og `ntfy_mor`) tømmes når de er flyttet til de voksne. Alle i familien kan lese `families`.
- Barnets telefon sender selv bare i prøvemodus og mot en database som ikke er oppdatert. Da ser barnet fortsatt emnene.
- Barna kan ha sett emnene til de voksne før denne versjonen. Lag gjerne nye emner under Mer → Varsler → Avansert, og abonner på dem i ntfy-appen.

Grenser (SEC-08):

- Tekst har en øvre lengde i databasen: navn på oppgaver og plikter 200 tegn, forklaring 10 000, bilde 400 000, høyst 30 punkter, beskjeder og tilbakemeldinger 2 000, barnets navn 60, kontonavn 80 og e-post 254. Grensene er romslige, så det som er lagret, fortsatt passer. Er en gammel rad for stor, står det en advarsel i SQL Editor.
- En familie kan ha høyst 12 barn, 200 oppgaver, 50 hverdagsplikter, 30 kontoer og 6 voksne (`guard_family_size`). En oppgave som finnes, kan alltid lagres.
- Et barn kan sende høyst 20 anbud og lage høyst 20 sparemål i døgnet.
- Appen har de samme antallene (`LIMITS` i `js/logic.js`) og lavere grenser i skjemaene: navn 80 tegn, forklaring 2 000, hvert punkt 120 og valggruppe 40. Foreldrene får en beskjed før databasen sier nei.

Nøytrale tekster (CODE-01):

- Hjelpeteksten om familiens navn bruker det første barnets navn. Familienavnet har ikke lenger «Mamma og Nils» som eksempel.
- Standardoppgaven «Hjelp til med middag» sier «Spør en voksen». Det gjelder nye familier og prøvemodus.

Ellers:

- Nye tester: `supabase/test/10-varsler-og-grenser.sql` (varslene, at barn og foreldre ikke kan sende selv, grensene for lengde og antall, og at grensene gjelder én familie) og en test i `js/logic.test.js` som sjekker at antallene er de samme i appen og databasen. `supabase/test/supabase.sql` har en `net.http_post` som lagrer i stedet for å sende.
- Hurtigbufferen er `fugl-v21`, og skriptene hentes som `?v=21`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor, helst før denne versjonen publiseres. Til den er kjørt, varsler barnets telefon som før.

## 1.8.0 – 2026-12-05

Sparemål for barnet (P-12), og resten av betalingshjelpen: en knapp som åpner Vipps, og en påminnelse til den som skal betale (P-13).

Sparemål:

- Under Meg kan barnet lage ett sparemål om gangen: hva det sparer til, og hva det koster. Stolpen fylles med det barnet har tjent siden målet ble satt. Det er alt som er godkjent fra da av, med bonus, betalt eller ikke. Det som var tjent før, teller ikke. Brukeren bestemte regelen: «det som er tjent siden målet ble satt».
- Barnet kan endre navnet og beløpet under «Endre målet». Da teller det fortsatt fra da målet ble satt. Når målet er nådd, står «Nådd!» og «Lag et nytt mål». Et nytt mål starter på null. Barnet kan også avslutte et mål før det er nådd. Appen spør først.
- Foreldrene ser barnets mål under Penger, men kan ikke endre det. Søsken ser ikke hverandres mål.
- Ny tabell `goals` med RLS. Barnet lager og endrer målet med `child_action` (`set_goal` og `end_goal`). Ingen skriver i tabellen direkte. En unik indeks gir høyst ett aktivt mål per barn. Målene er med i sanntid, i nedlastingen, i «Hva appen lagrer» og i «Dette vet appen om meg».
- Mangler tabellen fordi `schema.sql` ikke er kjørt, virker resten av appen. Foreldrene får den gule stripen.

Betaling:

- Hver rad under «Å betale» har fått «Åpne Vipps». Den kopierer beløpet og åpner Vipps-appen. Mottakeren velger du i Vipps. Vipps har ingen dokumentert lenke som fyller inn mottaker og beløp for en privat overføring, og barnets telefonnummer skal ikke lagres for dette. Åpner ikke Vipps seg, for eksempel på en PC, sier appen fra og viser beløpet.
- «Ubetalt i N dager» vises nå fra dagen etter godkjenningen, med «Ubetalt i 1 dag» første dag. Før kom den etter tre dager.
- Den som skal betale, får en påminnelse dagen etter en godkjenning som ikke er markert som betalt. Brukeren bestemte «påminnelse etter 1 dag». Den kommer på familiens tid for påminnelser (standard klokken 18), hvilken som helst ukedag, og bare én gang per utbetaling. Har flere barn noe til gode, står alt i én melding, for eksempel «Fugl venter på 140 kr og Ola på 90 kr». Den går bare til den voksne som skal betale, og bare hvis den voksne har et emne.
- Ny tabell `pay_reminders` husker hvilke utbetalinger som har fått påminnelse. Bare påminnelsen i GitHub Actions bruker den. `service_role` får lese `payouts` og `pay_reminders` og skrive i `pay_reminders`. Ingen innlogget bruker kan lese eller skrive den.
- Påminnelsen om betaling følger samme regel når oppdraget kjøres manuelt. Kan den ikke lese tabellene fordi `schema.sql` ikke er kjørt, skriver loggen et gult varsel, og barna får påminnelsen som før.

Ellers:

- Nye tester i `js/logic.test.js` (`payerReminders`, `goalProgress`, `setGoal`, `endGoal`, `validateGoal`), `js/render.test.js` (Vipps-knappen, «Ubetalt i 1 dag», sparemålet på Meg og Penger, og sparemålet med tekst som prøver å bli HTML), `js/storage.test.js` (sparemål fra databasen, telefonen og i eksporten, og at forelderen aldri skriver dem), `supabase/test/08-godkjenning.sql` (`pay_reminders`) og ny `supabase/test/09-sparemal.sql`.
- Hurtigbufferen er `fugl-v20`, og skriptene hentes som `?v=20`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor, helst før denne versjonen publiseres. Filen virker også med 1.7.0.

## 1.7.0 – 2026-12-05

Godkjenningen lagres samlet i databasen, og forelderens lagring overskriver ikke lenger barnets avhuking (P-03, DATA-02, DATA-01).

- Ny databasefunksjon `approve_week`. Når en forelder trykker «Godkjenn», lagres oppgavene, bonusen, uken og utbetalingen i én transaksjon. Feiler noe, er ingenting lagret. Før var det tre lagringer etter hverandre, og nettet kunne falle mellom dem.
- Har barnet sendt inn mer, eller er noe sendt tilbake, siden forelderen åpnet Godkjenn, godkjennes ingenting. Forelderen får beskjed om å se over og godkjenne på nytt, og listen lastes på nytt. Det samme skjer hvis beløpet eller bonusen er endret imens.
- Beløpene regnes ut i databasen med de samme reglene som i appen (`approvePending`). Utbetalingen får tidspunktet fra databasen.
- Funksjonen sjekker at den som godkjenner, er forelder i familien, og at den som skal betale, er en av familiens voksne. `anon` kan ikke kalle den.
- Prøvemodus lagrer som før. Er `schema.sql` ikke kjørt ennå, lagrer appen også som før, så godkjenning virker hele tiden.
- Nye databasetester i `supabase/test/08-godkjenning.sql`: tilgang, uke som er endret, feil beløp, manglende bonus, betaler fra en annen familie, at alt rulles tilbake når utbetalingen avvises, ny godkjenning av samme uke, og at bonusen gis én gang.
- Forelderen sender bare kolonnene som er endret på uker og oppgaver i uken som finnes, med `update`, ikke hele raden. Endrer en forelder en oppgave mens barnet huker av, blir avhukingen stående. Før kunne den gamle kopien hos forelderen sette `checked` tilbake. Like endringer på flere rader sendes samlet, for eksempel nytt beløp på alle åpne kopier. Nye uker og oppgaver sendes hele som før.
- Databasen har en versjon (`schema_version`, ARC-02). Den settes nederst i `schema.sql`. Er den eldre enn det appen trenger (`DB_VERSION` i `js/storage.js`), eller mangler den, får foreldrene en gul stripe om å kjøre `schema.sql` på nytt. Barna ser den ikke. Alle innloggede kan lese versjonen, ingen kan endre den fra appen.
- De tre funksjonene som sto to ganger i `schema.sql` (`handle_new_user`, `guard_instance` og `guard_period`), står nå én gang. Den gamle `guard_instance` med `member_role()` er borte. Det som gjelder, er det samme som før.
- Nye tester i `js/storage.test.js` for det appen sender til `approve_week`, for at bare det som er endret sendes, og for at versjonen i `schema.sql` er den samme som `DB_VERSION`.
- Betalingshjelp (P-13): hver rad under «Å betale» har «Kopier beløp» ved siden av «Marker som betalt». Bare tallet kopieres, så det kan limes rett inn i Vipps eller nettbanken. Har en utbetaling ventet i tre dager eller mer, står det «Ubetalt i 4 dager» med rødt. Dagene regnes i norsk tid fra godkjenningen (`unpaidDays`). En lenke rett til Vipps og en påminnelse til den som skal betale, er ikke laget ennå.
- Personvern i praksis, første del (P-02, PRIV-01). Under Mer → Konto og personvern står «Hva appen lagrer», og to knapper laster ned familiens data: «Alt (JSON)» med radene i samme form som tabellene, og «Utbetalinger (CSV)» med semikolon for norsk Excel. Filen lages på telefonen av det som er lastet, og sendes ikke noe sted. Tekst i CSV-en som starter med `=`, `+`, `-` eller `@`, får en apostrof foran, så regnearket ikke leser den som en formel. Barnet har «Dette vet appen om meg» nederst på Meg. Sletting av et barn eller en familie i appen er ikke laget ennå.
- Historikk for barnet (P-15): «Utbetalinger» på Meg er blitt «Det jeg har fått til». Hver uke som er godkjent, får én linje med oppgavene, beløpet med bonus, takken fra forelderen, «Hel uke» hvis den telte for uker på rad, og om den er betalt. De åtte siste ukene vises (`weeksAchieved`).
- Ny `docs/sikkerhetskopi.md` (OPS-02): hva Supabase tar vare på på gratis- og Pro-planen, en egen kopi en gang i uken med Supabase CLI, og hvordan rader eller hele prosjektet legges tilbake. README har en kort del om det.
- Ny `js/render.test.js` (TEST-01). Den legger tekst som prøver å bli HTML (`<img onerror>`, `<script>` og en `javascript:`-adresse) i alle feltene som kommer fra databasen, og tegner alle skjermene til barnet og forelderen, skjemaene, feiringen, innloggingen og den avviste kontoen. Ingenting av det skal bli HTML. Testen slår ut hvis escaping fjernes fra et felt.
- Hurtigbufferen er `fugl-v19`, og skriptene hentes som `?v=19`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor. Filen virker også med 1.6.1.

## 1.6.1 – 2026-12-05

Påminnelsen i GitHub Actions virker i nyere Supabase-prosjekter.

- `schema.sql` gir `service_role` det påminnelsen trenger: lese familiene, de voksne, barna, oppgavene og ukene, og skrive i påminnelsesloggen. Nyere Supabase-prosjekter gir ikke service-nøkkelen tilgang til tabellene av seg selv, og påminnelsen stoppet med «permission denied for table children».
- `SUPABASE_URL` virker også med `/rest/v1/` til slutt, slik adressen står under Data API i Supabase. Før ga det feilen `PGRST125`.
- Feiler påminnelsen, sier loggen hva som er galt: feil adresse, feil nøkkel, manglende tilgang eller en database som ikke er oppdatert. Før sa den «Databasen er ikke oppdatert» om nesten alt.
- Databasetestene gir ikke lenger `service_role` tilgang av seg selv, som i et nytt Supabase-prosjekt, og sjekker at service-nøkkelen kan lese og skrive det påminnelsen trenger, men ikke slette.
- Nye tester i `scripts/rest.test.mjs` for adressen og feilmeldingene.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor. Filen virker også med 1.6.0.

## 1.6.0 – 2026-12-05

Første runde med tiltak fra `CODE_REVIEW.md` og `PRODUCT_ANALYSIS.md`: tryggere drift, universell utforming, tydeligere skjermer for barnet, en ny Godkjenn-skjerm med takk, og en roligere foreldrevisning.

Sikkerhet og drift:

- Påminnelsen skriver ikke lenger barnas navn eller hvorfor de fikk eller ikke fikk varsel, i loggen i GitHub Actions. Loggen er offentlig fordi repoet er offentlig. Nå står bare antall: sendt, testvarsler, ikke nå og feilet (SEC-04).
- Mangler `SUPABASE_URL` eller `SUPABASE_SERVICE_ROLE_KEY`, feiler den planlagte påminnelsen med rødt i stedet for å avslutte stille. En manuell kjøring gir fortsatt bare et gult varsel (OPS-01). Hemmelighetene må legges inn i GitHub for at påminnelsen skal gå.
- Sanntid lytter bare på familien som er åpen. `allowed_emails`, `members` og `settings` er tatt ut av sanntid, fordi en sletting der sendte e-posten til alle som lyttet, også i andre familier (SEC-01).
- En godkjenning lagrer utbetalingen før uken og oppgavene. Feiler noe midt i, mangler ikke utbetalingen, og den lagres ikke to ganger (DATA-02, delvis. En samlet funksjon i databasen kommer senere).
- En ødelagt verdi i listen over feiringer barnet har sett, stopper ikke lenger innloggingen. Avhuking av en oppgave som er borte etter en omlasting, gir ingen feil. «Slett plikt» spør først (CODE-02).
- Den overflødige indeksen `members_user` er fjernet (INFO-02).
- `actions/checkout` og `actions/setup-node` er låst til en bestemt commit i alle arbeidsflytene. Påminnelsen har bare `contents: read`. Publiseringen kjører nå også databasetestene. `upload-pages-artifact` og `deploy-pages` står fortsatt på `@v3` og `@v4`, fordi SHA-ene ikke kunne sjekkes (CI-01, TEST-01, delvis).

Universell utforming:

- Fokus blir på samme knapp eller felt etter hver handling. Før havnet tastatur og skjermleser øverst på siden (A11Y-01).
- Knapper med hvit tekst er mørkere korall (`#c23f26`, kontrast 5,2:1). Fokusrammen har samme farge. «Venter» og andre piller er lettere å lese (A11Y-02).
- Feilmeldinger leses opp med en gang (`role="alert"`), andre meldinger høflig (`role="status"`). Aktiv fane er merket for skjermleser, og innholdet ligger i `<main>` (A11Y-03).
- Hjelpetekst og undertekst er minst 16 px på barnets sider.
- Feiringen er en dialog med fokus på «Hurra».

Barnets skjermer:

- Én fugl i toppen, ikke to.
- Fremdriften viser kroner: «150 av 370 kr» og «2 av 7 gjort». Stolpen fylles etter kroner.
- Ukesbanneret viser siste dag for å sende inn: «Siste dag i dag», «Siste dag i morgen» eller «Siste dag fredag, om 2 dager». Når uken er sendt inn, står det det.
- Er noe ikke huket av, sier knappen «Send inn 2 av 7 · 150 kr» og «5 oppgaver blir stengt og gir 0 kr». Er alt huket av, står det «Fullfør uke · 370 kr» som før. Regelen er den samme.
- «Venter», «Sendt inn», «Venter på svar» og «Ikke betalt» er blå, ikke røde. Rødt betyr «ikke gjort» eller «send tilbake».
- Meg har fuglen og neste antrekk øverst, så lommeboken, reiret, utbetalingene og påminnelsen. Før første hele uke står «Første hele uke gir fuglen et nytt antrekk: Sløyfe.» i stedet for «0 uker på rad, ingen hel uke». Reiret har en tekst om hva det betyr, og «tomt reir» er borte. Innloggingen og «Logg ut» står nederst.
- Oppdrag viser tre eksempler før det første anbudet.
- Forklaringen bak «?» ved «Slik virker uken» sier hva som skjer med det som er huket av, hvis uken går ut uten innsending.

Ny regel, som et valg per familie (P-10):

- Mer → Familien har avkrysningen **Ved ukeslutt: send inn det som er huket av**. Den er av som standard, og da gjelder regelen som før: går uken ut uten Fullfør uke, gir alt 0 kr.
- Med valget på sendes det som er huket av, med alle punktene, inn av seg selv dagen etter siste dag, som om barnet trykket Fullfør uke på siste dag. Det teller for uker på rad når det blir godkjent. Det som ikke er huket av, blir «ikke gjort» som før.
- Regelen står både i `js/logic.js` (`forfeitOpen`) og i `maintain_periods` i `supabase/schema.sql`. Påminnelsen i GitHub Actions kaller `maintain_periods`, så innsendingen skjer selv om ingen åpner appen. Det sendes ikke eget varsel om den.
- Valget lagres i `families.auto_submit`. Bare en forelder kan endre det.
- «Send testvarsel» lagrer Varsler-skjemaet, der knappen står, så et nytt emne er med i testen.

Godkjenning og takk:

- Godkjenn har én rad per oppgave med punktene barnet huket av, for eksempel «3 av 3 punkter». Alt er godkjent som standard. «Send tilbake» står på raden og sender bare den oppgaven, med en beskjed til akkurat den. Når uken er over, heter knappen «Avvis».
- Knappen sier hvor mange og hvor mye: «Godkjenn 7 · 420 kr», og under står bonusen og hvem som betaler. Har du skrevet en beskjed på en rad uten å sende den, spør appen før alt godkjennes.
- Under ligger «Å betale», for eksempel «Nils betaler 420 kr», med «Marker som betalt».
- Forelderen kan skrive en kort takk, høyst 200 tegn. Den lagres på utbetalingen (`payouts.thanks`) og står i feiringen hos barnet. Takken står ikke i ntfy-varselet.
- Feiringen «Godkjent! Du fikk X kr.» vises neste gang barnet åpner appen innen sju dager, ikke bare innen 18 timer. Den vises én gang per utbetaling. Med en takk blir den stående til barnet trykker «Hurra». Den virker også i prøvemodus når du bytter til barnet.

Foreldrevisningen:

- Toppen har familiens navn og ett kort per barn: hos dere eller ikke, siste dag, hvor mange som er gjort, hva som venter og hva barnet har til gode. Med flere barn velger du barnet ved å trykke på kortet. Innloggingslinjen er flyttet til Mer → Konto og personvern.
- Oppgavelisten har ikke lenger ↑, ↓ og «En gang til» på hver rad. Pilene ligger bak «Endre rekkefølge», som hos barnet. Hver rad har en blyant, og merkelapper for Felles, Eget område og valggruppe.
- «Lag en kopi» står i oppgaveskjemaet. Kopien åpnes, så den kan endres med en gang.
- Oppgaveskjemaet har navn, beløp, hvem og «ferdig når» øverst. Ikon, forklaring, bilde, eget område og valggruppe ligger under «Flere valg». Den står åpen når oppgaven har noe av det. Bonusen ligger under «Flere valg» i barneskjemaet.
- Mer er delt i Familien, Barna, Varsler og Konto og personvern. Varsler sier hvem som får varsler, og ntfy-emnene ligger under «Avansert». Konto og personvern sier hvilke tjenester appen bruker.
- Prøvemodus er en smal stripe: «Prøvemodus · lagres bare her», med rollebytte.

Annet:

- Dokumentasjonen er gjennomgått mot koden. README nevner innlogging med kode, «Avvis», ukeslutt, at kontoene står under Mer → Konto og personvern, og hvilken nøkkel `SUPABASE_SERVICE_ROLE_KEY` skal ha. `docs/arkitektur.md` har `adults` med i `guard_family` og riktig barneoppslag i `child_action`. «Byggestein» er rettet til «byggesteg».
- `PRODUCT_ANALYSIS.md` er rettet. Den sa at ingenting skjer i appen når uken godkjennes, men feiringen fantes allerede innen 18 timer. `CODE_REVIEW.md` viser hva som er rettet.
- Nye tester: forhåndsvisningen av godkjenningen, takken, å sende én oppgave tilbake mens resten godkjennes, at utbetalingen lagres før uken, og innsending ved ukeslutt med og uten valget. Databasetestene sjekker takken, at en for lang takk avvises, at den står etter at `schema.sql` er kjørt på nytt, hvilke tabeller som er i sanntid, at `members_user` er borte, og ukeslutt med og uten `auto_submit` (`07-ukeslutt.sql`).
- Hurtigbufferen er `fugl-v18`, og skriptene hentes som `?v=18`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor før merge (filen virker også med 1.5.0), for kolonnene `payouts.thanks` og `families.auto_submit`, den nye `maintain_periods` og endringene i sanntid. Har du kjørt den tidligere for 1.6.0, må den kjøres én gang til. Til det er gjort, gir det feilmelding å lagre en takk, og å lagre Familien eller Varsler under Mer.

## 1.5.0 – 2026-12-04

Hver familie har sine egne voksne og sitt eget navn. For Mamma og Nils ser appen lik ut.

- Ny tabell `adults` med de voksne i familien: navn, ntfy-emne og rekkefølge. Første gang `schema.sql` kjøres, blir Nils og Mamma de voksne i familien `f-1`, med emnene de hadde.
- Under Mer → Familien kan en forelder endre familiens navn og de voksne, legge til en voksen og fjerne en. En voksen som står på en utbetaling eller er valgt som betaler for et barn, kan ikke fjernes. Familien har alltid minst én voksen.
- Hvem som betaler, velges blant familiens voksne: alltid én av dem, eller etter tur med en av dem først. Med to voksne er det annenhver uke som før. Betaleren for én uke under Uker velges også blant dem. Databasen godtar en hvilken som helst voksen som betaler.
- Familiens navn står der det før sto «Mamma og Nils», for eksempel «Fugl er hos Mamma og Nils denne uken» og teksten om når et oppdrag kommer.
- Varsler og påminnelser går til de voksnes emner. Utbetalingsvarselet går til den som skal betale.
- Emnene i `families.ntfy_nils` og `ntfy_mor` brukes ikke lenger.
- Nye tester for betaleren, de voksne og familiens navn. Databasetestene sjekker hvem som kan lese og endre de voksne, at de holder seg i sin familie, og at Nils og Mamma blir de voksne ved migreringen.
- Hurtigbufferen er `fugl-v17`, og skriptene hentes som `?v=17`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor etter merge. Til det er gjort, sier appen at databasen ikke er oppdatert, og påminnelsen feiler.

## 1.4.0 – 2026-12-04

Databasen kan ha flere familier. Appen ser lik ut for Mamma og Nils.

- Ny tabell `families`. Alt som fantes, blir familien «Mamma og Nils» (`f-1`) første gang `schema.sql` kjøres. Påminnelsen og emnene til Mamma og Nils flyttes fra `settings` til familien.
- Alle tabellene med familiens data har `family_id`. En forelder ser og endrer bare sin egen familie, og et barn ser bare seg selv i sin familie. Felles oppgaver og plikter gjelder bare barna i samme familie.
- En konto kan være med i flere familier, for eksempel et barn med to hjem. Samme e-post kan stå i familielisten til flere familier. `members` har én rad per konto og familie, med barnet kontoen hører til.
- Ny vakt i databasen, `guard_family`. Den holder hver rad i én familie, sjekker at det raden peker på er i samme familie, og krever at nye uker, oppgaver i uken, utbetalinger og avhukede plikter har id-en appen lager. Da kan ingen familie ta en id den andre familien kommer til å bruke.
- Appen åpner én familie og leser, lagrer og sletter bare i den. Barnet sier hvilket barn det er når det huker av og velger påminnelse. Å bytte familie og lage en ny familie i appen kommer i neste versjon. Til da lages en ny familie i SQL Editor (se README).
- Påminnelsen går gjennom hver familie for seg.
- `docs/diagnose.sql` viser familiene og hvilke familier hver konto er med i.
- Nye tester: `06-familier.sql` med to familier, og at migreringen fra 1.0.12 gir familien `f-1`. JS-testene sjekker at familien følger med i alt som leses, lagres og slettes.
- Hurtigbufferen er `fugl-v16`, og skriptene hentes som `?v=16`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor etter merge. Til det er gjort, sier appen at databasen ikke er oppdatert, og ingenting lagres. Påminnelsen feiler også til da.

## 1.3.0 – 2026-12-04

Ny design for listen, ikoner og en lommebok.

- Barnets liste er kortere. Hver oppgave er én rad med ikon, navn og beløp. Trykk på raden, så folder punktene i «ferdig når», «Slik gjør du det» og «Velg bort» seg ut. En beskjed fra en forelder står alltid synlig.
- Øverst i listen står «2 av 7 gjort», med en stolpe som fylles.
- Pilene opp og ned ligger bak knappen «Endre rekkefølge». Der er avhukingen skjult, så barnet ikke huker av ved et uhell. «Ferdig» går tilbake til listen.
- En valggruppe vises som korte rader med «Velg». Det som venter eller er godkjent, viser beløpet under navnet.
- Hver oppgave har et ikon. Foreldrene velger det i skjemaet for oppgaven, eller lar det stå på «Auto». Da gjetter appen ut fra navnet, for eksempel et badekar for «Vask badet oppe» og en tallerken for oppvask. Et oppdrag barnet har foreslått, har en lyspære. Ikonet står også i forelderens liste.
- Lommebok under Meg og Penger. Et stort tall viser hva barnet har til gode. Under det står hva det har tjent denne uken (eller forrige uke), i måneden og totalt, hva som er utbetalt, og hva som venter på godkjenning.
- Barnet ser de 10 siste utbetalingene under Meg, med uke, bonus og om de er betalt.
- Lange forklaringer ligger bak en «?» ved overskriften: «Nytt anbud» og «Slik virker uken» hos barnet, og Oppgaver, Hverdagsplikter, Ukeplan, Barna, Varsling med ntfy og Kontoer hos forelderen. Det som gjelder uken nå, står fortsatt synlig, for eksempel «3 oppgaver er ikke huket av ennå». Kortet «Slik virker oppdrag» er flyttet inn bak «?» ved «Nytt anbud». Tekst som er skrevet i et skjema, blir stående når «?» trykkes.
- Bildet i oppgaveskjemaet velges med en egen knapp, «Velg bilde», i stedet for nettleserens filvelger. Med et bilde står det «Bytt bilde», og «Fjern bildet» vises bare da. Bildet er høyst 260 piksler høyt i skjemaet.
- Ny kolonne `chores.icon`. Tom betyr at appen gjetter.
- Nye tester for ikonene, lommeboken og at ikonet kommer likt tilbake fra databasen. Databasetestene sjekker at ikonet lagres, at et for langt ikon avvises, og at det står etter at `schema.sql` er kjørt på nytt.
- Hurtigbufferen er `fugl-v15`, og skriptene hentes som `?v=15`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor etter merge, for kolonnen `chores.icon`. Til det er gjort, feiler lagring av en oppgave med beskjeden om at databasen ikke er oppdatert. Avhuking og godkjenning virker som før.

## 1.2.1 – 2026-12-04

Rettet etter code review.

- Appen leser nå alle radene i databasen, side for side. Før fikk den bare de første 1000 radene i hver tabell uten å si fra. Med flere barn kunne det skje etter et halvt år. Manglende rader kunne da bli laget på nytt og overskrive det barnet hadde huket av. Påminnelsen leser også side for side.
- En felles oppgave kunne bli huket av hos to søsken og betalt to ganger, hvis en forelder fjernet et punkt i «ferdig når» som begge hadde igjen. Nå får bare det ene barnet den.
- Antallet i en valggruppe er det samme i appen og i databasen. Før kunne appen kreve 2 valg mens databasen stoppet barnet etter 1, og da ble uken aldri hel. Tallet en forelder lagrer, gjelder nå hele gruppen.
- Et nytt barn med første uke i fortiden får ikke lenger en historikk full av uker med «ikke gjort». Uker som er over, lages ikke i ettertid. Det samme gjelder når startdatoen flyttes.
- Kommer det en ny versjon av appen mens noe er skrevet, for eksempel et anbud, lastes siden ikke på nytt, og teksten blir stående. Det samme gjelder når nye data kommer fra databasen.
- Feiler lagringen når appen åpnes, vises listen med feilen, ikke skjermen som sier at kontoen ikke har tilgang.
- Appen spør før en konto fjernes. En forelder kan ikke fjerne sin egen konto eller gjøre den til en barnekonto. Databasen stopper det også (`guard_own_account`), så familien alltid har minst én forelder.
- Listen lastes på nytt når appen kommer tilbake i forgrunnen, og når datoen skifter. En ny uke kommer da fra databasen og lagres, ikke bare på skjermen.
- Uten nett får et skript eller stilark som mangler, ikke lenger forsiden i stedet.
- Nye tester: lesing i sider, valggrupper, felles oppgaver, nye barn med gamle datoer, og databasetesten `05-kontoer.sql`.
- Hurtigbufferen er `fugl-v14`, og skriptene hentes som `?v=14`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor etter merge, for vakten på kontoene. Appen virker også før det.

## 1.2.0 – 2026-12-04

- Barna kan lage egne oppdrag. Under den nye fanen Oppdrag skriver barnet hva det vil fikse, hva problemet er, hvordan det vil løse det og hva det vil ha for det. Det er et anbud.
- Foreldrene svarer under Godkjenn: godkjenn prisen, send et motbud med en annen pris, eller avslå med en kort beskjed. Prikken på Godkjenn teller også anbud.
- Et motbud må barnet si ja til før oppdraget starter. Sier barnet nei takk, er anbudet trukket. Prikken på Oppdrag viser motbud som venter.
- Et godkjent oppdrag blir en ekstra oppgave i barnets liste, merket «Ditt oppdrag». Den kommer med en gang hvis barnet er hos Mamma og Nils og uken ikke er sendt inn, ellers når neste uke starter.
- Oppdraget sendes inn med Fullfør uke, godkjennes som de andre oppgavene, gir det avtalte beløpet og teller mot bonusen.
- Et oppdrag gjør ikke uken hel. Blir det ikke gjort, gir det 0 kr, men streaken brytes ikke. Det kommer ikke tilbake neste uke.
- Et barn kan ha 5 anbud som venter på svar, og kan trekke et anbud som venter. En forelder kan avlyse et godkjent oppdrag til det er sendt inn.
- Varsler: foreldrene får beskjed om nye anbud og om svar på motbud. Barnet får beskjed når foreldrene godkjenner, gir motbud, avslår eller avlyser. Varselet til barnet sendes først når svaret er lagret.
- Ny tabell `missions` og kolonnen `chore_instances.mission_id`. Barnet ser bare sine egne anbud og lager dem med `child_action`. En forelder kan svare, men ikke endre teksten eller prisen. Et svar fra en gammel skjerm, for eksempel etter at barnet har trukket anbudet, blir avvist.
- Ny databasetest `04-oppdrag.sql`. Tilgangstesten sjekker også at ingen innlogget bruker kan kalle de interne funksjonene.
- Hurtigbufferen er `fugl-v13`, og skriptene hentes som `?v=13`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor rett etter at denne versjonen er merget. Til det er gjort, sier appen at databasen ikke er oppdatert.

## 1.1.0 – 2026-12-04

- En familie kan ha flere barn. Hvert barn har navn, egen ukeplan, egen bonus, hvem som betaler, egen påminnelse og eget ntfy-emne. Legg til et barn under Mer → Barna.
- En oppgave er for ett barn eller felles. Velg det under «Hvem gjør den?». En felles oppgave står hos alle barna som har uke. Barnet som huker den av først, tar den og får pengene, og den forsvinner fra søsknenes liste. Fjernes haken igjen, kommer den tilbake hos søsknene, så lenge uken deres ikke er sendt inn eller over.
- En felles oppgave kan ikke være eget område eller ligge i en valggruppe.
- En hverdagsplikt er for ett barn eller for alle barna. Hvert barn huker av sine egne.
- Barna ser bare sine egne oppgaver, uker, plikter og penger. Databasen sørger for det, ikke bare appen. Et barn ser heller ikke lenger familiens e-postadresser, bare sin egen konto.
- Foreldrene velger barnet øverst i Oppgaver, Penger og Uker. Godkjenn viser det som venter fra alle barna, med navn. Under Uker står det «Tatt av {navn}» på en felles oppgave et søsken tok.
- Barnet ser «Hei» og sitt eget navn. Foreldrene ser «Se {navn}s side».
- Under Mer heter familielisten nå Kontoer. En barnekonto kobles til et barn. En barnekonto uten barn får beskjed om at en forelder må koble den.
- Påminnelsen sendes for hvert barn, til barnets emne og foreldrenes, én gang per barn per dag.
- Varslene om innsending, godkjenning og tilbakesending bruker barnets navn og barnets emne.
- Alt som fantes, blir barnet Fugl: ukeplan, bonus, betaler, Fugls påminnelse og Fugls emne, og alle oppgaver, plikter, uker, godkjenninger og utbetalinger. Ukene får ny id med barnet foran, for eksempel `fugl_2026-11-27`. Utbetalingene beholder sin id og følger med.
- En gammel utgave av appen i hurtigbufferen blir avvist av databasen i stedet for å lage uker uten barn. Appen sier fra hvis databasen ikke er oppdatert.
- Rettet: barnet så aldri beskjeden «Fra en forelder» når en oppgave ble sendt tilbake, og aldri «Du fikk bonusen». Med valggrupper kunne barnets side slutte å vise listen.
- Rettet: barnet fikk meldingen «Bare en forelder kan lagre beløp og oppgaver» etter hver avhuking i skyen, selv om avhukingen var lagret.
- Rettet: to oppgaver eller plikter som ble laget i samme millisekund, fikk samme id.
- Databasetestene sjekker to barn, felles oppgaver og at søsken ikke ser hverandres data. En ny test oppgraderer en database fra 1.0.12 og sjekker at alt blir Fugls. Testene avhenger ikke lenger av datoen. Før ville én av dem feilet 5.–10. desember.
- Hurtigbufferen er `fugl-v12`, og skriptene hentes som `?v=12`.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor rett etter at denne versjonen er merget. Til det er gjort, sier appen at databasen ikke er oppdatert.

## 1.0.12 – 2026-12-04

- Ingen kan lenger kalle vedlikeholdet av ukene (`maintain_periods`) uten å være logget inn. Før kunne hvem som helst med den offentlige nøkkelen gjøre det. Det kunne bare utløse det samme vedlikeholdet som appen gjør selv, ikke lese familiens data, men det skal ikke være mulig.
- Ingen databasefunksjon kan kalles uten innlogging. Postgres og Supabase gir det som standard, og `schema.sql` tar det bort.
- Påminnelsen sendes fra timen som er valgt og inntil to timer etter, hvis GitHub er sent ute. Før måtte GitHub treffe akkurat den timen eller timen etter.
- Påminnelsen kommer aldri etter midnatt. Med klokken 23 kunne den før komme igjen like over midnatt.
- Oppdraget «Påminnelse» kjører 17 og 47 minutter over hver time i stedet for én gang på hel time. To kjøringer går aldri samtidig.
- Mangler `SUPABASE_URL` eller `SUPABASE_SERVICE_ROLE_KEY` i GitHub, får kjøringen et gult varsel som sier det.
- Databasetester: `npm run test:db` kjører `supabase/schema.sql` i en tom Postgres og sjekker hva anon, en fremmed, en ubekreftet konto, forelder, barn og service-nøkkelen kan gjøre. Den sjekker også at data overlever når filen kjøres på nytt.
- Testene kjører i GitHub Actions ved push og i pull requests. Publiseringen stopper hvis `npm test` feiler.
- Å kjøre `schema.sql` på nytt legger ikke lenger tilbake standardoppgaver eller eksempeladresser (`bytt-ut-…@gmail.com`) som er slettet. De legges bare inn første gang. Utbetalinger, uker og godkjenninger ble aldri endret av filen, og testene sjekker nå det.
- `schema.sql` må kjøres på nytt i Supabase → SQL Editor etter denne versjonen.

## 1.0.11 – 2026-12-04

- Setningen «På iPhone-hjemskjermen bruker du e-postkoden. Den logges inn her i appen.» er fjernet fra innloggingssiden.
- Forklaringen under Google-knappen vises bare på iPhone og iPad når appen er åpnet fra hjemskjermen. Den sier: «På iPhone kan Google åpne Safari, og da blir du ikke logget inn her. Bruk koden fra e-posten.» Android, PC og Safari viser ingen forklaring.
- Hurtigbufferen er `fugl-v11`, og skriptene hentes som `?v=11`.

## 1.0.10 – 2026-12-04

- Appen heter Fugleappen. Navnet står i fanen i nettleseren, under ikonet på hjemskjermen, øverst på innloggingssiden, i veiledningen for hjemskjermen og i testvarselet. «Hei, Fugl» og «Se Fugls side» handler om Fugl og er uendret.
- Repoet og adressen heter fortsatt `fugl-arbeidsliste`.
- Hurtigbufferen er `fugl-v10`, og skriptene hentes som `?v=10`.

## 1.0.9 – 2026-12-04

- «Logg inn med Google» er en stor hvit knapp med Googles G, like bred og høy som «Send kode». En linje med «eller» skiller den fra innlogging med kode.
- E-postfeltet på innloggingssiden ligger ikke lenger helt inntil «Send kode».
- Innloggingssiden viser app-ikonet, fuglen med listen, med samme avrundede hjørner som på hjemskjermen. Trykk på ikonet sier fortsatt «Du er en fugl!». Ikonet ligger i hurtigbufferen.
- Snakkeboblen «Du er en fugl!» har fått vanlig linjehøyde. Før lå pilen oppå teksten.
- Avkrysningsboksene under Godkjenn og «Eget område» i oppgaveredigeringen er vanlige små bokser. Før fikk de feltbredde og presset teksten inn i en smal stripe.
- «Lag» står ved siden av ntfy-feltene under Mer, og «Legg til» brytes ikke over to linjer.
- Beløpsmerket i foreldrenes oppgaveliste blir ikke lenger strukket når navnet går over to linjer.
- Menyene i «Påminn meg» har samme stil som de andre feltene.
- Den grå «Fullfør uke» har lesbar tekst og sier «Huk av det du har gjort». Når ingen oppgaver er åpne lenger, vises knappen ikke.
- Hurtigbufferen er `fugl-v9`, og skriptene hentes som `?v=9`.

## 1.0.8 – 2026-12-04

- Åpnes siden i Safari på iPhone eller iPad, står «Legg appen på Hjem-skjerm» på innloggingssiden, under Meg og under Mer. Den åpner en kort veiledning, og minner om at innloggingen må skje fra ikonet.
- I Chrome og Edge kommer knappen «Installer app» når nettleseren tilbyr installasjon.
- Valget er skjult når appen er åpnet fra hjemskjermen.
- Hurtigbufferen er `fugl-v8`, og skriptene hentes som `?v=8`.

## 1.0.7 – 2026-12-04

- Bare publiseringsjobben i `pages.yml` har `pages: write` og `id-token: write`. Opplastingsjobben kan bare lese koden.
- Steget `configure-pages` er fjernet. Ingenting brukte det.
- README nevner ikke lenger Jekyll-oppdraget, som ble fjernet i 1.0.4. README og AGENTS.md sier hva du gjør hvis publiseringen ikke finner artifacten.
- Forklaringen under 1.0.6 er rettet.

## 1.0.6 – 2026-12-02

- GitHub Pages lastes opp i en egen jobb før publisering. GitHubs liste over artifacts kan henge litt etter opplastingen. Én kjøring publiserte i samme jobb ett sekund etter opplastingen og fant 0 artifacts. Med to jobber går det lenger tid, så det skjer mye sjeldnere. Skjer det likevel, holder det å kjøre den feilede jobben på nytt.

## 1.0.5 – 2026-12-02

- Setningen om at hverdagsplikter ikke gir penger er tatt bort fra Fugls fane Meg. Foreldrenes tekst er uendret.
- Fugls forside viser igjen toppen med ikon, «Hei, Fugl» og fuglen. Trykk på fuglen sier «Du er en fugl!». Under det er det fortsatt ukesbanner og gjøremål.
- Hurtigbufferen er `fugl-v7`, så iPhone henter den nye siden.

## 1.0.4 – 2026-12-02

- Alle skriptene, også `storage.js`, hentes som `?v=5` og med `cache: no-cache`. Hurtigbufferen er `fugl-v5`. Offline bruker fortsatt den lagrede kopien.
- Et Supabase-svar med 0 rader, et delvis svar, eller `null` der beløpet skulle være, vises som feil med oppgavens navn. 0 kr godtas ikke som tomt svar.
- Lagringen sammenligner med et øyeblikksbilde tatt før endringen. Ellers kan diffen bli tom, ingenting sendes, og appen sier likevel «Lagret.».
- Før skriving sjekkes `member_role()`. Den kan være tom selv om `members.role` sier parent, og da treffer oppdateringen 0 rader.
- Jekyll-oppdraget er fjernet. `docs/diagnose.sql` viser e-postene uten å skjule store bokstaver, og om `user_id` stemmer med `auth.users`.

## 1.0.3 – 2026-12-02

- Den publiserte siden kjørte fortsatt JavaScript fra før lagringssjekken. Der ble et Supabase-svar uten feil godtatt selv om ingen rad kom tilbake, så beløpet i `public.chores` kunne bli stående.
- Lagring krever nå at svaret inneholder raden, og at `amount_kr` i svaret er tallet som ble sendt. Hurtigbufferen er `fugl-v4`, og `index.html` henter skriptet med `?v=4` så den gamle workeren ikke serverer det.
- Jekyll-oppdraget publiserer ikke lenger. Det kjørte etter den statiske publiseringen og la ut en eldre utgave.
- `docs/diagnose.sql` viser om Google-e-posten ligger i familielisten som forelder, og hva `chores.amount_kr` er.

## 1.0.2 – 2026-12-02

- Barnets startside er bare ukesbanneret og gjøremålene. Streak, opptjent beløp, fuglen med antrekk og forklaringene ligger i fanen Meg.
- Fanene Oppgaver og Meg ligger fast nederst, så de vises uten å scrolle.
- Hurtigbufferen for hjemskjerm-appen er `fugl-v3`, så iPhone henter den nye siden.
- Endring av beløp må bekreftes av Supabase. Blir raden avvist, vises feilen sammen med hvem som er innlogget og hvilken rolle. Ugyldig beløp lagres ikke.
- Appen viser «Innlogget som … · Forelder/Fugl». Uten innlogging står det tydelig at det er prøvemodus, og at ingenting skrives til Supabase.
- Etter merge må hele `supabase/schema.sql` kjøres på nytt i Supabase → SQL Editor. GitHub Pages oppdaterer bare nettsiden, ikke databasen. `claim_membership` er definert bare én gang, så skriptet kan kjøres på nytt.
- En sletting som databasen filtrerer uten feilmelding, vises som feil hvis raden fortsatt ligger der.
- `claim_membership` returnerer `{ ok, message }` og sletter medlemsraden når e-posten ikke er bekreftet eller ikke står i familielisten. Slettingen blir stående. `member_role()` krever at e-posten fortsatt er i familielisten.
- Mislykket lagring viser det forrige beløpet igjen. «80 kr» godtas som 80. «80,5» gjør ikke det.
- `AGENTS.md`, `docs/arkitektur.md`, `CLAUDE.md`, `GEMINI.md` og `.github/copilot-instructions.md` beskriver hvordan appen er bygget.

## 1.0.1 – 2026-12-02

- Teksten under antrekket sier ikke lenger «Det gir ikke ekstra penger.»
- Trykk på fugleikonet eller maskoten viser en snakkeboble: «Du er en fugl!» Den forsvinner etter noen sekunder, eller ved nytt trykk.
- Barnevisningen viser ikke etiketten «Fuglen» ved ikonet. Ikonet og maskoten er der fortsatt.
- Den første uken hos Mamma og Nils er flyttet. Deretter annenhver uke som før.
- Barnets startside viser gjøremålene. Streak, penger, antrekk og forklaringer ligger i fanen Meg.

## 1.0.0 – 2026-12-02

Første versjon av Fugls oppgaver.

- Mobil side på norsk, med fuglelogo, PWA-oppsett og publisering til GitHub Pages.
- Fugls visning med store avhukinger, forklaring, «ferdig når», eget område og «velg X av Y».
- Foreldre kan legge til, endre, slette og flytte oppgaver og hverdagsplikter fra telefonen.
- Hver oppgave har sitt eget beløp. Standard er 80, 70 og 50 kr. Hun tjener bare det en forelder godkjenner.
- Bonus når et valgt antall oppgaver er godkjent i uken. Standard er 50 kr ved 3 oppgaver. Ingen pengebonus for uker på rad.
- Synlig teller for uker på rad, uten penger. Fuglen får nye antrekk etter hele uker, og reiret fylles med mynter.
- Fullfør uke sender inn og stenger uken. Uferdige oppgaver gir ingen penger og flyttes ikke til neste uke. Neste uke starter med en ny liste. En uke som tar slutt uten innsending, stenges på samme måte.
- Forelder godkjenner eller sender tilbake med én beskjed. Etter fristen gir tilbakesending ingen penger.
- Utbetaling varsles til den som skal betale, via ntfy. Foreldre ser ubetalt beløp og kan markere som betalt.
- Påminnelse midt i uken. Fugl kan velge sin egen dag og tid. Standard er tirsdag klokken 18.
- Google-innlogging for Fugl, Mamma og Nils, med tillatte e-poster og RLS. Prøvemodus med localStorage når Supabase ikke er satt opp.
- Uken omtales som hos Mamma og Nils. Maskoten heter fuglen, ikke kyllingen.
- Standarduken har sju oppgaver: bad, gang, oppvask to ganger, brette klær to ganger, og hjelp til middag. Like navn vises som (1/2) og (2/2). Forelder kan trykke «En gang til».
- Fugl lagrer via egne databasehandlinger, ikke ved å skrive hele historikken. Fjernet familiemedlem mister tilgangen. Ubekreftet e-post blir ikke medlem.
- Innlogging fra hjemskjerm-ikonet kan gjøres med engangskode på e-post. Forelder lagrer bare det som er endret. Påminnelsen skriver ikke over andres data.
- Innsendt uke fryser kravene til streaken. Fullfør uke spør før uferdige oppgaver stenges. Forhåndsvisningen til forelder lagrer ingenting.
- Supabase er koblet på med publishable-nøkkelen. Klienten er `@supabase/supabase-js` 2.120.0, som godtar både `sb_publishable_...` og eldre anon-nøkkel.
- Ukeplan annenhver uke, fredag til fredag. Kan endres i appen.
