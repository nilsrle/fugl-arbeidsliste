# Regler for Fugls oppgaver

Dette er reglene appen følger. Brukerforklaringen står også i README.

## Ukeplan

Ankerdatoen er fredag 27. november 2026. Fugl er hos Mamma og Nils fra den fredagen til og med fredagen etter, og så annenhver uke:

- 27. november–4. desember 2026 (denne uken, allerede i gang)
- borte 5.–10. desember (uken mellom 4. og 11. desember)
- 11.–18. desember
- 25. desember–1. januar 2027

Hver neste aktive uke starter 14 dager etter den forrige. Listen, «Fullfør uke» og påminnelsen følger den aktive uken hun er i.

## Uken stenges

Fugl trykker **Fullfør uke** når hun vil sende inn. Knappen virker så snart minst én oppgave er huket av. Den krever ikke at alt er gjort. Før det står det «Huk av det du har gjort» på knappen.

Da skjer dette:

1. Oppgaver hun har huket av, settes til «venter på godkjenning».
2. Oppgaver hun ikke har huket av, settes til «ikke gjort» og gir 0 kr.
3. Uken er stengt. Neste periode får en ny liste fra oppgavekatalogen. Ingenting kopieres videre.

Tar perioden slutt uten at hun har trykket knappen, stenges uken av seg selv. Åpne oppgaver, også de hun har huket av men ikke sendt inn, gir 0 kr.

## Godkjenning

En forelder godkjenner det som venter. Da skrives beløpet, og eventuell uke-bonus, som en utbetaling. Den som skal betale, varsles. Fugl varsles om at det ble godkjent.

Sender forelderen tilbake mens uken fortsatt pågår, åpnes bare de valgte oppgavene. Hun kan rette dem og sende inn på nytt. Beskjeden er én konkret tekst.

Sender forelderen tilbake etter at uken er over, blir oppgavene «ikke gjort». De gir ingen penger og flyttes ikke.

## Penger

- Hver oppgave har sitt eget kronebeløp.
- Bare godkjente oppgaver teller.
- Bonus gis én gang i uken når antallet godkjente oppgaver når grensen foreldrene har satt. Standard er 50 kr ved 3 oppgaver.
- Det er ingen pengebonus for uker på rad.
- Beløp på noe som er sendt inn, godkjent eller stengt, endres ikke om katalogen endres etterpå.

## Uker på rad

Tallet er hvor mange perioder på rad hele den ukens liste ble sendt inn innen periodens sluttdato og senere godkjent. En uke med minst én «ikke gjort» bryter rekken. Rekken gir ikke penger.

Valggrupper må være valgt i det antallet foreldrene satte, og de valgte oppgavene må være godkjent, for at uken skal være hel.

## Hva Fugl ser

Startsiden har toppen med ikon, «Hei, Fugl» og fuglen, deretter ukesbanneret og gjøremålene. Fanene Oppgaver og Meg ligger fast nederst. Streak, opptjent beløp, antrekk, forklaringer og påminnelse ligger under Meg. Trykk på fugleikonet sier «Du er en fugl!».

## Redigering

Foreldre kan legge til, gi nytt navn, slette og flytte oppgaver med noen få trykk. Endringen lagres når de trykker Lagre, og bare hvis Supabase bekrefter raden.

Appen viser hvem som er innlogget, og om rollen er Forelder eller Fugl. Uten innlogging står det at dette er prøvemodus, og at ingenting skrives til Supabase. Et beløp må være et helt tall. «80 kr» leses som 80. «80,5» lagres ikke. Blir lagringen avvist, vises feilen, og beløpet på skjermen går tilbake til det som faktisk er lagret. Den vanlige årsaken er at Google-e-posten ikke ligger i familielisten, at e-posten ikke er bekreftet, eller at rollen ikke er forelder.

- Åpen, ikke innsendt oppgave oppdateres med en gang.
- Innsendt, godkjent eller stengt oppgave beholdes som den var.
- En ny uke bygges når den starter, fra katalogen slik den er da.
- Slettes en oppgave, forsvinner den fra åpne uker. Det som allerede er sendt inn, blir liggende til en forelder har tatt stilling til det.
- «En gang til» lager en egen kopi. To oppgaver med samme navn vises som (1/2) og (2/2), og hver kan godkjennes for seg.
- Når uken er sendt inn, fryses kravene. En ny oppgave etterpå gjelder neste åpne uke, ikke streaken for uken som venter på godkjenning.

## Hverdagsplikter

Egen liste. Ingen lønn. Teller ikke på Fullfør uke og ikke i uker på rad. Avhuking gjelder den dagen.
