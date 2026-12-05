import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite, missingReferences, SITE_FILES } from "./build-site.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("GitHub Pages får bare appens filer, og alt sidene peker på, er med (FUGL-01)", () => {
  const out = mkdtempSync(join(tmpdir(), "fugl-site-"));
  try {
    const files = buildSite(root, out);
    for (const needed of ["index.html", "personvern.html", "manifest.webmanifest", "sw.js", "css/app.css", "js/app.js", "icons/icon-192.png"]) {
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

test("listen over filer i bygget har alle skriptene appen laster", () => {
  for (const file of ["js/app.js", "js/logic.js", "js/render.js", "js/storage.js", "js/map.js", "js/notify.js", "js/bird.js", "js/config.js", "js/live.js"]) {
    assert.ok(SITE_FILES.includes(file), file);
  }
  assert.ok(!SITE_FILES.some((file) => file.includes(".test.")), "Ingen tester");
});
