const CACHE = "kryssav-v33";
// Appens cacher heter kryssav-v og et tall. Før 1.16.0 het de fugl-v og et tall, og de slettes også.
// Andre apper på samme adresse (for eksempel andre GitHub Pages-sider på nilsrle.github.io) har
// sine egne cacher, og dem rører vi ikke (FUGL-05).
const OWN_CACHE = /^(kryssav|fugl)-v\d+$/;
// Tallet i ?v= er det samme som i CACHE og i index.html. Adressene lastes ned når workeren installeres,
// så appen starter uten nett.
const ASSETS = [
  "./",
  "./index.html",
  "./personvern.html",
  "./css/app.css?v=33",
  "./js/config.js?v=33",
  "./js/app.js?v=33",
  "./js/logic.js?v=33",
  "./js/render.js?v=33",
  "./js/storage.js?v=33",
  "./js/map.js?v=33",
  "./js/notify.js?v=33",
  "./js/live.js?v=33",
  "./js/bird.js?v=33",
  "./fonts/dm-sans-5.3.1-latin.woff2",
  "./fonts/dm-sans-5.3.1-latin-ext.woff2",
  "./vendor/supabase-js-2.120.0.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/logo-liggende.png",
  "./icons/logo-staende.png",
];

// Så lenge venter siden på nettet før kopien brukes. Svaret fra nettet lagres likevel når det kommer.
const NETWORK_WAIT = 3000;

function isAppFile(url) {
  if (url.origin !== self.location.origin) return false;
  const path = url.pathname;
  return path.endsWith("/") || /\.(html|js|css|webmanifest|png|woff2)$/.test(path);
}

// Innholdet bak disse adressene endres aldri (PERF-11, fra 1.20.0). En ny versjon av appen har et nytt
// tall i ?v=, og en ny skrift eller et nytt bibliotek har et nytt filnavn. config.js er unntatt: den
// kan endres uten ny versjon, for eksempel når CAPTCHA slås på, og må da nå telefonene med en gang.
function isFixed(url) {
  const path = url.pathname;
  if (path.endsWith("/js/config.js")) return false;
  return url.searchParams.has("v") || /\/(fonts|vendor)\/[^/]+$/.test(path);
}

async function fromNetwork(request) {
  return fetch(new Request(request, { cache: "no-cache" }));
}

async function put(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response);
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(ASSETS.map(async (path) => {
      const response = await fromNetwork(path);
      if (response.ok) await cache.put(path, response);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => OWN_CACHE.test(key) && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Kopien først, med nøyaktig samme adresse. Mangler den, hentes filen og lagres.
async function cacheFirst(event) {
  const hit = await caches.match(event.request);
  if (hit) return hit;
  const response = await fetch(event.request);
  if (response.ok) event.waitUntil(put(event.request, response.clone()).catch(() => {}));
  return response;
}

// Kopien når nettet feiler. Forsiden er reserve bare når en side åpnes. Et skript eller stilark får ikke HTML.
async function fallback(request) {
  return (await caches.match(request, { ignoreSearch: true }))
    || (request.mode === "navigate" ? await caches.match("./") : null);
}

// Nettet først. Svarer det ikke innen NETWORK_WAIT, brukes kopien, og svaret fra nettet lagres når det kommer.
// Er cachen full eller ikke tilgjengelig, brukes svaret fra nettet likevel. Før 1.19.0 gikk det til
// reserven, og telefonen kunne få gammel JavaScript eller en feil (SW-01).
function networkFirst(event) {
  const network = fromNetwork(event.request).then(async (response) => {
    if (response.ok) await put(event.request, response.clone()).catch(() => {});
    return response;
  });
  event.waitUntil(network.catch(() => {}));
  return (async () => {
    let timer = null;
    const slow = new Promise((resolve) => {
      timer = setTimeout(resolve, NETWORK_WAIT, "slow");
    });
    try {
      const first = await Promise.race([network, slow]);
      if (first !== "slow") return first;
      return (await fallback(event.request)) || (await network);
    } catch {
      return (await fallback(event.request)) || Response.error();
    } finally {
      clearTimeout(timer);
    }
  })();
}

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (!isAppFile(url) || event.request.method !== "GET") return;
  if (event.request.mode !== "navigate" && isFixed(url)) {
    event.respondWith(cacheFirst(event).catch(async () => (await fallback(event.request)) || Response.error()));
    return;
  }
  event.respondWith(networkFirst(event));
});
