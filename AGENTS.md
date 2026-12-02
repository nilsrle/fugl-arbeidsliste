# For fremtidige agenter

Dette repoet er Fugls arbeidsliste. Brukergrensesnittet er norsk bokmål. Hold teksten kort og hverdagslig.

Fugl er barnet. Maskoten heter fuglen, aldri kylling. Husholdningen hun er hos annenhver uke er Mamma og Nils. Nils er stefar, så kall ham ikke pappa eller far. Den andre voksne heter Mamma, ikke mor eller moren.

Når du endrer oppførsel, oppdater i samme endring:

- `README.md`
- `docs/regler.md` hvis regelen endres
- `CHANGELOG.md`

Ikke innfør at uferdige oppgaver flyttes til neste uke. Uken stenges ved «Fullfør uke» eller når perioden er over, og neste uke starter på nytt. Ikke knytt penger til uker på rad. Den eneste bonusen er «X godkjente oppgaver i perioden».

Reglene som kan testes, ligger i `js/logic.js`. Kjør `node --test` etter endringer der. Fugls skriving i skyen går gjennom `child_action` i `supabase/schema.sql`, ikke gjennom å lagre hele tabellen. Ikke legg `service_role`- eller `sb_secret_`-nøkkelen i repoet. Feltet `supabaseAnonKey` i `js/config.js` er den offentlige nøkkelen, enten `sb_publishable_...` eller eldre anon-nøkkel, og skal være offentlig.

GitHub Pages serverer rotmappen. Ikke innfør et byggesystem uten å oppdatere workflow og README.
