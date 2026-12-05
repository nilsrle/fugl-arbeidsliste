# For agenter

Dette er inngangen for Cursor, Claude Code, Gemini, Copilot og andre agenter. Les denne filen før du endrer noe. `docs/arkitektur.md` har mer om dataflyt og database. `docs/regler.md` er reglene med brukerens ord. `README.md` er for mennesker.

## Hva appen er

Statisk, mobil PWA uten byggesteg. Barna huker av gjøremål. Mamma og Nils godkjenner og endrer listen. En familie kan ha flere barn. Fugl er det første, med id `fugl`. GitHub Pages serverer rotmappen. Supabase er databasen når `js/config.js` er fylt ut. Uten det er appen i prøvemodus og bruker `localStorage`.

## Språk og navn

- Appen heter Fugleappen. Fugl er det første barnet. «Hei, {navn}» og «Se {navn}s side» bruker barnets navn, ikke appens. `possessive` i `js/render.js` lager «Fugls» og «Mads'». Repoet og adressen heter fortsatt `fugl-arbeidsliste`.
- Brukergrensesnittet er norsk bokmål, kort og hverdagslig.
- Maskoten heter fuglen. Skriv aldri kylling eller kyllingen.
- Husholdningen er Mamma og Nils. Nils er stefar. Kall ham ikke pappa eller far. Den andre voksne heter Mamma, ikke mor eller moren.
- Teksten i barnets uke er nøyaktig «Du er hos Mamma og Nils denne uken» når barnet er der. Foreldrene ser «{navn} er hos Mamma og Nils denne uken». «Mamma og Nils» er familiens navn (`families.name`, `homeName`), så en annen familie ser sitt eget navn. Skriv aldri «Mamma og Nils» rett i koden.

## Forretningsregler

Ikke endre disse uten å oppdatere tester, `docs/regler.md`, README og CHANGELOG.

- Hver oppgave har sitt eget beløp i kroner. Bare det en forelder godkjenner, teller.
- Bonus er et fast beløp når et valgt antall oppgaver er godkjent i perioden. Standard er 50 kr ved 3 oppgaver. Den gis én gang per periode. Antall og beløp settes per barn.
- Streak er antall hele perioder på rad. Den gir ikke penger. Fuglen får nye antrekk etter 1, 3, 6, 10 og 15 hele uker.
- En hel uke betyr at alt i den ukens liste ble sendt inn innen periodens sluttdato og senere godkjent. Én «ikke gjort» bryter streaken.
- «Fullfør uke» krever minst én avhuket oppgave. Avhukede blir `pending`. Uavhukede blir `missed` og gir 0 kr. De flyttes ikke til neste uke.
- Tar perioden slutt uten innsending, blir åpne oppgaver `missed`, også om de var huket av. Det er standard.
- Har familien `autoSubmit` på (`families.auto_submit`, Mer → Familien), blir åpne oppgaver som er huket av med alle punktene `pending` med `submittedOn` lik periodens siste dag når perioden er over. Resten blir `missed`. Regelen står både i `forfeitOpen` i `js/logic.js` og i `maintain_periods` i `supabase/schema.sql`, og de må gi samme svar.
- Neste periode bygges på nytt fra katalogen. Ingen carry-over.
- En forelder sender én oppgave tilbake om gangen, med en beskjed til den oppgaven (`sendBack` med én id). Resten godkjennes samlet (`approvePending`). I skyen lagrer RPC `approve_week` oppgavene, bonusen, uken og utbetalingen i én transaksjon, med de samme reglene. Den stopper hvis det som venter i databasen, ikke er de oppgavene forelderen så (`p_ids`), eller beløpene ikke stemmer. Endres reglene i `approvePending`, må `approve_week` endres likt. En valgfri takk (høyst `THANKS_MAX` = 200 tegn) lagres på utbetalingen, ikke på uken, og sendes ikke i varsler.
- Beløp på noe som er sendt inn, godkjent eller stengt, endres ikke når katalogen endres. Åpne rader oppdateres med en gang.
- Samvær er per barn. Fugl: ankerdato `2026-11-27`, `stayDays` 7, `cycleDays` 14. Aktiv uke er fra og med ankomstdag til og med avreisedag. 2. desember 2026 ligger i uken 27. november–4. desember. Neste aktive uke er 11.–18. desember. Søsken kan ha en annen plan, og to barn kan ha uke fra samme dag.
- Hverdagsplikter gir ikke penger og teller ikke på Fullfør uke. Avhukingen gjelder den dagen.
- To oppgaver med samme navn er to rader, vist som (1/2) og (2/2). «Lag en kopi» i oppgaveskjemaet lager en kopi og åpner den.

## Flere familier

- Fra 1.4.0 kan databasen ha flere familier. `families` har id, navn, standard påminnelse og `auto_submit`. `ntfy_nils` og `ntfy_mor` brukes ikke fra 1.5.0. Alt som fantes før, er familien `f-1`, «Mamma og Nils». `settings` brukes ikke lenger og kan ingen innlogget bruker lese.
- Alle tabellene med familiens data har `family_id`: `children`, `chores`, `duties`, `periods`, `chore_instances`, `payouts`, `duty_checks`, `reminder_log`, `pay_reminders`, `missions`, `goals`, `allowed_emails` og `members`. Kolonnen er påkrevd.
- `members` har én rad per konto og familie, med `role`, `child_id` og `via` (`email`, `code` eller `creator`). En konto kan være med i flere familier, for eksempel et barn med to hjem. Samme e-post kan stå i familielisten til flere familier. Primærnøkkelen i `allowed_emails` er `(family_id, email)`.
- Tilgang går gjennom `is_member(f)`, `is_parent(f)`, `family_role(f)` og `sees_child(barn)`. En forelder ser og skriver bare i sin egen familie.
- `guard_family` setter og sjekker familien på hver ny eller endret rad. Familien kommer fra barnet raden gjelder. Alt raden peker på (uke, oppgave, oppdrag, plikt, barnet som tok oppgaven) må være i samme familie, og en rad kan ikke flyttes til en annen familie. Nye uker, oppgaver i uken, utbetalinger og avhukede plikter må ha id-en appen lager (`barn_start`, `i-uke-oppgave`, `pay-uke-…`, `plikt|barn|dag`), så en familie ikke kan ta en id den andre familien kommer til å bruke. En eldre app som ikke sender familien, får kontoens familie hvis kontoen bare er med i én.
- Appen åpner én familie om gangen: den som var åpen sist (`fugl-familie` i `localStorage`), ellers den første. `loadCloud(client, familyId)` leser bare den familien, og `saveCloud` lagrer og sletter bare i den. Fra 1.10.0 bytter den som er med i flere familier, under Mer eller Meg (`familySwitcher`, skjemaet `switch-family`). `loadFamilies` leser navnene bare når kontoen er med i flere.
- Et barn sier hvilket barn det er: `child_action` får `child_id` i `payload`, og `set_my_reminder` får `p_child`. Uten det gjelder barnet kontoen er i én familie.
- Id-ene til barn, oppgaver og plikter er felles for alle familiene. Standardoppgavene (`bad`, `gang` …) finnes bare i `f-1`. En ny familie må få nye id-er.

## Nye familier og koder (1.10.0)

- `create_family(p_name, p_adult, p_child)` lager familien (`f-` + 12 heksadesimale tegn, `created_by`), én voksen, ett barn med uke fra i dag hver uke og den voksne som betaler, forelderens e-post i `allowed_emails` og medlemskapet. Ingen oppgaver. Den krever innlogging med bekreftet e-post og at `app_settings.open_families` er på. Høyst 3 familier per konto og 30 nye familier i timen til sammen. Navnet har høyst 60 tegn, den voksne og barnet 40.
- `app_settings` har én rad. `open_families` er av som standard. Bare SQL Editor kan slå den på. Alle innloggede kan lese den. Appen leser den én gang per innlogging (`loadAppSettings`) og viser «Opprett en ny familie» bare når den er på, og bare til en konto med e-post.
- `create_join_code(p_family, p_role, p_child)` lager en kode for et barn eller en voksen. Bare en forelder i familien. Koden har 10 tegn uten I, L, O og U (`XXXXX-XXXXX`), gjelder i 15 minutter og kan brukes én gang. `join_codes` lagrer bare `code_hash` (sha256), aldri koden. Høyst 20 koder per familie i døgnet. Koder som gikk ut for mer enn et døgn siden, slettes når en ny kode lages.
- `redeem_code(p_code)` kaster ikke. Den gir `{ ok, message }` eller `{ ok, family_id, role }`. `normalize_code` tåler små bokstaver, mellomrom og bindestrek, og leser O som 0 og I og L som 1. Feil, brukt eller gammel kode lagres i `code_attempts`. Etter 10 feil forsøk på en konto i timen, eller 300 til sammen på 10 minutter, avvises også riktige koder til det har gått en stund.
- En kode for en voksen krever bekreftet e-post. E-posten legges i `allowed_emails`, så den kan fjernes under Kontoer som før. En kode for et barn fra en konto med e-post gjør det samme med `child_id`. Fra en konto uten e-post (Anonymous Sign-Ins) blir det bare en rad i `members` med `via = 'code'` og tom e-post. Høyst 30 slike per familie. `members_family_email` er unik bare når e-posten ikke er tom, så to telefoner uten e-post kan være med i samme familie.
- `remove_code_member(p_family, p_user)` lar en forelder fjerne en telefon som logget inn med kode. Appen viser dem under Konto og personvern (`loadCodeMembers`).
- Innlogging med kode på innloggingssiden vises bare med `codeLogin: true` i `js/config.js`, og krever Anonymous Sign-Ins i Supabase → Authentication. `joinWithCode` logger inn uten e-post (`signInAnonymously`) hvis ingen er logget inn, og kaller `redeem_code`. Feiler koden, er telefonen fortsatt logget inn og kan prøve igjen. En telefon som logget inn med kode, får spørsmål før den logger ut, fordi den trenger en ny kode for å komme inn igjen.

## Flere barn

- `children` har navn, ukeplan (`anchorDate`, `cycleDays`, `stayDays`), bonus, `payerMode`, egen påminnelse og `ntfyTopic`. Familiens rad i `families` har det som gjelder hele familien: navnet, standard påminnelse og `auto_submit` (`settings.autoSubmit`).

## De voksne

- Fra 1.5.0 har hver familie en liste med voksne i `adults` (`state.adults`): `id`, `name`, `ntfyTopic`, `position`. Primærnøkkelen er `(family_id, id)`, så samme id kan finnes i to familier. Familien `f-1` har `nils` (Nils) og `mor` (Mamma). `blankState` og prøvemodus har de samme to.
- De voksne betaler og får varsler. Betaleren er en voksen-id: `children.payer_mode` er `id` (alltid den voksne) eller `alternate_id` (etter tur, med den voksne først), `periods.payer_override` og `payouts.payer` er en id. `payerFor(period, child, adultsOf(state))` regner ut betaleren, og `payerName(id, adults)` gir navnet. Med to voksne er «etter tur» annenhver uke, som før. En id som ikke finnes, blir den første voksne.
- `updateFamily` endrer familiens navn og de voksne og kan legge til en voksen. `removeAdult` nekter å fjerne den siste voksne, en voksen som står på en utbetaling, og en voksen som er valgt som betaler for et barn. Ukene der den voksne var valgt, går tilbake til standard.
- `adultTopics(state)` gir emnene til de voksne. Varsler om innsending og anbud går dit, utbetalingsvarselet går til betaleren, og påminnelsen går til barnet og de voksne.
- Fra 1.9.0 leser bare en forelder `adults` (SEC-02). Et barn i skyen får en tom liste, så `adultTopics` gir ingen emner og barnets telefon sender ingenting. `child_action` varsler de voksne fra databasen i stedet (`notify_adults` → `send_ntfy` → pg_net), etter `submit_week`, `propose_mission` og `answer_offer`, med samme tekst som appen. Endrer du teksten i `app.js`, endre den i `child_action` også. I prøvemodus og mot en eldre database sender telefonen selv, som før. Barnets skjermer skal ikke trenge navnene til de voksne.
- Oppgaver og plikter har `childId`. Tom betyr felles (oppgave) eller alle barna (plikt). `choresFor` og `dutiesFor` gir barnets egne pluss de felles.
- Ukens id er `${childId}_${start}`, for eksempel `fugl_2026-11-27`. Understrek fordi `,.:()` er reservert i filtrene til PostgREST. Instans- og utbetalings-id-er endres ikke.
- Felles oppgave betyr «én jobb, ett barn». Hvert barn med uke får en kopi med `shared: true`. Huker et barn av, får søskens åpne kopier i uker som overlapper status `taken` og `takenBy`. Fjernes haken, åpnes de igjen hvis søskens uke ikke er stengt og ikke er over. `taken` teller ikke i innsending, bonus eller streak, og en uke med bare `taken` er ikke hel. Barnet ser ikke oppgaver et søsken har tatt. Blir en felles kopi ferdig fordi en forelder fjerner et kriterium (`applyChoreToOpen`), tar den første kopien oppgaven på samme måte, så to søsken ikke får betalt for den samme.
- En felles oppgave kan ikke være eget område eller i en valggruppe. `upsertChore` avviser det, og databasen har `chores_felles_check`.
- Antallet barnet skal velge i en valggruppe, er det minste `choicePick` i gruppen (`groupsOf`), som `min(choice_pick)` i `maintain_periods` og `child_action('pick')`. `upsertChore` setter tallet som lagres, på alle barnets oppgaver i gruppen.
- `materialize` lager ikke uker som er over i ettertid, akkurat som `maintain_periods`. Et nytt barn med første uke i fortiden eller en flyttet startdato får derfor ikke en historikk med uker som aldri fantes. En åpen uke fra før startdatoen ble flyttet, stenges når den er over.
- Hverdagsplikter: `dutyChecks[barn][dag][plikt]`, og i databasen id `plikt|barn|dag`. Påminnelsesloggen: `barn|dag`, og primærnøkkel `(child_id, day)`.
- Et barn kan ikke slettes i appen.
- Grenser mot misbruk (SEC-08): `LIMITS` i `js/logic.js` har antallene (12 barn, 200 oppgaver, 50 hverdagsplikter, 30 kontoer) og lengdene i skjemaene (navn 80, barnets navn 40, forklaring 2 000, punkt 120, valggruppe 40, kontonavn 80). `MAX_ADULTS` er 6. `upsertChore`, `duplicateChore`, `upsertDuty`, `upsertChild` og `add-email` i `app.js` gir en beskjed før databasen sier nei. Databasen har de samme antallene i `guard_family_size` og romsligere lengder i `*_size_check`. En test i `js/logic.test.js` sjekker at antallene er like. Endrer du et antall, endre begge.

## Egne oppdrag

- Sparemål: ett aktivt mål per barn (`activeGoal`, unik indeks `goals_one_active`). `validateGoal` og `child_action('set_goal')` har de samme feilmeldingene: navn 1–`GOAL_TITLE_MAX` (40) tegn og helt beløp 1–`GOAL_MAX_KR` (50 000). `set_goal` endrer navn og beløp på målet som finnes, og beholder `started_at`. `end_goal` setter `ended_at`. `goalProgress` summerer `amountKr` (med bonus, betalt eller ikke) for barnets utbetalinger med `createdAt` fra `startedAt`, og sammenligner tid, ikke tekst. Brukeren har bestemt at det som teller, er «det som er tjent siden målet ble satt». Forelderen skriver aldri `goals`: tabellen er med i `tablesFromState` (eksporten), men ikke i `planCloudSave`.
- Barnet sender et anbud: `title`, `problem`, `solution`, `priceKr` (helt tall 1–10 000). `validateMission` i `js/logic.js` og `child_action('propose_mission')` har de samme feilmeldingene. Høyst `MAX_OPEN_MISSIONS` (5) som venter (`proposed` eller `countered`) per barn.
- Status: `proposed` → `accepted` (forelder godkjenner, `amountKr = priceKr`), `countered` (forelder gir motbud `offerKr`, aldri lik prisen), `rejected` (forelder avslår, `parentNote` er påkrevd) eller `withdrawn` (barnet trekker). `countered` → `accepted` (barnet sier ja, `amountKr = offerKr`) eller `withdrawn` (nei takk). `accepted` → `rejected` med «Avlyst.» så lenge oppgaven er åpen.
- Et godkjent oppdrag blir én instans med `missionId`, `choreId: null`, id `i-${periodId}-${missionId}`, `sortOrder` 1000 og løsningen som forklaring. `placeMissions` legger den i barnets åpne uke (ikke stengt, i dag innenfor uken). Ellers venter den til neste uke. `missions.instanceId` peker tilbake. Ett oppdrag kommer i én uke, aldri to (`chore_instances_one_per_mission`).
- En oppdragsinstans telles i penger og bonus som andre godkjente instanser. `countsForWeek` holder den utenfor `periodQualifies` og `waitingOnApproval`, så den verken gjør uken hel eller bryter streaken når den blir `missed`.
- `missionStage` gir `waiting` for et godkjent oppdrag uten instans, ellers instansens status.

## Roller og lagring

- `parent`: Mamma eller Nils. Kan skrive oppgaver, beløp, innstillinger, godkjenning og utbetaling i sin egen familie.
- `child`: et barn. `allowed_emails.child_id` kobler kontoen til barnet, og `members.child_id` er barnet i den familien. Skriver ikke tabellene selv. Alt går gjennom RPC `child_action`, som bare rører barnets egne rader. Det gjelder også anbudene. En barnekonto uten barn får beskjed om at en forelder må koble den under Mer → Kontoer. Kontoene står under Mer → Konto og personvern.
- Medlemskap kommer fra `claim_membership`. Den returnerer `{ ok, message }` og kaster ikke. E-posten må være bekreftet og finnes i `allowed_emails` (små bokstaver). Kontoen får én rad i `members` for hver familie der e-posten står. Er e-posten ikke bekreftet, eller fjernet fra en familieliste, slettes medlemsraden i det samme kallet, og slettingen blir stående fordi funksjonen returnerer i stedet for å kaste. Medlemskap med `via = 'code'` beholdes: en konto uten e-post er med så lenge en forelder ikke har fjernet den. En konto uten e-post og uten medlemskap blir bedt om koden. `sync_allowed_member` holder rollen, navnet og barnet i `members` likt med familielisten, og sletter medlemskapet når e-posten fjernes.
- `member_role()` gir rollen når kontoen har samme rolle i alle familiene, ellers tom. `my_child_id()` gir barnet når kontoen er barn i én familie. Appen bruker `family_role(f)` og barnet fra medlemskapet.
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
| `js/config.js` | Offentlig Supabase-URL og publishable/anon-nøkkel, og `codeLogin` (innlogging med kode på innloggingssiden). Ingen hemmelighet. |
| `js/app.js` | Oppstart, innlogging, hendelser, `persist`, `childDo`, `activeChild`, service worker, `beforeinstallprompt`. `unsavedInput` sier om noe er skrevet i et skjema uten å være sendt. Da lastes siden ikke på nytt. |
| `js/logic.js` | Rene regler: barn, uker, beløp, bonus, streak, lommebok (`walletFor`), ikoner (`guessIcon`, `choreIcon`, `instanceIcon`), felles oppgaver, egne oppdrag, innsending, påminnelse, flytting av gamle data (`upgradeLegacyState`), og om installasjonsvalget skal vises (`installOffer`). |
| `js/logic.test.js` | Tester for `js/logic.js`. |
| `js/render.js` | HTML for barn (oppgaverader, lommebok, frist, feiring med takk), forelder (ett kort per barn, Godkjenn med «Send tilbake» per rad og «Å betale», Mer i fire deler), ikonvalg, barneskjema, anbud (barnets fane Oppdrag og «Anbud» under Godkjenn), innlogging og avvist konto. |
| `js/storage.js` | `localStorage`, `loadCloud` og `saveCloud` for familien som er åpen, `familyRole`, feiltekst når skriving avvises. `loadCloud` tåler at `goals` mangler (før 1.8.0). `selectAll` og `readAllPages` leser en tabell side for side. `schemaInfo` leser versjonen og `notify`, `databaseWarning` og `notifyWarning` gir den gule stripen til foreldrene. `codeLoginError` sier hva som må slås på når innlogging med kode feiler, og `OUTDATED_CODES` er beskjeden når databasen er eldre enn 1.10.0. |
| `js/storage.test.js` | Tester at endret beløp er med i skriveplanen, at avvist svar kaster, at barn og anbud kommer likt tilbake og lagres i riktig rekkefølge, at en godkjenning lagrer utbetalingen før uken og oppgavene, at `approveCloud` sender utbetalingen og oppgavene til `approve_week`, at bare endrede kolonner sendes for uker og oppgaver som finnes, at lesingen får med alle radene når databasen gir færre per svar, og at familien følger med i alt som leses, lagres og slettes. |
| `js/render.test.js` | Legger tekst som prøver å bli HTML i alle felt fra databasen og sjekker at ingen skjerm, skjema, feiring eller innlogging gjør den til HTML (TEST-01). |
| `js/map.js` | Tilstand ↔ database-rader. Med `state.familyId` får hver rad `family_id`, og innstillingene og familiens navn blir familiens rad i `families`. De voksne blir rader i `adults`. `exportFamily` gir familiens rader til nedlasting, og `payoutsCsv` gir utbetalingene som CSV med semikolon og vern mot formler. |
| `js/bird.js` | SVG for fuglen. |
| `js/notify.js` | POST til ntfy.sh. |
| `sw.js` | Nettverk først med `cache: no-cache`, deretter lokal kopi hvis telefonen er offline. Bare en sideåpning får forsiden som reserve, aldri et skript eller stilark. Cache `fugl-v22`. |
| `manifest.webmanifest`, `icons/` | PWA-ikoner. `start_url` og `scope` er `./`, så de virker under `/fugl-arbeidsliste/`. Ikke bruk `/`. |
| `supabase/schema.sql` | Tabeller, RLS, triggere (også `guard_family`, `guard_family_size`, `guard_mission` og `guard_own_account`), grensene for lengde (`*_size_check`), `claim_membership`, `create_family`, `create_join_code`, `redeem_code`, `remove_code_member`, `normalize_code`, `code_hash`, tabellene `app_settings`, `join_codes` og `code_attempts`, `child_action`, `approve_week`, `maintain_periods`, `place_missions`, `is_member`, `is_parent`, `family_role`, `my_child_id`, `sees_child`, `shared_claimer`, `apply_checked`, varsler fra databasen (`send_ntfy`, `notify_adults`, `format_kr`, `format_range` og pg_net), flyttingen fra ett barn til flere og flyttingen til familien `f-1`. Sist i filen settes `schema_version` med `notify`. Kan kjøres på nytt uten å endre familiens data. Standardoppgaver og eksempeladresser legges bare inn første gang. |
| `supabase/test/supabase.sql` | Det Supabase har fra før (rollene `anon`, `authenticated`, `service_role`, `auth.users`, `auth.uid()`), pluss testhjelperne `test.ok`, `test.throws`, `test.throws_with`, `test.login` og `test.logout`. `net.http_post` lagrer i `test.ntfy` i stedet for å sende. Kjøres bare i testene. |
| `supabase/test/01-tilgang.sql` | Hvem kan lese, skrive og kalle funksjonene: anon, fremmed, ubekreftet, forelder, barn og service-nøkkelen. Alle innloggede leser `schema_version`, ingen endrer den. Barnet ser ikke de voksne eller de gamle emnene i `families`. `anon` leser ikke `app_settings`, `join_codes` eller `code_attempts` og kaller ikke funksjonene for familier og koder. |
| `supabase/test/02-familiedata.sql` | Legger inn en godkjenning og en utbetalt ukeslønn, og sletter en standardoppgave og eksempeladressene. |
| `supabase/test/03-flere-barn.sql` | Fugl og Ola: egne uker, felles oppgave som tas og gis tilbake, at søsken ikke ser eller rører hverandres data, plikter, valg og påminnelse per barn, og en barnekonto uten barn. |
| `supabase/test/04-oppdrag.sql` | Kari sender anbud. Forelder godkjenner med upsert, gir motbud og avslår. Barnet sier ja til motbud og trekker anbud. Oppdraget kommer i uken én gang. Svar fra en gammel skjerm og avlysning etter innsending avvises. Søsken ser ikke anbudene. |
| `supabase/test/05-kontoer.sql` | En forelder kan ikke fjerne sin egen konto eller gjøre seg selv til barn, men kan endre navnet sitt og fjerne en annen forelder. SQL Editor kan alt, men ikke legge til en konto uten familie. |
| `supabase/test/06-familier.sql` | Familien Berg (`f-2`) ved siden av `f-1`. Ingen familie ser eller rører den andres data, felles oppgaver blir i sin familie, ingen kan ta en id den andre familien kommer til å bruke, og Fugl er barn i begge familiene og sier hvilket barn hun er. |
| `supabase/test/07-ukeslutt.sql` | Ukeslutt med og uten `auto_submit` i familiene Lund (`f-3`) og Dal (`f-4`), og at bare en forelder kan endre valget. |
| `supabase/test/08-godkjenning.sql` | `approve_week` i familien Strand (`f-5`): tilgang, uke som er endret, feil beløp, manglende bonus, betaler fra en annen familie, at alt rulles tilbake, ny godkjenning av samme uke og at bonusen gis én gang. |
| `supabase/test/09-sparemal.sql` | Sparemål med `child_action`: eget mål, ett om gangen, søsken og andre familier ser det ikke, forelderen ser uten å skrive. |
| `supabase/test/10-varsler-og-grenser.sql` | Familien Vik (`f-6`): varslene fra databasen ved innsending, anbud og svar på motbud, at ingen innlogget kan sende selv, at handlingen går gjennom når sendingen feiler, grensene for lengde og antall, og grensen per døgn for anbud og sparemål. |
| `supabase/test/11-familier-og-koder.sql` | `create_family` av og på, uten bekreftet e-post, grensene per konto og per time, og at den nye familien er tom. Koder: bare hash lagres, riktig familie og barn, én gang, 15 minutter, små bokstaver og O for 0, grensen for feil forsøk, en voksen må ha e-post, to telefoner uten e-post i samme familie, at `claim_membership` beholder dem, at en forelder fjerner en telefon, og at et barn ikke kan lage koder. |
| `supabase/test/fixtures/schema-1.0.12.sql` | `schema.sql` fra 1.0.12, før det fantes flere barn. Bare for migreringstesten. Ikke endre den. |
| `supabase/test/migrering/` | `01-gammel.sql` legger inn data og kontoer slik 1.0.12 hadde dem. `02-sjekk.sql` sjekker at alt er blitt Fugls og familien `f-1` etter at den nye `schema.sql` er kjørt. |
| `supabase/test/99-etter-ny-kjoring.sql` | Kjøres etter at `schema.sql` er kjørt på nytt oppå data. Sjekker at ingenting er tilbakestilt. |
| `scripts/test-db.sh` | Lager databasen `fugl_test`, kjører `schema.sql` to ganger, testene, `schema.sql` igjen og `*etter-ny-kjoring*`. Deretter `fugl_migrering`: 1.0.12, gamle data, ny `schema.sql` og `migrering/02-sjekk.sql`, to ganger. Sletter databasene. |
| `scripts/remind.mjs` | Påminnelse fra GitHub Actions, én per barn i hver familie. Bruker service role bare her, aldri i nettleseren. `schema.sql` gir `service_role` bare `select` på tabellene skriptet leser (også `payouts` og `pay_reminders`) og `insert` i `reminder_log` og `pay_reminders`, fordi nyere Supabase-prosjekter ikke gir den noe av seg selv. Etter barna sender det `payerReminders`: én melding per voksen som betaler, dagen etter en godkjenning som ikke er betalt, på familiens tid, én gang per utbetaling (`pay_reminders`). `FORCE` gjelder ikke den. Kan `payouts` eller `pay_reminders` ikke leses, skriver skriptet `::warning::` og sender likevel til barna. Mangler hemmelighetene, feiler en planlagt kjøring med `::error::`, og en manuell kjøring skriver `::warning::`. Loggen har bare antall, aldri barnas navn. Leser tabellene side for side med `readAllPages` og deler radene opp etter `family_id`. |
| `scripts/rest.mjs`, `scripts/rest.test.mjs` | `restBase` lager adressen til REST-API-et og tåler `/rest/v1/` til slutt i `SUPABASE_URL`. `restErrorHint` gir en norsk forklaring i loggen når Supabase svarer med feil. |
| `.github/workflows/pages.yml` | Publiserer rotmappen til GitHub Pages ved push til `main`, etter at `npm test` og `npm run test:db` har gått gjennom. Opplasting og publisering er to jobber i samme kjøring. Bare publiseringsjobben har `pages: write` og `id-token: write`. Dette er den eneste publiseringen. |
| `.github/workflows/reminder.yml` | Kjører `scripts/remind.mjs` 17 og 47 minutter over hver time. To kjøringer går aldri samtidig (`concurrency: reminder`). Har bare `contents: read`. |
| `.github/workflows/test.yml` | `npm test` og `npm run test:db` mot en Postgres 16-tjeneste, ved push til `main` og i pull requests. `checkout` og `setup-node` er låst til commit-SHA i alle arbeidsflytene. |
| `docs/diagnose.sql` | Spørringer Nils kan kjøre i SQL Editor for å se e-post, user_id, roller og beløp. |
| `docs/sikkerhetskopi.md` | Hva Supabase tar vare på, en egen kopi en gang i uken med Supabase CLI, og gjenoppretting av rader eller hele prosjektet. En kopi har e-poster og barnas navn og skal aldri inn i repoet eller i en Actions-artefakt. |

## Dataflyt

1. `boot` i `js/app.js`. Uten URL og nøkkel i `window.FUGL_CONFIG`: prøvemodus og `loadLocal`. Med konfigurasjon: Supabase-klient, Google, e-postkode eller kode fra en voksen (`joinWithCode`), deretter `claim_membership`. Uten familie vises «Ikke med ennå» med feltet for koden, og «Opprett en ny familie» når det er slått på. Så leses alle kontoens rader i `members`, og én familie åpnes (`pickMembership`).
2. `loadCloud` leser familiens tabeller side for side (`selectAll`, sortert på primærnøkkelen). Supabase gir høyst `max_rows` rader per svar (1000) og sier ikke fra om resten. Forelder kjører `materialize` og lagrer hvis det mangler perioder eller instanser. Feiler den lagringen, vises listen med feilen, ikke «Ingen rolle».
3. Klikk og skjema går til `commit`. Den endrer tilstanden i `js/logic.js` og kaller `persist`.
4. Barnet i skyen er `child_id` i medlemskapet, og kaller `childDo` → `child_action` med `child_id` i `payload`. Deretter leses tilstanden på nytt. Feiler handlingen, leses den også på nytt, og meldingen vises.
5. `activeChild()` er barnekontoens barn, ellers barnet som er valgt (`ui.childId`, lagret som `fugl-barn`), ellers det første.
6. Realtime lytter bare på familien som er åpen (`subscribeFamily` i `app.js`, en kanal `fugl-{familie}` med filteret `family_id=eq.…`, og `id=eq.…` for `families`). Kanalen byttes når familien byttes, og fjernes ved utlogging. `allowed_emails`, `members` og `settings` er ikke i sanntid, fordi Postgres sender primærnøkkelen ved sletting uten å sjekke RLS. Realtime kan laste på nytt, men ikke mens en lagring pågår, skjemaet er åpent, noe er skrevet i et skjema uten å være sendt, eller like etter en vellykket lagring. Listen lastes også på nytt når appen kommer tilbake i forgrunnen, og når datoen har skiftet siden sist den ble lastet. Da lagres en ny uke fra databasen, ikke bare på skjermen. Feiler lagringen, vises det forrige beløpet igjen.
   En ny service worker laster siden på nytt, men ikke når noe er skrevet uten å være sendt, eller et anbud ikke kom frem.
7. `renderApp` tegner på nytt. `render()` husker elementet som hadde fokus (`focusKey`: `id`, eller `data-action` med `data-id`, `data-tab` og de andre nøklene) og setter fokus tilbake etterpå (`restoreFocus`), så tastatur og skjermleser ikke havner øverst. Barnets fane er `oppgaver`, `oppdrag` eller `meg`. Forelder har `oppgaver`, `godkjenning`, `penger`, `uker`, `mer`. Oppgaver, Penger og Uker viser barnet som er valgt. Penger har lommeboken, barnets sparemål (`goalSummary`, bare til å se) og utbetalingene. Godkjenning og Mer gjelder hele familien. Feilmeldinger har `role="alert"`, andre meldinger `role="status"`, aktiv fane `aria-current="page"`, og innholdet ligger i `<main>`.
8. En godkjenning i skyen går gjennom `commit(work, after, save)`: `save` er `saveApproval`, som kaller `approveCloud` → RPC `approve_week` og leser familien på nytt. Svarer databasen at funksjonen mangler (`missingFunction`), lagrer `persist` som før. Ellers lagrer `saveCloud` utbetalingene før ukene og oppgavene i uken. For uker og oppgaver i uken som finnes, sender `saveCloud` bare kolonnene som er endret (`patches` fra `planCloudSave`, `update` per gruppe av like endringer), så barnets avhuking ikke overskrives av forelderens gamle kopi. Feiler noe midt i, finnes utbetalingen allerede, og neste godkjenning lager samme id (`payoutId`), så ingenting betales to ganger.

## Supabase, kort

Tabeller: `families`, `adults`, `allowed_emails`, `members`, `settings` (ikke i bruk), `children`, `chores`, `duties`, `periods`, `chore_instances`, `payouts`, `duty_checks`, `reminder_log`, `pay_reminders`, `missions`, `goals`, `schema_version`, `app_settings`, `join_codes`, `code_attempts`.

RLS: en forelder kan lese alt i sin egen familie. Et barn leser bare sin egen rad i `children`, sine egne uker, instanser, utbetalinger, plikter og påminnelser (`sees_child`), pluss familiens felles oppgaver og plikter og familiens rad i `families`. Fra 1.9.0 leser bare en forelder `adults`, så barnet ser ikke emnene til de voksne. I `allowed_emails` og `members` ser barnet bare sin egen konto. Bare `is_parent(family_id)` kan skrive katalog, innstillinger, utbetalinger og e-poster. En familie lages bare med `create_family`. Ingen kan slette en familie fra appen ennå. `join_codes` og `code_attempts` har RLS uten regler, og `anon` og `authenticated` har ingen rettigheter. Bare funksjonene for koder bruker dem. Alle innloggede kan lese `app_settings`, ingen kan endre den. Barn skriver perioder, instanser og anbud via `child_action`, ikke direkte. `missions` leses med `sees_child`, og bare en forelder skriver. `goals` leses med `sees_child`, så søsken ikke ser hverandres mål, og har ingen skriveregel: bare `child_action` skriver. `pay_reminders` har RLS uten regler, og `anon` og `authenticated` har ingen rettigheter. Bare påminnelsen bruker den. `guard_mission` lar en forelder bare svare: tekst og pris er barnets, og et svar fra en gammel skjerm (barnet har trukket anbudet eller svart på motbudet) avvises med «anbudet er endret». En forelder kan ikke lage et anbud. `guard_own_account` hindrer en innlogget forelder i å fjerne sin egen konto eller endre sin egen rolle i familien, så det alltid er minst én forelder igjen. `guard_family` holder hver rad i én familie. SQL Editor kan alt. Tilgangsfunksjonene er `security definer` og leser `members`.

RPC: `claim_membership`, `create_family`, `create_join_code` og `remove_code_member` (bare forelder), `redeem_code`, `approve_week` (bare forelder), `child_action` (`maintain`, `set_checked`, `set_criterion`, `move`, `pick`, `unpick`, `submit_week`, `set_duty`, `propose_mission`, `withdraw_mission`, `answer_offer`, `set_goal`, `end_goal`), `maintain_periods`, `set_my_reminder`, `family_role`, `is_member`, `is_parent`, `member_role`, `my_child_id`. `shared_claimer`, `apply_checked`, `place_missions`, `child_family`, `my_child`, `send_ntfy`, `notify_adults`, `format_kr`, `format_range`, `normalize_code` og `code_hash` er interne: ingen innlogget bruker kan kalle dem. `maintain_periods` vedlikeholder bare familiene til den som er logget inn. Med service-nøkkelen eller i SQL Editor tar den alle.

Postgres lar alle kalle nye funksjoner, og Supabase gir i tillegg `anon` rett til dem. Nederst i `schema.sql` tas `execute` fra `public` og `anon` for hver RPC, og gis til `authenticated` (og `service_role` der det trengs). Legger du til en RPC, legg den inn der og i `supabase/test/01-tilgang.sql`. `maintain_periods` uten bruker slipper bare gjennom med service-nøkkelen eller uten JWT (SQL Editor).

Detaljene står i `docs/arkitektur.md`.

## Barnets skjerm

- Oppgaver: «Hei, {navn}» og én fugl (`childHeader`). Trykk på fuglen sier «Du er en fugl!». Under det kommer det kompakte ukesbanneret med siste dag (`deadlineText`: «Siste dag i dag», «Siste dag i morgen» eller «Siste dag fredag, om 2 dager», og «Uken er sendt inn» når den er stengt), kroner og antall (`weekProgress`: «150 av 370 kr» og «2 av 7 gjort», stolpen fylles etter kroner), gjøremålene, eventuelle valg, hverdagsplikter uten forklaringstekst, og knappen fra `submitButton`. Er noe ikke huket av, sier den «Send inn 2 av 7 · 150 kr» og «5 oppgaver blir stengt og gir 0 kr». Er alt huket av, «Fullfør uke · 370 kr».
- Hver oppgave er én rad (`choreRow`): avhuking, ikon, navn, en linje under (punkter, «Ditt område», «Felles», beløp når den venter eller er godkjent) og beløp eller status. «Venter» er blå (`pill wait`). Rødt brukes ikke for noe som bare venter. Trykk på raden folder ut punktene, «Slik gjør du det» og «Velg bort» (`ui.expandedId`, én rad om gangen). En beskjed fra en forelder står alltid synlig. Pilene opp og ned vises bare i «Endre rekkefølge» (`ui.reorder`), og da er avhukingen skjult.
- Oppdrag: motbud å svare på, skjemaet «Nytt anbud» med forklaringen bak «?», tre eksempler før det første anbudet, og «Dine anbud». Teksten i skjemaet blir stående hvis sendingen feiler (`ui.missionDraft`). Prikken på fanen viser motbud som venter.
- Meg: fuglen med neste antrekk, uker på rad og bonusen øverst. Før første hele uke står «Første hele uke gir fuglen et nytt antrekk: Sløyfe.», ikke «0 uker på rad». Så lommeboken (`walletCard`: til gode, utbetalt hittil, tjent denne eller forrige uke, i måneden og totalt, og hva som venter på godkjenning), reiret med en tekst om hva det betyr, sparemålet (`goalCard`: skjemaet `set-goal` uten mål, ellers navnet, `goalBar`, «N kr igjen» eller «Nådd!» med «Lag et nytt mål», og «Endre målet» med skjemaet og «Avslutt målet», `end-goal`), «Det jeg har fått til» (`achievedList` med `weeksAchieved`: de `WEEKS_SHOWN` = 8 siste ukene med noe godkjent, med oppgavene, beløpet med bonus, takken, «Hel uke» og om den er betalt), «Slik virker uken» (det som gjelder denne uken, reglene bak «?»), påminnelse, «Dette vet appen om meg» (`aboutMe`), installasjonsvalget, hvem som er innlogget og «Logg ut».
- Feiringen «Godkjent! Du fikk X kr.» vises én gang per utbetaling (`maybeCelebrateApproval`, `fugl-sett-utbetaling` i `localStorage`), neste gang barnet åpner appen innen sju dager, også i prøvemodus. Har forelderen skrevet en takk (`payouts.thanks`), står den i feiringen, og feiringen lukkes bare med «Hurra».
- Lange forklaringer ligger bak en «?» ved overskriften (`helpTitle` og `helpBox` i `js/render.js`). Det gjelder «Nytt anbud», «Slik virker uken», og hos forelderen Oppgaver, Hverdagsplikter, Ukeplan, Familien, Barna, Varsler og Konto og personvern. `data-action="help"` viser og skjuler boksen i `app.js` uten `render()`, så tekst i et skjema blir stående. `ui.helpOpen` husker hvilke som er åpne. Skriv nye forklaringer på samme måte, og la det som gjelder akkurat nå, stå synlig.
- Ikonet til en oppgave er `chores.icon`, et av `CHORE_ICONS`. Tomt betyr at `guessIcon` gjetter fra navnet. Et oppdrag har alltid `MISSION_ICON`. Bruk `choreIcon` og `instanceIcon`, ikke `chore.icon` direkte.
- Fanene ligger `position: fixed` nederst, tre store knapper. Easter egg er snakkeboblen «Du er en fugl!» på fuglen i toppen.
- Hjelpetekst og undertekst er minst 16 px på barnets sider. Knapper med hvit tekst bruker `--coral-strong` (`#c23f26`), og fokusrammen har samme farge.

## Forelderens skjerm

- Toppen har familiens navn og «Forelder». Under ligger ett kort per barn (`childCards`): hos dere eller ikke, siste dag, «2 av 7 gjort», hvor mange som venter og hva barnet har til gode. Med flere barn er kortene barnevelgeren (`data-action="pick-child"`).
- Oppgaver: radene har ikon, navn, merkelapper (Felles, Eget område, valggruppe), beløp og en blyant. Pilene vises bare i «Endre rekkefølge» (`ui.reorder`). Skjemaet har navn, beløp, hvem og «ferdig når» øverst, og resten under «Flere valg». «Lag en kopi» står i skjemaet.
- Godkjenn: én rad per oppgave som venter, med punktene barnet huket av. Alt er godkjent som standard. «Send tilbake» (eller «Avvis» når uken er over) er en `<details>` på raden med en beskjed til akkurat den oppgaven (`data-action="send-back-one"`). Skjemaet `approve` har en valgfri takk og knappen «Godkjenn N · X kr» fra `approvalPreview`. Har noen skrevet en beskjed uten å sende den, spør appen før alt godkjennes. Under står «Å betale» med «Kopier beløp» (`copy-amount`, kopierer bare tallet), «Åpne Vipps» (`open-vipps`: kopierer tallet og går til `vipps://`. Forlater ikke siden telefonen innen 2,5 sekunder, sier appen at Vipps ikke åpnet seg) og «Marker som betalt». Vipps har ingen dokumentert lenke for private overføringer med mottaker og beløp, og barnets telefonnummer skal ikke lagres. Etter `PAY_LATE_DAYS` (1) dag står «Ubetalt i 1 dag» eller «Ubetalt i N dager» (`unpaidLabel`, `unpaidDays`: norsk tid fra `createdAt`). Brukeren har bestemt «påminnelse etter 1 dag».
- Mer: Familien (navn, voksne og «Ved ukeslutt: send inn det som er huket av»), Barna, Varsler (hvem som får varsler, standard påminnelse, «Send testvarsel», og emnene under «Avansert») og Konto og personvern (kontoene, «Hva appen lagrer» fra `privacyDetails`, og nedlasting med `export-data` og `export-payouts`). Familien og Varsler er to skjemaer `save-settings`. Felt som ikke står i skjemaet, beholdes (`readFamily`, `readSettings`). «Send testvarsel» lagrer skjemaet knappen står i. Bonusen ligger under «Flere valg» i barneskjemaet.
- Prøvemodus er en smal gul stripe med rollebytte.

## Kjøre og teste

```bash
npm test
npm run test:db
npm start
```

`npm test` er `node --test` og tar med `js/logic.test.js`, `js/storage.test.js`, `js/render.test.js` og `scripts/rest.test.mjs`. Viser du ny fritekst i `render.js`, legg feltet inn i `evilState` i `js/render.test.js`. `npm run test:db` trenger en lokal Postgres (standard `postgres`/`postgres` på localhost, ellers `PGHOST`, `PGUSER`, `PGPASSWORD`). Kjør den når du endrer `supabase/schema.sql`. Åpne http://127.0.0.1:4173/ . På localhost virker `?dato=2026-12-02`. Det virker ikke på GitHub Pages.

Prøvemodus lokalt krever tom `supabaseUrl` og `supabaseAnonKey`. Den publiserte `js/config.js` er fylt ut, så den vanlige serveren viser innlogging. Ikke tøm nøkkelen i en commit for å teste.

## Deploy

Push til `main` kjører `.github/workflows/pages.yml`, som laster opp rotmappen. Siden er https://nilsrle.github.io/fugl-arbeidsliste/ . Sier publiseringen «No artifacts named "github-pages"», har GitHubs liste over artifacts ikke rukket å vise opplastingen ennå. Kjør da bare den feilede jobben på nytt med «Re-run failed jobs». Ikke legg tilbake et Jekyll-oppdrag. Det publiserte etter den statiske siden og lot telefonen bli stående på gammel JavaScript. Det oppdaterer bare frontend. Etter merge av databaseendringer må hele `supabase/schema.sql` kjøres på nytt i Supabase → SQL Editor. Endrer du databasen, øk versjonen i linjen nederst i `schema.sql` og `DB_VERSION` i `js/storage.js` likt. En test sjekker at de er like, og foreldrene får en gul stripe til filen er kjørt. Ikke innfør et byggesystem uten å endre workflow og README. Øk `CACHE` i `sw.js` og `?v=` i `index.html` sitt importkart når klientene skal slippe gammel kode. Importkartet må ta med `storage.js` og de andre modulene, ikke bare `app.js`.

## Sikkerhet

- `js/config.js` skal bare ha Project URL, offentlig nøkkel (`sb_publishable_...` eller eldre anon `eyJ...`) og `codeLogin`.
- En kode for å bli med lagres aldri i klartekst, og `join_codes` skal ikke kunne leses av noen innlogget bruker. Endres reglene for koder, må grensene for feil forsøk beholdes.
- En konto uten e-post (innlogget med kode) skal aldri bli forelder eller opprette en familie.
- Aldri legg `service_role`, `sb_secret_` eller en hemmelig nøkkel i frontend, repo eller logger.
- `SUPABASE_SERVICE_ROLE_KEY` hører bare hjemme som GitHub Actions-hemmelighet for `scripts/remind.mjs`.
- Ikke svekk RLS for å få en lagring til å virke. Fiks rollen eller feilmeldingen.
- Barn skal ikke kunne godkjenne, endre beløp eller skrive hele tabellen.
- Et barn skal ikke kunne lese eller endre et søskens oppgaver, uker, plikter, penger eller anbud. `supabase/test/03-flere-barn.sql` og `04-oppdrag.sql` sjekker det.
- Et barn skal ikke kunne godkjenne sitt eget anbud eller sette beløpet på et oppdrag.
- Ingen RPC skal kunne kalles av `anon`. Databasetestene sjekker det.
- Et barn skal ikke kunne lese emnene til de voksne (SEC-02). De får varsler om alle barna. Varsler som starter hos barnet, sendes fra databasen. Ingen innlogget bruker skal kunne kalle `send_ntfy` eller `notify_adults`.
- Ingen familie skal kunne fylle databasen (SEC-08). Ny tekst i en tabell trenger en øvre lengde i `*_size_check`, og en ny tabell som en forelder kan legge til rader i, trenger en grense i `guard_family_size` eller i funksjonen som skriver.
- Tabeller med e-post eller kontoer skal ikke inn i `supabase_realtime`. Slettinger der filtreres ikke av RLS. `01-tilgang.sql` sjekker det.
- Loggen fra `scripts/remind.mjs` er offentlig i et offentlig repo. Skriv bare antall, aldri navn eller emner.
- En takk fra forelderen sendes aldri i et varsel. Den står bare i appen.

## Når du endrer oppførsel

Oppdater i samme endring: `README.md`, `CHANGELOG.md`, og `docs/regler.md` hvis en regel endres. Oppdater denne filen og `docs/arkitektur.md` hvis flyten, filkartet eller databasen endres. Kjør `npm test`, og `npm run test:db` hvis databasen endres.
