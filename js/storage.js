import { blankState, normalizeSettings } from "./logic.js";
import {
  choreFromRow,
  dutyFromRow,
  emailFromRow,
  instanceFromRow,
  payoutFromRow,
  periodFromRow,
  settingsFromRow,
  tablesFromState,
} from "./map.js";

export const LOCAL_KEY = "fugl-arbeidsliste-v1";

export function isConfigured(config = globalThis.FUGL_CONFIG) {
  const url = String(config?.supabaseUrl || "").trim();
  const key = String(config?.supabaseAnonKey || "").trim();
  if (!url || !key) return false;
  if (/YOUR-|DIN-|BYTT|example/i.test(url) || /YOUR-|DIN-|BYTT/i.test(key)) return false;
  return url.startsWith("https://") && url.includes(".supabase.co");
}

function asArray(value, fallback) {
  return Array.isArray(value) ? value : fallback;
}

export function hydrate(parsed) {
  const state = blankState();
  if (!parsed || typeof parsed !== "object") return state;
  state.settings = normalizeSettings(parsed.settings || {});
  state.chores = asArray(parsed.chores, state.chores).map((chore) => choreFromRow({
    id: chore.id,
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
  }));
  state.duties = asArray(parsed.duties, []).map((duty) => dutyFromRow({
    id: duty.id,
    title: duty.title,
    position: duty.position ?? 0,
    active: duty.active,
  }));
  state.periods = {};
  for (const period of Object.values(parsed.periods || {})) {
    const normalized = periodFromRow({
      id: period.id,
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
    chore_id: item.choreId || item.chore_id || null,
    origin_period_id: item.originPeriodId || item.origin_period_id,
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
    amount_kr: item.amountKr ?? item.amount_kr ?? 0,
    bonus_kr: item.bonusKr ?? item.bonus_kr ?? 0,
    chore_kr: item.choreKr ?? item.chore_kr ?? 0,
    payer: item.payer,
    detail: item.detail || [],
    paid: item.paid,
    paid_at: item.paidAt || item.paid_at || null,
    created_at: item.createdAt || item.created_at,
  }));
  state.dutyChecks = parsed.dutyChecks || {};
  state.reminderLog = asArray(parsed.reminderLog, []);
  state.allowedEmails = asArray(parsed.allowedEmails, []).map((item) => emailFromRow({
    email: item.email,
    role: item.role,
    display_name: item.displayName || item.display_name || "",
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

export async function createClient(url, key) {
  const { createClient: create } = await import("https://esm.sh/@supabase/supabase-js@2.49.1");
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

async function expectOk(result) {
  if (result.error) throw result.error;
  return result.data;
}

async function syncRows(client, table, rows, key = "id") {
  const existing = await expectOk(client.from(table).select(key));
  const keep = new Set(rows.map((row) => row[key]));
  const remove = (existing || []).map((row) => row[key]).filter((id) => !keep.has(id));
  if (remove.length) await expectOk(client.from(table).delete().in(key, remove));
  if (rows.length) await expectOk(client.from(table).upsert(rows));
}

export async function loadCloud(client) {
  const [settings, chores, duties, periods, instances, payouts, dutyChecks, reminders, emails] = await Promise.all([
    client.from("settings").select("*").eq("id", 1).maybeSingle(),
    client.from("chores").select("*"),
    client.from("duties").select("*"),
    client.from("periods").select("*"),
    client.from("chore_instances").select("*"),
    client.from("payouts").select("*"),
    client.from("duty_checks").select("*"),
    client.from("reminder_log").select("*"),
    client.from("allowed_emails").select("*"),
  ]);
  for (const result of [settings, chores, duties, periods, instances, payouts, dutyChecks, reminders, emails]) {
    if (result.error) throw result.error;
  }
  if (!settings.data) {
    throw new Error("Fant ingen innstillinger. Kjør supabase/schema.sql i Supabase.");
  }
  const { stateFromTables } = await import("./map.js");
  return stateFromTables({
    settings: settings.data,
    chores: chores.data,
    duties: duties.data,
    periods: periods.data,
    instances: instances.data,
    payouts: payouts.data,
    dutyChecks: dutyChecks.data,
    reminders: reminders.data,
    emails: emails.data,
  });
}

export async function saveCloud(client, state, role) {
  const tables = tablesFromState(state);
  if (role === "parent") {
    await syncRows(client, "periods", tables.periods);
    await syncRows(client, "chore_instances", tables.instances);
    await syncRows(client, "duty_checks", tables.dutyChecks);
    await syncRows(client, "chores", tables.chores);
    await syncRows(client, "duties", tables.duties);
    await syncRows(client, "payouts", tables.payouts);
    await syncRows(client, "allowed_emails", tables.emails, "email");
    await expectOk(client.from("settings").upsert(tables.settings));
    return;
  }
  if (tables.periods.length) await expectOk(client.from("periods").upsert(tables.periods));
  if (tables.instances.length) await expectOk(client.from("chore_instances").upsert(tables.instances));
  await syncRows(client, "duty_checks", tables.dutyChecks);
  const existing = await expectOk(client.from("chore_instances").select("id,status"));
  const keep = new Set(tables.instances.map((row) => row.id));
  const remove = (existing || []).filter((row) => row.status === "open" && !keep.has(row.id)).map((row) => row.id);
  if (remove.length) await expectOk(client.from("chore_instances").delete().in("id", remove));
}

export function redirectUrl() {
  return new URL(".", window.location.href).href;
}
