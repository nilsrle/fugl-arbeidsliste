// Workeren som starter påminnelsen (OPS-03), med en falsk fetch. Tokenet er oppdiktet.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import worker, { DEFAULT_REPO, WORKFLOW, dispatch } from "./remind.js";

const TOKEN = "github_pat_fiktiv_123";

function fakeFetch(status) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    return new Response(status === 204 ? null : "{}", { status });
  };
  return { calls, fetchImpl };
}

test("workeren ber GitHub kjøre påminnelsen på main, uten testvarsel", async () => {
  const { calls, fetchImpl } = fakeFetch(204);
  assert.equal(await dispatch({ GITHUB_TOKEN: TOKEN }, fetchImpl), 204);
  assert.equal(calls.length, 1);
  const [{ url, options }] = calls;
  assert.equal(url, `https://api.github.com/repos/${DEFAULT_REPO}/actions/workflows/reminder.yml/dispatches`);
  assert.equal(options.method, "POST");
  assert.equal(options.headers.Authorization, `Bearer ${TOKEN}`);
  assert.equal(options.headers.Accept, "application/vnd.github+json");
  assert.ok(options.headers["User-Agent"], "GitHub krever User-Agent");
  assert.deepEqual(JSON.parse(options.body), { ref: "main", inputs: { test: "false" } });

  // Et annet repo, og et svar med innhold, går også.
  const other = fakeFetch(200);
  await dispatch({ GITHUB_TOKEN: TOKEN, GITHUB_REPO: "eksempel/fugl" }, other.fetchImpl);
  assert.match(other.calls[0].url, /\/repos\/eksempel\/fugl\/actions\//);
});

test("uten token eller med et rart repo spør workeren ikke GitHub", async () => {
  const { calls, fetchImpl } = fakeFetch(204);
  await assert.rejects(dispatch({}, fetchImpl), /GITHUB_TOKEN mangler/);
  await assert.rejects(dispatch({ GITHUB_TOKEN: "  " }, fetchImpl), /GITHUB_TOKEN mangler/);
  await assert.rejects(dispatch({ GITHUB_TOKEN: TOKEN, GITHUB_REPO: "eksempel/fugl/../annet" }, fetchImpl), /GITHUB_REPO/);
  assert.equal(calls.length, 0);
});

test("et avslag fra GitHub gir status og hint, men aldri tokenet", async () => {
  for (const [status, hint] of [[401, /feil eller utløpt/], [403, /Actions: Read and write/], [404, /GITHUB_REPO/], [422, /reminder\.yml fra 1\.14\.0/], [500, /neste halvtime/]]) {
    const { fetchImpl } = fakeFetch(status);
    const error = await dispatch({ GITHUB_TOKEN: TOKEN }, fetchImpl).catch((caught) => caught);
    assert.ok(error instanceof Error, `${status} gir en feil`);
    assert.match(error.message, new RegExp(`GitHub svarte ${status}\\.`));
    assert.match(error.message, hint);
    assert.ok(!error.message.includes(TOKEN), "Tokenet står ikke i feilen");
  }
});

test("cron venter på GitHub og blir rød når GitHub sier nei, og workeren har ingen side", async () => {
  const original = globalThis.fetch;
  try {
    let called = 0;
    globalThis.fetch = async () => {
      called += 1;
      return new Response(null, { status: 204 });
    };
    await worker.scheduled({ cron: "8,38 * * * *" }, { GITHUB_TOKEN: TOKEN });
    assert.equal(called, 1);

    globalThis.fetch = async () => new Response("{}", { status: 401 });
    await assert.rejects(worker.scheduled({}, { GITHUB_TOKEN: TOKEN }), /GitHub svarte 401/);
  } finally {
    globalThis.fetch = original;
  }
  assert.equal((await worker.fetch()).status, 404);
});

test("workeren og workflowen er enige om navn, input og plan", () => {
  const workflow = readFileSync(new URL(`../.github/workflows/${WORKFLOW}`, import.meta.url), "utf8");
  // Inputen «test» finnes, er av typen boolean og er av når ingen sier noe annet.
  assert.match(workflow, /workflow_dispatch:\n\s+inputs:\n\s+test:\n(?:\s+\w+: .+\n)*?\s+type: boolean\n\s+default: false\n/);
  assert.match(workflow, /FORCE: \$\{\{ github\.event_name == 'workflow_dispatch' && format\('\{0\}', inputs\.test\) == 'true' && '1' \|\| '0' \}\}/);
  // En kjøring som henger, holder neste kjøring tilbake (concurrency). Uten en grense stopper GitHub den
  // først etter seks timer. Jobben pusher aldri, så GitHubs token skal ikke ligge igjen på disken.
  const limit = workflow.match(/\n    timeout-minutes: (\d+)\n/);
  assert.ok(limit, "jobben remind har timeout-minutes");
  assert.ok(Number(limit[1]) >= 5 && Number(limit[1]) <= 15, "grensen er noen minutter, ikke timer");
  assert.match(workflow, /uses: actions\/checkout@[0-9a-f]{40} # v[\d.]+\n\s+with:\n(?:\s+#.*\n)*\s+persist-credentials: false\n/);

  const config = readFileSync(new URL("./wrangler.jsonc", import.meta.url), "utf8");
  assert.match(config, /"main": "remind\.js"/);
  assert.match(config, /"crons": \["8,38 \* \* \* \*"\]/);
  assert.match(config, /"workers_dev": false/);
  assert.ok(!/GITHUB_TOKEN"\s*:/.test(config), "Tokenet står aldri i oppsettet");
});
