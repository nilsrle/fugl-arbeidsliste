# Designprofil for KryssAv

Gjelder fra 1.17.0. Målet er at et barn raskt finner neste oppgave og krysser den av, og at en forelder raskt ser hva som gjenstår. Mobil og nettbrett kommer først.

## Hvor det styres

| Hva | Hvor |
| --- | --- |
| Farger, skrift, avstander, hjørner, skygger og treffområde | `:root` øverst i `css/app.css` |
| Skriften DM Sans | `fonts/` med lisensen i `fonts/OFL.txt`, og `@font-face` øverst i `css/app.css` |
| Fargen i statuslinjen og bak appen når den starter | `theme-color` i `index.html` og `personvern.html`, `theme_color` og `background_color` i `manifest.webmanifest` |
| Logoene | `icons/logo-liggende.png` og `icons/logo-staende.png` |
| Ikonene på hjemskjermen og i fanen | `icons/icon-*.png`, `icons/apple-touch-icon.png` og `icons/favicon-*.png` |
| Fuglen og antrekkene | `js/bird.js` |

Resten av `css/app.css` bruker bare tokenene. Skal en farge endres, endrer du tokenet, ikke hver regel.

## Farger

Merkefargene står i `--kv-*`. Komponentene bruker de semantiske tokenene `--color-*`, som peker på merkefargene eller har egne verdier.

| Token | Verdi | Brukes til | Kontrast |
| --- | --- | --- | --- |
| `--kv-petrol`, `--color-primary` | `#073F3C` | Primærknapper, aktiv fane, valgt barn, avkrysning, fokusramme | Hvit tekst på petrol 11,8:1. Petrol på krem 11,1:1 |
| `--kv-petrol-hover`, `--color-primary-hover` | `#0E5C57` | Primærknapp under musepekeren | Hvit tekst 7,8:1 |
| `--kv-orange`, `--color-accent` | `#F5A623` | Små fremhevinger: «Neste», tellere på fanene, kanten på invitasjoner og prøvemodus | Blekk på oransje 7,1:1. Oransje er aldri tekst på lys bakgrunn (1,9:1) |
| `--kv-cream`, `--color-bg` | `#FAF8F2` | Bakgrunnen | |
| `--kv-ink`, `--color-text` | `#172E2D` | All hovedtekst | 13,5:1 på krem, 14,3:1 på hvitt |
| `--color-surface` | `#FFFFFF` | Kort, oppgaverader, felt man skriver i | |
| `--color-surface-muted` | `#F1EEE4` | Ikonboksen, beløpet, «Slik gjør du det», grå merkelapper | Blekk 12,4:1 |
| `--color-text-muted` | `#4D615F` | Sekundærtekst, datoer, undertekst | 6,2:1 på krem, 6,6:1 på hvitt, 5,5:1 på lys grønn |
| `--color-border` | `#E6E2D6` | Skillelinjer og kanten på kort. Bare pynt | |
| `--color-border-strong` | `#7B8B88` | Kanten på felt man skriver i | 3,4:1 på krem, 3,6:1 på hvitt |
| `--color-primary-soft` | `#E2ECE9` | Sekundærknapper, «?», valgt ikon | Petrol tekst 9,8:1 |
| `--color-accent-soft` | `#FCE9C4` | «Venter», prøvemodus, beskjeder, borte-uker, takken | Blekk 12:1 |
| `--color-done-bg` | `#E4EFDB` | Fullført oppgave, «Godkjent», det som gikk bra | Blekk 12,1:1, petrol 9,9:1 |
| `--color-danger` | `#B3261E` | Feil, «Send tilbake», «Ikke gjort» i rødt | 6,5:1 på hvitt |
| `--color-danger-bg` | `#FBE9E6` | Feilmeldinger | Feilfargen 5,6:1 |
| `--color-focus` | petrol | Fokusrammen, 3 px med 2 px luft | 11:1 på krem |
| `--color-check-border` | petrol | Kanten på en åpen avkrysning | 11:1 |

Regler:

- Oransje brukes sparsomt. Tekst på oransje er alltid blekk.
- Rødt er bare for feil og det som er sendt tilbake. «Venter» er lys oransje, ikke rødt.
- Fullført er lys grønn rad og hvit hake på petrol. Teksten er fortsatt blekk, uten gjennomstreking, så den er lett å lese.
- Plassholdertekst i felt er `#5E6E6B`, 5,4:1 på hvitt.

## Skrift

- DM Sans, vekt 400 til 700, med optisk størrelse. Fra 1.20.0 ligger skriften i `fonts/` (versjon 5.3.1 fra Fontsource, OFL) i to deler: latin, som har æ, ø og å, og latin-ext. `index.html` laster latin på forhånd (`preload`), og `@font-face` bruker `font-display: swap`. Før ble den lastet fra Google Fonts (PERF-11, PRIV-03).
- Reserve: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` (`--font-sans`).
- `personvern.html` laster ingen skrift fra Google og bruker reserven.

| Token | Størrelse | Brukes til |
| --- | --- | --- |
| `--text-2xl` | 1,6rem | `h1`, «Hei, {navn}» |
| `--text-xl` | 1,25rem | `h2`, ukeoverskriften når den står alene |
| `--text-lg` | 1,08rem | `h3`, oppgavenavn, kroner i fremdriften |
| `--text-md` | 1rem | Brødtekst |
| `--text-sm` | 0,92rem | Merkelapper, prøvemodus |
| `--text-xs` | 0,82rem | Undertekst. På barnets sider er den minst 16 px |

Overskrifter og oppgavenavn er fete (700). Hierarkiet på barnets side er: hilsenen, så uken (hvem den er hos og datoene med siste dag), så oppgavenavnet, så linjen under med beløp og punkter.

## Avstander og hjørner

- Avstander i trinn på 4 px: `--space-1` (4) til `--space-6` (32). Overskrift og innhold står tett, med 4 til 8 px mellom.
- Hjørner: `--radius-sm` 8 px (avkrysningen), `--radius-md` 12 px (knapper og felt), `--radius-lg` 16 px (kort og rader), `--radius-xl` 20 px (dialoger), `--radius-pill` for merkelapper.
- Skygger er svake: `--shadow-sm` på kort og rader, `--shadow-md` på primærknapper og dialoger.
- `--tap` er 44 px, minste treffområde. Avkrysningen er 48 x 48 px.
- `--content-max` er 600 px, den største bredden på en oppgaverad på nettbrett.

Kort brukes for det som hører sammen, som en liste eller et skjema. Uken og fremdriften står rett på bakgrunnen, ikke i hvert sitt kort.

## Oppgaveraden

Oppgaveraden (`choreRow` i `js/render.js`, `.chore` i `css/app.css`) er mønsteret resten av appen følger.

- Til venstre avkrysningen, en egen knapp på 48 x 48 px (`.check`, `data-action="toggle"`). Boksen er 28 px med 2 px petrol kant.
- Til høyre for den resten av raden, en egen knapp når raden har punkter, forklaring eller bilde (`.row-main`, `data-action="expand"`). Den har ikonet, navnet, en linje under med beløpet først, og en liten pil i en lys sirkel.
- Huket av: raden får klassen `checked` og lys grønn bakgrunn, og boksen får hvit hake på petrol.
- Innsendt og godkjent: samme hake, men ikke som knapp (`.check.is-static`, `aria-hidden`). Merkelappen «Venter» eller «Godkjent» sier det med ord.
- Ikke gjort: grå rad og merkelappen «Ikke gjort».
- Neste: den første oppgaven i listen som ikke er huket av, får en liten oransje merkelapp «Neste». Ikke når uken er sendt inn, og ikke mens rekkefølgen endres.
- Skjermlesere: avkrysningen har `aria-pressed` og navnet «Ferdig: {oppgave}» eller «Ikke ferdig: {oppgave}». Detaljknappen har `aria-expanded`.
- Hverdagsplikter bruker samme rad. En plikt som er gjort, har klassen `done`.

## Andre komponenter

- Primærknapp (`.primary`): petrol med hvit tekst, 52 px høy, hele bredden.
- Sekundærknapp (`.ghost`, `.tiny-btn`): lys petrol med petrol tekst.
- Tekstknapp (`.text-btn`): petrol tekst med strek under, minst 44 px høy.
- Knapp som sletter (`.danger`): lys rød med rød tekst.
- Merkelapper (`.pill`, `.price`): `green` er godkjent, `wait` er lys oransje for det som venter, `coral` er rødt, `grey` er dempet.
- Kort (`.card`): hvitt, 1 px kant, 16 px hjørner.
- Beskjeder (`.note`): lys oransje. En feil (`role="alert"`) er lys rød med rød kant til venstre. Det som gikk bra (`.ok`), er lys grønt.
- Faner (`.dock`): hvit stripe nederst. Den aktive fanen er petrol med hvit tekst. Tellere er oransje med blekk.
- Felt: hvite, 1,5 px kant i `--color-border-strong`, 44 px høye. Fokus gir petrol kant og fokusramme.
- Dialog (`.overlay`, `.celebrate`): mørk petrol bak, hvit boks med 20 px hjørner.
- Tomme tilstander: kort tekst i et kort eller rett på bakgrunnen, for eksempel «Ingen oppgaver denne uken».
- «Denne uken» hos forelderen (`weekOverview`): små rader med en liten boks, navnet og status. Det som gjenstår, står først. Bare til å lese.

## Mobil og nettbrett

- Mobil: én kolonne, høyst 480 px bred.
- Nettbrett, fra 760 px: barnets Oppgaver og forelderens Oppgaver, Penger og Uker har to kolonner (`.split.two`). Til venstre står uken: hilsenen, ukebanneret og fremdriften hos barnet, og barna, «Se {navn}s side» og «Denne uken» hos forelderen. Til høyre står listen, høyst 600 px bred. «Send inn» står nederst i oppgavekolonnen. De andre sidene er høyst 680 px brede.
- Rekkefølgen i HTML-en er den samme som på skjermen. Venstre kolonne kommer først.
- Grensen på 760 px står i `@media (min-width: 760px)` nederst i `css/app.css`. CSS-variabler virker ikke i media queries, så den må endres der.

## Logoene

Bruk bildefilene, ikke en ny tegning. Begge er petrol med oransje nebb og gjennomsiktig bakgrunn. Strekk dem aldri: sett bare høyden eller bare bredden.

| Fil | Størrelse | Brukes |
| --- | --- | --- |
| `icons/logo-liggende.png` | 557 x 120 | Toppen hos forelderen, 28 px høy på mobil og 34 px på nettbrett. Over overskriften i personvernerklæringen, 32 px |
| `icons/logo-staende.png` | 480 x 410 | Innloggingen, 180 px bred på mobil og 220 px på nettbrett |

- Logoene er bilder, ikke knapper.
- Logoen hos forelderen har `alt="KryssAv"`, fordi appens navn ikke står noe annet sted der.
- Innloggingen har `<h1 class="sr">KryssAv</h1>`, fordi navnet står i bildet. Logoen der har `alt=""`, så navnet ikke leses to ganger.
- Logoen i personvernerklæringen er pynt, med `alt=""`.
- Barnets side har ingen logo. Der står fuglen ved hilsenen, så det ikke blir to fugler øverst.

Begge filene er laget fra originalene med 6 px luft rundt, skalert med Lanczos og lagret med 64 farger.

## Ikonene på hjemskjermen

Fuglen fra den stående logoen, uten skrift, på krem bakgrunn. Skriften blir for liten i ikonstørrelse.

| Fil | Størrelse | Fuglen | Bakgrunn |
| --- | --- | --- | --- |
| `icon-192.png`, `icon-512.png` | 192, 512 | 74 % av bredden | Krem, hele flaten |
| `icon-maskable-192.png`, `icon-maskable-512.png` | 192, 512 | 60 %, inne i den trygge sirkelen på 80 % | Krem, hele flaten |
| `apple-touch-icon.png` | 180 | 72 % | Krem. iPhone runder hjørnene selv |
| `favicon-16.png`, `favicon-32.png`, `favicon-48.png` | 16, 32, 48 | 90 % | Krem firkant med runde hjørner, så fuglen synes også i en mørk fane |

Ikonene er sjekket i faktisk størrelse med sirkel (Android), avrundet firkant (iPhone) og på lys og mørk bakgrunn. Lager du dem på nytt, bruk den stående originalen, klipp bort skriften, sentrer fuglen etter omrisset og skaler ned med Lanczos.

## Fuglen

`birdMarkup` i `js/bird.js` tegner den samme fuglen som i logoen. Omrisset er sporet fra logoen i et felt på 200 x 140 og står i `BODY`. Øyet er krem, og glad fugl har en buet strek i stedet. Antrekkene (sløyfe på halen, lue, skjerf, krone og stjerner) er oransje med en mørkere oransje kant (`#C97F0A`). Reiret og flammen bruker de samme fargene. Fuglen i toppen og på Meg er pynt (`aria-hidden`) og ikke en knapp.

## Tilgjengelighet

- Tekst har minst 4,5:1 mot bakgrunnen. Store overskrifter har minst 3:1. Kanter på felt og avkrysning har minst 3:1.
- Fokusrammen er 3 px petrol med 2 px luft, på alt som kan få fokus. Etter at siden er tegnet på nytt, står fokus på samme knapp.
- Treffområdene er minst 44 px. Avkrysningen er 48 px.
- Med 200 % tekst ruller ingen side sidelengs. Fanene bryter ordene, og ikonene i radene holder seg i boksen sin.
- I Windows med høy kontrast får haken og den aktive fanen systemfargene (`forced-colors`).
- `prefers-reduced-motion` slår av hoppet til fuglen og overgangen på avkrysningen.

## Slik justerer du

- **En farge:** endre verdien i `:root` i `css/app.css`. Sjekk kontrasten mot tabellen over. Endrer du petrol, krem eller oransje, endre også konstantene øverst i `js/bird.js` og `theme-color` og manifestet. Logoene og ikonene må da lages på nytt.
- **Skriften:** legg filene i `fonts/` med et nytt navn, med versjonen i navnet, og bytt `@font-face` i `css/app.css`, `preload` i `index.html`, `ASSETS` i `sw.js` og `--font-sans`. Service workeren gir filene i `fonts/` fra kopien, så en fil med samme navn blir ikke byttet på telefonene. Ta med lisensen. Personvernerklæringen og Mer → Konto og personvern (`settingsTab` i `js/render.js`) sier at skriften ligger sammen med appen. Lastes den fra et annet nettsted, endre begge tekstene.
- **Størrelser og avstander:** endre `--text-*`, `--space-*` og `--radius-*`.
- **Bredden på nettbrett:** `--content-max` for oppgaveradene, og `grid-template-columns` i `.split.two` for venstre kolonne.
- **Etter en endring:** øk `?v=` i `index.html`, `personvern.html` og `ASSETS` i `sw.js`, og `CACHE` i `sw.js`, kjør `npm test`, og se på Oppgaver hos barnet og forelderen på 390 x 844 og 768 x 1024.

## Tester

`js/render.test.js` sjekker at avkrysningen har riktig navn og `aria-pressed`, at den fullførte raden har klassen `checked`, at bare én oppgave er «Neste», at avkrysningen og detaljknappen er to knapper, at innsendt har haken uten knapp, tomme uker, «Denne uken» med det som gjenstår først, at logoene har navn eller er pynt, og at verken logoene eller fuglen er knapper. `scripts/build-site.test.mjs` sjekker at merkefargene, skriften, `theme-color` og manifestet har verdiene i denne filen, at logoene kommer med når siden publiseres, og at service workeren lagrer dem.
