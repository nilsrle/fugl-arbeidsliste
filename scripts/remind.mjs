import { osloHour, osloToday, payerReminders, reminderPlan, weekdayOf } from "../js/logic.js";
import { stateFromTables } from "../js/map.js";
import { createHash } from "node:crypto";
import { publish, publishEach } from "../js/notify.js";
import { PAGE_SIZE, readAllPages } from "../js/storage.js";
import { publicError, restBase, restErrorHint, restFailure, restJson } from "./rest.mjs";

const url = process.env.SUPABASE_URL || "";
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const force = process.env.FORCE === "1";
// Bare for testene: en falsk ntfy-server. I Actions er den aldri satt, og varslene går til ntfy.sh.
const ntfyServer = process.env.NTFY_SERVER || "https://ntfy.sh/";

if (!url || !key) {
  // En vanlig kjøring i Actions uten hemmeligheter skal bli rød, så ingen tror at påminnelsen virker.
  // Fra 1.14.0 starter workeren i Cloudflare jobben med workflow_dispatch, ikke schedule, så det er
  // FORCE som skiller. Et testvarsel startet for hånd, eller en kjøring lokalt, gir bare en advarsel.
  const scheduled = process.env.GITHUB_ACTIONS === "true" && !force;
  console.log(`::${scheduled ? "error" : "warning"}::SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY mangler under Settings → Secrets and variables → Actions. Ingen påminnelse er sendt.`);
  process.exit(scheduled ? 1 : 0);
}

const api = restBase(url);

// Loggen er offentlig (FUGL-03). En feil som ikke er fanget, skrives med publicError: operasjonen,
// HTTP-statusen og en kjent feilkode, aldri svarteksten. Kjøringen blir rød.
function fail(error) {
  console.log(`::error::Påminnelsen stoppet: ${publicError(error)}`);
  const hint = restErrorHint(error);
  if (hint) console.log(`::error::${hint}`);
  process.exit(1);
}
process.on("uncaughtException", fail);
process.on("unhandledRejection", fail);

// Det faste navnet på operasjonen i loggen: tabellen eller funksjonen, uten filter og sider.
const operationOf = (path) => String(path).split("?")[0];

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
  if (!response.ok) throw await restFailure(operationOf(path), response);
  if (response.status === 204) return [];
  return restJson(operationOf(path), response);
}

// Leser hele tabellen side for side. Content-Range «0-999/1234» sier hvor mange rader det er i alt.
// filter er et filter fra PostgREST, for eksempel «&paid=eq.false». columns er kolonnene som trengs.
function restAll(table, order, filter = "", columns = "*") {
  return readAllPages(async (from) => {
    const path = `${table}?select=${columns}${filter}&order=${order}&offset=${from}&limit=${PAGE_SIZE}`;
    const response = await fetch(`${api}/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
    });
    if (!response.ok) throw await restFailure(table, response);
    const total = Number((response.headers.get("content-range") || "").split("/")[1]);
    return { rows: await restJson(table, response), total };
  });
}

await rest("rpc/maintain_periods", { method: "POST", body: "{}" }).catch(fail);

// Fra 1.12.0: familier som ble slettet for mer enn sju dager siden, slettes for godt. Med en eldre
// database sendes påminnelsene likevel, og loggen sier hva som må gjøres. Loggen har bare tallet.
const purged = await rest("rpc/purge_deleted_families", {
  method: "POST",
  body: "{}",
  headers: { Prefer: "return=representation" },
}).catch((error) => {
  console.log(`::warning::Slettede familier er ikke slettet for godt. ${restErrorHint(error) || publicError(error)}`);
  return null;
});
if (typeof purged === "number" && purged > 0) {
  console.log(`Slettet for godt: ${purged} ${purged === 1 ? "familie" : "familier"}.`);
}

const now = new Date();
const today = osloToday(now);
const hour = osloHour(now);

// PERF-05: påminnelsen kjører flere ganger i timen. Den henter bare det den trenger: oppgavene som
// fortsatt er åpne (uten bilder og tekst), og dagens påminnelser. Ukene og katalogen trengs ikke, for
// uken regnes fra barnets plan (periodForDate), og etter maintain_periods er bare dagens uker åpne.
const INSTANCE_COLUMNS = "id,family_id,period_id,origin_period_id,child_id,status,checked";
let rows;
try {
  rows = await Promise.all([
    restAll("families", "id"),
    restAll("adults", "family_id,id"),
    restAll("children", "position,id"),
    restAll("chore_instances", "id", "&status=eq.open", INSTANCE_COLUMNS),
    restAll("reminder_log", "child_id,day", `&day=eq.${today}`),
  ]);
} catch (error) {
  fail(error);
}
const [allFamilies, adults, children, instances, reminders] = rows;
// NOTIFY-01 (fra 1.19.0): dagens rad i loggen kan si hvem som ikke fikk varselet (retry). Barnet regnes
// da som ikke påminnet ennå, og bare de i listen får varselet. Listen har en kort hash av emnet.
const topicKey = (topic) => createHash("sha256").update(String(topic)).digest("hex").slice(0, 16);
const hasRetry = (row) => Array.isArray(row.retry) && row.retry.length > 0;
const retries = new Map(reminders.filter(hasRetry).map((row) => [row.child_id, row.retry]));
// En slettet familie får ingen påminnelser i de sju dagene den kan hentes tilbake (fra 1.12.0).
const families = allFamilies.filter((family) => !family.deleted_at);

// Påminnelsen om betaling trenger utbetalingene og sin egen logg (fra 1.8.0). Er schema.sql ikke kjørt
// etter oppdateringen, sendes påminnelsene til barna likevel, og loggen sier hva som må gjøres.
let unpaid = [];
let payReminders = [];
let canRemindPayers = true;
try {
  [unpaid, payReminders] = await Promise.all([
    restAll("payouts", "id", "&paid=eq.false"),
    restAll("pay_reminders", "payout_id", "", "payout_id,family_id"),
  ]);
} catch (error) {
  canRemindPayers = false;
  console.log(`::warning::Påminnelsen om betaling er ikke sendt. ${restErrorHint(error) || publicError(error)}`);
}

// OPS-03: databasen lagrer når påminnelsen kjørte sist (fra 1.14.0). Foreldrene ser tidspunktet i appen,
// og får en gul stripe når det er mer enn tre timer siden. Det lagres når tabellene er lest og hver familie
// er sjekket, også når et varsel feilet. Stripen skal vise at påminnelsen ikke kjører, ikke at ntfy svarte
// feil (det gjør den røde kjøringen). Med en eldre database blir det bare en advarsel.
async function markRan() {
  await rest("rpc/reminder_ran", { method: "POST", body: "{}" }).catch((error) => {
    console.log(`::warning::Tidspunktet for siste kjøring er ikke lagret. ${restErrorHint(error) || publicError(error)}`);
  });
}

if (!allFamilies.length) {
  console.log("Ingen familier i databasen. Kjør supabase/schema.sql.");
  await markRan();
  process.exit(0);
}

let childCount = 0;
// Repoet er offentlig, og loggen fra Actions kan leses av alle. Loggen har derfor bare tall:
// aldri navn, id-er eller hvorfor et barn ikke fikk påminnelse (det sier hvor barnet bor).
const counts = { sent: 0, tests: 0, skipped: 0, failed: 0, errors: 0, paySent: 0, payNoTopic: 0 };

// Hver familie har sine egne barn, oppgaver og emner. Radene deles opp etter family_id.
const inFamily = (list, familyId) => list.filter((row) => row.family_id === familyId);

// OPS-07: påminnelsen merker dagen før varselet sendes. Feiler merkingen, sendes ingenting, og neste
// kjøring prøver igjen. Slik får barnet høyst ett varsel om dagen, også når databasen svarer feil.
// NOTIFY-01 (fra 1.19.0): varselet går til barnet og de voksne. Svarer ntfy feil for noen av dem, lagres
// de i retry, og neste kjøring sender bare til dem. Før ble hele merket slettet, og de som alt hadde fått
// varselet, fikk det en gang til. Med en database eldre enn 1.19.0 finnes ikke retry. Fikk ingen varselet,
// slettes merket som før. Fikk noen det, står det en advarsel, og de andre får ikke dagens påminnelse.
// En feil for ett barn eller én familie stopper ikke de andre, og tidspunktet lagres til slutt.
function noted(error) {
  counts.errors += 1;
  console.log(`::warning::${publicError(error)}`);
  const hint = restErrorHint(error);
  if (hint) console.log(`::warning::${hint}`);
}

async function unmark(path, what) {
  await rest(path, { method: "DELETE" }).catch((error) => {
    console.log(`::warning::${what} kunne ikke prøves igjen. ${restErrorHint(error) || publicError(error)}`);
  });
}

const inList = (ids) => `in.(${ids.map((id) => `"${String(id).replaceAll('"', "")}"`).join(",")})`;

async function remindChild(family, state, child) {
  const plan = reminderPlan(state, child.id, today, hour, weekdayOf(today), force);
  if (!plan.send) {
    counts.skipped += 1;
    return;
  }
  if (force) {
    // Et testvarsel bruker ikke opp dagens påminnelse og merker ingenting.
    const sent = await publish(plan.topics, { title: plan.title, body: plan.body, tags: "alarm_clock" }, ntfyServer);
    if (sent) counts.tests += 1;
    else counts.failed += 1;
    return;
  }
  const marked = await rest("reminder_log", {
    method: "POST",
    body: JSON.stringify({ family_id: family.id, child_id: child.id, day: today }),
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
  });
  const retry = retries.get(child.id);
  let topics = plan.topics;
  if (!marked.length) {
    // En annen kjøring har alt sendt dagens påminnelse. Bare de som ikke fikk den, får den nå.
    if (!retry) {
      counts.skipped += 1;
      return;
    }
    topics = plan.topics.filter((topic) => retry.includes(topicKey(topic)));
  }
  const { sent, failed } = topics.length
    ? await publishEach(topics, { title: plan.title, body: plan.body, tags: "alarm_clock" }, ntfyServer)
    : { sent: [], failed: [] };
  if (sent.length) counts.sent += 1;
  if (failed.length) counts.failed += 1;
  if (!sent.length && !failed.length) counts.skipped += 1;
  if (!failed.length && !retry) return;
  const log = `reminder_log?child_id=eq.${encodeURIComponent(child.id)}&day=eq.${today}`;
  try {
    // Listen er tom når alle har fått varselet.
    await rest(log, { method: "PATCH", body: JSON.stringify({ retry: failed.map(topicKey) }) });
  } catch (error) {
    if (marked.length && !sent.length) {
      // Eldre database uten retry. Ingen fikk varselet, så hele merket slettes, og neste kjøring prøver igjen.
      await unmark(log, "Påminnelsen");
    } else {
      console.log(`::warning::Påminnelsen kunne ikke prøves igjen for alle. ${restErrorHint(error) || publicError(error)}`);
    }
  }
}

async function remindPayer(family, plan) {
  if (!plan.topics.length) {
    counts.payNoTopic += 1;
    return;
  }
  const marked = await rest("pay_reminders", {
    method: "POST",
    body: JSON.stringify(plan.payoutIds.map((id) => ({ payout_id: id, family_id: family.id }))),
    headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
  });
  if (!marked.length) return;
  const sent = await publish(plan.topics, { title: plan.title, body: plan.body, tags: "moneybag" }, ntfyServer);
  if (!sent) {
    counts.failed += 1;
    await unmark(`pay_reminders?payout_id=${encodeURIComponent(inList(plan.payoutIds))}`, "Påminnelsen om betaling");
    return;
  }
  counts.paySent += 1;
}

for (const family of families) {
  let state;
  try {
    state = stateFromTables({
      family,
      adults: inFamily(adults, family.id),
      children: inFamily(children, family.id),
      chores: [],
      duties: [],
      periods: [],
      instances: inFamily(instances, family.id),
      payouts: inFamily(unpaid, family.id),
      dutyChecks: [],
      // Et barn som har noen i retry, regnes som ikke påminnet, så planen regnes ut på nytt (NOTIFY-01).
      reminders: inFamily(reminders, family.id).filter((row) => !hasRetry(row)),
      emails: [],
    });
  } catch (error) {
    noted(error);
    continue;
  }
  childCount += state.children.length;

  // Hvert barn har sin egen uke, sin egen tid og sitt eget emne. Ett barn som feiler, stopper ikke de andre.
  for (const child of state.children) {
    try {
      await remindChild(family, state, child);
    } catch (error) {
      noted(error);
    }
  }

  // Den som betaler, får én påminnelse per utbetaling, dagen etter godkjenningen og på familiens tid.
  // En kjøring startet for hånd følger den samme regelen. Den sender ikke testvarsel om betaling.
  if (!canRemindPayers) continue;
  const sentIds = inFamily(payReminders, family.id).map((row) => row.payout_id);
  try {
    for (const plan of payerReminders(state, today, hour, sentIds)) {
      try {
        await remindPayer(family, plan);
      } catch (error) {
        noted(error);
      }
    }
  } catch (error) {
    noted(error);
  }
}

await markRan();

console.log(`Påminnelser: ${counts.sent} sendt, ${counts.tests} testvarsler, ${counts.skipped} ikke nå, ${counts.failed} feilet. ${families.length} ${families.length === 1 ? "familie" : "familier"}, ${childCount} barn.`);
if (canRemindPayers) {
  console.log(`Betaling: ${counts.paySent} ${counts.paySent === 1 ? "påminnelse" : "påminnelser"} sendt, ${counts.payNoTopic} til voksne uten varslingsemne.`);
}
if (counts.errors) {
  console.log(`::error::${counts.errors} ${counts.errors === 1 ? "påminnelse" : "påminnelser"} stoppet på en feil fra databasen. Se advarslene over.`);
}
if (counts.failed) {
  console.log("::error::ntfy svarte ikke på alle emnene. Neste kjøring prøver igjen.");
}
if (counts.errors || counts.failed) process.exit(1);
