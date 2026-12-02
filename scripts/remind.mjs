import { markReminded, materialize, osloHour, osloToday, reminderPlan, weekdayOf } from "../js/logic.js";
import { stateFromTables, tablesFromState } from "../js/map.js";
import { publish } from "../js/notify.js";

const url = process.env.SUPABASE_URL || "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

if (!url || !key) {
  console.log("Supabase-hemmeligheter mangler. Hopper over påminnelsen.");
  process.exit(0);
}

async function rest(path, options = {}) {
  const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
      ...(options.headers || {}),
    },
  });
  if (!response.ok) throw new Error(`${path} → ${response.status} ${await response.text()}`);
  if (response.status === 204) return [];
  const text = await response.text();
  return text ? JSON.parse(text) : [];
}

async function loadTable(name) {
  return rest(`${name}?select=*`, { method: "GET", headers: { Prefer: "return=representation" } });
}

async function sync(name, rows, idKey = "id") {
  const existing = await rest(`${name}?select=${idKey}`, { method: "GET", headers: { Prefer: "return=representation" } });
  const keep = new Set(rows.map((row) => row[idKey]));
  const remove = existing.map((row) => row[idKey]).filter((id) => !keep.has(id));
  if (remove.length) {
    const list = remove.map((id) => `"${String(id).replaceAll('"', "")}"`).join(",");
    await rest(`${name}?${idKey}=in.(${list})`, { method: "DELETE" });
  }
  if (rows.length) await rest(name, { method: "POST", body: JSON.stringify(rows) });
}

const [settingsRows, chores, duties, periods, instances, payouts, dutyChecks, reminders, emails] = await Promise.all([
  loadTable("settings"),
  loadTable("chores"),
  loadTable("duties"),
  loadTable("periods"),
  loadTable("chore_instances"),
  loadTable("payouts"),
  loadTable("duty_checks"),
  loadTable("reminder_log"),
  loadTable("allowed_emails"),
]);

if (!settingsRows.length) {
  console.log("Ingen innstillinger i databasen. Kjør supabase/schema.sql.");
  process.exit(0);
}

const state = stateFromTables({
  settings: settingsRows[0],
  chores,
  duties,
  periods,
  instances,
  payouts,
  dutyChecks,
  reminders,
  emails,
});

const now = new Date();
const today = osloToday(now);
const before = JSON.stringify(state);
materialize(state, today);
const plan = reminderPlan(state, today, osloHour(now), weekdayOf(today), process.env.FORCE === "1");
if (plan.send) {
  const sent = await publish(plan.topics, { title: plan.title, body: plan.body, tags: "alarm_clock" });
  if (!sent) throw new Error("ntfy svarte ikke.");
  markReminded(state, today);
  console.log(`Sendte påminnelse om ${plan.openCount} oppgaver.`);
} else {
  console.log(`Ingen påminnelse: ${plan.reason}.`);
}

if (JSON.stringify(state) !== before) {
  const tables = tablesFromState(state);
  await sync("periods", tables.periods);
  await sync("chore_instances", tables.instances);
  await sync("duty_checks", tables.dutyChecks);
  await sync("payouts", tables.payouts);
  await sync("reminder_log", tables.reminders, "day");
  await rest("settings", { method: "POST", body: JSON.stringify(tables.settings) });
}
