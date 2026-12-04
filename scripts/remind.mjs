import { osloHour, osloToday, reminderPlan, weekdayOf } from "../js/logic.js";
import { stateFromTables } from "../js/map.js";
import { publish } from "../js/notify.js";
import { PAGE_SIZE, readAllPages } from "../js/storage.js";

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

// Leser hele tabellen side for side. Content-Range «0-999/1234» sier hvor mange rader det er i alt.
function restAll(table, order) {
  return readAllPages(async (from) => {
    const path = `${table}?select=*&order=${order}&offset=${from}&limit=${PAGE_SIZE}`;
    const response = await fetch(`${url.replace(/\/$/, "")}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
    });
    if (!response.ok) throw new Error(`${path} → ${response.status} ${await response.text()}`);
    const total = Number((response.headers.get("content-range") || "").split("/")[1]);
    return { rows: await response.json(), total };
  });
}

await rest("rpc/maintain_periods", { method: "POST", body: "{}" });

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
  if (/children|child_id|families|family_id|adults/.test(error.message)) {
    console.log("::error::Databasen er ikke oppdatert. Kjør hele supabase/schema.sql på nytt i Supabase → SQL Editor.");
  }
  throw error;
}
const [families, adults, children, chores, periods, instances, reminders] = rows;

if (!families.length) {
  console.log("Ingen familier i databasen. Kjør supabase/schema.sql.");
  process.exit(0);
}

const now = new Date();
const today = osloToday(now);
const hour = osloHour(now);
let failed = false;
let childCount = 0;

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
      console.log(`${child.name}: ingen påminnelse (${plan.reason}).`);
      continue;
    }
    const sent = await publish(plan.topics, { title: plan.title, body: plan.body, tags: "alarm_clock" });
    if (!sent) {
      console.error(`${child.name}: ntfy svarte ikke på alle emnene. Dagen er ikke merket, så neste kjøring kan prøve igjen.`);
      failed = true;
      continue;
    }
    if (force) {
      console.log(`${child.name}: testvarsel sendt om ${plan.openCount} ${plan.openCount === 1 ? "oppgave" : "oppgaver"}. Kveldens påminnelse er ikke brukt opp.`);
      continue;
    }
    await rest("reminder_log", {
      method: "POST",
      body: JSON.stringify({ family_id: family.id, child_id: child.id, day: today }),
      headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    });
    console.log(`${child.name}: sendte påminnelse om ${plan.openCount} ${plan.openCount === 1 ? "oppgave" : "oppgaver"}.`);
  }
}

if (!childCount) console.log("Ingen barn i databasen. Legg til et barn under Mer → Barna.");
if (failed) process.exit(1);
