import {
  answerOffer,
  approveMission,
  approvePending,
  cancelMission,
  childById,
  counterMission,
  childrenOf,
  choresFor,
  adultById,
  adultTopics,
  adultsOf,
  LIMITS,
  deleteChore,
  deleteDuty,
  duplicateChore,
  dutyDone,
  markPaid,
  materialize,
  occurrenceLabel,
  osloToday,
  payerName,
  periodForDate,
  pickChore,
  removeAdult,
  removeChild,
  planFor,
  endGoal,
  proposeMission,
  setGoal,
  validateGoal,
  rejectMission,
  reorderChore,
  reorderDuty,
  reorderInstances,
  sendBack,
  setChildReminder,
  setPayerOverride,
  submitWeek,
  toggleCriterion,
  toggleDuty,
  toggleInstance,
  unpickChore,
  updateFamily,
  updateSettings,
  upsertChild,
  upsertChore,
  upsertDuty,
  validateMission,
  withdrawMission,
  formatKr,
  formatRange,
  groupsOf,
  isAppleTouch,
} from "./logic.js";
import { publish } from "./notify.js";
import { authNeedsReload, changeFromPayload, createReloadQueue } from "./live.js";
import { renderApp } from "./render.js";
import { exportFamily, payoutsCsv, stateFromTables } from "./map.js";
import {
  OUTDATED_DATABASE,
  createClient,
  familyRole,
  isConfigured,
  loadLocal,
  loadTables,
  refreshRows,
  applySaved,
  selectAll,
  CLOUD_TABLES,
  missingChoreAmount,
  outdatedDatabase,
  approveCloud,
  sendBackCloud,
  codeLoginError,
  sendCodeError,
  verifyCodeError,
  databaseWarning,
  missingFunction,
  OUTDATED_CODES,
  notifyWarning,
  reminderWarning,
  schemaInfo,
  redirectUrl,
  saveCloud,
  saveLocal,
} from "./storage.js";

const root = document.querySelector("#app");
const ui = {
  tab: "oppgaver",
  screen: null,
  notice: "",
  dbWarning: "",
  // Når påminnelsen kjørte sist (OPS-03). Bare foreldrene ser det.
  reminderRanAt: null,
  error: "",
  celebrate: null,
  preview: false,
  // Oppgaven barnet har åpnet i listen, med punktene og «Slik gjør du det».
  expandedId: null,
  // Barnet flytter oppgavene opp og ned.
  reorder: false,
  // Forklaringene bak «?» som er åpne.
  helpOpen: new Set(),
  // Listene der forelderen har bedt om å se de eldre ukene og utbetalingene (PERF-10).
  showOlder: new Set(),
  roleLocal: localStorage.getItem("kryssav-rolle") || "child",
  // Barnet forelderen ser på, eller barnet som prøves i prøvemodus.
  childId: localStorage.getItem("kryssav-barn") || null,
  busy: false,
  authView: "loading",
  email: "",
  memberName: "",
  codeSent: false,
  pendingEmail: "",
  // Det barnet har skrevet i et forslag til oppdrag, så teksten ikke forsvinner hvis sendingen feiler.
  missionDraft: null,
  // Innlogget med kode, uten e-post (Anonymous Sign-Ins i Supabase).
  anonymous: false,
  // Om appen tar imot nye familier (app_settings), og for hvilken innlogging det ble lest.
  openFamilies: false,
  settingsUser: null,
  // Familiene kontoen er med i, når den er med i flere: [{ id, name, role }].
  families: [],
  // Koden forelderen nettopp laget, og telefonene som logget inn med kode.
  joinCode: null,
  codeMembers: [],
  // Feltet for koden på innloggingssiden er åpent.
  codeOpen: false,
  // Familier som har invitert e-posten, men som kontoen ikke har sagt ja til (SEC-06).
  invites: [],
  // Familier kontoen var forelder i, som er slettet de siste sju dagene og kan hentes tilbake (1.12.0).
  deletedFamilies: [],
};

let state = null;
let client = null;
let mode = "local";
// Medlemskapet i familien som er åpen. En konto kan være med i flere familier.
let member = null;
const FAMILY_KEY = "kryssav-familie";
// Det telefonen husker om familien etter en innlogging. Det fjernes ved utlogging, så den neste som logger
// inn på telefonen, ikke får den forrige familien, det forrige barnet eller hvilke utbetalinger som er sett
// (CODE-04). Prøvedataene (LOCAL_KEY) og valget i prøvemodus («kryssav-rolle») er ikke familiens og blir stående.
const SIGNED_IN_KEYS = [FAMILY_KEY, "kryssav-barn", "kryssav-sett-utbetaling"];

function forgetSignedIn() {
  for (const key of SIGNED_IN_KEYS) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Nettleseren kan nekte. Da blir verdien stående, som før.
    }
  }
  ui.childId = null;
  ui.showOlder.clear();
}
let session = null;
let quietUntil = 0;
// Familien lastes ikke på nytt mens appen lagrer, rett etter en lagring (quietUntil), mens et skjema
// er åpent, eller når noe er skrevet uten å være sendt. Da venter innlastingen her til det er trygt,
// i stedet for å bli forkastet (FUGL-04). Flere hendelser blir én innlasting. Se js/live.js.
const reloads = createReloadQueue({
  blocked: () => ui.busy || Date.now() < quietUntil || !!ui.screen || typing() || unsavedInput(),
  currentFamily: () => familyId(),
  // Fra 1.20.0 (PERF-08): en hendelse fra sanntid laster bare radene den gjelder. Medlemskapet, versjonen
  // og kontoene med kode lastes bare ved innlogging, når appen kommer tilbake fra bakgrunnen og når dagen er ny.
  reload: (work) => (work.session ? queueRefresh() : queueData(work)),
});
let celebrateTimer = null;
let baseline = null;
let bootstrapping = false;
let refreshLock = Promise.resolve();
let installPrompt = null;
// Dagen listen sist ble lastet fra databasen. En ny dag lastes på nytt, så en ny uke ikke bare finnes på denne skjermen.
let loadedDay = null;
let dayReloadAfter = 0;

function today() {
  const host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    const date = new URLSearchParams(location.search).get("dato");
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  }
  return osloToday();
}

function role() {
  if (mode === "local") return ui.roleLocal;
  return member?.role || null;
}

function familyId() {
  return member?.family_id || null;
}

// Radene fra databasen for familien som er åpen, slik de ble lest sist (fra 1.20.0, PERF-08). En hendelse
// fra sanntid oppdaterer bare radene den gjelder her, og state lages på nytt fra dem.
let cloudTables = null;

// Leser familien som er åpen på nytt. Med names bare de tabellene, for eksempel etter en handling hos
// barnet, som bare endrer ukene, oppgavene, pliktene, oppdragene og sparemålene.
async function reloadCloud(names = null) {
  const family = familyId();
  if (!names || !cloudTables || cloudTables.family?.id !== family) {
    cloudTables = await loadTables(client, family);
    return stateFromTables(cloudTables);
  }
  const results = await Promise.all(names.map((table) => selectAll(client, table, CLOUD_TABLES[table].order, family)));
  const next = { ...cloudTables };
  results.forEach((result, index) => {
    // Som i loadTables: mangler sparemålene (databasen er eldre enn 1.8.0), virker resten.
    if (result.error && names[index] === "goals" && outdatedDatabase(result.error)) result = { data: [], error: null };
    if (result.error) throw result.error;
    next[CLOUD_TABLES[names[index]].key] = result.data;
  });
  cloudTables = next;
  return stateFromTables(cloudTables);
}

// Det barnet kan endre med child_action, og det en vurdering endrer.
const CHILD_TABLES = ["chore_instances", "periods", "duty_checks", "missions", "goals"];
const REVIEW_TABLES = ["chore_instances", "periods", "payouts", "missions", "goals"];

// Familien som var åpen sist på denne enheten, ellers den første.
function pickMembership(rows) {
  const saved = localStorage.getItem(FAMILY_KEY);
  return rows.find((row) => row.family_id === saved) || rows[0] || null;
}

// Barnekontoen er alltid sitt eget barn. Ellers barnet som er valgt, eller det første.
function activeChild() {
  if (!state) return null;
  if (mode === "cloud" && role() === "child") return childById(state, member?.childId) || null;
  return childById(state, ui.childId) || childrenOf(state)[0] || null;
}

function viewModel() {
  return {
    mode,
    role: role(),
    today: today(),
    state,
    child: activeChild(),
    children: state ? childrenOf(state) : [],
    tab: ui.tab,
    screen: ui.screen,
    notice: ui.notice,
    error: ui.error,
    dbWarning: mode === "cloud" && role() === "parent" ? ui.dbWarning || "" : "",
    reminderRanAt: mode === "cloud" && role() === "parent" ? ui.reminderRanAt : null,
    celebrate: ui.celebrate,
    preview: ui.preview,
    expandedId: ui.expandedId,
    reorder: ui.reorder,
    helpOpen: ui.helpOpen,
    showOlder: ui.showOlder,
    authView: ui.authView,
    email: ui.email,
    memberName: ui.memberName,
    codeSent: ui.codeSent,
    pendingEmail: ui.pendingEmail,
    missionDraft: ui.missionDraft,
    codeLogin: window.KRYSSAV_CONFIG?.codeLogin === true,
    codeOpen: ui.codeOpen,
    anonymous: ui.anonymous,
    openFamilies: ui.openFamilies,
    families: ui.families,
    familyId: familyId(),
    joinCode: ui.joinCode,
    codeMembers: ui.codeMembers,
    invites: ui.invites,
    deletedFamilies: ui.deletedFamilies,
    install: {
      standalone: standalone(),
      canPrompt: !!installPrompt,
      apple: isAppleTouch(navigator.userAgent, navigator.maxTouchPoints || 0),
    },
  };
}

function standalone() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function render() {
  if (state && mode === "cloud" && loadedDay && loadedDay !== today() && Date.now() > dayReloadAfter) {
    dayReloadAfter = Date.now() + 30000;
    scheduleReload();
  }
  if (state) materialize(state, today());
  root.classList.toggle("child-tabs", ui.authView === "app" && !!state && (role() === "child" || ui.preview));
  const focus = focusKey();
  root.innerHTML = renderApp(viewModel());
  restoreFocus(focus);
  if (ui.celebrate) {
    const overlay = root.querySelector(".overlay");
    if (overlay && !overlay.contains(document.activeElement)) overlay.querySelector("[data-action='close-celebrate']")?.focus({ preventScroll: true });
    startConfetti();
  }
}

// Hele appen tegnes på nytt ved hver handling. Fokuset settes tilbake på samme knapp eller felt,
// så den som bruker tastatur, bryter eller skjermleser, ikke havner øverst på siden igjen.
const FOCUS_KEYS = ["action", "id", "tab", "child", "period", "criterion", "role", "email", "position", "field", "accept"];
function focusKey() {
  const element = document.activeElement;
  if (!element || element === document.body || !root.contains(element)) return null;
  if (element.id) return { selector: `#${CSS.escape(element.id)}`, start: element.selectionStart, end: element.selectionEnd };
  if (!element.dataset?.action) return null;
  const parts = FOCUS_KEYS.filter((key) => element.dataset[key] !== undefined)
    .map((key) => `[data-${key}="${CSS.escape(element.dataset[key])}"]`);
  return { selector: parts.join("") };
}

function restoreFocus(key) {
  if (!key || root.contains(document.activeElement) && document.activeElement !== root) return;
  const element = root.querySelector(key.selector);
  if (!element) return;
  element.focus({ preventScroll: true });
  if (typeof key.start === "number" && typeof element.setSelectionRange === "function") {
    try { element.setSelectionRange(key.start, key.end); } catch { /* ikke alle felt har markering */ }
  }
}

function remember() {
  baseline = state ? structuredClone(state) : null;
}

function roleLabel(value) {
  if (value === "parent") return "Forelder";
  if (value === "child") return activeChild()?.name || "barn";
  return "ingen rolle";
}

function identityLine() {
  if (mode === "local") return "Ikke innlogget. Prøvemodus lagrer bare på denne telefonen.";
  return `Innlogget som ${ui.email || "ukjent e-post"} · ${roleLabel(role())}`;
}

async function persist(before) {
  if (!state) return;
  materialize(state, today());
  if (mode === "local") {
    saveLocal(state);
    return;
  }
  // Barnets endringer er allerede lagret av child_action og set_my_reminder i databasen.
  if (role() === "child") return;
  if (role() !== "parent") {
    throw new Error(`${identityLine()} Bare en forelder kan lagre beløp og oppgaver.`);
  }
  const prior = before || (baseline ? structuredClone(baseline) : null);
  quietUntil = Date.now() + 4000;
  try {
    const plan = await saveCloud(client, prior, state);
    if (cloudTables && cloudTables.family?.id === state.familyId) cloudTables = applySaved(cloudTables, plan);
  } catch (error) {
    quietUntil = 0;
    // Rollen ble lest da familien ble lastet, og reglene i databasen stopper feil rolle uansett.
    // Bare når lagringen feiler, spør appen hva databasen mener, for å forklare feilen (PERF-06).
    const databaseRole = await familyRole(client, familyId()).catch(() => null);
    if (databaseRole && !databaseRole.error && databaseRole.data !== "parent") {
      const got = databaseRole.data || "ingen";
      throw new Error(`Databasen sier at rollen er «${got}», ikke forelder. ${identityLine()} Google-e-posten må stå i allowed_emails som parent, og members.user_id må være samme id som i auth.users. Se docs/diagnose.sql.`);
    }
    throw new Error(`${error.message || "Kunne ikke lagre."} ${identityLine()}`);
  }
  remember();
  if (!ui.notice) ui.notice = "Lagret.";
}

function cloudChild() {
  return mode === "cloud" && role() === "child";
}

// Databasen stopper også en forelder som prøver å fjerne seg selv (guard_own_account).
function ownEmail(email) {
  return mode === "cloud" && !!ui.email && String(email || "").toLowerCase() === ui.email.toLowerCase();
}

// Feilmeldingene fra databasen starter med liten bokstav.
function sentence(text) {
  const value = String(text || "").trim();
  if (!value) return "Kunne ikke lagre.";
  const first = value.charAt(0).toUpperCase() + value.slice(1);
  return /[.!?]$/.test(first) ? first : `${first}.`;
}

// Barnet sier hvilket barn det er, fordi samme konto kan være barn i flere familier.
async function childDo(action, payload = {}) {
  const { error } = await client.rpc("child_action", { action, payload: { ...payload, child_id: member?.childId } });
  if (error) {
    state = await reloadCloud(CHILD_TABLES);
    remember();
    throw new Error(outdatedDatabase(error) ? OUTDATED_DATABASE : sentence(error.message));
  }
  state = await reloadCloud(CHILD_TABLES);
  remember();
}

function changed(result) {
  if (result && result.ok === false) {
    ui.error = result.message;
    return false;
  }
  ui.error = "";
  return true;
}

// after kjøres når endringen er lagret, for eksempel et varsel som ikke skal sendes hvis lagringen feiler.
// save lagrer i stedet for persist, for eksempel godkjenningen, som databasen lagrer samlet.
async function commit(work, after = null, save = null) {
  if (ui.busy) return;
  ui.busy = true;
  ui.notice = "";
  const before = state ? structuredClone(state) : null;
  try {
    const result = await work();
    if (result === false) {
      render();
      return;
    }
    await (save ? save(before) : persist(before));
    if (after) await after();
    render();
  } catch (error) {
    if (baseline) state = structuredClone(baseline);
    ui.notice = "";
    ui.error = error.message || "Kunne ikke lagre.";
    render();
  } finally {
    ui.busy = false;
  }
}

// Lagrer tekst som en fil via en midlertidig lenke.
async function copyAmount(amount) {
  try {
    await navigator.clipboard.writeText(String(amount));
    return true;
  } catch {
    return false;
  }
}

// Åpner Vipps-appen. Forlater ikke siden telefonen innen litt over to sekunder, åpnet Vipps seg ikke,
// for eksempel på en PC eller en telefon uten Vipps. Da sier appen det i stedet for å late som.
const VIPPS_APP = "vipps://";
function openVipps(amount) {
  let left = false;
  const away = () => {
    left = true;
  };
  document.addEventListener("visibilitychange", away);
  window.addEventListener("pagehide", away);
  window.addEventListener("blur", away);
  setTimeout(() => {
    document.removeEventListener("visibilitychange", away);
    window.removeEventListener("pagehide", away);
    window.removeEventListener("blur", away);
    if (left || document.visibilityState !== "visible") return;
    ui.notice = "";
    ui.error = `Vipps åpnet seg ikke på denne enheten. Beløpet er ${formatKr(amount)}. Betal i Vipps eller nettbanken, og trykk «Marker som betalt» etterpå.`;
    render();
  }, 2500);
  window.location.href = VIPPS_APP;
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Fra 1.9.0 ser et barn i skyen ikke emnene til de voksne (adultTopics gir en tom liste), og databasen
// varsler dem i stedet (child_action). Da sender barnets telefon ingenting. I prøvemodus og mot en
// eldre database sender telefonen selv, som før.
function topics(...values) {
  return values.filter(Boolean);
}

async function tell(topicList, message) {
  const sent = await publish(topicList, message);
  if (!topicList.filter(Boolean).length) return;
  if (!sent) ui.notice = "Lagret, men varselet kom ikke frem.";
}

// En hilsen fra en forelder blir stående til barnet lukker feiringen selv.
function celebrate(title, text, quote = "") {
  ui.celebrate = { title, text, quote };
  clearTimeout(celebrateTimer);
  if (quote) return;
  celebrateTimer = setTimeout(() => {
    ui.celebrate = null;
    render();
  }, 4200);
}

// Utbetalingene barnet allerede har sett feiringen for. En ødelagt verdi skal ikke stoppe appen.
function seenPayouts() {
  try {
    const list = JSON.parse(localStorage.getItem("kryssav-sett-utbetaling") || "[]");
    return new Set(Array.isArray(list) ? list : []);
  } catch {
    return new Set();
  }
}

const CELEBRATE_WITHIN_MS = 1000 * 60 * 60 * 24 * 7;
function maybeCelebrateApproval() {
  if (role() !== "child" && !ui.preview) return;
  const child = activeChild();
  if (!child) return;
  const seen = seenPayouts();
  // Feiringen vises én gang per godkjenning, neste gang barnet åpner appen innen en uke.
  const fresh = state.payouts.filter((item) =>
    item.childId === child.id && !seen.has(item.id) && Date.now() - Date.parse(item.createdAt) < CELEBRATE_WITHIN_MS);
  if (!fresh.length) return;
  const amount = fresh.reduce((sum, item) => sum + item.amountKr, 0);
  const thanks = fresh.filter((item) => item.thanks).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))[0]?.thanks || "";
  fresh.forEach((item) => seen.add(item.id));
  localStorage.setItem("kryssav-sett-utbetaling", JSON.stringify([...seen]));
  celebrate("Godkjent!", `Du fikk ${formatKr(amount)}.`, thanks);
}

async function boot() {
  if (!isConfigured()) {
    mode = "local";
    state = loadLocal();
    ui.authView = "app";
    // I prøvemodus vises feiringen også, så den kan prøves ved å bytte til barnet.
    maybeCelebrateApproval();
    render();
    return;
  }
  mode = "cloud";
  try {
    client = await createClient(window.KRYSSAV_CONFIG.supabaseUrl.trim(), window.KRYSSAV_CONFIG.supabaseAnonKey.trim());
  } catch (error) {
    ui.authView = "login";
    ui.error = "Fikk ikke kontakt med innloggingen. Prøv igjen.";
    root.innerHTML = renderApp(viewModel());
    console.error(error);
    return;
  }
  bootstrapping = true;
  client.auth.onAuthStateChange((event, next) => {
    const before = session?.user?.id || null;
    session = next;
    // Også når innloggingen går ut eller avsluttes et annet sted, ikke bare med «Logg ut».
    if (event === "SIGNED_OUT") forgetSignedIn();
    // Et nytt token for samme konto bytter bare økten. Familien lastes ikke, så et åpent skjema
    // blir stående (AUTH-01, se js/live.js).
    if (!bootstrapping && authNeedsReload(event, before, next?.user?.id || null)) queueRefresh();
  });
  const { data } = await client.auth.getSession();
  session = data.session;
  if (location.search.includes("code=")) {
    history.replaceState({}, "", location.pathname);
  }
  await queueRefresh();
  bootstrapping = false;
}

// Sanntid bare for familien som er åpen, og bare for tabellene appen viser.
// E-postlisten og medlemskapene er ikke med: slettinger der filtreres ikke av RLS.
const LIVE_TABLES = ["families", "adults", "children", "chores", "duties", "periods", "chore_instances", "payouts", "duty_checks", "missions", "goals"];
let liveChannel = null;
let liveFamily = null;

function subscribeFamily(family) {
  if (!client || family === liveFamily) return;
  // En endring som venter, gjelder familien som var åpen. Ved bytte og utlogging glemmes den (FUGL-04).
  reloads.forget();
  if (liveChannel) client.removeChannel(liveChannel);
  liveChannel = null;
  liveFamily = family || null;
  if (!family) return;
  const channel = client.channel(`kryssav-${family}`);
  for (const table of LIVE_TABLES) {
    const filter = table === "families" ? `id=eq.${family}` : `family_id=eq.${family}`;
    channel.on("postgres_changes", { event: "*", schema: "public", table, filter }, (payload) => scheduleReload(changeFromPayload(payload)));
  }
  // Har forbindelsen vært borte, kan hendelser ha gått tapt. Da lastes alle tabellene når den er tilbake.
  let joined = false;
  liveChannel = channel.subscribe((status) => {
    if (status !== "SUBSCRIBED") return;
    if (joined && liveFamily === family) scheduleReload({ data: true });
    joined = true;
  });
}

function queueRefresh() {
  const job = refreshLock.then(() => refreshMember());
  refreshLock = job.catch(() => {});
  return job;
}

async function refreshMember() {
  try {
    await refreshMemberBody();
  } catch (error) {
    ui.authView = session ? "denied" : "login";
    ui.error = error.message || "Kunne ikke åpne listen. Kjør supabase/schema.sql på nytt.";
    render();
  }
}

async function refreshMemberBody() {
  if (!session) {
    subscribeFamily(null);
    member = null;
    state = null;
    baseline = null;
    cloudTables = null;
    Object.assign(ui, { anonymous: false, openFamilies: false, settingsUser: null, families: [], joinCode: null, codeMembers: [], invites: [], deletedFamilies: [] });
    ui.authView = "login";
    render();
    return;
  }
  ui.email = session.user.email || "";
  ui.anonymous = session.user.is_anonymous === true;
  await loadAppSettings();
  const claim = await client.rpc("claim_membership");
  ui.invites = (claim.data?.invites || []).map((invite) => ({
    familyId: invite.family_id,
    familyName: invite.family_name || "",
    role: invite.role,
    childName: invite.child_name || "",
  }));
  ui.deletedFamilies = (claim.data?.deleted || []).map((family) => ({
    familyId: family.family_id,
    familyName: family.family_name || "",
    deletedBy: family.deleted_by || "",
    purgeDay: family.purge_at ? osloToday(new Date(family.purge_at)) : "",
  }));
  if (claim.error) {
    member = null;
    state = null;
    baseline = null;
    ui.authView = "denied";
    const message = claim.error.message || "";
    ui.error = /schema|claim_membership|function/i.test(message)
      ? "Kunne ikke sjekke familielisten. Kjør supabase/schema.sql på nytt."
      : message;
    render();
    return;
  }
  if (claim.data && claim.data.ok === false) {
    member = null;
    state = null;
    baseline = null;
    ui.authView = "denied";
    ui.error = claim.data.message || `${ui.email || "Denne kontoen"} har ingen rolle.`;
    render();
    return;
  }
  const { data: rows, error } = await client.from("members").select("*").eq("user_id", session.user.id).order("family_id");
  if (error && outdatedDatabase(error)) throw new Error(OUTDATED_DATABASE);
  if (error || !rows?.length) {
    member = null;
    ui.authView = "denied";
    ui.error = ui.error || `${ui.email || "Denne kontoen"} har ingen rolle. E-posten må ligge i familielisten som forelder eller barn.`;
    render();
    return;
  }
  if (rows.some((row) => !row.family_id)) throw new Error(OUTDATED_DATABASE);
  const data = pickMembership(rows);
  await loadFamilies(rows);
  member = { ...data, childId: data.child_id || null };
  localStorage.setItem(FAMILY_KEY, data.family_id);
  subscribeFamily(data.family_id);
  ui.memberName = data.display_name || data.email;
  if (data.role === "child") {
    if (!member.childId) {
      member = null;
      state = null;
      baseline = null;
      ui.authView = "denied";
      ui.error = `${ui.email || "Kontoen"} er ikke koblet til et barn ennå. En forelder må velge barnet under Mer → Kontoer.`;
      render();
      return;
    }
    const maintained = await client.rpc("child_action", { action: "maintain", payload: { child_id: member.childId } });
    if (maintained.error) throw new Error(outdatedDatabase(maintained.error) ? OUTDATED_DATABASE : sentence(maintained.error.message));
  }
  ui.authView = "app";
  state = await reloadCloud();
  loadedDay = today();
  // Bare foreldrene kan kjøre schema.sql, så bare de får beskjed når databasen er eldre enn appen.
  if (data.role === "parent") {
    const info = await schemaInfo(client).catch(() => ({ version: null, notify: null, reminderRanAt: null }));
    ui.dbWarning = databaseWarning(info.version) || notifyWarning(info) || reminderWarning(info);
    ui.reminderRanAt = info.reminderRanAt;
    await loadCodeMembers();
  } else {
    ui.dbWarning = "";
    ui.reminderRanAt = null;
    ui.codeMembers = [];
  }
  await afterLoad();
}

// Etter en innlasting: hos en forelder lagres det materialize har laget, for eksempel en ny uke.
async function afterLoad() {
  if (role() === "parent") {
    const loaded = structuredClone(state);
    materialize(state, today());
    baseline = loaded;
    if (JSON.stringify(state) !== JSON.stringify(loaded)) {
      // En lagringsfeil her betyr ikke at kontoen mangler tilgang. Listen vises med feilen.
      try {
        await persist();
      } catch (error) {
        ui.error = error.message || "Kunne ikke lagre.";
      }
    } else remember();
  } else {
    remember();
  }
  maybeCelebrateApproval();
  render();
}

// En hendelse fra sanntid (fra 1.20.0, PERF-08). Bare dataene lastes, ikke medlemskapet. Med changes
// bare radene hendelsene gjelder. Feiler det, eller mangler det som skal oppdateres, lastes alt.
function queueData(work) {
  const job = refreshLock.then(() => refreshData(work));
  refreshLock = job.catch(() => {});
  return job;
}

async function refreshData(work) {
  if (!session || !member || !state || !cloudTables || cloudTables.family?.id !== familyId()) return refreshMember();
  try {
    if (work.data) cloudTables = await loadTables(client, familyId());
    else cloudTables = await refreshRows(client, familyId(), cloudTables, work.changes);
    state = stateFromTables(cloudTables);
  } catch {
    return refreshMember();
  }
  await afterLoad();
}

// Om appen tar imot nye familier. Leses én gang per innlogging. En eldre database har ikke tabellen, og da er svaret nei.
async function loadAppSettings() {
  if (ui.settingsUser === session.user.id) return;
  try {
    const { data, error } = await client.from("app_settings").select("open_families").limit(1);
    ui.openFamilies = !error && data?.[0]?.open_families === true;
  } catch {
    ui.openFamilies = false;
  }
  ui.settingsUser = session.user.id;
}

// Navnene på familiene kontoen er med i, til «Bytt familie». Bare når den er med i flere.
async function loadFamilies(rows) {
  if (rows.length < 2) {
    ui.families = [];
    return;
  }
  const { data, error } = await client.from("families").select("id, name").in("id", rows.map((row) => row.family_id));
  const names = new Map((error ? [] : data || []).map((family) => [family.id, family.name]));
  ui.families = rows.map((row) => ({ id: row.family_id, role: row.role, name: names.get(row.family_id) || "" }));
}

// Telefonene som logget inn med kode i familien som er åpen. Bare foreldrene ser dem.
async function loadCodeMembers() {
  const { data, error } = await client.from("members").select("user_id, child_id, created_at").eq("family_id", familyId()).eq("via", "code").order("created_at");
  ui.codeMembers = error ? [] : (data || []).map((row) => ({
    userId: row.user_id,
    childId: row.child_id,
    since: row.created_at ? osloToday(new Date(row.created_at)) : "",
  }));
}

// Se reloads øverst i filen (FUGL-04). Uten change lastes alt, med change bare det den gjelder.
function scheduleReload(change = null) {
  reloads.request(change);
}

function typing() {
  const element = document.activeElement;
  return element && ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName);
}

// Noe er skrevet i et skjema, men ikke sendt, for eksempel et anbud. Da lastes ikke siden på nytt.
function unsavedInput() {
  if (document.querySelector("[data-form='save-chore'], [data-form='save-duty'], [data-form='save-child']")) return true;
  return [...document.querySelectorAll("form input, form textarea, form select")].some(fieldChanged);
}

function fieldChanged(field) {
  // Uten selected i HTML er det første valget standard.
  if (field.tagName === "SELECT") return field.selectedIndex !== Math.max(0, [...field.options].findIndex((option) => option.defaultSelected));
  if (field.type === "checkbox" || field.type === "radio") return field.checked !== field.defaultChecked;
  if (field.type === "file") return field.files?.length > 0;
  return field.value !== field.defaultValue;
}

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 720 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      let quality = 0.72;
      let data = canvas.toDataURL("image/jpeg", quality);
      while (data.length > 180000 && quality > 0.4) {
        quality -= 0.08;
        data = canvas.toDataURL("image/jpeg", quality);
      }
      resolve(data);
    };
    image.onerror = () => reject(new Error("Klarte ikke å lese bildet."));
    image.src = url;
  });
}

function readChoreForm(form) {
  const value = (name) => form.querySelector(`[name="${name}"]`)?.value ?? "";
  return {
    id: form.dataset.id || undefined,
    position: form.dataset.position === "" ? undefined : Number(form.dataset.position),
    title: value("title"),
    amountKr: value("amount"),
    doneCriteria: value("criteria").split("\n"),
    instructions: value("instructions"),
    instructionImage: form.dataset.image || null,
    egetOmrade: Boolean(form.querySelector('[name="eget"]')?.checked),
    choiceGroup: value("group"),
    choicePick: value("pick"),
    childId: value("who") || null,
    icon: form.querySelector('[name="icon"]:checked')?.value || null,
  };
}

function readChildForm(form) {
  const value = (name) => form.querySelector(`[name="${name}"]`)?.value ?? "";
  return {
    id: form.dataset.id || undefined,
    name: value("name"),
    anchorDate: value("anchorDate"),
    cycleDays: value("cycleDays"),
    stayDays: value("stayDays"),
    bonusChores: value("bonusChores"),
    bonusAmount: value("bonusAmount"),
    payerMode: value("payerMode"),
    reminderWeekday: value("reminderWeekday") === "" || value("reminderHour") === "" ? null : value("reminderWeekday"),
    reminderHour: value("reminderWeekday") === "" || value("reminderHour") === "" ? null : value("reminderHour"),
    ntfyTopic: value("ntfyTopic"),
  };
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const openActions = ["login", "logout", "send-code", "verify-code", "install", "accept-invite", "decline-invite", "restore-family"];
  if (!state && !openActions.includes(button.dataset.action)) return;
  onAction(button);
});

document.addEventListener("submit", (event) => {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  onSubmit(form);
});

document.addEventListener("change", async (event) => {
  const target = event.target;
  if (target.name === "eget" && target.form) {
    target.form.classList.toggle("is-area", target.checked);
  }
  if (target.type === "file" && target.form?.dataset.form === "save-chore") {
    const file = target.files?.[0];
    if (!file) return;
    try {
      const image = await shrinkImage(file);
      target.form.dataset.image = image;
      const preview = target.form.querySelector(".preview");
      preview.src = image;
      preview.hidden = false;
      showImageButtons(target.form, true);
    } catch (error) {
      ui.error = error.message;
      render();
    }
  }
  if (target.dataset.action === "payer") {
    await commit(() => {
      setPayerOverride(state, target.dataset.period, target.value);
    });
  }
});

// «Velg bilde» blir «Bytt bilde», og «Fjern bildet» vises bare når det finnes et bilde.
function showImageButtons(form, hasImage) {
  const label = form.querySelector(".file-label");
  if (label) label.textContent = hasImage ? "Bytt bilde" : "Velg bilde";
  const remove = form.querySelector('[data-action="remove-image"]');
  if (remove) remove.hidden = !hasImage;
}

async function onAction(button) {
  const action = button.dataset.action;
  if (action === "install") {
    const prompt = installPrompt;
    if (!prompt) return;
    installPrompt = null;
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch {
      // Nettleseren kan nekte. Da forsvinner bare knappen til den tilbyr installasjon igjen.
    }
    render();
    return;
  }
  if (action === "login" || action === "send-code" || action === "verify-code") {
    await signIn(action);
    return;
  }
  if (action === "logout") {
    // En telefon som logget inn med kode, har ingen e-post å logge inn med igjen.
    if (ui.anonymous && !confirm("Du logget inn med kode. Logger du ut, trenger du en ny kode fra en voksen for å komme inn igjen. Vil du logge ut?")) return;
    ui.preview = false;
    forgetSignedIn();
    if (client) await client.auth.signOut();
    return;
  }
  if (action === "accept-invite" || action === "decline-invite") {
    await answerInvite(button.dataset.family, action === "accept-invite", button.dataset.name);
    return;
  }
  if (action === "restore-family") {
    await restoreFamily(button.dataset.family, button.dataset.name);
    return;
  }
  if (action === "delete-child") {
    await deleteChild(button.dataset.id);
    return;
  }
  if (action === "remove-code-member") {
    const name = button.dataset.name || "barnet";
    if (!confirm(`Fjerne telefonen til ${name}? Den trenger en ny kode for å komme inn igjen.`)) return;
    const { error } = await client.rpc("remove_code_member", { p_family: familyId(), p_user: button.dataset.user });
    if (error) {
      ui.error = missingFunction(error) ? OUTDATED_CODES : sentence(error.message);
    } else {
      ui.error = "";
      ui.notice = `Telefonen til ${name} er fjernet.`;
    }
    await loadCodeMembers();
    render();
    return;
  }
  if (action === "role") {
    ui.roleLocal = button.dataset.role;
    ui.preview = false;
    localStorage.setItem("kryssav-rolle", ui.roleLocal);
    if (button.dataset.child) chooseChild(button.dataset.child);
    maybeCelebrateApproval();
    render();
    return;
  }
  if (action === "pick-child") {
    chooseChild(button.dataset.child);
    render();
    return;
  }
  if (action === "tab") {
    ui.tab = button.dataset.tab;
    ui.screen = null;
    ui.reorder = false;
    ui.joinCode = null;
    render();
    return;
  }
  if (action === "preview") {
    ui.preview = !ui.preview;
    ui.notice = ui.preview ? "Forhåndsvisning. Ingenting lagres." : "";
    render();
    return;
  }
  if (ui.preview && ["toggle", "criterion", "up", "down", "pick", "unpick", "submit-week", "duty", "save-reminder", "clear-reminder", "withdraw-mission", "answer-offer"].includes(action)) {
    ui.notice = "Dette er bare en forhåndsvisning. Ingenting lagres.";
    render();
    return;
  }
  if (action === "close-screen") {
    ui.screen = null;
    render();
    return;
  }
  if (action === "close-celebrate") {
    ui.celebrate = null;
    render();
    return;
  }
  if (action === "expand") {
    ui.expandedId = ui.expandedId === button.dataset.id ? null : button.dataset.id;
    render();
    return;
  }
  if (action === "help") {
    // Uten render(), så tekst som er skrevet i et skjema, ikke forsvinner.
    const id = button.dataset.id;
    const open = !ui.helpOpen.has(id);
    if (open) ui.helpOpen.add(id);
    else ui.helpOpen.delete(id);
    const box = document.getElementById(`help-${id}`);
    if (box) box.hidden = !open;
    button.setAttribute("aria-expanded", open ? "true" : "false");
    return;
  }
  if (action === "show-older") {
    const list = button.dataset.list;
    ui.showOlder.add(list);
    render();
    // Knappen er borte. Fokuset går til den første som var skjult, så tastatur og skjermleser fortsetter der.
    root.querySelector(`[data-older-start="${CSS.escape(list)}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (action === "reorder") {
    ui.reorder = !ui.reorder;
    ui.expandedId = null;
    render();
    return;
  }
  if (action === "topic") {
    const bytes = crypto.getRandomValues(new Uint8Array(9));
    const topic = `kryssav-${[...bytes].map((item) => item.toString(16).padStart(2, "0")).join("")}`;
    const input = button.parentElement.querySelector("input");
    if (input) input.value = topic;
    return;
  }
  if (action === "remove-image") {
    const form = button.closest("form");
    form.dataset.image = "";
    const preview = form.querySelector(".preview");
    preview.hidden = true;
    preview.removeAttribute("src");
    // Tøm filvelgeren, så samme bilde kan velges igjen.
    const input = form.querySelector('[name="image"]');
    if (input) input.value = "";
    showImageButtons(form, false);
    return;
  }
  if (action === "edit-chore") {
    ui.screen = { type: "chore", chore: state.chores.find((item) => item.id === button.dataset.id) };
    render();
    return;
  }
  if (action === "edit-duty") {
    ui.screen = { type: "duty", duty: state.duties.find((item) => item.id === button.dataset.id) };
    render();
    return;
  }
  if (action === "edit-child") {
    ui.screen = { type: "child", child: childById(state, button.dataset.id) };
    render();
    return;
  }
  if (action === "new-child") {
    ui.screen = { type: "child", child: null };
    render();
    return;
  }
  if (action === "toggle") {
    if (cloudChild()) {
      const instance = state.instances.find((item) => item.id === button.dataset.id);
      // Etter en omlasting kan oppgaven være borte. Da er det ingenting å huke av.
      if (!instance) return;
      await commit(() => childDo("set_checked", { instance_id: button.dataset.id, checked: !instance.checked }));
      return;
    }
    await commit(() => {
      if (!changed(toggleInstance(state, button.dataset.id, today()))) return false;
    });
    return;
  }
  if (action === "criterion") {
    const criterion = decodeURIComponent(button.dataset.criterion);
    if (cloudChild()) {
      const instance = state.instances.find((item) => item.id === button.dataset.id);
      await commit(() => childDo("set_criterion", {
        instance_id: button.dataset.id,
        criterion,
        done: !instance.criteriaDone.includes(criterion),
      }));
      return;
    }
    await commit(() => {
      if (!changed(toggleCriterion(state, button.dataset.id, criterion, today()))) return false;
    });
    return;
  }
  if (action === "up" || action === "down") {
    if (cloudChild()) {
      await commit(() => childDo("move", { instance_id: button.dataset.id, direction: action === "up" ? -1 : 1 }));
      return;
    }
    const period = state.instances.find((item) => item.id === button.dataset.id)?.periodId;
    await commit(() => reorderInstances(state, period, button.dataset.id, action === "up" ? -1 : 1));
    return;
  }
  if (action === "pick") {
    const current = periodForDate(today(), activeChild());
    if (cloudChild()) {
      await commit(() => childDo("pick", { period_id: current?.id, chore_id: button.dataset.id }));
      return;
    }
    await commit(() => {
      if (!changed(pickChore(state, current?.id, button.dataset.id))) return false;
    });
    return;
  }
  if (action === "unpick") {
    const instance = state.instances.find((item) => item.id === button.dataset.id);
    if (cloudChild()) {
      await commit(() => childDo("unpick", { period_id: instance.periodId, chore_id: instance.choreId }));
      return;
    }
    await commit(() => unpickChore(state, instance.periodId, instance.choreId));
    return;
  }
  if (action === "duty") {
    const child = activeChild();
    if (!child) return;
    if (cloudChild()) {
      const done = !dutyDone(state, child.id, today(), button.dataset.id);
      await commit(() => childDo("set_duty", { duty_id: button.dataset.id, done }));
      return;
    }
    await commit(() => toggleDuty(state, button.dataset.id, today(), child.id));
    return;
  }
  if (action === "chore-up" || action === "chore-down") {
    await commit(() => reorderChore(state, button.dataset.id, action === "chore-up" ? -1 : 1, activeChild()?.id));
    return;
  }
  if (action === "duty-up" || action === "duty-down") {
    await commit(() => reorderDuty(state, button.dataset.id, action === "duty-up" ? -1 : 1, activeChild()?.id));
    return;
  }
  if (action === "duplicate-chore") {
    const edited = [...(button.form?.elements || [])].some((field) => ["INPUT", "TEXTAREA", "SELECT"].includes(field.tagName) && fieldChanged(field));
    if (edited && !confirm("Kopien får det som er lagret nå. Endringer du ikke har lagret, blir ikke med. Lage kopien likevel?")) return;
    let copy = null;
    await commit(() => {
      const result = duplicateChore(state, button.dataset.id);
      if (!changed(result)) return false;
      copy = result.chore.id;
      ui.notice = "Kopien er laget. Endre det som skal være annerledes, og trykk Lagre.";
    }, () => {
      // Kopien åpnes først når den er lagret, så forelderen kan endre det som skal være annerledes.
      const chore = state.chores.find((item) => item.id === copy);
      if (chore) ui.screen = { type: "chore", chore };
    });
    return;
  }
  if (action === "delete-chore") {
    if (!confirm("Slette oppgaven? Åpne uker mister den. Allerede innsendte uker beholdes.")) return;
    await commit(() => {
      deleteChore(state, button.dataset.id);
      ui.screen = null;
    });
    return;
  }
  if (action === "delete-duty") {
    if (!confirm("Slette plikten? Den forsvinner fra listen til barna.")) return;
    await commit(() => {
      deleteDuty(state, button.dataset.id);
      ui.screen = null;
    });
    return;
  }
  if (action === "remove-adult") {
    const adult = adultById(state, button.dataset.id);
    if (!adult || !window.confirm(`Fjerne ${adult.name} fra de voksne?`)) return;
    await commit(() => {
      const result = removeAdult(state, adult.id);
      if (!changed(result)) return false;
      ui.notice = `${adult.name} er fjernet.`;
    });
    return;
  }
  if (action === "delete-email") {
    const email = button.dataset.email;
    if (ownEmail(email)) {
      ui.error = "Du kan ikke fjerne din egen konto. Be en annen forelder gjøre det.";
      render();
      return;
    }
    const person = state.allowedEmails.find((item) => item.email === email);
    if (!window.confirm(`Fjerne ${person?.displayName || email}? Kontoen mister tilgangen med en gang.`)) return;
    await commit(() => {
      state.allowedEmails = state.allowedEmails.filter((item) => item.email !== email);
    });
    return;
  }
  if (action === "submit-week") {
    if (!confirmSubmit(button.dataset.period)) return;
    if (cloudChild()) {
      await commit(async () => {
        await childDo("submit_week", { period_id: button.dataset.period });
        const period = state.periods[button.dataset.period];
        const name = activeChild()?.name || "Barnet";
        const pending = state.instances.filter((item) => item.periodId === button.dataset.period && item.status === "pending");
        const missed = state.instances.filter((item) => item.periodId === button.dataset.period && item.status === "missed" && item.submittedOn == null);
        const label = (item) => occurrenceLabel(item, state.instances.filter((row) => row.periodId === button.dataset.period), state.chores);
        const lines = pending.map((item) => `${label(item)} (${formatKr(item.amountKr)})`).join("\n");
        const missedText = missed.length ? `\n\nIkke gjort, og gir ikke penger:\n${missed.map((item) => label(item)).join("\n")}` : "";
        await tell(topics(...adultTopics(state)), {
          title: "Venter på godkjenning",
          body: `${name} har sendt inn uken ${formatRange(period.start, period.end)}.\n\n${lines}${missedText}`,
          tags: "hatched_chick",
        });
        celebrate("Sendt!", "En forelder ser på det nå.");
      });
      return;
    }
    await commit(async () => {
      const result = submitWeek(state, button.dataset.period, today());
      if (!changed(result)) return false;
      const weekItems = state.instances.filter((item) => item.periodId === button.dataset.period);
      const label = (item) => occurrenceLabel(item, weekItems, state.chores);
      const lines = result.instances.map((item) => `${label(item)} (${formatKr(item.amountKr)})`).join("\n");
      const missed = result.missed?.length ? `\n\nIkke gjort, og gir ikke penger:\n${result.missed.map((item) => label(item)).join("\n")}` : "";
      const period = state.periods[button.dataset.period];
      await tell(topics(...adultTopics(state)), {
        title: "Venter på godkjenning",
        body: `${planFor(state, period).name} har sendt inn uken ${formatRange(period.start, period.end)}.\n\n${lines}${missed}`,
        tags: "hatched_chick",
      });
      celebrate("Sendt!", "En forelder ser på det nå.");
    });
    return;
  }
  if (action === "send-back-one") {
    const form = button.closest("form");
    const note = form?.elements.namedItem(`note-${button.dataset.id}`)?.value || "";
    await sendBackItems(button.dataset.period, [button.dataset.id], note);
    return;
  }
  // Et nådd mål avsluttes uten spørsmål, så barnet kan lage et nytt. Ellers spør appen først.
  if (action === "end-goal") {
    if (ui.preview) return;
    const child = activeChild();
    if (!child) return;
    const reached = button.dataset.reached === "1";
    if (!reached && !confirm("Avslutte sparemålet? Det du har tjent, teller ikke mot et nytt mål.")) return;
    await commit(async () => {
      if (cloudChild()) await childDo("end_goal");
      else if (!changed(endGoal(state, child.id))) return false;
      ui.notice = reached ? "Godt jobbet! Lag et nytt mål når du vil." : "Sparemålet er avsluttet.";
    });
    return;
  }
  if (action === "withdraw-mission") {
    if (!confirm("Vil du trekke tilbake forslaget?")) return;
    await commit(async () => {
      if (cloudChild()) await childDo("withdraw_mission", { mission_id: button.dataset.id });
      else if (!changed(withdrawMission(state, button.dataset.id))) return false;
      ui.notice = "Forslaget er trukket tilbake.";
    });
    return;
  }
  if (action === "answer-offer") {
    const accept = button.dataset.accept === "1";
    const mission = findMission(button.dataset.id);
    if (!mission) return;
    await commit(async () => {
      if (cloudChild()) await childDo("answer_offer", { mission_id: mission.id, accept });
      else if (!changed(answerOffer(state, mission.id, accept, today()))) return false;
      const name = childName(mission.childId);
      ui.notice = accept ? missionPlacedText(mission.id) : "Du sa nei takk. Forslaget er trukket tilbake.";
      await tell(topics(...adultTopics(state)), accept
        ? { title: `${name} sa ja til motbudet`, body: `${mission.title}: ${formatKr(mission.offerKr)}.`, tags: "handshake" }
        : { title: `${name} sa nei takk til motbudet`, body: `${mission.title}. Anbudet er trukket.`, tags: "hatched_chick" });
    });
    return;
  }
  // Varselet til barnet sendes først når svaret er lagret. Avviser databasen svaret, får barnet ikke noe varsel.
  if (action === "approve-mission") {
    const mission = findMission(button.dataset.id);
    if (!mission) return;
    await commit(() => {
      if (!changed(approveMission(state, mission.id, today()))) return false;
      ui.notice = `${mission.title} er godkjent. ${mission.instanceId ? "Det ligger i listen denne uken." : "Det kommer i listen neste uke."}`;
    }, () => tell([childById(state, mission.childId)?.ntfyTopic], {
      title: "Du fikk ja til arbeidsoppgaven",
      body: `${mission.title}: ${formatKr(mission.amountKr)}. ${mission.instanceId ? "Det ligger i listen din nå." : "Det kommer i listen din neste uke."}`,
      tags: "tada",
    }));
    return;
  }
  if (action === "counter-mission" || action === "reject-mission") {
    const mission = findMission(button.dataset.id);
    const form = button.closest("form");
    if (!mission || !form) return;
    const note = form.querySelector('[name="note"]').value;
    const offer = form.querySelector('[name="offer"]').value;
    const counter = action === "counter-mission";
    await commit(() => {
      const result = counter ? counterMission(state, mission.id, offer, note) : rejectMission(state, mission.id, note);
      if (!changed(result)) return false;
      ui.notice = counter ? "Motbudet er sendt." : "Svaret er sendt.";
    }, () => tell([childById(state, mission.childId)?.ntfyTopic], counter
      ? {
        title: "Ny pris på arbeidsoppgaven din",
        body: `${mission.title}: ${formatKr(mission.offerKr)} i stedet for ${formatKr(mission.priceKr)}.${mission.parentNote ? `\n\n${mission.parentNote}` : ""}\n\nSvar under Oppdrag.`,
        tags: "speech_balloon",
      }
      : {
        title: "Du fikk nei til arbeidsoppgaven",
        body: `${mission.title}\n\n${mission.parentNote}`,
        tags: "speech_balloon",
      }));
    return;
  }
  if (action === "cancel-mission") {
    const mission = findMission(button.dataset.id);
    if (!mission || !confirm(`Avlyse «${mission.title}»? Oppdraget forsvinner fra listen.`)) return;
    await commit(() => {
      if (!changed(cancelMission(state, mission.id))) return false;
      ui.notice = "Oppdraget er avlyst.";
    }, () => tell([childById(state, mission.childId)?.ntfyTopic], {
      title: "Arbeidsoppgaven er avlyst",
      body: mission.title,
      tags: "speech_balloon",
    }));
    return;
  }
  if (action === "mark-paid") {
    await commit(() => markPaid(state, button.dataset.id));
    return;
  }
  // Nedlastingen lages av det som er lastet på denne telefonen. Ingenting sendes noe sted.
  if (action === "export-data" || action === "export-payouts") {
    if (!state) return;
    const day = today();
    if (action === "export-data") {
      download(`kryssav-${day}.json`, JSON.stringify(exportFamily(state, new Date().toISOString()), null, 2), "application/json");
    } else {
      download(`kryssav-utbetalinger-${day}.csv`, payoutsCsv(state), "text/csv;charset=utf-8");
    }
    ui.error = "";
    ui.notice = "Filen er lastet ned. Den har navn, e-poster og beløp, så legg den et trygt sted.";
    render();
    return;
  }
  // Bare tallet kopieres, så det kan limes rett inn i Vipps eller nettbanken.
  if (action === "copy-amount") {
    const amount = Math.round(Number(button.dataset.amount) || 0);
    if (await copyAmount(amount)) {
      ui.error = "";
      ui.notice = `${formatKr(amount)} er kopiert. Lim inn beløpet i Vipps eller nettbanken, og trykk «Marker som betalt» etterpå.`;
    } else {
      ui.notice = "";
      ui.error = `Kunne ikke kopiere. Beløpet er ${formatKr(amount)}.`;
    }
    render();
    return;
  }
  // Vipps har ingen lenke som fyller inn mottaker og beløp for en privat overføring.
  // Beløpet kopieres, og Vipps-appen åpnes. Barnets telefonnummer lagres ikke.
  if (action === "open-vipps") {
    const amount = Math.round(Number(button.dataset.amount) || 0);
    const copied = await copyAmount(amount);
    ui.error = "";
    ui.notice = copied
      ? `${formatKr(amount)} er kopiert. Velg mottakeren i Vipps og lim inn beløpet. Trykk «Marker som betalt» når du er tilbake.`
      : `Beløpet er ${formatKr(amount)}. Velg mottakeren i Vipps og skriv inn beløpet. Trykk «Marker som betalt» når du er tilbake.`;
    render();
    openVipps(amount);
    return;
  }
  if (action === "save-reminder" || action === "clear-reminder") {
    const child = activeChild();
    if (!child) return;
    const clear = action === "clear-reminder";
    const weekday = clear ? null : Number(document.querySelector("#remind-day").value);
    const hour = clear ? null : Number(document.querySelector("#remind-hour").value);
    await commit(async () => {
      if (cloudChild()) {
        const { error } = await client.rpc("set_my_reminder", { weekday, hour, p_child: member?.childId || null });
        if (error) throw new Error(outdatedDatabase(error) ? OUTDATED_DATABASE : sentence(error.message));
        state = await reloadCloud(["children"]);
        remember();
      } else {
        setChildReminder(state, child.id, weekday, hour);
      }
      ui.notice = clear ? "Du bruker foreldrenes tid." : "Påminnelsen er lagret.";
    });
    return;
  }
  if (action === "test-notify") {
    try {
      const before = structuredClone(state);
      // Testvarselet lagrer skjemaet knappen står i, så nye emner er med.
      if (!applySettingsForm(button.closest("form"))) {
        render();
        return;
      }
      await persist(before);
      const sent = await publish(topics(...adultTopics(state), ...childrenOf(state).map((child) => child.ntfyTopic)), {
        title: "Test fra KryssAv",
        body: "Varslet virker. Da er telefonen klar.",
        tags: "hatched_chick",
      });
      ui.notice = sent ? "Testvarselet er sendt." : "Fant ingen emner, eller ntfy svarte ikke.";
    } catch (error) {
      ui.error = error.message || "Varslet ble ikke sendt.";
    }
    render();
  }
}

// I skyen lagres en vurdering samlet i databasen, med lås på uken (FUGL-02): approve_week lagrer
// oppgavene, bonusen, uken og utbetalingen, og send_back oppgavene og uken. Den vanlige lagringen
// brukes ikke, så en gammel skjerm kan ikke overskrive en vurdering. Mangler funksjonen, er databasen
// ikke oppdatert, og ingenting lagres. call gjør kallet og gir { error }.
async function saveReview(before, call) {
  if (mode !== "cloud" || role() !== "parent") return persist(before);
  quietUntil = Date.now() + 4000;
  const { error } = await call();
  if (error) {
    quietUntil = 0;
    // Ingenting er lagret. Uken lastes på nytt, så forelderen ser det som gjelder nå.
    try {
      state = await reloadCloud(REVIEW_TABLES);
      remember();
    } catch {
      // commit viser uken slik den var før vurderingen.
    }
    const text = outdatedDatabase(error) || missingFunction(error) ? OUTDATED_DATABASE : sentence(error.message);
    throw new Error(`${text} ${identityLine()}`);
  }
  try {
    state = await reloadCloud(REVIEW_TABLES);
  } catch {
    // Vurderingen er lagret. Den lokale kopien er den samme, så den blir stående.
  }
  remember();
}

// Varslene sendes først når godkjenningen er lagret.
async function approveWeek(periodId, thanks) {
  let messages = [];
  let approval = null;
  await commit(async () => {
    const result = approvePending(state, periodId, today(), new Date().toISOString(), thanks);
    if (!changed(result)) return false;
    approval = result;
    const payout = result.payout;
    const period = state.periods[payout.periodId];
    const child = planFor(state, period);
    const payer = payerName(payout.payer, adultsOf(state));
    const detail = payout.detail.map((item) => `${item.title}: ${formatKr(item.amountKr)}`).join("\n");
    const bonus = payout.bonusKr ? `\nBonus: ${formatKr(payout.bonusKr)}` : "";
    ui.notice = `Godkjent. ${payer} betaler ${formatKr(payout.amountKr)}.`;
    messages = [
      [[adultById(state, payout.payer)?.ntfyTopic], {
        title: `${child.name} skal ha penger`,
        body: `Godkjent for ${formatRange(period.start, period.end)}.\n\n${detail}${bonus}\n\nÅ betale: ${formatKr(payout.amountKr)}. ${payer} betaler.`,
        tags: "moneybag",
      }],
      // Takken står ikke i varselet. Barnet ser den i appen.
      [[child.ntfyTopic], {
        title: "Godkjent",
        body: `Så fint! Du fikk ${formatKr(payout.amountKr)}.${payout.thanks ? " Åpne appen, du har fått en hilsen." : ""}`,
        tags: "tada",
      }],
    ];
  }, async () => {
    for (const [list, message] of messages) await tell(list, message);
  }, (before) => saveReview(before, () => approveCloud(client, approval.payout, approval.instances.map((item) => item.id))));
}

// Varselet til barnet sendes først når tilbakesendingen er lagret.
async function sendBackItems(periodId, ids, note) {
  let message = null;
  let topic = null;
  let sent = null;
  await commit(async () => {
    const result = sendBack(state, periodId, ids, note, today());
    if (!changed(result)) return false;
    sent = { ids: result.instances.map((item) => item.id), note: result.note };
    const child = planFor(state, state.periods[periodId]);
    const weekItems = state.instances.filter((item) => item.periodId === periodId);
    const names = result.instances.map((item) => occurrenceLabel(item, weekItems, state.chores)).join(", ");
    const ending = result.missed ? " Uken er over, så dette gir ingen penger." : " Du kan rette det og sende inn på nytt.";
    ui.notice = result.missed ? `${names} er avvist og gir ingen penger.` : `${names} er sendt tilbake til ${child.name}.`;
    topic = child.ntfyTopic;
    message = { title: "Se på oppgaven igjen", body: `${result.note}\n\nGjelder: ${names}.${ending}`, tags: "pencil" };
  }, async () => {
    if (message) await tell([topic], message);
  }, (before) => saveReview(before, () => sendBackCloud(client, periodId, sent.ids, sent.note)));
}

function confirmSubmit(periodId) {
  const period = state.periods[periodId];
  if (!period) return false;
  const unchecked = state.instances.filter((item) => item.periodId === periodId && item.status === "open" && !item.checked).length;
  const shortGroup = groupsOf(choresFor(state, period.childId)).some((group) => (period.picks?.[group.name] || []).length < group.pick);
  if (!unchecked && !shortGroup) return true;
  return window.confirm("Noen oppgaver er ikke gjort. De blir stengt og gir ingen penger. Vil du sende inn uken likevel?");
}

function findMission(id) {
  return (state?.missions || []).find((item) => item.id === id) || null;
}

function childName(id) {
  return childById(state, id)?.name || "Barnet";
}

function missionPlacedText(id) {
  const mission = findMission(id);
  return mission?.instanceId ? "Arbeidsoppgaven ligger i listen din under Oppgaver." : "Arbeidsoppgaven kommer i listen din neste uke.";
}

function readMissionForm(form) {
  const value = (name) => form.querySelector(`[name="${name}"]`)?.value ?? "";
  return { title: value("title"), problem: value("problem"), solution: value("solution"), priceKr: value("price") };
}

async function signIn(action) {
  try {
    if (!client) {
      client = await createClient(window.KRYSSAV_CONFIG.supabaseUrl.trim(), window.KRYSSAV_CONFIG.supabaseAnonKey.trim());
    }
  } catch (error) {
    ui.error = "Fikk ikke kontakt med innloggingen. Prøv igjen om litt.";
    render();
    return;
  }
  if (action === "login") {
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectUrl(), queryParams: { prompt: "select_account" } },
    });
    if (error) {
      ui.error = "Google-innloggingen åpnet ikke. Bruk e-postkoden under.";
      render();
    }
    return;
  }
  // To trykk på «Send kode» skal ikke sende to e-poster, og ikke dele ett token fra Turnstile (CODE-03).
  if (ui.busy) return;
  if (action === "send-code") {
    const email = document.querySelector("#login-email")?.value.trim() || "";
    if (!email.includes("@")) {
      ui.error = "Skriv e-postadressen som er lagt inn i familien.";
      render();
      return;
    }
    ui.busy = true;
    ui.pendingEmail = email;
    ui.error = "";
    ui.notice = "Sender koden …";
    render();
    try {
      const captcha = await captchaToken();
      const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true, captchaToken: captcha } });
      ui.codeSent = !error;
      ui.error = error ? sendCodeError(error) : "";
      ui.notice = error ? "" : "Skriv koden fra e-posten her. Ikke åpne lenken i en annen fane.";
    } catch (error) {
      ui.notice = "";
      ui.error = sendCodeError(error);
    } finally {
      ui.busy = false;
    }
    render();
    return;
  }
  const token = document.querySelector("#login-code")?.value.trim() || "";
  ui.busy = true;
  try {
    const { error } = await client.auth.verifyOtp({ email: ui.pendingEmail, token, type: "email" });
    if (error) {
      ui.error = verifyCodeError(error);
      render();
    }
  } catch (error) {
    ui.error = verifyCodeError(error);
    render();
  } finally {
    ui.busy = false;
  }
}

// Cloudflare Turnstile (CAPTCHA) foran e-postkoden og koden fra en voksen.
// Av når turnstileSiteKey i config.js er tom. Hvert token brukes bare én gang, så hver innlogging får et nytt.
// Feiler Turnstile, sendes innloggingen uten token, og Supabase avgjør. Er CAPTCHA på der, avvises den
// med en feil som nevner captcha. Er den ikke på ennå, virker innloggingen som før.
const TURNSTILE_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let turnstileScript = null;
// Kallene står i kø. Hvert kall får sitt eget token, fordi Supabase bare godtar et token én gang (CODE-03).
let captchaQueue = Promise.resolve();

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!turnstileScript) {
    turnstileScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = TURNSTILE_URL;
      script.async = true;
      script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("captcha")));
      script.onerror = () => {
        turnstileScript = null;
        script.remove();
        reject(new Error("captcha"));
      };
      document.head.append(script);
    });
  }
  return turnstileScript;
}

function captchaToken() {
  const sitekey = String(window.KRYSSAV_CONFIG?.turnstileSiteKey || "").trim();
  if (!sitekey) return Promise.resolve(undefined);
  const next = captchaQueue.then(() => solveCaptcha(sitekey)).catch(() => undefined);
  captchaQueue = next;
  return next;
}

async function solveCaptcha(sitekey) {
  const turnstile = await loadTurnstile();
  let box = document.getElementById("captcha");
  if (!box) {
    box = document.createElement("div");
    box.id = "captcha";
    document.body.append(box);
  }
  return new Promise((resolve, reject) => {
    let widget = null;
    const finish = (fn) => (value) => {
      clearTimeout(timer);
      setTimeout(() => {
        if (widget !== null) turnstile.remove(widget);
      });
      fn(value);
    };
    const fail = finish(() => reject(new Error("captcha")));
    const timer = setTimeout(fail, 120000);
    try {
      widget = turnstile.render(box, {
        sitekey,
        appearance: "interaction-only",
        callback: finish(resolve),
        "error-callback": () => {
          fail();
          return true;
        },
        "expired-callback": fail,
        "timeout-callback": fail,
      });
    } catch {
      fail();
    }
  });
}

// Kode fra en voksen. Uten innlogging blir telefonen først en konto uten e-post.
// Feiler koden, er telefonen fortsatt logget inn, og kan prøve igjen uten å lage en ny konto.
async function joinWithCode(raw) {
  const code = String(raw || "").trim();
  ui.codeOpen = true;
  if (!code) {
    ui.error = "Skriv koden du har fått.";
    render();
    return;
  }
  if (ui.busy) return;
  ui.busy = true;
  bootstrapping = true;
  let message = "";
  try {
    if (!client) client = await createClient(window.KRYSSAV_CONFIG.supabaseUrl.trim(), window.KRYSSAV_CONFIG.supabaseAnonKey.trim());
    if (!session) {
      const captcha = await captchaToken();
      const { data, error } = await client.auth.signInAnonymously({ options: { captchaToken: captcha } });
      if (error || !data?.session) message = codeLoginError(error);
      else session = data.session;
    }
    if (session) {
      const { data, error } = await client.rpc("redeem_code", { p_code: code });
      if (error) message = missingFunction(error) ? OUTDATED_CODES : sentence(error.message);
      else if (!data?.ok) message = data?.message || "Koden virket ikke. Be en voksen om en ny kode.";
      else {
        localStorage.setItem(FAMILY_KEY, data.family_id);
        Object.assign(ui, { childId: null, tab: "oppgaver", screen: null, joinCode: null, codeOpen: false, error: "" });
        ui.notice = data.role === "parent" ? "Du er med i familien som forelder." : "Du er med i familien.";
      }
    }
  } catch {
    message = "Fikk ikke kontakt med innloggingen. Prøv igjen om litt.";
  } finally {
    bootstrapping = false;
    ui.busy = false;
  }
  if (session) await queueRefresh();
  if (message) {
    ui.error = message;
    render();
  }
}

// Ny familie. Den som oppretter den, blir forelder, og barnet blir det første barnet.
async function createFamily(form) {
  if (ui.busy) return;
  const field = (name) => String(form.elements.namedItem(name)?.value || "").trim();
  const name = field("familyName");
  const child = field("childName");
  ui.busy = true;
  try {
    const { data, error } = await client.rpc("create_family", { p_name: name, p_adult: field("adultName"), p_child: child });
    if (error) {
      ui.error = missingFunction(error) ? OUTDATED_CODES : sentence(error.message);
      render();
      return;
    }
    localStorage.setItem(FAMILY_KEY, data);
    Object.assign(ui, { childId: null, tab: "oppgaver", screen: null, joinCode: null, preview: false, error: "" });
    ui.notice = `${name} er opprettet. Legg inn oppgavene til ${child} under Oppgaver.`;
  } finally {
    ui.busy = false;
  }
  await queueRefresh();
}

// Bytter til en annen familie kontoen er med i. Rollen kan være en annen der.
async function switchFamily(id) {
  const family = ui.families.find((item) => item.id === id);
  if (!family || id === familyId()) return;
  reloads.forget();
  localStorage.setItem(FAMILY_KEY, id);
  Object.assign(ui, { childId: null, tab: "oppgaver", screen: null, joinCode: null, preview: false, reorder: false, expandedId: null, error: "" });
  ui.notice = family.name ? `Du ser nå ${family.name}.` : "";
  await queueRefresh();
}

// En kode for et barn eller en voksen. Den vises én gang. En kode for et barn gjelder i 15 minutter,
// en kode for en voksen i 5 (SEC-11). Den som bruker en kode for en voksen, blir forelder og ser alt,
// så appen spør først.
async function makeCode(who) {
  if (ui.busy || !familyId()) return;
  const parent = who === "parent";
  const child = parent ? null : childById(state, who);
  if (!parent && !child) {
    ui.error = "Velg hvem koden er for.";
    render();
    return;
  }
  if (parent && !confirm("Den som bruker koden, blir forelder og ser alt i familien. Koden gjelder i 5 minutter. Lag koden?")) return;
  ui.busy = true;
  try {
    const params = parent ? { p_family: familyId(), p_role: "parent" } : { p_family: familyId(), p_role: "child", p_child: child.id };
    const { data, error } = await client.rpc("create_join_code", params);
    if (error) {
      ui.joinCode = null;
      ui.error = missingFunction(error) ? OUTDATED_CODES : sentence(error.message);
    } else {
      ui.error = "";
      ui.joinCode = { code: data.code, role: parent ? "parent" : "child", label: parent ? "en voksen" : child.name, until: clockTime(data.expires_at) };
    }
  } finally {
    ui.busy = false;
  }
  render();
}

// Svar på en invitasjon (SEC-06). Nei takk fjerner e-posten fra familielisten.
async function answerInvite(family, accept, name) {
  if (ui.busy || !client || !family) return;
  if (!accept && !confirm(`Si nei takk til ${name || "familien"}? E-posten din fjernes fra listen deres.`)) return;
  ui.busy = true;
  try {
    const { data, error } = await client.rpc(accept ? "accept_invite" : "decline_invite", { p_family: family });
    if (error) {
      ui.error = missingFunction(error) ? OUTDATED_DATABASE : sentence(error.message);
      render();
      return;
    }
    if (accept) {
      localStorage.setItem(FAMILY_KEY, data?.family_id || family);
      Object.assign(ui, { childId: null, tab: "oppgaver", screen: null, joinCode: null, preview: false });
      ui.notice = name ? `Du er med i ${name}.` : "Du er med i familien.";
    } else {
      ui.notice = "Du sa nei takk.";
    }
    ui.error = "";
  } finally {
    ui.busy = false;
  }
  await queueRefresh();
}

// Sletter et barn med alt som er barnets. I skyen gjør databasen det samlet (delete_child).
async function deleteChild(id) {
  const child = childById(state, id);
  if (!child || ui.busy) return;
  if (!confirm(`Slette ${child.name} for godt? Ukene, pengene, anbudene, sparemålene, kontoene og oppgavene bare ${child.name} har, slettes. Det kan ikke angres. Telefonen laster ned alt familien har først.`)) return;
  downloadBeforeDelete();
  if (mode !== "cloud") {
    await commit(() => {
      const result = removeChild(state, id);
      if (!result.ok) {
        ui.error = result.message;
        return false;
      }
      Object.assign(ui, { screen: null, childId: null, error: "" });
      ui.notice = `${child.name} er slettet.`;
    });
    return;
  }
  ui.busy = true;
  try {
    const { error } = await client.rpc("delete_child", { p_family: familyId(), p_child: id });
    if (error) {
      ui.error = missingFunction(error) ? OUTDATED_DATABASE : sentence(error.message);
      render();
      return;
    }
    Object.assign(ui, { screen: null, childId: null, error: "" });
    ui.notice = `${child.name} er slettet. Det som ble lastet ned, ligger på denne telefonen.`;
  } finally {
    ui.busy = false;
  }
  await queueRefresh();
}

// Sletter hele familien. Navnet må skrives, og databasen sjekker det samme (delete_family).
async function deleteFamily(typed) {
  if (ui.busy || mode !== "cloud" || !familyId() || !state) return;
  const name = String(state.familyName || "");
  if (String(typed || "").trim().toLowerCase() !== name.trim().toLowerCase()) {
    ui.error = `Skriv «${name}» for å slette familien.`;
    render();
    return;
  }
  if (!confirm(`Slette ${name}? Ingen kommer inn i familien lenger. En forelder kan angre i sju dager, og så slettes alt for godt. Telefonen laster ned alt familien har først.`)) return;
  downloadBeforeDelete();
  ui.busy = true;
  try {
    const { error } = await client.rpc("delete_family", { p_family: familyId(), p_name: typed });
    if (error) {
      ui.error = missingFunction(error) ? OUTDATED_DATABASE : sentence(error.message);
      render();
      return;
    }
    localStorage.removeItem(FAMILY_KEY);
    Object.assign(ui, { childId: null, tab: "oppgaver", screen: null, joinCode: null, preview: false, error: "" });
    ui.notice = `${name} er slettet. Du kan angre i sju dager.`;
  } finally {
    ui.busy = false;
  }
  await queueRefresh();
}

// Henter tilbake en familie som er slettet de siste sju dagene (restore_family, fra 1.12.0).
async function restoreFamily(family, name) {
  if (ui.busy || !client || !family) return;
  ui.busy = true;
  try {
    const { data, error } = await client.rpc("restore_family", { p_family: family });
    if (error) {
      ui.error = missingFunction(error) ? OUTDATED_DATABASE : sentence(error.message);
      render();
      return;
    }
    localStorage.setItem(FAMILY_KEY, data?.family_id || family);
    Object.assign(ui, { childId: null, tab: "oppgaver", screen: null, joinCode: null, preview: false, error: "" });
    ui.notice = name ? `${name} er hentet tilbake.` : "Familien er hentet tilbake.";
  } finally {
    ui.busy = false;
  }
  await queueRefresh();
}

// Før et barn eller familien slettes, lastes alt familien har ned, slik som under Mer → Konto og personvern.
// Filen lages av det som er lastet på denne telefonen, og sendes ingen steder.
function downloadBeforeDelete() {
  if (!state) return;
  const data = JSON.stringify(exportFamily(state, new Date().toISOString()), null, 2);
  download(`kryssav-${today()}-for-sletting.json`, data, "application/json");
}

function clockTime(iso) {
  return new Date(iso).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Oslo" });
}

async function onSubmit(form) {
  const kind = form.dataset.form;
  if (kind === "join-code") {
    await joinWithCode(form.elements.namedItem("code")?.value);
    return;
  }
  if (kind === "create-family") {
    await createFamily(form);
    return;
  }
  if (kind === "switch-family") {
    await switchFamily(form.elements.namedItem("family")?.value);
    return;
  }
  if (kind === "make-code") {
    await makeCode(form.elements.namedItem("who")?.value);
    return;
  }
  if (kind === "delete-family") {
    await deleteFamily(form.elements.namedItem("confirm")?.value);
    return;
  }
  if (kind === "propose-mission") {
    if (ui.preview) {
      ui.notice = "Dette er bare en forhåndsvisning. Ingenting lagres.";
      render();
      return;
    }
    const child = activeChild();
    if (!child) return;
    const input = readMissionForm(form);
    ui.missionDraft = input;
    await commit(async () => {
      const checked = validateMission(input);
      if (!changed(checked)) return false;
      if (cloudChild()) {
        await childDo("propose_mission", {
          title: checked.mission.title,
          problem: checked.mission.problem,
          solution: checked.mission.solution,
          price_kr: checked.mission.priceKr,
        });
      } else if (!changed(proposeMission(state, child.id, input))) {
        return false;
      }
      ui.missionDraft = null;
      ui.notice = "Forslaget er sendt. En voksen svarer deg.";
      const { title, problem, solution, priceKr } = checked.mission;
      await tell(topics(...adultTopics(state)), {
        title: `Nytt anbud fra ${child.name}`,
        body: `${title}: ${formatKr(priceKr)}\n\nProblemet: ${problem}\nLøsningen: ${solution}\n\nSvar under Godkjenn.`,
        tags: "bulb",
      });
    });
    return;
  }
  if (kind === "set-goal") {
    if (ui.preview) {
      ui.notice = "Dette er bare en forhåndsvisning. Ingenting lagres.";
      render();
      return;
    }
    const child = activeChild();
    if (!child) return;
    const input = { title: form.querySelector('[name="title"]').value, targetKr: form.querySelector('[name="target"]').value };
    await commit(async () => {
      const checked = validateGoal(input);
      if (!changed(checked)) return false;
      if (cloudChild()) {
        await childDo("set_goal", { title: checked.goal.title, target_kr: checked.goal.targetKr });
      } else if (!changed(setGoal(state, child.id, input))) {
        return false;
      }
      ui.notice = `Sparemålet er lagret: ${checked.goal.title}, ${formatKr(checked.goal.targetKr)}.`;
    });
    return;
  }
  // Enter i motbudsfeltet sender motbudet.
  if (kind === "mission-answer") {
    form.querySelector('[data-action="counter-mission"]')?.click();
    return;
  }
  if (kind === "add-chore") {
    await commit(() => {
      const result = upsertChore(state, { title: form.title.value, amountKr: form.amount.value, childId: activeChild()?.id });
      if (!changed(result)) return false;
      form.reset();
    });
    return;
  }
  if (kind === "add-duty") {
    await commit(() => {
      const result = upsertDuty(state, { title: form.title.value, childId: activeChild()?.id });
      if (!changed(result)) return false;
    });
    return;
  }
  if (kind === "save-chore") {
    const input = readChoreForm(form);
    const before = state ? structuredClone(state) : null;
    await commit(() => {
      const result = upsertChore(state, input);
      if (!changed(result)) return false;
      const missed = missingChoreAmount(before, state, result.chore);
      if (missed) throw new Error(`Beløpet for ${missed.title} ble ikke med i det som sendes til Supabase.`);
      ui.screen = null;
    });
    return;
  }
  if (kind === "save-duty") {
    await commit(() => {
      const result = upsertDuty(state, {
        id: form.dataset.id || undefined,
        position: form.dataset.position === "" ? undefined : Number(form.dataset.position),
        title: form.title.value,
        childId: form.querySelector('[name="who"]')?.value || null,
      });
      if (!changed(result)) return false;
      ui.screen = null;
    });
    return;
  }
  if (kind === "save-child") {
    await commit(() => {
      const result = upsertChild(state, readChildForm(form));
      if (!changed(result)) return false;
      chooseChild(result.child.id);
      ui.screen = null;
      ui.notice = form.dataset.id ? `${result.child.name} er lagret.` : `${result.child.name} er lagt til. Legg inn oppgaver under Oppgaver.`;
    });
    return;
  }
  if (kind === "save-settings") {
    await commit(() => {
      const result = applySettingsForm(form);
      if (!result) return false;
      ui.notice = result.added ? "Den nye voksne er lagt til." : "Innstillingene er lagret.";
    });
    return;
  }
  if (kind === "add-email") {
    await commit(() => {
      const email = form.email.value.trim().toLowerCase();
      if (!email.includes("@")) {
        ui.error = "Skriv en ekte e-postadresse.";
        return false;
      }
      const role = form.role.value === "child" ? "child" : "parent";
      if (role !== "parent" && ownEmail(email)) {
        ui.error = "Du kan ikke gjøre din egen konto til en barnekonto. Be en annen forelder gjøre det.";
        return false;
      }
      const childId = role === "child" ? form.childId?.value || childrenOf(state)[0]?.id || null : null;
      if (role === "child" && !childById(state, childId)) {
        ui.error = "Legg til barnet under Barna først, og velg det her.";
        return false;
      }
      const displayName = form.displayName.value.trim();
      if (displayName.length > LIMITS.accountNameChars) {
        ui.error = `Navnet kan ha ${LIMITS.accountNameChars} tegn.`;
        return false;
      }
      if (!state.allowedEmails.some((item) => item.email === email) && state.allowedEmails.length >= LIMITS.accounts) {
        ui.error = `Familien kan ha høyst ${LIMITS.accounts} kontoer.`;
        return false;
      }
      state.allowedEmails = state.allowedEmails.filter((item) => item.email !== email);
      state.allowedEmails.push({ email, role, displayName, childId });
    });
    return;
  }
  if (kind === "approve") {
    // En beskjed er skrevet på en rad, men ikke sendt. Spør før alt godkjennes.
    const unsent = [...form.querySelectorAll("textarea[name^='note-']")].some((field) => field.value.trim());
    if (unsent && !confirm("Du har skrevet en beskjed på en oppgave, men ikke sendt den tilbake. Godkjenne alt likevel?")) return;
    await approveWeek(form.dataset.period, form.thanks?.value || "");
  }
}

// Mer har to skjemaer som lagres på samme måte. Felt som ikke står i skjemaet, beholdes.
function readSettings(form) {
  const field = (name) => form.elements.namedItem(name);
  return {
    reminderWeekday: field("reminderWeekday")?.value ?? state.settings.reminderWeekday,
    reminderHour: field("reminderHour")?.value ?? state.settings.reminderHour,
    autoSubmit: field("autoSubmit") ? field("autoSubmit").checked : state.settings.autoSubmit,
  };
}

// Navnet på familien, de voksne slik de står i skjemaet, og en ny voksen.
function readFamily(form) {
  const field = (name) => form.elements.namedItem(name);
  return {
    name: field("familyName")?.value ?? state.familyName,
    adults: adultsOf(state).map((adult) => ({
      id: adult.id,
      name: field(`adultName-${adult.id}`)?.value ?? adult.name,
      ntfyTopic: field(`adultTopic-${adult.id}`)?.value ?? adult.ntfyTopic,
    })),
    newAdult: field("newAdult")?.value || "",
  };
}

// Lagrer familien og påminnelsen. Gir false og viser feilen hvis noe mangler.
function applySettingsForm(form) {
  const result = updateFamily(state, readFamily(form));
  if (!changed(result)) return false;
  updateSettings(state, readSettings(form));
  return result;
}

function chooseChild(id) {
  if (!id) return;
  ui.childId = id;
  localStorage.setItem("kryssav-barn", id);
}

function startConfetti() {
  const canvas = document.querySelector("#confetti");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const context = canvas.getContext("2d");
  const pieces = Array.from({ length: 36 }, () => ({
    x: Math.random(),
    y: Math.random() * -0.2,
    s: 4 + Math.random() * 6,
    v: 0.004 + Math.random() * 0.008,
    color: ["#ffc83d", "#ff7455", "#ffb3c0", "#3cb371", "#fff"][Math.floor(Math.random() * 5)],
  }));
  let frame = 0;
  const tick = () => {
    if (!document.body.contains(canvas) || frame > 80) return;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const piece of pieces) {
      piece.y += piece.v;
      context.fillStyle = piece.color;
      context.fillRect(piece.x * canvas.width, piece.y * canvas.height, piece.s, piece.s * 0.6);
    }
    frame += 1;
    requestAnimationFrame(tick);
  };
  tick();
}

function refreshInstall() {
  if (ui.authView === "loading" || ui.busy || ui.screen || typing()) return;
  render();
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  refreshInstall();
});

window.addEventListener("appinstalled", () => {
  installPrompt = null;
  refreshInstall();
});

window.matchMedia("(display-mode: standalone)").addEventListener?.("change", refreshInstall);

// Telefonen kan ha sovet med appen åpen. Da kan sanntid ha falt ut, og listen lastes på nytt.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && mode === "cloud" && session && state) scheduleReload();
});

if ("serviceWorker" in navigator) {
  let reloading = false;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || reloading) return;
    if (unsavedInput() || ui.missionDraft) return;
    reloading = true;
    location.reload();
  });
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => {});
  });
}

boot();
