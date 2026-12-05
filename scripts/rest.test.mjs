import assert from "node:assert/strict";
import test from "node:test";
import { restBase, restErrorHint } from "./rest.mjs";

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
