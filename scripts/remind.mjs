import { osloHour, osloToday, reminderPlan, weekdayOf } from "../js/logic.js";
import { stateFromTables } from "../js/map.js";
import { publish } from "../js/notify.js";

const url = process.env.SUPABASE_URL || "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const force = process.env.FORCE === "1";

if (!url || !key) {
  // ::warning:: vises som et gult varsel på kjøringen i GitHub Actions.
  console.log("::warning::SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY mangler under Settings → Secrets and variables → Actions. Ingen påminnelse er sendt.");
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

await rest("rpc/maintain_periods", { method: "POST", body: "{}" });

const read = { method: "GET", headers: { Prefer: "return=representation" } };
const [settingsRows, chores, periods, instances, reminders] = await Promise.all([
  rest("settings?select=*&id=eq.1", read),
  rest("chores?select=*", read),
  rest("periods?select=*", read),
  rest("chore_instances?select=*", read),
  rest("reminder_log?select=*", read),
]);

if (!settingsRows.length) {
  console.log("Ingen innstillinger i databasen. Kjør supabase/schema.sql.");
  process.exit(0);
}

const state = stateFromTables({
  settings: settingsRows[0],
  chores,
  duties: [],
  periods,
  instances,
  payouts: [],
  dutyChecks: [],
  reminders,
  emails: [],
});

const now = new Date();
const today = osloToday(now);
const plan = reminderPlan(state, today, osloHour(now), weekdayOf(today), force);
if (!plan.send) {
  console.log(`Ingen påminnelse: ${plan.reason}.`);
  process.exit(0);
}

const sent = await publish(plan.topics, { title: plan.title, body: plan.body, tags: "alarm_clock" });
if (!sent) {
  console.error("ntfy svarte ikke på alle emnene. Dagen er ikke merket, så neste time kan prøve igjen.");
  process.exit(1);
}
if (force) {
  console.log(`Testvarsel sendt om ${plan.openCount} oppgaver. Kveldens påminnelse er ikke brukt opp.`);
  process.exit(0);
}
await rest("reminder_log", { method: "POST", body: JSON.stringify({ day: today }), headers: { Prefer: "resolution=ignore-duplicates,return=minimal" } });
console.log(`Sendte påminnelse om ${plan.openCount} oppgaver.`);
