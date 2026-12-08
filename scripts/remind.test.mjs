// Påminnelsen mot en falsk Supabase som svarer med feil (FUGL-03). Svarene har oppdiktede verdier som
// ligner på data fra en familie. Loggen er offentlig, så de skal aldri stå i standard ut, standard feil
// eller i en annotasjon (::error:: og ::warning::). Feilkoden og et nyttig hint skal stå der.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { osloHour, osloToday, weekdayOf } from "../js/logic.js";

const script = join(dirname(fileURLToPath(import.meta.url)), "remind.mjs");
const KEY = "sb_secret_fiktiv_nokkel_123";
const SECRETS = ["Ola Nordmann", "ola@eksempel.no", "hemmelig-verdi-123", "permission denied", "Could not find", KEY];

// routes: tabell eller rpc → [status, body, headers]. Det som ikke står der, svarer tomt og ok.
// En nøkkel som «POST reminder_log» gjelder bare den metoden. ntfy er «/ntfy/». En rute kan også være en
// funksjon som får det som ble sendt, og svarer med [status, body, headers].
// calls er tabellene og funksjonene påminnelsen spurte etter, i rekkefølge. requests har også metoden,
// filteret og det som ble sendt. Varslene går til den falske serveren (NTFY_SERVER), aldri til ntfy.sh.
async function runRemind(routes, extraEnv = {}) {
  const calls = [];
  const requests = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      const url = new URL(req.url, "http://x");
      const name = url.pathname.replace(/^\/rest\/v1\//, "");
      let sentBody = null;
      try {
        sentBody = raw ? JSON.parse(raw) : null;
      } catch {
        sentBody = raw;
      }
      calls.push(name);
      requests.push({ method: req.method, name, query: decodeURIComponent(url.search), body: sentBody });
      const route = routes[`${req.method} ${name}`] || routes[name] || [200, "[]", { "content-range": "*/0" }];
      const [status, body, headers] = typeof route === "function" ? route(sentBody) : route;
      res.writeHead(status, { "content-type": "application/json", ...(headers || {}) });
      res.end(typeof body === "string" ? body : JSON.stringify(body));
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const env = {
    PATH: process.env.PATH,
    SUPABASE_URL: `http://127.0.0.1:${server.address().port}`,
    SUPABASE_SERVICE_ROLE_KEY: KEY,
    NTFY_SERVER: `http://127.0.0.1:${server.address().port}/ntfy/`,
    FORCE: "0",
    ...extraEnv,
  };
  try {
    return await new Promise((done) => {
      execFile(process.execPath, [script], { env, timeout: 15000 }, (error, stdout, stderr) => {
        done({ code: error ? error.code : 0, stdout, stderr, log: `${stdout}\n${stderr}`, calls, requests });
      });
    });
  } finally {
    server.close();
  }
}

function assertNoSecrets(log) {
  for (const secret of SECRETS) assert.ok(!log.includes(secret), `Loggen har «${secret}»:\n${log}`);
}

test("en avvist tabell gir kode og hint, men ikke svarteksten", async () => {
  const result = await runRemind({
    "rpc/maintain_periods": [403, {
      code: "42501",
      message: "permission denied for table children",
      details: "Ola Nordmann, ola@eksempel.no",
      hint: "hemmelig-verdi-123",
    }],
  });
  assert.equal(result.code, 1, "Kjøringen blir rød");
  assert.ok(!result.calls.includes("rpc/reminder_ran"), "En kjøring som stoppet, lagrer ikke at den kjørte");
  assert.match(result.stdout, /::error::Påminnelsen stoppet: rpc\/maintain_periods → 403 \(42501\)/);
  assert.match(result.stdout, /::error::Service-nøkkelen får ikke lese tabellene/);
  assertNoSecrets(result.log);
});

test("en feil nøkkel gir hint om nøkkelen", async () => {
  const result = await runRemind({
    "rpc/maintain_periods": [401, { message: "Invalid API key", hint: "hemmelig-verdi-123" }],
  });
  assert.equal(result.code, 1);
  assert.match(result.stdout, /rpc\/maintain_periods → 401/);
  assert.match(result.stdout, /SUPABASE_SERVICE_ROLE_KEY skal være secret-nøkkelen/);
  assertNoSecrets(result.log);
});

test("et svar som ikke er JSON, eller en ukjent kode, kommer ikke i loggen", async () => {
  const html = await runRemind({ families: [500, "<p>Ola Nordmann hemmelig-verdi-123</p>"] });
  assert.equal(html.code, 1);
  assert.match(html.stdout, /::error::Påminnelsen stoppet: families → 500\n/);
  assertNoSecrets(html.log);

  const text = await runRemind({ children: [200, "ola@eksempel.no er ikke JSON", { "content-range": "0-0/1" }] });
  assert.equal(text.code, 1);
  assert.match(text.stdout, /children → 200 \(svaret var ikke JSON\)/);
  assertNoSecrets(text.log);

  const odd = await runRemind({ chore_instances: [400, { code: "ola@eksempel.no", message: "Ola Nordmann" }] });
  assert.equal(odd.code, 1);
  assert.match(odd.stdout, /chore_instances → 400\n/);
  assertNoSecrets(odd.log);
});

test("mangler tabellen for betaling, blir det en advarsel med hint, og resten går videre", async () => {
  const result = await runRemind({
    payouts: [404, { code: "PGRST205", message: "Could not find the table 'public.payouts' for Ola Nordmann" }],
    "rpc/purge_deleted_families": [404, { code: "PGRST202", message: "Could not find the function, hemmelig-verdi-123" }],
  });
  assert.equal(result.code, 0, result.log);
  assert.match(result.stdout, /::warning::Påminnelsen om betaling er ikke sendt\. Databasen er ikke oppdatert/);
  assert.match(result.stdout, /::warning::Slettede familier er ikke slettet for godt\. Databasen er ikke oppdatert/);
  assert.match(result.stdout, /Ingen familier i databasen/);
  assertNoSecrets(result.log);
});

// OPS-03: hver kjøring som har lest tabellene, lagrer når den kjørte. Foreldrene ser det i appen.
test("en kjøring lagrer når den kjørte, også uten familier", async () => {
  const empty = await runRemind({});
  assert.equal(empty.code, 0, empty.log);
  assert.equal(empty.calls.at(-1), "rpc/reminder_ran");

  const family = await runRemind({
    families: [200, [{ id: "f-berg", name: "Familien Berg" }], { "content-range": "0-0/1" }],
  });
  assert.equal(family.code, 0, family.log);
  assert.equal(family.calls.at(-1), "rpc/reminder_ran", "Tidspunktet lagres etter at familiene er sjekket");
  assert.match(family.stdout, /Påminnelser: 0 sendt.*1 familie, 0 barn/);
  assert.doesNotMatch(family.stdout, /::warning::|::error::/);
});

test("med en eldre database blir det en advarsel om tidspunktet, og kjøringen er grønn", async () => {
  const result = await runRemind({
    families: [200, [{ id: "f-berg", name: "Ola Nordmann" }], { "content-range": "0-0/1" }],
    "rpc/reminder_ran": [404, { code: "PGRST202", message: "Could not find the function public.reminder_ran, hemmelig-verdi-123" }],
  });
  assert.equal(result.code, 0, result.log);
  assert.match(result.stdout, /::warning::Tidspunktet for siste kjøring er ikke lagret\. Databasen er ikke oppdatert/);
  assertNoSecrets(result.log);
});

test("uten hemmeligheter blir en vanlig kjøring i Actions rød, også når workeren startet den", async () => {
  const missing = { SUPABASE_URL: "", SUPABASE_SERVICE_ROLE_KEY: "" };
  for (const event of ["schedule", "workflow_dispatch"]) {
    const result = await runRemind({}, { ...missing, GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: event });
    assert.equal(result.code, 1, `${event}: ${result.log}`);
    assert.match(result.stdout, /::error::SUPABASE_URL eller SUPABASE_SERVICE_ROLE_KEY mangler/);
  }
  // Et testvarsel startet for hånd, eller en kjøring lokalt, gir bare en advarsel.
  const test = await runRemind({}, { ...missing, GITHUB_ACTIONS: "true", GITHUB_EVENT_NAME: "workflow_dispatch", FORCE: "1" });
  assert.equal(test.code, 0, test.log);
  assert.match(test.stdout, /::warning::SUPABASE_URL/);
  const local = await runRemind({}, missing);
  assert.equal(local.code, 0, local.log);
  assert.match(local.stdout, /::warning::SUPABASE_URL/);
});

// Familier med et barn som skal ha påminnelse nå: valgt dag og time er nå, og uken startet i dag.
// Barnet heter «Ola Nordmann», så testene ser at navnet aldri kommer i loggen.
function dueFamilies(...ids) {
  const now = new Date();
  const today = osloToday(now);
  const families = ids.map((id) => ({ id, name: "Familien", reminder_weekday: weekdayOf(today), reminder_hour: osloHour(now), auto_submit: false }));
  const children = ids.map((id, position) => ({
    id: `${id}-barn`, family_id: id, name: "Ola Nordmann", position, anchor_date: today, cycle_days: 14, stay_days: 7, ntfy_topic: `${id}-emne`,
  }));
  const instances = ids.map((id) => ({
    id: `${id}-i`, family_id: id, period_id: `${id}-barn_${today}`, child_id: `${id}-barn`, status: "open", checked: false,
  }));
  const rows = (list) => [200, list, { "content-range": `0-${list.length - 1}/${list.length}` }];
  return { today, routes: { families: rows(families), children: rows(children), chore_instances: rows(instances) } };
}
const sent = (result) => result.requests.filter((item) => item.name === "/ntfy/").length;

// OPS-07: en feil for én familie stopper ikke de andre, og tidspunktet lagres til slutt.
test("en feil når dagen merkes, sender ingenting og stopper ikke de andre familiene", async () => {
  const { routes } = dueFamilies("f-berg", "f-dal");
  const result = await runRemind({
    ...routes,
    "POST reminder_log": [500, { code: "XX000", message: "Ola Nordmann hemmelig-verdi-123" }],
  });
  assert.equal(result.code, 1, result.log);
  assert.equal(result.requests.filter((item) => item.method === "POST" && item.name === "reminder_log").length, 2, "Begge familiene ble prøvd");
  assert.equal(sent(result), 0, "Uten merke sendes ikke varselet, så det ikke kommer flere ganger");
  assert.equal(result.calls.at(-1), "rpc/reminder_ran", "Tidspunktet lagres også når noe feilet");
  assert.match(result.stdout, /::warning::reminder_log → 500/);
  assert.match(result.stdout, /::error::2 påminnelser stoppet på en feil fra databasen/);
  assertNoSecrets(result.log);
});

test("dagen merkes før varselet sendes, og et varsel som feiler, fjerner merket", async () => {
  const { today, routes } = dueFamilies("f-berg");
  const ok = await runRemind({ ...routes, "POST reminder_log": [201, [{ child_id: "f-berg-barn", day: today }]] });
  assert.equal(ok.code, 0, ok.log);
  const order = ok.requests.map((item) => `${item.method} ${item.name}`);
  assert.ok(order.indexOf("POST reminder_log") < order.indexOf("POST /ntfy/"), order.join(", "));
  assert.equal(sent(ok), 1);
  assert.match(ok.stdout, /Påminnelser: 1 sendt/);
  assertNoSecrets(ok.log);

  // Fra 1.19.0 står det i retry hvem som skal få varselet igjen (NOTIFY-01).
  const failed = await runRemind({
    ...routes,
    "POST reminder_log": [201, [{ child_id: "f-berg-barn", day: today }]],
    "POST /ntfy/": [500, "{}"],
  });
  assert.equal(failed.code, 1, failed.log);
  const retry = failed.requests.find((item) => item.method === "PATCH" && item.name === "reminder_log");
  assert.ok(retry, "Neste kjøring prøver igjen");
  assert.equal(retry.query, `?child_id=eq.f-berg-barn&day=eq.${today}`);
  assert.deepEqual(retry.body, { retry: [topicKey("f-berg-emne")] });
  assert.ok(!failed.requests.some((item) => item.method === "DELETE"), "Merket blir stående");
  assert.equal(failed.calls.at(-1), "rpc/reminder_ran");
  assertNoSecrets(failed.log);

  // Med en eldre database uten retry slettes merket, som i 1.18.0, når ingen fikk varselet.
  const older = await runRemind({
    ...routes,
    "POST reminder_log": [201, [{ child_id: "f-berg-barn", day: today }]],
    "POST /ntfy/": [500, "{}"],
    "PATCH reminder_log": [400, { code: "PGRST204", message: "Could not find the 'retry' column of 'reminder_log', Ola Nordmann" }],
  });
  assert.equal(older.code, 1, older.log);
  const removed = older.requests.find((item) => item.method === "DELETE" && item.name === "reminder_log");
  assert.ok(removed, "Merket slettes, så neste kjøring prøver igjen");
  assert.equal(removed.query, `?child_id=eq.f-berg-barn&day=eq.${today}`);
  assertNoSecrets(older.log);
});

// NOTIFY-01: varselet går til barnet og de voksne. Én som ikke fikk det, gir ikke de andre et nytt varsel.
const topicKey = (topic) => createHash("sha256").update(topic).digest("hex").slice(0, 16);
const rows = (list) => [200, list, { "content-range": `0-${list.length - 1}/${list.length}` }];
const ntfyTopics = (result) => result.requests.filter((item) => item.name === "/ntfy/").map((item) => item.body.topic).sort();

test("svarer ntfy feil for én mottaker, prøver neste kjøring bare den ene (NOTIFY-01)", async () => {
  const { today, routes } = dueFamilies("f-berg");
  routes.adults = rows([
    { family_id: "f-berg", id: "mor", name: "Mor", ntfy_topic: "f-berg-mor", position: 0 },
    { family_id: "f-berg", id: "far", name: "Far", ntfy_topic: "f-berg-far", position: 1 },
  ]);
  const first = await runRemind({
    ...routes,
    "POST reminder_log": [201, [{ child_id: "f-berg-barn", day: today }]],
    "POST /ntfy/": (body) => (body.topic === "f-berg-mor" ? [500, "{}"] : [200, "{}"]),
  });
  assert.equal(first.code, 1, first.log);
  assert.deepEqual(ntfyTopics(first), ["f-berg-emne", "f-berg-far", "f-berg-mor"]);
  assert.ok(!first.requests.some((item) => item.method === "DELETE"), "Merket blir stående");
  const saved = first.requests.find((item) => item.method === "PATCH" && item.name === "reminder_log");
  assert.deepEqual(saved.body, { retry: [topicKey("f-berg-mor")] });
  assert.doesNotMatch(JSON.stringify(saved.body), /f-berg-mor/, "Emnet står ikke i loggen");
  assert.match(first.stdout, /Påminnelser: 1 sendt, 0 testvarsler, 0 ikke nå, 1 feilet/);
  assertNoSecrets(first.log);

  // Neste kjøring: dagen er merket, og bare Mor står i retry.
  const second = await runRemind({
    ...routes,
    reminder_log: rows([{ family_id: "f-berg", child_id: "f-berg-barn", day: today, retry: [topicKey("f-berg-mor")] }]),
    "POST reminder_log": [201, []],
  });
  assert.equal(second.code, 0, second.log);
  assert.deepEqual(ntfyTopics(second), ["f-berg-mor"], "Bare Mor får varselet");
  const cleared = second.requests.find((item) => item.method === "PATCH" && item.name === "reminder_log");
  assert.deepEqual(cleared.body, { retry: [] }, "Listen tømmes når alle har fått det");
  assert.match(second.stdout, /Påminnelser: 1 sendt/);

  // Uten noen i retry sendes ingenting.
  const third = await runRemind({
    ...routes,
    reminder_log: rows([{ family_id: "f-berg", child_id: "f-berg-barn", day: today, retry: [] }]),
    "POST reminder_log": [201, []],
  });
  assert.equal(third.code, 0, third.log);
  assert.equal(sent(third), 0);
  assert.ok(!third.requests.some((item) => item.method === "PATCH"));
});

test("er dagen alt merket, sendes ikke varselet på nytt", async () => {
  const { routes } = dueFamilies("f-berg");
  const result = await runRemind({ ...routes, "POST reminder_log": [201, []] });
  assert.equal(result.code, 0, result.log);
  assert.equal(sent(result), 0);
  assert.match(result.stdout, /Påminnelser: 0 sendt, 0 testvarsler, 1 ikke nå/);
});

// PERF-05: påminnelsen henter bare det den trenger.
test("påminnelsen henter bare åpne oppgaver uten bilder og bare dagens logg", async () => {
  const { today, routes } = dueFamilies("f-berg");
  const result = await runRemind({ ...routes, "POST reminder_log": [201, []] });
  assert.equal(result.code, 0, result.log);
  assert.ok(!result.calls.includes("chores"), "Katalogen hentes ikke");
  assert.ok(!result.calls.includes("periods"), "Ukene hentes ikke");
  const instances = result.requests.find((item) => item.name === "chore_instances");
  assert.match(instances.query, /select=id,family_id,period_id,origin_period_id,child_id,status,checked&status=eq\.open/);
  assert.doesNotMatch(instances.query, /instruction_image|select=\*/);
  const log = result.requests.find((item) => item.method === "GET" && item.name === "reminder_log");
  assert.match(log.query, new RegExp(`day=eq\\.${today}`));
});
