# Arkitektur

Appen er statiske filer. Det finnes ingen pakker i nettleseren utover `supabase-js`, som hentes fra `esm.sh` når innloggingen er slått på. Versjonen er 2.120.0 fordi den godtar både `sb_publishable_` og eldre anon-nøkkel.

## Tilstand

Ett JavaScript-objekt, bygget av `blankState` i `js/logic.js`:

- `familyId` og `familyName`: familien som er åpen. `familyId` er tom i prøvemodus, og `familyName` er «Mamma og Nils»
- `adults`: de voksne i familien, med `id`, `name`, `ntfyTopic` og `position`. I databasen er det `public.adults`
- `settings` med standard påminnelse og `autoSubmit` (send inn det som er huket av ved ukeslutt). I databasen er det familiens rad i `families`, sammen med navnet
- `children` med `id`, `name`, `position`, `anchorDate`, `cycleDays`, `stayDays`, `bonusAmount`, `bonusChores`, `payerMode`, egen påminnelse og `ntfyTopic`
- `chores` katalogen foreldrene redigerer. `childId` tom betyr felles. `icon` er et av `CHORE_ICONS` eller tom, og da gjetter `guessIcon` fra navnet
- `duties` hverdagsplikter. `childId` tom betyr alle barna
- `periods` nøklet på barn og startdato, for eksempel `fugl_2026-11-27`
- `instances` radene barnet ser i en uke, med `childId`, `shared`, `takenBy` og `missionId` for et eget oppdrag
- `payouts` med `childId` og en valgfri takk (`thanks`, høyst 200 tegn, kolonnen `payouts.thanks`), `dutyChecks[barn][dag][plikt]`, `reminderLog` med `barn|dag`, `allowedEmails` med `childId` for barnekontoer
- `missions` barnas anbud: `childId`, `title`, `problem`, `solution`, `priceKr`, `offerKr`, `amountKr`, `status`, `parentNote`, `instanceId`, `createdAt`, `decidedAt`

`materialize(state, today)` går gjennom hvert barn. Den oppretter manglende perioder etter barnets plan, lager åpne instanser for aktive uker og stenger uker som er over (`forfeitOpen`). Har familien `settings.autoSubmit`, blir det som er huket av med alle punktene `pending` med `submittedOn` lik periodens siste dag, og resten `missed`. Ellers blir alt som er åpent, `missed`. En uke som allerede er over og ikke finnes, lages ikke i ettertid, akkurat som i `maintain_periods`. Et nytt barn med første uke i fortiden får derfor ingen gamle uker med «ikke gjort». En åpen uke fra før startdatoen ble flyttet, stenges når den er over. En felles oppgave som et søsken allerede har tatt i en uke som overlapper, kommer inn som `taken`. Godkjente oppdrag uten uke legges i barnets åpne uke (`placeMissions`). Den endrer ikke beløp i katalogen tilbake til standardverdiene.

`groupsOf` gir antallet barnet skal velge i en valggruppe: det minste `choicePick` i gruppen, eller 1, høyst antall oppgaver. Databasen regner på samme måte (`least(coalesce(min(choice_pick), 1), count)`). `upsertChore` setter tallet som lagres, på alle barnets oppgaver i gruppen, så tallene ikke blir ulike.

Endrer en forelder kriteriene på en felles oppgave så en kopi blir ferdig, tar `applyChoreToOpen` oppgaven for det barnet med `claimShared`, som ved vanlig avhuking.

`upgradeLegacyState` i `js/logic.js` flytter data fra før flere barn, for eksempel i `localStorage`: innstillingene blir barnet Fugl, og ukene får ny id. `hydrate` i `js/storage.js` kaller den.

`js/map.js` oversetter mellom dette objektet og radene i Postgres. Med `familyId` får hver rad `family_id`. `planCloudSave` i `js/storage.js` sammenligner før og etter. Bare rader som faktisk er endret, sendes.

## Familier

Databasen kan ha flere familier. Hver familie er en rad i `families` (`id`, `name`, `reminder_weekday`, `reminder_hour`, `auto_submit`, og `ntfy_nils` og `ntfy_mor`, som ikke brukes fra 1.5.0). `auto_submit` er av som standard, og bare en forelder kan endre den. Alle tabellene med familiens data har `family_id not null` med `on delete cascade`. Familien Mamma og Nils er `f-1`.

`members` har én rad per konto og familie, primærnøkkel `(user_id, family_id)`, med `role`, `display_name`, `child_id` og `via`. `via = 'email'` betyr at medlemskapet kommer fra familielisten (`allowed_emails`), og bare slike rader endres og slettes av `claim_membership` og `sync_allowed_member`. `code` og `creator` er satt av for innlogging med kode og for den som lager en familie, som kommer senere. Samme e-post kan stå i flere familielister, og primærnøkkelen i `allowed_emails` er `(family_id, email)`.

Appen leser alle radene i `members` for kontoen, sortert på familie, og åpner én (`pickMembership` i `js/app.js`): den som var åpen sist (`fugl-familie` i `localStorage`), ellers den første. `loadCloud(client, familyId)` leser familiens rad i `families` og filtrerer hver tabell på `family_id`. `saveCloud` krever `familyId`, sletter med `.eq("family_id", …)`, upsert-er e-poster med `onConflict: "family_id,email"` og lagrer innstillingene med `update` på familiens rad. Byttes familien mellom før og etter, lagres ingenting. Rollen før lagring er `family_role(familyId)`.

`guard_family` er en trigger før `insert` og `update` på `children`, `chores`, `duties`, `periods`, `chore_instances`, `payouts`, `duty_checks`, `reminder_log`, `missions`, `allowed_emails` og `adults`. Den er `security definer`, så den ser radene den sammenligner med, også i en annen familie:

- En rad som har en familie, kan ikke flyttes til en annen.
- Har raden `child_id`, er familien barnets. En annen `family_id` avvises med «barnet hører til en annen familie».
- Mangler familien, og kontoen er med i én familie, brukes den. Det er for en eldre app i hurtigbufferen. Ellers avvises raden med «raden mangler familie».
- En ny oppgave i uken må ha samme familie og barn som uken, og oppgaven, oppdraget, barnet i `taken_by` og uken i `origin_period_id` må være i samme familie. En utbetaling må høre til uken sin. En avhuket plikt må ha en plikt fra samme familie. Et oppdrag kan bare peke på en oppgave i sin egen familie.
- Nye rader må ha id-en appen og databasen lager: barn, oppgaver og plikter små bokstaver, tall og bindestrek, uker `barn_startdato`, oppgaver i uken `i-uke-oppgave`, utbetalinger `pay-uke-…` og avhukede plikter `plikt|barn|dag`. Ellers kunne en familie tatt en id den andre familien kommer til å bruke, og blokkert den andre familiens neste uke. Finnes raden fra før, sjekkes ikke id-en, så eldre id-er som `p-…` og `i-2026-11-27-bad` kan oppdateres.

Felles oppgaver og plikter gjelder bare barna i sin egen familie. `maintain_periods`, `shared_claimer`, `apply_checked` og låsen i `child_action` filtrerer på familie. En innlogget bruker vedlikeholder bare sine egne familier, mens service-nøkkelen og SQL Editor tar alle.

Et barn som er med i flere familier, har ett barn per familie (for eksempel `fugl` i `f-1` og et annet barn i `f-2`). `child_action` bruker `payload.child_id` og `set_my_reminder` bruker `p_child`. Begge går gjennom `my_child(p_child)`, som bare godtar et barn kontoen er koblet til. Uten barn gjelder barnet kontoen er i én familie. Er kontoen barn i flere, svarer databasen «velg hvilket barn du er».

`scripts/remind.mjs` leser alle familiene og deler radene opp etter `family_id`, også `adults`, så hver familie får sin egen tilstand og sine egne emner.

Ingen kan lage eller slette en familie fra appen ennå. Det gjøres i SQL Editor til det kommer.

## Voksne og familiens navn

`adults` har `family_id`, `id`, `name`, `ntfy_topic` og `position`, med primærnøkkel `(family_id, id)`. Alle i familien leser de voksne (`is_member`), fordi barnets telefon varsler dem når uken sendes inn. Bare en forelder i familien skriver (`is_parent`). `guard_family` gjelder også her: en voksen kan ikke flyttes til en annen familie, og en eldre app som ikke sender familien, får kontoens familie. `children.payer_mode` må være en id eller `alternate_` og en id (`children_payer_mode_check`). Databasen sjekker ikke at den voksne finnes, men appen bruker da den første voksne.

`payerFor(period, plan, adults)` i `js/logic.js` gir betaleren: `payerOverride` hvis den voksne finnes, ellers barnets `payerMode`. `alternate_x` starter med `x` i uke 0 og går på rundgang etter `position`. Med Nils og Mamma gir `alternate_nils` Nils i partallsuker og Mamma i oddetallsuker, som før 1.5.0.

`homeName(state)` gir familiens navn til «hos …» i tekstene, eller «familien» når navnet er tomt. `saveCloud` lagrer de voksne med `onConflict: "family_id,id"` og sletter dem med `.eq("family_id", …)`. Navnet lagres med påminnelsen i `update` på familiens rad.

Første gang `schema.sql` fra 1.5.0 kjøres, får familien `f-1` de voksne `nils` (Nils) og `mor` (Mamma), med emnene fra `ntfy_nils` og `ntfy_mor`. Det skjer bare når familien ikke har noen voksne.

## Hvem som skriver

| Handling | Prøvemodus | Forelder i skyen | Barn i skyen |
| --- | --- | --- | --- |
| Endre katalog, beløp, innstillinger | `localStorage` | `saveCloud` | ikke lov |
| Huke av, velge, sende inn uke | `localStorage` | Bare forhåndsvisning, lagres ikke | `child_action` |
| Godkjenne | `localStorage` | `approve_week` | ikke lov |
| Markere som betalt | `localStorage` | `saveCloud` | ikke lov |
| Sende, trekke og svare på et motbud | `localStorage` | ikke lov | `child_action` |
| Svare på et anbud, avlyse et oppdrag | `localStorage` | `saveCloud` | ikke lov |

`saveCloud` lagrer `missions` før `chore_instances`, fordi en oppdragsinstans peker på anbudet.

`loadCloud` leser hver tabell med `selectAll`: `count: "exact"`, sortert på primærnøkkelen, og `range` i sider på 1000 til alle radene er med. PostgREST gir høyst `max_rows` rader per svar og sier ikke fra om resten. Uten sidene ville en forelder med over 1000 instanser fått laget manglende rader på nytt av `materialize` og overskrevet barnets avhuking. `scripts/remind.mjs` gjør det samme med `offset`, `limit` og `Content-Range`. Begge bruker `readAllPages`.

Etter innlogging kjører forelderen `materialize` og lagrer det som mangler. Feiler den lagringen, vises listen med feilen, ikke skjermen for manglende tilgang. Listen lastes på nytt når appen kommer tilbake i forgrunnen (`visibilitychange`), og når datoen har skiftet siden den sist ble lastet. Da kommer en ny uke fra databasen, og forelderens klient lagrer den mot ferske data. Diffen i `persist` er fortsatt mot øyeblikksbildet fra før endringen.

Etter innlogging leser forelderen `schema_version` (`schemaVersion` i `js/storage.js`). Er versjonen eldre enn `DB_VERSION`, eller mangler tabellen, viser `notice` i `render.js` en gul stripe med `databaseWarning`. Kan den ikke leses av en annen grunn, vises ingenting. Tabellen har én rad, RLS med lesing for `authenticated` og ingen skriving fra appen. Den settes sist i `schema.sql`.

`saveCloud` bruker `planCloudSave` og upsert-er med `onConflict`. Unntaket er `periods` og `chore_instances`, som barnet også skriver gjennom `child_action`. For en rad som finnes, lager `planCloudSave` en `patch` med bare kolonnene forelderen har endret, og `applyPlan` sender dem med `update(patch).in("id", …).eq("family_id", …)`. Rader med samme endring sendes i én forespørsel. Slik blir barnets `checked` og `criteria_done` stående når forelderen endrer tittel eller beløp på de åpne kopiene. Nye uker og oppgaver sendes hele. Nye og endrede rader må komme tilbake. Færre rader enn forventet ved endring, eller feilkode `42501`, kaster. Kommer ikke alle slettede rader tilbake, leses de på nytt. Ligger en rad fortsatt der, kastes en feil. Er den borte og rollen er forelder, er slettingen ferdig. `js/app.js` legger e-post og rolle på feilen og viser den. Feiler lagringen, settes tilstanden tilbake til det som sist ble bekreftet, så skjermen ikke viser et beløp som ikke er lagret. En vellykket lagring setter et kort opphold før realtime får lese på nytt. Oppholdet nullstilles hvis lagringen feiler.

En godkjenning lagres av RPC `approve_week(p_payout, p_ids)` i én transaksjon. Den låser uken, sjekker `is_parent`, og stopper med «uken er endret siden du åpnet den» hvis oppgavene som venter i databasen, ikke er `p_ids`. Så settes de til `approved`, bonusen regnes ut som i `bonusFor`, og stemmer ikke `chore_kr`, `bonus_kr` og `amount_kr` med det appen sendte, stopper den med «beløpet er endret». Betaleren må være en av familiens voksne. Uken får `bonus_awarded` og mister `feedback`, og utbetalingen lagres med beløpene fra databasen og `now()`. Id-en kommer fra appen (`payoutId`). Finnes den, lages ingen ny rad, som i `approvePending`. Til slutt sjekker `guard_family` utbetalingen. Feiler noe, rulles alt tilbake. Appen leser familien på nytt etterpå, også når databasen sa nei. Mangler funksjonen, lagrer appen med `saveCloud` som før.

Rekkefølgen i `saveCloud` er de voksne, barna, oppgavene og pliktene først, så utbetalinger, og deretter uker, anbud og oppgavene i uken. Lagres en godkjenning slik, lagres altså utbetalingen før det lagres at oppgavene er godkjent og at bonusen er gitt. Feiler noe etter utbetalingen, finnes utbetalingen, og neste forsøk lager samme id (`payoutId(periodId, oppgaver)`), så den lagres ikke to ganger. `payouts` har ingen fremmednøkkel til `periods`, så rekkefølgen bryter ingen regel i databasen.

Sanntid: `subscribeFamily` i `app.js` åpner én kanal per familie (`fugl-{familie}`) med `postgres_changes` på `families` (filter `id=eq.{familie}`) og de ni andre tabellene appen viser (filter `family_id=eq.{familie}`). Kanalen byttes når familien byttes og fjernes ved utlogging. `schema.sql` legger bare disse tabellene og `reminder_log` i publikasjonen `supabase_realtime`, og tar ut `allowed_emails`, `members` og `settings` hvis de var med. Grunnen er at Postgres sender primærnøkkelen til en slettet rad uten å sjekke RLS. For `allowed_emails` er primærnøkkelen e-posten.

`claim_membership` er `security definer` og returnerer `{ ok, message }`. Den leser `auth.users` og krever `email_confirmed_at`. Ellers slettes kontoens medlemskap fra familielister. Så slettes medlemskap i familier der e-posten ikke lenger står i familielisten, og kontoen får en rad i `members` for hver familie der små bokstaver av e-posten står i `allowed_emails`. Har kontoen ingen familie, returnerer funksjonen `ok: false` med e-posten i meldingen. Slettingen blir stående, fordi et unntak i samme transaksjon ville rullet den tilbake. Appen viser da «Ingen rolle». `sync_allowed_member` på `allowed_emails` holder rolle, navn og barn likt i `members` og sletter medlemskapet når e-posten fjernes, så en gjenglemt medlemsrad ikke gir tilgang.

## RLS

Tilgangsfunksjonene er `security definer` og leser `members` for `auth.uid()`: `is_member(f)`, `is_parent(f)` og `family_role(f)` for én familie, og `sees_child(target)`, som er sann for en forelder i barnets familie og for kontoen som er koblet til barnet. `member_role()` gir rollen når den er lik i alle kontoens familier, og `my_child_id()` gir barnet når kontoen er barn i én familie. Begge er for eldre versjoner av appen og `docs/diagnose.sql`.

- Lesing: en forelder leser alt i sin familie. Et barn leser sin egen rad i `children` og sine egne rader i `periods`, `chore_instances`, `payouts`, `duty_checks` og `reminder_log`. Det leser sine egne og familiens felles `chores` og `duties`, familiens rad i `families`, bare sin egen konto i `allowed_emails` og bare seg selv i `members`.
- `families`: lesing for alle i familien, oppdatering bare for en forelder. Ingen kan lage eller slette en familie fra appen. `settings` har ingen regler lenger, så ingen innlogget bruker leser den.
- Katalog, plikter, innstillinger, utbetalinger, tillatte e-poster: skriving bare for `is_parent(family_id)`.
- Perioder og instanser: direkte skriving bare for en forelder i familien. Barnet bruker `child_action`.
- `missions`: lesing med `sees_child`, skriving bare for `parent`. Barnet lager og trekker anbud med `child_action`. Triggeren `guard_mission` gjelder en forelder: tekst, pris, barn og tidspunkt beholdes, og bare disse overgangene er lov: `proposed` → `accepted` (beløpet blir prisen), `countered` (et annet beløp enn prisen), `rejected` (med beskjed), og `accepted` → `rejected` (avlys, bare mens oppgaven er åpen, og den åpne oppgaven slettes). Alt annet, for eksempel et svar fra en gammel skjerm etter at barnet har trukket anbudet, avvises med «anbudet er endret. Last inn siden på nytt». En ny rad fra en forelder avvises. Upsert av en rad som finnes, går videre som en oppdatering.
- Triggere på `chore_instances` og `periods` slipper en forelder gjennom. For et barn fryser de beløp, tittel, oppdrag og godkjenning. Et barn kan ikke sette status til `approved`.
- `anon` har ingen tabellrettigheter og kan ikke kalle noen RPC. Postgres gir `public` rett til å kalle nye funksjoner, og Supabase gir `anon` det samme. Nederst i `schema.sql` tas `execute` fra begge for `member_role`, `my_child_id`, `sees_child`, `is_member`, `is_parent`, `family_role`, `set_my_reminder`, `claim_membership`, `maintain_periods`, `child_action` og `approve_week`. `shared_claimer`, `apply_checked`, `place_missions`, `child_family` og `my_child` tas også fra `authenticated`, så bare funksjonene i filen kan bruke dem.
- `guard_own_account` står før oppdatering og sletting i `allowed_emails`. En innlogget bruker kan ikke slette sin egen rad eller endre rollen eller e-posten på den i en familie der kontoen er med. Den som skriver, er alltid forelder, så familien har alltid minst én forelder igjen. Navnet kan endres. Uten innlogget bruker, som i SQL Editor, gjelder ikke vakten. Appen spør før en konto fjernes, og stopper det samme før databasen gjør det.
- `maintain_periods` krever et medlem når det finnes en bruker. Uten bruker slipper den bare gjennom med service-nøkkelen (rollen `service_role` i `request.jwt.claims`) eller uten JWT, som i SQL Editor. Flagget `fugl.trusted` settes først etter sjekken.

## Fra ett barn til flere

Første gang `schema.sql` fra 1.1.0 kjøres, finnes ingen rad i `children`. Da lages barnet `fugl` av de gamle kolonnene i `settings` (ukeplan, bonus, betaler, `fugl_reminder_*`, `ntfy_fugl`), og alle oppgaver og plikter får `child_id = 'fugl'`. De gamle kolonnene står igjen, men brukes ikke. Deretter:

- Uker, instanser, utbetalinger, plikter og påminnelser uten barn får barnet til uken, ellers det første barnet.
- Har familien bare ett barn, kobles barnekontoer uten barn til det.
- Uker med en ren dato som id (`^\d{4}-\d{2}-\d{2}$`) får barnet foran, og `period_id` og `origin_period_id` følger med. Fremmednøkkelen fra instansene er `on update cascade`.
- `duty_checks.id` blir `plikt|barn|dag`. `reminder_log` får primærnøkkel `(child_id, day)`.
- `child_id` blir `not null` på uker, instanser, utbetalinger, plikter og påminnelser. En gammel app i hurtigbufferen som ikke kjenner barna, blir avvist i stedet for å lage uker uten barn.

Alt er skrevet slik at en ny kjøring ikke endrer noe. Migreringstesten sjekker det.

## Til familien f-1

Første gang `schema.sql` fra 1.4.0 kjøres, finnes ingen rad i `families`. Da lages `f-1`, «Mamma og Nils», med påminnelse og emner fra `settings`. Alle rader uten familie får `f-1`. Rader i `members` får familie, barn og rolle fra familielisten. En medlemsrad uten e-post i familielisten slettes, fordi den ikke ga tilgang før heller. Så blir `family_id` påkrevd, primærnøklene i `members` og `allowed_emails` får familien med, og `guard_family` lages. Blokken «fra ett barn til flere» kjører bare når det verken finnes barn eller familier, så den lager ikke et nytt barn i en database med familier.

Standardoppgavene og eksempeladressene legges bare inn når `settings` ikke har noen rad, altså første gang. Å kjøre filen på nytt setter ikke beløpene tilbake og legger ikke tilbake oppgaver eller adresser som er slettet. Utbetalinger, uker, godkjenninger, hverdagsplikter og påminnelsesloggen har ingen setninger i filen som endrer eksisterende rader.

## `child_action`

Bare rollen `child`, og bare med et barn fra `my_child(payload.child_id)`, som er et barn kontoen er koblet til. Uten barn kaster den «kontoen er ikke koblet til et barn». Den kaller `maintain_periods` først. Handlinger: `maintain`, `set_checked`, `set_criterion`, `move`, `pick`, `unpick`, `submit_week`, `set_duty`, `propose_mission`, `withdraw_mission`, `answer_offer`. Hvert oppslag har `child_id = me`, så et barn kan ikke røre et søskens rader. `pick` godtar bare barnets egne oppgaver. `set_duty` godtar barnets egne og de felles pliktene. Innsending følger de samme reglene som `submitWeek` i `js/logic.js`: avhuket blir `pending`, resten av de åpne blir `missed`, uken stenges. `taken` blir stående.

Avhuking går gjennom `apply_checked`. For en felles oppgave låses først alle kopiene i fast rekkefølge, så to søsken ikke kan ta den samtidig. Har et søsken tatt den (`shared_claimer`: avhuket og åpen, venter eller godkjent i en uke som overlapper), kaster den. Ellers blir søskens åpne kopier `taken`. Fjernes haken, åpnes kopiene som barnet tok, hvis søskens uke ikke er stengt og ikke er over.

`maintain_periods` stenger først uker som er over. Har familien `auto_submit`, settes åpne instanser med `checked` og alle punktene til `pending` med `submitted_on = end_date`. Resten av de åpne blir `missed`. Det samme gjør `forfeitOpen` i `js/logic.js`. Så går den gjennom hvert barn i `children`. Den lager barnets uke med id `barn_dato`, og instanser for barnets egne og de felles oppgavene. En felles oppgave et søsken allerede har tatt, kommer inn som `taken`. Er uken ikke stengt, kaller den `place_missions`, som legger godkjente oppdrag uten uke inn som instanser med `mission_id` og setter `missions.instance_id`. Den unike indeksen `chore_instances_one_per_mission` gjør at et oppdrag bare kommer i én uke.

`propose_mission` sjekker tekstene og prisen med de samme meldingene som `validateMission`, låser barnets rad og avviser et sjette anbud som venter. Id-en lages i databasen (`m-` og en uuid uten bindestrek). `withdraw_mission` virker på `proposed` og `countered`. `answer_offer` med `accept: true` setter beløpet til motbudet og legger oppdraget i den åpne uken med en gang. Med `accept: false` blir anbudet `withdrawn`.

## Skjermer

`js/render.js` velger visning fra `role` og `preview`.

Barnets fane `oppgaver` har «Hei, {navn}» og én fugl (`childHeader`), med easter egget «Du er en fugl!». Under det ligger ukesbanneret med siste dag (`weekBanner` med `deadlineText`), kroner og antall (`weekProgress`: «150 av 370 kr» og «2 av 7 gjort», og `<progress>` fylles etter kroner) og gjøremålslisten, pluss knappen fra `submitButton` når uken er åpen og har åpne oppgaver. Før noe er huket av, står det «Huk av det du har gjort» på den grå knappen. Er noe ikke huket av, står det «Send inn 2 av 7 · 150 kr» og på en linje under (`.btn-note`) hvor mange som blir stengt. Er alt huket av, «Fullfør uke · 370 kr». «Venter» er en blå pille (`pill wait`). Hver oppgave er én rad fra `choreRow`. Trykk på raden (`data-action="expand"`) setter `ui.expandedId`, og raden viser punktene, «Slik gjør du det» og «Velg bort». «Endre rekkefølge» (`data-action="reorder"`) slår `ui.reorder` av og på. Da viser radene pilene `up` og `down` i stedet for avhukingen. Begge er bare skjermtilstand og lagres ikke. En valggruppe vises som rader med «Velg». Fanen `oppdrag` har motbud som venter på svar, skjemaet `propose-mission` med tre eksempler før det første anbudet, og «Dine anbud». Fanen `meg` har fuglen med neste antrekk, uker på rad (bare etter første hele uke) og bonusen, så lommeboken, reiret med forklaring, «Utbetalinger», «Slik virker uken», påminnelsen, installasjonen, innloggingslinjen og «Logg ut».

Feiringen er `ui.celebrate` (`{ title, text, quote }`) og tegnes av `celebrateOverlay` som en `role="dialog"`. Fokus settes på «Hurra». `maybeCelebrateApproval` viser «Godkjent! Du fikk X kr.» for utbetalinger barnet ikke har sett på denne enheten (`fugl-sett-utbetaling`), laget de siste sju dagene. `quote` er den nyeste `payouts.thanks`. Med en takk lukkes feiringen bare med «Hurra». Uten takk lukkes den etter 4,2 sekunder. Den kjøres etter lesing i skyen, ved oppstart i prøvemodus og når rollen byttes i prøvemodus.

`render()` i `app.js` tegner hele appen med `innerHTML`. Før det lagres en nøkkel for elementet som hadde fokus (`focusKey`: `#id` med markering, eller `data-action` med `data-id`, `data-tab`, `data-child`, `data-period` og de andre nøklene i `FOCUS_KEYS`). Etterpå setter `restoreFocus` fokus på samme element uten å rulle. Meldinger har `role="alert"` (feil) og `role="status"`, aktiv fane har `aria-current="page"`, og innholdet ligger i `<main>`.

Lange forklaringer ligger bak en «?» (`helpTitle` gir overskriften og knappen, `helpBox` boksen med id `help-{id}`). Knappen har `data-action="help"`. `app.js` setter `hidden` på boksen og `aria-expanded` på knappen direkte, uten `render()`, så tekst som er skrevet i et skjema, ikke forsvinner. `ui.helpOpen` er et `Set` med de åpne, så de er åpne også etter neste tegning.

Lommeboken er `walletCard` med tall fra `walletFor(state, childId, today)`: `owed` (godkjent og ikke betalt), `paid`, `earned`, `pendingKr`, `weekKr` (utbetalingen for barnets siste uke som har startet, merket «denne uken» eller «forrige uke») og `monthKr` (utbetalinger godkjent i kalendermåneden, i norsk tid). Den samme lommeboken står øverst under Penger hos forelderen. Docken er `nav.dock.two.three` med tre knapper og er festet til bunnen.

Forelder har dock med Oppgaver, Godkjenn, Penger, Uker og Mer. Toppen har familiens navn. Over Oppgaver, Penger og Uker står ett kort per barn (`childCards`) med hvor barnet er, siste dag, antall gjort, antall som venter og hva det har til gode. Med flere barn er kortene knapper i `nav.kid-cards` med `data-action="pick-child"`. Godkjenn viser alle barna med navn. Hver uke som venter er skjemaet `approve`: én rad per oppgave (`approveRow`) med punktene barnet huket av, og en `<details class="back">` med beskjedfeltet `note-{id}` og knappen `send-back-one`. Den sender bare den ene oppgaven tilbake. Under radene står feltet `thanks` og knappen «Godkjenn N · X kr» fra `approvalPreview` (antall, beløp, bonus og betaler, med de samme reglene som `approvePending`). Under ukene står «Å betale» (`toPay`) med alle ubetalte utbetalinger. Øverst ligger anbudene (skjemaet `mission-answer` med Godkjenn, Send motbud og Avslå), så motbud som venter på barnet og godkjente oppdrag som kan avlyses. Prikken på Godkjenn teller både innsendte oppgaver og anbud. Varselet til barnet sendes etter at svaret er lagret (`commit(work, after)`). Mer har Familien (`save-settings` med navn, voksne og avkrysningen `autoSubmit` under «Ukeslutt»), Barna (`save-child`), Varsler (`save-settings` med standard påminnelse og de voksnes emner under «Avansert») og Konto og personvern (`add-email` med barn, innloggingslinjen og hvilke tjenester appen bruker). `readFamily` og `readSettings` beholder det som ikke står i skjemaet. Oppgavelisten viser ikonet foran navnet, merkelapper og en blyant, og åpner et skjema. Pilene `chore-up` og `chore-down` vises bare når `ui.reorder` er på. Skjemaet har ikon, forklaring, bilde, eget område og valggruppe i `<details class="advanced">` («Flere valg»), som er åpen når oppgaven har noe av det. «Lag en kopi» (`duplicate-chore`) lager kopien og åpner den. Beløpsfeltet heter `amount`, «Hvem gjør den?» heter `who`, og ikonvalget er radioknappene `icon`. Tom verdi er «Auto». Bildet velges med knappen «Velg bilde» (`imageField`). Den er en `label` rundt den skjulte filvelgeren `image`. Når et bilde er valgt, blir teksten «Bytt bilde», og «Fjern bildet» vises (`showImageButtons` i `app.js`). Lagre sender skjemaet `save-chore`.

## Service worker

`sw.js` bruker `skipWaiting` og `clients.claim`. Nettverkskall til html, js, css og manifest går med `cache: "no-cache"`, så GitHub Pages sitt `max-age=600` ikke blir stående. Er telefonen offline, brukes den lagrede kopien. Finnes ingen kopi, får bare en sideåpning (`request.mode === "navigate"`) forsiden som reserve. Et skript eller stilark får en nettverksfeil, ikke HTML. Når en ny worker tar over (`controllerchange`), laster appen siden på nytt, men ikke når `unsavedInput()` finner noe som er skrevet uten å være sendt, et redigeringsskjema er åpent, eller et anbud ikke kom frem (`ui.missionDraft`). `CACHE` er `fugl-v19`. `index.html` har et importkart som gir `app.js`, `storage.js`, `logic.js`, `map.js`, `render.js`, `bird.js`, `notify.js` og `config.js` adressen `?v=19`. Uten det henter `app.js` `storage.js` uten versjon, og den gamle workeren eller HTTP-cachen kan levere den forrige lagringskoden.

Lagring av et beløp går slik: skjemaet `save-chore` leser feltet `amount` fra selve inputen, `upsertChore` setter `amountKr`, og et øyeblikksbilde tatt før endringen brukes som `before` i `planCloudSave`. Deler `before` og `after` samme objekt, blir diffen tom, ingenting sendes, og appen ville sagt «Lagret.» uten å røre `amount_kr`. `choreToRow` skriver kolonnen `amount_kr`, og `saveCloud` upsert-er raden i `public.chores` med `onConflict: id`. Svaret fra `.select()` må inneholde alle radene, og `amount_kr` må være det samme heltallet som ble sendt. `null` er ikke 0. Tom liste, som PostgREST gir når 0 rader treffes, er en feil. Før skrivingen sjekkes `family_role(familyId)`. Appen kan vise forelder fra `members.role` selv om den funksjonen ikke returnerer `parent`, og da oppdateres 0 rader uten at Postgres kaster.

## Sjekk av innlogging

`docs/diagnose.sql` kan kjøres i SQL Editor. Den viser familiene, `auth.users`, `allowed_emails`, `members` og `chores.amount_kr`. Rollen i appen kommer fra `members.role` i familien som er åpen. Skriving krever at `family_role(familien)` returnerer `parent`.

## Påminnelse

`.github/workflows/reminder.yml` kjører `scripts/remind.mjs` 17 og 47 minutter over hver time med `SUPABASE_URL` og `SUPABASE_SERVICE_ROLE_KEY`. GitHub kan starte en planlagt kjøring sent eller hoppe over den, og har mest kø på hel time. `concurrency: reminder` gjør at to kjøringer aldri går samtidig. Skriptet kaller `maintain_periods`, leser tabellene side for side og går gjennom hvert barn i hver familie. Det sender ntfy til barnets emne og emnene til familiens voksne når `reminderPlan` sier at klokken er innenfor vinduet: barnets ukedag og time (eller familiens), fra valgt time og `REMINDER_WINDOW_HOURS` (3) timer frem, aldri etter midnatt. `reminder_log` har barn og dag, så hvert barn får påminnelsen bare én gang. Svarer ikke ntfy for ett barn, prøves de andre likevel, og kjøringen feiler til slutt med `::error::`. Mangler hemmelighetene, feiler en planlagt kjøring (`GITHUB_EVENT_NAME=schedule`) med `::error::`, mens en manuell kjøring skriver `::warning::` og avslutter uten feil. Loggen er offentlig i et offentlig repo, så skriptet skriver bare antall: sendt, testvarsler, ikke nå og feilet, og hvor mange familier og barn. Manuell kjøring setter `FORCE=1` og varsler selv om klokken ikke er inne, uten å bruke opp dagens påminnelse.

`restBase` i `scripts/rest.mjs` lager adressen fra `SUPABASE_URL` og fjerner skråstrek og `/rest/v1` til slutt. Svarer Supabase med feil, skriver `restErrorHint` en forklaring med `::error::`: `PGRST125` er feil adresse, 401 er feil nøkkel, `42501` er manglende tilgang, og manglende tabeller eller kolonner betyr at `schema.sql` ikke er kjørt. Nyere Supabase-prosjekter gir ikke `service_role` tilgang til nye tabeller. `schema.sql` gir den derfor `select` på `families`, `adults`, `children`, `chores`, `periods`, `chore_instances` og `reminder_log`, og `insert` i `reminder_log`. Mer trenger ikke skriptet.

## Tester

`npm test` kjører Node sitt innebygde testløp. Domenetester ligger i `js/logic.test.js`. `js/storage.test.js` kjører `saveCloud` mot en falsk klient: nytt beløp skal sendes, tomt upsert-svar og RLS-feil skal kaste, en sletting som alt er borte skal gå gjennom, og anbud skal lagres før oppgaven som peker på dem. Hver rad skal ha familien, slettingen skal filtreres på den, og innstillingene skal lagres i familiens rad. `loadCloud` skal filtrere hver tabell på familien. Den sjekker også at `selectAll` får med alle radene når databasen gir færre per svar enn sidestørrelsen. `js/render.test.js` tegner alle skjermene med tekst som prøver å bli HTML i hvert felt fra databasen, og sjekker at `<img src=x`, `<script` og `javascript:` i `src` eller `href` aldri står rått i svaret fra `renderApp`.

`npm run test:db` kjører `scripts/test-db.sh` mot en vanlig Postgres. `supabase/test/supabase.sql` lager det Supabase har fra før: rollene `anon`, `authenticated` og `service_role`, `auth.users` og `auth.uid()`, og de samme standardrettighetene som gir `anon` og `authenticated` tilgang til alt nytt i `public`. Uten de standardrettighetene ville testene ikke sett hullet i `maintain_periods`. `service_role` får ingen standardrettigheter, som i et nytt Supabase-prosjekt, så `01-tilgang.sql` sjekker at `schema.sql` selv gir påminnelsen det den trenger. Deretter kjøres `schema.sql` to ganger, så testfilene i nummerrekkefølge, så `schema.sql` en gang til oppå dataene, og til slutt `*etter-ny-kjoring*.sql`. Testene setter Fugls ankerdato til dagens dato, så de ikke avhenger av når de kjøres. `04-oppdrag.sql` lager barnet Kari med uke fra i dag og går gjennom anbud, motbud, avslag, avlysning og plassering i uken. `05-kontoer.sql` sjekker at en forelder ikke kan fjerne sin egen konto eller gjøre seg selv til barn. `06-familier.sql` lager familien Berg (`f-2`) og sjekker at ingen familie ser eller rører den andres rader, at felles oppgaver blir i sin familie, at ingen kan ta en id den andre familien kommer til å bruke, at Fugl kan være barn i begge familiene, og at en konto i to familier må si hvilken familie en ny rad er for. `07-ukeslutt.sql` lager familien Lund (`f-3`) med `auto_submit` på og familien Dal (`f-4`) med valget av, hver med en uke som sluttet i går, og sjekker hva `maintain_periods` gjør med det som er huket av, det som mangler et punkt og det som ikke er huket av. Den sjekker også at bare en forelder kan endre valget. `08-godkjenning.sql` lager familien Strand (`f-5`) med en uke der tre oppgaver venter, og sjekker at `approve_week` avviser `anon`, barn, en uke som er endret, feil beløp, manglende bonus og en betaler fra en annen familie, at alt rulles tilbake når utbetalingen avvises, og at bonusen gis én gang.

Migreringstesten bruker en egen database. Den kjører `supabase/test/fixtures/schema-1.0.12.sql`, legger inn gamle data med `migrering/01-gammel.sql`, kjører den nye `schema.sql` og sjekker med `migrering/02-sjekk.sql`. Så kjøres `schema.sql` og sjekken en gang til.

En test bytter bruker med `set role` og `test.login(uid, rolle)`, som setter `request.jwt.claims` slik PostgREST gjør. `test.ok` kaster hvis betingelsen ikke er sann. `test.throws` kaster hvis setningen *ikke* feiler. `test.throws_with` krever i tillegg at feilmeldingen inneholder en bestemt tekst. Første feil stopper kjøringen med `TEST FEILET: ...`.

`.github/workflows/test.yml` kjører begge testene mot en Postgres 16-tjeneste ved push til `main` og i pull requests. `pages.yml` kjører `npm test` og `npm run test:db` mot sin egen Postgres 16-tjeneste før opplastingen. `actions/checkout` og `actions/setup-node` er låst til commit-SHA med versjonen i en kommentar. `upload-pages-artifact` og `deploy-pages` står fortsatt på `@v3` og `@v4`, fordi SHA-ene ikke kunne sjekkes da endringen ble gjort. `reminder.yml` har `permissions: contents: read`.
