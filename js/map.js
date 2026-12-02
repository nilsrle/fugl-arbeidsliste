import { DEFAULT_SETTINGS, normalizeSettings } from "./logic.js";

function criteria(value) {
  if (Array.isArray(value)) return value.map((item) => String(item)).filter(Boolean);
  return [];
}

export function settingsToRow(settings) {
  const value = normalizeSettings(settings);
  return {
    id: 1,
    anchor_date: value.anchorDate,
    cycle_days: value.cycleDays,
    stay_days: value.stayDays,
    bonus_amount: value.bonusAmount,
    bonus_chores: value.bonusChores,
    payer_mode: value.payerMode,
    reminder_weekday: value.reminderWeekday,
    reminder_hour: value.reminderHour,
    fugl_reminder_weekday: value.fuglReminderWeekday,
    fugl_reminder_hour: value.fuglReminderHour,
    ntfy_nils: value.ntfyNils,
    ntfy_mor: value.ntfyMor,
    ntfy_fugl: value.ntfyFugl,
  };
}

export function settingsFromRow(row) {
  if (!row) return normalizeSettings(DEFAULT_SETTINGS);
  return normalizeSettings({
    anchorDate: row.anchor_date,
    cycleDays: row.cycle_days,
    stayDays: row.stay_days,
    bonusAmount: row.bonus_amount,
    bonusChores: row.bonus_chores,
    payerMode: row.payer_mode,
    reminderWeekday: row.reminder_weekday,
    reminderHour: row.reminder_hour,
    fuglReminderWeekday: row.fugl_reminder_weekday,
    fuglReminderHour: row.fugl_reminder_hour,
    ntfyNils: row.ntfy_nils,
    ntfyMor: row.ntfy_mor,
    ntfyFugl: row.ntfy_fugl,
  });
}

export function choreToRow(chore) {
  return {
    id: chore.id,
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
  };
}

export function choreFromRow(row) {
  return {
    id: row.id,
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
  };
}

export function dutyToRow(duty) {
  return {
    id: duty.id,
    title: duty.title,
    position: duty.position,
    active: duty.active !== false,
  };
}

export function dutyFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    position: row.position,
    active: row.active !== false,
  };
}

export function periodToRow(period) {
  return {
    id: period.id,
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
    chore_id: instance.choreId || null,
    origin_period_id: instance.originPeriodId,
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
    choreId: row.chore_id || null,
    originPeriodId: row.origin_period_id,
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
    amount_kr: payout.amountKr,
    bonus_kr: payout.bonusKr || 0,
    chore_kr: payout.choreKr || 0,
    payer: payout.payer,
    detail: payout.detail || [],
    paid: !!payout.paid,
    paid_at: payout.paidAt || null,
    created_at: payout.createdAt,
  };
}

export function payoutFromRow(row) {
  return {
    id: row.id,
    periodId: row.period_id,
    amountKr: row.amount_kr,
    bonusKr: row.bonus_kr || 0,
    choreKr: row.chore_kr || 0,
    payer: row.payer,
    detail: row.detail || [],
    paid: !!row.paid,
    paidAt: row.paid_at || null,
    createdAt: row.created_at,
  };
}

export function emailToRow(email) {
  return {
    email: String(email.email || "").trim().toLowerCase(),
    role: email.role === "child" ? "child" : "parent",
    display_name: email.displayName || email.display_name || "",
  };
}

export function emailFromRow(row) {
  return {
    email: row.email,
    role: row.role,
    displayName: row.display_name || "",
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
    const day = row.day;
    if (!dutyChecks[day]) dutyChecks[day] = {};
    dutyChecks[day][row.duty_id] = !!row.done;
  }
  return {
    seeded: true,
    settings: settingsFromRow(tables.settings),
    chores: (tables.chores || []).map(choreFromRow),
    duties: (tables.duties || []).map(dutyFromRow),
    periods,
    instances: (tables.instances || []).map(instanceFromRow),
    payouts: (tables.payouts || []).map(payoutFromRow),
    dutyChecks,
    reminderLog: (tables.reminders || []).map((row) => row.day),
    allowedEmails: (tables.emails || []).map(emailFromRow),
  };
}

export function tablesFromState(state) {
  const dutyChecks = [];
  for (const [day, checks] of Object.entries(state.dutyChecks || {})) {
    for (const [dutyId, done] of Object.entries(checks || {})) {
      if (!done) continue;
      dutyChecks.push({ id: `${dutyId}|${day}`, duty_id: dutyId, day, done: true });
    }
  }
  return {
    settings: settingsToRow(state.settings),
    chores: state.chores.map(choreToRow),
    duties: state.duties.map(dutyToRow),
    periods: Object.values(state.periods).map(periodToRow),
    instances: state.instances.map(instanceToRow),
    payouts: state.payouts.map(payoutToRow),
    dutyChecks,
    reminders: (state.reminderLog || []).map((day) => ({ day })),
    emails: (state.allowedEmails || []).map(emailToRow).filter((row) => row.email.includes("@")),
  };
}
