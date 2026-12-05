# Kodegjennomgang av Fugleappen 1.11.0

Dato: 2026-12-05. Gjennomgått grunnlag: `main` på `9dd50722ec1ccdb30214e92f70141bc79478d1e1`. Dette er et arbeidsgrunnlag for rettelser, ikke en endring av appen. Den eldre gjennomgangen i `CODE_REVIEW.md` beholdes.

**Anbefaling:** Rett FUGL-01 og FUGL-02 før appen åpnes for flere familier. Bruk bare fiktive familier, oppgaver og identifikatorer i dokumentasjon og tester.

## FUGL-01 · Høy · Begrens hva som publiseres på GitHub Pages

- **Observasjon:** `.github/workflows/pages.yml:37–44` laster opp hele repoet som Pages-artefakt. Kontrollen bekreftet at README, SQL-skjema og diagnosedokumentasjon ble servert på appnettstedet. Offentlig dokumentasjon inneholder også et familieeksempel som må erstattes med et fiktivt eksempel. Ingen personopplysninger gjengis her.
- **Tiltak:** Bygg Pages-artefakt i en egen mappe ved å eksplisitt kopiere HTML-sidene, nødvendige JS-/CSS-filer, manifest, service worker og ikoner. Utelat kildekodedokumentasjon, SQL, testfiler og arbeidsnotater. Behold gjeldende URL-struktur, relative stier og PWA-scope. Erstatt familieeksempelet i README og kontroller tilsvarende eksempler i øvrige nåværende dokumenter. En vanlig commit rydder ikke historikken; ikke omskriv historikk eller endre repoets synlighet som del av dette arbeidet.
- **Ferdig når:** Bygget inneholder ikke README, SQL, tester eller dette notatet. Forsiden, personvernsiden, manifestet og ressursene de trenger, er fortsatt med og kan lastes. Verifiser en lokal forhåndsvisning; etter godkjent publisering, kontroller appen og at utelatte filer ikke lenger serveres.

## FUGL-02 · Høy · Samordne godkjenning og tilbakesending

- **Observasjon:** `supabase/schema.sql:2066–2131` lagrer godkjenning og utbetaling samlet. Tilbakesending i `js/app.js:1389–1404` og `js/logic.js:1108–1132` validerer status i klienten og lagrer via den generelle skriveveien i `js/storage.js:323–348,486–511`. Den skriveveien sjekker ikke at den lagrede statusen fortsatt er den forventede. Samtidige, ordinære foreldrevurderinger kan derfor gi ulik status i historikken og på utbetalingen. Vurder også om kompatibilitetsfallet i `js/app.js:1329–1335` bør stenges for denne overgangen hvis databasen er utdatert.
- **Tiltak:** Flytt tilbakesending i skymodus til en autorisert databasetransaksjon. Samordne med godkjenning ved å ta samme lås på uken, validere medlemskap og forventet status og oppdatere uke og oppgaver samlet. Avvis utdatert tilstand med beskjed og ny innlasting. Avgrens den generelle skriveveien slik at den ikke kan overstyre resultatet av en vurdering. Behold eksisterende regler for avsluttet uke og prøvemodus. Send eventuelt varsel først etter vellykket lagring.
- **Ferdig når:** Databasetester med fiktive familier dekker gyldig tilbakesending, avvist utdatert vurdering, familietilhørighet og at godkjent oppgave og tilhørende utbetaling aldri motsier hverandre. Test begge vurderingsrekkefølger og behold dekning for prøvemodus.

## FUGL-03 · Middels · Logg ikke rå Supabase-feil offentlig

- **Observasjon:** `scripts/remind.mjs:21–56` legger rå svartekst i feilmeldingen og kaster den videre. Suksessloggen er allerede aggregert, men feilveien kan fortsatt ta med verdier fra databasen. Det ble ikke verifisert at noen eksisterende logg faktisk inneholder personopplysninger.
- **Tiltak:** Skill offentlig logg fra intern feilbehandling. Logg et fast operasjonsnavn, HTTP-status og eventuelt en tillatt feilkode. Ikke logg rå respons, spørringsverdier eller legitimasjon. Behold nyttige, faste hint og rød status ved kritisk feil.
- **Ferdig når:** Mockede feil med fiktiv respons gir feilkode og nyttig hint, men ingen responsverdier på standard ut, standard feil eller i Actions-annotasjoner.

## FUGL-04 · Middels · Hent endringer som ankom mens grensesnittet var opptatt

- **Observasjon:** `js/app.js:673–680` forkaster sanntidshendelser når grensesnittet er opptatt, et skjema er åpent, eller oppdateringer er midlertidig dempet etter lagring. Det er ikke garantert at en ny hendelse kommer.
- **Tiltak:** Behold én ventende oppdatering; slå sammen flere hendelser og hent på nytt når det er trygt. Ikke overskriv utkast og ikke gjenbruk ventende oppdatering etter utlogging eller familiebytte.
- **Ferdig når:** En hendelse under redigering eller lagring bevarer utkastet og fører til én innlasting etterpå, uten krav om en ny hendelse. Familiebytte skal ikke laste feil familie.

## FUGL-05 · Lav · Fjern bare Fugleappens egne cacher

- **Observasjon:** `sw.js:50–55` sletter alle cacher på samme origin bortsett fra gjeldende cache. En lokal simulering viste at også en fiktiv annen apps cache ble slettet.
- **Tiltak:** Bruk et tydelig appspesifikt prefiks eller en eksplisitt liste over gamle Fugleappen-cacher. La andre cacher være i fred.
- **Ferdig når:** En test med mockede cacher bekrefter at gammel Fugleappen-cache fjernes, mens gjeldende cache og en fiktiv annen apps cache beholdes.

## Verifisert ved gjennomgangen

- `npm test`: 117 av 117 besto lokalt.
- [GitHub Actions](https://github.com/nilsrle/fugl-arbeidsliste/actions/runs/47520150017): enhets- og databasetestene besto for den gjennomgåtte commiten. Dette er ikke verifisering av skjemaet som kjører i produksjon.
- Ingen innlogging eller samtidige handlinger ble testet mot produksjonsdatabasen. Ingen endringer er implementert i denne gjennomgangen.

## Arbeidsrekkefølge for Claude

1. Implementer og verifiser FUGL-01 og FUGL-02 først. Hold databaseendringen avgrenset og rapporter om skjemaet må rulles ut før ny klient.
2. Ta deretter FUGL-03 til FUGL-05. Legg til målrettede regresjonstester, og kjør `npm test` og `npm run test:db` i et testmiljø.
3. Oppsummer hvilke funn som er løst, hvilke tester som er kjørt, og hva som fortsatt må verifiseres. Ikke endre data, repoets synlighet eller Git-historikk.
