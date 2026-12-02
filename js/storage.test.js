import assert from "node:assert/strict";
import test from "node:test";
import { blankState, deleteChore, materialize, upsertChore } from "./logic.js";
import { explainSaveError, missingChoreAmount, planCloudSave, saveCloud } from "./storage.js";

function fakeClient(onUpsert) {
  return {
    from(table) {
      return {
        delete() {
          return {
            in(_column, ids) {
              return { select: async () => ({ data: ids.map((id) => ({ id })), error: null }) };
            },
          };
        },
        upsert(rows) {
          return { select: async () => onUpsert(table, rows) };
        },
      };
    },
  };
}

test("endret beløp blir med i det som skal skrives til Supabase", () => {
  const before = materialize(blankState(), "2026-12-02");
  const after = structuredClone(before);
  const gang = after.chores.find((item) => item.id === "gang");
  const saved = upsertChore(after, { ...gang, amountKr: 15 });
  assert.equal(saved.ok, true);
  const plan = planCloudSave(before, after);
  const chore = plan.chores.upserts.find((row) => row.id === "gang");
  const instance = plan.instances.upserts.find((row) => row.chore_id === "gang" && row.status === "open");
  assert.equal(chore.amount_kr, 15);
  assert.equal(instance.amount_kr, 15);
  assert.equal(planCloudSave(before, structuredClone(before)).chores.upserts.length, 0);
});

test("avvist skriving og tomt svar blir en synlig feil", async () => {
  const state = materialize(blankState(), "2026-12-02");
  const changed = structuredClone(state);
  upsertChore(changed, { ...changed.chores.find((item) => item.id === "bad"), amountKr: 100 });
  await assert.rejects(
    () => saveCloud(fakeClient(() => ({ data: null, error: { code: "42501", message: "new row violates row-level security policy" } })), state, changed),
    /avviste lagringen av chores/,
  );
  await assert.rejects(
    () => saveCloud(fakeClient(() => ({ data: [], error: null })), state, changed),
    /returnerte 0 av /,
  );
  assert.match(explainSaveError({ message: "JWT expired" }, "chores"), /Logg inn på nytt/);
  assert.doesNotMatch(explainSaveError({ message: "permission denied for table chores" }, "chores"), /utløpt/);
});

test("svar med gammelt beløp, tomt svar, null og delvis svar blir avvist", async () => {
  const before = materialize(blankState(), "2026-12-02");
  const after = structuredClone(before);
  const gang = after.chores.find((item) => item.id === "gang");
  upsertChore(after, { ...gang, amountKr: 15 });
  const stale = (table, rows) => {
    if (table !== "chores") return { data: rows, error: null };
    return { data: rows.map((row) => ({ ...row, amount_kr: row.id === "gang" ? 70 : row.amount_kr })), error: null };
  };
  await assert.rejects(() => saveCloud(fakeClient(stale), before, after), /Vask og rydd skogangen/);
  await assert.rejects(
    () => saveCloud(fakeClient(() => ({ data: [], error: null })), before, after),
    /returnerte 0 av /,
  );
  const zero = structuredClone(before);
  upsertChore(zero, { ...zero.chores.find((item) => item.id === "gang"), amountKr: 0 });
  const asNull = (table, rows) => {
    if (table !== "chores") return { data: rows, error: null };
    return { data: rows.map((row) => ({ ...row, amount_kr: row.id === "gang" ? null : row.amount_kr })), error: null };
  };
  await assert.rejects(() => saveCloud(fakeClient(asNull), before, zero), /tomt beløp/);
  const partial = (table, rows) => ({ data: table === "chores" ? rows.slice(0, 1) : rows, error: null });
  const both = structuredClone(before);
  upsertChore(both, { ...both.chores.find((item) => item.id === "gang"), amountKr: 15 });
  upsertChore(both, { ...both.chores.find((item) => item.id === "bad"), amountKr: 10 });
  await assert.rejects(() => saveCloud(fakeClient(partial), before, both), /returnerte 1 av /);
});

test("endring på et frosset øyeblikksbilde sendes, samme objekt gjør ikke det", () => {
  const state = materialize(blankState(), "2026-12-02");
  const before = structuredClone(state);
  const gang = state.chores.find((item) => item.id === "gang");
  gang.amountKr = 15;
  assert.equal(planCloudSave(before, state).chores.upserts.find((row) => row.id === "gang").amount_kr, 15);
  assert.equal(planCloudSave(state, state).chores.upserts.find((row) => row.id === "gang"), undefined);
  assert.equal(missingChoreAmount(before, state, gang), null);
  assert.equal(missingChoreAmount(state, state, gang), null);
  const wanted = { ...before.chores.find((item) => item.id === "gang"), amountKr: 15 };
  assert.equal(missingChoreAmount(before, before, wanted).title, "Vask og rydd skogangen");
});

function clientWithDeletes({ left = [], role = "parent", writes = [] } = {}) {
  return {
    rpc(name) {
      assert.equal(name, "member_role");
      return Promise.resolve({ data: role, error: null });
    },
    from(table) {
      const api = {
        select() {
          return { in: async () => ({ data: left.map((id) => ({ id })), error: null }) };
        },
        delete() {
          return {
            in(_column, ids) {
              writes.push({ table, op: "delete", ids });
              return { select: async () => ({ data: [], error: null }) };
            },
          };
        },
        upsert(rows) {
          writes.push({ table, op: "upsert", ids: rows.map((row) => row.id) });
          return { select: async () => ({ data: rows, error: null }) };
        },
      };
      return api;
    },
  };
}

test("saveCloud skriver det nye beløpet, og en sletting som alt er borte er grei", async () => {
  const before = materialize(blankState(), "2026-12-02");
  const after = structuredClone(before);
  upsertChore(after, { ...after.chores.find((item) => item.id === "gang"), amountKr: 15 });
  deleteChore(after, "middag");
  const writes = [];
  await saveCloud(clientWithDeletes({ writes }), before, after);
  const gang = writes.find((item) => item.table === "chores" && item.op === "upsert");
  assert.ok(gang.ids.includes("gang"));
  assert.ok(writes.some((item) => item.table === "chores" && item.op === "delete" && item.ids.includes("middag")));
});

test("sletting som databasen bare filtrerer bort, blir en feil", async () => {
  const before = materialize(blankState(), "2026-12-02");
  const after = structuredClone(before);
  deleteChore(after, "middag");
  await assert.rejects(
    () => saveCloud(clientWithDeletes({ left: ["middag"] }), before, after),
    /avviste slettingen i chores/,
  );
});
