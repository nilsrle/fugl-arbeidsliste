/**
 * Ren domenelogikk for KryssAv.
 * Ingen DOM, nettverk eller lagring — den kan kjøres i nettleser og i tester.
 *
 * Begreper:
 * - Periode: en uke Fugl er hos Mamma og Nils, fra anker-fredag til og med fredagen etter.
 * - Oppgavekatalog: det foreldrene redigerer. Gjelder åpne oppgaver og fremtidige uker.
 * - Instans: en konkret oppgave i en bestemt uke, med eget beløp og status.
 * - Uken stenges når Fugl trykker «Fullfør uke», eller når perioden er over.
 *   Uferdige oppgaver gir ingen penger og flyttes ikke til neste uke.
 */

// Det som gjelder hele familien. Samværsplan, bonus, betaler og barnets emne ligger på hvert barn.
// autoSubmit: ved ukeslutt sendes det som er huket av, inn av seg selv. Av som standard.
export const DEFAULT_SETTINGS = {
  reminderWeekday: 2,
  reminderHour: 18,
  autoSubmit: false,
};

// De voksne i familien: de som betaler og får varsler. Mamma og Nils er standard, også i prøvemodus.
// Id-en står i barnets betaler (payerMode), i ukens payerOverride og i utbetalingens payer.
export const DEFAULT_ADULTS = [
  { id: "nils", name: "Nils", ntfyTopic: "", position: 0 },
  { id: "mor", name: "Mamma", ntfyTopic: "", position: 1 },
];

// Navnet på hjemmet, som i «Fugl er hos Mamma og Nils denne uken».
export const DEFAULT_FAMILY_NAME = "Mamma og Nils";
export const MAX_ADULTS = 6;

// Grenser mot misbruk (SEC-08). Antallene er de samme som i guard_family_size i supabase/schema.sql.
// Databasen har romsligere grenser for lengden, så en rad som allerede er lagret, ikke stopper.
export const LIMITS = {
  children: 12,
  chores: 200,
  duties: 50,
  accounts: 30,
  titleChars: 80,
  childNameChars: 40,
  instructionsChars: 2000,
  criteria: 8,
  criterionChars: 120,
  groupChars: 40,
  accountNameChars: 80,
};

const ADULT_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const PAYER_MODE = /^(alternate_)?[a-z0-9][a-z0-9-]{0,39}$/;
const ALTERNATE = "alternate_";

// Første barn. Fugl er kallenavnet, og id-en «fugl» brukes i databasen og i ukenes id-er. Første uke
// starter den dagen tilstanden lages (blankState), med én uke om gangen, som en ny familie i
// databasen (create_family). Før 1.19.0 var det en fast dato og annenhver uke (DEMO-01).
export const DEFAULT_CHILD = {
  id: "fugl",
  name: "Fugl",
  position: 0,
  anchorDate: null,
  cycleDays: 7,
  stayDays: 6,
  bonusAmount: 50,
  bonusChores: 3,
  payerMode: "nils",
  reminderWeekday: null,
  reminderHour: null,
  ntfyTopic: "",
};

// Ikonene en forelder kan velge for en oppgave. Uten valg gjetter appen fra navnet (guessIcon).
export const CHORE_ICONS = [
  "🛁", "🚽", "🧹", "🧽", "🍽️", "🍳", "👕", "🧺", "🛏️", "🗑️", "👟", "🎒",
  "🐕", "🐈", "🪴", "🪟", "🚗", "🛒", "📚", "🧸", "🍂", "❄️", "🔧", "⭐",
];
export const MISSION_ICON = "💡";
const DEFAULT_ICON = "⭐";

// Første treff vinner, så de mest presise ordene står først.
const ICON_WORDS = [
  [/oppvask|tallerk|dekk(e)? på|bordet/i, "🍽️"],
  [/toalett|(^|[^a-zæøå])do([^a-zæøå]|$)|dass/i, "🚽"],
  [/bad|dusj|badekar/i, "🛁"],
  [/støvsug|feie|kost/i, "🧹"],
  [/middag|lag(e)? mat|frokost|lunsj|bake|koke/i, "🍳"],
  [/klesvask|vaskemaskin|tørk(e)? klær|henge opp/i, "🧺"],
  [/klær|brett|sokk/i, "👕"],
  [/søppel|søpla|resirk|pant/i, "🗑️"],
  [/sekk|skole|lekse/i, "📚"],
  [/sko|gang|entré/i, "👟"],
  [/seng|rommet|soverom/i, "🛏️"],
  [/hund|luft/i, "🐕"],
  [/katt|kattesand|dyr|fisk|kanin/i, "🐈"],
  [/plante|blomst|vann(e)? /i, "🪴"],
  [/vindu/i, "🪟"],
  [/bil/i, "🚗"],
  [/handle|butikk/i, "🛒"],
  [/leke|lego/i, "🧸"],
  [/løv|hage|plen|gress|rake/i, "🍂"],
  [/snø|måke/i, "❄️"],
  [/fiks|repar|skru|mal(e)? /i, "🔧"],
  [/vask|tørk(e)? støv|rydd|kjøkken|benk/i, "🧽"],
];

export function guessIcon(title) {
  const text = String(title || "");
  const hit = ICON_WORDS.find(([pattern]) => pattern.test(text));
  return hit ? hit[1] : DEFAULT_ICON;
}

export function choreIcon(chore) {
  return CHORE_ICONS.includes(chore?.icon) ? chore.icon : guessIcon(chore?.title);
}

// Ikonet til en oppgave i en uke. Det følger oppgaven i listen, så en forelder kan bytte det senere.
export function instanceIcon(state, item) {
  if (item.missionId) return MISSION_ICON;
  const chore = (state.chores || []).find((other) => other.id === item.choreId);
  return chore ? choreIcon(chore) : guessIcon(item.title);
}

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
    instructions: "Spør en voksen hva du kan hjelpe med. Gjør det, og rydd det du har brukt.",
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

export function blankState(today = osloToday()) {
  return {
    seeded: true,
    familyId: null,
    familyName: DEFAULT_FAMILY_NAME,
    adults: DEFAULT_ADULTS.map((adult) => ({ ...adult })),
    settings: { ...DEFAULT_SETTINGS },
    children: [{ ...DEFAULT_CHILD, anchorDate: today }],
    chores: SEED_CHORES.map((chore) => ({ ...chore, childId: DEFAULT_CHILD.id, icon: null, doneCriteria: [...chore.doneCriteria] })),
    duties: [],
    periods: {},
    instances: [],
    payouts: [],
    dutyChecks: {},
    reminderLog: [],
    allowedEmails: [],
    missions: [],
    goals: [],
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

// Å lage et Intl-format er dyrt, mye dyrere enn å bruke det. Før 1.20.0 ble det laget et nytt for hvert
// beløp og hver dato, og det var mesteparten av tiden det tok å tegne Penger, Uker og Godkjenn (PERF-10).
// Formatene lages første gang de trengs, og brukes om igjen.
const formats = new Map();
function format(key, make) {
  if (!formats.has(key)) formats.set(key, make());
  return formats.get(key);
}

export function osloToday(now = new Date()) {
  return format("day", () => new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })).format(now);
}

export function osloHour(now = new Date()) {
  const value = format("hour", () => new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    hourCycle: "h23",
  })).format(now);
  return Number(value);
}

// Et tidspunkt i norsk tid, for eksempel «5. desember kl. 14.08». Tom når verdien ikke er et tidspunkt.
export function formatMoment(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const time = format("time", () => new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Oslo",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })).format(date).replace(":", ".");
  return `${formatShortDate(osloToday(date))} kl. ${time}`;
}

export function formatKr(amount) {
  const value = Math.round(Number(amount) || 0);
  return `${format("kr", () => new Intl.NumberFormat("nb-NO")).format(value)} kr`;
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
  return {
    reminderWeekday: clampInt(input.reminderWeekday ?? DEFAULT_SETTINGS.reminderWeekday, 0, 6, 2),
    reminderHour: clampInt(input.reminderHour ?? DEFAULT_SETTINGS.reminderHour, 0, 23, 18),
    autoSubmit: input.autoSubmit === true,
  };
}

export function normalizeAdult(input = {}, index = 0) {
  const id = String(input.id || "").trim();
  return {
    id: ADULT_ID.test(id) ? id : `v-${index + 1}`,
    name: String(input.name || "").trim().slice(0, 40) || "Voksen",
    ntfyTopic: String(input.ntfyTopic || "").trim(),
    position: Number.isFinite(Number(input.position)) ? Number(input.position) : index,
  };
}

// De voksne i rekkefølge. Uten liste (eldre lagring) gjelder Mamma og Nils.
export function adultsOf(state) {
  const list = Array.isArray(state?.adults) ? state.adults : DEFAULT_ADULTS;
  return list.slice().sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
}

export function adultById(state, id) {
  return adultsOf(state).find((adult) => adult.id === id) || null;
}

export function adultTopics(state) {
  return adultsOf(state).map((adult) => adult.ntfyTopic).filter(Boolean);
}

// «hos …» i tekstene. En familie uten navn er «familien».
export function homeName(state) {
  return String(state?.familyName || "").trim() || "familien";
}

function optionalInt(value, min, max, fallback) {
  if (value == null || value === "") return null;
  return clampInt(value, min, max, fallback);
}

// Valgene for hvem som betaler: én voksen hver uke, eller etter tur med en av dem først.
export function payerModes(adults = DEFAULT_ADULTS) {
  const fixed = adults.map((adult) => ({ value: adult.id, label: `Alltid ${adult.name}` }));
  if (adults.length < 2) return fixed;
  const turn = adults.length === 2 ? "Annenhver" : "Etter tur";
  return [...fixed, ...adults.map((adult) => ({ value: `${ALTERNATE}${adult.id}`, label: `${turn}, ${adult.name} først` }))];
}

export function normalizeChild(input = {}, position = 0) {
  const child = { ...DEFAULT_CHILD, ...input };
  const cycleDays = clampInt(child.cycleDays, 2, 60, DEFAULT_CHILD.cycleDays);
  return {
    id: String(child.id || "").trim() || DEFAULT_CHILD.id,
    name: String(child.name || "").trim().slice(0, 40) || "Barn",
    position: Number.isFinite(Number(input.position)) ? Number(input.position) : position,
    anchorDate: /^\d{4}-\d{2}-\d{2}$/.test(child.anchorDate || "") ? child.anchorDate : osloToday(),
    cycleDays,
    stayDays: clampInt(child.stayDays, 0, cycleDays - 1, DEFAULT_CHILD.stayDays),
    bonusAmount: clampInt(child.bonusAmount, 0, 10000, DEFAULT_CHILD.bonusAmount),
    bonusChores: clampInt(child.bonusChores, 0, 50, DEFAULT_CHILD.bonusChores),
    payerMode: PAYER_MODE.test(String(child.payerMode || "")) ? child.payerMode : DEFAULT_CHILD.payerMode,
    reminderWeekday: optionalInt(child.reminderWeekday, 0, 6, 2),
    reminderHour: optionalInt(child.reminderHour, 0, 23, 18),
    ntfyTopic: String(child.ntfyTopic || "").trim(),
  };
}

// Data fra før det fantes flere barn: alt blir det første barnets, og ukene får barnet i id-en.
// Samme flytting gjør supabase/schema.sql i databasen.
export function upgradeLegacyState(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw.children)) return raw;
  const old = raw.settings || {};
  const child = normalizeChild({
    anchorDate: old.anchorDate,
    cycleDays: old.cycleDays,
    stayDays: old.stayDays,
    bonusAmount: old.bonusAmount,
    bonusChores: old.bonusChores,
    payerMode: old.payerMode,
    reminderWeekday: old.fuglReminderWeekday,
    reminderHour: old.fuglReminderHour,
    ntfyTopic: old.ntfyFugl,
  });
  const id = child.id;
  const rename = (periodId) => (!periodId || String(periodId).startsWith(`${id}_`) ? periodId : periodKey(id, periodId));
  const periods = {};
  for (const period of Object.values(raw.periods || {})) {
    const newId = rename(period.id);
    periods[newId] = { ...period, id: newId, childId: id };
  }
  const dutyChecks = Object.keys(raw.dutyChecks || {}).length ? { [id]: raw.dutyChecks } : {};
  return {
    ...raw,
    settings: { reminderWeekday: old.reminderWeekday, reminderHour: old.reminderHour, ntfyNils: old.ntfyNils, ntfyMor: old.ntfyMor },
    children: [child],
    chores: Array.isArray(raw.chores) ? raw.chores.map((chore) => ({ ...chore, childId: chore.childId ?? id })) : raw.chores,
    duties: Array.isArray(raw.duties) ? raw.duties.map((duty) => ({ ...duty, childId: duty.childId ?? id })) : raw.duties,
    periods,
    instances: (raw.instances || []).map((item) => ({
      ...item,
      periodId: rename(item.periodId),
      originPeriodId: rename(item.originPeriodId),
      childId: id,
      shared: false,
      takenBy: null,
    })),
    payouts: (raw.payouts || []).map((item) => ({ ...item, periodId: rename(item.periodId), childId: id })),
    dutyChecks,
    reminderLog: (raw.reminderLog || []).map((day) => (String(day).includes("|") ? day : reminderKey(id, day))),
    allowedEmails: (raw.allowedEmails || []).map((item) => (item.role === "child" ? { ...item, childId: item.childId ?? id } : item)),
  };
}

export function childrenOf(state) {
  return (state.children || []).slice().sort((a, b) => a.position - b.position || String(a.name).localeCompare(String(b.name), "nb"));
}

export function childById(state, id) {
  return (state.children || []).find((child) => child.id === id) || null;
}

export function childName(state, id) {
  return childById(state, id)?.name || "Barnet";
}

// Oppgaver barnet har: sine egne og de felles.
export function choresFor(state, childId) {
  return state.chores.filter((chore) => !chore.childId || chore.childId === childId);
}

export function dutiesFor(state, childId) {
  return state.duties.filter((duty) => !duty.childId || duty.childId === childId);
}

// Ukens id har barnet foran datoen, så to barn kan ha uke fra samme dag.
// Understrek, ikke kolon: kolon og punktum er reserverte tegn i filtrene til Supabase.
export function periodKey(childId, start) {
  return childId ? `${childId}_${start}` : start;
}

export function periodFromIndex(index, plan) {
  const start = addDays(plan.anchorDate, index * plan.cycleDays);
  return {
    id: periodKey(plan.id, start),
    childId: plan.id || null,
    start,
    end: addDays(start, plan.stayDays),
    index,
  };
}

export function periodIndexForDate(iso, plan) {
  const days = diffDays(plan.anchorDate, iso);
  if (days < 0) return -1;
  return Math.floor(days / plan.cycleDays);
}

export function isHere(iso, plan) {
  const days = diffDays(plan.anchorDate, iso);
  if (days < 0) return false;
  return days % plan.cycleDays <= plan.stayDays;
}

export function periodForDate(iso, plan) {
  if (!isHere(iso, plan)) return null;
  return periodFromIndex(periodIndexForDate(iso, plan), plan);
}

export function nextPeriodStart(iso, plan) {
  if (iso < plan.anchorDate) return plan.anchorDate;
  const current = periodForDate(iso, plan);
  if (current) return addDays(current.start, plan.cycleDays);
  const index = periodIndexForDate(iso, plan);
  return addDays(plan.anchorDate, (index + 1) * plan.cycleDays);
}

export function periodsThrough(iso, plan) {
  if (iso < plan.anchorDate) return [periodFromIndex(0, plan)];
  const last = periodIndexForDate(iso, plan);
  const extra = isHere(iso, plan) ? 1 : 0;
  const periods = [];
  for (let index = 0; index <= last + extra; index += 1) {
    periods.push(periodFromIndex(index, plan));
  }
  return periods;
}

// Hvem som betaler uken. adults er familiens voksne i rekkefølge (adultsOf).
// «alternate_nils» med Nils og Mamma: Nils i uke 0, 2, 4 … og Mamma i uke 1, 3, 5 …
// Med flere voksne går det på rundgang. En voksen som ikke finnes lenger, blir den første.
export function payerFor(period, plan, adults = DEFAULT_ADULTS) {
  const ids = adults.map((adult) => adult.id);
  const known = (id) => !ids.length || ids.includes(id);
  if (period?.payerOverride && known(period.payerOverride)) return period.payerOverride;
  const mode = String(plan?.payerMode || "");
  if (mode.startsWith(ALTERNATE)) {
    const start = mode.slice(ALTERNATE.length);
    if (ids.length < 2) return ids[0] || start;
    const first = Math.max(0, ids.indexOf(start));
    return ids[(first + (period?.index || 0)) % ids.length];
  }
  if (mode && known(mode)) return mode;
  return ids[0] || DEFAULT_CHILD.payerMode;
}

const LEGACY_PAYERS = { nils: "Nils", mor: "Mamma" };

export function payerName(payer, adults = DEFAULT_ADULTS) {
  return adults.find((adult) => adult.id === payer)?.name || LEGACY_PAYERS[payer] || String(payer || "");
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
    if (!map.has(name)) map.set(name, { name, pick: null, chores: [] });
    const group = map.get(name);
    group.chores.push(chore);
    // Som i databasen: står det ulike tall i gruppen, gjelder det minste.
    if (chore.choicePick) group.pick = Math.min(group.pick ?? 20, clampInt(chore.choicePick, 1, 20, 1));
  }
  return [...map.values()].map((group) => ({
    ...group,
    pick: Math.min(group.pick ?? 1, group.chores.length),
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
    childId: meta.childId || null,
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

function snapshotFromChore(chore, period) {
  return {
    id: instanceId(period.id, chore.id),
    periodId: period.id,
    childId: period.childId || null,
    choreId: chore.id,
    missionId: null,
    originPeriodId: period.id,
    shared: !chore.childId,
    takenBy: null,
    title: chore.title,
    amountKr: chore.amountKr,
    doneCriteria: [...(chore.doneCriteria || [])],
    criteriaDone: [],
    instructions: chore.instructions || "",
    // Bildet ligger bare på oppgaven i katalogen, og uken viser det derfra (PERF-07, fra 1.20.0).
    // Før ble det kopiert inn i hver uke, og hver innlasting hentet det på nytt for alle ukene.
    instructionImage: null,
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
  const chores = choresFor(state, period.childId);
  const groups = groupsOf(chores);
  period.requirements = {
    fixedIds: fixedChores(chores).map((chore) => chore.id),
    groups: groups.map((group) => ({ name: group.name, pick: group.pick })),
  };
  if (ended) period.requirementsFrozen = true;
}

function overlaps(a, b) {
  return Boolean(a && b && a.start <= b.end && a.end >= b.start);
}

// Barnet som har tatt en felles oppgave i en uke som overlapper. Avhuket, venter eller godkjent teller.
export function sharedClaimer(state, choreId, childId, start, end) {
  const range = { start, end };
  const hit = state.instances
    .filter((item) => {
      if (item.choreId !== choreId || !item.shared || item.childId === childId) return false;
      const claimed = (item.status === "open" && item.checked) || item.status === "pending" || item.status === "approved";
      return claimed && overlaps(state.periods[item.periodId], range);
    })
    .sort((a, b) => String(a.childId).localeCompare(String(b.childId)))[0];
  return hit ? hit.childId : null;
}

// Én jobb, ett barn: den som huker av først, tar oppgaven fra søsken med uke samtidig.
function claimShared(state, instance) {
  if (!instance.shared) return;
  const period = state.periods[instance.periodId];
  for (const other of state.instances) {
    if (other === instance || other.choreId !== instance.choreId || !other.shared) continue;
    if (other.childId === instance.childId || other.status !== "open") continue;
    if (!overlaps(period, state.periods[other.periodId])) continue;
    other.status = "taken";
    other.takenBy = instance.childId;
    other.checked = false;
    other.criteriaDone = [];
  }
}

// Huker barnet av igjen, kommer oppgaven tilbake hos søsken med en uke som fortsatt er åpen.
function releaseShared(state, instance, today) {
  if (!instance.shared) return;
  const period = state.periods[instance.periodId];
  for (const other of state.instances) {
    if (other.status !== "taken" || other.takenBy !== instance.childId || other.choreId !== instance.choreId) continue;
    const otherPeriod = state.periods[other.periodId];
    if (!otherPeriod || otherPeriod.closed || (today && today > otherPeriod.end)) continue;
    if (!overlaps(period, otherPeriod)) continue;
    other.status = "open";
    other.takenBy = null;
  }
}

function ensureInstances(state, period) {
  const existing = (choreId) =>
    state.instances.some((item) => item.periodId === period.id && item.choreId === choreId);
  const chores = choresFor(state, period.childId);

  for (const chore of fixedChores(chores)) {
    if (existing(chore.id)) continue;
    const instance = snapshotFromChore(chore, period);
    const claimer = instance.shared ? sharedClaimer(state, chore.id, period.childId, period.start, period.end) : null;
    if (claimer) {
      instance.status = "taken";
      instance.takenBy = claimer;
    }
    state.instances.push(instance);
  }

  const groups = groupsOf(chores);
  for (const group of groups) {
    const picks = period.picks[group.name] || [];
    for (const choreId of picks) {
      const chore = group.chores.find((item) => item.id === choreId);
      if (!chore || existing(chore.id)) continue;
      const instance = snapshotFromChore(chore, period);
      instance.choiceGroup = group.name;
      state.instances.push(instance);
    }
  }
}

// Huket av, med alle punktene sjekket. Bare det kan sendes inn.
function readyToSubmit(instance) {
  return instance.checked && instance.doneCriteria.every((item) => instance.criteriaDone.includes(item));
}

// Dagen etter siste dag stenges uken. Det som er åpent, blir «Ikke gjort» og gir ingen penger.
// Har familien slått på autoSubmit, sendes det som er huket av, inn som om barnet trykket på siste dag.
// maintain_periods i supabase/schema.sql gjør det samme. Endres regelen, må begge endres.
function forfeitOpen(state, period) {
  const autoSubmit = state.settings?.autoSubmit === true;
  for (const instance of state.instances) {
    if (instance.periodId !== period.id || instance.status !== "open") continue;
    if (autoSubmit && readyToSubmit(instance)) {
      instance.status = "pending";
      instance.submittedOn = period.end;
      instance.reviewNote = null;
      continue;
    }
    instance.status = "missed";
    instance.checked = false;
    instance.criteriaDone = [];
  }
  period.closed = true;
  period.requirementsFrozen = true;
}

export function materialize(state, today) {
  state.settings = normalizeSettings(state.settings);
  state.children = (state.children || []).map((child, index) => normalizeChild(child, index));
  for (const child of childrenOf(state)) materializeChild(state, child, today);
  return state;
}

function materializeChild(state, child, today) {
  // En uke som er over, lages ikke i ettertid, akkurat som i databasen. Ellers ville et nytt barn
  // med første uke i fortiden, eller en flyttet startdato, fått en historikk med uker som aldri fantes.
  const metas = periodsThrough(today, child).filter((meta) => state.periods[meta.id] || meta.end >= today);
  for (const meta of metas) {
    if (!state.periods[meta.id]) state.periods[meta.id] = emptyPeriod(meta);
    else {
      state.periods[meta.id].childId = child.id;
      state.periods[meta.id].start = meta.start;
      state.periods[meta.id].end = meta.end;
      state.periods[meta.id].index = meta.index;
    }
  }
  // En stengt uke med låste krav og ingen åpne oppgaver kan ikke endre seg her. Før 1.20.0 gikk
  // materialize gjennom alle ukene ved hver tegning, og tiden vokste med kvadratet av historikken (PERF-10).
  const withOpen = new Set(state.instances.filter((item) => item.status === "open").map((item) => item.periodId));
  for (const meta of metas) {
    if (meta.start > today) continue;
    const period = state.periods[meta.id];
    if (period.closed && period.requirementsFrozen && !withOpen.has(period.id)) continue;
    const openNow = period.start <= today && period.end >= today;
    if (!period.requirementsFrozen) syncRequirements(state, period, today);
    if (!period.closed && (!period.menuCreated || openNow)) {
      ensureInstances(state, period);
      period.menuCreated = true;
    }
    if (openNow && !period.closed) placeMissions(state, child.id, period);
    if (today > period.end) forfeitOpen(state, period);
    if (!period.requirementsFrozen && periodQualifies(state, period)) period.requirementsFrozen = true;
  }
  // En åpen uke fra før startdatoen ble flyttet, stenges også når den er over.
  for (const period of Object.values(state.periods)) {
    if (period.childId === child.id && !period.closed && today > period.end) forfeitOpen(state, period);
  }
  return state;
}

// En felles oppgave som et søsken har tatt, teller som ferdig, men gir ikke uken noe å vise til alene.
// Et eget oppdrag er ekstra. Det gir penger og teller mot bonusen, men gjør ikke uken hel og bryter ikke rekken.
function countsForWeek(item) {
  return item.status !== "taken" && !item.missionId;
}

// Oppgavene i hver uke, etter uken de ligger i (byPeriod) og uken de kom fra (byOrigin). Lages én gang
// for en hel liste med uker (PERF-10), i stedet for å søke i alle oppgavene for hver uke. Oppslaget er
// et øyeblikksbilde: det lages på nytt etter at oppgavene er endret.
export function indexInstances(state) {
  const byPeriod = new Map();
  const byOrigin = new Map();
  for (const item of state.instances || []) {
    if (!byPeriod.has(item.periodId)) byPeriod.set(item.periodId, []);
    byPeriod.get(item.periodId).push(item);
    if (!byOrigin.has(item.originPeriodId)) byOrigin.set(item.originPeriodId, []);
    byOrigin.get(item.originPeriodId).push(item);
  }
  return { byPeriod, byOrigin };
}

function inPeriod(state, periodId, index = null) {
  return index ? index.byPeriod.get(periodId) || [] : state.instances.filter((item) => item.periodId === periodId);
}

function fromPeriod(state, periodId, index = null) {
  return index ? index.byOrigin.get(periodId) || [] : state.instances.filter((item) => item.originPeriodId === periodId);
}

export function periodQualifies(state, period, index = null) {
  if (!period?.requirements) return false;
  const own = fromPeriod(state, period.id, index).filter(countsForWeek);
  const week = inPeriod(state, period.id, index);
  const fixedOk = period.requirements.fixedIds.every((choreId) =>
    week.some(
      (item) =>
        item.choreId === choreId &&
        (item.status === "taken" ||
          (item.status === "approved" && item.submittedOn && item.submittedOn <= period.end)),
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
  if (own.length === 0) return false;
  return own.every((item) => item.status === "approved" && item.submittedOn && item.submittedOn <= period.end);
}

// LOGIC-01: en uke der barnet ikke hadde noe å gjøre, er nøytral. Den verken teller eller bryter rekken.
// Det gjelder en ferieuke der foreldrene fjernet oppgavene, og en uke der søsken tok alle de felles.
// En uke med et valg barnet ikke tok, er ikke tom. Da hadde barnet noe å gjøre.
export function periodIsEmpty(state, period, index = null) {
  if (!period) return false;
  if (fromPeriod(state, period.id, index).some(countsForWeek)) return false;
  const requirements = period.requirements || { fixedIds: [], groups: [] };
  if ((requirements.groups || []).some((group) => group.pick > 0)) return false;
  const week = inPeriod(state, period.id, index);
  return (requirements.fixedIds || []).every((choreId) =>
    week.some((item) => item.choreId === choreId && item.status === "taken"),
  );
}

function addressedInTime(item, period) {
  return item.status === "approved" || (item.status === "pending" && item.submittedOn && item.submittedOn <= period.end);
}

function waitingOnApproval(state, period, index = null) {
  const own = fromPeriod(state, period.id, index).filter(countsForWeek);
  const week = inPeriod(state, period.id, index);
  if (week.some((item) => item.status === "missed" && !item.missionId)) return false;
  if (!own.length) return false;
  if (!own.every((item) => addressedInTime(item, period))) return false;
  const fixedOk = (period.requirements?.fixedIds || []).every((choreId) =>
    week.some((item) => item.choreId === choreId && (item.status === "taken" || addressedInTime(item, period))),
  );
  if (!fixedOk) return false;
  for (const group of period.requirements?.groups || []) {
    const picked = own.filter((item) => item.choiceGroup === group.name);
    if (picked.length < group.pick || !picked.every((item) => addressedInTime(item, period))) return false;
  }
  return own.some((item) => item.status === "pending");
}

export function streakInfo(state, today, childId = null) {
  const periods = Object.values(state.periods)
    .filter((period) => !childId || period.childId === childId)
    .sort((a, b) => a.start.localeCompare(b.start));
  let streak = 0;
  let completedWeeks = 0;
  let pendingWouldQualify = false;
  const index = indexInstances(state);
  for (const period of periods) {
    if (period.start > today) continue;
    const qualifies = periodQualifies(state, period, index);
    if (qualifies) {
      streak += 1;
      completedWeeks += 1;
      continue;
    }
    if (waitingOnApproval(state, period, index)) {
      pendingWouldQualify = true;
      continue;
    }
    if (periodIsEmpty(state, period, index)) continue;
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

const TAKEN_MESSAGE = "Et søsken har allerede tatt denne oppgaven.";

function blockedByClaim(state, instance) {
  if (!instance.shared) return false;
  const period = state.periods[instance.periodId];
  if (!period) return false;
  const claimer = sharedClaimer(state, instance.choreId, instance.childId, period.start, period.end);
  if (!claimer) return false;
  instance.status = "taken";
  instance.takenBy = claimer;
  instance.checked = false;
  instance.criteriaDone = [];
  return true;
}

function setChecked(state, instance, checked, criteriaDone, today) {
  const was = instance.checked;
  if (checked && !was && blockedByClaim(state, instance)) return { ok: false, message: TAKEN_MESSAGE };
  instance.checked = checked;
  instance.criteriaDone = criteriaDone;
  if (checked) instance.reviewNote = null;
  if (checked && !was) claimShared(state, instance);
  if (!checked && was) releaseShared(state, instance, today);
  return { ok: true, instance };
}

export function toggleInstance(state, id, today = null) {
  const instance = findInstance(state, id);
  if (!instance || instance.status !== "open") return { ok: false, message: "Oppgaven kan ikke endres." };
  const checked = !instance.checked;
  return setChecked(state, instance, checked, checked ? [...instance.doneCriteria] : [], today);
}

export function toggleCriterion(state, id, criterion, today = null) {
  const instance = findInstance(state, id);
  if (!instance || instance.status !== "open") return { ok: false, message: "Oppgaven kan ikke endres." };
  if (!instance.doneCriteria.includes(criterion)) return { ok: false, message: "Punktet finnes ikke." };
  const done = instance.criteriaDone.includes(criterion)
    ? instance.criteriaDone.filter((item) => item !== criterion)
    : [...instance.criteriaDone, criterion];
  const checked = instance.doneCriteria.every((item) => done.includes(item));
  if (checked === instance.checked) {
    instance.criteriaDone = done;
    return { ok: true, instance };
  }
  return setChecked(state, instance, checked, done, today);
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
  const chores = period ? choresFor(state, period.childId) : [];
  const chore = chores.find((item) => item.id === choreId && item.active);
  if (!period || !chore) return { ok: false, message: "Oppgaven finnes ikke." };
  const groupName = String(chore.choiceGroup || "").trim();
  const group = groupsOf(chores).find((item) => item.name === groupName);
  if (!group) return { ok: false, message: "Oppgaven er ikke et valg." };
  if (period.closed) return { ok: false, message: "Uken er stengt." };
  if (state.instances.some((item) => item.periodId === periodId && item.choreId === choreId)) {
    return { ok: false, message: "Den er allerede valgt." };
  }
  const picks = new Set(period.picks[groupName] || []);
  if (picks.size >= group.pick) return { ok: false, message: `Du kan velge ${group.pick}.` };
  picks.add(choreId);
  period.picks[groupName] = [...picks];
  const instance = snapshotFromChore(chore, period);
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

// Bonusen gis én gang per uke, når nok oppgaver er godkjent.
function bonusFor(period, child, approvedCount) {
  if (period.bonusAwarded || !(child.bonusChores > 0) || !(child.bonusAmount > 0)) return 0;
  return approvedCount >= child.bonusChores ? child.bonusAmount : 0;
}

// Det Godkjenn-knappen viser før forelderen trykker: antall, beløp, bonus og hvem som betaler.
export function approvalPreview(state, periodId) {
  const period = state.periods[periodId];
  if (!period) return null;
  const week = state.instances.filter((item) => item.periodId === periodId);
  const pending = week.filter((item) => item.status === "pending");
  const approved = week.filter((item) => item.status === "approved").length;
  const child = planFor(state, period);
  const choreKr = pending.reduce((sum, item) => sum + item.amountKr, 0);
  const bonusKr = pending.length ? bonusFor(period, child, approved + pending.length) : 0;
  return {
    count: pending.length,
    choreKr,
    bonusKr,
    amountKr: choreKr + bonusKr,
    payer: payerFor(period, child, adultsOf(state)),
  };
}

export const THANKS_MAX = 200;

// Reglene står også i approve_week i supabase/schema.sql. Endres de her, må de endres der.
export function approvePending(state, periodId, today, nowIso = new Date().toISOString(), thanks = "") {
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
  const child = planFor(state, period);
  const bonusKr = bonusFor(period, child, approvedCount);
  if (bonusKr) period.bonusAwarded = true;
  // En kort takk fra forelderen. Barnet ser den i feiringen. Den sendes ikke i varselet.
  const note = String(thanks || "").trim().slice(0, THANKS_MAX);
  const payout = {
    id: payoutId(periodId, pending),
    periodId,
    childId: period.childId || null,
    amountKr: choreKr + bonusKr,
    bonusKr,
    choreKr,
    payer: payerFor(period, child, adultsOf(state)),
    detail,
    paid: false,
    paidAt: null,
    createdAt: nowIso,
    thanks: note || null,
  };
  if (!state.payouts.some((item) => item.id === payout.id)) state.payouts.push(payout);
  period.feedback = null;
  // I skyen lagrer approve_week i databasen det samme i én transaksjon. Den får oppgavene og utbetalingen herfra.
  return { ok: true, payout, instances: pending, today };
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

function stillOpen(instance) {
  return instance.status === "open" || instance.status === "taken";
}

function applyChoreToOpen(state, chore) {
  // Flyttes oppgaven til et annet barn, forsvinner den fra de åpne ukene til de andre barna.
  state.instances = state.instances.filter(
    (item) => item.choreId !== chore.id || !stillOpen(item) || !chore.childId || item.childId === chore.childId,
  );
  for (const instance of state.instances) {
    if (instance.choreId !== chore.id || !stillOpen(instance)) continue;
    instance.shared = !chore.childId;
    if (!instance.shared && instance.status === "taken") {
      instance.status = "open";
      instance.takenBy = null;
    }
    instance.title = chore.title;
    instance.amountKr = chore.amountKr;
    instance.instructions = chore.instructions || "";
    instance.egetOmrade = !!chore.egetOmrade;
    instance.choiceGroup = chore.egetOmrade ? null : String(chore.choiceGroup || "").trim() || null;
    const previous = new Set(instance.criteriaDone);
    instance.doneCriteria = [...(chore.doneCriteria || [])];
    instance.criteriaDone = instance.doneCriteria.filter((item) => previous.has(item));
    if (instance.status !== "open") continue;
    instance.checked =
      instance.doneCriteria.length > 0
        ? instance.doneCriteria.every((item) => instance.criteriaDone.includes(item))
        : instance.checked;
    // Blir en felles oppgave ferdig fordi et kriterium ble fjernet, gjelder det samme som ved avhuking:
    // har et søsken alt tatt den, beholder søskenet den. Ellers tar dette barnet den.
    if (instance.checked && !blockedByClaim(state, instance)) claimShared(state, instance);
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
  if (title.length > LIMITS.titleChars) return { ok: false, message: `Navnet kan ha ${LIMITS.titleChars} tegn.` };
  const amountKr = parseAmountKr(input.amountKr);
  if (amountKr == null) return { ok: false, message: "Skriv beløpet som et helt tall, for eksempel 80." };
  const childId = input.childId && childById(state, input.childId) ? input.childId : null;
  if (!childId && (input.egetOmrade || String(input.choiceGroup || "").trim())) {
    return { ok: false, message: "En felles oppgave kan ikke være eget område eller ligge i en valggruppe." };
  }
  if (String(input.instructions || "").trim().length > LIMITS.instructionsChars) {
    return { ok: false, message: `Forklaringen kan ha ${LIMITS.instructionsChars} tegn.` };
  }
  if ((input.doneCriteria || []).some((item) => String(item).trim().length > LIMITS.criterionChars)) {
    return { ok: false, message: `Hvert punkt kan ha ${LIMITS.criterionChars} tegn.` };
  }
  if (!input.egetOmrade && String(input.choiceGroup || "").trim().length > LIMITS.groupChars) {
    return { ok: false, message: `Valggruppen kan ha ${LIMITS.groupChars} tegn.` };
  }
  const isNew = !input.id || !state.chores.some((item) => item.id === input.id);
  if (isNew && state.chores.length >= LIMITS.chores) {
    return { ok: false, message: `Familien kan ha høyst ${LIMITS.chores} oppgaver.` };
  }
  const chore = {
    id: input.id || `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    childId,
    title,
    amountKr,
    position: Number.isFinite(Number(input.position)) ? Number(input.position) : state.chores.length,
    active: input.active !== false,
    doneCriteria: (input.doneCriteria || []).map((item) => String(item).trim()).filter(Boolean).slice(0, LIMITS.criteria),
    instructions: String(input.instructions || "").trim(),
    instructionImage: input.instructionImage || null,
    egetOmrade: !!input.egetOmrade,
    choiceGroup: input.egetOmrade ? null : String(input.choiceGroup || "").trim() || null,
    choicePick: input.egetOmrade || !String(input.choiceGroup || "").trim() ? null : clampInt(input.choicePick, 1, 20, 1),
    icon: CHORE_ICONS.includes(input.icon) ? input.icon : null,
  };
  const index = state.chores.findIndex((item) => item.id === chore.id);
  if (index >= 0) state.chores[index] = chore;
  else state.chores.push(chore);
  // Antallet gjelder hele gruppen. Det siste som ble lagret, gjelder for alle oppgavene i den.
  if (chore.choiceGroup) {
    for (const other of state.chores) {
      if (other.childId === chore.childId && !other.egetOmrade && String(other.choiceGroup || "").trim() === chore.choiceGroup) {
        other.choicePick = chore.choicePick;
      }
    }
  }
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
  if (state.chores.length >= LIMITS.chores) return { ok: false, message: `Familien kan ha høyst ${LIMITS.chores} oppgaver.` };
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
  state.instances = state.instances.filter((item) => item.choreId !== id || !stillOpen(item));
  for (const period of Object.values(state.periods)) {
    for (const [groupName, picks] of Object.entries(period.picks || {})) {
      period.picks[groupName] = picks.filter((choreId) => choreId !== id);
    }
  }
  normalizePositions(state.chores);
  return state;
}

// Med barnet flyttes oppgaven forbi neste oppgave barnet ser, ikke forbi et søskens oppgave.
export function reorderChore(state, id, direction, childId = null) {
  const list = (childId ? choresFor(state, childId) : state.chores).slice().sort((a, b) => a.position - b.position);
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
  if (title.length > LIMITS.titleChars) return { ok: false, message: `Navnet kan ha ${LIMITS.titleChars} tegn.` };
  if ((!input.id || !state.duties.some((item) => item.id === input.id)) && state.duties.length >= LIMITS.duties) {
    return { ok: false, message: `Familien kan ha høyst ${LIMITS.duties} hverdagsplikter.` };
  }
  const duty = {
    id: input.id || `d-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    childId: input.childId && childById(state, input.childId) ? input.childId : null,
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

export function reorderDuty(state, id, direction, childId = null) {
  const list = (childId ? dutiesFor(state, childId) : state.duties).slice().sort((a, b) => a.position - b.position);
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

// Avhuking av hverdagsplikter: dutyChecks[barn][dag][plikt].
export function dutyDone(state, childId, day, dutyId) {
  return Boolean(state.dutyChecks?.[childId]?.[day]?.[dutyId]);
}

export function toggleDuty(state, dutyId, today, childId) {
  if (!state.dutyChecks[childId]) state.dutyChecks[childId] = {};
  if (!state.dutyChecks[childId][today]) state.dutyChecks[childId][today] = {};
  state.dutyChecks[childId][today][dutyId] = !state.dutyChecks[childId][today][dutyId];
  return state;
}

export function updateSettings(state, patch) {
  state.settings = normalizeSettings({ ...state.settings, ...patch });
  return state;
}

function newAdultId(state) {
  const taken = new Set(adultsOf(state).map((adult) => adult.id));
  let id;
  do id = `v-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  while (taken.has(id));
  return id;
}

// Familiens navn og de voksne. input.adults har navn og emne for de voksne som finnes,
// og input.newAdult er navnet på en ny voksen, eller tomt.
export function updateFamily(state, input = {}) {
  const name = String(input.name ?? state.familyName ?? "").trim();
  if (!name) return { ok: false, message: "Skriv et navn på familien, for eksempel «Mamma og Nils»." };
  if (name.length > 60) return { ok: false, message: "Navnet på familien kan være høyst 60 tegn." };
  const patch = new Map((input.adults || []).map((adult) => [adult.id, adult]));
  const adults = adultsOf(state).map((adult, index) => {
    const change = patch.get(adult.id) || {};
    return {
      ...adult,
      name: String(change.name ?? adult.name).trim(),
      ntfyTopic: String(change.ntfyTopic ?? adult.ntfyTopic).trim(),
      position: index,
    };
  });
  if (adults.some((adult) => !adult.name)) return { ok: false, message: "Hver voksen må ha et navn." };
  if (adults.some((adult) => adult.name.length > 40)) return { ok: false, message: "Et navn kan være høyst 40 tegn." };
  const extra = String(input.newAdult || "").trim();
  if (extra) {
    if (extra.length > 40) return { ok: false, message: "Et navn kan være høyst 40 tegn." };
    if (adults.length >= MAX_ADULTS) return { ok: false, message: `Familien kan ha høyst ${MAX_ADULTS} voksne.` };
    adults.push({ id: newAdultId(state), name: extra, ntfyTopic: "", position: adults.length });
  }
  state.familyName = name;
  state.adults = adults.map((adult, index) => normalizeAdult(adult, index));
  return { ok: true, added: !!extra };
}

// En voksen som har betalt, eller som betaler for et barn, kan ikke fjernes. Da ville historikken
// og ukene miste navnet. Familien har alltid minst én voksen.
export function removeAdult(state, adultId) {
  const adult = adultById(state, adultId);
  if (!adult) return { ok: false, message: "Fant ikke den voksne." };
  const adults = adultsOf(state);
  if (adults.length <= 1) return { ok: false, message: "Familien må ha minst én voksen." };
  if ((state.payouts || []).some((payout) => payout.payer === adultId)) {
    return { ok: false, message: `${adult.name} står på utbetalinger og kan ikke fjernes. Endre navnet i stedet.` };
  }
  const payingFor = childrenOf(state).find((child) => child.payerMode === adultId || child.payerMode === `${ALTERNATE}${adultId}`);
  if (payingFor) {
    return { ok: false, message: `${adult.name} er valgt som betaler for ${payingFor.name}. Velg en annen betaler først.` };
  }
  for (const period of Object.values(state.periods || {})) {
    if (period.payerOverride === adultId) period.payerOverride = null;
  }
  state.adults = adults.filter((item) => item.id !== adultId).map((item, index) => ({ ...item, position: index }));
  return { ok: true };
}

export function setChildReminder(state, childId, weekday, hour) {
  state.children = (state.children || []).map((child, index) =>
    child.id === childId ? normalizeChild({ ...child, reminderWeekday: weekday, reminderHour: hour }, index) : child,
  );
  return state;
}

function newChildId(state) {
  let id = "";
  do id = `b-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  while (childById(state, id));
  return id;
}

export function upsertChild(state, input) {
  const name = String(input.name || "").trim();
  if (!name) return { ok: false, message: "Barnet trenger et navn." };
  if (name.length > LIMITS.childNameChars) return { ok: false, message: `Navnet kan ha ${LIMITS.childNameChars} tegn.` };
  if (input.anchorDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.anchorDate)) {
    return { ok: false, message: "Velg datoen den første uken starter." };
  }
  const existing = input.id ? childById(state, input.id) : null;
  const children = state.children || [];
  if (!existing && children.length >= LIMITS.children) {
    return { ok: false, message: `Familien kan ha høyst ${LIMITS.children} barn.` };
  }
  const child = normalizeChild(
    { ...(existing || {}), ...input, id: existing?.id || (input.id && !childById(state, input.id) ? input.id : newChildId(state)), name },
    existing ? existing.position : children.length,
  );
  state.children = existing ? children.map((item) => (item.id === child.id ? child : item)) : [...children, child];
  return { ok: true, child };
}

// Sletter barnet med alt som er barnets: oppgavene og pliktene bare barnet har, ukene, pengene,
// anbudene, sparemålene, avhukingene og barnekontoene. Det siste barnet kan ikke slettes, da slettes
// hele familien. En felles oppgave barnet hadde tatt i en uke som ikke er stengt, blir ledig igjen.
// Samme regel som delete_child i supabase/schema.sql.
export function removeChild(state, id) {
  const child = childById(state, id);
  if (!child) return { ok: false, message: "Fant ikke barnet." };
  if (childrenOf(state).length < 2) {
    return { ok: false, message: "Familien må ha minst ett barn. Slett hele familien i stedet." };
  }
  const periods = new Set(Object.values(state.periods).filter((period) => period.childId === id).map((period) => period.id));
  state.children = state.children.filter((item) => item.id !== id);
  state.chores = state.chores.filter((item) => item.childId !== id);
  state.duties = state.duties.filter((item) => item.childId !== id);
  for (const periodId of periods) delete state.periods[periodId];
  state.instances = state.instances.filter((item) => item.childId !== id && !periods.has(item.periodId));
  for (const instance of state.instances) {
    if (instance.takenBy !== id) continue;
    if (instance.status === "taken" && !state.periods[instance.periodId]?.closed) instance.status = "open";
    instance.takenBy = null;
  }
  state.payouts = state.payouts.filter((item) => item.childId !== id);
  delete state.dutyChecks[id];
  state.reminderLog = state.reminderLog.filter((key) => !String(key).startsWith(`${id}|`));
  state.missions = (state.missions || []).filter((item) => item.childId !== id);
  state.goals = (state.goals || []).filter((item) => item.childId !== id);
  state.allowedEmails = state.allowedEmails.filter((item) => item.childId !== id);
  normalizePositions(state.children);
  normalizePositions(state.chores);
  normalizePositions(state.duties);
  return { ok: true, child };
}

// Planen for barnet som eier uken. Gamle uker uten barn bruker det første barnet.
export function planFor(state, period) {
  return childById(state, period?.childId) || childrenOf(state)[0] || normalizeChild(DEFAULT_CHILD);
}

export function setPayerOverride(state, periodId, payer) {
  const period = state.periods[periodId];
  if (!period) return state;
  period.payerOverride = adultById(state, payer) ? payer : null;
  return state;
}

export function stats(state, childId = null) {
  const payouts = state.payouts.filter((item) => !childId || item.childId === childId);
  const earned = payouts.reduce((sum, item) => sum + item.amountKr, 0);
  const paid = payouts.filter((item) => item.paid).reduce((sum, item) => sum + item.amountKr, 0);
  const pendingKr = state.instances
    .filter((item) => item.status === "pending" && (!childId || item.childId === childId))
    .reduce((sum, item) => sum + item.amountKr, 0);
  return {
    earned,
    paid,
    unpaid: earned - paid,
    pendingKr,
  };
}

// «Det jeg har fått til» på barnets Meg: ukene der noe er godkjent, nyeste først. Beløpet er
// utbetalingene for uken, med bonus. Takken er fra forelderen. whole betyr at uken telte for uker på rad.
export const WEEKS_SHOWN = 8;

export function weeksAchieved(state, childId = null) {
  const byPeriod = new Map();
  for (const payout of state.payouts || []) {
    if (childId && payout.childId !== childId) continue;
    if (!byPeriod.has(payout.periodId)) byPeriod.set(payout.periodId, []);
    byPeriod.get(payout.periodId).push(payout);
  }
  const sum = (items, key) => items.reduce((total, item) => total + (Number(item[key]) || 0), 0);
  const index = indexInstances(state);
  return [...byPeriod.entries()]
    .map(([periodId, payouts]) => {
      const period = state.periods?.[periodId] || null;
      const weekItems = inPeriod(state, periodId, index);
      const approved = weekItems.filter((item) => item.status === "approved");
      return {
        periodId,
        period,
        titles: approved.map((item) => occurrenceLabel(item, weekItems, state.chores)),
        count: approved.length,
        amountKr: sum(payouts, "amountKr"),
        bonusKr: sum(payouts, "bonusKr"),
        paid: payouts.every((item) => item.paid),
        thanks: payouts.map((item) => item.thanks).filter(Boolean),
        whole: period ? periodQualifies(state, period, index) : false,
      };
    })
    .sort((a, b) => String(b.period?.start || "").localeCompare(String(a.period?.start || "")) || b.periodId.localeCompare(a.periodId));
}

// Etter så mange dager uten betaling viser «Å betale» hvor lenge utbetalingen har ventet,
// og den som skal betale, får en påminnelse (payerReminders).
export const PAY_LATE_DAYS = 1;

// Hele dager siden en forelder godkjente, i norsk tid. null når tidspunktet mangler eller er betalt.
export function unpaidDays(payout, today) {
  if (!payout || payout.paid) return null;
  const when = new Date(payout.createdAt);
  if (Number.isNaN(when.getTime())) return null;
  return Math.max(0, diffDays(osloToday(when), today));
}

// «Ubetalt i 1 dag», «Ubetalt i 3 dager».
export function unpaidLabel(days) {
  return `Ubetalt i ${days} ${days === 1 ? "dag" : "dager"}`;
}

// Påminnelsen til den som betaler. Er en godkjent utbetaling ikke markert som betalt dagen etter,
// får den voksne som skal betale, ett varsel om den. Varselet kommer på familiens tid for påminnelser,
// hvilken som helst ukedag, så ingen får det om natten. sent er utbetalingene som allerede har fått
// påminnelse. Én melding per voksen, med det hvert barn venter på. En voksen uten varslingsemne får
// ingen melding, og utbetalingene venter til emnet er lagt inn.
export function payerReminders(state, today, hour, sent = []) {
  const late = hour - state.settings.reminderHour;
  if (late < 0 || late >= REMINDER_WINDOW_HOURS) return [];
  const done = new Set(sent);
  const due = state.payouts
    .filter((payout) => !done.has(payout.id) && (unpaidDays(payout, today) ?? -1) >= PAY_LATE_DAYS)
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) || a.id.localeCompare(b.id));
  const byPayer = new Map();
  for (const payout of due) {
    if (!byPayer.has(payout.payer)) byPayer.set(payout.payer, []);
    byPayer.get(payout.payer).push(payout);
  }
  return [...byPayer].map(([payer, payouts]) => {
    const topic = adultById(state, payer)?.ntfyTopic || "";
    const owed = new Map();
    for (const payout of payouts) owed.set(payout.childId, (owed.get(payout.childId) || 0) + payout.amountKr);
    const parts = [...owed].map(([childId, kr], index) =>
      index === 0 ? `${childName(state, childId)} venter på ${formatKr(kr)}` : `${childName(state, childId)} på ${formatKr(kr)}`,
    );
    const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} og ${parts.at(-1)}` : parts[0];
    return {
      payer,
      payoutIds: payouts.map((payout) => payout.id),
      topics: topic ? [topic] : [],
      title: "Ukelønn som ikke er betalt",
      body: `${list}. Trykk «Marker som betalt» i appen når du har betalt.`,
    };
  });
}

// Lommeboken: det barnet har til gode, og hva det har tjent denne uken, denne måneden og totalt.
// Uken er barnets uke hos Mamma og Nils: den som går nå, ellers den siste. Måneden er kalendermåneden
// da en forelder godkjente, i norsk tid.
export function walletFor(state, childId, today) {
  const numbers = stats(state, childId);
  const payouts = state.payouts
    .filter((item) => item.childId === childId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const sum = (items) => items.reduce((total, item) => total + item.amountKr, 0);
  const week = Object.values(state.periods)
    .filter((period) => period.childId === childId && period.start <= today)
    .sort((a, b) => b.start.localeCompare(a.start))[0] || null;
  const month = today.slice(0, 7);
  const approvedIn = (item) => {
    const when = new Date(item.createdAt);
    return !Number.isNaN(when.getTime()) && osloToday(when).slice(0, 7) === month;
  };
  return {
    owed: numbers.unpaid,
    earned: numbers.earned,
    paid: numbers.paid,
    pendingKr: numbers.pendingKr,
    weekKr: week ? sum(payouts.filter((item) => item.periodId === week.id)) : 0,
    weekLabel: !week || week.end >= today ? "denne uken" : "forrige uke",
    monthKr: sum(payouts.filter(approvedIn)),
    monthLabel: `i ${MONTHS[Number(month.slice(5, 7)) - 1]}`,
    payouts,
  };
}

export function bonusProgress(state, period, child = planFor(state, period)) {
  if (!period) return { have: 0, need: child.bonusChores, amount: child.bonusAmount, awarded: false };
  const have = state.instances.filter((item) => item.periodId === period.id && item.status === "approved").length;
  return {
    have,
    need: child.bonusChores,
    amount: child.bonusAmount,
    awarded: !!period.bonusAwarded,
  };
}

export function periodSummaries(state, today, childId = null) {
  const index = indexInstances(state);
  return Object.values(state.periods)
    .filter((period) => !childId || period.childId === childId)
    .filter((period) => period.start <= today || index.byPeriod.has(period.id))
    .sort((a, b) => b.start.localeCompare(a.start))
    .map((period) => {
      const instances = inPeriod(state, period.id, index);
      const qualifies = periodQualifies(state, period, index);
      let status = "pagar";
      if (period.start > today) status = "kommer";
      else if (qualifies) status = "fullfort";
      else if (instances.some((item) => item.status === "pending")) status = "venter";
      else if (periodIsEmpty(state, period, index)) status = "tom";
      else if (period.closed || today > period.end) {
        status = instances.some((item) => item.status === "approved") ? "delvis" : "ikke-fullfort";
      }
      return { period, instances, qualifies, status };
    });
}

export function effectiveReminder(settings, child = {}) {
  return {
    weekday: child.reminderWeekday == null ? settings.reminderWeekday : child.reminderWeekday,
    hour: child.reminderHour == null ? settings.reminderHour : child.reminderHour,
  };
}

export function reminderKey(childId, day) {
  return `${childId}|${day}`;
}

// GitHub kan starte oppdraget sent eller hoppe over en kjøring.
// Derfor sendes påminnelsen fra valgt time og inntil to timer etter, men aldri etter midnatt.
export const REMINDER_WINDOW_HOURS = 3;

// Påminnelsen kommer på den valgte ukedagen og på ukens siste dag (LOGIC-03), når noe ikke er sendt inn.
// Den teller bare det som ikke er huket av (LOGIC-02). Er alt huket av, minner den om Fullfør uke.
// Har familien slått på innsending ved ukeslutt, sendes det som er huket av, inn av seg selv. Da er det
// ingen påminnelse når alt er huket av.
export function reminderPlan(state, childId, today, hour, weekday, force = false) {
  const settings = state.settings;
  const child = childById(state, childId);
  if (!child) return { send: false, reason: "ukjent-barn" };
  const when = effectiveReminder(settings, child);
  const period = periodForDate(today, child);
  if (!period) return { send: false, reason: "ikke-hos-oss" };
  if (!force && state.reminderLog.includes(reminderKey(childId, today))) return { send: false, reason: "allerede-sendt" };
  const late = hour - when.hour;
  const lastDay = today === period.end;
  const inWindow = (weekday === when.weekday || lastDay) && late >= 0 && late < REMINDER_WINDOW_HOURS;
  if (!force && !inWindow) return { send: false, reason: "feil-tid" };
  const open = state.instances.filter((item) => item.periodId === period.id && item.status === "open");
  if (!open.length) return { send: false, reason: "ingen-apne" };
  const left = open.filter((item) => !item.checked).length;
  if (!left && settings?.autoSubmit === true) return { send: false, reason: "sendes-selv" };
  const topics = [child.ntfyTopic, ...adultTopics(state)].filter(Boolean);
  const start = lastDay ? `Hei ${child.name}! I dag er siste dag i uken.` : `Hei ${child.name}!`;
  let body;
  if (!left) body = `${start} Du har huket av alt. Husk å trykke Fullfør uke.`;
  else if (lastDay) body = `${start} Du har fortsatt ${left} ${left === 1 ? "oppgave" : "oppgaver"}. Husk å trykke Fullfør uke når du er ferdig.`;
  else body = `${start} Du har fortsatt ${left} ${left === 1 ? "oppgave" : "oppgaver"} denne uken. Du rekker det.`;
  return {
    send: topics.length > 0,
    reason: topics.length ? "klar" : "ingen-emne",
    childId,
    openCount: left,
    lastDay,
    topics,
    title: lastDay ? "Siste dag i uken" : "En liten påminnelse",
    body,
  };
}

export function markReminded(state, childId, today) {
  const key = reminderKey(childId, today);
  if (!state.reminderLog.includes(key)) state.reminderLog.push(key);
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

// Barnas egne oppdrag. Barnet ser et problem, foreslår en løsning og en pris: et anbud.
// En forelder godkjenner, gir motbud eller avslår. Et motbud må barnet si ja til.
// Et godkjent oppdrag blir en ekstra oppgave i barnets uke. Er barnet ikke her, eller er uken
// sendt inn, venter det til neste uke.
export const MAX_OPEN_MISSIONS = 5;
const MISSION_SORT = 1000;

function newMissionId() {
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function validateMission(input = {}) {
  const title = String(input.title || "").trim();
  const problem = String(input.problem || "").trim();
  const solution = String(input.solution || "").trim();
  if (!title) return { ok: false, message: "Skriv hva du vil fikse." };
  if (title.length > 80) return { ok: false, message: "Navnet kan ha 80 tegn." };
  if (!problem) return { ok: false, message: "Skriv hva problemet er." };
  if (!solution) return { ok: false, message: "Skriv hvordan du vil løse det." };
  if (problem.length > 500 || solution.length > 500) return { ok: false, message: "Problemet og løsningen kan ha 500 tegn hver." };
  const priceKr = parseAmountKr(input.priceKr);
  if (!priceKr) return { ok: false, message: "Skriv prisen som et helt tall, for eksempel 50." };
  return { ok: true, mission: { title, problem, solution, priceKr } };
}

export function missionsFor(state, childId) {
  return (state.missions || [])
    .filter((mission) => !childId || mission.childId === childId)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function openMissions(state, childId) {
  return missionsFor(state, childId).filter((mission) => mission.status === "proposed" || mission.status === "countered");
}

function findMission(state, id) {
  return (state.missions || []).find((mission) => mission.id === id) || null;
}

function missionInstance(mission, period) {
  return {
    id: instanceId(period.id, mission.id),
    periodId: period.id,
    childId: mission.childId,
    choreId: null,
    missionId: mission.id,
    originPeriodId: period.id,
    shared: false,
    takenBy: null,
    title: mission.title,
    amountKr: mission.amountKr,
    doneCriteria: [],
    criteriaDone: [],
    instructions: mission.solution,
    instructionImage: null,
    egetOmrade: false,
    choiceGroup: null,
    sortOrder: MISSION_SORT,
    status: "open",
    checked: false,
    submittedOn: null,
    reviewNote: null,
  };
}

// Legger godkjente oppdrag som ikke har fått en uke ennå, i barnets åpne uke.
function placeMissions(state, childId, period) {
  if (!period || period.closed) return;
  for (const mission of state.missions || []) {
    if (mission.childId !== childId || mission.status !== "accepted" || mission.instanceId) continue;
    const id = instanceId(period.id, mission.id);
    if (!state.instances.some((item) => item.id === id)) state.instances.push(missionInstance(mission, period));
    mission.instanceId = id;
  }
}

function placeNow(state, childId, today) {
  const child = childById(state, childId);
  if (!child || !today) return;
  const meta = periodForDate(today, child);
  if (!meta || !state.periods[meta.id] || today < meta.start) return;
  placeMissions(state, childId, state.periods[meta.id]);
}

export function proposeMission(state, childId, input, nowIso = new Date().toISOString()) {
  if (!childById(state, childId)) return { ok: false, message: "Fant ikke barnet." };
  const checked = validateMission(input);
  if (!checked.ok) return checked;
  if (openMissions(state, childId).length >= MAX_OPEN_MISSIONS) {
    return { ok: false, message: `Du har allerede ${MAX_OPEN_MISSIONS} forslag som venter på svar.` };
  }
  const mission = {
    id: newMissionId(),
    childId,
    ...checked.mission,
    offerKr: null,
    amountKr: null,
    status: "proposed",
    parentNote: null,
    instanceId: null,
    createdAt: nowIso,
    decidedAt: null,
  };
  state.missions = [...(state.missions || []), mission];
  return { ok: true, mission };
}

export function withdrawMission(state, id, nowIso = new Date().toISOString()) {
  const mission = findMission(state, id);
  if (!mission || (mission.status !== "proposed" && mission.status !== "countered")) {
    return { ok: false, message: "Forslaget kan ikke trekkes tilbake." };
  }
  mission.status = "withdrawn";
  mission.decidedAt = nowIso;
  return { ok: true, mission };
}

export function approveMission(state, id, today, nowIso = new Date().toISOString()) {
  const mission = findMission(state, id);
  if (!mission || mission.status !== "proposed") return { ok: false, message: "Anbudet venter ikke på svar." };
  mission.status = "accepted";
  mission.amountKr = mission.priceKr;
  mission.decidedAt = nowIso;
  placeNow(state, mission.childId, today);
  return { ok: true, mission };
}

export function counterMission(state, id, amount, note, nowIso = new Date().toISOString()) {
  const mission = findMission(state, id);
  if (!mission || mission.status !== "proposed") return { ok: false, message: "Anbudet venter ikke på svar." };
  const offerKr = parseAmountKr(amount);
  if (!offerKr) return { ok: false, message: "Skriv motbudet som et helt tall, for eksempel 40." };
  if (offerKr === mission.priceKr) return { ok: false, message: "Motbudet er det samme som prisen. Trykk Godkjenn i stedet." };
  mission.status = "countered";
  mission.offerKr = offerKr;
  mission.parentNote = String(note || "").trim() || null;
  mission.decidedAt = nowIso;
  return { ok: true, mission };
}

export function rejectMission(state, id, note, nowIso = new Date().toISOString()) {
  const mission = findMission(state, id);
  if (!mission || mission.status !== "proposed") return { ok: false, message: "Anbudet venter ikke på svar." };
  const text = String(note || "").trim();
  if (!text) return { ok: false, message: "Skriv en kort beskjed om hvorfor." };
  mission.status = "rejected";
  mission.parentNote = text;
  mission.decidedAt = nowIso;
  return { ok: true, mission };
}

export function answerOffer(state, id, accept, today, nowIso = new Date().toISOString()) {
  const mission = findMission(state, id);
  if (!mission || mission.status !== "countered") return { ok: false, message: "Det er ingen ny pris å svare på." };
  mission.decidedAt = nowIso;
  if (!accept) {
    mission.status = "withdrawn";
    return { ok: true, mission };
  }
  mission.status = "accepted";
  mission.amountKr = mission.offerKr;
  placeNow(state, mission.childId, today);
  return { ok: true, mission };
}

// Hvor et oppdrag er nå. Et godkjent oppdrag uten oppgave venter på barnets neste uke.
// Ellers følger det oppgaven: open, pending, approved eller missed.
export function missionStage(state, mission) {
  if (mission.status !== "accepted") return mission.status;
  const instance = mission.instanceId ? state.instances.find((item) => item.id === mission.instanceId) : null;
  return instance ? instance.status : "waiting";
}

// En forelder kan avlyse et godkjent oppdrag så lenge det ikke er sendt inn.
export function cancelMission(state, id, nowIso = new Date().toISOString()) {
  const mission = findMission(state, id);
  if (!mission || mission.status !== "accepted") return { ok: false, message: "Oppdraget kan ikke avlyses." };
  const instance = mission.instanceId ? state.instances.find((item) => item.id === mission.instanceId) : null;
  if (instance && instance.status !== "open") return { ok: false, message: "Oppdraget er allerede sendt inn eller stengt." };
  if (instance) state.instances = state.instances.filter((item) => item.id !== instance.id);
  mission.status = "rejected";
  mission.parentNote = "Avlyst.";
  mission.instanceId = null;
  mission.decidedAt = nowIso;
  return { ok: true, mission };
}

// Sparemål. Barnet har ett mål om gangen, med navn og beløp. Fremdriften er det barnet har tjent siden
// målet ble satt: utbetalingene fra da av, med bonus, betalt eller ikke. Det som var tjent før, teller
// ikke. Endres navnet eller beløpet, teller fremdriften fortsatt fra da målet ble satt. Et nytt mål
// starter på null. I skyen lager og endrer barnet målet med child_action (set_goal og end_goal).
export const GOAL_TITLE_MAX = 40;
export const GOAL_MAX_KR = 50000;

function newGoalId() {
  return `g-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function validateGoal(input = {}) {
  const title = String(input.title || "").trim();
  if (!title) return { ok: false, message: "Skriv hva du sparer til." };
  if (title.length > GOAL_TITLE_MAX) return { ok: false, message: `Navnet på målet kan ha ${GOAL_TITLE_MAX} tegn.` };
  const text = String(input.targetKr ?? "").trim().replace(/\s+/g, "").replace(/kr$/i, "");
  const targetKr = /^\d{1,6}$/.test(text) ? Number(text) : 0;
  if (targetKr < 1 || targetKr > GOAL_MAX_KR) {
    return { ok: false, message: "Skriv beløpet som et helt tall fra 1 til 50 000, for eksempel 500." };
  }
  return { ok: true, goal: { title, targetKr } };
}

export function activeGoal(state, childId) {
  return (state.goals || []).find((goal) => goal.childId === childId && !goal.endedAt) || null;
}

function timeOf(iso) {
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? null : time;
}

// Tidspunktene kommer både fra databasen og fra telefonen, med ulikt format. Derfor sammenlignes tid, ikke tekst.
export function goalProgress(state, childId) {
  const goal = activeGoal(state, childId);
  if (!goal) return null;
  const start = timeOf(goal.startedAt);
  const earnedKr = start === null ? 0 : state.payouts
    .filter((payout) => payout.childId === childId && (timeOf(payout.createdAt) ?? -Infinity) >= start)
    .reduce((sum, payout) => sum + payout.amountKr, 0);
  return {
    goal,
    earnedKr,
    leftKr: Math.max(0, goal.targetKr - earnedKr),
    percent: Math.min(100, Math.floor((earnedKr * 100) / goal.targetKr)),
    reached: earnedKr >= goal.targetKr,
  };
}

// Lager et mål, eller endrer navnet og beløpet på målet barnet har.
export function setGoal(state, childId, input, nowIso = new Date().toISOString()) {
  if (!childById(state, childId)) return { ok: false, message: "Fant ikke barnet." };
  const checked = validateGoal(input);
  if (!checked.ok) return checked;
  const current = activeGoal(state, childId);
  if (current) {
    Object.assign(current, checked.goal);
    return { ok: true, goal: current, created: false };
  }
  const goal = { id: newGoalId(), childId, ...checked.goal, startedAt: nowIso, endedAt: null };
  state.goals = [...(state.goals || []), goal];
  return { ok: true, goal, created: true };
}

// Avslutter målet, nådd eller ikke. Det står igjen i historikken, men teller ikke lenger.
export function endGoal(state, childId, nowIso = new Date().toISOString()) {
  const current = activeGoal(state, childId);
  if (!current) return { ok: false, message: "Du har ikke noe sparemål." };
  current.endedAt = nowIso;
  return { ok: true, goal: current };
}
