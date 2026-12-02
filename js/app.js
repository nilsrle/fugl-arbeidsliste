import {
  approvePending,
  deleteChore,
  deleteDuty,
  duplicateChore,
  markPaid,
  materialize,
  occurrenceLabel,
  osloToday,
  payerName,
  periodForDate,
  pickChore,
  reorderChore,
  reorderDuty,
  reorderInstances,
  sendBack,
  setFuglReminder,
  setPayerOverride,
  submitWeek,
  toggleCriterion,
  toggleDuty,
  toggleInstance,
  unpickChore,
  updateSettings,
  upsertChore,
  upsertDuty,
  formatKr,
  formatRange,
} from "./logic.js";
import { publish } from "./notify.js";
import { renderApp } from "./render.js";
import { createClient, isConfigured, loadCloud, loadLocal, redirectUrl, saveCloud, saveLocal } from "./storage.js";

const root = document.querySelector("#app");
const ui = {
  tab: "oppgaver",
  screen: null,
  notice: "",
  error: "",
  celebrate: null,
  preview: false,
  howtoId: null,
  roleLocal: localStorage.getItem("fugl-rolle") || "child",
  busy: false,
  authView: "loading",
  email: "",
  memberName: "",
};

let state = null;
let client = null;
let mode = "local";
let member = null;
let session = null;
let quietUntil = 0;
let celebrateTimer = null;

function today() {
  const host = location.hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    const date = new URLSearchParams(location.search).get("dato");
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  }
  return osloToday();
}

function role() {
  if (mode === "local") return ui.roleLocal;
  return member?.role || null;
}

function viewModel() {
  return {
    mode,
    role: role(),
    today: today(),
    state,
    tab: ui.tab,
    screen: ui.screen,
    notice: ui.notice,
    error: ui.error,
    celebrate: ui.celebrate,
    preview: ui.preview,
    howtoId: ui.howtoId,
    authView: ui.authView,
    email: ui.email,
    memberName: ui.memberName,
  };
}

function render() {
  if (state) materialize(state, today());
  root.innerHTML = renderApp(viewModel());
  if (ui.celebrate) startConfetti();
}

async function persist() {
  if (!state) return;
  materialize(state, today());
  quietUntil = Date.now() + 1500;
  if (mode === "local") {
    saveLocal(state);
    return;
  }
  await saveCloud(client, state, role());
}

function changed(result) {
  if (result && result.ok === false) {
    ui.error = result.message;
    return false;
  }
  ui.error = "";
  return true;
}

async function commit(work) {
  if (ui.busy) return;
  ui.busy = true;
  ui.notice = "";
  try {
    const result = await work();
    if (result === false) {
      render();
      return;
    }
    await persist();
    render();
  } catch (error) {
    ui.error = error.message || "Kunne ikke lagre.";
    render();
  } finally {
    ui.busy = false;
  }
}

function topics(...values) {
  return values.filter(Boolean);
}

async function tell(topicList, message) {
  const sent = await publish(topicList, message);
  if (!topicList.filter(Boolean).length) return;
  if (!sent) ui.notice = "Lagret, men varselet kom ikke frem.";
}

function celebrate(title, text) {
  ui.celebrate = { title, text };
  clearTimeout(celebrateTimer);
  celebrateTimer = setTimeout(() => {
    ui.celebrate = null;
    render();
  }, 4200);
}

function maybeCelebrateApproval() {
  if (role() !== "child" && !ui.preview) return;
  const seen = new Set(JSON.parse(localStorage.getItem("fugl-sett-utbetaling") || "[]"));
  const fresh = state.payouts.filter((item) => !seen.has(item.id) && Date.now() - Date.parse(item.createdAt) < 1000 * 60 * 60 * 18);
  if (!fresh.length) return;
  const amount = fresh.reduce((sum, item) => sum + item.amountKr, 0);
  fresh.forEach((item) => seen.add(item.id));
  localStorage.setItem("fugl-sett-utbetaling", JSON.stringify([...seen]));
  celebrate("Godkjent!", `Du fikk ${formatKr(amount)}.`);
}

async function boot() {
  if (!isConfigured()) {
    mode = "local";
    state = loadLocal();
    ui.authView = "app";
    render();
    return;
  }
  mode = "cloud";
  try {
    client = await createClient(window.FUGL_CONFIG.supabaseUrl.trim(), window.FUGL_CONFIG.supabaseAnonKey.trim());
  } catch (error) {
    ui.authView = "login";
    ui.error = "Fikk ikke kontakt med innloggingen. Prøv igjen.";
    root.innerHTML = renderApp(viewModel());
    console.error(error);
    return;
  }
  client.auth.onAuthStateChange((_event, next) => {
    session = next;
    refreshMember();
  });
  const { data } = await client.auth.getSession();
  session = data.session;
  if (location.search.includes("code=")) {
    history.replaceState({}, "", location.pathname);
  }
  await refreshMember();
  client.channel("fugl-live")
    .on("postgres_changes", { event: "*", schema: "public" }, () => scheduleReload())
    .subscribe();
}

async function refreshMember() {
  if (!session) {
    member = null;
    state = null;
    ui.authView = "login";
    render();
    return;
  }
  ui.email = session.user.email || "";
  const claim = await client.rpc("claim_membership");
  if (claim.error) {
    ui.authView = "denied";
    ui.error = "Kunne ikke sjekke familielisten. Er SQL-filen kjørt?";
    render();
    return;
  }
  const { data, error } = await client.from("members").select("*").eq("user_id", session.user.id).maybeSingle();
  if (error || !data) {
    member = null;
    ui.authView = "denied";
    render();
    return;
  }
  member = data;
  ui.memberName = data.display_name || data.email;
  ui.authView = "app";
  state = await loadCloud(client);
  const before = JSON.stringify(state);
  materialize(state, today());
  if (JSON.stringify(state) !== before) await persist();
  maybeCelebrateApproval();
  render();
}

function scheduleReload() {
  if (Date.now() < quietUntil || ui.screen || typing()) return;
  clearTimeout(scheduleReload.timer);
  scheduleReload.timer = setTimeout(() => refreshMember(), 500);
}

function typing() {
  const element = document.activeElement;
  return element && ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName);
}

function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 720 / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      let quality = 0.72;
      let data = canvas.toDataURL("image/jpeg", quality);
      while (data.length > 180000 && quality > 0.4) {
        quality -= 0.08;
        data = canvas.toDataURL("image/jpeg", quality);
      }
      resolve(data);
    };
    image.onerror = () => reject(new Error("Klarte ikke å lese bildet."));
    image.src = url;
  });
}

function readChoreForm(form) {
  return {
    id: form.dataset.id || undefined,
    position: form.dataset.position === "" ? undefined : Number(form.dataset.position),
    title: form.title.value,
    amountKr: form.amount.value,
    doneCriteria: form.criteria.value.split("\n"),
    instructions: form.instructions.value,
    instructionImage: form.dataset.image || null,
    egetOmrade: form.eget.checked,
    choiceGroup: form.group.value,
    choicePick: form.pick.value,
  };
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button || !state && button.dataset.action !== "login" && button.dataset.action !== "logout") {
    if (button?.dataset.action === "login" || button?.dataset.action === "logout") onAction(button);
    return;
  }
  if (button) onAction(button);
});

document.addEventListener("submit", (event) => {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  onSubmit(form);
});

document.addEventListener("change", async (event) => {
  const target = event.target;
  if (target.name === "eget" && target.form) {
    target.form.classList.toggle("is-area", target.checked);
  }
  if (target.type === "file" && target.form?.dataset.form === "save-chore") {
    const file = target.files?.[0];
    if (!file) return;
    try {
      const image = await shrinkImage(file);
      target.form.dataset.image = image;
      const preview = target.form.querySelector(".preview");
      preview.src = image;
      preview.hidden = false;
    } catch (error) {
      ui.error = error.message;
      render();
    }
  }
  if (target.dataset.action === "payer") {
    await commit(() => {
      setPayerOverride(state, target.dataset.period, target.value);
    });
  }
});

async function onAction(button) {
  const action = button.dataset.action;
  if (action === "login") {
    await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: redirectUrl(), queryParams: { prompt: "select_account" } },
    });
    return;
  }
  if (action === "logout") {
    ui.preview = false;
    if (client) await client.auth.signOut();
    return;
  }
  if (action === "role") {
    ui.roleLocal = button.dataset.role;
    ui.preview = false;
    localStorage.setItem("fugl-rolle", ui.roleLocal);
    render();
    return;
  }
  if (action === "tab") {
    ui.tab = button.dataset.tab;
    ui.screen = null;
    render();
    return;
  }
  if (action === "preview") {
    ui.preview = !ui.preview;
    render();
    return;
  }
  if (action === "close-screen") {
    ui.screen = null;
    render();
    return;
  }
  if (action === "close-celebrate") {
    ui.celebrate = null;
    render();
    return;
  }
  if (action === "howto") {
    ui.howtoId = ui.howtoId === button.dataset.id ? null : button.dataset.id;
    render();
    return;
  }
  if (action === "topic") {
    const bytes = crypto.getRandomValues(new Uint8Array(9));
    const topic = `fugl-${[...bytes].map((item) => item.toString(16).padStart(2, "0")).join("")}`;
    const input = button.parentElement.querySelector("input");
    if (input) input.value = topic;
    return;
  }
  if (action === "remove-image") {
    const form = button.closest("form");
    form.dataset.image = "";
    const preview = form.querySelector(".preview");
    preview.hidden = true;
    preview.removeAttribute("src");
    return;
  }
  if (action === "edit-chore") {
    ui.screen = { type: "chore", chore: state.chores.find((item) => item.id === button.dataset.id) };
    render();
    return;
  }
  if (action === "edit-duty") {
    ui.screen = { type: "duty", duty: state.duties.find((item) => item.id === button.dataset.id) };
    render();
    return;
  }
  if (action === "toggle") {
    await commit(() => toggleInstance(state, button.dataset.id));
    return;
  }
  if (action === "criterion") {
    await commit(() => toggleCriterion(state, button.dataset.id, decodeURIComponent(button.dataset.criterion)));
    return;
  }
  if (action === "up" || action === "down") {
    const period = state.instances.find((item) => item.id === button.dataset.id)?.periodId;
    await commit(() => reorderInstances(state, period, button.dataset.id, action === "up" ? -1 : 1));
    return;
  }
  if (action === "pick") {
    const current = periodForDate(today(), state.settings);
    await commit(() => {
      if (!changed(pickChore(state, current?.id, button.dataset.id))) return false;
    });
    return;
  }
  if (action === "unpick") {
    const instance = state.instances.find((item) => item.id === button.dataset.id);
    await commit(() => unpickChore(state, instance.periodId, instance.choreId));
    return;
  }
  if (action === "duty") {
    await commit(() => toggleDuty(state, button.dataset.id, today()));
    return;
  }
  if (action === "chore-up" || action === "chore-down") {
    await commit(() => reorderChore(state, button.dataset.id, action === "chore-up" ? -1 : 1));
    return;
  }
  if (action === "duty-up" || action === "duty-down") {
    await commit(() => reorderDuty(state, button.dataset.id, action === "duty-up" ? -1 : 1));
    return;
  }
  if (action === "duplicate-chore") {
    await commit(() => {
      if (!changed(duplicateChore(state, button.dataset.id))) return false;
      ui.notice = "Lagt til en gang til. Du kan endre beløp og tekst på kopien.";
    });
    return;
  }
  if (action === "delete-chore") {
    if (!confirm("Slette oppgaven? Åpne uker mister den. Allerede innsendte uker beholdes.")) return;
    await commit(() => {
      deleteChore(state, button.dataset.id);
      ui.screen = null;
    });
    return;
  }
  if (action === "delete-duty") {
    await commit(() => {
      deleteDuty(state, button.dataset.id);
      ui.screen = null;
    });
    return;
  }
  if (action === "delete-email") {
    await commit(() => {
      state.allowedEmails = state.allowedEmails.filter((item) => item.email !== button.dataset.email);
    });
    return;
  }
  if (action === "submit-week") {
    await commit(async () => {
      const result = submitWeek(state, button.dataset.period, today());
      if (!changed(result)) return false;
      const weekItems = state.instances.filter((item) => item.periodId === button.dataset.period);
      const label = (item) => occurrenceLabel(item, weekItems, state.chores);
      const lines = result.instances.map((item) => `${label(item)} (${formatKr(item.amountKr)})`).join("\n");
      const missed = result.missed?.length ? `\n\nIkke gjort, og gir ikke penger:\n${result.missed.map((item) => label(item)).join("\n")}` : "";
      await tell(topics(state.settings.ntfyNils, state.settings.ntfyMor), {
        title: "Venter på godkjenning",
        body: `Fugl har sendt inn uken ${formatRange(state.periods[button.dataset.period].start, state.periods[button.dataset.period].end)}.\n\n${lines}${missed}`,
        tags: "hatched_chick",
      });
      celebrate("Sendt!", "En forelder ser på det nå.");
    });
    return;
  }
  if (action === "approve") {
    await commit(async () => {
      const result = approvePending(state, button.dataset.period, today());
      if (!changed(result)) return false;
      const payout = result.payout;
      const period = state.periods[payout.periodId];
      const detail = payout.detail.map((item) => `${item.title}: ${formatKr(item.amountKr)}`).join("\n");
      const bonus = payout.bonusKr ? `\nBonus: ${formatKr(payout.bonusKr)}` : "";
      await tell([payout.payer === "mor" ? state.settings.ntfyMor : state.settings.ntfyNils], {
        title: "Fugl skal ha penger",
        body: `Godkjent for ${formatRange(period.start, period.end)}.\n\n${detail}${bonus}\n\nÅ betale: ${formatKr(payout.amountKr)}. ${payerName(payout.payer)} betaler.`,
        tags: "moneybag",
      });
      await tell([state.settings.ntfyFugl], {
        title: "Godkjent",
        body: `Så fint! Du fikk ${formatKr(payout.amountKr)}.`,
        tags: "tada",
      });
    });
    return;
  }
  if (action === "mark-paid") {
    await commit(() => markPaid(state, button.dataset.id));
    return;
  }
  if (action === "save-reminder") {
    await commit(async () => {
      const weekday = Number(document.querySelector("#remind-day").value);
      const hour = Number(document.querySelector("#remind-hour").value);
      setFuglReminder(state, weekday, hour);
      if (mode === "cloud") {
        const { error } = await client.rpc("set_my_reminder", { weekday, hour });
        if (error) throw error;
      }
      ui.notice = "Påminnelsen er lagret.";
    });
    return;
  }
  if (action === "clear-reminder") {
    await commit(async () => {
      state.settings.fuglReminderWeekday = null;
      state.settings.fuglReminderHour = null;
      if (mode === "cloud") {
        const { error } = await client.rpc("set_my_reminder", { weekday: null, hour: null });
        if (error) throw error;
      }
    });
    return;
  }
  if (action === "test-notify") {
    const settings = readSettings(document.querySelector("[data-form=save-settings]"));
    updateSettings(state, settings);
    await persist();
    const sent = await publish(topics(state.settings.ntfyNils, state.settings.ntfyMor, state.settings.ntfyFugl), {
      title: "Test fra Fugls oppgaver",
      body: "Varslet virker. Da er telefonen klar.",
      tags: "hatched_chick",
    });
    ui.notice = sent ? "Testvarselet er sendt." : "Fant ingen emner, eller ntfy svarte ikke.";
    render();
  }
}

async function onSubmit(form) {
  const kind = form.dataset.form;
  if (kind === "add-chore") {
    await commit(() => {
      const result = upsertChore(state, { title: form.title.value, amountKr: form.amount.value });
      if (!changed(result)) return false;
      form.reset();
    });
    return;
  }
  if (kind === "add-duty") {
    await commit(() => {
      const result = upsertDuty(state, { title: form.title.value });
      if (!changed(result)) return false;
    });
    return;
  }
  if (kind === "save-chore") {
    await commit(() => {
      const result = upsertChore(state, readChoreForm(form));
      if (!changed(result)) return false;
      ui.screen = null;
    });
    return;
  }
  if (kind === "save-duty") {
    await commit(() => {
      const result = upsertDuty(state, { id: form.dataset.id || undefined, position: form.dataset.position === "" ? undefined : Number(form.dataset.position), title: form.title.value });
      if (!changed(result)) return false;
      ui.screen = null;
    });
    return;
  }
  if (kind === "save-settings") {
    await commit(() => {
      updateSettings(state, readSettings(form));
      ui.notice = "Innstillingene er lagret.";
    });
    return;
  }
  if (kind === "add-email") {
    await commit(() => {
      const email = form.email.value.trim().toLowerCase();
      if (!email.includes("@")) {
        ui.error = "Skriv en ekte e-postadresse.";
        return false;
      }
      state.allowedEmails = state.allowedEmails.filter((item) => item.email !== email);
      state.allowedEmails.push({ email, role: form.role.value, displayName: form.displayName.value.trim() });
    });
    return;
  }
  if (kind === "send-back") {
    const ids = [...form.querySelectorAll("input[name=back]:checked")].map((input) => input.value);
    await commit(async () => {
      const result = sendBack(state, form.dataset.period, ids, form.note.value, today());
      if (!changed(result)) return false;
      const period = state.periods[form.dataset.period];
      const weekItems = state.instances.filter((item) => item.periodId === form.dataset.period);
      const names = result.instances.map((item) => occurrenceLabel(item, weekItems, state.chores)).join(", ");
      const ending = result.missed ? " Uken er over, så dette gir ingen penger." : " Du kan rette det og sende inn på nytt.";
      await tell([state.settings.ntfyFugl], {
        title: "Se på oppgaven igjen",
        body: `${result.note}\n\nGjelder: ${names}.${ending}`,
        tags: "pencil",
      });
      ui.notice = result.missed ? "Uken er over. Oppgavene gir ingen penger." : "Sendt tilbake til Fugl.";
    });
  }
}

function readSettings(form) {
  return {
    bonusChores: form.bonusChores.value,
    bonusAmount: form.bonusAmount.value,
    anchorDate: form.anchorDate.value,
    cycleDays: form.cycleDays.value,
    stayDays: form.stayDays.value,
    payerMode: form.payerMode.value,
    reminderWeekday: form.reminderWeekday.value,
    reminderHour: form.reminderHour.value,
    ntfyNils: form.ntfyNils.value,
    ntfyMor: form.ntfyMor.value,
    ntfyFugl: form.ntfyFugl.value,
  };
}

function startConfetti() {
  const canvas = document.querySelector("#confetti");
  if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const context = canvas.getContext("2d");
  const pieces = Array.from({ length: 36 }, () => ({
    x: Math.random(),
    y: Math.random() * -0.2,
    s: 4 + Math.random() * 6,
    v: 0.004 + Math.random() * 0.008,
    color: ["#ffc83d", "#ff7455", "#ffb3c0", "#3cb371", "#fff"][Math.floor(Math.random() * 5)],
  }));
  let frame = 0;
  const tick = () => {
    if (!document.body.contains(canvas) || frame > 80) return;
    canvas.width = canvas.clientWidth;
    canvas.height = canvas.clientHeight;
    context.clearRect(0, 0, canvas.width, canvas.height);
    for (const piece of pieces) {
      piece.y += piece.v;
      context.fillStyle = piece.color;
      context.fillRect(piece.x * canvas.width, piece.y * canvas.height, piece.s, piece.s * 0.6);
    }
    frame += 1;
    requestAnimationFrame(tick);
  };
  tick();
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

boot();
