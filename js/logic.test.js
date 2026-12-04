import assert from "node:assert/strict";
import test from "node:test";
import {
  addDays,
  approvePending,
  birdProgress,
  blankState,
  deleteChore,
  duplicateChore,
  formatRange,
  installOffer,
  isAppleTouch,
  isHere,
  markReminded,
  materialize,
  nextPeriodStart,
  occurrenceLabel,
  periodForDate,
  periodQualifies,
  pickChore,
  REMINDER_WINDOW_HOURS,
  reminderPlan,
  sendBack,
  setFuglReminder,
  stats,
  streakInfo,
  submitWeek,
  toggleCriterion,
  toggleInstance,
  unpickChore,
  upsertChore,
  weekdayOf,
} from "./logic.js";

const anchor = blankState().settings;

function task(state, choreId, periodId = "2026-12-11") {
  return state.instances.find((item) => item.periodId === periodId && item.choreId === choreId);
}

test("fredag til fredag annenhver uke", () => {
  assert.equal(weekdayOf("2026-11-27"), 5);
  assert.equal(weekdayOf("2026-12-04"), 5);
  assert.equal(isHere("2026-11-27", anchor), true);
  assert.equal(isHere("2026-12-02", anchor), true);
  assert.equal(isHere("2026-12-04", anchor), true);
  assert.equal(isHere("2026-12-05", anchor), false);
  assert.equal(isHere("2026-12-10", anchor), false);
  assert.equal(isHere("2026-12-11", anchor), true);
  assert.equal(isHere("2026-12-18", anchor), true);
  assert.equal(isHere("2026-12-19", anchor), false);
  assert.equal(isHere("2026-12-24", anchor), false);
  assert.equal(isHere("2026-12-25", anchor), true);
  assert.equal(periodForDate("2026-12-02", anchor).id, "2026-11-27");
  assert.equal(periodForDate("2026-12-02", anchor).end, "2026-12-04");
  assert.equal(periodForDate("2026-12-15", anchor).id, "2026-12-11");
  assert.equal(periodForDate("2026-12-15", anchor).end, "2026-12-18");
  assert.equal(periodForDate("2026-12-20", anchor), null);
  assert.equal(nextPeriodStart("2026-12-02", anchor), "2026-12-11");
  assert.equal(nextPeriodStart("2026-12-15", anchor), "2026-12-25");
  assert.equal(nextPeriodStart("2026-12-20", anchor), "2026-12-25");
  assert.equal(formatRange("2026-11-27", "2026-12-04"), "27. november – 4. desember");
  assert.equal(formatRange("2026-12-11", "2026-12-18"), "11.–18. desember");
});

test("hun tjener per godkjent oppgave, selv om listen ikke er full", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  const submitted = submitWeek(state, "2026-12-11", "2026-12-15");
  assert.equal(submitted.ok, true);
  assert.equal(bath.status, "pending");
  const approved = approvePending(state, "2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z");
  assert.equal(approved.ok, true);
  assert.equal(approved.payout.choreKr, 80);
  assert.equal(approved.payout.bonusKr, 0);
  assert.equal(stats(state).earned, 80);
  assert.equal(stats(state).unpaid, 80);
  assert.equal(streakInfo(state, "2026-12-15").streak, 0);
});

test("bonus når X oppgaver er godkjent i perioden, uten streak-penger", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of state.instances) toggleInstance(state, instance.id);
  assert.equal(submitWeek(state, "2026-12-11", "2026-12-15").ok, true);
  const approved = approvePending(state, "2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z");
  assert.equal(approved.payout.choreKr, 370);
  assert.equal(approved.payout.bonusKr, 50);
  assert.equal(approved.payout.amountKr, 420);
  assert.equal(streakInfo(state, "2026-12-15").streak, 1);
  assert.equal(streakInfo(state, "2026-12-15").completedWeeks, 1);
  const again = approvePending(state, "2026-12-11", "2026-12-15");
  assert.equal(again.ok, false);
  assert.equal(state.payouts.length, 1);
});

test("uferdig oppgave stenges og neste uke starter på nytt", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  const submitted = submitWeek(state, "2026-12-11", "2026-12-15");
  assert.equal(submitted.ok, true);
  assert.equal(bath.status, "pending");
  assert.equal(task(state, "gang").status, "missed");
  assert.equal(state.periods["2026-12-11"].closed, true);
  assert.equal(submitWeek(state, "2026-12-11", "2026-12-16").ok, false);
  assert.equal(approvePending(state, "2026-12-11", "2026-12-15", "2026-12-15T12:00:00Z").payout.choreKr, 80);
  assert.equal(streakInfo(state, "2026-12-15").streak, 0);

  materialize(state, "2026-12-26");
  const fresh = state.instances.find((item) => item.periodId === "2026-12-25" && item.choreId === "gang");
  assert.equal(fresh.status, "open");
  assert.equal(fresh.checked, false);
  assert.equal(fresh.id, "i-2026-12-25-gang");
  assert.equal(state.instances.filter((item) => item.periodId === "2026-12-11" && item.choreId === "gang" && item.status === "missed").length, 1);
  assert.equal(state.instances.filter((item) => item.periodId === "2026-12-25" && item.status === "open").length, 7);
});

test("en uke som ikke sendes inn, stenges når perioden er over", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = state.instances.find((item) => item.choreId === "bad");
  toggleInstance(state, bath.id);
  materialize(state, "2026-12-19");
  assert.equal(bath.status, "missed");
  assert.equal(state.payouts.length, 0);
  assert.equal(state.instances.filter((item) => item.periodId === "2026-12-25").length, 0);
  materialize(state, "2026-12-25");
  const fresh = state.instances.filter((item) => item.periodId === "2026-12-25" && item.status === "open");
  assert.equal(fresh.length, 7);
  assert.ok(fresh.every((item) => !item.checked));
  const late = sendBack(state, "2026-12-11", [bath.id], "For sent.", "2026-12-26");
  assert.equal(late.ok, false);
});

test("hele listen innen fristen gir streak, for sen uke bryter den", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of [...state.instances]) toggleInstance(state, instance.id);
  submitWeek(state, "2026-12-11", "2026-12-18");
  approvePending(state, "2026-12-11", "2026-12-18", "2026-12-18T20:00:00Z");
  assert.equal(streakInfo(state, "2026-12-18").streak, 1);

  materialize(state, "2026-12-26");
  assert.equal(streakInfo(state, "2026-12-26").streak, 1);
  const second = state.instances.filter((item) => item.periodId === "2026-12-25" && item.status === "open");
  assert.equal(second.length, 7);
  materialize(state, "2027-01-02");
  assert.equal(streakInfo(state, "2027-01-02").streak, 0);
  assert.equal(streakInfo(state, "2027-01-02").completedWeeks, 1);
});

test("to hele uker på rad øker streaken, uten pengebonus", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of state.instances.filter((item) => item.status === "open")) toggleInstance(state, instance.id);
  submitWeek(state, "2026-12-11", "2026-12-16");
  approvePending(state, "2026-12-11", "2026-12-16", "2026-12-16T12:00:00Z");
  materialize(state, "2026-12-26");
  for (const instance of state.instances.filter((item) => item.periodId === "2026-12-25" && item.status === "open")) {
    toggleInstance(state, instance.id);
  }
  submitWeek(state, "2026-12-25", "2026-12-28");
  const payout = approvePending(state, "2026-12-25", "2026-12-28", "2026-12-28T12:00:00Z").payout;
  assert.equal(streakInfo(state, "2026-12-28").streak, 2);
  assert.equal(payout.bonusKr, 50);
  assert.equal(payout.choreKr, 370);
  assert.equal(birdProgress(2).current.id, "bow");
  assert.equal(birdProgress(2).next.id, "beanie");
});

test("forelder kan sende tilbake med én beskjed", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  submitWeek(state, "2026-12-11", "2026-12-15");
  const result = sendBack(state, "2026-12-11", [bath.id], "Speilet er ikke klart.", "2026-12-15");
  assert.equal(state.periods["2026-12-11"].closed, false);
  assert.equal(result.ok, true);
  assert.equal(bath.status, "open");
  assert.equal(bath.checked, false);
  assert.equal(bath.reviewNote, "Speilet er ikke klart.");
  assert.equal(state.payouts.length, 0);
  const missing = sendBack(state, "2026-12-11", [bath.id], "");
  assert.equal(missing.ok, false);
});

test("ferdig-punkter kan hukes av og styrer oppgaven", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = task(state, "bad");
  toggleCriterion(state, bath.id, "Speil klart");
  assert.equal(bath.checked, false);
  toggleCriterion(state, bath.id, "Håndkle på krok");
  toggleCriterion(state, bath.id, "Søppel tømt");
  assert.equal(bath.checked, true);
  const submitted = submitWeek(state, "2026-12-11", "2026-12-15");
  assert.equal(submitted.ok, true);
});

test("velg X av Y og eget område", () => {
  const state = materialize(blankState(), "2026-12-15");
  upsertChore(state, {
    id: "rom",
    title: "Rydd pulten",
    amountKr: 40,
    position: 3,
    egetOmrade: true,
    doneCriteria: [],
    instructions: "Bøker i hylla.",
  });
  upsertChore(state, {
    id: "stov",
    title: "Støvsug trappa",
    amountKr: 60,
    position: 4,
    choiceGroup: "Ekstra",
    choicePick: 1,
    doneCriteria: [],
  });
  upsertChore(state, {
    id: "vindu",
    title: "Puss et vindu",
    amountKr: 60,
    position: 5,
    choiceGroup: "Ekstra",
    choicePick: 1,
    doneCriteria: [],
  });
  materialize(state, "2026-12-15");
  assert.ok(state.instances.some((item) => item.choreId === "rom"));
  assert.equal(state.instances.some((item) => item.choreId === "stov"), false);
  assert.equal(pickChore(state, "2026-12-11", "stov").ok, true);
  assert.equal(pickChore(state, "2026-12-11", "vindu").ok, false);
  unpickChore(state, "2026-12-11", "stov");
  assert.equal(pickChore(state, "2026-12-11", "vindu").ok, true);
});

test("endring av åpen oppgave gjelder nå, stengt beløp står", () => {
  const state = materialize(blankState(), "2026-12-15");
  const gang = task(state, "gang");
  upsertChore(state, { ...state.chores.find((item) => item.id === "gang"), amountKr: 15, title: "Gangen" });
  assert.equal(gang.amountKr, 15);
  assert.equal(gang.title, "Gangen");
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  submitWeek(state, "2026-12-11", "2026-12-15");
  approvePending(state, "2026-12-11", "2026-12-15", "2026-12-15T12:00:00Z");
  upsertChore(state, { ...state.chores.find((item) => item.id === "bad"), amountKr: 10, title: "Badet, nytt navn" });
  assert.equal(bath.amountKr, 80);
  assert.equal(bath.title, "Vask badet oppe");
  upsertChore(state, { ...state.chores.find((item) => item.id === "gang"), amountKr: 99, title: "Annet" });
  assert.equal(gang.amountKr, 15);
  assert.equal(gang.status, "missed");
  deleteChore(state, "oppvask-1");
  assert.equal(state.instances.some((item) => item.choreId === "oppvask-1" && item.status === "open"), false);
  assert.equal(state.instances.some((item) => item.choreId === "oppvask-2"), true);
});

test("påminnelse treffer bare midt i uken når noe gjenstår", () => {
  const state = materialize(blankState(), "2026-12-15");
  assert.equal(reminderPlan(state, "2026-12-15", 18, 2).reason, "ingen-emne");
  state.settings.ntfyFugl = "fugl-test";
  const plan = reminderPlan(state, "2026-12-15", 18, 2);
  assert.equal(plan.send, true);
  assert.equal(plan.openCount, 7);
  assert.equal(reminderPlan(state, "2026-12-15", 17, 2).send, false);
  assert.equal(reminderPlan(state, "2026-12-20", 18, 2).reason, "ikke-hos-nils");
  setFuglReminder(state, 3, 16);
  assert.equal(reminderPlan(state, "2026-12-16", 16, 3).send, true);
});

test("samme oppgave to ganger er to egne rader", () => {
  const state = materialize(blankState(), "2026-12-15");
  const copies = state.instances.filter((item) => item.periodId === "2026-12-11" && item.choreId.startsWith("oppvask"));
  assert.equal(copies.length, 2);
  assert.equal(occurrenceLabel(copies[0], copies, state.chores), "Ta ut av oppvaskmaskin (1/2)");
  assert.equal(occurrenceLabel(copies[1], copies, state.chores), "Ta ut av oppvaskmaskin (2/2)");
  const added = duplicateChore(state, "klaer-1");
  assert.equal(added.ok, true);
  assert.notEqual(added.chore.id, "klaer-1");
  assert.equal(added.chore.title, "Brett klær");
  assert.equal(added.chore.amountKr, 40);
  materialize(state, "2026-12-15");
  const folding = state.instances.filter((item) => item.periodId === "2026-12-11" && item.title === "Brett klær" && item.status === "open");
  assert.equal(folding.length, 3);
  const labels = folding.map((item) => occurrenceLabel(item, folding, state.chores)).sort();
  assert.deepEqual(labels, ["Brett klær (1/3)", "Brett klær (2/3)", "Brett klær (3/3)"]);
});

test("innsendt uke fryser kravene, og streak venter på godkjenning", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of state.instances) toggleInstance(state, instance.id);
  submitWeek(state, "2026-12-11", "2026-12-15");
  approvePending(state, "2026-12-11", "2026-12-15", "2026-12-15T12:00:00Z");
  materialize(state, "2026-12-26");
  for (const instance of state.instances.filter((item) => item.periodId === "2026-12-25" && item.status === "open")) {
    toggleInstance(state, instance.id);
  }
  submitWeek(state, "2026-12-25", "2027-01-01");
  assert.equal(state.periods["2026-12-25"].requirementsFrozen, true);
  const frozen = state.periods["2026-12-25"].requirements.fixedIds.length;
  upsertChore(state, { title: "Ekstra vask", amountKr: 10, position: 20 });
  materialize(state, "2027-01-02");
  assert.equal(state.periods["2026-12-25"].requirements.fixedIds.length, frozen);
  const info = streakInfo(state, "2027-01-02");
  assert.equal(info.pendingWouldQualify, true);
  assert.equal(info.streak, 1);
});

test("påminnelse klokken 23 venter til samme kveld og kommer ikke etter midnatt", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.settings.ntfyFugl = "fugl-test";
  state.settings.fuglReminderWeekday = null;
  state.settings.reminderWeekday = 2;
  state.settings.reminderHour = 23;
  assert.equal(reminderPlan(state, "2026-12-15", 0, 2).send, false);
  assert.equal(reminderPlan(state, "2026-12-15", 23, 2).send, true);
  assert.equal(reminderPlan(state, "2026-12-16", 0, 3).send, false);
});

test("påminnelsen tåler at GitHub er sent ute, men sendes bare én gang", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.settings.ntfyFugl = "fugl-test";
  assert.equal(reminderPlan(state, "2026-12-15", 17, 2).reason, "feil-tid");
  assert.equal(reminderPlan(state, "2026-12-15", 18, 2).send, true);
  assert.equal(reminderPlan(state, "2026-12-15", 20, 2).send, true);
  assert.equal(reminderPlan(state, "2026-12-15", 18 + REMINDER_WINDOW_HOURS, 2).reason, "feil-tid");
  assert.equal(reminderPlan(state, "2026-12-16", 18, 3).reason, "feil-tid");
  markReminded(state, "2026-12-15");
  assert.equal(reminderPlan(state, "2026-12-15", 20, 2).reason, "allerede-sendt");
  assert.equal(reminderPlan(state, "2026-12-15", 12, 2, true).send, true);
});

test("rekkefølge blir 0, 1, 2 etter sletting", () => {
  const state = blankState();
  deleteChore(state, "bad");
  const positions = state.chores.map((chore) => chore.position).sort((a, b) => a - b);
  assert.deepEqual(positions, positions.map((_, index) => index));
});

test("2. desember er inne i uken som slutter 4. desember", () => {
  const state = materialize(blankState(), "2026-12-02");
  const open = state.instances.filter((item) => item.periodId === "2026-11-27" && item.status === "open");
  assert.equal(open.length, 7);
  assert.equal(submitWeek(state, "2026-11-27", "2026-12-02").ok, false);
  toggleInstance(state, open[0].id);
  assert.equal(submitWeek(state, "2026-11-27", "2026-12-02").ok, true);
});

test("ugyldig beløp endrer ikke oppgaven", () => {
  const state = blankState();
  const bath = state.chores.find((item) => item.id === "bad");
  const rejected = upsertChore(state, { ...bath, amountKr: "80,5" });
  assert.equal(rejected.ok, false);
  assert.match(rejected.message, /helt tall/);
  assert.equal(state.chores.find((item) => item.id === "bad").amountKr, 80);
  assert.equal(upsertChore(state, { ...bath, amountKr: "80 kr" }).chore.amountKr, 80);
  const saved = upsertChore(state, { ...bath, amountKr: "90" });
  assert.equal(saved.ok, true);
  assert.equal(saved.chore.amountKr, 90);
});

test("hun kan ikke sende inn før uken har startet", () => {
  const state = materialize(blankState(), "2026-11-20");
  assert.equal(state.instances.length, 0);
  assert.equal(addDays("2026-12-25", 7), "2027-01-01");
});

test("installasjonsvalget vises bare når det kan brukes", () => {
  assert.equal(installOffer({ standalone: true, canPrompt: true, apple: true }), "none");
  assert.equal(installOffer({ canPrompt: true }), "prompt");
  assert.equal(installOffer({ apple: true }), "apple");
  assert.equal(installOffer({}), "none");
  assert.equal(installOffer(), "none");
});

test("iPhone og iPad gjenkjennes, også iPad som later som den er en Mac", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15";
  const android = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
  assert.equal(isAppleTouch(iphone, 5), true);
  assert.equal(isAppleTouch(mac, 5), true);
  assert.equal(isAppleTouch(mac, 0), false);
  assert.equal(isAppleTouch(android, 5), false);
  assert.equal(isAppleTouch(), false);
});
