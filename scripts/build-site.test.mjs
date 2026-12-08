import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite, checkTarget, missingReferences, SITE_FILES } from "./build-site.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("GitHub Pages får bare appens filer, og alt sidene peker på, er med (FUGL-01)", () => {
  const out = mkdtempSync(join(tmpdir(), "kryssav-site-"));
  try {
    const files = buildSite(root, out);
    for (const needed of ["index.html", "personvern.html", "manifest.webmanifest", "sw.js", "css/app.css", "js/app.js", "icons/icon-192.png", "icons/logo-liggende.png", "icons/logo-staende.png", "fonts/dm-sans-5.3.1-latin.woff2", "fonts/OFL.txt", "vendor/supabase-js-2.120.0.js", "vendor/LICENSES.txt"]) {
      assert.ok(files.includes(needed), `${needed} er med`);
    }
    const forbidden = files.filter((file) =>
      /\.(md|sql|mjs|sh|json)$/.test(file) || /\.test\./.test(file) || /^(docs|supabase|scripts|\.github)\//.test(file));
    assert.deepEqual(forbidden, [], "README, SQL, tester, skript og dokumentasjon er ikke med");
    assert.deepEqual(missingReferences(out), [], "Alt sidene, manifestet og skriptene peker på, finnes");

    // Mangler en fil som appen trenger, stopper bygget.
    rmSync(join(out, "js/bird.js"));
    rmSync(join(out, "icons/icon-512.png"));
    assert.deepEqual(missingReferences(out), ["icons/icon-512.png", "js/bird.js"]);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("appen heter KryssAv i fanen, på hjemskjermen, på innloggingen og i personvernerklæringen", () => {
  const read = (file) => readFileSync(join(root, file), "utf8");
  assert.match(read("index.html"), /<title>KryssAv<\/title>/);
  assert.match(read("index.html"), /name="apple-mobile-web-app-title" content="KryssAv"/);
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.name, "KryssAv");
  assert.equal(manifest.short_name, "KryssAv");
  assert.match(read("personvern.html"), /<title>Personvern – KryssAv<\/title>[\s\S]*<h1>Personvern i KryssAv<\/h1>/);
  assert.match(read("js/render.js"), /<h1 class="sr">KryssAv<\/h1>/);
  assert.match(read("js/app.js"), /title: "Test fra KryssAv"/);

  // Det gamle navnet står ingen steder, heller ikke i nøklene på telefonen, cachen eller eksportformatet.
  for (const file of SITE_FILES) {
    const text = read(file);
    assert.ok(!/fugleappen/i.test(text), `${file} har ikke det gamle navnet`);
    assert.ok(!/["'`]fugl-/.test(text), `${file} har ingen navn som begynner med fugl-`);
    assert.ok(!/FUGL_CONFIG/.test(text), `${file} bruker KRYSSAV_CONFIG`);
  }
});

test("listen over filer i bygget har alle skriptene appen laster", () => {
  for (const file of ["js/app.js", "js/logic.js", "js/render.js", "js/storage.js", "js/map.js", "js/notify.js", "js/bird.js", "js/config.js", "js/live.js"]) {
    assert.ok(SITE_FILES.includes(file), file);
  }
  assert.ok(!SITE_FILES.some((file) => file.includes(".test.")), "Ingen tester");
});

// Designprofilen (1.17.0). Verdiene står i docs/designprofil.md. Endres de, endres dokumentet også.
test("farger, skrift og logoer står der designprofilen sier", () => {
  const read = (file) => readFileSync(join(root, file), "utf8");
  const css = read("css/app.css");
  for (const [token, value] of [["--kv-petrol", "#073f3c"], ["--kv-orange", "#f5a623"], ["--kv-cream", "#faf8f2"], ["--kv-ink", "#172e2d"]]) {
    assert.match(css, new RegExp(`${token}: ${value};`), `${token} er ${value}`);
  }
  assert.match(css, /--font-sans: "DM Sans", system-ui/);
  assert.ok(!/Fredoka|Nunito|--coral/.test(css), "De gamle skriftene og fargene er borte");
  // Skriften ligger i repoet, med lisensen, og ingen side laster noe fra Google Fonts (PERF-11, PRIV-03).
  assert.match(css, /@font-face \{[^}]*font-family: "DM Sans";[^}]*url\("\.\.\/fonts\/dm-sans-5\.3\.1-latin\.woff2"\)/);
  assert.ok(existsSync(join(root, "fonts", "OFL.txt")), "Lisensen til skriften følger med");
  const index = read("index.html");
  assert.match(index, /<link rel="preload" href="\.\/fonts\/dm-sans-5\.3\.1-latin\.woff2" as="font" type="font\/woff2" crossorigin>/);
  for (const file of ["index.html", "personvern.html", "css/app.css", "js/storage.js", "js/render.js"]) {
    assert.ok(!/https:\/\/(fonts\.googleapis|fonts\.gstatic|esm\.sh)/.test(read(file)), `${file} laster ingenting fra Google Fonts eller esm.sh`);
  }
  assert.match(index, /<meta name="theme-color" content="#faf8f2">/);
  assert.match(read("personvern.html"), /<meta name="theme-color" content="#faf8f2">[\s\S]*<img class="logo-wide" src="\.\/icons\/logo-liggende\.png" alt=""/);
  const manifest = JSON.parse(read("manifest.webmanifest"));
  assert.equal(manifest.theme_color, "#faf8f2");
  assert.equal(manifest.background_color, "#faf8f2");
  const sw = read("sw.js");
  assert.ok(sw.includes('"./icons/logo-liggende.png"') && sw.includes('"./icons/logo-staende.png"'), "Logoene virker uten nett");
  assert.ok(read("docs/designprofil.md").includes("`#073F3C`"), "Designprofilen er dokumentert");
});

test("bygget sletter aldri en kildemappe eller repoet (BUILD-01)", () => {
  // Et lite repo i en midlertidig mappe, så testen aldri kan slette det ekte repoet.
  const fake = mkdtempSync(join(tmpdir(), "kryssav-repo-"));
  try {
    mkdirSync(join(fake, "js"));
    writeFileSync(join(fake, "js", "app.js"), "// ulagret endring\n");
    for (const target of [join(fake, "js"), fake, dirname(fake), join(fake, "docs"), join(fake, "_sitex")]) {
      assert.throws(() => buildSite(fake, target), /kan ikke ligge i/, target);
    }
    assert.ok(existsSync(join(fake, "js", "app.js")), "Kildefilen er der fortsatt");
    assert.equal(checkTarget(fake, join(fake, "_site")), join(fake, "_site"));
    assert.equal(checkTarget(fake, join(fake, "_site", "test")), join(fake, "_site", "test"));
    // Utenfor repoet er greit, som i testen over.
    const outside = join(tmpdir(), "kryssav-bygg-utenfor");
    assert.equal(checkTarget(fake, outside), outside);
  } finally {
    rmSync(fake, { recursive: true, force: true });
  }
});
