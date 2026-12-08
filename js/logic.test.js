import assert from "node:assert/strict";
import test from "node:test";
import {
  addDays,
  indexInstances,
  formatKr,
  answerOffer,
  approveMission,
  bonusProgress,
  cancelMission,
  counterMission,
  MAX_OPEN_MISSIONS,
  missionsFor,
  openMissions,
  proposeMission,
  rejectMission,
  validateMission,
  withdrawMission,
  CHORE_ICONS,
  childrenOf,
  choreIcon,
  choresFor,
  guessIcon,
  instanceIcon,
  MISSION_ICON,
  walletFor,
  approvePending,
  PAY_LATE_DAYS,
  GOAL_MAX_KR,
  activeGoal,
  endGoal,
  goalProgress,
  payerReminders,
  setGoal,
  validateGoal,
  unpaidDays,
  unpaidLabel,
  WEEKS_SHOWN,
  weeksAchieved,
  approvalPreview,
  birdProgress,
  blankState as freshState,
  normalizeChild,
  osloToday,
  deleteChore,
  duplicateChore,
  LIMITS,
  MAX_ADULTS,
  formatMoment,
  formatRange,
  groupsOf,
  installOffer,
  isAppleTouch,
  isHere,
  markReminded,
  markPaid,
  materialize,
  nextPeriodStart,
  occurrenceLabel,
  periodForDate,
  periodIsEmpty,
  periodQualifies,
  periodSummaries,
  pickChore,
  reorderChore,
  reorderDuty,
  REMINDER_WINDOW_HOURS,
  reminderPlan,
  adultTopics,
  homeName,
  payerFor,
  payerModes,
  payerName,
  removeAdult,
  removeChild,
  setPayerOverride,
  updateFamily,
  updateSettings,
  normalizeSettings,
  sendBack,
  sharedClaimer,
  setChildReminder,
  stats,
  streakInfo,
  submitWeek,
  toggleCriterion,
  toggleDuty,
  dutyDone,
  toggleInstance,
  unpickChore,
  upgradeLegacyState,
  upsertChild,
  upsertChore,
  upsertDuty,
  weekdayOf,
} from "./logic.js";

// Testene bruker en fast, oppdiktet ukeplan, så datoene i testene ikke avhenger av når de kjøres.
// Prøvemodus starter i dag med én uke om gangen (DEMO-01).
const TEST_PLAN = { anchorDate: "2026-11-27", cycleDays: 14, stayDays: 7 };
const blankState = () => {
  const state = freshState();
  state.children = state.children.map((child) => ({ ...child, ...TEST_PLAN }));
  return state;
};
import { readFileSync } from "node:fs";

const anchor = blankState().children[0];

function task(state, choreId, periodId = "fugl_2026-12-11") {
  return state.instances.find((item) => item.periodId === periodId && item.choreId === choreId);
}

test("prøvemodus starter i dag med én uke om gangen, uten fast dato eller eksempeladresser (DEMO-01)", () => {
  const child = freshState("2027-03-05").children[0];
  assert.equal(child.anchorDate, "2027-03-05");
  assert.equal(child.cycleDays, 7);
  assert.equal(child.stayDays, 6);
  assert.equal(freshState().children[0].anchorDate, osloToday());
  assert.equal(normalizeChild({ name: "Mia" }).anchorDate, osloToday());
  assert.equal(normalizeChild({ name: "Mia", anchorDate: "2027-01-01" }).anchorDate, "2027-01-01");
  // Den gamle faste datoen og eksempeladressene står ikke i koden som publiseres eller i schema.sql.
  for (const file of ["js/logic.js", "js/render.js", "supabase/schema.sql"]) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.equal(text.includes(TEST_PLAN.anchorDate), false, file);
    assert.equal(text.includes("bytt-ut-"), false, file);
  }
});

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
  assert.equal(periodForDate("2026-12-02", anchor).id, "fugl_2026-11-27");
  assert.equal(periodForDate("2026-12-02", anchor).end, "2026-12-04");
  assert.equal(periodForDate("2026-12-15", anchor).id, "fugl_2026-12-11");
  assert.equal(periodForDate("2026-12-15", anchor).end, "2026-12-18");
  assert.equal(periodForDate("2026-12-20", anchor), null);
  assert.equal(nextPeriodStart("2026-12-02", anchor), "2026-12-11");
  assert.equal(nextPeriodStart("2026-12-15", anchor), "2026-12-25");
  assert.equal(nextPeriodStart("2026-12-20", anchor), "2026-12-25");
  assert.equal(formatRange("2026-11-27", "2026-12-04"), "27. november – 4. desember");
  assert.equal(formatRange("2026-12-11", "2026-12-18"), "11.–18. desember");
});

test("et tidspunkt vises i norsk tid, også over midnatt og om sommeren", () => {
  assert.equal(formatMoment("2026-12-05T13:08:00Z"), "5. desember kl. 14.08");
  assert.equal(formatMoment("2026-12-05T23:30:00+00:00"), "6. desember kl. 00.30");
  assert.equal(formatMoment("2027-07-01T06:05:00Z"), "1. juli kl. 08.05");
  assert.equal(formatMoment(""), "");
  assert.equal(formatMoment(null), "");
  assert.equal(formatMoment("ikke et tidspunkt"), "");
});

test("hun tjener per godkjent oppgave, selv om listen ikke er full", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  const submitted = submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  assert.equal(submitted.ok, true);
  assert.equal(bath.status, "pending");
  const approved = approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z");
  assert.equal(approved.ok, true);
  // approve_week i databasen får oppgavene som ble godkjent, og stopper hvis andre venter.
  assert.deepEqual(approved.instances.map((item) => item.id), [bath.id]);
  assert.equal(approved.payout.choreKr, 80);
  assert.equal(approved.payout.bonusKr, 0);
  assert.equal(stats(state).earned, 80);
  assert.equal(stats(state).unpaid, 80);
  assert.equal(streakInfo(state, "2026-12-15").streak, 0);
});

test("bonus når X oppgaver er godkjent i perioden, uten streak-penger", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of state.instances) toggleInstance(state, instance.id);
  assert.equal(submitWeek(state, "fugl_2026-12-11", "2026-12-15").ok, true);
  const approved = approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z");
  assert.equal(approved.payout.choreKr, 370);
  assert.equal(approved.payout.bonusKr, 50);
  assert.equal(approved.payout.amountKr, 420);
  assert.equal(streakInfo(state, "2026-12-15").streak, 1);
  assert.equal(streakInfo(state, "2026-12-15").completedWeeks, 1);
  const again = approvePending(state, "fugl_2026-12-11", "2026-12-15");
  assert.equal(again.ok, false);
  assert.equal(state.payouts.length, 1);
});

test("Godkjenn-knappen viser antall, beløp og bonus før forelderen trykker", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of state.instances) toggleInstance(state, instance.id);
  assert.equal(submitWeek(state, "fugl_2026-12-11", "2026-12-15").ok, true);
  const preview = approvalPreview(state, "fugl_2026-12-11");
  assert.equal(preview.count, 7);
  assert.equal(preview.choreKr, 370);
  assert.equal(preview.bonusKr, 50);
  assert.equal(preview.amountKr, 420);
  const approved = approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z");
  assert.equal(approved.payout.amountKr, preview.amountKr);
  assert.equal(approved.payout.payer, preview.payer);
  assert.equal(approvalPreview(state, "fugl_2026-12-11").count, 0);
  assert.equal(approvalPreview(state, "fugl_2026-12-11").amountKr, 0);
});

test("takken fra forelderen lagres på utbetalingen, trimmet og kort", () => {
  const state = materialize(blankState(), "2026-12-15");
  toggleInstance(state, task(state, "bad").id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  const approved = approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z", `  ${"Takk! ".repeat(60)}  `);
  assert.equal(approved.payout.thanks.length, 200);
  assert.ok(approved.payout.thanks.startsWith("Takk!"));
  const other = materialize(blankState(), "2026-12-15");
  toggleInstance(other, task(other, "bad").id);
  submitWeek(other, "fugl_2026-12-11", "2026-12-15");
  assert.equal(approvePending(other, "fugl_2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z", "   ").payout.thanks, null);
});

test("én oppgave kan sendes tilbake med sin egen beskjed, resten godkjennes", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = task(state, "bad");
  const shoes = task(state, "gang");
  toggleInstance(state, bath.id);
  toggleInstance(state, shoes.id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  assert.equal(sendBack(state, "fugl_2026-12-11", [bath.id], "Speilet er ikke klart.", "2026-12-15").ok, true);
  assert.equal(bath.status, "open");
  assert.equal(bath.reviewNote, "Speilet er ikke klart.");
  assert.equal(shoes.status, "pending");
  assert.equal(approvalPreview(state, "fugl_2026-12-11").count, 1);
  const approved = approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z");
  assert.equal(approved.payout.choreKr, shoes.amountKr);
  assert.equal(bath.status, "open");
});

test("uferdig oppgave stenges og neste uke starter på nytt", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  const submitted = submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  assert.equal(submitted.ok, true);
  assert.equal(bath.status, "pending");
  assert.equal(task(state, "gang").status, "missed");
  assert.equal(state.periods["fugl_2026-12-11"].closed, true);
  assert.equal(submitWeek(state, "fugl_2026-12-11", "2026-12-16").ok, false);
  assert.equal(approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T12:00:00Z").payout.choreKr, 80);
  assert.equal(streakInfo(state, "2026-12-15").streak, 0);

  materialize(state, "2026-12-26");
  const fresh = state.instances.find((item) => item.periodId === "fugl_2026-12-25" && item.choreId === "gang");
  assert.equal(fresh.status, "open");
  assert.equal(fresh.checked, false);
  assert.equal(fresh.id, "i-fugl_2026-12-25-gang");
  assert.equal(state.instances.filter((item) => item.periodId === "fugl_2026-12-11" && item.choreId === "gang" && item.status === "missed").length, 1);
  assert.equal(state.instances.filter((item) => item.periodId === "fugl_2026-12-25" && item.status === "open").length, 7);
});

test("en uke som ikke sendes inn, stenges når perioden er over", () => {
  const state = materialize(blankState(), "2026-12-15");
  const bath = state.instances.find((item) => item.choreId === "bad");
  toggleInstance(state, bath.id);
  materialize(state, "2026-12-19");
  assert.equal(bath.status, "missed");
  assert.equal(state.payouts.length, 0);
  assert.equal(state.instances.filter((item) => item.periodId === "fugl_2026-12-25").length, 0);
  materialize(state, "2026-12-25");
  const fresh = state.instances.filter((item) => item.periodId === "fugl_2026-12-25" && item.status === "open");
  assert.equal(fresh.length, 7);
  assert.ok(fresh.every((item) => !item.checked));
  const late = sendBack(state, "fugl_2026-12-11", [bath.id], "For sent.", "2026-12-26");
  assert.equal(late.ok, false);
});

test("med innsending ved ukeslutt sendes det som er huket av, inn på siste dag", () => {
  const state = materialize(blankState(), "2026-12-15");
  assert.equal(state.settings.autoSubmit, false);
  updateSettings(state, { autoSubmit: true });
  const period = state.periods["fugl_2026-12-11"];
  const bath = task(state, "bad");
  const hall = task(state, "gang");
  toggleInstance(state, bath.id);
  toggleCriterion(state, hall.id, "Sko på plass");
  materialize(state, addDays(period.end, 1));
  assert.equal(bath.status, "pending");
  assert.equal(bath.submittedOn, period.end);
  assert.equal(bath.checked, true);
  assert.equal(hall.status, "missed");
  assert.deepEqual(hall.criteriaDone, []);
  assert.equal(period.closed, true);
  assert.equal(approvalPreview(state, period.id).count, 1);
  const approved = approvePending(state, period.id, addDays(period.end, 2), "2026-12-20T18:00:00Z");
  assert.equal(approved.payout.choreKr, 80);
  materialize(state, addDays(period.end, 3));
  assert.equal(bath.status, "approved");
});

test("innsending ved ukeslutt gir streak når hele listen er huket av", () => {
  const state = materialize(blankState(), "2026-12-15");
  updateSettings(state, { autoSubmit: true });
  const period = state.periods["fugl_2026-12-11"];
  for (const instance of [...state.instances]) toggleInstance(state, instance.id);
  materialize(state, addDays(period.end, 1));
  assert.equal(streakInfo(state, addDays(period.end, 1)).pendingWouldQualify, true);
  approvePending(state, period.id, addDays(period.end, 1), "2026-12-19T09:00:00Z");
  assert.equal(streakInfo(state, addDays(period.end, 1)).streak, 1);
});

test("innsending ved ukeslutt tar ikke med en oppgave der et punkt mangler", () => {
  const state = materialize(blankState(), "2026-12-15");
  updateSettings(state, { autoSubmit: true });
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  // Skal ikke skje i appen, men databasen kan ha en slik rad.
  bath.criteriaDone = bath.criteriaDone.slice(1);
  materialize(state, "2026-12-19");
  assert.equal(bath.status, "missed");
  assert.equal(bath.checked, false);
});

test("valget om innsending ved ukeslutt er av med mindre det er slått på", () => {
  assert.equal(normalizeSettings({}).autoSubmit, false);
  assert.equal(normalizeSettings({ autoSubmit: "true" }).autoSubmit, false);
  assert.equal(normalizeSettings({ autoSubmit: true }).autoSubmit, true);
  const state = materialize(blankState(), "2026-12-15");
  updateSettings(state, { autoSubmit: true });
  updateSettings(state, { reminderHour: 19 });
  assert.equal(state.settings.autoSubmit, true);
});

test("hele listen innen fristen gir streak, for sen uke bryter den", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of [...state.instances]) toggleInstance(state, instance.id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-18");
  approvePending(state, "fugl_2026-12-11", "2026-12-18", "2026-12-18T20:00:00Z");
  assert.equal(streakInfo(state, "2026-12-18").streak, 1);

  materialize(state, "2026-12-26");
  assert.equal(streakInfo(state, "2026-12-26").streak, 1);
  const second = state.instances.filter((item) => item.periodId === "fugl_2026-12-25" && item.status === "open");
  assert.equal(second.length, 7);
  materialize(state, "2027-01-02");
  assert.equal(streakInfo(state, "2027-01-02").streak, 0);
  assert.equal(streakInfo(state, "2027-01-02").completedWeeks, 1);
});

test("LOGIC-01: en uke uten oppgaver verken teller eller bryter rekken", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of [...state.instances]) toggleInstance(state, instance.id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-18");
  approvePending(state, "fugl_2026-12-11", "2026-12-18", "2026-12-18T20:00:00Z");
  assert.equal(streakInfo(state, "2026-12-18").streak, 1);

  // Ferie: foreldrene fjerner oppgavene før neste uke.
  const chores = state.chores;
  state.chores = [];
  materialize(state, "2026-12-26");
  const holiday = state.periods["fugl_2026-12-25"];
  assert.equal(state.instances.filter((item) => item.periodId === holiday.id).length, 0);
  assert.equal(periodIsEmpty(state, holiday), true);
  materialize(state, "2027-01-02");
  assert.equal(streakInfo(state, "2027-01-02").streak, 1);
  assert.equal(streakInfo(state, "2027-01-02").completedWeeks, 1);
  assert.equal(periodSummaries(state, "2027-01-02").find((row) => row.period.id === holiday.id).status, "tom");

  // Oppgavene kommer tilbake, og neste hele uke gir to på rad.
  state.chores = chores;
  materialize(state, "2027-01-08");
  for (const item of state.instances.filter((row) => row.periodId === "fugl_2027-01-08")) toggleInstance(state, item.id);
  assert.equal(submitWeek(state, "fugl_2027-01-08", "2027-01-08").ok, true);
  approvePending(state, "fugl_2027-01-08", "2027-01-08", "2027-01-08T20:00:00Z");
  assert.equal(streakInfo(state, "2027-01-08").streak, 2);
  assert.equal(streakInfo(state, "2027-01-08").completedWeeks, 2);
});

test("LOGIC-01: en uke med et valg barnet ikke tok, er ikke tom", () => {
  const state = blankState();
  state.chores = [];
  upsertChore(state, { title: "Vindu", amountKr: 10, childId: "fugl", choiceGroup: "Ekstra" });
  upsertChore(state, { title: "Dør", amountKr: 10, childId: "fugl", choiceGroup: "Ekstra" });
  materialize(state, "2026-12-15");
  const period = state.periods["fugl_2026-12-11"];
  assert.equal(state.instances.filter((item) => item.periodId === period.id).length, 0);
  materialize(state, "2026-12-19");
  assert.equal(periodIsEmpty(state, period), false);
  assert.equal(periodSummaries(state, "2026-12-19").find((row) => row.period.id === period.id).status, "ikke-fullfort");
});

test("to hele uker på rad øker streaken, uten pengebonus", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of state.instances.filter((item) => item.status === "open")) toggleInstance(state, instance.id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-16");
  approvePending(state, "fugl_2026-12-11", "2026-12-16", "2026-12-16T12:00:00Z");
  materialize(state, "2026-12-26");
  for (const instance of state.instances.filter((item) => item.periodId === "fugl_2026-12-25" && item.status === "open")) {
    toggleInstance(state, instance.id);
  }
  submitWeek(state, "fugl_2026-12-25", "2026-12-28");
  const payout = approvePending(state, "fugl_2026-12-25", "2026-12-28", "2026-12-28T12:00:00Z").payout;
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
  submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  const result = sendBack(state, "fugl_2026-12-11", [bath.id], "Speilet er ikke klart.", "2026-12-15");
  assert.equal(state.periods["fugl_2026-12-11"].closed, false);
  assert.equal(result.ok, true);
  assert.equal(bath.status, "open");
  assert.equal(bath.checked, false);
  assert.equal(bath.reviewNote, "Speilet er ikke klart.");
  assert.equal(state.payouts.length, 0);
  const missing = sendBack(state, "fugl_2026-12-11", [bath.id], "");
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
  const submitted = submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  assert.equal(submitted.ok, true);
});

test("velg X av Y og eget område", () => {
  const state = materialize(blankState(), "2026-12-15");
  upsertChore(state, {
    id: "rom",
    title: "Rydd pulten",
    amountKr: 40,
    position: 3,
    childId: "fugl",
    egetOmrade: true,
    doneCriteria: [],
    instructions: "Bøker i hylla.",
  });
  upsertChore(state, {
    id: "stov",
    title: "Støvsug trappa",
    amountKr: 60,
    position: 4,
    childId: "fugl",
    choiceGroup: "Ekstra",
    choicePick: 1,
    doneCriteria: [],
  });
  upsertChore(state, {
    id: "vindu",
    title: "Puss et vindu",
    amountKr: 60,
    position: 5,
    childId: "fugl",
    choiceGroup: "Ekstra",
    choicePick: 1,
    doneCriteria: [],
  });
  materialize(state, "2026-12-15");
  assert.ok(state.instances.some((item) => item.choreId === "rom"));
  assert.equal(state.instances.some((item) => item.choreId === "stov"), false);
  assert.equal(pickChore(state, "fugl_2026-12-11", "stov").ok, true);
  assert.equal(pickChore(state, "fugl_2026-12-11", "vindu").ok, false);
  unpickChore(state, "fugl_2026-12-11", "stov");
  assert.equal(pickChore(state, "fugl_2026-12-11", "vindu").ok, true);
});

test("endring av åpen oppgave gjelder nå, stengt beløp står", () => {
  const state = materialize(blankState(), "2026-12-15");
  const gang = task(state, "gang");
  upsertChore(state, { ...state.chores.find((item) => item.id === "gang"), amountKr: 15, title: "Gangen" });
  assert.equal(gang.amountKr, 15);
  assert.equal(gang.title, "Gangen");
  const bath = task(state, "bad");
  toggleInstance(state, bath.id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T12:00:00Z");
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
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 18, 2).reason, "ingen-emne");
  state.children[0].ntfyTopic = "fugl-test";
  const plan = reminderPlan(state, "fugl", "2026-12-15", 18, 2);
  assert.equal(plan.send, true);
  assert.equal(plan.openCount, 7);
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 17, 2).send, false);
  assert.equal(reminderPlan(state, "fugl", "2026-12-20", 18, 2).reason, "ikke-hos-oss");
  setChildReminder(state, "fugl", 3, 16);
  assert.equal(reminderPlan(state, "fugl", "2026-12-16", 16, 3).send, true);
});

test("samme oppgave to ganger er to egne rader", () => {
  const state = materialize(blankState(), "2026-12-15");
  const copies = state.instances.filter((item) => item.periodId === "fugl_2026-12-11" && item.choreId.startsWith("oppvask"));
  assert.equal(copies.length, 2);
  assert.equal(occurrenceLabel(copies[0], copies, state.chores), "Ta ut av oppvaskmaskin (1/2)");
  assert.equal(occurrenceLabel(copies[1], copies, state.chores), "Ta ut av oppvaskmaskin (2/2)");
  const added = duplicateChore(state, "klaer-1");
  assert.equal(added.ok, true);
  assert.notEqual(added.chore.id, "klaer-1");
  assert.equal(added.chore.title, "Brett klær");
  assert.equal(added.chore.amountKr, 40);
  materialize(state, "2026-12-15");
  const folding = state.instances.filter((item) => item.periodId === "fugl_2026-12-11" && item.title === "Brett klær" && item.status === "open");
  assert.equal(folding.length, 3);
  const labels = folding.map((item) => occurrenceLabel(item, folding, state.chores)).sort();
  assert.deepEqual(labels, ["Brett klær (1/3)", "Brett klær (2/3)", "Brett klær (3/3)"]);
});

test("innsendt uke fryser kravene, og streak venter på godkjenning", () => {
  const state = materialize(blankState(), "2026-12-15");
  for (const instance of state.instances) toggleInstance(state, instance.id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-15");
  approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T12:00:00Z");
  materialize(state, "2026-12-26");
  for (const instance of state.instances.filter((item) => item.periodId === "fugl_2026-12-25" && item.status === "open")) {
    toggleInstance(state, instance.id);
  }
  submitWeek(state, "fugl_2026-12-25", "2027-01-01");
  assert.equal(state.periods["fugl_2026-12-25"].requirementsFrozen, true);
  const frozen = state.periods["fugl_2026-12-25"].requirements.fixedIds.length;
  upsertChore(state, { title: "Ekstra vask", amountKr: 10, position: 20 });
  materialize(state, "2027-01-02");
  assert.equal(state.periods["fugl_2026-12-25"].requirements.fixedIds.length, frozen);
  const info = streakInfo(state, "2027-01-02");
  assert.equal(info.pendingWouldQualify, true);
  assert.equal(info.streak, 1);
});

test("påminnelse klokken 23 venter til samme kveld og kommer ikke etter midnatt", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.children[0].ntfyTopic = "fugl-test";
  state.settings.reminderWeekday = 2;
  state.settings.reminderHour = 23;
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 0, 2).send, false);
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 23, 2).send, true);
  assert.equal(reminderPlan(state, "fugl", "2026-12-16", 0, 3).send, false);
});

test("påminnelsen tåler at GitHub er sent ute, men sendes bare én gang", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.children[0].ntfyTopic = "fugl-test";
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 17, 2).reason, "feil-tid");
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 18, 2).send, true);
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 20, 2).send, true);
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 18 + REMINDER_WINDOW_HOURS, 2).reason, "feil-tid");
  assert.equal(reminderPlan(state, "fugl", "2026-12-16", 18, 3).reason, "feil-tid");
  markReminded(state, "fugl", "2026-12-15");
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 20, 2).reason, "allerede-sendt");
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 12, 2, true).send, true);
});

test("LOGIC-02: påminnelsen teller bare det som ikke er huket av", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.children[0].ntfyTopic = "fugl-test";
  const week = state.instances.filter((item) => item.periodId === "fugl_2026-12-11");
  for (const item of week.slice(0, 5)) toggleInstance(state, item.id);
  const some = reminderPlan(state, "fugl", "2026-12-15", 18, 2);
  assert.equal(some.openCount, 2);
  assert.equal(some.body, "Hei Fugl! Du har fortsatt 2 oppgaver denne uken. Du rekker det.");
  for (const item of week.slice(5)) toggleInstance(state, item.id);
  const all = reminderPlan(state, "fugl", "2026-12-15", 18, 2);
  assert.equal(all.send, true);
  assert.equal(all.openCount, 0);
  assert.equal(all.body, "Hei Fugl! Du har huket av alt. Husk å trykke Fullfør uke.");
  // Med innsending ved ukeslutt går det som er huket av, inn av seg selv.
  updateSettings(state, { autoSubmit: true });
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 18, 2).reason, "sendes-selv");
  updateSettings(state, { autoSubmit: false });
  assert.equal(submitWeek(state, "fugl_2026-12-11", "2026-12-15").ok, true);
  assert.equal(reminderPlan(state, "fugl", "2026-12-15", 18, 2).reason, "ingen-apne");
});

test("LOGIC-03: påminnelse også på ukens siste dag, med egen tekst", () => {
  const state = materialize(blankState(), "2026-12-18");
  state.children[0].ntfyTopic = "fugl-test";
  assert.equal(state.periods["fugl_2026-12-11"].end, "2026-12-18");
  const last = reminderPlan(state, "fugl", "2026-12-18", 18, weekdayOf("2026-12-18"));
  assert.equal(last.send, true);
  assert.equal(last.lastDay, true);
  assert.equal(last.title, "Siste dag i uken");
  assert.equal(last.body, "Hei Fugl! I dag er siste dag i uken. Du har fortsatt 7 oppgaver. Husk å trykke Fullfør uke når du er ferdig.");
  assert.equal(reminderPlan(state, "fugl", "2026-12-18", 17, weekdayOf("2026-12-18")).reason, "feil-tid");
  assert.equal(reminderPlan(state, "fugl", "2026-12-17", 18, weekdayOf("2026-12-17")).reason, "feil-tid");
  markReminded(state, "fugl", "2026-12-18");
  assert.equal(reminderPlan(state, "fugl", "2026-12-18", 19, weekdayOf("2026-12-18")).reason, "allerede-sendt");

  // Et barn med kort uke, fredag til søndag, og påminnelse tirsdag: før kom det ingen påminnelse.
  upsertChild(state, { id: "ola", name: "Ola", anchorDate: "2026-12-11", stayDays: 2, ntfyTopic: "ola-test" });
  upsertChore(state, { title: "Rydd rommet", amountKr: 30, childId: "ola" });
  materialize(state, "2026-12-13");
  assert.equal(reminderPlan(state, "ola", "2026-12-13", 18, weekdayOf("2026-12-13")).send, true);
  assert.equal(reminderPlan(state, "ola", "2026-12-15", 18, 2).reason, "ikke-hos-oss");
});

test("rekkefølge blir 0, 1, 2 etter sletting", () => {
  const state = blankState();
  deleteChore(state, "bad");
  const positions = state.chores.map((chore) => chore.position).sort((a, b) => a - b);
  assert.deepEqual(positions, positions.map((_, index) => index));
});

test("2. desember er inne i uken som slutter 4. desember", () => {
  const state = materialize(blankState(), "2026-12-02");
  const open = state.instances.filter((item) => item.periodId === "fugl_2026-11-27" && item.status === "open");
  assert.equal(open.length, 7);
  assert.equal(submitWeek(state, "fugl_2026-11-27", "2026-12-02").ok, false);
  toggleInstance(state, open[0].id);
  assert.equal(submitWeek(state, "fugl_2026-11-27", "2026-12-02").ok, true);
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

// Flere barn.

function family(olaAnchor = "2026-11-27") {
  const state = blankState();
  upsertChild(state, { id: "ola", name: "Ola", ...TEST_PLAN, anchorDate: olaAnchor, bonusAmount: 20, bonusChores: 1 });
  return state;
}

function find(state, childId, choreId, start) {
  return state.instances.find((item) => item.periodId === `${childId}_${start}` && item.choreId === choreId);
}

test("hvert barn har sin egen ukeplan og sine egne uker", () => {
  const state = materialize(family("2026-12-04"), "2026-12-08");
  assert.deepEqual(childrenOf(state).map((child) => child.name), ["Fugl", "Ola"]);
  // Fugls uke 27. november var over før listen ble laget, så den lages ikke i ettertid.
  assert.equal(state.periods["fugl_2026-11-27"], undefined);
  assert.ok(state.periods["ola_2026-12-04"]);
  assert.equal(state.periods["ola_2026-12-04"].childId, "ola");
  assert.equal(state.periods["ola_2026-12-04"].end, "2026-12-11");
  assert.equal(periodForDate("2026-12-08", state.children[1]).id, "ola_2026-12-04");
  assert.equal(periodForDate("2026-12-08", state.children[0]), null);
  // Fuglene sine oppgaver hører til Fugl. Ola har ingen ennå.
  assert.equal(state.instances.filter((item) => item.childId === "ola").length, 0);
  upsertChore(state, { title: "Rydd rommet", amountKr: 30, childId: "ola" });
  materialize(state, "2026-12-08");
  assert.equal(state.instances.filter((item) => item.periodId === "ola_2026-12-04").length, 1);
  assert.equal(choresFor(state, "fugl").some((chore) => chore.title === "Rydd rommet"), false);
});

test("to barn kan ha uke fra samme dag uten å blande ukene", () => {
  const state = materialize(family(), "2026-12-02");
  assert.ok(state.periods["fugl_2026-11-27"]);
  assert.ok(state.periods["ola_2026-11-27"]);
  const bath = find(state, "fugl", "bad", "2026-11-27");
  toggleInstance(state, bath.id, "2026-12-02");
  assert.equal(submitWeek(state, "fugl_2026-11-27", "2026-12-02").ok, true);
  assert.equal(state.periods["ola_2026-11-27"].closed, false);
});

test("felles oppgave: den som huker av først, tar den", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  materialize(state, "2026-12-02");
  const fugl = find(state, "fugl", shared.id, "2026-11-27");
  const ola = find(state, "ola", shared.id, "2026-11-27");
  assert.equal(fugl.shared, true);
  assert.equal(ola.status, "open");
  assert.equal(toggleInstance(state, ola.id, "2026-12-02").ok, true);
  assert.equal(fugl.status, "taken");
  assert.equal(fugl.takenBy, "ola");
  assert.equal(sharedClaimer(state, shared.id, "fugl", "2026-11-27", "2026-12-04"), "ola");
  // Fugl kan ikke ta den nå.
  assert.equal(toggleInstance(state, fugl.id, "2026-12-02").ok, false);
  // Ola angrer, og den kommer tilbake hos Fugl.
  toggleInstance(state, ola.id, "2026-12-02");
  assert.equal(fugl.status, "open");
  assert.equal(fugl.takenBy, null);
});

test("LOGIC-01: en uke der et søsken tok alle de felles oppgavene, er tom og bryter ikke rekken", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  materialize(state, "2026-12-02");
  toggleInstance(state, find(state, "fugl", shared.id, "2026-11-27").id, "2026-12-02");
  assert.equal(submitWeek(state, "fugl_2026-11-27", "2026-12-02").ok, true);
  const ola = state.periods["ola_2026-11-27"];
  assert.equal(find(state, "ola", shared.id, "2026-11-27").status, "taken");
  assert.equal(periodIsEmpty(state, ola), true);
  materialize(state, "2026-12-12");
  assert.equal(periodSummaries(state, "2026-12-12", "ola").find((row) => row.period.id === ola.id).status, "tom");
  assert.equal(periodIsEmpty(state, state.periods["fugl_2026-11-27"]), false);
});

test("felles oppgave som er tatt, ødelegger ikke søskenets uke eller penger", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  materialize(state, "2026-12-02");
  toggleInstance(state, find(state, "ola", shared.id, "2026-11-27").id, "2026-12-02");
  for (const item of state.instances.filter((row) => row.periodId === "fugl_2026-11-27" && row.status === "open")) {
    toggleInstance(state, item.id, "2026-12-02");
  }
  assert.equal(submitWeek(state, "fugl_2026-11-27", "2026-12-02").ok, true);
  assert.equal(find(state, "fugl", shared.id, "2026-11-27").status, "taken");
  const payout = approvePending(state, "fugl_2026-11-27", "2026-12-02", "2026-12-02T18:00:00Z").payout;
  assert.equal(payout.childId, "fugl");
  assert.equal(payout.choreKr, 370);
  assert.equal(streakInfo(state, "2026-12-02", "fugl").streak, 1);
  assert.equal(stats(state, "fugl").earned, 420);
  assert.equal(stats(state, "ola").earned, 0);
  // Ola sender inn søppelet og får betalt, med sin egen bonus.
  assert.equal(submitWeek(state, "ola_2026-11-27", "2026-12-03").ok, true);
  const olaPay = approvePending(state, "ola_2026-11-27", "2026-12-03", "2026-12-03T18:00:00Z").payout;
  assert.equal(olaPay.choreKr, 30);
  assert.equal(olaPay.bonusKr, 20);
  assert.equal(stats(state, "ola").earned, 50);
  assert.equal(bonusProgress(state, state.periods["ola_2026-11-27"]).amount, 20);
});

test("en uke med bare oppgaver søsken har tatt, er ikke en hel uke", () => {
  const state = family();
  state.chores = [];
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  materialize(state, "2026-12-02");
  toggleInstance(state, find(state, "ola", shared.id, "2026-11-27").id, "2026-12-02");
  materialize(state, "2026-12-05");
  assert.equal(streakInfo(state, "2026-12-05", "fugl").completedWeeks, 0);
});

test("felles oppgave som allerede er tatt, kommer inn som tatt i en ny uke", () => {
  const state = family("2026-11-28");
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  materialize(state, "2026-11-27");
  toggleInstance(state, find(state, "fugl", shared.id, "2026-11-27").id, "2026-11-27");
  materialize(state, "2026-11-28");
  const ola = find(state, "ola", shared.id, "2026-11-28");
  assert.equal(ola.status, "taken");
  assert.equal(ola.takenBy, "fugl");
});

test("en avslått felles oppgave åpnes ikke i en uke som er sendt inn", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  materialize(state, "2026-12-02");
  const ola = find(state, "ola", shared.id, "2026-11-27");
  const fugl = find(state, "fugl", shared.id, "2026-11-27");
  toggleInstance(state, ola.id, "2026-12-02");
  toggleInstance(state, find(state, "fugl", "bad", "2026-11-27").id, "2026-12-02");
  submitWeek(state, "fugl_2026-11-27", "2026-12-02");
  toggleInstance(state, ola.id, "2026-12-02");
  assert.equal(fugl.status, "taken");
});

test("felles oppgave kan ikke være eget område eller et valg", () => {
  const state = family();
  assert.equal(upsertChore(state, { title: "Rommet", amountKr: 10, childId: null, egetOmrade: true }).ok, false);
  assert.equal(upsertChore(state, { title: "Vindu", amountKr: 10, childId: null, choiceGroup: "Ekstra" }).ok, false);
  assert.equal(upsertChore(state, { title: "Vindu", amountKr: 10, childId: "ola", choiceGroup: "Ekstra" }).ok, true);
});

test("flyttes en oppgave til et annet barn, forsvinner den fra den åpne uken", () => {
  const state = materialize(family(), "2026-12-02");
  const bath = state.chores.find((chore) => chore.id === "bad");
  upsertChore(state, { ...bath, childId: "ola" });
  assert.equal(find(state, "fugl", "bad", "2026-11-27"), undefined);
  materialize(state, "2026-12-02");
  assert.equal(find(state, "ola", "bad", "2026-11-27").status, "open");
  // Felles: begge får den, og den som tar den først, vinner.
  upsertChore(state, { ...state.chores.find((chore) => chore.id === "bad"), childId: null });
  materialize(state, "2026-12-02");
  assert.equal(find(state, "fugl", "bad", "2026-11-27").shared, true);
  assert.equal(find(state, "ola", "bad", "2026-11-27").shared, true);
});

test("hverdagsplikter hukes av per barn", () => {
  const state = family();
  const duty = upsertDuty(state, { title: "Re opp sengen" }).duty;
  const own = upsertDuty(state, { title: "Mate katten", childId: "ola" }).duty;
  assert.equal(duty.childId, null);
  assert.equal(own.childId, "ola");
  toggleDuty(state, duty.id, "2026-12-02", "ola");
  assert.equal(dutyDone(state, "ola", "2026-12-02", duty.id), true);
  assert.equal(dutyDone(state, "fugl", "2026-12-02", duty.id), false);
});

test("påminnelse per barn med eget emne og egen logg", () => {
  const state = materialize(family(), "2026-12-01");
  state.children[0].ntfyTopic = "fugl-emne";
  state.children[1].ntfyTopic = "ola-emne";
  upsertChore(state, { title: "Rydd rommet", amountKr: 30, childId: "ola" });
  materialize(state, "2026-12-01");
  const ola = reminderPlan(state, "ola", "2026-12-01", 18, 2);
  assert.equal(ola.send, true);
  assert.deepEqual(ola.topics, ["ola-emne"]);
  assert.match(ola.body, /Hei Ola!/);
  assert.equal(ola.openCount, 1);
  markReminded(state, "ola", "2026-12-01");
  assert.equal(reminderPlan(state, "ola", "2026-12-01", 19, 2).reason, "allerede-sendt");
  assert.equal(reminderPlan(state, "fugl", "2026-12-01", 19, 2).send, true);
  assert.equal(reminderPlan(state, "ukjent", "2026-12-01", 19, 2).reason, "ukjent-barn");
});

test("barnet trenger et navn, og et nytt barn får en ny id", () => {
  const state = blankState();
  assert.equal(upsertChild(state, { name: " " }).ok, false);
  const added = upsertChild(state, { name: "Mia" });
  assert.equal(added.ok, true);
  assert.notEqual(added.child.id, "fugl");
  assert.equal(added.child.position, 1);
  const renamed = upsertChild(state, { ...added.child, name: "Mia Sofie", cycleDays: 7, stayDays: 3 });
  assert.equal(renamed.child.id, added.child.id);
  assert.equal(state.children.length, 2);
  assert.equal(state.children[1].name, "Mia Sofie");
});

test("gamle data på telefonen blir Fugls, og ukene får ny id", () => {
  const legacy = {
    settings: { anchorDate: "2026-11-27", cycleDays: 14, stayDays: 7, bonusAmount: 60, bonusChores: 2, payerMode: "mor", reminderWeekday: 3, reminderHour: 19, fuglReminderWeekday: 1, fuglReminderHour: 17, ntfyNils: "n", ntfyMor: "m", ntfyFugl: "f" },
    chores: [{ id: "bad", title: "Bad", amountKr: 80, position: 0, doneCriteria: [] }],
    duties: [{ id: "seng", title: "Seng", position: 0 }],
    periods: { "2026-11-27": { id: "2026-11-27", start: "2026-11-27", end: "2026-12-04", index: 0, closed: true, picks: {}, requirements: { fixedIds: ["bad"], groups: [] } } },
    instances: [{ id: "i-2026-11-27-bad", periodId: "2026-11-27", originPeriodId: "2026-11-27", choreId: "bad", title: "Bad", amountKr: 80, status: "approved", submittedOn: "2026-12-01", doneCriteria: [], criteriaDone: [] }],
    payouts: [{ id: "pay-2026-11-27-x", periodId: "2026-11-27", amountKr: 80, payer: "mor", paid: true }],
    dutyChecks: { "2026-12-01": { seng: true } },
    reminderLog: ["2026-12-01"],
    allowedEmails: [{ email: "fugl@test.no", role: "child" }, { email: "nils@test.no", role: "parent" }],
  };
  const up = upgradeLegacyState(legacy);
  assert.equal(up.children.length, 1);
  assert.equal(up.children[0].id, "fugl");
  assert.equal(up.children[0].bonusAmount, 60);
  assert.equal(up.children[0].payerMode, "mor");
  assert.equal(up.children[0].reminderWeekday, 1);
  assert.equal(up.children[0].ntfyTopic, "f");
  assert.deepEqual(up.settings, { reminderWeekday: 3, reminderHour: 19, ntfyNils: "n", ntfyMor: "m" });
  assert.deepEqual(Object.keys(up.periods), ["fugl_2026-11-27"]);
  assert.equal(up.instances[0].periodId, "fugl_2026-11-27");
  assert.equal(up.instances[0].originPeriodId, "fugl_2026-11-27");
  assert.equal(up.instances[0].id, "i-2026-11-27-bad");
  assert.equal(up.payouts[0].periodId, "fugl_2026-11-27");
  assert.equal(up.payouts[0].childId, "fugl");
  assert.equal(up.chores[0].childId, "fugl");
  assert.equal(up.duties[0].childId, "fugl");
  assert.deepEqual(up.dutyChecks, { fugl: { "2026-12-01": { seng: true } } });
  assert.deepEqual(up.reminderLog, ["fugl|2026-12-01"]);
  assert.equal(up.allowedEmails[0].childId, "fugl");
  assert.equal(up.allowedEmails[1].childId, undefined);
  assert.equal(upgradeLegacyState(up), up);
});

test("forelderen flytter en oppgave forbi neste oppgave barnet ser", () => {
  const state = family();
  const first = upsertChore(state, { title: "Mate hunden", amountKr: 20, childId: "ola" }).chore;
  const second = upsertChore(state, { title: "Gå med søppel", amountKr: 20, childId: "ola" }).chore;
  const before = state.chores.find((chore) => chore.id === second.id).position;
  reorderChore(state, second.id, -1, "ola");
  const olaList = choresFor(state, "ola").sort((a, b) => a.position - b.position).map((chore) => chore.id);
  assert.ok(olaList.indexOf(second.id) < olaList.indexOf(first.id));
  assert.ok(state.chores.find((chore) => chore.id === second.id).position < before);
  const duty = upsertDuty(state, { title: "Puss tennene", childId: "ola" }).duty;
  upsertDuty(state, { title: "Re opp sengen", childId: "fugl" });
  const other = upsertDuty(state, { title: "Mate katten", childId: "ola" }).duty;
  reorderDuty(state, other.id, -1, "ola");
  const duties = state.duties.filter((item) => item.childId === "ola").sort((a, b) => a.position - b.position);
  assert.deepEqual(duties.map((item) => item.id), [other.id, duty.id]);
});

const idea = { title: "Fikse den løse knotten på skapet", problem: "Knotten faller av hver dag.", solution: "Skru den fast med skrutrekker.", priceKr: "40" };

function missionTask(state, mission) {
  return state.instances.find((item) => item.missionId === mission.id);
}

test("et anbud må ha hva, problem, løsning og pris", () => {
  assert.equal(validateMission({ ...idea, title: " " }).message, "Skriv hva du vil fikse.");
  assert.equal(validateMission({ ...idea, problem: "" }).message, "Skriv hva problemet er.");
  assert.equal(validateMission({ ...idea, solution: "" }).message, "Skriv hvordan du vil løse det.");
  assert.equal(validateMission({ ...idea, priceKr: "mye" }).ok, false);
  assert.equal(validateMission({ ...idea, priceKr: "0" }).ok, false);
  assert.equal(validateMission({ ...idea, title: "x".repeat(81) }).ok, false);
  assert.deepEqual(validateMission(idea).mission, {
    title: "Fikse den løse knotten på skapet",
    problem: "Knotten faller av hver dag.",
    solution: "Skru den fast med skrutrekker.",
    priceKr: 40,
  });
});

test("barnet kan ha fem anbud som venter, og kan trekke dem tilbake", () => {
  const state = family();
  for (let index = 0; index < MAX_OPEN_MISSIONS; index += 1) {
    assert.equal(proposeMission(state, "fugl", { ...idea, title: `Idé ${index}` }, `2026-12-02T1${index}:00:00Z`).ok, true);
  }
  const extra = proposeMission(state, "fugl", idea);
  assert.equal(extra.ok, false);
  assert.equal(extra.message, "Du har allerede 5 forslag som venter på svar.");
  // Søsken har sin egen grense.
  assert.equal(proposeMission(state, "ola", idea).ok, true);
  assert.equal(missionsFor(state, "fugl")[0].title, "Idé 4");
  const first = missionsFor(state, "fugl").at(-1);
  assert.equal(first.status, "proposed");
  assert.equal(withdrawMission(state, first.id).ok, true);
  assert.equal(first.status, "withdrawn");
  assert.equal(withdrawMission(state, first.id).ok, false);
  assert.equal(openMissions(state, "fugl").length, 4);
  assert.equal(proposeMission(state, "fugl", idea).ok, true);
  assert.equal(proposeMission(state, "ukjent", idea).ok, false);
});

test("godkjent oppdrag kommer i uken, gir penger og teller mot bonusen", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.chores = state.chores.filter((chore) => chore.id === "bad");
  state.instances = state.instances.filter((item) => item.choreId === "bad");
  state.children[0].bonusChores = 2;
  const mission = proposeMission(state, "fugl", idea).mission;
  assert.equal(missionTask(state, mission), undefined);
  assert.equal(approveMission(state, mission.id, "2026-12-15").ok, true);
  assert.equal(mission.status, "accepted");
  assert.equal(mission.amountKr, 40);
  const item = missionTask(state, mission);
  assert.equal(item.id, `i-fugl_2026-12-11-${mission.id}`);
  assert.equal(mission.instanceId, item.id);
  assert.equal(item.periodId, "fugl_2026-12-11");
  assert.equal(item.amountKr, 40);
  assert.equal(item.choreId, null);
  assert.equal(item.instructions, "Skru den fast med skrutrekker.");
  // Kommer ikke to ganger.
  materialize(state, "2026-12-16");
  assert.equal(state.instances.filter((row) => row.missionId === mission.id).length, 1);
  assert.equal(approveMission(state, mission.id, "2026-12-16").ok, false);

  for (const row of state.instances.filter((row) => row.status === "open")) toggleInstance(state, row.id);
  assert.equal(submitWeek(state, "fugl_2026-12-11", "2026-12-16").ok, true);
  const payout = approvePending(state, "fugl_2026-12-11", "2026-12-16", "2026-12-16T18:00:00Z").payout;
  assert.equal(payout.choreKr, 120);
  assert.equal(payout.bonusKr, 50);
  assert.ok(payout.detail.some((line) => line.title === idea.title && line.amountKr === 40));
  assert.equal(streakInfo(state, "2026-12-16").streak, 1);
});

test("et oppdrag som ikke blir gjort, gir 0 kr men bryter ikke rekken", () => {
  const state = materialize(blankState(), "2026-12-15");
  const mission = proposeMission(state, "fugl", idea).mission;
  approveMission(state, mission.id, "2026-12-15");
  for (const row of state.instances.filter((row) => row.status === "open" && !row.missionId)) toggleInstance(state, row.id);
  const sent = submitWeek(state, "fugl_2026-12-11", "2026-12-16");
  assert.equal(sent.ok, true);
  assert.equal(missionTask(state, mission).status, "missed");
  assert.equal(streakInfo(state, "2026-12-16").pendingWouldQualify, true);
  const payout = approvePending(state, "fugl_2026-12-11", "2026-12-16", "2026-12-16T18:00:00Z").payout;
  assert.equal(payout.choreKr, 370);
  assert.equal(streakInfo(state, "2026-12-16").streak, 1);
  // Et ugjort oppdrag kommer ikke tilbake neste uke.
  materialize(state, "2026-12-26");
  assert.equal(state.instances.filter((row) => row.missionId === mission.id).length, 1);
});

test("en uke med bare et oppdrag er ikke en hel uke", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.chores = [];
  state.instances = [];
  const mission = proposeMission(state, "fugl", idea).mission;
  approveMission(state, mission.id, "2026-12-15");
  toggleInstance(state, missionTask(state, mission).id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-16");
  approvePending(state, "fugl_2026-12-11", "2026-12-16", "2026-12-16T18:00:00Z");
  assert.equal(streakInfo(state, "2026-12-16").completedWeeks, 0);
  assert.equal(stats(state).earned, 40);
});

test("godkjent når barnet ikke er her, eller uken er sendt inn: venter til neste uke", () => {
  const state = materialize(blankState(), "2026-12-20");
  const away = proposeMission(state, "fugl", idea).mission;
  approveMission(state, away.id, "2026-12-20");
  assert.equal(away.instanceId, null);
  materialize(state, "2026-12-24");
  assert.equal(away.instanceId, null);
  materialize(state, "2026-12-25");
  assert.equal(away.instanceId, "i-fugl_2026-12-25-" + away.id);
  assert.equal(missionTask(state, away).status, "open");

  toggleInstance(state, task(state, "bad", "fugl_2026-12-25").id);
  submitWeek(state, "fugl_2026-12-25", "2026-12-26");
  const late = proposeMission(state, "fugl", { ...idea, title: "Rydde boden" }).mission;
  approveMission(state, late.id, "2026-12-27");
  assert.equal(late.instanceId, null);
  materialize(state, "2027-01-08");
  assert.equal(late.instanceId, "i-fugl_2027-01-08-" + late.id);
});

test("motbud: barnet må si ja før oppdraget starter", () => {
  const state = materialize(blankState(), "2026-12-15");
  const mission = proposeMission(state, "fugl", idea).mission;
  assert.equal(counterMission(state, mission.id, "40", "").message, "Motbudet er det samme som prisen. Trykk Godkjenn i stedet.");
  assert.equal(counterMission(state, mission.id, "null", "").ok, false);
  assert.equal(counterMission(state, mission.id, "25", "Det tar fem minutter.").ok, true);
  assert.equal(mission.status, "countered");
  assert.equal(mission.offerKr, 25);
  assert.equal(mission.parentNote, "Det tar fem minutter.");
  assert.equal(missionTask(state, mission), undefined);
  assert.equal(approveMission(state, mission.id, "2026-12-15").ok, false);
  assert.equal(answerOffer(state, mission.id, true, "2026-12-15").ok, true);
  assert.equal(mission.status, "accepted");
  assert.equal(mission.amountKr, 25);
  assert.equal(missionTask(state, mission).amountKr, 25);
  assert.equal(answerOffer(state, mission.id, true, "2026-12-15").ok, false);

  const other = proposeMission(state, "fugl", { ...idea, title: "Vaske bilen" }).mission;
  counterMission(state, other.id, 100, null);
  assert.equal(other.parentNote, null);
  assert.equal(answerOffer(state, other.id, false, "2026-12-15").ok, true);
  assert.equal(other.status, "withdrawn");
  assert.equal(missionTask(state, other), undefined);
});

test("avslag må ha en beskjed", () => {
  const state = materialize(blankState(), "2026-12-15");
  const mission = proposeMission(state, "fugl", idea).mission;
  assert.equal(rejectMission(state, mission.id, " ").message, "Skriv en kort beskjed om hvorfor.");
  assert.equal(rejectMission(state, mission.id, "Nils fikser den i helgen.").ok, true);
  assert.equal(mission.status, "rejected");
  assert.equal(mission.parentNote, "Nils fikser den i helgen.");
  assert.equal(openMissions(state, "fugl").length, 0);
  assert.equal(rejectMission(state, mission.id, "Igjen.").ok, false);
});

test("forelder kan avlyse et godkjent oppdrag til det er sendt inn", () => {
  const state = materialize(blankState(), "2026-12-15");
  const mission = proposeMission(state, "fugl", idea).mission;
  approveMission(state, mission.id, "2026-12-15");
  assert.equal(cancelMission(state, mission.id).ok, true);
  assert.equal(missionTask(state, mission), undefined);
  assert.equal(mission.status, "rejected");
  assert.equal(mission.parentNote, "Avlyst.");
  materialize(state, "2026-12-16");
  assert.equal(missionTask(state, mission), undefined);

  const done = proposeMission(state, "fugl", { ...idea, title: "Vaske bilen" }).mission;
  approveMission(state, done.id, "2026-12-16");
  toggleInstance(state, missionTask(state, done).id);
  submitWeek(state, "fugl_2026-12-11", "2026-12-16");
  assert.equal(cancelMission(state, done.id).message, "Oppdraget er allerede sendt inn eller stengt.");
  assert.equal(cancelMission(state, mission.id).ok, false);
});

test("et nytt barn med første uke i fortiden får ikke uker som aldri fantes", () => {
  const state = materialize(family("2026-09-04"), "2026-12-08");
  upsertChore(state, { title: "Rydd rommet", amountKr: 30, childId: "ola" });
  materialize(state, "2026-12-08");
  const olas = Object.values(state.periods).filter((period) => period.childId === "ola");
  assert.deepEqual(olas, []);
  assert.equal(state.instances.some((item) => item.childId === "ola" && item.status === "missed"), false);
  // Neste uke lages som vanlig når den starter.
  materialize(state, "2026-12-11");
  const ids = Object.keys(state.periods).filter((id) => id.startsWith("ola_")).sort();
  assert.equal(ids[0], "ola_2026-12-11");
  assert.equal(streakInfo(state, "2026-12-11", "ola").streak, 0);
});

test("en uke fra før startdatoen ble flyttet, stenges når den er over", () => {
  const state = materialize(family(), "2026-12-02");
  assert.equal(state.periods["ola_2026-11-27"].closed, false);
  upsertChild(state, { ...state.children.find((child) => child.id === "ola"), anchorDate: "2026-11-20" });
  materialize(state, "2026-12-02");
  // Ingen gamle uker fra den nye datoen.
  assert.equal(state.periods["ola_2026-11-20"], undefined);
  materialize(state, "2026-12-05");
  assert.equal(state.periods["ola_2026-11-27"].closed, true);
  assert.ok(state.instances.filter((item) => item.periodId === "ola_2026-11-27").every((item) => item.status === "missed"));
});

test("antallet i en valggruppe er det samme som i databasen", () => {
  const chores = [
    { id: "a", active: true, choiceGroup: "Kjøkken", choicePick: 2, position: 0 },
    { id: "b", active: true, choiceGroup: "Kjøkken", choicePick: 1, position: 1 },
    { id: "c", active: true, choiceGroup: "Kjøkken", choicePick: 3, position: 2 },
    { id: "d", active: true, choiceGroup: "Ute", choicePick: null, position: 3 },
    { id: "e", active: true, choiceGroup: "Ute", choicePick: null, position: 4 },
  ];
  const groups = groupsOf(chores);
  // Databasen bruker min(choice_pick), og 1 når ingen har et tall.
  assert.equal(groups.find((group) => group.name === "Kjøkken").pick, 1);
  assert.equal(groups.find((group) => group.name === "Ute").pick, 1);
  assert.equal(groupsOf([chores[0], chores[2]])[0].pick, 2);
});

test("antallet som lagres, gjelder hele gruppen til barnet", () => {
  const state = family();
  upsertChore(state, { id: "a", title: "Tørk støv", amountKr: 20, childId: "fugl", choiceGroup: "Kjøkken", choicePick: 1 });
  upsertChore(state, { id: "b", title: "Vask gulvet", amountKr: 20, childId: "fugl", choiceGroup: "Kjøkken", choicePick: 1 });
  upsertChore(state, { id: "c", title: "Tøm oppvasken", amountKr: 20, childId: "fugl", choiceGroup: "Kjøkken", choicePick: 1 });
  upsertChore(state, { id: "o", title: "Olas kjøkken", amountKr: 20, childId: "ola", choiceGroup: "Kjøkken", choicePick: 1 });
  upsertChore(state, { ...state.chores.find((chore) => chore.id === "b"), choicePick: 2 });
  assert.deepEqual(["a", "b", "c"].map((id) => state.chores.find((chore) => chore.id === id).choicePick), [2, 2, 2]);
  assert.equal(state.chores.find((chore) => chore.id === "o").choicePick, 1);
  assert.equal(groupsOf(choresFor(state, "fugl")).find((group) => group.name === "Kjøkken").pick, 2);
});

test("en felles oppgave som blir ferdig fordi et kriterium fjernes, går til bare ett barn", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Rydd stua", amountKr: 30, childId: null, doneCriteria: ["Puter", "Gulv"] }).chore;
  materialize(state, "2026-12-02");
  const fugl = find(state, "fugl", shared.id, "2026-11-27");
  const ola = find(state, "ola", shared.id, "2026-11-27");
  toggleCriterion(state, fugl.id, "Puter", "2026-12-02");
  toggleCriterion(state, ola.id, "Puter", "2026-12-02");
  upsertChore(state, { ...shared, doneCriteria: ["Puter"] });
  const both = [fugl, ola];
  assert.equal(both.filter((item) => item.checked && item.status === "open").length, 1);
  const taken = both.find((item) => item.status === "taken");
  assert.ok(taken);
  assert.equal(taken.checked, false);
  assert.equal(taken.takenBy, both.find((item) => item.checked).childId);
});

test("et søsken som alt har tatt en felles oppgave, beholder den når et kriterium fjernes", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Rydd stua", amountKr: 30, childId: null, doneCriteria: ["Puter", "Gulv"] }).chore;
  materialize(state, "2026-12-02");
  const fugl = find(state, "fugl", shared.id, "2026-11-27");
  const ola = find(state, "ola", shared.id, "2026-11-27");
  // Ola gjør begge punktene og tar oppgaven. Fugl rakk bare ett punkt.
  toggleCriterion(state, ola.id, "Puter", "2026-12-02");
  toggleCriterion(state, ola.id, "Gulv", "2026-12-02");
  assert.equal(fugl.status, "taken");
  upsertChore(state, { ...shared, doneCriteria: ["Puter"] });
  assert.equal(ola.checked, true);
  assert.equal(ola.status, "open");
  assert.equal(fugl.status, "taken");
  assert.equal(fugl.takenBy, "ola");
});

test("appen gjetter et ikon fra navnet, og forelderens valg vinner", () => {
  assert.equal(guessIcon("Vask badet oppe"), "🛁");
  assert.equal(guessIcon("Ta ut av oppvaskmaskin"), "🍽️");
  assert.equal(guessIcon("Brett klær"), "👕");
  assert.equal(guessIcon("Hjelp til med middag"), "🍳");
  assert.equal(guessIcon("Vask og rydd skogangen"), "👟");
  assert.equal(guessIcon("Tøm søppel"), "🗑️");
  assert.equal(guessIcon("Vask do"), "🚽");
  assert.equal(guessIcon("Noe helt annet"), "⭐");
  assert.equal(guessIcon(""), "⭐");
  for (const chore of blankState().chores) assert.ok(CHORE_ICONS.includes(choreIcon(chore)), chore.title);

  const state = blankState();
  const saved = upsertChore(state, { title: "Vask badet nede", amountKr: 60, childId: "fugl", icon: "🧽" });
  assert.equal(saved.ok, true);
  assert.equal(saved.chore.icon, "🧽");
  assert.equal(choreIcon(saved.chore), "🧽");
  assert.equal(upsertChore(state, { ...saved.chore, amountKr: 60, icon: "<b>" }).chore.icon, null);
  assert.equal(choreIcon(state.chores.find((chore) => chore.id === saved.chore.id)), "🛁");
  assert.equal(upsertChore(state, { ...saved.chore, amountKr: 60, icon: "" }).chore.icon, null);
});

test("oppgaven i uken har oppgavens ikon, og et oppdrag har lyspæren", () => {
  const state = materialize(blankState(), "2026-12-15");
  const chore = state.chores.find((item) => item.id === "bad");
  chore.icon = "🧹";
  assert.equal(instanceIcon(state, task(state, "bad")), "🧹");
  assert.equal(instanceIcon(state, { title: "Brett klær", choreId: "borte" }), "👕");
  const mission = proposeMission(state, "fugl", idea).mission;
  approveMission(state, mission.id, "2026-12-15");
  assert.equal(instanceIcon(state, missionTask(state, mission)), MISSION_ICON);
});

test("lommeboken viser til gode, denne uken, måneden og totalt", () => {
  const state = materialize(blankState(), "2026-12-15");
  const empty = walletFor(state, "fugl", "2026-12-15");
  assert.deepEqual(
    { owed: empty.owed, earned: empty.earned, weekKr: empty.weekKr, monthKr: empty.monthKr, pendingKr: empty.pendingKr },
    { owed: 0, earned: 0, weekKr: 0, monthKr: 0, pendingKr: 0 },
  );
  assert.equal(empty.weekLabel, "denne uken");
  assert.equal(empty.monthLabel, "i desember");

  // En gammel utbetaling fra november, som er betalt.
  state.payouts.push({ id: "gammel", childId: "fugl", periodId: "fugl_2026-11-13", amountKr: 100, bonusKr: 0, payer: "mor", paid: true, paidAt: "2026-11-20T10:00:00Z", createdAt: "2026-11-19T18:00:00Z", detail: [] });
  toggleInstance(state, task(state, "bad").id);
  assert.equal(submitWeek(state, "fugl_2026-12-11", "2026-12-15").ok, true);
  assert.equal(walletFor(state, "fugl", "2026-12-15").pendingKr, 80);
  approvePending(state, "fugl_2026-12-11", "2026-12-15", "2026-12-15T18:00:00Z");

  const wallet = walletFor(state, "fugl", "2026-12-15");
  assert.equal(wallet.owed, 80);
  assert.equal(wallet.paid, 100);
  assert.equal(wallet.earned, 180);
  assert.equal(wallet.pendingKr, 0);
  assert.equal(wallet.weekKr, 80);
  assert.equal(wallet.monthKr, 80);
  assert.deepEqual(wallet.payouts.map((item) => item.id), [wallet.payouts[0].id, "gammel"]);
  assert.equal(walletFor(state, "fugl", "2026-11-25").monthLabel, "i november");
  assert.equal(walletFor(state, "fugl", "2026-11-25").monthKr, 100);

  // Godkjent rett før midnatt i Norge teller i den norske måneden.
  state.payouts.push({ id: "nyttår", childId: "fugl", periodId: "fugl_2026-12-25", amountKr: 30, bonusKr: 0, payer: "mor", paid: false, paidAt: null, createdAt: "2026-12-31T23:30:00Z", detail: [] });
  assert.equal(walletFor(state, "fugl", "2027-01-02").monthKr, 30);
  assert.equal(walletFor(state, "fugl", "2026-12-31").monthKr, 80);
});

test("lommeboken sier «forrige uke» når barnet ikke er her", () => {
  const state = materialize(blankState(), "2026-12-15");
  assert.equal(isHere("2026-12-20", state.children[0]), false);
  assert.equal(walletFor(state, "fugl", "2026-12-18").weekLabel, "denne uken");
  assert.equal(walletFor(state, "fugl", "2026-12-20").weekLabel, "forrige uke");
  assert.equal(walletFor(state, "fugl", "2026-12-25").weekLabel, "denne uken");
});

test("betaleren er en av familiens voksne, fast eller etter tur", () => {
  const twoAdults = [{ id: "nils", name: "Nils" }, { id: "mor", name: "Mamma" }];
  const weeks = [0, 1, 2, 3].map((index) => ({ index }));
  const who = (mode, adults = twoAdults) => weeks.map((period) => payerFor(period, { payerMode: mode }, adults));
  assert.deepEqual(who("nils"), ["nils", "nils", "nils", "nils"]);
  assert.deepEqual(who("mor"), ["mor", "mor", "mor", "mor"]);
  assert.deepEqual(who("alternate_nils"), ["nils", "mor", "nils", "mor"]);
  assert.deepEqual(who("alternate_mor"), ["mor", "nils", "mor", "nils"]);
  const three = [{ id: "a", name: "Anne" }, { id: "b", name: "Bo" }, { id: "c", name: "Cato" }];
  assert.deepEqual(who("alternate_b", three), ["b", "c", "a", "b"]);
  // En voksen som ikke finnes, blir den første. En annen familie har ikke Nils.
  assert.deepEqual(who("nils", three), ["a", "a", "a", "a"]);
  assert.equal(payerFor({ index: 0, payerOverride: "c" }, { payerMode: "a" }, three), "c");
  assert.equal(payerFor({ index: 0, payerOverride: "x" }, { payerMode: "a" }, three), "a");
  assert.equal(payerName("c", three), "Cato");
  assert.equal(payerName("mor", []), "Mamma");
  assert.deepEqual(payerModes(twoAdults).map((mode) => mode.label), ["Alltid Nils", "Alltid Mamma", "Annenhver, Nils først", "Annenhver, Mamma først"]);
  assert.equal(payerModes(three).at(-1).label, "Etter tur, Cato først");
  assert.deepEqual(payerModes([{ id: "a", name: "Anne" }]).map((mode) => mode.value), ["a"]);
});

test("familien har navn og voksne, og en voksen som har betalt, kan ikke fjernes", () => {
  const state = materialize(blankState(), "2026-12-02");
  assert.equal(homeName(state), "Mamma og Nils");
  assert.equal(homeName({ familyName: " " }), "familien");
  assert.equal(updateFamily(state, { name: " " }).ok, false);
  assert.equal(updateFamily(state, { name: "Hjemme", adults: [{ id: "mor", name: "" }] }).ok, false);
  assert.equal(state.familyName, "Mamma og Nils", "en feil endrer ingenting");
  const added = updateFamily(state, { name: "Hjemme", adults: [{ id: "mor", ntfyTopic: " emne-m " }], newAdult: "Bestemor" });
  assert.equal(added.ok, true);
  assert.equal(state.familyName, "Hjemme");
  assert.deepEqual(state.adults.map((adult) => adult.name), ["Nils", "Mamma", "Bestemor"]);
  assert.match(state.adults[2].id, /^[a-z0-9][a-z0-9-]{0,39}$/);
  assert.deepEqual(adultTopics(state), ["emne-m"]);

  const bestemor = state.adults[2].id;
  const fugl = state.children[0];
  fugl.payerMode = `alternate_${bestemor}`;
  assert.match(removeAdult(state, bestemor).message, /betaler for Fugl/);
  fugl.payerMode = "nils";
  const period = Object.values(state.periods)[0];
  setPayerOverride(state, period.id, bestemor);
  assert.equal(period.payerOverride, bestemor);
  setPayerOverride(state, period.id, "ukjent");
  assert.equal(period.payerOverride, null);
  setPayerOverride(state, period.id, bestemor);
  assert.equal(removeAdult(state, bestemor).ok, true);
  assert.equal(period.payerOverride, null, "uken går tilbake til standard");
  state.payouts.push({ id: "pay-x", periodId: period.id, payer: "mor", amountKr: 10 });
  assert.match(removeAdult(state, "mor").message, /står på utbetalinger/);
  assert.match(removeAdult(state, "nils").message, /betaler for Fugl/);
  fugl.payerMode = "mor";
  assert.equal(removeAdult(state, "nils").ok, true);
  assert.match(removeAdult(state, "mor").message, /minst én voksen/);
});

test("påminnelsen går til barnet og alle de voksne som har emne", () => {
  const state = materialize(blankState(), "2026-12-15");
  state.children[0].ntfyTopic = "fugl-test";
  state.adults[1].ntfyTopic = "mamma-test";
  assert.deepEqual(reminderPlan(state, "fugl", "2026-12-15", 18, 2).topics, ["fugl-test", "mamma-test"]);
});

test("dager uten betaling regnes i norsk tid fra godkjenningen", () => {
  assert.equal(PAY_LATE_DAYS, 1);
  assert.equal(unpaidLabel(1), "Ubetalt i 1 dag");
  assert.equal(unpaidLabel(4), "Ubetalt i 4 dager");
  // 22:30 UTC er 23:30 i Oslo samme dag. 23:30 UTC er neste dag i Oslo.
  assert.equal(unpaidDays({ createdAt: "2026-12-11T22:30:00Z", paid: false }, "2026-12-15"), 4);
  assert.equal(unpaidDays({ createdAt: "2026-12-11T23:30:00Z", paid: false }, "2026-12-15"), 3);
  assert.equal(unpaidDays({ createdAt: "2026-12-15T08:00:00Z", paid: false }, "2026-12-15"), 0);
  assert.equal(unpaidDays({ createdAt: "2026-12-11T08:00:00Z", paid: true }, "2026-12-15"), null);
  assert.equal(unpaidDays({ createdAt: "ikke en dato", paid: false }, "2026-12-15"), null);
});

function payState() {
  const state = blankState();
  state.children.push({ ...state.children[0], id: "ola", name: "Ola", position: 1 });
  state.adults[0].ntfyTopic = "nils-emne";
  state.adults[1].ntfyTopic = "";
  const payout = (id, childId, payer, amountKr, createdAt, paid = false) =>
    ({ id, childId, payer, amountKr, createdAt, paid, periodId: `${childId}_x`, bonusKr: 0, choreKr: amountKr, detail: [] });
  state.payouts = [
    payout("p-1", "fugl", "nils", 140, "2026-12-14T17:00:00Z"),
    payout("p-2", "ola", "nils", 90, "2026-12-13T12:00:00Z"),
    payout("p-3", "fugl", "nils", 30, "2026-12-15T08:00:00Z"),
    payout("p-4", "fugl", "mor", 50, "2026-12-10T12:00:00Z"),
    payout("p-5", "fugl", "nils", 70, "2026-12-01T12:00:00Z", true),
  ];
  return state;
}

test("den som betaler, får påminnelse dagen etter godkjenningen, på familiens tid", () => {
  const state = payState();
  // Familiens tid er 18. Før og etter vinduet sendes ingenting.
  assert.deepEqual(payerReminders(state, "2026-12-15", 17), []);
  assert.deepEqual(payerReminders(state, "2026-12-15", 21), []);
  const plans = payerReminders(state, "2026-12-15", 18);
  const nils = plans.find((plan) => plan.payer === "nils");
  // p-3 er godkjent i dag og p-5 er betalt. Eldste først.
  assert.deepEqual(nils.payoutIds, ["p-2", "p-1"]);
  assert.deepEqual(nils.topics, ["nils-emne"]);
  assert.equal(nils.title, "Ukelønn som ikke er betalt");
  assert.equal(nils.body, "Ola venter på 90 kr og Fugl på 140 kr. Trykk «Marker som betalt» i appen når du har betalt.");
  // Mamma har ikke emne. Planen er der, men uten mottaker.
  const mor = plans.find((plan) => plan.payer === "mor");
  assert.deepEqual(mor.payoutIds, ["p-4"]);
  assert.deepEqual(mor.topics, []);
  assert.equal(mor.body, "Fugl venter på 50 kr. Trykk «Marker som betalt» i appen når du har betalt.");
});

test("påminnelsen om betaling kommer bare én gang per utbetaling", () => {
  const state = payState();
  const plans = payerReminders(state, "2026-12-15", 19, ["p-2", "p-4"]);
  assert.deepEqual(plans.map((plan) => plan.payoutIds), [["p-1"]]);
  assert.deepEqual(payerReminders(state, "2026-12-15", 18, ["p-1", "p-2", "p-4"]), []);
  // Tre barn gir en liste med komma og «og».
  state.children.push({ ...state.children[0], id: "mia", name: "Mia", position: 2 });
  state.payouts.push({ ...state.payouts[0], id: "p-6", childId: "mia", amountKr: 20, createdAt: "2026-12-14T09:00:00Z" });
  assert.match(payerReminders(state, "2026-12-15", 18).find((plan) => plan.payer === "nils").body, /^Ola venter på 90 kr, Mia på 20 kr og Fugl på 140 kr\./);
});

test("«Det jeg har fått til» viser hver uke som er godkjent, med oppgavene, beløpet og takken", () => {
  const state = materialize(blankState(), "2026-12-15");
  const period = state.periods["fugl_2026-12-11"];
  const week = state.instances.filter((item) => item.periodId === period.id);
  toggleInstance(state, week[0].id);
  toggleInstance(state, week[1].id);
  submitWeek(state, period.id, "2026-12-15");
  const approved = approvePending(state, period.id, "2026-12-15", "2026-12-15T18:00:00Z", "Godt jobbet!");
  const [first] = weeksAchieved(state, "fugl");
  assert.equal(first.periodId, period.id);
  assert.equal(first.count, 2);
  assert.equal(first.titles.length, 2);
  assert.equal(first.amountKr, approved.payout.amountKr);
  assert.deepEqual(first.thanks, ["Godt jobbet!"]);
  assert.equal(first.paid, false);
  markPaid(state, approved.payout.id);
  assert.equal(weeksAchieved(state, "fugl")[0].paid, true);
  assert.deepEqual(weeksAchieved(state, "ola"), []);
  assert.equal(WEEKS_SHOWN, 8);
});

test("sparemålet teller det barnet har tjent siden målet ble satt", () => {
  const state = payState();
  state.payouts.push({ ...state.payouts[0], id: "p-før", amountKr: 999, createdAt: "2026-12-01T10:00:00Z" });
  assert.equal(goalProgress(state, "fugl"), null);
  const made = setGoal(state, "fugl", { title: "  Sykkel ", targetKr: "500" }, "2026-12-12T10:00:00Z");
  assert.equal(made.ok, true);
  assert.equal(made.created, true);
  assert.equal(made.goal.title, "Sykkel");
  // p-1 (140 kr, 14. des) og p-3 (30 kr, 15. des) teller. p-4 (10. des), p-5 og p-før er fra før målet.
  // Om utbetalingen er betalt, spiller ingen rolle. Det Ola har tjent, teller ikke.
  let progress = goalProgress(state, "fugl");
  assert.equal(progress.earnedKr, 170);
  assert.equal(progress.leftKr, 330);
  assert.equal(progress.percent, 34);
  assert.equal(progress.reached, false);
  // Tid fra databasen har et annet format enn tid fra telefonen.
  state.payouts.push({ ...state.payouts[0], id: "p-db", amountKr: 400, createdAt: "2026-12-12T10:00:00.123456+00:00" });
  progress = goalProgress(state, "fugl");
  assert.equal(progress.earnedKr, 570);
  assert.equal(progress.leftKr, 0);
  assert.equal(progress.percent, 100);
  assert.equal(progress.reached, true);
});

test("endres målet, teller det fortsatt fra da det ble satt, og et nytt mål starter på null", () => {
  const state = payState();
  setGoal(state, "fugl", { title: "Sykkel", targetKr: 500 }, "2026-12-12T10:00:00Z");
  const changed = setGoal(state, "fugl", { title: "Ny sykkel", targetKr: "1 000 kr" }, "2026-12-20T10:00:00Z");
  assert.equal(changed.created, false);
  assert.equal(changed.goal.startedAt, "2026-12-12T10:00:00Z");
  assert.equal(goalProgress(state, "fugl").goal.targetKr, 1000);
  assert.equal(goalProgress(state, "fugl").earnedKr, 170);
  assert.equal(state.goals.length, 1);
  assert.equal(endGoal(state, "fugl", "2026-12-21T10:00:00Z").ok, true);
  assert.equal(activeGoal(state, "fugl"), null);
  assert.equal(endGoal(state, "fugl").ok, false);
  setGoal(state, "fugl", { title: "Fotball", targetKr: 300 }, "2026-12-21T10:00:00Z");
  assert.equal(state.goals.length, 2);
  assert.equal(goalProgress(state, "fugl").earnedKr, 0);
  // Ola har sitt eget mål.
  assert.equal(goalProgress(state, "ola"), null);
  assert.equal(setGoal(state, "ingen", { title: "x", targetKr: 1 }).ok, false);
});

test("sparemålet trenger et navn og et helt beløp", () => {
  assert.equal(validateGoal({ title: "", targetKr: 100 }).message, "Skriv hva du sparer til.");
  assert.equal(validateGoal({ title: "x".repeat(41), targetKr: 100 }).message, "Navnet på målet kan ha 40 tegn.");
  for (const bad of ["", "0", "mye", "12,5", "-5", String(GOAL_MAX_KR + 1)]) {
    assert.equal(validateGoal({ title: "Sykkel", targetKr: bad }).ok, false, bad);
  }
  assert.deepEqual(validateGoal({ title: "Sykkel", targetKr: "50 000" }).goal, { title: "Sykkel", targetKr: 50000 });
});

test("grensene mot misbruk gjelder lengde og antall, og er de samme som i databasen", () => {
  const state = blankState();
  const child = state.children[0].id;
  const chore = (input) => upsertChore(state, { amountKr: 10, childId: child, ...input });
  assert.equal(chore({ title: "a".repeat(81) }).message, "Navnet kan ha 80 tegn.");
  assert.equal(chore({ title: "Lang", instructions: "a".repeat(2001) }).message, "Forklaringen kan ha 2000 tegn.");
  assert.equal(chore({ title: "Punkt", doneCriteria: ["a".repeat(121)] }).message, "Hvert punkt kan ha 120 tegn.");
  assert.equal(chore({ title: "Gruppe", choiceGroup: "a".repeat(41) }).message, "Valggruppen kan ha 40 tegn.");
  assert.equal(chore({ title: "a".repeat(80), instructions: "a".repeat(2000) }).ok, true);

  while (state.chores.length < LIMITS.chores) chore({ title: `Oppgave ${state.chores.length}` });
  assert.equal(chore({ title: "En til" }).message, "Familien kan ha høyst 200 oppgaver.");
  assert.equal(duplicateChore(state, state.chores[0].id).message, "Familien kan ha høyst 200 oppgaver.");
  const first = state.chores[0];
  assert.equal(chore({ ...first, title: "Ny tittel" }).ok, true, "En oppgave som finnes, kan lagres når grensen er nådd");

  while (state.duties.length < LIMITS.duties) upsertDuty(state, { title: `Plikt ${state.duties.length}` });
  assert.equal(upsertDuty(state, { title: "En til" }).message, "Familien kan ha høyst 50 hverdagsplikter.");
  assert.equal(upsertDuty(state, { ...state.duties[0], title: "Ny" }).ok, true);
  assert.equal(upsertDuty(state, { title: "a".repeat(81) }).message, "Navnet kan ha 80 tegn.");

  assert.equal(upsertChild(state, { name: "a".repeat(41) }).message, "Navnet kan ha 40 tegn.");
  while (state.children.length < LIMITS.children) upsertChild(state, { name: `Barn ${state.children.length}` });
  assert.equal(upsertChild(state, { name: "En til" }).message, "Familien kan ha høyst 12 barn.");
  assert.equal(upsertChild(state, { ...state.children[0], name: "Nytt navn" }).ok, true);

  // guard_family_size i schema.sql har de samme antallene.
  const schema = readFileSync(new URL("../supabase/schema.sql", import.meta.url), "utf8");
  const most = (table) => Number(schema.match(new RegExp(`when '${table}' then most := (\\d+)`))?.[1]);
  assert.equal(most("children"), LIMITS.children);
  assert.equal(most("chores"), LIMITS.chores);
  assert.equal(most("duties"), LIMITS.duties);
  assert.equal(most("allowed_emails"), LIMITS.accounts);
  assert.equal(most("adults"), MAX_ADULTS);
});

test("et barn slettes med alt som er barnets, og en felles oppgave det hadde tatt, blir ledig", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  const own = upsertChore(state, { title: "Mat hunden", amountKr: 20, childId: "ola" }).chore;
  const duty = upsertDuty(state, { title: "Puss tennene", childId: "ola" }).duty;
  const sharedDuty = upsertDuty(state, { title: "Re sengen", childId: null }).duty;
  materialize(state, "2026-12-02");
  const fugl = find(state, "fugl", shared.id, "2026-11-27");
  const ola = find(state, "ola", shared.id, "2026-11-27");
  assert.equal(toggleInstance(state, ola.id, "2026-12-02").ok, true);
  assert.equal(fugl.status, "taken");
  toggleDuty(state, "ola", duty.id, "2026-12-02");
  assert.equal(proposeMission(state, "ola", { title: "Vask bilen", problem: "Skitten", solution: "Vaske", priceKr: 50 }).ok, true);
  assert.equal(setGoal(state, "ola", { title: "Ball", targetKr: 200 }, "2026-12-02T08:00:00Z").ok, true);
  state.allowedEmails.push({ email: "ola@example.com", role: "child", displayName: "Ola", childId: "ola" });
  state.allowedEmails.push({ email: "nils@example.com", role: "parent", displayName: "Nils", childId: null });
  state.payouts.push({ id: "p-ola", childId: "ola", periodId: "ola_2026-11-27", amountKr: 20, paid: false });
  state.reminderLog.push("ola|2026-12-01", "fugl|2026-12-01");

  const result = removeChild(state, "ola");
  assert.equal(result.ok, true);
  assert.deepEqual(childrenOf(state).map((child) => child.id), ["fugl"]);
  assert.equal(state.chores.some((chore) => chore.id === own.id), false);
  assert.equal(state.chores.some((chore) => chore.id === shared.id), true);
  assert.deepEqual(state.duties.map((item) => item.id), [sharedDuty.id]);
  assert.equal(Object.values(state.periods).some((period) => period.childId === "ola"), false);
  assert.equal(state.instances.some((item) => item.childId === "ola"), false);
  assert.equal(state.payouts.length, 0);
  assert.equal(state.dutyChecks.ola, undefined);
  assert.deepEqual(state.reminderLog, ["fugl|2026-12-01"]);
  assert.equal(state.missions.length, 0);
  assert.equal(state.goals.length, 0);
  assert.deepEqual(state.allowedEmails.map((item) => item.email), ["nils@example.com"]);
  // Søppelet Ola tok, er ledig for Fugl igjen.
  assert.equal(fugl.status, "open");
  assert.equal(fugl.takenBy, null);

  // Det siste barnet kan ikke slettes.
  assert.match(removeChild(state, "fugl").message, /minst ett barn/);
  assert.equal(childrenOf(state).length, 1);
  assert.match(removeChild(state, "finnes-ikke").message, /Fant ikke/);
});

test("en felles oppgave i en stengt uke beholder at den var tatt, men ikke av hvem", () => {
  const state = family();
  const shared = upsertChore(state, { title: "Tøm søppel", amountKr: 30, childId: null }).chore;
  materialize(state, "2026-12-02");
  const fugl = find(state, "fugl", shared.id, "2026-11-27");
  const ola = find(state, "ola", shared.id, "2026-11-27");
  toggleInstance(state, ola.id, "2026-12-02");
  state.periods["fugl_2026-11-27"].closed = true;
  removeChild(state, "ola");
  assert.equal(fugl.status, "taken");
  assert.equal(fugl.takenBy, null);
});

// PERF-07 (1.20.0): bildet kopieres ikke inn i uken, verken når uken lages eller når oppgaven endres.
test("bildet blir på oppgaven i katalogen og kopieres ikke inn i uken", () => {
  const PICTURE = "data:image/jpeg;base64,QUJD";
  const state = blankState();
  const chore = state.chores[0];
  const result = upsertChore(state, { ...chore, instructionImage: PICTURE });
  assert.equal(result.ok, true);
  materialize(state, TEST_PLAN.anchorDate);
  const copies = state.instances.filter((item) => item.choreId === chore.id);
  assert.ok(copies.length > 0, "uken har oppgaven");
  assert.ok(copies.every((item) => item.instructionImage === null), "ingen kopi når uken lages");
  assert.equal(upsertChore(state, { ...chore, title: "Nytt navn", instructionImage: PICTURE }).ok, true);
  assert.ok(state.instances.filter((item) => item.choreId === chore.id).every((item) => item.instructionImage === null),
    "ingen kopi når oppgaven endres");
  assert.equal(state.chores.find((item) => item.id === chore.id).instructionImage, PICTURE, "bildet står på oppgaven");
});

// PERF-10 (fra 1.20.0): materialize hopper over stengte uker, og reglene bruker et oppslag fra uke til oppgaver.
test("materialize lar en stengt uke med låste krav være, men stenger åpne oppgaver i den", () => {
  const state = materialize(blankState(), "2026-12-02");
  const first = Object.values(state.periods).sort((a, b) => a.start.localeCompare(b.start))[0];
  materialize(state, addDays(first.end, 1));
  assert.equal(first.closed, true);
  assert.equal(first.requirementsFrozen, true);
  const frozen = structuredClone(first.requirements);
  // Katalogen endres etter at uken er stengt. Kravene i den stengte uken skal ikke følge med.
  state.chores = state.chores.filter((chore) => !first.requirements.fixedIds.includes(chore.id) || chore.id !== first.requirements.fixedIds[0]);
  materialize(state, addDays(first.end, 8));
  assert.deepEqual(first.requirements, frozen);
  // En åpen oppgave i en stengt uke blir likevel «Ikke gjort», som før.
  const item = state.instances.find((entry) => entry.periodId === first.id);
  item.status = "open";
  materialize(state, addDays(first.end, 8));
  assert.equal(item.status, "missed");
});

test("periodQualifies, periodIsEmpty og periodSummaries gir det samme med og uten oppslag", () => {
  const state = materialize(blankState(), "2026-12-02");
  const child = childrenOf(state)[0];
  const period = Object.values(state.periods).find((entry) => entry.childId === child.id && entry.start <= "2026-12-02" && entry.end >= "2026-12-02");
  for (const item of state.instances.filter((entry) => entry.periodId === period.id && entry.status === "open")) {
    item.criteriaDone = [...item.doneCriteria];
    toggleInstance(state, item.id, "2026-12-02");
  }
  submitWeek(state, period.id, "2026-12-02");
  approvePending(state, period.id, "2026-12-02", "2026-12-02T18:00:00Z");
  const index = indexInstances(state);
  for (const entry of Object.values(state.periods)) {
    assert.equal(periodQualifies(state, entry, index), periodQualifies(state, entry), entry.id);
    assert.equal(periodIsEmpty(state, entry, index), periodIsEmpty(state, entry), entry.id);
  }
  assert.equal(periodQualifies(state, period, index), true);
  const summary = periodSummaries(state, "2026-12-02", child.id).find((row) => row.period.id === period.id);
  assert.equal(summary.status, "fullfort");
  assert.deepEqual(summary.instances.map((item) => item.id).sort(), state.instances.filter((item) => item.periodId === period.id).map((item) => item.id).sort());
});

test("formatKr og osloToday gir det samme når formatet brukes om igjen", () => {
  assert.equal(formatKr(1250), formatKr(1250));
  assert.match(formatKr(1250), /^1\s250 kr$/);
  assert.equal(osloToday(new Date("2026-12-07T23:30:00Z")), "2026-12-08");
  assert.equal(osloToday(new Date("2026-06-30T22:30:00Z")), "2026-07-01");
});
