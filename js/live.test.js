// Den ventende innlastingen fra sanntid (FUGL-04), med en falsk klokke.
import assert from "node:assert/strict";
import test from "node:test";
import { MAX_CHANGES, RELOAD_DELAY, RELOAD_RETRY, authNeedsReload, changeFromPayload, createReloadQueue, mergeWork } from "./live.js";

function fakeClock() {
  let now = 0;
  let next = 1;
  const jobs = new Map();
  return {
    setTimeout(fn, ms) {
      const id = next++;
      jobs.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimeout(id) {
      jobs.delete(id);
    },
    tick(ms) {
      const end = now + ms;
      for (;;) {
        const due = [...jobs.entries()].filter(([, job]) => job.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        jobs.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
  };
}

// En telefon med én familie åpen. busy er lagring, editing er et åpent skjema med et utkast.
function phone() {
  const clock = fakeClock();
  const app = { family: "f-berg", busy: false, editing: false, draft: "", reloads: [] };
  const queue = createReloadQueue({
    blocked: () => app.busy || app.editing,
    currentFamily: () => app.family,
    reload: () => {
      // En innlasting tegner skjermen på nytt. Et åpent utkast ville blitt borte.
      app.reloads.push(app.family);
      app.draft = "";
    },
    timers: clock,
  });
  return { clock, app, queue };
}

test("flere hendelser blir én innlasting", () => {
  const { clock, app, queue } = phone();
  queue.request();
  clock.tick(100);
  queue.request();
  queue.request();
  clock.tick(RELOAD_DELAY);
  assert.deepEqual(app.reloads, ["f-berg"]);
  clock.tick(60_000);
  assert.deepEqual(app.reloads, ["f-berg"], "Ingen flere innlastinger uten ny hendelse");
});

test("en hendelse under redigering bevarer utkastet og gir én innlasting etterpå", () => {
  const { clock, app, queue } = phone();
  app.editing = true;
  app.draft = "Vask sykkelen, 40 kr";
  queue.request();
  clock.tick(30_000);
  queue.request();
  clock.tick(30_000);
  assert.deepEqual(app.reloads, [], "Ingen innlasting mens skjemaet er åpent");
  assert.equal(app.draft, "Vask sykkelen, 40 kr", "Utkastet er der");
  assert.deepEqual(queue.pending, { family: "f-berg" });

  app.editing = false;
  app.draft = "";
  clock.tick(RELOAD_RETRY);
  assert.deepEqual(app.reloads, ["f-berg"], "Én innlasting når skjemaet er lukket, uten ny hendelse");
  assert.equal(queue.pending, null);
  clock.tick(60_000);
  assert.equal(app.reloads.length, 1);
});

test("en hendelse under lagring gir én innlasting når lagringen er ferdig", () => {
  const { clock, app, queue } = phone();
  app.busy = true;
  queue.request();
  clock.tick(RELOAD_DELAY * 3);
  queue.request();
  assert.deepEqual(app.reloads, []);
  app.busy = false;
  clock.tick(RELOAD_RETRY);
  assert.deepEqual(app.reloads, ["f-berg"]);
});

test("familiebytte laster ikke den forrige familien", () => {
  const { clock, app, queue } = phone();
  app.editing = true;
  queue.request();
  // Familien byttes uten at køen får beskjed. Hendelsen gjaldt Berg og lastes ikke.
  app.family = "f-dal";
  app.editing = false;
  clock.tick(RELOAD_RETRY * 4);
  assert.deepEqual(app.reloads, []);
  assert.equal(queue.pending, null);

  // Med beskjed glemmes den med en gang.
  app.editing = true;
  queue.request();
  queue.forget();
  app.editing = false;
  clock.tick(RELOAD_RETRY * 4);
  assert.deepEqual(app.reloads, []);

  // En ny hendelse i den nye familien lastes som vanlig.
  queue.request();
  clock.tick(RELOAD_DELAY);
  assert.deepEqual(app.reloads, ["f-dal"]);
});

test("utlogging glemmer den ventende innlastingen", () => {
  const { clock, app, queue } = phone();
  app.busy = true;
  queue.request();
  queue.forget();
  app.family = null;
  app.busy = false;
  clock.tick(60_000);
  assert.deepEqual(app.reloads, []);
});

test("et nytt token for samme konto laster ikke familien på nytt, så et åpent skjema blir stående (AUTH-01)", () => {
  const kari = "11111111-1111-1111-1111-111111111111";
  const per = "22222222-2222-2222-2222-222222222222";
  // Supabase fornyer tokenet omtrent én gang i timen, og sier SIGNED_IN når fanen får fokus igjen.
  assert.equal(authNeedsReload("TOKEN_REFRESHED", kari, kari), false);
  assert.equal(authNeedsReload("SIGNED_IN", kari, kari), false);
  assert.equal(authNeedsReload("INITIAL_SESSION", kari, kari), false);
  // Innlogging, kontobytte, utlogging og endret konto lastes med en gang.
  assert.equal(authNeedsReload("SIGNED_IN", null, kari), true);
  assert.equal(authNeedsReload("SIGNED_IN", kari, per), true);
  assert.equal(authNeedsReload("TOKEN_REFRESHED", kari, per), true);
  assert.equal(authNeedsReload("SIGNED_OUT", kari, null), true);
  assert.equal(authNeedsReload("SIGNED_OUT", null, null), true);
  assert.equal(authNeedsReload("USER_UPDATED", kari, kari), true);
  // Gikk tokenet ut uten ny økt, er kontoen borte.
  assert.equal(authNeedsReload("TOKEN_REFRESHED", kari, undefined), true);
});

// Fra 1.20.0 (PERF-08): køen husker hvilke rader hendelsene gjelder, så bare de lastes.
test("hendelser fra sanntid blir én jobb med radene, og en vekking blir hel innlasting", () => {
  const app = { family: "f-berg", jobs: [] };
  const clock = fakeClock();
  const queue = createReloadQueue({ blocked: () => false, currentFamily: () => app.family, reload: (job) => app.jobs.push(job), timers: clock });
  queue.request({ table: "chores", type: "UPDATE", row: { id: "gang" }, old: null });
  queue.request({ table: "periods", type: "INSERT", row: { id: "p-1" }, old: null });
  clock.tick(RELOAD_DELAY);
  assert.equal(app.jobs.length, 1);
  assert.deepEqual(app.jobs[0].changes.map((change) => change.table), ["chores", "periods"]);
  assert.equal(app.jobs[0].session, false);
  assert.equal(app.jobs[0].data, false);
  queue.request({ table: "chores", type: "UPDATE", row: { id: "gang" }, old: null });
  queue.request();
  clock.tick(RELOAD_DELAY);
  assert.deepEqual(app.jobs[1], { session: true, data: true, changes: [] });
});

test("mergeWork: data vinner over rader, og for mange endringer laster alle tabellene", () => {
  const change = { table: "chores", type: "UPDATE", row: { id: "a" }, old: null };
  assert.deepEqual(mergeWork(null, null), { session: true, data: true, changes: [] });
  assert.deepEqual(mergeWork(mergeWork(null, change), { data: true }), { session: false, data: true, changes: [] });
  assert.deepEqual(mergeWork(mergeWork(null, { data: true }), change), { session: false, data: true, changes: [] });
  assert.equal(mergeWork(mergeWork(null, { data: true }), null).session, true);
  assert.deepEqual(mergeWork(null, { table: null }), { session: false, data: true, changes: [] });
  let work = null;
  for (let index = 0; index < MAX_CHANGES; index += 1) work = mergeWork(work, change);
  assert.equal(work.changes.length, MAX_CHANGES);
  assert.deepEqual(mergeWork(work, change), { session: false, data: true, changes: [] });
});

test("changeFromPayload tar med tabellen, typen og radene", () => {
  assert.deepEqual(
    changeFromPayload({ table: "chores", eventType: "UPDATE", new: { id: "gang", family_id: "f-berg" }, old: { id: "gang" } }),
    { table: "chores", type: "UPDATE", row: { id: "gang", family_id: "f-berg" }, old: { id: "gang" } },
  );
  // Ved sletting er new et tomt objekt.
  assert.deepEqual(
    changeFromPayload({ table: "payouts", eventType: "DELETE", new: {}, old: { id: "u-1" } }),
    { table: "payouts", type: "DELETE", row: null, old: { id: "u-1" } },
  );
  assert.deepEqual(changeFromPayload(null), { table: null, type: null, row: null, old: null });
});
