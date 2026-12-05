import { DEFAULT_ADULTS, DEFAULT_SETTINGS, adultsOf, childName, normalizeAdult, normalizeChild, normalizeSettings, osloToday, payerName, reminderKey } from "./logic.js";

function criteria(value) {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  return [];
}

// Det som gjelder hele familien: navnet, standard påminnelse og om det som er huket av, sendes inn
// ved ukeslutt. Det står i familiens rad i public.families.
// Ukeplan, bonus og barnets emne ligger i public.children. De voksne og emnene deres ligger i public.adults.
export function settingsToRow(settings, familyId = null, name = "") {
  const value = normalizeSettings(settings);
  return {
    id: familyId || 1,
    name: String(name || "").trim(),
    reminder_weekday: value.reminderWeekday,
    reminder_hour: value.reminderHour,
    auto_submit: value.autoSubmit,
  };
}

export function settingsFromRow(row) {
  if (!row) return normalizeSettings(DEFAULT_SETTINGS);
  return normalizeSettings({
    reminderWeekday: row.reminder_weekday,
    reminderHour: row.reminder_hour,
    autoSubmit: row.auto_submit,
  });
}

export function adultToRow(adult) {
  const value = normalizeAdult(adult, adult.position ?? 0);
  return {
    id: value.id,
    name: value.name,
    ntfy_topic: value.ntfyTopic,
    position: value.position,
  };
}

export function adultFromRow(row, index = 0) {
  return normalizeAdult({
    id: row.id,
    name: row.name,
    ntfyTopic: row.ntfy_topic,
    position: row.position ?? index,
  }, index);
}

export function childToRow(child) {
  const value = normalizeChild(child);
  return {
    id: value.id,
    name: value.name,
    position: value.position,
    anchor_date: value.anchorDate,
    cycle_days: value.cycleDays,
    stay_days: value.stayDays,
    bonus_amount: value.bonusAmount,
    bonus_chores: value.bonusChores,
    payer_mode: value.payerMode,
    reminder_weekday: value.reminderWeekday,
    reminder_hour: value.reminderHour,
    ntfy_topic: value.ntfyTopic,
  };
}

export function childFromRow(row, index = 0) {
  return normalizeChild({
    id: row.id,
    name: row.name,
    position: row.position ?? index,
    anchorDate: row.anchor_date,
    cycleDays: row.cycle_days,
    stayDays: row.stay_days,
    bonusAmount: row.bonus_amount,
    bonusChores: row.bonus_chores,
    payerMode: row.payer_mode,
    reminderWeekday: row.reminder_weekday,
    reminderHour: row.reminder_hour,
    ntfyTopic: row.ntfy_topic,
  }, index);
}

export function choreToRow(chore) {
  return {
    id: chore.id,
    child_id: chore.childId || null,
    title: chore.title,
    amount_kr: chore.amountKr,
    position: chore.position,
    active: chore.active !== false,
    done_criteria: criteria(chore.doneCriteria),
    instructions: chore.instructions || "",
    instruction_image: chore.instructionImage || null,
    eget_omrade: !!chore.egetOmrade,
    choice_group: chore.choiceGroup || null,
    choice_pick: chore.choicePick ?? null,
    icon: chore.icon || null,
  };
}

export function choreFromRow(row) {
  return {
    id: row.id,
    childId: row.child_id || null,
    title: row.title,
    amountKr: row.amount_kr,
    position: row.position,
    active: row.active !== false,
    doneCriteria: criteria(row.done_criteria),
    instructions: row.instructions || "",
    instructionImage: row.instruction_image || null,
    egetOmrade: !!row.eget_omrade,
    choiceGroup: row.choice_group || null,
    choicePick: row.choice_pick ?? null,
    icon: row.icon || null,
  };
}

export function dutyToRow(duty) {
  return {
    id: duty.id,
    child_id: duty.childId || null,
    title: duty.title,
    position: duty.position,
    active: duty.active !== false,
  };
}

export function dutyFromRow(row) {
  return {
    id: row.id,
    childId: row.child_id || null,
    title: row.title,
    position: row.position,
    active: row.active !== false,
  };
}

export function periodToRow(period) {
  return {
    id: period.id,
    child_id: period.childId || null,
    start_date: period.start,
    end_date: period.end,
    period_index: period.index,
    payer_override: period.payerOverride || null,
    bonus_awarded: !!period.bonusAwarded,
    feedback: period.feedback || null,
    picks: period.picks || {},
    requirements: period.requirements || { fixedIds: [], groups: [] },
    requirements_frozen: !!period.requirementsFrozen,
    menu_created: !!period.menuCreated,
    closed: !!period.closed,
  };
}

export function periodFromRow(row) {
  return {
    id: row.id,
    childId: row.child_id || null,
    start: row.start_date,
    end: row.end_date,
    index: row.period_index,
    payerOverride: row.payer_override || null,
    bonusAwarded: !!row.bonus_awarded,
    feedback: row.feedback || null,
    picks: row.picks || {},
    requirements: row.requirements || { fixedIds: [], groups: [] },
    requirementsFrozen: !!row.requirements_frozen,
    menuCreated: !!row.menu_created,
    closed: !!row.closed,
  };
}

export function instanceToRow(instance) {
  return {
    id: instance.id,
    period_id: instance.periodId,
    child_id: instance.childId || null,
    chore_id: instance.choreId || null,
    mission_id: instance.missionId || null,
    origin_period_id: instance.originPeriodId,
    shared: !!instance.shared,
    taken_by: instance.takenBy || null,
    title: instance.title,
    amount_kr: instance.amountKr,
    done_criteria: criteria(instance.doneCriteria),
    criteria_done: criteria(instance.criteriaDone),
    instructions: instance.instructions || "",
    instruction_image: instance.instructionImage || null,
    eget_omrade: !!instance.egetOmrade,
    choice_group: instance.choiceGroup || null,
    sort_order: instance.sortOrder || 0,
    status: instance.status,
    checked: !!instance.checked,
    submitted_on: instance.submittedOn || null,
    review_note: instance.reviewNote || null,
  };
}

export function instanceFromRow(row) {
  return {
    id: row.id,
    periodId: row.period_id,
    childId: row.child_id || null,
    choreId: row.chore_id || null,
    missionId: row.mission_id || null,
    originPeriodId: row.origin_period_id,
    shared: !!row.shared,
    takenBy: row.taken_by || null,
    title: row.title,
    amountKr: row.amount_kr,
    doneCriteria: criteria(row.done_criteria),
    criteriaDone: criteria(row.criteria_done),
    instructions: row.instructions || "",
    instructionImage: row.instruction_image || null,
    egetOmrade: !!row.eget_omrade,
    choiceGroup: row.choice_group || null,
    sortOrder: row.sort_order || 0,
    status: row.status,
    checked: !!row.checked,
    submittedOn: row.submitted_on || null,
    reviewNote: row.review_note || null,
  };
}

export function payoutToRow(payout) {
  return {
    id: payout.id,
    period_id: payout.periodId,
    child_id: payout.childId || null,
    amount_kr: payout.amountKr,
    bonus_kr: payout.bonusKr || 0,
    chore_kr: payout.choreKr || 0,
    payer: payout.payer,
    detail: payout.detail || [],
    paid: !!payout.paid,
    paid_at: payout.paidAt || null,
    created_at: payout.createdAt,
    // Takken skrives bare når den finnes. Da virker lagringen også før kolonnen er lagt til i databasen.
    ...(payout.thanks ? { thanks: payout.thanks } : {}),
  };
}

export function payoutFromRow(row) {
  return {
    id: row.id,
    periodId: row.period_id,
    childId: row.child_id || null,
    amountKr: row.amount_kr,
    bonusKr: row.bonus_kr || 0,
    choreKr: row.chore_kr || 0,
    payer: row.payer,
    detail: row.detail || [],
    paid: !!row.paid,
    paidAt: row.paid_at || null,
    createdAt: row.created_at,
    thanks: row.thanks || null,
  };
}

export function missionToRow(mission) {
  return {
    id: mission.id,
    child_id: mission.childId,
    title: mission.title,
    problem: mission.problem,
    solution: mission.solution,
    price_kr: mission.priceKr,
    offer_kr: mission.offerKr ?? null,
    amount_kr: mission.amountKr ?? null,
    status: mission.status,
    parent_note: mission.parentNote || null,
    instance_id: mission.instanceId || null,
    created_at: mission.createdAt,
    decided_at: mission.decidedAt || null,
  };
}

export function missionFromRow(row) {
  return {
    id: row.id,
    childId: row.child_id,
    title: row.title,
    problem: row.problem,
    solution: row.solution,
    priceKr: row.price_kr,
    offerKr: row.offer_kr ?? null,
    amountKr: row.amount_kr ?? null,
    status: row.status,
    parentNote: row.parent_note || null,
    instanceId: row.instance_id || null,
    createdAt: row.created_at,
    decidedAt: row.decided_at || null,
  };
}

// Sparemål. Barnet lager og endrer dem med child_action, så appen skriver aldri denne tabellen.
export function goalToRow(goal) {
  return {
    id: goal.id,
    child_id: goal.childId,
    title: goal.title,
    target_kr: goal.targetKr,
    started_at: goal.startedAt,
    ended_at: goal.endedAt || null,
  };
}

export function goalFromRow(row) {
  return {
    id: row.id,
    childId: row.child_id,
    title: row.title,
    targetKr: row.target_kr,
    startedAt: row.started_at,
    endedAt: row.ended_at || null,
  };
}

export function emailToRow(email) {
  const role = email.role === "child" ? "child" : "parent";
  return {
    email: String(email.email || "").trim().toLowerCase(),
    role,
    display_name: email.displayName || email.display_name || "",
    child_id: role === "child" ? email.childId || email.child_id || null : null,
  };
}

export function emailFromRow(row) {
  return {
    email: row.email,
    role: row.role,
    displayName: row.display_name || "",
    childId: row.child_id || null,
  };
}

export function stateFromTables(tables) {
  const periods = {};
  for (const row of tables.periods || []) {
    const period = periodFromRow(row);
    periods[period.id] = period;
  }
  const dutyChecks = {};
  for (const row of tables.dutyChecks || []) {
    const child = row.child_id;
    if (!child) continue;
    dutyChecks[child] ??= {};
    dutyChecks[child][row.day] ??= {};
    dutyChecks[child][row.day][row.duty_id] = !!row.done;
  }
  const children = (tables.children || [])
    .map((row, index) => childFromRow(row, index))
    .sort((a, b) => a.position - b.position);
  const family = tables.family || null;
  return {
    seeded: true,
    familyId: family?.id || null,
    familyName: family?.name || "",
    adults: tables.adults
      ? tables.adults.map((row, index) => adultFromRow(row, index)).sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
      : DEFAULT_ADULTS.map((adult) => ({ ...adult })),
    settings: settingsFromRow(family || tables.settings),
    children,
    chores: (tables.chores || []).map(choreFromRow),
    duties: (tables.duties || []).map(dutyFromRow),
    periods,
    instances: (tables.instances || []).map(instanceFromRow),
    payouts: (tables.payouts || []).map(payoutFromRow),
    dutyChecks,
    reminderLog: (tables.reminders || []).map((row) => reminderKey(row.child_id, row.day)),
    allowedEmails: (tables.emails || []).map(emailFromRow),
    missions: (tables.missions || []).map(missionFromRow),
    goals: (tables.goals || []).map(goalFromRow),
  };
}

// Hver rad får familien den hører til. I prøvemodus finnes ingen familie, og da sendes ikke feltet.
function inFamily(familyId) {
  return familyId ? (row) => ({ ...row, family_id: familyId }) : (row) => row;
}

export function tablesFromState(state) {
  const tag = inFamily(state.familyId);
  const dutyChecks = [];
  for (const [childId, days] of Object.entries(state.dutyChecks || {})) {
    for (const [day, checks] of Object.entries(days || {})) {
      for (const [dutyId, done] of Object.entries(checks || {})) {
        if (!done) continue;
        dutyChecks.push({ id: `${dutyId}|${childId}|${day}`, duty_id: dutyId, child_id: childId, day, done: true });
      }
    }
  }
  return {
    settings: settingsToRow(state.settings, state.familyId, state.familyName),
    adults: adultsOf(state).map(adultToRow).map(tag),
    children: (state.children || []).map(childToRow).map(tag),
    chores: state.chores.map(choreToRow).map(tag),
    duties: state.duties.map(dutyToRow).map(tag),
    periods: Object.values(state.periods).map(periodToRow).map(tag),
    instances: state.instances.map(instanceToRow).map(tag),
    payouts: state.payouts.map(payoutToRow).map(tag),
    dutyChecks: dutyChecks.map(tag),
    reminders: (state.reminderLog || []).map((key) => {
      const [childId, day] = String(key).split("|");
      return { child_id: childId, day };
    }).map(tag),
    emails: (state.allowedEmails || []).map(emailToRow).filter((row) => row.email.includes("@")).map(tag),
    missions: (state.missions || []).map(missionToRow).map(tag),
    goals: (state.goals || []).map(goalToRow).map(tag),
  };
}

// Familiens data til nedlasting under Konto og personvern. Radene har samme form som tabellene,
// så de kan legges tilbake i Supabase (docs/sikkerhetskopi.md). Bare det som er lastet, er med:
// én familie, og bare det kontoen får lese.
// Formatet har navnet fra da appen het Fugleappen. Det beholdes, så alle filene har samme format.
export const EXPORT_FORMAT = "fugleappen-eksport";

export function exportFamily(state, nowIso) {
  return {
    format: EXPORT_FORMAT,
    version: 1,
    exportedAt: nowIso,
    familyId: state.familyId || null,
    familyName: state.familyName || "",
    tables: tablesFromState(state),
  };
}

// En celle i CSV. Tekst som starter med = + - @ får en apostrof foran, så et regneark ikke leser
// den som en formel. Semikolon, anførselstegn og linjeskift settes i anførselstegn.
function csvCell(value) {
  let text = String(value ?? "");
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

// Utbetalingene som CSV med semikolon, slik norsk Excel leser det. Eldste først. BOM-en gjør at æøå vises riktig.
export function payoutsCsv(state) {
  const adults = adultsOf(state);
  const header = ["Godkjent", "Barn", "Uke fra", "Uke til", "Beløp", "Herav bonus", "Betaler", "Betalt", "Betalt dato", "Takk"];
  const day = (iso) => {
    const when = new Date(iso);
    return iso && !Number.isNaN(when.getTime()) ? osloToday(when) : "";
  };
  const rows = (state.payouts || [])
    .slice()
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .map((payout) => {
      const period = state.periods?.[payout.periodId];
      return [
        day(payout.createdAt),
        childName(state, payout.childId),
        period?.start || "",
        period?.end || "",
        payout.amountKr,
        payout.bonusKr || 0,
        payerName(payout.payer, adults),
        payout.paid ? "ja" : "nei",
        day(payout.paidAt),
        payout.thanks || "",
      ];
    });
  return `\ufeff${[header, ...rows].map((row) => row.map(csvCell).join(";")).join("\r\n")}\r\n`;
}
