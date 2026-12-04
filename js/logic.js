/**
 * Ren domenelogikk for Fugleappen.
 * Ingen DOM, nettverk eller lagring — den kan kjøres i nettleser og i tester.
 *
 * Begreper:
 * - Periode: en uke Fugl er hos Mamma og Nils, fra anker-fredag til og med fredagen etter.
 * - Oppgavekatalog: det foreldrene redigerer. Gjelder åpne oppgaver og fremtidige uker.
 * - Instans: en konkret oppgave i en bestemt uke, med eget beløp og status.
 * - Uken stenges når Fugl trykker «Fullfør uke», eller når perioden er over.
 *   Uferdige oppgaver gir ingen penger og flyttes ikke til neste uke.
 */

export const DEFAULT_SETTINGS = {
  anchorDate: "2026-11-27",
  cycleDays: 14,
  stayDays: 7,
  bonusAmount: 50,
  bonusChores: 3,
  payerMode: "nils",
  reminderWeekday: 2,
  reminderHour: 18,
  fuglReminderWeekday: null,
  fuglReminderHour: null,
  ntfyNils: "",
  ntfyMor: "",
  ntfyFugl: "",
};

export const SEED_CHORES = [
  {
    id: "bad",
    title: "Vask badet oppe",
    amountKr: 80,
    position: 0,
    active: true,
    doneCriteria: ["Speil klart", "Håndkle på krok", "Søppel tømt"],
    instructions:
      "Spray speilet og vasken, tørk over, og heng håndkleet på kroken. Bytt pose hvis søppelet er fullt.",
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    choicePick: null,
  },
  {
    id: "gang",
    title: "Vask og rydd skogangen",
    amountKr: 70,
    position: 1,
    active: true,
    doneCriteria: ["Sko på plass", "Gulvet er ryddet"],
    instructions: "Sett skoene på plass og kost eller tørk gulvet.",
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    choicePick: null,
  },
  {
    id: "oppvask-1",
    title: "Ta ut av oppvaskmaskin",
    amountKr: 50,
    position: 2,
    active: true,
    doneCriteria: ["Alt er tatt ut", "Bestikk i skuffen"],
    instructions: "Tøm maskinen og sett ting der de pleier å stå.",
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    choicePick: null,
  },
  {
    id: "oppvask-2",
    title: "Ta ut av oppvaskmaskin",
    amountKr: 50,
    position: 3,
    active: true,
    doneCriteria: ["Alt er tatt ut", "Bestikk i skuffen"],
    instructions: "Tøm maskinen og sett ting der de pleier å stå.",
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    choicePick: null,
  },
  {
    id: "klaer-1",
    title: "Brett klær",
    amountKr: 40,
    position: 4,
    active: true,
    doneCriteria: ["Klærne er brettet", "Lagt der de skal være"],
    instructions: "Brett de rene klærne og legg dem i skapet eller skuffen.",
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    choicePick: null,
  },
  {
    id: "klaer-2",
    title: "Brett klær",
    amountKr: 40,
    position: 5,
    active: true,
    doneCriteria: ["Klærne er brettet", "Lagt der de skal være"],
    instructions: "Brett de rene klærne og legg dem i skapet eller skuffen.",
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    choicePick: null,
  },
  {
    id: "middag",
    title: "Hjelp til med middag",
    amountKr: 40,
    position: 6,
    active: true,
    doneCriteria: ["Du har hjulpet med det du ble bedt om", "Ryddet etter deg"],
    instructions: "Spør Mamma eller Nils hva du kan hjelpe med. Gjør det, og rydd det du har brukt.",
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    choicePick: null,
  },
];

export const BIRD_UNLOCKS = [
  { at: 0, id: "base", name: "Fuglen" },
  { at: 1, id: "bow", name: "Sløyfe" },
  { at: 3, id: "beanie", name: "Lue" },
  { at: 6, id: "scarf", name: "Skjerf" },
  { at: 10, id: "crown", name: "Krone" },
  { at: 15, id: "stars", name: "Stjerner" },
];

const MONTHS = [
  "januar",
  "februar",
  "mars",
  "april",
  "mai",
  "juni",
  "juli",
  "august",
  "september",
  "oktober",
  "november",
  "desember",
];

const WEEKDAYS = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];

export function blankState() {
  return {
    seeded: true,
    settings: { ...DEFAULT_SETTINGS },
    chores: SEED_CHORES.map((chore) => ({ ...chore, doneCriteria: [...chore.doneCriteria] })),
    duties: [],
    periods: {},
    instances: [],
    payouts: [],
    dutyChecks: {},
    reminderLog: [],
    allowedEmails: [],
  };
}

export function addDays(iso, days) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

export function diffDays(fromIso, toIso) {
  const ms = Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

export function weekdayOf(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function weekdayName(index) {
  return WEEKDAYS[index] || "";
}

export function osloToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function osloHour(now = new Date()) {
  const value = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    hourCycle: "h23",
  }).format(now);
  return Number(value);
}

export function formatKr(amount) {
  const value = Math.round(Number(amount) || 0);
  return `${new Intl.NumberFormat("nb-NO").format(value)} kr`;
}

export function formatDate(iso) {
  if (!iso) return "";
  const [year, month, day] = iso.split("-").map(Number);
  return `${day}. ${MONTHS[month - 1]} ${year}`;
}

export function formatShortDate(iso) {
  if (!iso) return "";
  const [, month, day] = iso.split("-").map(Number);
  return `${day}. ${MONTHS[month - 1]}`;
}

export function formatRange(start, end) {
  const [startYear, startMonth, startDay] = start.split("-").map(Number);
  const [endYear, endMonth, endDay] = end.split("-").map(Number);
  if (startYear === endYear && startMonth === endMonth) {
    return `${startDay}.–${endDay}. ${MONTHS[startMonth - 1]}`;
  }
  if (startYear === endYear) {
    return `${startDay}. ${MONTHS[startMonth - 1]} – ${endDay}. ${MONTHS[endMonth - 1]}`;
  }
  return `${formatShortDate(start)} ${startYear} – ${formatShortDate(end)} ${endYear}`;
}

export function clampInt(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

export function normalizeSettings(input = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...input };
  settings.cycleDays = clampInt(settings.cycleDays, 2, 60, DEFAULT_SETTINGS.cycleDays);
  settings.stayDays = clampInt(settings.stayDays, 0, settings.cycleDays - 1, DEFAULT_SETTINGS.stayDays);
  settings.bonusAmount = clampInt(settings.bonusAmount, 0, 10000, DEFAULT_SETTINGS.bonusAmount);
  settings.bonusChores = clampInt(settings.bonusChores, 0, 50, DEFAULT_SETTINGS.bonusChores);
  settings.reminderWeekday = clampInt(settings.reminderWeekday, 0, 6, 2);
  settings.reminderHour = clampInt(settings.reminderHour, 0, 23, 18);
  settings.fuglReminderWeekday =
    settings.fuglReminderWeekday == null || settings.fuglReminderWeekday === ""
      ? null
      : clampInt(settings.fuglReminderWeekday, 0, 6, 2);
  settings.fuglReminderHour =
    settings.fuglReminderHour == null || settings.fuglReminderHour === ""
      ? null
      : clampInt(settings.fuglReminderHour, 0, 23, 18);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(settings.anchorDate || "")) {
    settings.anchorDate = DEFAULT_SETTINGS.anchorDate;
  }
  if (!["nils", "mor", "alternate_nils", "alternate_mor"].includes(settings.payerMode)) {
    settings.payerMode = "nils";
  }
  for (const key of ["ntfyNils", "ntfyMor", "ntfyFugl"]) {
    settings[key] = String(settings[key] || "").trim();
  }
  return settings;
}

export function periodFromIndex(index, settings) {
  const start = addDays(settings.anchorDate, index * settings.cycleDays);
  return {
    id: start,
    start,
    end: addDays(start, settings.stayDays),
    index,
  };
}

export function periodIndexForDate(iso, settings) {
  const days = diffDays(settings.anchorDate, iso);
  if (days < 0) return -1;
  return Math.floor(days / settings.cycleDays);
}

export function isHere(iso, settings) {
  const days = diffDays(settings.anchorDate, iso);
  if (days < 0) return false;
  return days % settings.cycleDays <= settings.stayDays;
}

export function periodForDate(iso, settings) {
  if (!isHere(iso, settings)) return null;
  return periodFromIndex(periodIndexForDate(iso, settings), settings);
}

export function nextPeriodStart(iso, settings) {
  if (iso < settings.anchorDate) return settings.anchorDate;
  const current = periodForDate(iso, settings);
  if (current) return addDays(current.start, settings.cycleDays);
  const index = periodIndexForDate(iso, settings);
  return addDays(settings.anchorDate, (index + 1) * settings.cycleDays);
}

export function periodsThrough(iso, settings) {
  if (iso < settings.anchorDate) return [periodFromIndex(0, settings)];
  const last = periodIndexForDate(iso, settings);
  const extra = isHere(iso, settings) ? 1 : 0;
  const periods = [];
  for (let index = 0; index <= last + extra; index += 1) {
    periods.push(periodFromIndex(index, settings));
  }
  return periods;
}

export function payerFor(period, settings) {
  if (period?.payerOverride === "nils" || period?.payerOverride === "mor") return period.payerOverride;
  if (settings.payerMode === "mor") return "mor";
  if (settings.payerMode === "alternate_nils") return period.index % 2 === 0 ? "nils" : "mor";
  if (settings.payerMode === "alternate_mor") return period.index % 2 === 0 ? "mor" : "nils";
  return "nils";
}

export function payerName(payer) {
  return payer === "mor" ? "Mamma" : "Nils";
}

export function occurrenceLabel(item, items, chores = []) {
  const key = item.title.trim().toLowerCase();
  const same = items.filter((other) => other.title.trim().toLowerCase() === key);
  if (same.length < 2) return item.title;
  const rank = (entry) => {
    if (Number.isFinite(entry.position)) return entry.position;
    const chore = chores.find((candidate) => candidate.id === entry.choreId);
    if (chore && Number.isFinite(chore.position)) return chore.position;
    return entry.sortOrder ?? 0;
  };
  const ordered = same.slice().sort((a, b) => rank(a) - rank(b) || String(a.id).localeCompare(String(b.id)));
  const index = ordered.findIndex((other) => other.id === item.id) + 1;
  return `${item.title} (${index}/${ordered.length})`;
}

export function groupsOf(chores) {
  const map = new Map();
  for (const chore of chores) {
    if (!chore.active || chore.egetOmrade) continue;
    const name = String(chore.choiceGroup || "").trim();
    if (!name) continue;
    if (!map.has(name)) map.set(name, { name, pick: 1, chores: [] });
    const group = map.get(name);
    group.chores.push(chore);
    if (chore.choicePick) group.pick = clampInt(chore.choicePick, 1, 20, 1);
  }
  return [...map.values()].map((group) => ({
    ...group,
    pick: Math.min(group.pick, group.chores.length),
    chores: group.chores.slice().sort((a, b) => a.position - b.position),
  }));
}

export function fixedChores(chores) {
  return chores
    .filter((chore) => chore.active && (chore.egetOmrade || !String(chore.choiceGroup || "").trim()))
    .slice()
    .sort((a, b) => a.position - b.position);
}

function emptyPeriod(meta) {
  return {
    id: meta.id,
    start: meta.start,
    end: meta.end,
    index: meta.index,
    payerOverride: null,
    bonusAwarded: false,
    feedback: null,
    picks: {},
    requirements: { fixedIds: [], groups: [] },
    requirementsFrozen: false,
    menuCreated: false,
    closed: false,
  };
}

function instanceId(periodId, choreId) {
  return `i-${periodId}-${choreId}`;
}

function snapshotFromChore(chore, periodId) {
  return {
    id: instanceId(periodId, chore.id),
    periodId,
    choreId: chore.id,
    originPeriodId: periodId,
    title: chore.title,
    amountKr: chore.amountKr,
    doneCriteria: [...(chore.doneCriteria || [])],
    criteriaDone: [],
    instructions: chore.instructions || "",
    instructionImage: chore.instructionImage || null,
    egetOmrade: !!chore.egetOmrade,
    choiceGroup: chore.egetOmrade ? null : String(chore.choiceGroup || "").trim() || null,
    sortOrder: chore.position,
    status: "open",
    checked: false,
    submittedOn: null,
    reviewNote: null,
  };
}

function syncRequirements(state, period, today) {
  if (period.requirementsFrozen || period.closed) {
    period.requirementsFrozen = true;
    return;
  }
  const ended = today > period.end;
  if (ended && period.menuCreated && period.requirements) {
    period.requirementsFrozen = true;
    return;
  }
  const groups = groupsOf(state.chores);
  period.requirements = {
    fixedIds: fixedChores(state.chores).map((chore) => chore.id),
    groups: groups.map((group) => ({ name: group.name, pick: group.pick })),
  };
  if (ended) period.requirementsFrozen = true;
}

function ensureInstances(state, period) {
  const existing = (choreId) =>
    state.instances.some((item) => item.periodId === period.id && item.choreId === choreId);

  for (const chore of fixedChores(state.chores)) {
    if (existing(chore.id)) continue;
    state.instances.push(snapshotFromChore(chore, period.id));
  }

  const groups = groupsOf(state.chores);
  for (const group of groups) {
    const picks = period.picks[group.name] || [];
    for (const choreId of picks) {
      const chore = group.chores.find((item) => item.id === choreId);
      if (!chore || existing(chore.id)) continue;
      const instance = snapshotFromChore(chore, period.id);
      instance.choiceGroup = group.name;
      state.instances.push(instance);
    }
  }
}

function forfeitOpen(state, period) {
  for (const instance of state.instances) {
    if (instance.periodId !== period.id || instance.status !== "open") continue;
    instance.status = "missed";
    instance.checked = false;
    instance.criteriaDone = [];
  }
  period.closed = true;
  period.requirementsFrozen = true;
}

export function materialize(state, today) {
  state.settings = normalizeSettings(state.settings);
  const settings = state.settings;
  for (const meta of periodsThrough(today, settings)) {
    if (!state.periods[meta.id]) state.periods[meta.id] = emptyPeriod(meta);
    else {
      state.periods[meta.id].start = meta.start;
      state.periods[meta.id].end = meta.end;
      state.periods[meta.id].index = meta.index;
    }
  }
  for (const meta of periodsThrough(today, settings)) {
    if (meta.start > today) continue;
    const period = state.periods[meta.id];
    const openNow = period.start <= today && period.end >= today;
    if (!period.requirementsFrozen) syncRequirements(state, period, today);
    if (!period.closed && (!period.menuCreated || openNow)) {
      ensureInstances(state, period);
      period.menuCreated = true;
    }
    if (today > period.end) forfeitOpen(state, period);
    if (periodQualifies(state, period)) period.requirementsFrozen = true;
  }
  return state;
}

export function periodQualifies(state, period) {
  if (!period?.requirements) return false;
  const own = state.instances.filter((item) => item.originPeriodId === period.id);
  const fixedOk = period.requirements.fixedIds.every((choreId) =>
    state.instances.some(
      (item) =>
        item.periodId === period.id &&
        item.choreId === choreId &&
        item.status === "approved" &&
        item.submittedOn &&
        item.submittedOn <= period.end,
    ),
  );
  if (!fixedOk) return false;
  for (const group of period.requirements.groups) {
    const picked = own.filter((item) => item.choiceGroup === group.name);
    if (picked.length < group.pick) return false;
    if (!picked.every((item) => item.status === "approved" && item.submittedOn && item.submittedOn <= period.end)) {
      return false;
    }
  }
  if (own.length === 0 && period.requirements.fixedIds.length === 0) return false;
  return own.every((item) => item.status === "approved" && item.submittedOn && item.submittedOn <= period.end);
}

function addressedInTime(item, period) {
  return item.status === "approved" || (item.status === "pending" && item.submittedOn && item.submittedOn <= period.end);
}

function waitingOnApproval(state, period) {
  const own = state.instances.filter((item) => item.originPeriodId === period.id);
  if (state.instances.some((item) => item.periodId === period.id && item.status === "missed")) return false;
  if (!own.length && !(period.requirements?.fixedIds || []).length) return false;
  if (!own.every((item) => addressedInTime(item, period))) return false;
  const fixedOk = (period.requirements?.fixedIds || []).every((choreId) =>
    state.instances.some((item) => item.periodId === period.id && item.choreId === choreId && addressedInTime(item, period)),
  );
  if (!fixedOk) return false;
  for (const group of period.requirements?.groups || []) {
    const picked = own.filter((item) => item.choiceGroup === group.name);
    if (picked.length < group.pick || !picked.every((item) => addressedInTime(item, period))) return false;
  }
  return own.some((item) => item.status === "pending");
}

export function streakInfo(state, today) {
  const periods = Object.values(state.periods).sort((a, b) => a.start.localeCompare(b.start));
  let streak = 0;
  let completedWeeks = 0;
  let pendingWouldQualify = false;
  for (const period of periods) {
    if (period.start > today) continue;
    const qualifies = periodQualifies(state, period);
    if (qualifies) {
      streak += 1;
      completedWeeks += 1;
      continue;
    }
    if (waitingOnApproval(state, period)) {
      pendingWouldQualify = true;
      continue;
    }
    if (period.end < today || period.closed) streak = 0;
  }
  return { streak, completedWeeks, pendingWouldQualify };
}

export function birdProgress(completedWeeks) {
  let current = BIRD_UNLOCKS[0];
  let next = null;
  for (const unlock of BIRD_UNLOCKS) {
    if (completedWeeks >= unlock.at) current = unlock;
    else {
      next = unlock;
      break;
    }
  }
  return {
    current,
    next,
    done: completedWeeks,
    remaining: next ? next.at - completedWeeks : 0,
  };
}

export function coinCount(earned) {
  if (earned <= 0) return 0;
  return Math.min(12, Math.max(1, Math.round(earned / 100)));
}

function findInstance(state, id) {
  return state.instances.find((item) => item.id === id) || null;
}

export function toggleInstance(state, id) {
  const instance = findInstance(state, id);
  if (!instance || instance.status !== "open") return state;
  instance.checked = !instance.checked;
  instance.criteriaDone = instance.checked ? [...instance.doneCriteria] : [];
  if (instance.checked) instance.reviewNote = null;
  return state;
}

export function toggleCriterion(state, id, criterion) {
  const instance = findInstance(state, id);
  if (!instance || instance.status !== "open") return state;
  if (!instance.doneCriteria.includes(criterion)) return state;
  if (instance.criteriaDone.includes(criterion)) {
    instance.criteriaDone = instance.criteriaDone.filter((item) => item !== criterion);
  } else {
    instance.criteriaDone = [...instance.criteriaDone, criterion];
  }
  instance.checked = instance.doneCriteria.every((item) => instance.criteriaDone.includes(item));
  return state;
}

export function reorderInstances(state, periodId, id, direction) {
  const list = state.instances
    .filter((item) => item.periodId === periodId && item.status === "open")
    .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "nb"));
  const index = list.findIndex((item) => item.id === id);
  const swap = index + direction;
  if (index < 0 || swap < 0 || swap >= list.length) return state;
  const current = list[index].sortOrder;
  list[index].sortOrder = list[swap].sortOrder;
  list[swap].sortOrder = current;
  if (list[index].sortOrder === list[swap].sortOrder) {
    list[index].sortOrder += direction;
  }
  return state;
}

export function pickChore(state, periodId, choreId) {
  const period = state.periods[periodId];
  const chore = state.chores.find((item) => item.id === choreId && item.active);
  if (!period || !chore) return { ok: false, message: "Oppgaven finnes ikke." };
  const groupName = String(chore.choiceGroup || "").trim();
  const group = groupsOf(state.chores).find((item) => item.name === groupName);
  if (!group) return { ok: false, message: "Oppgaven er ikke et valg." };
  if (period.closed) return { ok: false, message: "Uken er stengt." };
  if (state.instances.some((item) => item.periodId === periodId && item.choreId === choreId)) {
    return { ok: false, message: "Den er allerede valgt." };
  }
  const picks = new Set(period.picks[groupName] || []);
  if (picks.size >= group.pick) return { ok: false, message: `Du kan velge ${group.pick}.` };
  picks.add(choreId);
  period.picks[groupName] = [...picks];
  const instance = snapshotFromChore(chore, periodId);
  instance.choiceGroup = groupName;
  state.instances.push(instance);
  return { ok: true };
}

export function unpickChore(state, periodId, choreId) {
  const period = state.periods[periodId];
  if (!period) return state;
  const instance = state.instances.find(
    (item) => item.periodId === periodId && item.choreId === choreId && item.status === "open" && !item.checked,
  );
  if (!instance) return state;
  state.instances = state.instances.filter((item) => item.id !== instance.id);
  for (const [groupName, picks] of Object.entries(period.picks)) {
    period.picks[groupName] = picks.filter((id) => id !== choreId);
  }
  return state;
}

export function submitWeek(state, periodId, today) {
  const period = state.periods[periodId];
  if (!period) return { ok: false, message: "Uken finnes ikke." };
  if (today < period.start) return { ok: false, message: "Uken har ikke startet ennå." };
  if (today > period.end) return { ok: false, message: "Uken er over. Neste uke starter med en ny liste." };
  if (period.closed) return { ok: false, message: "Uken er allerede sendt inn." };
  const chosen = state.instances.filter((item) => item.periodId === periodId && item.status === "open" && item.checked);
  if (!chosen.length) return { ok: false, message: "Huk av det du har gjort først." };
  for (const instance of chosen) {
    if (instance.doneCriteria.length && !instance.doneCriteria.every((item) => instance.criteriaDone.includes(item))) {
      return { ok: false, message: `Sjekk alle punktene på «${instance.title}».` };
    }
  }
  const missed = [];
  for (const instance of state.instances) {
    if (instance.periodId !== periodId || instance.status !== "open") continue;
    if (instance.checked) {
      instance.status = "pending";
      instance.submittedOn = today;
      instance.reviewNote = null;
    } else {
      instance.status = "missed";
      instance.criteriaDone = [];
      missed.push(instance);
    }
  }
  period.closed = true;
  period.requirementsFrozen = true;
  return { ok: true, instances: chosen, missed };
}

function payoutId(periodId, instances) {
  const key = instances
    .map((item) => item.id)
    .sort()
    .join("|");
  let hash = 0;
  for (const char of key) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
  return `pay-${periodId}-${(hash >>> 0).toString(36)}`;
}

export function approvePending(state, periodId, today, nowIso = new Date().toISOString()) {
  const period = state.periods[periodId];
  if (!period) return { ok: false, message: "Uken finnes ikke." };
  const pending = state.instances.filter((item) => item.periodId === periodId && item.status === "pending");
  if (!pending.length) return { ok: false, message: "Ingenting venter." };
  let choreKr = 0;
  const detail = [];
  for (const instance of pending) {
    instance.status = "approved";
    instance.reviewNote = null;
    choreKr += instance.amountKr;
    const weekItems = state.instances.filter((item) => item.periodId === periodId);
    detail.push({ title: occurrenceLabel(instance, weekItems, state.chores), amountKr: instance.amountKr });
  }
  const approvedCount = state.instances.filter((item) => item.periodId === periodId && item.status === "approved").length;
  let bonusKr = 0;
  if (
    !period.bonusAwarded &&
    state.settings.bonusChores > 0 &&
    state.settings.bonusAmount > 0 &&
    approvedCount >= state.settings.bonusChores
  ) {
    period.bonusAwarded = true;
    bonusKr = state.settings.bonusAmount;
  }
  const payout = {
    id: payoutId(periodId, pending),
    periodId,
    amountKr: choreKr + bonusKr,
    bonusKr,
    choreKr,
    payer: payerFor(period, state.settings),
    detail,
    paid: false,
    paidAt: null,
    createdAt: nowIso,
  };
  if (!state.payouts.some((item) => item.id === payout.id)) state.payouts.push(payout);
  period.feedback = null;
  return { ok: true, payout, today };
}

export function sendBack(state, periodId, ids, note, today) {
  const period = state.periods[periodId];
  const text = String(note || "").trim();
  if (!period) return { ok: false, message: "Uken finnes ikke." };
  if (!text) return { ok: false, message: "Skriv én konkret beskjed." };
  if (!ids?.length) return { ok: false, message: "Velg oppgaven som må gjøres på nytt." };
  const weekOver = Boolean(today && today > period.end);
  const touched = [];
  for (const id of ids) {
    const instance = state.instances.find((item) => item.id === id && item.periodId === periodId && item.status === "pending");
    if (!instance) continue;
    instance.checked = false;
    instance.criteriaDone = [];
    instance.submittedOn = null;
    instance.reviewNote = text;
    instance.status = weekOver ? "missed" : "open";
    touched.push(instance);
  }
  if (!touched.length) return { ok: false, message: "Fant ingen oppgaver å sende tilbake." };
  period.feedback = text;
  period.closed = weekOver ? true : false;
  if (weekOver) {
    return { ok: true, missed: true, instances: touched, note: text };
  }
  return { ok: true, instances: touched, note: text };
}

export function markPaid(state, payoutId, nowIso = new Date().toISOString()) {
  const payout = state.payouts.find((item) => item.id === payoutId);
  if (!payout) return { ok: false, message: "Fant ikke beløpet." };
  if (payout.paid) return { ok: true, payout };
  payout.paid = true;
  payout.paidAt = nowIso;
  return { ok: true, payout };
}

function applyChoreToOpen(state, chore) {
  for (const instance of state.instances) {
    if (instance.choreId !== chore.id || instance.status !== "open") continue;
    instance.title = chore.title;
    instance.amountKr = chore.amountKr;
    instance.instructions = chore.instructions || "";
    instance.instructionImage = chore.instructionImage || null;
    instance.egetOmrade = !!chore.egetOmrade;
    instance.choiceGroup = chore.egetOmrade ? null : String(chore.choiceGroup || "").trim() || null;
    const previous = new Set(instance.criteriaDone);
    instance.doneCriteria = [...(chore.doneCriteria || [])];
    instance.criteriaDone = instance.doneCriteria.filter((item) => previous.has(item));
    instance.checked =
      instance.doneCriteria.length > 0
        ? instance.doneCriteria.every((item) => instance.criteriaDone.includes(item))
        : instance.checked;
  }
}

export function parseAmountKr(value) {
  const text = String(value ?? "").trim().replace(/\s+/g, "").replace(/kr$/i, "");
  if (!/^\d+$/.test(text)) return null;
  const number = Number(text);
  if (!Number.isFinite(number) || number > 10000) return null;
  return number;
}

export function upsertChore(state, input) {
  const title = String(input.title || "").trim();
  if (!title) return { ok: false, message: "Oppgaven trenger et navn." };
  const amountKr = parseAmountKr(input.amountKr);
  if (amountKr == null) return { ok: false, message: "Skriv beløpet som et helt tall, for eksempel 80." };
  const chore = {
    id: input.id || `c-${Date.now().toString(36)}`,
    title,
    amountKr,
    position: Number.isFinite(Number(input.position)) ? Number(input.position) : state.chores.length,
    active: input.active !== false,
    doneCriteria: (input.doneCriteria || []).map((item) => String(item).trim()).filter(Boolean).slice(0, 8),
    instructions: String(input.instructions || "").trim(),
    instructionImage: input.instructionImage || null,
    egetOmrade: !!input.egetOmrade,
    choiceGroup: input.egetOmrade ? null : String(input.choiceGroup || "").trim() || null,
    choicePick: input.egetOmrade || !String(input.choiceGroup || "").trim() ? null : clampInt(input.choicePick, 1, 20, 1),
  };
  const index = state.chores.findIndex((item) => item.id === chore.id);
  if (index >= 0) state.chores[index] = chore;
  else state.chores.push(chore);
  applyChoreToOpen(state, chore);
  rememberPick(state, chore);
  normalizePositions(state.chores);
  return { ok: true, chore };
}

function normalizePositions(items) {
  items
    .slice()
    .sort((a, b) => a.position - b.position || String(a.title).localeCompare(String(b.title), "nb") || String(a.id).localeCompare(String(b.id)))
    .forEach((item, index) => {
      item.position = index;
    });
}

function rememberPick(state, chore) {
  const name = chore.egetOmrade ? null : String(chore.choiceGroup || "").trim() || null;
  for (const period of Object.values(state.periods)) {
    if (period.closed || period.requirementsFrozen) continue;
    for (const [groupName, picks] of Object.entries(period.picks || {})) {
      period.picks[groupName] = picks.filter((id) => id !== chore.id);
    }
    const openHere = state.instances.some((item) => item.periodId === period.id && item.choreId === chore.id && item.status === "open");
    if (name && openHere) {
      const picks = new Set(period.picks[name] || []);
      picks.add(chore.id);
      period.picks[name] = [...picks];
    }
  }
}

export function duplicateChore(state, id) {
  const source = state.chores.find((chore) => chore.id === id);
  if (!source) return { ok: false, message: "Fant ikke oppgaven." };
  const copy = {
    ...source,
    id: `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    doneCriteria: [...(source.doneCriteria || [])],
    position: source.position + 1,
  };
  for (const chore of state.chores) {
    if (chore.id !== source.id && chore.position >= copy.position) chore.position += 1;
  }
  state.chores.push(copy);
  normalizePositions(state.chores);
  return { ok: true, chore: copy };
}

export function deleteChore(state, id) {
  state.chores = state.chores.filter((item) => item.id !== id);
  state.instances = state.instances.filter((item) => item.choreId !== id || item.status !== "open");
  for (const period of Object.values(state.periods)) {
    for (const [groupName, picks] of Object.entries(period.picks || {})) {
      period.picks[groupName] = picks.filter((choreId) => choreId !== id);
    }
  }
  normalizePositions(state.chores);
  return state;
}

export function reorderChore(state, id, direction) {
  const list = state.chores.slice().sort((a, b) => a.position - b.position);
  const index = list.findIndex((item) => item.id === id);
  const swap = index + direction;
  if (index < 0 || swap < 0 || swap >= list.length) return state;
  const current = list[index].position;
  list[index].position = list[swap].position;
  list[swap].position = current;
  if (list[index].position === list[swap].position) list[index].position += direction;
  normalizePositions(state.chores);
  for (const chore of state.chores) {
    for (const instance of state.instances) {
      if (instance.choreId === chore.id && instance.status === "open") {
        instance.sortOrder = chore.position;
      }
    }
  }
  return state;
}

export function upsertDuty(state, input) {
  const title = String(input.title || "").trim();
  if (!title) return { ok: false, message: "Plikten trenger et navn." };
  const duty = {
    id: input.id || `d-${Date.now().toString(36)}`,
    title,
    position: Number.isFinite(Number(input.position)) ? Number(input.position) : state.duties.length,
    active: input.active !== false,
  };
  const index = state.duties.findIndex((item) => item.id === duty.id);
  if (index >= 0) state.duties[index] = duty;
  else state.duties.push(duty);
  normalizePositions(state.duties);
  return { ok: true, duty };
}

export function deleteDuty(state, id) {
  state.duties = state.duties.filter((item) => item.id !== id);
  normalizePositions(state.duties);
  return state;
}

export function reorderDuty(state, id, direction) {
  const list = state.duties.slice().sort((a, b) => a.position - b.position);
  const index = list.findIndex((item) => item.id === id);
  const swap = index + direction;
  if (index < 0 || swap < 0 || swap >= list.length) return state;
  const current = list[index].position;
  list[index].position = list[swap].position;
  list[swap].position = current;
  if (list[index].position === list[swap].position) list[index].position += direction;
  normalizePositions(state.duties);
  return state;
}

export function toggleDuty(state, dutyId, today) {
  if (!state.dutyChecks[today]) state.dutyChecks[today] = {};
  state.dutyChecks[today][dutyId] = !state.dutyChecks[today][dutyId];
  return state;
}

export function updateSettings(state, patch) {
  state.settings = normalizeSettings({ ...state.settings, ...patch });
  return state;
}

export function setFuglReminder(state, weekday, hour) {
  state.settings = normalizeSettings({
    ...state.settings,
    fuglReminderWeekday: weekday,
    fuglReminderHour: hour,
  });
  return state;
}

export function setPayerOverride(state, periodId, payer) {
  const period = state.periods[periodId];
  if (!period) return state;
  period.payerOverride = payer === "nils" || payer === "mor" ? payer : null;
  return state;
}

export function stats(state) {
  const earned = state.payouts.reduce((sum, item) => sum + item.amountKr, 0);
  const paid = state.payouts.filter((item) => item.paid).reduce((sum, item) => sum + item.amountKr, 0);
  const pendingKr = state.instances
    .filter((item) => item.status === "pending")
    .reduce((sum, item) => sum + item.amountKr, 0);
  return {
    earned,
    paid,
    unpaid: earned - paid,
    pendingKr,
  };
}

export function bonusProgress(state, period) {
  if (!period) return { have: 0, need: state.settings.bonusChores, amount: state.settings.bonusAmount, awarded: false };
  const have = state.instances.filter((item) => item.periodId === period.id && item.status === "approved").length;
  return {
    have,
    need: state.settings.bonusChores,
    amount: state.settings.bonusAmount,
    awarded: !!period.bonusAwarded,
  };
}

export function periodSummaries(state, today) {
  return Object.values(state.periods)
    .filter((period) => period.start <= today || state.instances.some((item) => item.periodId === period.id))
    .sort((a, b) => b.start.localeCompare(a.start))
    .map((period) => {
      const instances = state.instances.filter((item) => item.periodId === period.id);
      const qualifies = periodQualifies(state, period);
      let status = "pagar";
      if (period.start > today) status = "kommer";
      else if (qualifies) status = "fullfort";
      else if (instances.some((item) => item.status === "pending")) status = "venter";
      else if (period.closed || today > period.end) {
        status = instances.some((item) => item.status === "approved") ? "delvis" : "ikke-fullfort";
      }
      return { period, instances, qualifies, status };
    });
}

export function effectiveReminder(settings) {
  return {
    weekday: settings.fuglReminderWeekday == null ? settings.reminderWeekday : settings.fuglReminderWeekday,
    hour: settings.fuglReminderHour == null ? settings.reminderHour : settings.fuglReminderHour,
  };
}

// GitHub kan starte oppdraget sent eller hoppe over en kjøring.
// Derfor sendes påminnelsen fra valgt time og inntil to timer etter, men aldri etter midnatt.
export const REMINDER_WINDOW_HOURS = 3;

export function reminderPlan(state, today, hour, weekday, force = false) {
  const settings = state.settings;
  const when = effectiveReminder(settings);
  const period = periodForDate(today, settings);
  if (!period) return { send: false, reason: "ikke-hos-nils" };
  if (!force && state.reminderLog.includes(today)) return { send: false, reason: "allerede-sendt" };
  const late = hour - when.hour;
  const inWindow = weekday === when.weekday && late >= 0 && late < REMINDER_WINDOW_HOURS;
  if (!force && !inWindow) return { send: false, reason: "feil-tid" };
  const open = state.instances.filter((item) => item.periodId === period.id && item.status === "open");
  if (!open.length) return { send: false, reason: "ingen-apne" };
  const topics = [settings.ntfyFugl, settings.ntfyNils, settings.ntfyMor].filter(Boolean);
  return {
    send: topics.length > 0,
    reason: topics.length ? "klar" : "ingen-emne",
    openCount: open.length,
    topics,
    title: "En liten påminnelse",
    body:
      open.length === 1
        ? "Hei Fugl! Du har fortsatt 1 oppgave denne uken. Du rekker det."
        : `Hei Fugl! Du har fortsatt ${open.length} oppgaver denne uken. Du rekker det.`,
  };
}

export function markReminded(state, today) {
  if (!state.reminderLog.includes(today)) state.reminderLog.push(today);
  return state;
}

export function instanceSort(a, b) {
  return a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, "nb");
}

export function safeImage(src) {
  if (!src) return null;
  if (/^data:image\/(jpeg|png|webp);base64,[a-z0-9+/=\s]+$/i.test(src)) return src;
  if (/^https:\/\/[^\s]+$/i.test(src)) return src;
  return null;
}

export function isAppleTouch(userAgent = "", maxTouchPoints = 0) {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

export function installOffer({ standalone = false, canPrompt = false, apple = false } = {}) {
  if (standalone) return "none";
  if (canPrompt) return "prompt";
  if (apple) return "apple";
  return "none";
}
