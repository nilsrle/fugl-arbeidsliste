// Service workeren med falske cacher (FUGL-05). sw.js kjøres i en sandkasse med sin egen self og caches.
// Når den nye workeren tar over, skal bare appens gamle cacher slettes. En annen app på samme
// adresse beholder sin.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const CACHE = source.match(/const CACHE = "([^"]+)";/)[1];

// network er svaret fra nettet. putFails gjør cache.put til en feil, som når cachen er full.
function worker(names, { network = { ok: false }, putFails = false } = {}) {
  const stored = new Set(names);
  const deleted = [];
  const handlers = {};
  const caches = {
    keys: async () => [...stored],
    delete: async (name) => {
      deleted.push(name);
      return stored.delete(name);
    },
    open: async (name) => {
      stored.add(name);
      return {
        put: async () => {
          if (putFails) throw new Error("QuotaExceededError");
        },
        match: async () => undefined,
      };
    },
    match: async () => "gammel kopi",
  };
  const self = {
    location: { origin: "https://eksempel.test" },
    addEventListener: (type, handler) => {
      handlers[type] = handler;
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  vm.runInNewContext(source, { self, caches, URL, Request: class {}, Response: { error: () => null }, fetch: async () => network });
  return {
    stored,
    deleted,
    async activate() {
      let work = null;
      handlers.activate({ waitUntil: (promise) => { work = promise; } });
      await work;
    },
    async fetch(path) {
      let answer = null;
      handlers.fetch({
        request: { url: `https://eksempel.test${path}`, method: "GET", mode: "cors" },
        respondWith: (promise) => { answer = promise; },
      });
      return answer;
    },
  };
}

test("et godt svar fra nettet brukes også når cachen ikke kan lagre det (SW-01)", async () => {
  const fresh = { ok: true, status: 200, body: "ny JavaScript", clone() { return this; } };
  const sw = worker([CACHE], { network: fresh, putFails: true });
  assert.equal(await sw.fetch("/kryssav/js/app.js"), fresh, "Svaret fra nettet, ikke den gamle kopien");
  // Uten nett brukes kopien som før.
  const offline = worker([CACHE], { network: Promise.reject(new TypeError("offline")) });
  assert.equal(await offline.fetch("/kryssav/js/app.js"), "gammel kopi");
});

test("bare appens gamle cacher slettes når en ny worker tar over", async () => {
  // fugl-v… er cachene fra før appen het KryssAv.
  const old = ["fugl-v1", "fugl-v23", "fugl-v27", "kryssav-v1", "kryssav-v27"];
  const others = ["annen-app-v3", "workbox-precache-v2", "fugl-notater", "fugl-v2-ekstra", "kryssav-notater", "kryssav-v2-ekstra"];
  const sw = worker([...old, CACHE, ...others]);
  await sw.activate();
  assert.deepEqual(sw.deleted.sort(), old.filter((name) => name !== CACHE).sort());
  assert.ok(sw.stored.has(CACHE), "Den gjeldende cachen beholdes");
  for (const other of others) {
    assert.ok(sw.stored.has(other), `${other} beholdes`);
  }
});

test("den gjeldende cachen heter kryssav-v og et tall", () => {
  assert.match(CACHE, /^kryssav-v\d+$/);
});
