import { osloHour, osloToday, reminderPlan, weekdayOf } from "../js/logic.js";
import { stateFromTables } from "../js/map.js";
import { publish } from "../js/notify.js";
import { PAGE_SIZE, readAllPages } from "../js/storage.js";
import { restBase, restErrorHint } from "./rest.mjs";

const url = process.env.SUPABASE_URL || "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const force = process.env.FORCE === "1";

if (!url || !key) {
  // En planlagt kjøring uten hemmeligheter skal bli rød, så ingen tror at påminnelsen virker.
  // Startet for hånd (eller lokalt) er det bare en advarsel.
  const scheduled = process.env.GITHUB_EVENT_NAME === "schedule";
  console.log(`::${scheduled ? "error" : "warning"}::SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY mangler under Settings → Secrets and variables → Actions. Ingen påminnelse er sendt.`);
  process.exit(scheduled ? 1 : 0);
}

const api = restBase(url);

async function rest(path, options = {}) {
  const response = await fetch(`${api}/${path}`, {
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

// Leser hele tabellen side for side. Content-Range «0-999/1234» sier hvor mange rader det er i alt.
function restAll(table, order) {
  return readAllPages(async (from) => {
    const path = `${table}?select=*&order=${order}&offset=${from}&limit=${PAGE_SIZE}`;
    const response = await fetch(`${api}/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
    });
    if (!response.ok) throw new Error(`${path} → ${response.status} ${await response.text()}`);
    const total = Number((response.headers.get("content-range") || "").split("/")[1]);
    return { rows: await response.json(), total };
  });
}

// Skriver en forklaring i loggen og stopper med rødt.
function explain(error) {
  const hint = restErrorHint(error?.message);
  if (hint) console.log(`::error::${hint}`);
  throw error;
}

await rest("rpc/maintain_periods", { method: "POST", body: "{}" }).catch(explain);

let rows;
try {
  rows = await Promise.all([
    restAll("families", "id"),
    restAll("adults", "family_id,id"),
    restAll("children", "position,id"),
    restAll("chores", "id"),
    restAll("periods", "id"),
    restAll("chore_instances", "id"),
    restAll("reminder_log", "child_id,day"),
  ]);
} catch (error) {
  explain(error);
}
const [families, adults, children, chores, periods, instances, reminders] = rows;

if (!families.length) {
  console.log("Ingen familier i databasen. Kjør supabase/schema.sql.");
  process.exit(0);
}

const now = new Date();
const today = osloToday(now);
const hour = osloHour(now);
let childCount = 0;
// Repoet er offentlig, og loggen fra Actions kan leses av alle. Loggen har derfor bare tall:
// aldri navn, id-er eller hvorfor et barn ikke fikk påminnelse (det sier hvor barnet bor).
const counts = { sent: 0, tests: 0, skipped: 0, failed: 0 };

// Hver familie har sine egne barn, oppgaver og emner. Radene deles opp etter family_id.
const inFamily = (list, familyId) => list.filter((row) => row.family_id === familyId);

for (const family of families) {
  const state = stateFromTables({
    family,
    adults: inFamily(adults, family.id),
    children: inFamily(children, family.id),
    chores: inFamily(chores, family.id),
    duties: [],
    periods: inFamily(periods, family.id),
    instances: inFamily(instances, family.id),
    payouts: [],
    dutyChecks: [],
    reminders: inFamily(reminders, family.id),
    emails: [],
  });
  childCount += state.children.length;

  // Hvert barn har sin egen uke, sin egen tid og sitt eget emne. Ett barn som feiler, stopper ikke de andre.
  for (const child of state.children) {
    const plan = reminderPlan(state, child.id, today, hour, weekdayOf(today), force);
    if (!plan.send) {
      counts.skipped += 1;
      continue;
    }
    const sent = await publish(plan.topics, { title: plan.title, body: plan.body, tags: "alarm_clock" });
    if (!sent) {
      // Dagen er ikke merket, så neste kjøring kan prøve igjen.
      counts.failed += 1;
      continue;
    }
    if (force) {
      // Et testvarsel bruker ikke opp kveldens påminnelse.
      counts.tests += 1;
      continue;
    }
    await rest("reminder_log", {
      method: "POST",
      body: JSON.stringify({ family_id: family.id, child_id: child.id, day: today }),
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    });
    counts.sent += 1;
  }
}

console.log(`Påminnelser: ${counts.sent} sendt, ${counts.tests} testvarsler, ${counts.skipped} ikke nå, ${counts.failed} feilet. ${families.length} ${families.length === 1 ? "familie" : "familier"}, ${childCount} barn.`);
if (counts.failed) {
  console.log("::error::ntfy svarte ikke på alle emnene. Neste kjøring prøver igjen.");
  process.exit(1);
}
