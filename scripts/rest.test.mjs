import assert from "node:assert/strict";
import test from "node:test";
import { RestError, allowedCode, publicError, restBase, restErrorHint, restFailure, restJson } from "./rest.mjs";

test("adressen til REST-API-et tåler skråstrek og /rest/v1 til slutt", () => {
  assert.equal(restBase("https://abc.supabase.co"), "https://abc.supabase.co/rest/v1");
  assert.equal(restBase("https://abc.supabase.co/"), "https://abc.supabase.co/rest/v1");
  assert.equal(restBase(" https://abc.supabase.co/rest/v1/ "), "https://abc.supabase.co/rest/v1");
  assert.equal(restBase("https://abc.supabase.co/rest/v1"), "https://abc.supabase.co/rest/v1");
  assert.equal(restBase(""), "");
  assert.equal(restBase(undefined), "");
});

test("feil fra Supabase får en forklaring uten data fra familien", () => {
  assert.match(
    restErrorHint('rpc/maintain_periods → 404 {"code":"PGRST125","message":"Invalid path specified in request URL"}'),
    /SUPABASE_URL/,
  );
  assert.match(
    restErrorHint('children?select=* → 403 {"code":"42501","message":"permission denied for table children"}'),
    /schema\.sql/,
  );
  assert.match(restErrorHint('rpc/maintain_periods → 401 {"message":"Invalid API key"}'), /SUPABASE_SERVICE_ROLE_KEY/);
  assert.match(restErrorHint('adults?select=* → 404 {"code":"PGRST205"}'), /ikke oppdatert/);
  assert.equal(restErrorHint("fetch failed"), "");
});

test("en feil til den offentlige loggen har bare operasjon, status og en kjent kode (FUGL-03)", async () => {
  assert.equal(allowedCode("42501"), "42501");
  assert.equal(allowedCode("42P01"), "42P01");
  assert.equal(allowedCode("PGRST205"), "PGRST205");
  assert.equal(allowedCode("ola@eksempel.no"), "");
  assert.equal(allowedCode("42501 Ola"), "");
  assert.equal(allowedCode(undefined), "");

  const answer = (status, body) => new Response(body, { status });
  const denied = await restFailure("children", answer(403, JSON.stringify({ code: "42501", message: "permission denied", details: "Ola Nordmann" })));
  assert.ok(denied instanceof RestError);
  assert.equal(denied.message, "children → 403 (42501)");
  assert.match(restErrorHint(denied), /får ikke lese tabellene/);
  assert.equal((await restFailure("families", answer(500, "<p>Ola Nordmann</p>"))).message, "families → 500");

  await assert.rejects(restJson("periods", answer(200, "ola@eksempel.no")), { message: "periods → 200 (svaret var ikke JSON)" });
  assert.deepEqual(await restJson("periods", answer(200, "[1]")), [1]);
  assert.deepEqual(await restJson("periods", answer(200, "")), []);

  assert.equal(publicError(new SyntaxError("Unexpected token, \"ola@eksempel.no\" is not valid JSON")), "Supabase svarte ikke som ventet (SyntaxError).");
  assert.equal(publicError(denied), "children → 403 (42501)");
  assert.equal(restErrorHint(new TypeError("fetch failed: ola@eksempel.no")), "");
});
