# Kodegjennomgang: Fugleappen

| | |
| --- | --- |
| Dato | 5. desember 2026 |
| Versjon | `main` på commit `9dd5072` (1.11.0) |
| Omfang | Hele repoet: `js/`, `css/`, `index.html`, `personvern.html`, `sw.js`, `supabase/` (skjema og tester), `scripts/`, `.github/workflows/` og dokumentasjonen |
| Metode | Lest koden og fulgt dataflyten fra klikk til database og tilbake. Lest alle databasefunksjoner og RLS-regler. Kjørt testene. Søkt etter hemmeligheter i hele git-historikken. Hentet kjøringene av påminnelsen og innstillingene for `main` fra GitHub. |
| Ikke gjort | Ingen tester mot produksjonsdatabasen eller den publiserte siden. Ingen endringer i koden. |
| Forrige gjennomgang | 1.5.0. Den ligger i git-historikken (`git show 9dd5072:CODE_REVIEW.md`). Funnene derfra står med ny status i [vedlegg A](#vedlegg-a-funn-fra-150-og-status). ID-ene er de samme, så henvisninger i andre filer (for eksempel «SEC-02») fortsatt stemmer. |
| Gjennomgang av 5. desember | En egen gjennomgang av samme commit har funnene FUGL-01 til FUGL-05 i [`docs/kodegjennomgang-2026-12-05.md`](docs/kodegjennomgang-2026-12-05.md). Alle fem er rettet i 1.13.0. Se `CHANGELOG.md`. |

Status på funnene:

- **Bekreftet**: sett i koden og bekreftet ved kjøring, logg, test eller GitHub.
- **Bekreftet i kode**: følger direkte av koden, men er ikke kjørt.
- **Må sjekkes**: avhenger av en innstilling som ikke kan ses herfra.

---

## 1. Overordnet sammendrag

Fugleappen er en statisk PWA i ren JavaScript uten byggesteg, med Supabase (Postgres, RLS, Auth og Realtime) som backend. Siden 1.5.0 har den fått flere barn per familie, flere familier, opprettelse av familie i appen, koder for å bli med, innlogging uten e-post, invitasjoner som må godtas, sletting, personvernerklæring og CAPTCHA. Den sterkeste delen er fortsatt databasen. All tilgang avgjøres av RLS og `security definer`-funksjoner som sjekker familie og rolle. Barn skriver bare gjennom `child_action`. Tilgangen er dekket av 13 SQL-testfiler som kjører mot ekte Postgres, også mot `anon`, en fremmed konto, søsken og andre familier. Escaping i `render.js` er gjennomført og testet med ondsinnet tekst i alle felt. Det finnes ingen hemmeligheter i git-historikken.

Den viktigste feilen er i drift, ikke i koden. Påminnelsene skal kjøres hver halvtime fra GitHub Actions, men GitHub har bare kjørt dem én til to ganger i døgnet (OPS-03). Påminnelsen sendes bare i et vindu på tre timer, så de fleste påminnelsene blir aldri sendt. Kjøringene er likevel grønne. Det andre som må på plass før andre familier slipper til, er e-posten. Uten egen SMTP sender Supabase bare innloggingskoder til medlemmer av Supabase-teamet (OPS-04). Det tredje er at sletting av et barn eller en hel familie skjer med en gang og ikke kan angres. Det finnes heller ingen automatisk sikkerhetskopi (DATA-03).

I nettleseren er sikkerheten svakere enn i databasen. Supabase-biblioteket hentes fra esm.sh uten integritetssjekk. Siden har ingen Content Security Policy. Innloggingen ligger i `localStorage` (SEC-09). En kompromittert CDN kan derfor lese innloggingen til hver forelder. Kontoene i Supabase Auth slettes aldri, heller ikke kontoene uten e-post som telefonene lager (PRIV-02). Arkitekturen er enkel og passer formålet. Men `app.js` har vokst til 2 033 linjer med én funksjon på 519 linjer og 20 globale variabler, og den har ingen tester (ARC-04). Alt lastes på nytt ved hver endring i familien (PERF-04). Databasen oppdateres for hånd, uavhengig av appen. Det ga to korte feil i produksjon i dag (OPS-05).

Samlet: et lite prosjekt med uvanlig god tilgangskontroll, tester og dokumentasjon. Det er klart for én familie. Før appen åpnes for flere familier, må påminnelsen, e-posten og angremuligheten ved sletting være på plass. CSP og eget Supabase-bibliotek bør komme med flyttingen til Cloudflare.

### Modenhet

| Område | Nivå (1–5) | Begrunnelse |
| --- | --- | --- |
| Arkitektur | **3** | Tydelig deling mellom regler (`logic.js`), visning (`render.js`), lagring (`storage.js`, `map.js`) og database. Trekk for `app.js` som «god module», regler både i JavaScript og SQL, «last alt på nytt» ved hver endring, og databaseendringer som kjøres for hånd. |
| Sikkerhet | **3** | Databasen alene er nivå 4: RLS overalt, rollesjekk i hver funksjon, invitasjoner, grenser og CAPTCHA, testet for `anon`, søsken og andre familier. Nettleseren trekker ned: ingen CSP, tredjepartskode uten integritet og innloggingen i `localStorage`. |
| Testdekning | **3** | 117 enhetstester og svært gode databasetester, også for tilgang og flytting fra en gammel versjon. Ingen tester for `app.js`, `sw.js` eller innloggingen, ingen ende-til-ende-tester, ingen linting og ingen typesjekk. |
| Lesbarhet | **4** | Rene funksjoner, konsekvente navn, korte forklarende kommentarer og svært god dokumentasjon (AGENTS.md, `docs/arkitektur.md`, `docs/regler.md`, CHANGELOG). Trekk for filer på 2 000 linjer og `onAction`. |

### Det som er bra

- **Tilgangen ligger i databasen.** Klienten kan ikke gi seg selv mer enn RLS og funksjonene tillater. Alle RPC-er er tatt fra `anon` og `public`, og interne hjelpere er tatt fra `authenticated` (`schema.sql:2612-2664`).
- **Invitasjoner må godtas (SEC-06).** `claim_membership` legger ikke lenger inn medlemskap, og `accept_invite` krever bekreftet e-post.
- **Koder er laget riktig.** 50 bit tilfeldighet, bare hash lagres, 15 minutter, én gang, og grense for feil forsøk (`schema.sql:2299-2416`).
- **Lagringen bekreftes.** `saveCloud` krever like mange rader tilbake som ble sendt, så en stille avvisning fra RLS blir en synlig feil.
- **Godkjenningen er én transaksjon** (`approve_week`).
- **Dokumentasjonen er presis og oppdatert**, og regler, filkart og databasevalg står forklart.

---

## 2. Kontroller som er kjørt

| Kontroll | Resultat |
| --- | --- |
| `npm test` (Node 22.23.5) | 117 av 117 gikk gjennom |
| `npm run test:db` (PostgreSQL 16.15) | Alle gikk gjennom, også flytting fra 1.0.12 og ny kjøring av `schema.sql` oppå data |
| `node --check` på alle `.js` og `.mjs` | Ingen syntaksfeil |
| Hemmeligheter i git-historikken (77 commits) | Ingen `sb_secret_`, service role-JWT eller Turnstile secret key. Eneste treff er Turnstile site key, som er offentlig. |
| Kjøringer av påminnelsen (GitHub API) | 1 planlagt kjøring 3. desember, 2 den 4. og 2 den 5. Planen sier 48 i døgnet. Se OPS-03. |
| Beskyttelse av `main` (GitHub API) | Ikke beskyttet. Repoet er offentlig. |
| Turnstile i nettleseren (Chromium, falsk Supabase og falsk Turnstile) | Token følger med e-postkoden og koden fra en voksen. Feiler Turnstile, går innloggingen videre uten token, og Supabase avgjør. |
| Linting, typesjekk, `npm audit` | Ikke satt opp. Prosjektet har ingen avhengigheter og ingen lockfile. Ingenting er installert. |

---

## 3. Kritiske funn (P0: må fikses umiddelbart)

### OPS-03 · Påminnelsene blir nesten aldri sendt

- **Status:** Bekreftet. Rettet i koden i 1.14.0, men ikke i drift før workeren er satt opp i Cloudflare (README, «Start påminnelsen fra Cloudflare»). En Cloudflare Worker (`worker/remind.js`) starter `reminder.yml` med `workflow_dispatch` 8 og 38 minutter over hver time. Databasen lagrer når påminnelsen kjørte (`reminder_ran`), foreldrene ser tidspunktet under Mer → Varsler og får en gul stripe når det er mer enn tre timer siden. Avvik fra forslaget under: workeren kjører ikke påminnelsen selv, men ber GitHub starte jobben. Da ligger service-nøkkelen fortsatt bare i GitHub, workeren bruker nesten ingen CPU, og skriptet, loggen og testene er de samme. Workeren trenger bare et token som kan starte kjøringer i repoet. Planen i GitHub er beholdt som reserve. En manuell kjøring er ikke lenger et testvarsel med mindre det krysses av. Må sjekkes etter oppsettet: at Actions får en kjøring hver halvtime.
- **Filer:** `.github/workflows/reminder.yml:65`, `js/logic.js:1685-1697` (`reminderPlan`), `js/logic.js:1582-1584` (`payerReminders`)
- **Problem:**
  - Planen `17,47 * * * *` skal gi 48 kjøringer i døgnet.
  - GitHub har kjørt den 1 gang 3. desember, 2 ganger 4. desember og 2 ganger 5. desember. Planlagte kjøringer i GitHub Actions er «best effort». De blir forsinket eller hoppet over når GitHub har mye å gjøre.
  - En påminnelse sendes bare hvis en kjøring treffer de tre timene etter tiden familien har valgt, på riktig ukedag (`REMINDER_WINDOW_HOURS = 3`). Det samme gjelder påminnelsen til den som betaler.
  - Kjøringene er grønne, så ingen ser at påminnelsen ikke kom.
  - GitHub slår også av planlagte kjøringer i et offentlig repo etter 60 dager uten aktivitet.
- **Konsekvens:**
  - Med én til to tilfeldige kjøringer i døgnet treffer de fleste påminnelsene ikke vinduet. Barnet og den som betaler, får sjelden påminnelse.
  - Det er en av hovedfunksjonene i appen, og den svikter uten at noen merker det.
- **Løsning:** Kjør påminnelsen fra en planlegger som holder tiden. Siden nettsiden skal til Cloudflare, er en Worker med Cron Trigger det enkleste. Den kan bruke de samme modulene som i dag. Flytt logikken fra `scripts/remind.mjs` til en funksjon, og kall den både fra skriptet og fra Workeren:

  ```diff
  // scripts/remind-core.mjs (ny): det som i dag står øverst i remind.mjs, som en funksjon
  +export async function runReminders({ url, key, now = new Date(), force = false, log = console.log }) {
  +  // restBase, maintain_periods, lesing av tabellene, reminderPlan og payerReminders som i dag
  +}

  // scripts/remind.mjs: bare skallet for GitHub Actions og lokal kjøring
  -const url = process.env.SUPABASE_URL || "";
  -...
  +import { runReminders } from "./remind-core.mjs";
  +await runReminders({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY, force: process.env.FORCE === "1" });

  // worker/remind.js (ny)
  +import { runReminders } from "../scripts/remind-core.mjs";
  +export default {
  +  async scheduled(event, env, ctx) {
  +    ctx.waitUntil(runReminders({ url: env.SUPABASE_URL, key: env.SUPABASE_SERVICE_ROLE_KEY, now: new Date(event.scheduledTime) }));
  +  },
  +};

  // wrangler.jsonc
  +"triggers": { "crons": ["*/15 * * * *"] }
  ```

  - Service role-nøkkelen legges som hemmelighet i Workeren (`wrangler secret put`), aldri i repoet.
  - La `reminder.yml` bare være igjen for manuell kjøring (`workflow_dispatch`).
  - Lagre tidspunktet for siste kjøring, for eksempel i `schema_version`. Gi foreldrene en gul stripe når påminnelsen ikke har kjørt på tre timer. Da merkes neste svikt.

### OPS-04 · E-postkoden kommer bare frem til medlemmer av Supabase-teamet

- **Status:** Må sjekkes (Supabase → Authentication → Emails → SMTP Settings). Delvis rettet i 1.15.0: appen sier hvorfor koden ikke ble sendt (`sendCodeError`), og ber om Google eller en kode fra en voksen. Egen SMTP og leverandøren i `personvern.html` gjenstår. Det venter på eget domene.
- **Filer:** `js/app.js:1434-1475` (`signIn`), `personvern.html`, `README.md` (Det du må gjøre selv)
- **Problem:**
  - Uten egen SMTP-server sender Supabase bare e-post til adresser som er medlemmer av teamet som eier prosjektet. Andre får feilen «Email address not authorized» ([Supabase: Auth SMTP](https://supabase.com/docs/guides/auth/auth-smtp), [endringen fra 26. september 2024](https://github.com/orgs/supabase/discussions/29370)).
  - Den innebygde tjenesten har i tillegg en lav grense for e-post i timen, og er ikke ment for produksjon ([Rate limits](https://supabase.com/docs/guides/auth/rate-limits)).
  - Appen viser bare «Kunne ikke sende koden.», så verken brukeren eller forelderen får vite hvorfor.
  - README nevner ikke SMTP.
- **Konsekvens:**
  - En ny familie kan ikke logge inn med e-postkode, bare med Google.
  - Gjelder det også Mamma i dag, virker bare Google-innloggingen for henne. Den svikter ofte fra hjemskjermen på iPhone.
  - Uten egen SMTP blir «Opprett en ny familie» i praksis bare for Google-brukere.
- **Løsning:**
  1. Sett opp SMTP hos en leverandør med servere i EU. Skriv den inn i Supabase, og øk grensen under Authentication → Rate Limits.
  2. Send en kode til en adresse utenfor teamet for å sjekke at det virker.
  3. Gi en forståelig feilmelding i appen:

     ```diff
     // js/app.js, signIn, etter signInWithOtp
     -    ui.error = !error ? "" : /captcha/i.test(error.message || "") ? codeLoginError(error) : "Kunne ikke sende koden.";
     +    const text = error?.message || "";
     +    ui.error = !error ? ""
     +      : /captcha/i.test(text) ? codeLoginError(error)
     +      : /not authorized/i.test(text) ? "Innlogging med e-post er ikke satt opp for denne adressen ennå. Bruk Google, eller be en voksen om en kode."
     +      : /rate limit|too many/i.test(text) ? "Det er sendt mange koder akkurat nå. Vent litt og prøv igjen."
     +      : "Kunne ikke sende koden.";
     ```

  4. Legg leverandøren inn i personvernerklæringen og i README:

     ```diff
     -<li><strong>Supabase</strong> (database og innlogging): lagrer alt over i et datasenter i Irland, i EU, og sender e-posten med innloggingskoden.</li>
     +<li><strong>Supabase</strong> (database og innlogging): lagrer alt over i et datasenter i Irland, i EU.</li>
     +<li><strong>[E-posttjenesten]</strong> (sender innloggingskoden): får e-postadressen og koden.</li>
     ```

### DATA-03 · Sletting av et barn eller en familie kan ikke angres, og det finnes ingen automatisk sikkerhetskopi

- **Status:** Bekreftet i kode. Delvis rettet i 1.12.0: familien slettes mykt med sju dagers angrefrist (`restore_family`, `purge_deleted_families`), og telefonen laster ned alt før et barn eller en familie slettes. Medlemskapene flyttes til `deleted_members` i stedet for at hver tilgangsfunksjon sjekker `deleted_at` som i forslaget under. Et barn slettes fortsatt med en gang, og automatisk sikkerhetskopi gjenstår.
- **Filer:** `supabase/schema.sql:2550-2608` (`delete_child`, `delete_family`), `js/app.js:1688-1750`, `docs/sikkerhetskopi.md`
- **Problem:**
  - `delete_family` sletter familien og alt som hører til, med en gang (`on delete cascade`).
  - Alle foreldre i familien kan gjøre det, også en som ble med med en kode for fem minutter siden.
  - En kode for en voksen er et ihendehavertegn: et barn som ser koden på skjermen, kan bli forelder (SEC-11).
  - På gratisplanen tar ikke Supabase en kopi som kan lastes ned. `docs/sikkerhetskopi.md` beskriver en kopi som tas for hånd en gang i uken.
- **Konsekvens:**
  - Et feiltrykk eller en forelder i konflikt kan slette all historikk og alle penger barna har til gode, uten at noe kan hentes tilbake.
  - Funksjonen er ny, og nye familier kommer snart. Da øker risikoen.
- **Løsning:** Myk sletting med sju dagers angrefrist, og en nedlasting før slettingen.

  ```diff
  -- supabase/schema.sql
  +alter table public.families add column if not exists deleted_at timestamptz;

   create or replace function public.is_member(f text) ...
  -  select exists (select 1 from public.members where user_id = auth.uid() and family_id = f)
  +  select exists (
  +    select 1 from public.members m join public.families fam on fam.id = m.family_id
  +    where m.user_id = auth.uid() and m.family_id = f and fam.deleted_at is null
  +  )
  -- Det samme i is_parent, family_role og sees_child. members_read og claim_membership
  -- hopper over familier med deleted_at, så appen ikke åpner en slettet familie.

   create or replace function public.delete_family(p_family text, p_name text) ...
  -  perform set_config('fugl.delete_family', p_family, true);
  -  delete from public.families where id = p_family;
  -  perform set_config('fugl.delete_family', '', true);
  +  update public.families set deleted_at = now() where id = p_family;

  +-- En forelder kan angre i sju dager. Bare kontoer som var forelder i familien.
  +create or replace function public.restore_family(p_family text) returns void ...
  +  if not exists (select 1 from public.members where user_id = auth.uid() and family_id = p_family and role = 'parent') then
  +    raise exception 'bare en forelder kan hente tilbake familien';
  +  end if;
  +  update public.families set deleted_at = null where id = p_family and deleted_at > now() - interval '7 days';

  +-- Påminnelsen (service role) sletter for godt det som har ligget i sju dager.
  +create or replace function public.purge_deleted_families() returns int ...
  +  -- for hver familie: set_config('fugl.delete_family', id, true) og delete from public.families
  +revoke execute on function public.purge_deleted_families() from public, anon, authenticated;
  +grant execute on function public.purge_deleted_families() to service_role;
  ```

  ```diff
  // js/app.js, deleteFamily og deleteChild, rett etter confirm(...)
  +  download(`fugleappen-${today()}-for-sletting.json`, JSON.stringify(exportFamily(state, new Date().toISOString()), null, 2), "application/json");
  ```

  - For `delete_child` holder det første steg med nedlastingen. Myk sletting av et barn krever `deleted_at` på `children` og i `sees_child`.
  - Legg inn en automatisk sikkerhetskopi, for eksempel en nattlig `pg_dump` fra en planlagt jobb, kryptert og lagret privat. Alternativt Supabase Pro med daglig backup.

---

## 4. Viktige forbedringer (P1: neste iterasjon)

### OPS-05 · Databasen og appen publiseres hver for seg, uten fast rekkefølge

- **Filer:** `supabase/schema.sql` (kjøres for hånd i SQL Editor), `.github/workflows/pages.yml`, `js/storage.js:361` (`DB_VERSION`)
- **Begrunnelse:**
  - Appen publiseres automatisk fra `main`, mens databasen oppdateres når noen husker å kjøre `schema.sql`.
  - I dag ga det to feil i produksjon. Databasen var 1.11.0 mens appen var 1.10.0, så nye inviterte fikk «Du er invitert», men ingen knapp. Secret key for Turnstile ble lagt inn før appen sendte token, så e-postkoden var stengt til appen var publisert.
  - Filen på 2 671 linjer kjøres i sin helhet hver gang. Det er vanskelig å se hva som endres fra en versjon til den neste.
- **Anbefalt løsning:**
  - Gjør hver databaseendring bakoverkompatibel i to steg: først legg til og tål det gamle, deretter fjern det gamle i neste versjon. Da kan databasen alltid oppdateres før appen.
  - La CI kjøre migreringene før publisering, for eksempel `supabase db push` med en hemmelig tilkobling. Alternativt en ferdigsjekk i `pages.yml` som stopper publiseringen når `schema_version` er eldre enn `DB_VERSION`.
  - Skriv rekkefølgen for endringer utenfor koden (SMTP, Turnstile, Supabase-innstillinger) som en sjekkliste i hver PR.

### SEC-09 · Tredjepartskode uten integritet, ingen CSP, og innloggingen ligger i `localStorage`

Erstatter SEC-03 og SEC-05.

- **Filer:** `js/storage.js:177-188` (`import("https://esm.sh/@supabase/supabase-js@2.120.0")`, `storage: localStorage`), `index.html:16-38`
- **Begrunnelse:**
  - Supabase-biblioteket og dets avhengigheter hentes fra esm.sh ved hver lasting, uten Subresource Integrity. esm.sh bygger pakkene selv.
  - Ingen CSP, ingen `frame-ancestors`, ingen `X-Content-Type-Options`. GitHub Pages kan ikke sette egne headere.
  - Tilgangen og fornyelsen av innloggingen ligger i `localStorage`. Det er standard i supabase-js, men da kan alt skript på siden lese innloggingen.
  - Kompromitteres esm.sh, eller havner det XSS i appen, kan innloggingen til hver forelder leses og brukes. Med den kan man lese og slette alt i familien.
- **Anbefalt løsning (i PR-en for Cloudflare):**
  - Legg en fast bygd `supabase-js` i repoet (`js/vendor/supabase.js`) med kjent sha256, og importer den lokalt.
  - Sett headere i `_headers`:

    ```text
    /*
      Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-<hash av importkartet>' https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; connect-src 'self' https://qjkeohhskmhglyeozoxo.supabase.co wss://qjkeohhskmhglyeozoxo.supabase.co https://ntfy.sh; img-src 'self' data:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'
      X-Content-Type-Options: nosniff
      Referrer-Policy: strict-origin-when-cross-origin
      Permissions-Policy: camera=(), microphone=(), geolocation=()
    ```

  - Importkartet i `index.html` er et innebygd skript og trenger hashen sin i `script-src`.
  - `img-src` uten `https:` krever at bilder bare er `data:` (se PRIV-04).

### PRIV-02 · Kontoene i Supabase Auth slettes aldri

- **Filer:** `supabase/schema.sql:2588-2608` (`delete_family`), `js/app.js:842-847` (utlogging), `personvern.html`
- **Begrunnelse:**
  - Når en familie, en konto eller en telefon fjernes, blir raden i `auth.users` stående med e-post, tidspunkt for innlogging og metadata.
  - En telefon uten e-post som logger ut, kan aldri logge inn igjen som samme konto. Kontoen blir liggende for alltid. Det samme gjør medlemskapet til en forelder fjerner det.
  - Det finnes ingen måte å slette sin egen konto på, bare å be en forelder fjerne e-posten.
  - Personvernerklæringen sier at det familien legger inn, ligger til familien sletter det, men ikke at kontoen blir liggende.
- **Anbefalt løsning:**
  - En planlagt jobb med service role (samme planlegger som OPS-03) sletter kontoer uten e-post som ikke har medlemskap og er eldre enn 30 dager. Den sletter også kontoer med e-post som ikke har vært med i noen familie på 90 dager (`auth.admin.deleteUser`).
  - En knapp «Slett kontoen min» som kaller en Edge Function med service role.
  - Skriv i `personvern.html` hvor lenge en konto blir liggende.

### ARC-04 · `app.js` er en «god module» uten tester

- **Fil:** `js/app.js` (2 033 linjer)
- **Begrunnelse:**
  - `onAction` er 519 linjer med 60 grener `if (action === "…")`.
  - `onSubmit` er 180 linjer, og `refreshMemberBody` er 103.
  - Tilstanden ligger i 20 variabler på modulnivå (`state`, `baseline`, `member`, `session`, `client`, `ui` …). Alle funksjonene kan endre alle.
  - Innlogging, Turnstile, invitasjoner, lagring, sanntid, eksport, service worker og alle knappene ligger i samme fil. Ingen av dem har tester.
  - Hver ny funksjon legger til flere grener og flere flagg i `ui`. Feil i rekkefølgen, for eksempel at `busy` ikke settes eller at en melding overskrives, fanges ikke av testene.
- **Anbefalt løsning:**
  - Bytt kjeden av `if` med et oppslag: `const actions = { "accept-invite": acceptInvite, "delete-child": deleteChild, … }`.
  - Del filen etter ansvar: `auth.js` (innlogging, Turnstile, koder), `family.js` (medlemskap, invitasjoner, bytte, sletting), `sync.js` (lasting, lagring, sanntid), `actions/*.js`.
  - Gi hver modul klienten og tilstanden som argument, ikke som global variabel. Da kan de testes med en falsk klient, slik `storage.test.js` allerede gjør.

### PERF-04 · Hele familien lastes på nytt ved hver endring, og bilder kopieres inn i hver uke

Erstatter PERF-01 og PERF-02.

- **Filer:** `js/app.js:508-520` (`subscribeFamily`), `js/app.js:538-640` (`refreshMemberBody`), `js/storage.js:425-484` (`selectAll`, `loadCloud`), `supabase/schema.sql:84` (`chore_instances.instruction_image`)
- **Begrunnelse:**
  - Hver hendelse i sanntid, også barnets egen avhuking, starter en full runde: `claim_membership` (som skriver i `members` hver gang), `members`, 13 tabeller med all historikk side for side med `count: "exact"`, `schemaInfo` og telefonene med kode.
  - Et bilde kan være 400 000 tegn, og det kopieres inn i hver ukeoppgave. Etter et år med ukentlige oppgaver blir det mange megabyte å laste på mobil for hver endring.
- **Anbefalt løsning:**
  - Les bare de siste 8–12 ukene ved oppstart, og eldre uker når de åpnes.
  - Behold bildet bare på `chores`, og la ukeoppgaven peke på oppgaven.
  - Oppdater bare raden eller tabellen som endret seg, ved å bruke dataene i hendelsen.
  - La `claim_membership` bare skrive når noe faktisk er endret (`where m.role is distinct from a.role or …`).
  - Bruk `count: "planned"`, eller les til en side er kortere enn `PAGE_SIZE`.

### DATA-04 · Lagringen går i mange steg uten transaksjon, og siste lagring vinner

- **Fil:** `js/storage.js:486-513` (`saveCloud`), `js/app.js:349-371` (`commit`)
- **Begrunnelse:**
  - `saveCloud` sender opptil elleve tabeller etter hverandre. Feiler steg sju, ligger steg én til seks i databasen. `commit` setter da tilstanden i minnet tilbake til `baseline`, som ikke lenger stemmer med databasen før neste lasting.
  - Oppgaver, barn, voksne og utbetalinger sendes som hele rader med upsert. Endrer to foreldre samme oppgave samtidig, overskriver den siste den første uten beskjed.
- **Anbefalt løsning:**
  - Flytt sammensatte endringer til databasefunksjoner, slik `approve_week` gjør. Det gjelder for eksempel å lagre en oppgave med kopiene i uken, eller å slette en oppgave.
  - Legg `updated_at` på radene, og send den med ved lagring (`.eq("updated_at", old)`). Får du null rader tilbake, si «Noen andre har endret dette. Last inn på nytt.»

### ARC-01 · Reglene for uker og oppgaver finnes både i JavaScript og SQL

- **Filer:** `js/logic.js` (`materialize`, `forfeitOpen`, felles oppgaver, `formatKr`, `formatRange`, `LIMITS`) og `supabase/schema.sql` (`maintain_periods`, `shared_claimer`, `format_kr`, `format_range`, `*_size_check`, `guard_family_size`)
- **Begrunnelse:**
  - Kommentarene sier «Endres regelen, må begge endres». Ingen test sjekker at de to gir samme svar.
  - Med flere familier er en forskjell mellom dem en feil i penger: barnet ser ett beløp, mens databasen godkjenner et annet.
- **Anbefalt løsning:**
  - La databasen eie overgangene for uker og oppgaver. JavaScript viser og foreslår.
  - Inntil da: lag scenarier som JSON-filer (start, handling, forventet resultat). Kjør dem både i `node --test` og i en SQL-test, så en forskjell blir en rød test.

### CI-02 · `main` er ikke beskyttet, og det finnes ingen linting eller typesjekk

Erstatter CI-01.

- **Filer:** `.github/workflows/pages.yml:42,59`, innstillingene for repoet
- **Begrunnelse:**
  - `main` har ingen beskyttelse (bekreftet med GitHub API). Én push publiserer rett til familiene.
  - `upload-pages-artifact@v3` og `deploy-pages@v4` er ikke låst til en commit, slik `checkout` og `setup-node` er.
  - Det finnes ingen ESLint, ingen formatering og ingen typesjekk. Formen på `state` er bare beskrevet i dokumentasjonen og brukt i fem filer.
- **Anbefalt løsning:**
  - Beskytt `main`: krev PR, og krev at jobbene `test` og `Tester` er grønne.
  - Lås Pages-handlingene til commit-SHA, og slå på Dependabot for `github-actions`.
  - Legg `// @ts-check` øverst i hver modul, og skriv `@typedef` for `State`, `Child`, `Chore`, `Period` og `Instance` i `logic.js`. Kjør `tsc --noEmit` i CI. Det krever `typescript` som utviklingsavhengighet, og det må godkjennes først.

---

## 5. Teknisk gjeld og «code smells» (P2: backlog)

| ID | Fil | Hva | Forslag |
| --- | --- | --- | --- |
| SEC-10 | `js/app.js:508-520` | Supabase sender slettinger i sanntid uten å sjekke RLS, og filteret på `family_id` virker ikke på slettinger ([Supabase](https://supabase.com/docs/guides/troubleshooting/realtime-postgres-changes-troubleshooting)). Når en familie eller et barn slettes, kan andre familier få primærnøklene, og alle åpne apper laster på nytt. For `f-1` er id-ene lesbare: en uke har barnets id og startdatoen i id-en. | Bytt til Realtime Broadcast med private kanaler og en trigger som sender bare «familie X er endret». |
| SEC-11 | `schema.sql:2346-2416` (`redeem_code`) | En kode for en voksen er et ihendehavertegn. Et barn med e-post som ser koden, blir forelder, og en invitasjon som barn blir gjort om til forelder. | La koden for en voksen gjelde i 5 minutter. Vis den bare etter et ekstra trykk, og varsle de voksne når en ny forelder kommer inn med kode. *Rettet i 1.15.0: 5 minutter, spørsmål før koden lages, advarsel ved koden, varsel til de voksne, og en e-post som står som barn, kan ikke bruke koden.* |
| SEC-12 | `schema.sql:2342-2370` (`redeem_code`) | `redeem_code` har en felles grense på 300 feil forsøk på 10 minutter for alle. Én aktør med mange kontoer kan stenge kodene for alle familier. | Grense per familie og per kode i tillegg. Med CAPTCHA på kontoer uten e-post er dette mindre aktuelt. |
| SEC-13 | `schema.sql:614-618` (`families_write`) | En forelder kan endre `families.created_by` og dermed gå forbi grensen på 3 familier per konto. | La en trigger holde `created_by` uendret. *Rettet i 1.15.0 (`guard_family_creator`).* |
| SEC-14 | `js/render.js` (`invitesCard`) | En ukjent «familie» kan legge inn hvem som helst og velge navn med 60 tegn. Navnet vises i invitasjonen og kan brukes til svindeltekst. | Vis hvem som inviterte, gi mulighet til å blokkere og melde fra, og begrens tegnene i familienavnet. |
| SEC-07 | `schema.sql:1625-1655`, `js/notify.js` | Varslene går i klartekst gjennom den offentlige ntfy.sh, med navn og beløp. Emnet er eneste vern. | Varsler uten innhold («Noe venter i Fugleappen»), eller Web Push. |
| PRIV-03 | `index.html:16-18` | Skriftene lastes fra Google, og Google får IP-adressen. En tysk domstol har kalt det ulovlig uten samtykke (LG München, 2022). | Legg skriftfilene i repoet (`font-src 'self'`). |
| PRIV-04 | `js/logic.js:1725-1730` (`safeImage`) | Godtar alle `https:`-adresser som bilde. Et bilde fra en annen server gir den serveren IP-adressen til barnet. | Bare `data:`, eller bilder fra egen lagring. |
| CODE-03 | `js/app.js:1434-1475`, `1506-1520` | `signIn` setter ikke `ui.busy`, så to trykk på «Send kode» sender to e-poster. `captchaPending` deles mellom to kall som kommer samtidig, og da får begge samme token, som bare kan brukes én gang. | Sett `ui.busy` i `signIn`. Lag ett token per kall, og vent på det forrige i stedet for å dele løftet. *Rettet i 1.15.0.* |
| CODE-04 | `js/app.js:842-847` | Etter utlogging ligger `fugl-familie`, `fugl-barn` og prøvedataene igjen i `localStorage` på telefonen. | Fjern nøklene ved utlogging. Spør først om prøvedataene skal bort. *Rettet i 1.15.0 for familien, barnet og utbetalingene som er feiret. Prøvedataene blir stående, så ingen må svare på et spørsmål ved utlogging.* |
| OPS-06 | hele appen | Ingen feillogging eller overvåking. En feil hos en familie blir bare sett av den som har telefonen. | En enkel `client_errors`-tabell (uten personopplysninger) eller en feiltjeneste i EU med fjerning av personopplysninger. |
| PERF-03 | `schema.sql:1747` | `child_action` kjører `maintain_periods` ved hvert trykk, for alle familiene kontoen er med i. | Kjør vedlikeholdet én gang per dag per familie, og hopp over det når det er gjort. |
| ARC-03 | `schema.sql:1016-1060` | Id-ene til barn, oppgaver og plikter er felles for alle familier. `guard_family` holder dem fra hverandre, men en ny familie må alltid få nye id-er. | Sammensatt nøkkel `(family_id, id)` ved neste store endring av skjemaet. |
| ARC-05 | `supabase/schema.sql` | Én fil på 2 671 linjer som kjøres på nytt hver gang. Flyttekode fra 1.0.12, 1.4.0 og 1.5.0 ligger fortsatt der. | Del i nummererte migreringer, og slett flyttekoden når alle databaser er forbi den. |
| TEST-02 | `js/`, `sw.js`, CI | Ingen tester for `app.js`, `sw.js`, innloggingen, Turnstile, invitasjoner i appen eller sletting i appen. Ingen ende-til-ende-tester og ingen automatisk sjekk av universell utforming. | Playwright (finnes allerede på maskinene i CI) med falsk Supabase, slik testen av Turnstile ble gjort i denne gjennomgangen. Kjør axe på de viktigste skjermene. |
| UX-01 | `js/app.js` (oppstart) | Appen åpner ikke uten nett når den er koblet til Supabase. | Vis siste kjente liste fra en kopi i IndexedDB, merket «Ikke oppdatert». |
| INFO-01 | `schema.sql:21-35` | `settings` og de gamle kolonnene for emner står fortsatt i skjemaet. | Fjern dem i en migrering når alle er på 1.9.0 eller nyere. |

---

## 6. Konkret handlingsplan

De fem viktigste tiltakene, i rekkefølge:

- [ ] **1. Få påminnelsen til å gå (OPS-03).** Flytt den til en Cron Trigger i Cloudflare i samme PR som flyttingen av nettsiden. Legg inn sjekken for siste kjøring med gul stripe til foreldrene. *Workeren, sjekken for siste kjøring og den gule stripen kom i 1.14.0. Workeren må settes opp i Cloudflare.*
- [ ] **2. Sett opp egen SMTP og sjekk e-postkoden utenfor teamet (OPS-04).** Gjøres i Supabase. Rett feilmeldingen i `signIn`, og legg leverandøren inn i `personvern.html`. Gjør dette før `open_families` slås på. *Feilmeldingen kom i 1.15.0. SMTP venter på eget domene.*
- [ ] **3. Myk sletting med angrefrist og nedlasting før sletting (DATA-03).** Ta også en sikkerhetskopi automatisk, ikke for hånd. *Myk sletting av familien og nedlasting før sletting kom i 1.12.0. Automatisk sikkerhetskopi gjenstår.*
- [ ] **4. CSP og eget Supabase-bibliotek (SEC-09).** I `_headers` når siden flyttes til Cloudflare. Skriftene inn i repoet samtidig (PRIV-03).
- [ ] **5. Fast rekkefølge for publisering, og beskyttet `main` (OPS-05, CI-02).** Bakoverkompatible databaseendringer, en sjekk i CI som stopper publiseringen når databasen er for gammel, og krav om grønne tester før merge.

Deretter: oppryddingen av kontoer (PRIV-02), oppdelingen av `app.js` med tester (ARC-04, TEST-02) og lettere lasting (PERF-04).

---

## Vedlegg A: Funn fra 1.5.0 og status

| ID | Tittel | Status i 1.11.0 |
| --- | --- | --- |
| OPS-01 | Påminnelsen virker ikke i produksjon og feiler stille | Delvis rettet i 1.6.0 og 1.6.1: skriptet virker og feiler synlig. Det kjøres for sjelden. Se OPS-03. |
| SEC-01 | Slettinger i sanntid sender e-poster og id-er til alle familier | Rettet i 1.6.0 for e-post og kontoer. Id-er fra andre tabeller: se SEC-10. |
| SEC-02 | Barn kan lese de voksnes ntfy-emner | Rettet i 1.9.0 |
| SEC-03 | Supabase-biblioteket lastes fra esm.sh uten integritetskontroll | Åpen. Se SEC-09. |
| SEC-04 | Barnas navn og samværsstatus i offentlige Actions-logger | Rettet i 1.6.0 |
| DATA-01 | Forelderens lagring kan overskrive barnets avhuking | Rettet i 1.7.0 |
| DATA-02 | Godkjenning lagres ikke samlet | Rettet i 1.7.0 (`approve_week`) |
| ARC-01 | Reglene finnes både i JavaScript og SQL | Åpen. P1 over. |
| PERF-01 | Bilder kopieres inn i hver ukeoppgave, og all historikk lastes | Åpen. Se PERF-04. |
| A11Y-01 | Fokus forsvinner ved hver handling | Rettet i 1.6.0 |
| A11Y-02 | For lav kontrast på hovedknappene | Rettet i 1.6.0 |
| PRIV-01 | Ingen personvernerklæring, sletting eller eksport | Rettet i 1.7.0 og 1.11.0: eksport, «Hva appen lagrer», `personvern.html` og sletting av barn og familie. Kontoene i Auth: se PRIV-02. |
| OPS-02 | Ingen rutine for sikkerhetskopi | Delvis rettet i 1.7.0: rutinen for hånd står i `docs/sikkerhetskopi.md`. Se DATA-03. |
| SEC-05 | Ingen Content Security Policy | Åpen. Se SEC-09. |
| SEC-06 | Tilgang gis med e-post | Rettet i 1.11.0: invitasjonen må godtas, og de voksne får varsel når en forelder fjernes |
| SEC-07 | Varsler i klartekst via ntfy.sh | Åpen. P2 over. |
| SEC-08 | Ingen grenser mot misbruk | Rettet i 1.9.0 og 1.11.0: grenser for lengde og antall, og Turnstile i appen og i Supabase |
| ARC-02 | Databaseendringer kjøres for hånd, uten versjon | Delvis rettet i 1.7.0 (`schema_version`). Se OPS-05 og ARC-05. |
| ARC-03 | Id-ene er felles for alle familier | Åpen. P2 over. |
| PERF-02 | Alt lastes på nytt ved hver sanntidshendelse | Åpen. Se PERF-04. |
| PERF-03 | `maintain_periods` går gjennom alle familier | Delvis rettet: bare familiene til den som er logget inn. P2 over. |
| A11Y-03 | Skjermleser får ikke vite om meldinger og aktiv fane | Rettet i 1.6.0 |
| UX-01 | Appen åpner ikke uten nett | Åpen. P2 over. |
| TEST-01 | Hull i testene, og publiseringen venter ikke på databasetestene | Delvis rettet: publiseringen venter på begge testene, og `render.test.js` tester escaping. Se TEST-02. |
| CI-01 | Actions ikke låst, mangler `permissions`, `main` ikke beskyttet | Delvis rettet i 1.6.0. Se CI-02. |
| CODE-01 | Hardkodet Fugl, Nils og Mamma for nye familier | Rettet i 1.9.0 og 1.10.0: nøytrale tekster, og en ny familie starter tom |
| CODE-02 | Små robusthetsfeil i `app.js` | Rettet i 1.6.0 |
| INFO-01 | Gamle kolonner og `settings` har de voksnes emner | Delvis rettet i 1.9.0: emnene i `families` er tømt. Kolonnene og `settings` står igjen. |
| INFO-02 | Indeksen `members_user` er overflødig | Rettet i 1.6.0 |

## Vedlegg B: Begrensninger

- Innstillingene i Supabase er ikke sett: SMTP, grenser, plan og sikkerhetskopi, region og om CAPTCHA er på. Det som avhenger av dem, er merket «Må sjekkes».
- Den publiserte siden og produksjonsdatabasen er ikke testet. Det ble ikke gjort aktive sikkerhetstester.
- esm.sh og Google Fonts kunne ikke nås fra denne maskinen, så innholdet derfra er ikke undersøkt.
- Linjenumrene gjelder commit `9dd5072`.
