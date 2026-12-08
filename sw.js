const CACHE = "kryssav-v32";
// Appens cacher heter kryssav-v og et tall. Før 1.16.0 het de fugl-v og et tall, og de slettes også.
// Andre apper på samme adresse (for eksempel andre GitHub Pages-sider på nilsrle.github.io) har
// sine egne cacher, og dem rører vi ikke (FUGL-05).
const OWN_CACHE = /^(kryssav|fugl)-v\d+$/;
const ASSETS = [
  "./",
  "./index.html",
  "./personvern.html",
  "./css/app.css",
  "./js/config.js",
  "./js/app.js",
  "./js/logic.js",
  "./js/render.js",
  "./js/storage.js",
  "./js/map.js",
  "./js/notify.js",
  "./js/live.js",
  "./js/bird.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/logo-liggende.png",
  "./icons/logo-staende.png",
];

function isAppFile(url) {
  if (url.origin !== self.location.origin) return false;
  const path = url.pathname;
  return path.endsWith("/") || /\.(html|js|css|webmanifest|png)$/.test(path);
}

async function fromNetwork(request) {
  return fetch(new Request(request, { cache: "no-cache" }));
}

async function put(request, response) {
  const cache = await caches.open(CACHE);
  await cache.put(request, response.clone());
  const path = new URL(request.url).pathname;
  const asset = ASSETS.find((item) => path.endsWith(item.replace("./", "/")) || path.endsWith(`/${item.replace("./", "")}`));
  if (asset) await cache.put(asset, response.clone());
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

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (!isAppFile(url) || event.request.method !== "GET") return;
  event.respondWith((async () => {
    try {
      const response = await fromNetwork(event.request);
      // Er cachen full eller ikke tilgjengelig, brukes svaret fra nettet likevel. Før 1.19.0 gikk det
      // til reserven, og telefonen kunne få gammel JavaScript eller en feil (SW-01).
      if (response.ok) await put(event.request, response.clone()).catch(() => {});
      return response;
    } catch {
      // Forsiden er reserve bare når en side åpnes. Et skript eller stilark får ikke HTML i stedet.
      return (await caches.match(event.request, { ignoreSearch: true }))
        || (event.request.mode === "navigate" ? await caches.match("./") : null)
        || Response.error();
    }
  })());
});
