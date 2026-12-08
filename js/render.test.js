import assert from "node:assert/strict";
import test from "node:test";
import { addDays, approveMission, approvePending, blankState as freshState, childrenOf, counterMission, instanceSort, materialize, proposeMission, rejectMission, setGoal, submitWeek, toggleDuty, toggleInstance, withdrawMission } from "./logic.js";
import { HISTORY_SHOWN, escapeHtml, renderApp } from "./render.js";

// Testene bruker en fast, oppdiktet ukeplan, så datoene i testene ikke avhenger av når de kjøres.
// Prøvemodus starter i dag med én uke om gangen (DEMO-01).
const TEST_PLAN = { anchorDate: "2026-11-27", cycleDays: 14, stayDays: 7 };
const blankState = () => {
  const state = freshState();
  state.children = state.children.map((child) => ({ ...child, ...TEST_PLAN }));
  return state;
};

// Fritekst fra databasen kan inneholde hva som helst en forelder eller et barn har skrevet.
// Alt skal vises som tekst, aldri som HTML (TEST-01). EVIL prøver å bryte ut av både tekst og attributter.
const EVIL = `"><img src=x onerror=alert(1)>'<script>alert(2)</script>`;
const DAY = "2026-12-15";

function evilState() {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const period = Object.values(state.periods).find((item) => item.start <= DAY && item.end >= DAY);
  const week = state.instances.filter((item) => item.periodId === period.id);
  toggleInstance(state, week[0].id);
  toggleInstance(state, week[1].id);
  assert.equal(submitWeek(state, period.id, DAY).ok, true);
  assert.equal(approvePending(state, period.id, DAY, `${DAY}T18:00:00Z`, "Takk").ok, true);
  // Én oppgave venter på godkjenning, med punkter og en beskjed fra forrige gang.
  Object.assign(week[2], { status: "pending", checked: true, submittedOn: DAY });
  const proposed = proposeMission(state, "fugl", { title: "Rydd boden", problem: "Rotete", solution: "Sortere", priceKr: 50 });
  assert.equal(proposed.ok, true);

  state.familyName = EVIL;
  for (const child of childrenOf(state)) Object.assign(child, { name: EVIL, ntfyTopic: EVIL });
  for (const adult of state.adults) Object.assign(adult, { name: EVIL, ntfyTopic: EVIL });
  for (const chore of state.chores) {
    Object.assign(chore, { title: EVIL, instructions: EVIL, doneCriteria: [EVIL], instructionImage: "javascript:alert(3)" });
  }
  state.chores[0].choiceGroup = EVIL;
  for (const duty of state.duties) duty.title = EVIL;
  for (const instance of state.instances) {
    Object.assign(instance, {
      title: EVIL,
      instructions: EVIL,
      doneCriteria: [EVIL],
      criteriaDone: [EVIL],
      reviewNote: EVIL,
      instructionImage: "javascript:alert(3)",
    });
  }
  for (const payout of state.payouts) {
    payout.thanks = EVIL;
    payout.detail = payout.detail.map((item) => ({ ...item, title: EVIL }));
  }
  for (const mission of state.missions) Object.assign(mission, { title: EVIL, problem: EVIL, solution: EVIL, parentNote: EVIL });
  state.allowedEmails = [{ email: EVIL, role: "parent", displayName: EVIL, childId: null }];
  assert.equal(setGoal(state, "fugl", { title: "Sykkel", targetKr: 500 }, `${DAY}T08:00:00Z`).ok, true);
  state.goals[0].title = EVIL;
  period.feedback = EVIL;
  return { state, period, week };
}

function viewModel(state, overrides = {}) {
  return {
    mode: "cloud",
    role: "parent",
    today: DAY,
    state,
    child: childrenOf(state)[0],
    children: childrenOf(state),
    tab: "oppgaver",
    screen: null,
    notice: EVIL,
    error: EVIL,
    dbWarning: EVIL,
    reminderRanAt: EVIL,
    celebrate: null,
    preview: false,
    expandedId: null,
    reorder: false,
    helpOpen: new Set(),
    authView: "app",
    email: EVIL,
    memberName: EVIL,
    codeSent: true,
    pendingEmail: EVIL,
    missionDraft: { title: EVIL, problem: EVIL, solution: EVIL, priceKr: EVIL },
    install: { standalone: false, canPrompt: false, apple: true },
    ...overrides,
  };
}

// Bryter teksten ut av et attributt eller blir HTML, står <img src=x eller <script rått i svaret.
function assertSafe(html, label) {
  assert.ok(!html.includes("<img src=x"), `${label}: <img> fra teksten ble HTML`);
  assert.ok(!html.includes("<script"), `${label}: <script> fra teksten ble HTML`);
  assert.ok(!/(src|href)="\s*javascript:/i.test(html), `${label}: javascript:-adresse i src eller href`);
}

test("escapeHtml gjør alle de fem tegnene om til tekst", () => {
  assert.equal(escapeHtml(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
  assert.equal(escapeHtml(null), "");
  assert.equal(escapeHtml(0), "0");
});

test("fritekst blir tekst på alle skjermene til barnet", () => {
  const { state, week } = evilState();
  for (const tab of ["oppgaver", "oppdrag", "meg"]) {
    const html = renderApp(viewModel(state, { role: "child", tab, expandedId: week[3].id }));
    assertSafe(html, `barn, ${tab}`);
    assert.ok(html.includes(escapeHtml(EVIL)), `barn, ${tab}: teksten vises`);
    if (tab === "meg") assert.ok(html.includes("Det jeg har fått til") && html.includes(`«${escapeHtml(EVIL)}»`), "takken står i historikken");
  }
  const celebrate = renderApp(viewModel(state, { role: "child", celebrate: { title: EVIL, text: EVIL, quote: EVIL } }));
  assertSafe(celebrate, "feiringen");
});

test("fritekst blir tekst på alle skjermene til forelderen", () => {
  const { state } = evilState();
  for (const tab of ["oppgaver", "godkjenning", "penger", "uker", "mer"]) {
    const html = renderApp(viewModel(state, { tab, helpOpen: new Set(["week-rules", "bonus", "streak"]) }));
    assertSafe(html, `forelder, ${tab}`);
    assert.ok(html.includes(escapeHtml(EVIL)), `forelder, ${tab}: teksten vises`);
  }
  const [chore] = state.chores;
  for (const screen of [
    { type: "chore", chore },
    { type: "duty", duty: state.duties[0] },
    { type: "child", child: childrenOf(state)[0] },
  ]) {
    assertSafe(renderApp(viewModel(state, { screen })), `skjema ${screen.type}`);
  }
  assertSafe(renderApp(viewModel(state, { preview: true })), "forhåndsvisning");
});

test("«Å betale» har «Kopier beløp» og «Åpne Vipps» og viser hvor lenge en utbetaling har ventet", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const period = Object.values(state.periods).find((item) => item.start <= DAY && item.end >= DAY);
  const week = state.instances.filter((item) => item.periodId === period.id);
  toggleInstance(state, week[0].id);
  submitWeek(state, period.id, DAY);
  approvePending(state, period.id, DAY, "2026-12-10T12:00:00Z");
  const html = renderApp(viewModel(state, { tab: "godkjenning", notice: "", error: "", dbWarning: "" }));
  const kr = state.payouts[0].amountKr;
  assert.ok(html.includes(`data-action="copy-amount" data-amount="${kr}"`));
  assert.ok(html.includes(`data-action="open-vipps" data-amount="${kr}"`));
  assert.ok(html.includes("Ubetalt i 5 dager"));
  const next = renderApp(viewModel(state, { tab: "godkjenning", today: "2026-12-11", notice: "", error: "", dbWarning: "" }));
  assert.ok(next.includes("Ubetalt i 1 dag<"));
  const fresh = renderApp(viewModel(state, { tab: "godkjenning", today: "2026-12-10", notice: "", error: "", dbWarning: "" }));
  assert.ok(!fresh.includes("Ubetalt i"));
});

test("foreldrene kan laste ned og se hva appen lagrer, og barnet ser hva appen vet", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const parent = renderApp(viewModel(state, { tab: "mer", notice: "", error: "", dbWarning: "" }));
  assert.ok(parent.includes('data-action="export-data"'));
  assert.ok(parent.includes('data-action="export-payouts"'));
  assert.ok(parent.includes("Hva appen lagrer"));
  const child = renderApp(viewModel(state, { role: "child", tab: "meg", notice: "", error: "", dbWarning: "" }));
  assert.ok(child.includes("Dette vet appen om meg"));
  assert.ok(!child.includes('data-action="export-data"'));
});

test("foreldrene ser under Varsler når påminnelsen kjørte sist (OPS-03)", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const quiet = { tab: "mer", notice: "", error: "", dbWarning: "" };
  const ran = renderApp(viewModel(state, { ...quiet, reminderRanAt: "2026-12-05T13:08:00Z" }));
  assert.ok(ran.includes("Påminnelsen kjørte sist 5. desember kl. 14.08."));
  for (const unknown of [null, "", "tull"]) {
    assert.ok(!renderApp(viewModel(state, { ...quiet, reminderRanAt: unknown })).includes("Påminnelsen kjørte sist"));
  }
});

test("innlogging og avvist konto viser e-post og feil som tekst", () => {
  const { state } = evilState();
  assertSafe(renderApp(viewModel(state, { authView: "login" })), "innlogging");
  assertSafe(renderApp(viewModel(state, { authView: "denied" })), "avvist");
  assertSafe(renderApp(viewModel(state, { mode: "local", role: "child" })), "prøvemodus");
});

test("barnet lager et sparemål på Meg og ser fremdriften, og forelderen ser det under Penger", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const quiet = { notice: "", error: "", dbWarning: "" };
  const empty = renderApp(viewModel(state, { role: "child", tab: "meg", ...quiet }));
  assert.ok(empty.includes('data-form="set-goal"') && empty.includes("Lag sparemål"));
  assert.ok(!renderApp(viewModel(state, { tab: "penger", ...quiet })).includes("Sparemål:"));

  setGoal(state, "fugl", { title: "Sykkel", targetKr: 500 }, "2026-12-01T08:00:00Z");
  state.payouts.push({ id: "p-1", childId: "fugl", periodId: "x", amountKr: 120, bonusKr: 0, choreKr: 120, payer: "nils", detail: [], paid: false, createdAt: "2026-12-10T08:00:00Z" });
  const child = renderApp(viewModel(state, { role: "child", tab: "meg", ...quiet }));
  assert.ok(child.includes("<h3>Sykkel</h3>"));
  assert.ok(child.includes('<progress max="500" value="120"'));
  assert.ok(child.includes("380 kr igjen"));
  assert.ok(child.includes("Endre målet") && child.includes('data-action="end-goal"'));
  assert.ok(!child.includes("Lag et nytt mål"));
  const parent = renderApp(viewModel(state, { tab: "penger", ...quiet }));
  assert.ok(parent.includes("Sparemål: Sykkel"));
  assert.ok(!parent.includes('data-form="set-goal"'));

  state.payouts[0].amountKr = 600;
  const reached = renderApp(viewModel(state, { role: "child", tab: "meg", ...quiet }));
  assert.ok(reached.includes("Nådd!"));
  assert.ok(reached.includes('<progress max="500" value="500"'));
  assert.ok(reached.includes('data-action="end-goal" data-reached="1"'));
  // I forhåndsvisningen kan forelderen se, men ikke endre.
  const preview = renderApp(viewModel(state, { role: "parent", preview: true, tab: "meg", ...quiet }));
  assert.ok(/data-action="end-goal" data-reached="1" disabled/.test(preview));
});

test("koder, nye familier og bytte av familie viser navn og koder som tekst", () => {
  const { state } = evilState();
  const extra = {
    codeLogin: true,
    codeOpen: true,
    openFamilies: true,
    families: [{ id: EVIL, name: EVIL, role: "parent" }, { id: "f-2", name: EVIL, role: "child" }],
    familyId: EVIL,
    joinCode: { code: EVIL, role: "child", label: EVIL, until: EVIL },
    codeMembers: [{ userId: EVIL, childId: "fugl", since: "2026-12-05" }],
  };
  assertSafe(renderApp(viewModel(state, { authView: "login", ...extra })), "innlogging med kode");
  assertSafe(renderApp(viewModel(state, { authView: "denied", ...extra })), "avvist med kode");
  assertSafe(renderApp(viewModel(state, { tab: "mer", ...extra })), "Mer med koder");
  assertSafe(renderApp(viewModel(state, { role: "child", tab: "meg", ...extra })), "Meg med familier");
});

test("barnet logger inn med kode, og foreldrene lager koder og ser telefonene", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const quiet = { notice: "", error: "", dbWarning: "", email: "nils@example.com", codeSent: false, pendingEmail: "", missionDraft: null };

  // Innloggingen viser koden bare når config.js har codeLogin: true.
  assert.ok(!renderApp(viewModel(state, { authView: "login", ...quiet })).includes('data-form="join-code"'));
  const login = renderApp(viewModel(state, { authView: "login", codeLogin: true, ...quiet }));
  assert.ok(login.includes("Har du fått en kode av en voksen?") && login.includes('data-form="join-code"'));

  // Den som ikke er med i en familie, kan bruke en kode, og opprette en familie når det er åpnet.
  const denied = renderApp(viewModel(state, { authView: "denied", ...quiet }));
  assert.ok(denied.includes('data-form="join-code"'));
  assert.ok(!denied.includes('data-form="create-family"'));
  assert.ok(renderApp(viewModel(state, { authView: "denied", openFamilies: true, ...quiet })).includes('data-form="create-family"'));
  const phone = renderApp(viewModel(state, { authView: "denied", openFamilies: true, anonymous: true, ...quiet, email: "" }));
  assert.ok(phone.includes("Innlogget med kode"));
  assert.ok(!phone.includes('data-form="create-family"'), "En telefon uten e-post kan ikke opprette en familie");

  // Forelderen lager en kode for et barn eller en voksen, og ser telefonene som er med.
  const mer = renderApp(viewModel(state, {
    tab: "mer",
    ...quiet,
    codeLogin: true,
    joinCode: { code: "ABCDE-12345", role: "child", label: "Fugl", until: "18:15" },
    codeMembers: [{ userId: "u-1", childId: "fugl", since: "2026-12-05" }],
  }));
  assert.ok(mer.includes('data-form="make-code"') && mer.includes('<option value="parent">En voksen</option>'));
  assert.ok(mer.includes(">ABCDE-12345<") && mer.includes("Gjelder til kl. 18:15"));
  assert.ok(mer.includes("telefonen til Fugl"));
  assert.ok(mer.includes('data-action="remove-code-member" data-user="u-1"') && mer.includes("Med siden 5. desember 2026"));
  assert.ok(mer.includes("Bli med i en annen familie med kode"));
  assert.ok(!mer.includes('data-form="switch-family"'), "Valget vises bare for den som er med i flere familier");
  assert.ok(!mer.includes("Opprett en ny familie"));
  assert.ok(renderApp(viewModel(state, { tab: "mer", ...quiet, openFamilies: true })).includes("Opprett en ny familie"));
  const adultCode = renderApp(viewModel(state, { tab: "mer", ...quiet, joinCode: { code: "ABCDE-12345", role: "parent", label: "en voksen", until: "18:15" } }));
  assert.ok(adultCode.includes("Den voksne logger inn med e-post eller Google"));
  // SEC-11: en kode for en voksen har en advarsel. En kode for et barn har det ikke.
  assert.ok(adultCode.includes("Den som skriver koden, blir forelder"));
  const childCode = renderApp(viewModel(state, { tab: "mer", ...quiet, joinCode: { code: "ABCDE-12345", role: "child", label: "Fugl", until: "18:15" } }));
  assert.ok(!childCode.includes("Den som skriver koden, blir forelder"));

  // Den som er med i flere familier, bytter på Mer eller Meg.
  const families = [{ id: "f-1", name: "Familie", role: "parent" }, { id: "f-2", name: "Berg", role: "child" }];
  const switcher = renderApp(viewModel(state, { tab: "mer", ...quiet, families, familyId: "f-1" }));
  assert.ok(switcher.includes('data-form="switch-family"'));
  assert.ok(switcher.includes('<option value="f-1" selected>Familie · forelder</option>'));
  assert.ok(switcher.includes('<option value="f-2" >Berg · barn</option>'));
  const child = renderApp(viewModel(state, { role: "child", tab: "meg", ...quiet, families, familyId: "f-2", anonymous: true, email: "" }));
  assert.ok(child.includes('data-form="switch-family"'));
  assert.ok(child.includes("Innlogget med kode · Fugl"));
  const preview = renderApp(viewModel(state, { role: "parent", preview: true, tab: "meg", ...quiet, families, familyId: "f-1" }));
  assert.ok(!preview.includes('data-form="switch-family"') && !preview.includes('data-form="join-code"'));
});

test("invitasjoner, sletting og innloggingen viser navn som tekst", () => {
  const { state } = evilState();
  const invites = [{ familyId: EVIL, familyName: EVIL, role: "child", childName: EVIL }, { familyId: "f-2", familyName: EVIL, role: "parent", childName: "" }];
  assertSafe(renderApp(viewModel(state, { invites })), "invitasjon i appen");
  assertSafe(renderApp(viewModel(state, { authView: "denied", invites })), "invitasjon uten familie");
  const deletedFamilies = [{ familyId: EVIL, familyName: EVIL, deletedBy: EVIL, purgeDay: "2026-12-12" }];
  assertSafe(renderApp(viewModel(state, { deletedFamilies })), "slettet familie i appen");
  assertSafe(renderApp(viewModel(state, { authView: "denied", deletedFamilies })), "slettet familie uten familie");
  const child = childrenOf(state)[0];
  assertSafe(renderApp(viewModel(state, { tab: "mer", screen: { type: "child", child } })), "slett barnet");
  assertSafe(renderApp(viewModel(state, { tab: "mer" })), "slett familien");
});

test("den som er invitert, svarer ja eller nei, og ingen blir med av seg selv", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const quiet = { notice: "", error: "", dbWarning: "", email: "nils@example.com", codeSent: false, pendingEmail: "", missionDraft: null };
  const invites = [{ familyId: "f-2", familyName: "Berg", role: "child", childName: "Ola" }, { familyId: "f-3", familyName: "Dal", role: "parent", childName: "" }];
  const denied = renderApp(viewModel(state, { authView: "denied", ...quiet, invites }));
  assert.ok(denied.includes("<h2>Invitasjoner</h2>"));
  assert.ok(denied.includes("<strong>Berg</strong> vil ha deg med som Ola."));
  assert.ok(denied.includes("<strong>Dal</strong> vil ha deg med som forelder."));
  assert.ok(denied.includes('data-action="accept-invite" data-family="f-2" data-name="Berg"'));
  assert.ok(denied.includes('data-action="decline-invite" data-family="f-3" data-name="Dal"'));
  const app = renderApp(viewModel(state, { ...quiet, invites: invites.slice(0, 1) }));
  assert.ok(app.includes("<h2>Invitasjon</h2>") && app.includes('data-action="accept-invite"'));
  assert.ok(!renderApp(viewModel(state, { ...quiet })).includes('data-action="accept-invite"'));
  assert.ok(!renderApp(viewModel(state, { ...quiet, invites, preview: true, role: "parent" })).includes('data-action="accept-invite"'), "Ikke i forhåndsvisningen");
  assert.ok(!renderApp(viewModel(state, { ...quiet, invites, mode: "local" })).includes('data-action="accept-invite"'), "Ikke i prøvemodus");
});

test("en forelder sletter et barn eller hele familien, kan angre i sju dager, og innloggingen sier hva appen er", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const quiet = { notice: "", error: "", dbWarning: "", email: "nils@example.com", codeSent: false, pendingEmail: "", missionDraft: null };
  const [only] = childrenOf(state);
  const alone = renderApp(viewModel(state, { ...quiet, tab: "mer", screen: { type: "child", child: only } }));
  assert.ok(!alone.includes('data-action="delete-child"'));
  assert.ok(alone.includes("Det siste barnet kan ikke slettes alene"));
  const two = [only, { ...only, id: "ola", name: "Ola" }];
  const many = renderApp(viewModel(state, { ...quiet, tab: "mer", children: two, screen: { type: "child", child: two[1] } }));
  assert.ok(many.includes('data-action="delete-child" data-id="ola"') && many.includes("Slett Ola for godt"));
  const newChild = renderApp(viewModel(state, { ...quiet, tab: "mer", children: two, screen: { type: "child", child: null } }));
  assert.ok(!newChild.includes('data-action="delete-child"'), "Et nytt barn har ingenting å slette");

  const mer = renderApp(viewModel(state, { ...quiet, tab: "mer" }));
  assert.ok(mer.includes('data-form="delete-family"') && mer.includes("Skriv «Familie» for å slette familien"));
  assert.ok(mer.includes('href="./personvern.html"'));
  assert.ok(!renderApp(viewModel(state, { ...quiet, tab: "mer", mode: "local" })).includes('data-form="delete-family"'), "Prøvemodus har ingen familie i skyen");

  assert.ok(mer.includes("En forelder i familien kan angre i sju dager") && mer.includes(">Slett familien</button>"));

  const deletedFamilies = [{ familyId: "f-2", familyName: "Berg", deletedBy: "Sol", purgeDay: "2026-12-12" }];
  const deleted = renderApp(viewModel(state, { ...quiet, authView: "denied", deletedFamilies }));
  assert.ok(deleted.includes("<h1>Familien er slettet</h1>") && deleted.includes("<h2>Slettet familie</h2>"));
  assert.ok(deleted.includes("<strong>Berg</strong> er slettet av Sol. Alt slettes for godt 12. desember."));
  assert.ok(deleted.includes('data-action="restore-family" data-family="f-2" data-name="Berg"'));
  const nameless = renderApp(viewModel(state, { ...quiet, deletedFamilies: [{ familyId: "f-3", familyName: "", deletedBy: "", purgeDay: "" }] }));
  assert.ok(nameless.includes("<strong>Familien</strong> er slettet. Alt slettes for godt om sju dager."), "Uten navn og dato");
  assert.ok(!renderApp(viewModel(state, { ...quiet, deletedFamilies, mode: "local" })).includes('data-action="restore-family"'), "Ikke i prøvemodus");
  assert.ok(!renderApp(viewModel(state, { ...quiet, deletedFamilies, preview: true, role: "parent" })).includes('data-action="restore-family"'), "Ikke i forhåndsvisningen");

  const login = renderApp(viewModel(state, { ...quiet, authView: "login" }));
  assert.ok(login.includes("Oppgaver hjemme som blir til lommepenger."));
  assert.ok(login.includes('href="./personvern.html"'));
});

// Designprofilen (1.17.0): oppgaveraden er referansen. Se docs/designprofil.md.
function rowOf(html, id) {
  return html.split("<article").find((part) => part.includes(`data-id="${id}"`)) || "";
}

test("barnet ser hva som er neste, hva som er huket av og hva som er sendt inn", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const period = Object.values(state.periods).find((item) => item.start <= DAY && item.end >= DAY);
  const open = state.instances.filter((item) => item.periodId === period.id && item.status === "open").sort(instanceSort);
  toggleInstance(state, open[0].id);
  state.duties = [{ id: "seng", title: "Re opp sengen", childId: "fugl", position: 0, active: true }];
  toggleDuty(state, "seng", DAY, "fugl");
  const quiet = { notice: "", error: "", dbWarning: "", missionDraft: null };
  const html = renderApp(viewModel(state, { ...quiet, role: "child" }));

  const done = rowOf(html, open[0].id);
  assert.match(done, /class="chore row-item open checked/, "Raden er grønn");
  assert.match(done, /aria-pressed="true"/);
  assert.ok(done.includes(`aria-label="Ferdig: ${open[0].title}"`), "Skjermleseren hører at den er ferdig");
  const next = rowOf(html, open[1].id);
  assert.match(next, /aria-pressed="false"/);
  assert.ok(next.includes(`aria-label="Ikke ferdig: ${open[1].title}"`));
  assert.ok(next.includes('<span class="next-tag">Neste</span>'), "Den første som ikke er huket av, er neste");
  assert.equal(html.split('class="next-tag"').length - 1, 1, "Bare én er neste");
  // Avkrysningen og detaljene er to knapper ved siden av hverandre.
  assert.match(next, /data-action="toggle"[\s\S]*<\/button>\s*<button class="row-main" type="button" data-action="expand"/);
  assert.ok(html.includes('<article class="duty done">'), "En fullført plikt er grønn");
  assert.ok(!renderApp(viewModel(state, { ...quiet, role: "child", reorder: true })).includes('class="next-tag"'), "Ingen «Neste» mens rekkefølgen endres");

  // På nettbrett står uken til venstre og listen til høyre. På mobil er det samme rekkefølge.
  assert.ok(html.includes('<div class="split two">'));
  assert.ok(html.indexOf('class="split-side"') < html.indexOf("<progress") && html.indexOf("<progress") < html.indexOf('class="split-main"'));

  assert.equal(submitWeek(state, period.id, DAY).ok, true);
  const sent = renderApp(viewModel(state, { ...quiet, role: "child" }));
  const sentRow = rowOf(sent, open[0].id);
  assert.ok(sentRow.includes('<span class="check is-static" aria-hidden="true">') && !sentRow.includes('data-action="toggle"'), "Innsendt har haken, men ikke som knapp");
  assert.ok(sentRow.includes('<span class="pill wait">Venter</span>'), "Merkelappen sier det med ord");
});

test("tom uke gir en tom tilstand hos barnet og forelderen", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const period = Object.values(state.periods).find((item) => item.start <= DAY && item.end >= DAY);
  state.instances = state.instances.filter((item) => item.periodId !== period.id);
  state.chores = [];
  const quiet = { notice: "", error: "", dbWarning: "", missionDraft: null };
  assert.ok(renderApp(viewModel(state, { ...quiet, role: "child" })).includes("<strong>Ingen oppgaver denne uken</strong>"));
  assert.ok(renderApp(viewModel(state, { ...quiet })).includes('<p class="empty">Ingen oppgaver denne uken.</p>'));
});

test("forelderen ser «Denne uken» med det som gjenstår først", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const period = Object.values(state.periods).find((item) => item.start <= DAY && item.end >= DAY);
  const open = state.instances.filter((item) => item.periodId === period.id && item.status === "open").sort(instanceSort);
  toggleInstance(state, open[0].id);
  const quiet = { notice: "", error: "", dbWarning: "", missionDraft: null };
  const html = renderApp(viewModel(state, { ...quiet }));
  assert.ok(html.includes("<h3>Denne uken</h3>"));
  const left = open.length - 1;
  assert.ok(html.includes(`<p class="week-left">${left} oppgaver gjenstår</p>`));
  assert.ok(html.includes(`<span class="tiny">1 av ${open.length} gjort</span>`));
  const items = html.split('<li class="week-item').slice(1);
  assert.equal(items.length, open.length);
  assert.ok(items.slice(0, left).every((item) => item.includes('<span class="week-status">Gjenstår</span>')), "Det som gjenstår, står først");
  assert.ok(items[left].startsWith(' done"') && items[left].includes(">Huket av<") && items[left].includes(open[0].title));
  assert.ok(html.indexOf("Denne uken") < html.indexOf('data-form="add-chore"'), "Oversikten står før katalogen");
  for (const tab of ["godkjenning", "penger", "uker", "mer"]) {
    assert.ok(!renderApp(viewModel(state, { ...quiet, tab })).includes("<h3>Denne uken</h3>"), `Ikke under ${tab}`);
  }
});

test("logoene og fuglen er bilder, ikke knapper, og ingen sier «Du er en fugl!»", () => {
  const state = materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const quiet = { notice: "", error: "", dbWarning: "", missionDraft: null, codeSent: false, pendingEmail: "" };
  const login = renderApp(viewModel(state, { ...quiet, authView: "login" }));
  assert.ok(login.includes('<img class="login-logo" src="./icons/logo-staende.png" alt=""'), "Navnet står i overskriften, så logoen er pynt");
  assert.ok(login.includes('<h1 class="sr">KryssAv</h1>'));
  const parent = renderApp(viewModel(state, { ...quiet }));
  assert.ok(parent.includes('<img class="logo-wide" src="./icons/logo-liggende.png" alt="KryssAv"'), "Appens navn står bare i logoen");
  assert.ok(parent.includes("<h1>Familie</h1>"));
  const child = renderApp(viewModel(state, { ...quiet, role: "child" }));
  assert.ok(!child.includes("logo-"), "Barnet har fuglen ved hilsenen, ikke en logo i tillegg");
  assert.ok(child.includes('<svg class="bird calm" viewBox="0 0 220 200" aria-hidden="true">'), "Fuglen i toppen er pynt");
  for (const html of [login, parent, child]) {
    assert.ok(!html.includes("Du er en fugl"));
    assert.ok(!html.includes("bird-hello"));
    assert.ok(!html.includes("bird-hit"));
  }
});

test("fanen heter Oppdrag, og inni ser barnet «arbeidsoppgave», «forslag» og «ny pris», ikke «oppdrag», «anbud» og «motbud»", () => {
  const fresh = () => materialize({ ...blankState(), familyId: "f-1", familyName: "Familie" }, DAY);
  const quiet = { role: "child", notice: "", error: "", dbWarning: "", missionDraft: null };
  // Bare teksten barnet ser, uten fanene nederst. Fanen heter Oppdrag, og koden sier «oppdrag» (data-tab og help).
  const visible = (html) => html.replace(/<nav class="dock[\s\S]*?<\/nav>/, " ").replace(/<[^>]*>/g, " ");
  const words = { test: (html) => /anbud|motbud|oppdrag/i.test(visible(html)) };
  const propose = (state, title) => proposeMission(state, "fugl", { title, problem: "Den er løs", solution: "Skru den fast", priceKr: 50 }).mission;

  // Før det første forslaget: skjemaet med eksemplene.
  const empty = renderApp(viewModel(fresh(), { ...quiet, tab: "oppdrag" }));
  assert.ok(empty.includes("Foreslå en arbeidsoppgave") && empty.includes("Send forslaget") && empty.includes("Hvor mange kroner vil du ha?"));
  assert.ok(/data-tab="oppdrag"[^>]*>Oppdrag</.test(empty), "Fanen heter Oppdrag");
  assert.ok(!words.test(empty), "Skjemaet sier ikke anbud");

  // Alle utfallene: venter, ny pris, nei, trukket og godkjent.
  const state = fresh();
  propose(state, "Knotten");
  const offered = propose(state, "Bilen");
  assert.equal(counterMission(state, offered.id, "40", "Bare utsiden.").ok, true);
  const refused = propose(state, "Gjerdet");
  assert.equal(rejectMission(state, refused.id, "Ikke nå.").ok, true);
  const pulled = propose(state, "Boden");
  assert.equal(withdrawMission(state, pulled.id).ok, true);
  const yes = propose(state, "Hylla");
  assert.equal(approveMission(state, yes.id, DAY).ok, true);
  const tab = renderApp(viewModel(state, { ...quiet, tab: "oppdrag" }));
  assert.ok(tab.includes(">Ny pris<"), "Merket for motbud heter Ny pris");
  assert.ok(tab.includes("En voksen vil gi deg <strong>40 kr</strong>. Vil du gjøre det for 40 kr?"));
  assert.ok(tab.includes("Arbeidsoppgavene dine") && tab.includes("En voksen ser på forslaget ditt.") && tab.includes("Du trakk tilbake forslaget."));
  assert.ok(tab.includes("Arbeidsoppgaven ligger i listen din under Oppgaver."));
  assert.ok(tab.includes("Svar fra en voksen:"));
  assert.ok(!words.test(tab), "Innholdet sier ikke oppdrag, anbud eller motbud");

  // Fem som venter: beskjeden i stedet for skjemaet.
  const full = fresh();
  for (const n of [1, 2, 3, 4, 5]) propose(full, `Jobb ${n}`);
  const fullTab = renderApp(viewModel(full, { ...quiet, tab: "oppdrag" }));
  assert.ok(fullTab.includes("Du har 5 forslag som venter på svar."));
  assert.ok(!words.test(fullTab));

  // «Dette vet appen om meg» på Meg, og raden i listen under Oppgaver.
  assert.ok(!words.test(renderApp(viewModel(state, { ...quiet, tab: "meg" }))), "Meg sier ikke oppdrag eller anbud");
  const list = renderApp(viewModel(state, { ...quiet, tab: "oppgaver" }));
  assert.ok(list.includes("Din arbeidsoppgave"), "Raden er merket Din arbeidsoppgave");
  assert.ok(!words.test(list), "Oppgaver sier ikke oppdrag");

  // Foreldrene beholder ordene sine under Godkjenn.
  const withBid = fresh();
  propose(withBid, "Knotten");
  const approve = renderApp(viewModel(withBid, { notice: "", error: "", dbWarning: "", tab: "godkjenning" }));
  assert.ok(approve.includes("Anbud fra") && approve.includes("Send motbud"));
});

// PERF-07 (1.20.0): bildet ligger bare på oppgaven i katalogen. Uken har ingen kopi, men viser bildet derfra.
test("uken viser bildet fra katalogen, og en gammel kopi bare når oppgaven er borte", () => {
  const PICTURE = "data:image/jpeg;base64,QUJD";
  const OLD = "data:image/jpeg;base64,R0FNTUVM";
  const state = blankState();
  state.chores[0].instructionImage = PICTURE;
  materialize(state, DAY);
  const period = Object.values(state.periods).find((item) => item.start <= DAY && item.end >= DAY);
  const item = state.instances.find((other) => other.periodId === period.id && other.choreId === state.chores[0].id);
  assert.equal(item.instructionImage, null, "uken har ingen kopi av bildet");
  const html = renderApp(viewModel(state, { role: "child", expandedId: item.id, notice: "", error: "", dbWarning: "" }));
  assert.ok(html.includes(PICTURE), "barnet ser bildet fra katalogen");

  // En uke fra før 1.20.0 har en kopi. Den vises bare når oppgaven ikke lenger står i katalogen.
  item.instructionImage = OLD;
  const shown = renderApp(viewModel(state, { role: "child", expandedId: item.id, notice: "", error: "", dbWarning: "" }));
  assert.ok(shown.includes(PICTURE) && !shown.includes(OLD), "katalogen går foran kopien");
  state.chores = state.chores.filter((chore) => chore.id !== item.choreId);
  const gone = renderApp(viewModel(state, { role: "child", expandedId: item.id, notice: "", error: "", dbWarning: "" }));
  assert.ok(gone.includes(OLD), "kopien vises når oppgaven er borte fra katalogen");
});

// PERF-10 (fra 1.20.0): Uker og utbetalingene viser de siste, og resten bak «Vis eldre».
function longHistory() {
  let state = blankState();
  let day = TEST_PLAN.anchorDate;
  for (let step = 0; step < 40; step += 1) {
    materialize(state, day);
    day = addDays(day, 7);
  }
  materialize(state, day);
  const child = childrenOf(state)[0];
  for (let index = 0; index < HISTORY_SHOWN + 3; index += 1) {
    state.payouts.push({ id: `u-${index}`, childId: child.id, periodId: null, amountKr: 10, bonusKr: 0, paid: true, paidAt: "2026-01-01T00:00:00Z", payer: null, detail: [], createdAt: `2026-01-${String(index + 1).padStart(2, "0")}T12:00:00Z` });
  }
  state.payouts.push({ id: "u-apen", childId: child.id, periodId: null, amountKr: 10, bonusKr: 0, paid: false, payer: null, detail: [], createdAt: "2025-06-01T12:00:00Z" });
  return { state, day };
}

test("fanen Uker viser de siste 12 ukene, og resten bak «Vis eldre uker»", () => {
  const { state, day } = longHistory();
  const quiet = { notice: "", error: "", dbWarning: "", today: day, tab: "uker" };
  const html = renderApp(viewModel(state, quiet));
  const total = Object.values(state.periods).filter((period) => period.start <= day).length;
  assert.ok(total > HISTORY_SHOWN, `${total} uker`);
  assert.equal((html.match(/<details>/g) || []).length, HISTORY_SHOWN);
  assert.match(html, new RegExp(`data-action="show-older" data-list="weeks">Vis eldre uker \\(${total - HISTORY_SHOWN}\\)`));
  const all = renderApp(viewModel(state, { ...quiet, showOlder: new Set(["weeks"]) }));
  assert.equal((all.match(/<details>/g) || []).length, total);
  assert.ok(!all.includes("Vis eldre uker"));
  assert.equal((all.match(/data-older-start="weeks"/g) || []).length, 1);
});

test("Penger viser alt som ikke er betalt, og de siste 12 som er betalt", () => {
  const { state, day } = longHistory();
  const quiet = { notice: "", error: "", dbWarning: "", today: day, tab: "penger" };
  const html = renderApp(viewModel(state, quiet));
  assert.ok(html.includes("Ikke betalt"), "den som ikke er betalt, er med selv om den er eldst");
  assert.equal((html.match(/>Betalt</g) || []).length, HISTORY_SHOWN);
  assert.match(html, /data-list="payouts">Vis eldre utbetalinger \(3\)/);
  const all = renderApp(viewModel(state, { ...quiet, showOlder: new Set(["payouts"]) }));
  assert.equal((all.match(/>Betalt</g) || []).length, HISTORY_SHOWN + 3);
  assert.ok(!all.includes("Vis eldre utbetalinger"));
  assert.match(all, /data-older-start="payouts"/);
});
