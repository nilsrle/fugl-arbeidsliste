// Service workeren med falske cacher (FUGL-05). sw.js kjøres i en sandkasse med sin egen self og caches.
// Når den nye workeren tar over, skal bare appens gamle cacher slettes. En annen app på samme
// adresse beholder sin.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const CACHE = source.match(/const CACHE = "([^"]+)";/)[1];

// network er svaret fra nettet. putFails gjør cache.put til en feil, som når cachen er full. copies er
// det som ligger i cachen, med full adresse. timeout gjør at tidsgrensen for nettet går ut med en gang.
function worker(names, { network = { ok: false }, putFails = false, copies = null, timeout = false } = {}) {
  const stored = new Set(names);
  const deleted = [];
  const handlers = {};
  const fetched = [];
  const puts = [];
  const lookups = [];
  const lookup = async (request, options = {}) => {
    const url = typeof request === "string" ? request : request.url;
    lookups.push({ url, ignoreSearch: !!options.ignoreSearch });
    if (!copies) return "gammel kopi";
    if (copies[url]) return copies[url];
    if (options.ignoreSearch) {
      const bare = url.split("?")[0];
      const key = Object.keys(copies).find((item) => item.split("?")[0] === bare);
      if (key) return copies[key];
    }
    return undefined;
  };
  const caches = {
    keys: async () => [...stored],
    delete: async (name) => {
      deleted.push(name);
      return stored.delete(name);
    },
    open: async (name) => {
      stored.add(name);
      return {
        put: async (request) => {
          if (putFails) throw new Error("QuotaExceededError");
          puts.push(typeof request === "string" ? request : request.url);
        },
        match: lookup,
      };
    },
    match: lookup,
  };
  const self = {
    location: { origin: "https://eksempel.test" },
    addEventListener: (type, handler) => {
      handlers[type] = handler;
    },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  class Request {
    constructor(request) {
      this.url = typeof request === "string" ? request : request.url;
    }
  }
  const timers = {
    setTimeout: (fn, ms, value) => (timeout ? (queueMicrotask(() => fn(value)), 1) : 0),
    clearTimeout: () => {},
  };
  const fetch = async (request) => {
    fetched.push(request.url);
    return network;
  };
  vm.runInNewContext(source, { self, caches, URL, Request, Response: { error: () => "feil" }, fetch, queueMicrotask, ...timers });
  return {
    stored,
    deleted,
    fetched,
    puts,
    lookups,
    async activate() {
      let work = null;
      handlers.activate({ waitUntil: (promise) => { work = promise; } });
      await work;
    },
    async fetch(path, mode = "cors") {
      let answer = null;
      handlers.fetch({
        request: { url: `https://eksempel.test${path}`, method: "GET", mode },
        respondWith: (promise) => { answer = promise; },
        waitUntil: () => {},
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

// PERF-11 (fra 1.20.0): filer med ?v= endres aldri, og appen starter fra kopien uten å vente på nettet.
test("en fil med ?v= kommer fra kopien uten å spørre nettet", async () => {
  const copy = { ok: true, body: "app.js v33" };
  const sw = worker([CACHE], { copies: { "https://eksempel.test/kryssav/js/app.js?v=33": copy } });
  assert.equal(await sw.fetch("/kryssav/js/app.js?v=33"), copy);
  assert.deepEqual(sw.fetched, []);
  // Bare nøyaktig samme adresse. En ny versjon hentes fra nettet og lagres.
  const fresh = { ok: true, body: "app.js v34", clone() { return this; } };
  const next = worker([CACHE], { network: fresh, copies: { "https://eksempel.test/kryssav/js/app.js?v=33": copy } });
  assert.equal(await next.fetch("/kryssav/js/app.js?v=34"), fresh);
  assert.deepEqual(next.fetched, ["https://eksempel.test/kryssav/js/app.js?v=34"]);
  assert.equal(next.lookups[0].ignoreSearch, false);
});

test("skriften og Supabase-biblioteket kommer fra kopien", async () => {
  const font = { ok: true };
  const lib = { ok: true };
  const sw = worker([CACHE], { copies: {
    "https://eksempel.test/kryssav/fonts/dm-sans-5.3.1-latin.woff2": font,
    "https://eksempel.test/kryssav/vendor/supabase-js-2.120.0.js": lib,
  } });
  assert.equal(await sw.fetch("/kryssav/fonts/dm-sans-5.3.1-latin.woff2"), font);
  assert.equal(await sw.fetch("/kryssav/vendor/supabase-js-2.120.0.js"), lib);
  assert.deepEqual(sw.fetched, []);
});

test("config.js og siden hentes fra nettet først", async () => {
  const fresh = { ok: true, body: "ny", clone() { return this; } };
  const copies = { "https://eksempel.test/kryssav/js/config.js?v=33": { ok: true, body: "gammel" } };
  const sw = worker([CACHE], { network: fresh, copies });
  assert.equal(await sw.fetch("/kryssav/js/config.js?v=33"), fresh);
  assert.equal(await sw.fetch("/kryssav/", "navigate"), fresh);
  assert.deepEqual(sw.fetched, ["https://eksempel.test/kryssav/js/config.js?v=33", "https://eksempel.test/kryssav/"]);
});

test("svarer ikke nettet i tide, åpnes siden fra kopien", async () => {
  const page = { ok: true, body: "forsiden" };
  const never = new Promise(() => {});
  const sw = worker([CACHE], { network: never, copies: { "https://eksempel.test/kryssav/": page }, timeout: true });
  assert.equal(await sw.fetch("/kryssav/?dato=2026-12-08", "navigate"), page);
  // Uten kopi venter siden på nettet, og en feil fra nettet blir en feil, ikke HTML i et skript.
  const offline = worker([CACHE], { network: Promise.reject(new TypeError("offline")), copies: {}, timeout: false });
  assert.equal(await offline.fetch("/kryssav/js/config.js?v=33"), "feil");
});

test("versjonen er den samme i sw.js, index.html og personvern.html, og alle filene finnes", () => {
  const version = CACHE.replace("kryssav-v", "");
  const assets = JSON.parse(source.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/,\s*\]/, "]"));
  for (const file of ["../index.html", "../personvern.html"]) {
    const html = readFileSync(new URL(file, import.meta.url), "utf8");
    const found = [...html.matchAll(/\?v=(\d+)/g)].map((match) => match[1]);
    assert.ok(found.length > 0, file);
    assert.deepEqual([...new Set(found)], [version], file);
  }
  for (const asset of assets) {
    const match = asset.match(/\?v=(\d+)$/);
    if (match) assert.equal(match[1], version, asset);
    const path = asset === "./" ? "index.html" : asset.replace("./", "").split("?")[0];
    assert.ok(existsSync(new URL(`../${path}`, import.meta.url)), asset);
  }
  // Skriptene som index.html laster, er med i ASSETS med samme adresse.
  const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const [, ref] of index.matchAll(/(?:src|href)="(\.\/(?:js|css|fonts)\/[^"]+)"/g)) {
    assert.ok(assets.includes(ref), ref);
  }
});
