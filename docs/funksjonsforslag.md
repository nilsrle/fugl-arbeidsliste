# Forslag til ny funksjonalitet

Dato: 5. desember 2026. Gjelder KryssAv 1.17.1.

Forslagene kommer fra et søk på nett etter apper for lommepenger, gjøremål og samvær, etter forskning om å betale barn for arbeid i hjemmet, og etter hva nettlesere støtter i dag. Andre apper er bare beskrevet med hva de kan, ikke hvordan de ser ut. Funnene i koden står i [`CODE_REVIEW.md`](../CODE_REVIEW.md).

Størrelse:

- **S**: noen timer, ingen endring i databasen.
- **M**: en dag eller to, kanskje en ny kolonne.
- **L**: flere dager, nye tabeller eller en ny tjeneste.

## Oversikt

| ID | Forslag | Størrelse | Henger sammen med |
| --- | --- | --- | --- |
| F-01 | Pause eller ferieuke for et barn | M | LOGIC-01 |
| F-02 | Påminnelse siste dag: «Husk å sende inn» | S | Bygget i 1.18.0 |
| F-03 | Varsler i appen (Web Push) og tall på ikonet | L | SEC-07 |
| F-04 | Bruke, spare og gi, og rente fra foreldrene | M | Sparemålet (P-12) |
| F-05 | Faste ukepenger ved siden av betalte oppgaver | M | Forskning, se under |
| F-06 | Bilder og opplesning for barn som ikke leser ennå | S–M | Universell utforming |
| F-07 | Unntak i samværsplanen | M | LOGIC-05 |
| F-08 | Rettferdig rotasjon av felles oppgaver | M | Felles oppgaver |
| F-09 | Ukeoppsummering til foreldrene | S | Påminnelsen |
| F-10 | Korte leksjoner om penger | M | Lommeboken |
| F-11 | Se uken uten nett | M | UX-01 |

De tre første gir mest for minst. F-01 og F-02 retter også de to logiske feilene barnet merker mest.

---

## F-01 · Pause eller ferieuke for et barn

**Hvorfor:** I dag nullstilles streaken når en uke er tom (LOGIC-01). Barn i to hjem har ferier, besøk og uker med en annen plan. En app for gjøremål har fått klager fra foreldre fordi streaken brøt mens barnet var borte. En annen app lar foreldrene sette én person på pause mens den er i et annet hjem.

**Hva:**

- En forelder velger «Pause» for et barn, for én eller flere uker.
- En uke på pause lager ingen oppgaver, gir ingen påminnelse og verken teller eller bryter streaken.
- Barnet ser «Pause denne uken» og at streaken står stille.
- Uker uten oppgaver av andre grunner er nøytrale fra 1.18.0 (LOGIC-01). Pausen gjenstår.

**Kilder:** Chore Champ (pause per person) på [App Store](https://apps.apple.com/app/chore-champ/id6502973506). Brukeranmeldelse av Sweepy om streak som brøt under fravær.

## F-02 · Påminnelse siste dag: «Husk å sende inn»

**Status:** Bygget i 1.18.0, unntatt oversikten over dager under Mer → Varsler.

**Hvorfor:** Påminnelsen kommer bare én fast ukedag, og den teller oppgaver som er huket av (LOGIC-02, LOGIC-03). Den viktigste beskjeden, å sende inn før uken stenges, finnes ikke.

**Hva:**

- Siste dag i barnets uke: «Du har huket av alt. Husk å trykke Fullfør uke.» eller «2 oppgaver gjenstår. Uken stenger i kveld.»
- Ingen påminnelse når uken er sendt inn.
- Mer → Varsler viser hvilke dager påminnelsen kommer for hvert barn.

**Kilder:** Ingen. Dette følger av funnene i koden.

## F-03 · Varsler i appen (Web Push) og tall på ikonet

**Hvorfor:** I dag går varslene gjennom ntfy. Hver person må installere ntfy-appen og abonnere på et emne. Varslene går i klartekst gjennom den offentlige ntfy.sh, med navn og beløp, og emnet er det eneste vernet (SEC-07). Nettlesere kan nå sende varsler fra en installert nettapp. På iPhone og iPad fungerer det fra iOS 16.4, men bare når appen er lagt til på Hjem-skjermen. Tall på app-ikonet (Badging API) følger med. Safari 18.4 gjorde varslene enklere å sende.

**Hva:**

- «Slå på varsler» i appen. Abonnementet lagres per telefon i databasen, knyttet til personen.
- Påminnelsen og varslene om godkjenning, tilbakesending og oppdrag sendes som Web Push.
- Tall på ikonet: antall oppgaver som ikke er huket av for barnet, antall uker som venter for forelderen.
- Behold ntfy som reserve en stund.

**Vær obs på:** Det trenger nøkler for Web Push (VAPID). Den private nøkkelen skal bare ligge i GitHub Actions eller Cloudflare, aldri i appen. Sjekk hvordan nettapper på Hjem-skjermen fungerer i EU før dere bytter.

**Kilder:** [WebKit: Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/). [MagicBell: PWA-begrensninger i iOS](https://www.magicbell.com/blog/pwa-ios-limitations-safari-support-complete-guide).

## F-04 · Bruke, spare og gi, og rente fra foreldrene

**Hvorfor:** De fleste lommepengeappene deler pengene i krukker: en til å bruke, en til å spare og ofte en til å gi bort. Noen deler automatisk etter prosent. Noen lar foreldrene betale rente på sparingen, så barnet ser at det lønner seg å vente. KryssAv har allerede lommebok og sparemål.

**Hva:**

- Forelderen velger en fordeling per barn, for eksempel 70 % bruke og 30 % spare.
- Hver utbetaling fordeles. Sparemålet fylles fra sparekrukka.
- Valgfritt: rente fra foreldrene, for eksempel 1 % i måneden, regnet og vist i appen. Foreldrene betaler den selv, som med ukepengene.

**Kilder:** [FamZoo: funksjoner](https://blog.famzoo.com/p/features.html). [Acorns Early](https://www.acorns.com/kids-saving/). [The Motley Fool: RoosterMoney](https://fool.com/the-ascent/personal-finance/roostermoney-review/). [Educational App Store: guide til apper for gjøremål](https://www.educationalappstore.com/blog/a-buyers-guide-to-chore-apps).

## F-05 · Faste ukepenger ved siden av betalte oppgaver

**Hvorfor:** Forskningen er delt. En økonom ved UNSW anbefaler at vanlige plikter hjemme er ubetalte, at barnet får en fast og beskjeden sum for å lære å styre penger, og at man betaler ekstra for spesielle oppgaver som lærer barnet noe. DNB gir et lignende råd: betalte oppgaver bør være ekstra, utover det som er forventet hjemme. Andre studier finner ingen klar effekt av å betale for gjøremål. KryssAv betaler i dag bare for oppgaver, og egne oppdrag er allerede «ekstra».

**Hva:**

- En fast sum per uke per barn, som kommer uansett. Den står for seg selv i lommeboken.
- Hver oppgave kan merkes «Plikt» (ingen penger, men teller for uken og streaken) eller «Betalt».
- Familien velger selv. Standard er som i dag.

**Kilder:** [UNSW: Chores or no chores?](https://www.unsw.edu.au/newsroom/news/2026/08/chores-or-no-chores-economic-psychology-of-giving-kids-pocket-money). [DNB: lommepenger](https://www.dnb.no/dnbnyheter/no/din-okonomi/lommepenger). [PBS NewsHour: om ukepenger](https://www.pbs.org/newshour/economy/making-sense/column-5cs-follow-setting-kids-allowance). [Nordea: nordmenn gir minst ukepenger i Norden](https://www.nordea.com/no/nyheter/nordmenn-darligst-i-norden-til-a-gi-barna-ukepenger).

## F-06 · Bilder og opplesning for barn som ikke leser ennå

**Hvorfor:** Flere apper for rutiner lager lister med bare bilder, eller leser oppgavene høyt, for barn som ikke kan lese. KryssAv har ikon og bilde per oppgave, men barnet må lese navnet og punktene.

**Hva:**

- En innstilling per barn: «Les høyt». En høyttalerknapp på raden leser navnet og punktene med nettleserens talesyntese (`speechSynthesis`, norsk stemme når telefonen har den).
- Senere: en forelder kan spille inn sin egen stemme for en oppgave.
- Valgfritt: større ikon og kortere tekst for de minste.

**Kilder:** Visual Routine, Kids ToDo List og Routine Kids på App Store, for eksempel [Visual Routine](https://apps.apple.com/us/app/id455706114).

## F-07 · Unntak i samværsplanen

**Hvorfor:** Samværsappene har en kalender med fast plan, bytte av helger, ferier og forespørsel om bytte mellom foreldrene. I KryssAv er planen en syklus fra en startdato. Endres startdatoen, flyttes alle ukene fremover, og rekkefølgen på hvem som betaler kan snu (LOGIC-05).

**Hva:**

- «Bytt en uke» eller «Ekstra uke» for ett barn, uten å endre startdatoen.
- Ferier som egne perioder, med eller uten oppgaver (se F-01).
- Barnet og forelderen ser de neste fire ukene i en liten kalender.

**Kilder:** Samværsapper som 2houses, OurFamilyWizard, CoParent og Pairently, for eksempel [2houses på App Store](https://apps.apple.com/app/id632536949).

## F-08 · Rettferdig rotasjon av felles oppgaver

**Hvorfor:** Felles oppgaver tas i dag av den som kommer først. Ett søsken kan ta alle de enkle. Noen apper roterer felles oppgaver mellom barna, så alle får sin tur.

**Hva:**

- En felles oppgave kan settes til «Bytt på» i stedet for «Den som tar den først».
- Appen gir oppgaven til neste barn hver uke, og hopper over et barn som er på pause eller i det andre hjemmet.

**Kilder:** [Chore Chores på App Store](https://apps.apple.com/us/app/-/id6760318199).

## F-09 · Ukeoppsummering til foreldrene

**Hvorfor:** Foreldrene får varsel når noe skal godkjennes, men ingen samlet oversikt. En kort oppsummering gjør det lett å rose barnet og se hvem som skal betale.

**Hva:** Ett varsel søndag kveld per familie: hva hvert barn gjorde, hva som venter, hva som skal betales og av hvem. Bruk påminnelsesskriptet som finnes. Ingen nye data trengs.

**Kilder:** [Greenlight: apper for gjøremål](https://greenlight.com/best-chore-apps-for-families). [Bankrate: apper for ukepenger og gjøremål](https://www.bankrate.com/personal-finance/family-apps-to-manage-allowances-and-chores).

## F-10 · Korte leksjoner om penger

**Hvorfor:** Flere apper har korte leksjoner eller quiz om sparing, renter og hva ting koster. Gimi, som Nordea samarbeider med, har over 40 leksjoner og sparemål.

**Hva:**

- Et lite kort under Meg, for eksempel én gang i måneden: «Hvor lenge må du spare til målet ditt hvis du legger av 20 kr i uken?»
- Svaret regnes fra barnets eget sparemål.
- Ingen poeng eller penger for svaret.

**Kilder:** [Nordea og Gimi](https://www.nordea.com/no/nyheter/inngar-samarbeid-med-lommepenge-app-for-a-styrke-okonomisk-forstaelse-blant-unge). [Bankrate](https://www.bankrate.com/personal-finance/family-apps-to-manage-allowances-and-chores).

## F-11 · Se uken uten nett

**Hvorfor:** Appen åpner ikke uten nett når den er koblet til Supabase (UX-01). Barnet bør kunne se listen sin, selv om avhukingen må vente til nettet er tilbake.

**Hva:**

- Appen tar vare på siste versjon av familien, for eksempel i IndexedDB.
- Uten nett vises den med en stripe: «Uten nett. Du kan se listen, men ikke huke av.»
- Senere: huk av uten nett og send når nettet er tilbake. Det krever at konflikter løses, og bør vente.

**Kilder:** Ingen. Dette følger av UX-01 i forrige gjennomgang.

---

## Sjekket, men ikke foreslått nå

- **Betalingskort for barnet.** Mange lommepengeapper har eget kort. Det krever en bank og avtaler og passer ikke for KryssAv.
- **Poeng og belønninger i stedet for penger.** Noen gratisapper bruker poeng som byttes i belønninger. KryssAv bruker kroner og fuglens antrekk, og det fungerer.
- **Anbefalte beløp per alder.** SIFOs referansebudsjett for 2026 hadde ikke et tall for lommepenger per alder som kunne brukes direkte. Se [SIFO](https://www.oslomet.no/om/sifo/referansebudsjettet).
