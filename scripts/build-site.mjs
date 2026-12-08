// Bygger mappen som publiseres på GitHub Pages (FUGL-01). Bare filene appen trenger, kommer med:
// sidene, skriptene, stilarket, manifestet, service workeren og ikonene. README, SQL, tester,
// skript og dokumentasjon publiseres ikke. Lister du en ny fil i appen, må den inn i SITE_FILES.
// Bygget stopper hvis en side, manifestet, sw.js eller et skript peker på en fil som ikke er med.
//
// Bruk: node scripts/build-site.mjs [mappe]   (standard: _site)
// Mappen slettes før bygget. I repoet må den derfor være _site eller ligge under _site (BUILD-01).
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, normalize, parse, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const SITE_FILES = [
  "index.html",
  "personvern.html",
  "manifest.webmanifest",
  "sw.js",
  "css/app.css",
  "js/app.js",
  "js/bird.js",
  "js/config.js",
  "js/live.js",
  "js/logic.js",
  "js/map.js",
  "js/notify.js",
  "js/render.js",
  "js/storage.js",
];

// Mapper som kopieres hele: bildene, skriften og Supabase-biblioteket, med lisensene (fra 1.20.0).
export const SITE_DIRS = ["icons", "fonts", "vendor"];

// BUILD-01 (fra 1.19.0): målet slettes før bygget. Før kunne en feilskrevet mappe, for eksempel «js»,
// slette kildekoden og endringer som ikke var lagret. Nå stoppes et mål i repoet som ikke er _site, og
// et mål som er repoet selv eller en mappe over det, før noe slettes.
export const SITE_OUT = "_site";

export function checkTarget(root, out) {
  const base = resolve(root);
  const target = resolve(out);
  if (target === base || base.startsWith(target + sep) || target === parse(target).root) {
    throw new Error(`Bygget kan ikke ligge i ${out}. Det ville slettet repoet.`);
  }
  if (target.startsWith(base + sep) && relative(base, target).split(sep)[0] !== SITE_OUT) {
    throw new Error(`Bygget kan ikke ligge i ${relative(base, target)}. Mappen slettes før bygget. Bruk ${SITE_OUT}.`);
  }
  return target;
}

export function buildSite(root, out) {
  checkTarget(root, out);
  rmSync(out, { recursive: true, force: true });
  for (const file of SITE_FILES) {
    mkdirSync(dirname(join(out, file)), { recursive: true });
    cpSync(join(root, file), join(out, file));
  }
  for (const dir of SITE_DIRS) cpSync(join(root, dir), join(out, dir), { recursive: true });
  const missing = missingReferences(out);
  if (missing.length) throw new Error(`Siden peker på filer som ikke er med i bygget: ${missing.join(", ")}`);
  return listFiles(out);
}

// Alle filene i mappen, med / mellom mappene.
export function listFiles(dir, base = dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path, base) : [relative(base, path).split(sep).join("/")];
  }).sort();
}

// En lokal adresse, uten spørring og anker. null for adresser til andre nettsteder, e-post og lignende.
function localPath(ref, fromFile) {
  const value = String(ref || "").trim();
  if (!value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) return null;
  const clean = value.split(/[?#]/)[0];
  const joined = posix.normalize(posix.join(posix.dirname(fromFile), clean));
  return joined === "." || joined.endsWith("/") ? posix.join(joined, "index.html") : joined;
}

// Det sidene, manifestet, service workeren, stilarket og skriptene peker på, som mangler i mappen.
export function missingReferences(out) {
  const refs = new Set();
  const add = (ref, from) => {
    const path = localPath(ref, from);
    if (path) refs.add(path);
  };
  const read = (file) => readFileSync(join(out, file), "utf8");
  for (const file of listFiles(out)) {
    if (file.endsWith(".html")) {
      const html = read(file);
      for (const [, ref] of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) add(ref, file);
      for (const [, json] of html.matchAll(/<script type="importmap">([\s\S]*?)<\/script>/g)) {
        for (const [key, value] of Object.entries(JSON.parse(json).imports || {})) {
          add(key, file);
          add(value, file);
        }
      }
    } else if (file.endsWith(".webmanifest")) {
      const manifest = JSON.parse(read(file));
      add(manifest.start_url, file);
      for (const icon of manifest.icons || []) add(icon.src, file);
    } else if (file.endsWith(".css")) {
      for (const [, ref] of read(file).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) add(ref, file);
    } else if (file.endsWith(".js")) {
      const code = read(file);
      for (const [, ref] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g)) add(ref, file);
      // Bilder i HTML-en skriptene lager, er relative til siden, ikke til skriptet.
      for (const [, ref] of code.matchAll(/["'](\.\/(?:icons|css)\/[^"'?#]+)/g)) add(ref, "index.html");
      for (const [, ref] of code.matchAll(/serviceWorker\.register\(\s*["']([^"']+)["']/g)) add(ref, "index.html");
      if (file === "sw.js") {
        const assets = code.match(/const ASSETS = (\[[\s\S]*?\]);/);
        if (assets) for (const ref of JSON.parse(assets[1].replace(/,\s*\]/, "]"))) add(ref, file);
      }
    }
  }
  return [...refs].filter((path) => !existsSync(join(out, path))).sort();
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const out = resolve(root, process.argv[2] || SITE_OUT);
  if (!normalize(out).startsWith(root + sep)) throw new Error("Bygget må ligge inne i repoet.");
  checkTarget(root, out);
  const files = buildSite(root, out);
  console.log(`Siden er bygget i ${relative(root, out)}: ${files.length} filer.`);
}
