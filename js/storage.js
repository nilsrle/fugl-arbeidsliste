import { DEFAULT_ADULTS, blankState, formatMoment, normalizeAdult, normalizeChild, normalizeSettings, upgradeLegacyState } from "./logic.js";
import {
  choreFromRow,
  dutyFromRow,
  emailFromRow,
  goalFromRow,
  instanceFromRow,
  missionFromRow,
  payoutFromRow,
  payoutToRow,
  periodFromRow,
  settingsFromRow,
  tablesFromState,
} from "./map.js";

export const LOCAL_KEY = "kryssav-v1";

export function isConfigured(config = globalThis.KRYSSAV_CONFIG) {
  const url = String(config?.supabaseUrl || "").trim();
  const key = String(config?.supabaseAnonKey || "").trim();
  if (!url || !key) return false;
  if (/YOUR-|DIN-|BYTT|example/i.test(url) || /YOUR-|DIN-|BYTT/i.test(key)) return false;
  return url.startsWith("https://") && url.includes(".supabase.co");
}

function asArray(value, fallback) {
  return Array.isArray(value) ? value : fallback;
}

export function hydrate(raw) {
  const state = blankState();
  if (!raw || typeof raw !== "object") return state;
  const parsed = upgradeLegacyState(raw);
  if (typeof parsed.familyId === "string" && parsed.familyId) state.familyId = parsed.familyId;
  if (typeof parsed.familyName === "string" && parsed.familyName.trim()) state.familyName = parsed.familyName;
  // Før 1.5.0 lå emnene til Nils og Mamma i innstillingene.
  if (Array.isArray(parsed.adults) && parsed.adults.length) {
    state.adults = parsed.adults.map((adult, index) => normalizeAdult(adult, index));
  } else {
    const old = parsed.settings || {};
    const topics = { nils: old.ntfyNils, mor: old.ntfyMor };
    state.adults = DEFAULT_ADULTS.map((adult) => ({ ...adult, ntfyTopic: String(topics[adult.id] || "").trim() }));
  }
  state.settings = normalizeSettings(parsed.settings || {});
  const children = asArray(parsed.children, []).map((child, index) => normalizeChild(child, index));
  if (children.length) state.children = children;
  state.chores = asArray(parsed.chores, state.chores).map((chore) => choreFromRow({
    id: chore.id,
    child_id: chore.childId ?? chore.child_id ?? null,
    title: chore.title,
    amount_kr: chore.amountKr ?? chore.amount_kr ?? 0,
    position: chore.position ?? 0,
    active: chore.active,
    done_criteria: chore.doneCriteria || chore.done_criteria || [],
    instructions: chore.instructions || "",
    instruction_image: chore.instructionImage || chore.instruction_image || null,
    eget_omrade: chore.egetOmrade || chore.eget_omrade,
    choice_group: chore.choiceGroup || chore.choice_group || null,
    choice_pick: chore.choicePick ?? chore.choice_pick ?? null,
    icon: chore.icon || null,
  }));
  state.duties = asArray(parsed.duties, []).map((duty) => dutyFromRow({
    id: duty.id,
    child_id: duty.childId ?? duty.child_id ?? null,
    title: duty.title,
    position: duty.position ?? 0,
    active: duty.active,
  }));
  state.periods = {};
  for (const period of Object.values(parsed.periods || {})) {
    const normalized = periodFromRow({
      id: period.id,
      child_id: period.childId || period.child_id || null,
      start_date: period.start || period.start_date,
      end_date: period.end || period.end_date,
      period_index: period.index ?? period.period_index ?? 0,
      payer_override: period.payerOverride || period.payer_override || null,
      bonus_awarded: period.bonusAwarded || period.bonus_awarded,
      feedback: period.feedback || null,
      picks: period.picks || {},
      requirements: period.requirements || { fixedIds: [], groups: [] },
      requirements_frozen: period.requirementsFrozen || period.requirements_frozen,
      menu_created: period.menuCreated || period.menu_created,
      closed: period.closed,
    });
    state.periods[normalized.id] = normalized;
  }
  state.instances = asArray(parsed.instances, []).map((item) => instanceFromRow({
    id: item.id,
    period_id: item.periodId || item.period_id,
    child_id: item.childId || item.child_id || null,
    chore_id: item.choreId || item.chore_id || null,
    mission_id: item.missionId || item.mission_id || null,
    origin_period_id: item.originPeriodId || item.origin_period_id,
    shared: item.shared,
    taken_by: item.takenBy || item.taken_by || null,
    title: item.title,
    amount_kr: item.amountKr ?? item.amount_kr ?? 0,
    done_criteria: item.doneCriteria || item.done_criteria || [],
    criteria_done: item.criteriaDone || item.criteria_done || [],
    instructions: item.instructions || "",
    instruction_image: item.instructionImage || item.instruction_image || null,
    eget_omrade: item.egetOmrade || item.eget_omrade,
    choice_group: item.choiceGroup || item.choice_group || null,
    sort_order: item.sortOrder ?? item.sort_order ?? 0,
    status: item.status,
    checked: item.checked,
    submitted_on: item.submittedOn || item.submitted_on || null,
    review_note: item.reviewNote || item.review_note || null,
  }));
  state.payouts = asArray(parsed.payouts, []).map((item) => payoutFromRow({
    id: item.id,
    period_id: item.periodId || item.period_id,
    child_id: item.childId || item.child_id || null,
    amount_kr: item.amountKr ?? item.amount_kr ?? 0,
    bonus_kr: item.bonusKr ?? item.bonus_kr ?? 0,
    chore_kr: item.choreKr ?? item.chore_kr ?? 0,
    payer: item.payer,
    detail: item.detail || [],
    paid: item.paid,
    paid_at: item.paidAt || item.paid_at || null,
    created_at: item.createdAt || item.created_at,
    thanks: item.thanks || null,
  }));
  state.dutyChecks = parsed.dutyChecks || {};
  state.reminderLog = asArray(parsed.reminderLog, []);
  state.allowedEmails = asArray(parsed.allowedEmails, []).map((item) => emailFromRow({
    email: item.email,
    role: item.role,
    display_name: item.displayName || item.display_name || "",
    child_id: item.childId || item.child_id || null,
  }));
  state.missions = asArray(parsed.missions, [])
    .filter((item) => item && item.id && (item.childId || item.child_id))
    .map((item) => missionFromRow({
      id: item.id,
      child_id: item.childId || item.child_id,
      title: item.title || "",
      problem: item.problem || "",
      solution: item.solution || "",
      price_kr: item.priceKr ?? item.price_kr ?? 0,
      offer_kr: item.offerKr ?? item.offer_kr ?? null,
      amount_kr: item.amountKr ?? item.amount_kr ?? null,
      status: item.status || "proposed",
      parent_note: item.parentNote || item.parent_note || null,
      instance_id: item.instanceId || item.instance_id || null,
      created_at: item.createdAt || item.created_at || null,
      decided_at: item.decidedAt || item.decided_at || null,
    }));
  state.goals = asArray(parsed.goals, [])
    .filter((item) => item && item.id && (item.childId || item.child_id))
    .map((item) => goalFromRow({
      id: item.id,
      child_id: item.childId || item.child_id,
      title: item.title || "",
      target_kr: item.targetKr ?? item.target_kr ?? 0,
      started_at: item.startedAt || item.started_at || null,
      ended_at: item.endedAt || item.ended_at || null,
    }));
  return state;
}

export function loadLocal() {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return blankState();
    return hydrate(JSON.parse(raw));
  } catch {
    return blankState();
  }
}

export function saveLocal(state) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
}

// Supabase-biblioteket ligger i vendor/ (fra 1.20.0, PERF-11 og SEC-09). Før ble det hentet fra esm.sh ved
// oppstart, uten integritetssjekk. Versjonen står i filnavnet. Se docs/arkitektur.md for hvordan det bygges.
export async function createClient(url, key) {
  const { createClient: create } = await import("../vendor/supabase-js-2.120.0.js");
  return create(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: "pkce",
      storage: localStorage,
    },
  });
}

export function explainSaveError(error, table) {
  const code = String(error?.code || "");
  const raw = [error?.message, error?.details, error?.hint].filter(Boolean).join(" ");
  if (code === "42501" || /row-level security/i.test(raw)) {
    return `Databasen avviste lagringen av ${table}. Bare en innlogget forelder kan endre dette.`;
  }
  if (/JWT|not authenticated|PGRST301|invalid claim/i.test(raw)) {
    return `Innloggingen er utløpt, så ${table} ble ikke lagret. Logg inn på nytt.`;
  }
  return `Kunne ikke lagre ${table}. ${raw || "Ukjent feil fra Supabase."}`;
}

function storedAmount(value) {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && /^-?\d+$/.test(value)) return Number(value);
  return null;
}

function rejectedWrite(table, sent, returned) {
  const got = Array.isArray(returned) ? returned.length : 0;
  return new Error(`Supabase returnerte ${got} av ${sent.length} rader for ${table}. Ingenting ble bekreftet lagret.`);
}

function confirmUpsert(sent, returned, table) {
  if (!Array.isArray(returned) || returned.length < sent.length) throw rejectedWrite(table, sent, returned);
  if (table !== "chores") return returned;
  for (const row of sent) {
    // En endring som ikke gjelder beløpet, har ikke beløpet med (SAVE-01).
    if (!("amount_kr" in row)) continue;
    const back = returned.find((item) => item.id === row.id);
    const wanted = storedAmount(row.amount_kr);
    const actual = back ? storedAmount(back.amount_kr) : null;
    if (!back || wanted === null || actual === null || wanted !== actual) {
      // Databasen svarer med hele raden, også navnet, selv når bare beløpet ble sendt.
      const name = back?.title || row.title || row.id;
      const got = !back ? "ingen rad" : actual === null ? "et tomt beløp" : `${actual} kr`;
      throw new Error(`Beløpet for ${name} ble ikke skrevet til public.chores. Supabase svarte med ${got}, ikke ${wanted ?? row.amount_kr} kr.`);
    }
  }
  return returned;
}

export function missingChoreAmount(before, after, chore) {
  const previous = before?.chores?.find((item) => item.id === chore.id);
  if (previous && storedAmount(previous.amountKr) === storedAmount(chore.amountKr)) return null;
  const plan = planCloudSave(before, after).chores;
  const row = plan.upserts.find((item) => item.id === chore.id) || plan.patches.find((item) => item.id === chore.id)?.patch;
  if (row && storedAmount(row.amount_kr) === storedAmount(chore.amountKr)) return null;
  return chore;
}

async function expectWrite(result, table, sent) {
  if (result.error) throw new Error(explainSaveError(result.error, table));
  return confirmUpsert(sent, result.data, table);
}

// Kolonnene som er endret på en rad. Verdiene sammenlignes som JSON, også lister og objekter.
function changedColumns(old, row) {
  const changed = {};
  for (const [column, value] of Object.entries(row)) {
    if (JSON.stringify(old[column]) !== JSON.stringify(value)) changed[column] = value;
  }
  return changed;
}

// Nye rader sendes hele (upserts). På en rad som finnes, sendes bare kolonnene som er endret (patches),
// så det en annen har skrevet i de andre kolonnene, blir stående. Før 1.19.0 gjaldt det bare ukene og
// oppgavene i uken. Da kunne en forelder som endret navnet på barnet, sette tilbake påminnelsen en annen
// nettopp hadde endret, og det samme for oppgavene i katalogen (SAVE-01).
function rowDiff(beforeRows, afterRows, key = "id") {
  const before = new Map((beforeRows || []).map((row) => [row[key], row]));
  const after = new Map((afterRows || []).map((row) => [row[key], row]));
  const upserts = [];
  const patches = [];
  const remove = [];
  for (const [id, row] of after) {
    const old = before.get(id);
    if (old && JSON.stringify(old) === JSON.stringify(row)) continue;
    if (old) {
      const changed = changedColumns(old, row);
      if (Object.keys(changed).length) patches.push({ id, patch: changed });
      continue;
    }
    upserts.push(row);
  }
  for (const id of before.keys()) {
    if (!after.has(id)) remove.push(id);
  }
  return { upserts, patches, remove };
}

export function planCloudSave(beforeState, afterState) {
  const after = tablesFromState(afterState);
  const before = beforeState
    ? tablesFromState(beforeState)
    : { adults: [], children: [], chores: [], duties: [], periods: [], missions: [], instances: [], payouts: [], dutyChecks: [], emails: [], settings: null };
  return {
    adults: rowDiff(before.adults, after.adults),
    children: rowDiff(before.children, after.children),
    chores: rowDiff(before.chores, after.chores),
    duties: rowDiff(before.duties, after.duties),
    // Barnet skriver også ukene og oppgavene i uken (child_action), så en gammel kopi må ikke
    // overskrive barnets avhuking (DATA-01).
    periods: rowDiff(before.periods, after.periods),
    missions: rowDiff(before.missions, after.missions),
    instances: rowDiff(before.instances, after.instances),
    payouts: rowDiff(before.payouts, after.payouts),
    dutyChecks: rowDiff(before.dutyChecks, after.dutyChecks),
    emails: rowDiff(before.emails, after.emails, "email"),
    settings: settingsDiff(before.settings, after.settings),
  };
}

// Familiens rad: bare det som er endret, med id-en, så to foreldre kan endre hver sin innstilling.
function settingsDiff(before, after) {
  if (!after) return null;
  if (!before) return after;
  const changed = changedColumns(before, after);
  return Object.keys(changed).length ? { ...changed, id: after.id } : null;
}

function rejectedDelete(table) {
  return new Error(`Supabase avviste slettingen i ${table}. Raden ligger fortsatt der. Bare en innlogget forelder kan slette.`);
}

// Med familie spør og sletter appen bare i familien som er åpen. Samme e-post kan stå i flere familier.
function scoped(query, familyId) {
  return familyId ? query.eq("family_id", familyId) : query;
}

// Rollen i familien som er åpen. Uten familie (eldre database) gjelder rollen kontoen har.
export async function familyRole(client, familyId) {
  return familyId ? client.rpc("family_role", { f: familyId }) : client.rpc("member_role");
}

async function confirmRemoved(client, table, key, ids, familyId) {
  const still = await scoped(client.from(table).select(key).in(key, ids), familyId);
  if (still.error) throw new Error(explainSaveError(still.error, table));
  const left = new Set((still.data || []).map((row) => row[key]));
  if (ids.some((id) => left.has(id))) throw rejectedDelete(table);
  const role = await familyRole(client, familyId);
  if (role.error) throw new Error(explainSaveError(role.error, table));
  if (role.data !== "parent") {
    throw new Error(`Supabase bekreftet ikke slettingen i ${table}. Innlogget rolle er ikke forelder.`);
  }
}

export function returnedColumns(table, key = "id") {
  return table === "chores" ? "id,title,amount_kr" : key;
}

async function applyPlan(client, table, diff, key = "id", familyId = null) {
  // Id-ene til de voksne og e-postene gjelder bare i familien. Andre id-er er felles for alle familiene.
  const familyKey = (key === "email" || table === "adults") && familyId;
  const { upserts, remove } = diff;
  if (remove.length) {
    const deleted = await scoped(client.from(table).delete().in(key, remove), familyId).select(key);
    if (deleted.error) throw new Error(explainSaveError(deleted.error, table));
    const gone = new Set((deleted.data || []).map((row) => row[key]));
    const missing = remove.filter((id) => !gone.has(id));
    if (missing.length) await confirmRemoved(client, table, key, missing, familyId);
  }
  // Svaret trenger bare nøkkelen, og for katalogen navnet og beløpet (confirmUpsert). Før kom hele
  // raden tilbake, også bildet (PERF-12, fra 1.20.0).
  const returning = returnedColumns(table, key);
  if (upserts.length) {
    const conflict = familyKey ? `family_id,${key}` : key;
    await expectWrite(await client.from(table).upsert(upserts, { onConflict: conflict }).select(returning), table, upserts);
  }
  // Like endringer på flere rader sendes samlet, for eksempel nytt beløp på alle åpne kopier av en oppgave.
  const groups = new Map();
  for (const { id, patch } of diff.patches || []) {
    const text = JSON.stringify(patch);
    if (!groups.has(text)) groups.set(text, { patch, ids: [] });
    groups.get(text).ids.push(id);
  }
  for (const { patch, ids } of groups.values()) {
    const query = scoped(client.from(table).update(patch).in(key, ids), familyId);
    await expectWrite(await query.select(returning), table, ids.map((id) => ({ [key]: id, ...patch })));
  }
}

// Svarer databasen at children-tabellen eller en ny kolonne mangler, er ikke schema.sql kjørt etter oppdateringen.
export function outdatedDatabase(error) {
  const text = [error?.code, error?.message, error?.details, error?.hint].filter(Boolean).join(" ");
  return /42P01|42703|PGRST202|PGRST204|PGRST205|schema cache|does not exist|children|child_id|missions|mission_id|families|family_id|family_role|adults/i.test(text);
}

export const OUTDATED_DATABASE = "Databasen er ikke oppdatert til denne versjonen av appen. Kjør hele supabase/schema.sql på nytt i Supabase → SQL Editor.";

// Versjonen av supabase/schema.sql som denne versjonen av appen trenger. Den samme står nederst i
// schema.sql. js/storage.test.js sjekker at de er like.
export const DB_VERSION = "1.20.0";

// Versjonen i databasen, om den kan sende varsler (notify, fra 1.9.0) og når påminnelsen kjørte sist
// (reminderRanAt, fra 1.14.0). version "" betyr at tabellen mangler (eldre enn 1.7.0), og null at den
// ikke kunne leses. notify og reminderRanAt er null når databasen er eldre eller ikke kunne leses.
export async function schemaInfo(client) {
  const { data, error } = await client.from("schema_version").select("*").limit(1);
  if (error) {
    return { version: outdatedDatabase(error) || /schema_version/i.test(error.message || "") ? "" : null, notify: null, reminderRanAt: null };
  }
  const row = data?.[0] || {};
  return {
    version: String(row.version || ""),
    notify: typeof row.notify === "boolean" ? row.notify : null,
    reminderRanAt: typeof row.reminder_ran_at === "string" && row.reminder_ran_at ? row.reminder_ran_at : null,
  };
}

export async function schemaVersion(client) {
  return (await schemaInfo(client)).version;
}

function versionParts(version) {
  return String(version).split(".").map((part) => Number.parseInt(part, 10) || 0);
}

export function olderVersion(version, wanted) {
  const have = versionParts(version);
  const need = versionParts(wanted);
  for (let index = 0; index < Math.max(have.length, need.length); index += 1) {
    const a = have[index] || 0;
    const b = need[index] || 0;
    if (a !== b) return a < b;
  }
  return false;
}

// Beskjeden til foreldrene når databasen er eldre enn appen. Tom når alt er i orden eller ukjent.
export function databaseWarning(version, wanted = DB_VERSION) {
  if (version === null || version === undefined) return "";
  if (version && !olderVersion(version, wanted)) return "";
  const have = version ? `på versjon ${version}` : "eldre enn 1.7.0";
  return `Databasen er ${have}, og appen trenger ${wanted}. Kjør hele supabase/schema.sql på nytt i Supabase → SQL Editor. Til det er gjort, kan noe mangle.`;
}

// Fra 1.9.0 varsler databasen de voksne når barnet sender inn uken, sender et anbud eller svarer på et
// motbud. Det krever pg_net. Uten det får foreldrene denne beskjeden. Tom når alt er i orden eller ukjent.
export function notifyWarning(info) {
  if (info?.notify !== false) return "";
  return "Dere får ikke varsel når barnet sender inn uken eller et anbud. Slå på pg_net i Supabase → Database → Extensions, og kjør hele supabase/schema.sql på nytt.";
}

// OPS-03: påminnelsen lagrer hver gang den har kjørt (fra 1.14.0). Den skal kjøre to ganger i timen.
// Har den ikke kjørt på tre timer, får foreldrene beskjed, for da kan en påminnelse ha falt bort.
// Tom når den har kjørt nylig, eller når databasen ikke vet det ennå.
export const REMINDER_STALE_HOURS = 3;

export function reminderWarning(info, now = new Date()) {
  const ran = Date.parse(info?.reminderRanAt || "");
  if (!Number.isFinite(ran)) return "";
  if (now.getTime() - ran <= REMINDER_STALE_HOURS * 60 * 60 * 1000) return "";
  return `Påminnelsen har ikke kjørt siden ${formatMoment(info.reminderRanAt)}. Barna og den som betaler, får ikke påminnelse før den kjører igjen.`;
}

// Supabase gir høyst max_rows rader per svar (1000 som standard) og sier ikke fra når resten mangler.
export const PAGE_SIZE = 1000;

// Leser side for side til alle radene er med. fetchPage(from, to) gir { rows, total }.
// Uten total stopper den etter første side.
export async function readAllPages(fetchPage, pageSize = PAGE_SIZE) {
  const rows = [];
  for (;;) {
    const { rows: page, total } = await fetchPage(rows.length, rows.length + pageSize - 1);
    rows.push(...page);
    if (!page.length || !Number.isFinite(total) || rows.length >= total) return rows;
  }
}

// Sorterer på primærnøkkelen, så sidene ikke overlapper eller hopper over rader.
// Med familyId leses bare familiens rader. En konto kan være med i flere familier.
export async function selectAll(client, table, order, familyId = null) {
  try {
    const data = await readAllPages(async (from, to) => {
      let query = scoped(client.from(table).select("*", { count: "exact" }), familyId);
      for (const column of order) query = query.order(column);
      const { data: rows, error, count } = await query.range(from, to);
      if (error) throw error;
      return { rows: rows || [], total: count };
    });
    return { data, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

// Tabellene appen leser, hvor de står i tables, sorteringen og primærnøkkelen (fra 1.20.0, PERF-08).
// live er tabellene appen følger i sanntid. Familielisten og påminnelsesloggen er ikke med i sanntid,
// og de leses bare når hele familien lastes.
export const CLOUD_TABLES = {
  adults: { key: "adults", order: ["position", "id"], live: true },
  children: { key: "children", order: ["position", "id"], live: true },
  chores: { key: "chores", order: ["id"], live: true },
  duties: { key: "duties", order: ["id"], live: true },
  periods: { key: "periods", order: ["id"], live: true },
  chore_instances: { key: "instances", order: ["id"], live: true },
  payouts: { key: "payouts", order: ["id"], live: true },
  duty_checks: { key: "dutyChecks", order: ["id"], live: true },
  reminder_log: { key: "reminders", order: ["child_id", "day"], live: false },
  allowed_emails: { key: "emails", order: ["email"], live: false },
  missions: { key: "missions", order: ["id"], live: true },
  goals: { key: "goals", order: ["id"], live: true },
};

// Leser alle tabellene i familien som er åpen, som rader fra databasen. stateFromTables i js/map.js
// gjør dem om til appens state. Familiens rad i public.families har påminnelsen og emnene.
export async function loadTables(client, familyId) {
  if (!familyId) throw new Error(OUTDATED_DATABASE);
  const names = Object.keys(CLOUD_TABLES);
  const [family, ...results] = await Promise.all([
    client.from("families").select("*").eq("id", familyId).maybeSingle(),
    ...names.map((table) => selectAll(client, table, CLOUD_TABLES[table].order, familyId)),
  ]);
  const byName = Object.fromEntries(names.map((table, index) => [table, results[index]]));
  // Sparemålene kom i 1.8.0. Mangler tabellen, virker resten av appen, og foreldrene får beskjed om
  // å kjøre schema.sql (databaseWarning).
  const goals = byName.goals;
  if (goals.error && outdatedDatabase(goals.error)) Object.assign(goals, { data: [], error: null });
  for (const result of [family, ...results]) {
    if (result.error && outdatedDatabase(result.error)) throw new Error(OUTDATED_DATABASE);
    if (result.error) throw result.error;
  }
  if (!family.data) {
    throw new Error("Fant ikke familien. Logg ut og inn igjen, eller kjør supabase/schema.sql på nytt i Supabase.");
  }
  const tables = { family: family.data };
  for (const table of names) tables[CLOUD_TABLES[table].key] = byName[table].data;
  return tables;
}

// Leser familien som er åpen.
export async function loadCloud(client, familyId) {
  const tables = await loadTables(client, familyId);
  const { stateFromTables } = await import("./map.js");
  return stateFromTables(tables);
}

// Sorterer som Postgres: stigende, og tomme verdier til slutt.
function compareRows(order) {
  return (a, b) => {
    for (const column of order) {
      const left = a[column];
      const right = b[column];
      if (left === right) continue;
      if (left == null) return 1;
      if (right == null) return -1;
      return left < right ? -1 : 1;
    }
    return 0;
  };
}

// Så mange id-er spørres om i én forespørsel. Holder adressen kort.
export const ROW_BATCH = 100;

// Oppdaterer tablesFromState-radene med endringene fra sanntid (fra 1.20.0, PERF-08). For hver tabell
// leses bare radene hendelsene gjelder, med id. En rad som ikke kommer tilbake, er slettet eller ikke
// lenger synlig, og fjernes. En sletting har bare primærnøkkelen. Den kan gjelde en annen familie, for
// Supabase filtrerer ikke slettinger. Id-ene er unike på tvers av familiene, unntatt de voksne, der
// family_id er med i nøkkelen og sjekkes. Mangler id-en, leses hele tabellen. Gir en ny tables.
export async function refreshRows(client, familyId, tables, changes) {
  const next = { ...tables };
  const work = new Map();
  let family = false;
  for (const change of changes || []) {
    if (change.table === "families") {
      family = true;
      continue;
    }
    const spec = CLOUD_TABLES[change.table];
    if (!spec) throw new Error(`Ukjent tabell fra sanntid: ${change.table}`);
    if (!work.has(change.table)) work.set(change.table, { fetch: new Set(), remove: new Set(), whole: false });
    const item = work.get(change.table);
    const row = change.type === "DELETE" ? change.old : change.row;
    if (row?.family_id && row.family_id !== familyId) continue;
    if (!row || row.id == null) {
      item.whole = true;
      continue;
    }
    if (change.type === "DELETE") item.remove.add(row.id);
    else item.fetch.add(row.id);
  }
  if (family) {
    const { data, error } = await client.from("families").select("*").eq("id", familyId).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("Fant ikke familien. Logg ut og inn igjen.");
    next.family = data;
  }
  for (const [table, item] of work) {
    const spec = CLOUD_TABLES[table];
    if (item.whole) {
      const { data, error } = await selectAll(client, table, spec.order, familyId);
      if (error) throw error;
      next[spec.key] = data;
      continue;
    }
    const ids = [...item.fetch];
    const fetched = [];
    for (let from = 0; from < ids.length; from += ROW_BATCH) {
      const { data, error } = await scoped(client.from(table).select("*").in("id", ids.slice(from, from + ROW_BATCH)), familyId);
      if (error) throw error;
      fetched.push(...(data || []));
    }
    const gone = new Set([...item.fetch, ...item.remove]);
    next[spec.key] = (tables[spec.key] || []).filter((row) => !gone.has(row.id)).concat(fetched).sort(compareRows(spec.order));
  }
  return next;
}

// Legger det som nettopp ble lagret, inn i radene appen har lest (fra 1.20.0, PERF-08). Hendelsene fra
// sanntid for lagringen kommer litt senere og henter radene slik databasen har dem. Til da skal ikke en
// annen hendelse eller en handling som leser noen av tabellene, vise den gamle versjonen. Gir en ny tables.
export function applySaved(tables, plan) {
  const next = { ...tables };
  for (const spec of Object.values(CLOUD_TABLES)) {
    const diff = plan[spec.key];
    if (!diff) continue;
    const key = spec.key === "emails" ? "email" : "id";
    const rows = new Map((tables[spec.key] || []).map((row) => [row[key], row]));
    for (const id of diff.remove || []) rows.delete(id);
    for (const row of diff.upserts || []) rows.set(row[key], { ...rows.get(row[key]), ...row });
    for (const { id, patch } of diff.patches || []) {
      if (rows.has(id)) rows.set(id, { ...rows.get(id), ...patch });
    }
    next[spec.key] = [...rows.values()].sort(compareRows(spec.order));
  }
  if (plan.settings && tables.family) next.family = { ...tables.family, ...plan.settings };
  return next;
}

// Lagrer forskjellen mellom beforeState og afterState. Gir planen, så appen kan oppdatere radene den har lest.
export async function saveCloud(client, beforeState, afterState) {
  const familyId = afterState.familyId || null;
  if (!familyId) throw new Error(OUTDATED_DATABASE);
  if (beforeState?.familyId && beforeState.familyId !== familyId) {
    throw new Error("Familien ble byttet under lagringen. Ingenting ble lagret. Prøv igjen.");
  }
  const plan = planCloudSave(beforeState, afterState);
  await applyPlan(client, "adults", plan.adults, "id", familyId);
  await applyPlan(client, "children", plan.children, "id", familyId);
  await applyPlan(client, "chores", plan.chores, "id", familyId);
  await applyPlan(client, "duties", plan.duties, "id", familyId);
  // Utbetalingen lagres før uken og oppgavene. Id-en er laget av oppgavene som ble godkjent,
  // så feiler resten, kan forelderen godkjenne på nytt og få den samme raden, ikke en til.
  // Andre veien ville oppgavene stått som godkjent uten utbetaling.
  await applyPlan(client, "payouts", plan.payouts, "id", familyId);
  await applyPlan(client, "periods", plan.periods, "id", familyId);
  // Et oppdrag lagres før oppgaven som peker på det.
  await applyPlan(client, "missions", plan.missions, "id", familyId);
  await applyPlan(client, "chore_instances", plan.instances, "id", familyId);
  await applyPlan(client, "duty_checks", plan.dutyChecks, "id", familyId);
  await applyPlan(client, "allowed_emails", plan.emails, "email", familyId);
  if (plan.settings) {
    const { id, ...row } = plan.settings;
    const result = await client.from("families").update(row).eq("id", id).select("id");
    await expectWrite(result, "familiens innstillinger", [plan.settings]);
  }
  return plan;
}

// Godkjenningen lagres samlet av approve_week i databasen: oppgavene, bonusen, uken og utbetalingen.
// ids er oppgavene forelderen så. Svarer databasen med feil, er ingenting lagret.
export async function approveCloud(client, payout, ids) {
  const { error } = await client.rpc("approve_week", { p_payout: payoutToRow(payout), p_ids: [...ids] });
  return { error: error || null };
}

// Tilbakesendingen lagres samlet av send_back (fra 1.13.0, FUGL-02): oppgavene og uken, med samme lås
// på uken som approve_week. Venter ikke alle oppgavene lenger, avviser databasen hele tilbakesendingen.
export async function sendBackCloud(client, periodId, ids, note) {
  const { data, error } = await client.rpc("send_back", { p_period: periodId, p_ids: [...ids], p_note: note });
  return { data: data || null, error: error || null };
}

// Funksjonen finnes ikke før schema.sql er kjørt på nytt.
// Innlogging med kode bruker en konto uten e-post i Supabase (Anonymous Sign-Ins).
// Er det ikke slått på, eller krever Supabase en CAPTCHA, sier feilen hva som må gjøres.
export function codeLoginError(error) {
  const text = [error?.code, error?.message].filter(Boolean).join(" ");
  if (/anonymous/i.test(text) && /disabled/i.test(text)) {
    return "Innlogging med kode er ikke slått på ennå. Logg inn med e-post, eller be en voksen slå på Anonymous Sign-Ins i Supabase.";
  }
  if (/captcha/i.test(text)) return "Sjekken mot roboter (CAPTCHA) gikk ikke gjennom. Prøv igjen.";
  return "Fikk ikke logget inn med koden. Prøv igjen om litt.";
}

// Hvorfor e-postkoden ikke ble sendt (OPS-04, fra 1.15.0). Før sto det bare «Kunne ikke sende koden.».
// Uten egen e-posttjeneste (SMTP) i Supabase sendes koden bare til medlemmer av Supabase-teamet, og
// Supabase sender da få e-poster i timen. Feilen sier hva brukeren kan gjøre i stedet.
export function sendCodeError(error) {
  const text = [error?.code, error?.message, error?.name].filter(Boolean).join(" ");
  if (/not.?authori[sz]ed/i.test(text)) {
    return "Koden kan ikke sendes til denne adressen ennå. Logg inn med Google, eller be en voksen i familien om en kode.";
  }
  if (/over_email_send_rate_limit|email rate limit/i.test(text)) {
    return "Det er sendt for mange koder den siste timen. Logg inn med Google, eller prøv igjen senere.";
  }
  if (/over_request_rate_limit|only request this after|rate limit|too many/i.test(text) || error?.status === 429) {
    return "Du har nettopp bedt om en kode. Vent et minutt, og se etter e-posten først.";
  }
  if (/signups? not allowed|signup_disabled|otp_disabled/i.test(text)) {
    return "Denne adressen kan ikke logge inn med e-postkode. Logg inn med Google, eller be en voksen i familien om en kode.";
  }
  if (/email_address_invalid|invalid format|validate email/i.test(text)) {
    return "E-postadressen ser ikke riktig ut. Sjekk den og prøv igjen.";
  }
  if (/captcha/i.test(text)) return codeLoginError(error);
  if (/failed to fetch|network|load failed/i.test(text)) return "Fikk ikke kontakt. Sjekk nettet og prøv igjen.";
  return "Kunne ikke sende koden. Prøv igjen om litt, eller logg inn med Google.";
}

// Hvorfor koden fra e-posten ikke ga innlogging.
export function verifyCodeError(error) {
  const text = [error?.code, error?.message].filter(Boolean).join(" ");
  if (/rate limit|too many|only request this after/i.test(text) || error?.status === 429) {
    return "For mange forsøk. Vent et minutt og prøv igjen.";
  }
  if (/failed to fetch|network|load failed/i.test(text)) return "Fikk ikke kontakt. Sjekk nettet og prøv igjen.";
  return "Koden stemte ikke. Be om en ny og prøv igjen.";
}

// Databasen er eldre enn 1.10.0 og kjenner ikke koder og nye familier.
export const OUTDATED_CODES = "Databasen kjenner ikke koder og nye familier ennå. En forelder må kjøre supabase/schema.sql på nytt.";

export function missingFunction(error) {
  const text = [error?.code, error?.message, error?.details, error?.hint].filter(Boolean).join(" ");
  return /PGRST202|42883|Could not find the function/i.test(text);
}

export function redirectUrl() {
  return new URL(".", window.location.href).href;
}
