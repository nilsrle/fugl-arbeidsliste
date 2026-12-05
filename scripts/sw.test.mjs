// Service workeren med falske cacher (FUGL-05). sw.js kjøres i en sandkasse med sin egen self og caches.
// Når den nye workeren tar over, skal bare appens gamle cacher slettes. En annen app på samme
// adresse beholder sin.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const CACHE = source.match(/const CACHE = "([^"]+)";/)[1];

function worker(names) {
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
      return { put: async () => {}, match: async () => undefined };
    },
    match: async () => undefined,
  };
  const self = {
    location: { origin: "https://eksempel.test" },
    addEventListener: (type, handler) => {
      handlers[type] = handler;
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  vm.runInNewContext(source, { self, caches, URL, Request: class {}, Response: { error: () => null }, fetch: async () => ({ ok: false }) });
  return {
    stored,
    deleted,
    async activate() {
      let work = null;
      handlers.activate({ waitUntil: (promise) => { work = promise; } });
      await work;
    },
  };
}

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
