import { birdMarkup, flameMarkup, nestMarkup } from "./bird.js";
import {
  birdProgress,
  bonusProgress,
  coinCount,
  effectiveReminder,
  formatDate,
  formatKr,
  formatRange,
  groupsOf,
  installOffer,
  occurrenceLabel,
  instanceSort,
  isHere,
  nextPeriodStart,
  payerFor,
  payerName,
  periodForDate,
  periodSummaries,
  safeImage,
  stats,
  streakInfo,
  weekdayName,
  weekdayOf,
} from "./logic.js";

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

const e = escapeHtml;
const STATUS = {
  pagar: "Pågår",
  kommer: "Kommer",
  fullfort: "Hel uke",
  venter: "Venter på godkjenning",
  delvis: "Delvis",
  "ikke-fullfort": "Ikke fullført",
};

function dayLabel(iso) {
  return `${weekdayName(weekdayOf(iso))} ${formatDate(iso)}`;
}

export function renderApp(vm) {
  if (vm.authView === "loading") return `<main class="login"><p>Laster…</p></main>`;
  if (vm.authView === "login") return `${notice(vm)}${loginView(vm)}`;
  if (vm.authView === "denied") return deniedView(vm);
  const role = vm.preview ? "child" : vm.role;
  const body = role === "parent" ? parentView(vm) : childView(vm);
  return `${notice(vm)}${body}${celebrateOverlay(vm)}`;
}

function celebrateOverlay(vm) {
  if (!vm.celebrate) return "";
  const bird = birdProgress(streakInfo(vm.state, vm.today).completedWeeks);
  return `
    <div class="overlay">
      <div class="celebrate">
        <canvas id="confetti"></canvas>
        ${birdMarkup(bird.current.id, "happy")}
        <h2>${e(vm.celebrate.title)}</h2>
        <p>${e(vm.celebrate.text)}</p>
        <button class="primary" type="button" data-action="close-celebrate">Hurra</button>
      </div>
    </div>`;
}

function birdButton(kind, inner, hello, label = "Hei") {
  const bubble = hello ? `<span class="speech" role="status">Du er en fugl!</span>` : "";
  const mascot = kind === "mascot";
  return `<button type="button" class="bird-hit${mascot ? " bird-hit-mascot" : ""}" data-action="bird-hello" aria-label="${e(label)}">${inner}${bubble}</button>`;
}

// Googles «G» slik Google selv tegner den på innloggingsknapper. Fargene skal ikke endres.
const GOOGLE_G = `<svg class="google-g" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>`;

function loginView(vm) {
  return `
    <main class="login">
      ${birdButton("logo", `<img class="logo login-logo" src="./icons/icon-512.png" alt="">`, vm.birdHello === "logo")}
      <h1>Fugleappen</h1>
      <p>På iPhone-hjemskjermen bruker du e-postkoden. Den logges inn her i appen.</p>
      ${installBlock(vm)}
      <label class="field"><span>E-post</span><input id="login-email" type="email" autocomplete="username" value="${e(vm.pendingEmail || "")}" placeholder="navn@gmail.com"></label>
      <button class="primary" data-action="send-code" type="button">Send kode</button>
      ${vm.codeSent ? `
        <label class="field code-field"><span>Kode fra e-posten</span><input id="login-code" inputmode="numeric" autocomplete="one-time-code" placeholder="123456"></label>
        <button class="ghost" data-action="verify-code" type="button">Logg inn med kode</button>
      ` : ""}
      <div class="or"><span>eller</span></div>
      <button class="google-btn" data-action="login" type="button">${GOOGLE_G}<span>Logg inn med Google</span></button>
      <p class="tiny google-hint">Google kan havne i Safari. Koden virker fra hjemskjerm-ikonet.</p>
    </main>`;
}

function installBlock(vm, card = false) {
  const offer = installOffer(vm.install);
  if (offer === "none") return "";
  const box = card ? "card install" : "install";
  if (offer === "prompt") {
    return `
      <section class="${box}">
        <p class="tiny">Legg appen på hjemskjermen, så åpner den uten nettleseren rundt.</p>
        <button class="ghost" type="button" data-action="install">Installer app</button>
      </section>`;
  }
  return `
    <details class="${box}">
      <summary>Legg appen på Hjem-skjerm</summary>
      <ol>
        <li>Trykk på Del-knappen, firkanten med pil opp. Ser du den ikke, trykk på «…» først.</li>
        <li>Velg «Legg til på Hjem-skjerm», og trykk «Legg til».</li>
        <li>Åpne Fugleappen fra ikonet på hjemskjermen.</li>
      </ol>
      <p class="tiny">Logg inn fra ikonet. Innlogging i Safari blir ikke med til appen.</p>
    </details>`;
}

function accountLine(vm) {
  if (vm.mode !== "cloud") return "";
  const role = vm.role === "parent" ? "Forelder" : vm.role === "child" ? "Fugl" : "ingen rolle";
  return `<p class="account">Innlogget som ${e(vm.email || "ukjent e-post")} · ${role}</p>`;
}

function deniedView(vm) {
  return `
    <main class="login">
      ${birdMarkup("base", "calm")}
      <h1>Ingen rolle</h1>
      <p class="account">Innlogget som ${e(vm.email || "ukjent e-post")} · ingen rolle</p>
      <p>${e(vm.error || "E-posten ligger ikke i familielisten, så ingenting kan lagres.")}</p>
      <button class="primary" data-action="logout" type="button">Logg ut</button>
    </main>`;
}

function notice(vm) {
  const local = vm.mode === "local"
    ? `<div class="local-banner"><strong>Ikke innlogget.</strong> Prøvemodus: endringer lagres bare på denne telefonen, ikke i Supabase.
        <div class="roles">
          <button type="button" data-action="role" data-role="child" class="${vm.role === "child" && !vm.preview ? "on" : ""}">Fugl</button>
          <button type="button" data-action="role" data-role="parent" class="${vm.role === "parent" && !vm.preview ? "on" : ""}">Forelder</button>
        </div>
      </div>`
    : "";
  const error = vm.error && vm.authView !== "denied" ? `<div class="note">${e(vm.error)}</div>` : "";
  const ok = vm.notice ? `<div class="note ok">${e(vm.notice)}</div>` : "";
  return local + error + ok;
}

function weekBanner(state, today, role) {
  const settings = state.settings;
  const here = isHere(today, settings);
  const current = periodForDate(today, settings);
  const next = nextPeriodStart(today, settings);
  const who = role === "parent" ? "Fugl er" : "Du er";
  if (here && current) {
    return `<section class="banner"><strong>${who} hos Mamma og Nils denne uken</strong><p>${e(formatRange(current.start, current.end))}</p></section>`;
  }
  if (today < settings.anchorDate) {
    return `<section class="banner away"><strong>Første uke har ikke startet</strong><p>Den starter ${e(dayLabel(settings.anchorDate))}.</p></section>`;
  }
  return `<section class="banner away"><strong>${who} ikke hos Mamma og Nils denne uken</strong><p>Neste uke starter ${e(dayLabel(next))}.</p></section>`;
}

function childView(vm) {
  const tab = vm.tab === "meg" ? "meg" : "oppgaver";
  return `
    ${tab === "meg" ? childMine(vm) : childTasks(vm)}
    <nav class="dock two" aria-label="Sider">
      ${dockButton("oppgaver", "Oppgaver", tab)}
      ${dockButton("meg", "Meg", tab)}
    </nav>
  `;
}

function childTasks(vm) {
  const { state, today } = vm;
  const current = periodForDate(today, state.settings);
  const open = current
    ? state.instances.filter((item) => item.periodId === current.id && item.status === "open").sort(instanceSort)
    : [];
  const pending = current ? state.instances.filter((item) => item.periodId === current.id && item.status === "pending") : [];
  const missed = current ? state.instances.filter((item) => item.periodId === current.id && item.status === "missed") : [];
  const approved = current ? state.instances.filter((item) => item.periodId === current.id && item.status === "approved") : [];
  const here = current && isHere(today, state.settings);
  return `
    ${childHeader(vm)}
    ${vm.preview ? `<button class="text-btn" type="button" data-action="preview">Tilbake til forelder</button>` : ""}
    ${weekBanner(state, today, "child").replace('class="banner', 'class="banner compact')}
    ${current?.feedback ? `<div class="note"><strong>Fra en forelder</strong><p>${e(current.feedback)}</p></div>` : ""}
    ${here ? childLists(vm, current, open, pending, missed, approved) : ""}
  `;
}

function childMine(vm) {
  const { state, today } = vm;
  const current = periodForDate(today, state.settings);
  const numbers = stats(state);
  const streak = streakInfo(state, today);
  const bird = birdProgress(streak.completedWeeks);
  const bonus = bonusProgress(state, current);
  const missed = current ? state.instances.filter((item) => item.periodId === current.id && item.status === "missed") : [];
  const open = current ? state.instances.filter((item) => item.periodId === current.id && item.status === "open") : [];
  const unchecked = open.filter((item) => !item.checked);
  const failed = current?.closed && missed.length > 0;
  return `
    ${childHeader(vm)}
    ${vm.mode === "cloud" ? `<button class="text-btn" type="button" data-action="logout">Logg ut</button>` : ""}
    ${accountLine(vm)}
    ${vm.preview ? `<button class="text-btn" type="button" data-action="preview">Tilbake til forelder</button><div class="note">Forhåndsvisning. Ingenting lagres.</div>` : ""}
    <section class="hero">
      <article class="stat streak">
        <div class="badge">${flameMarkup()}<b>${streak.streak}</b></div>
        <div><p class="muted">uker på rad</p><p class="tiny">${streak.completedWeeks === 0 ? "ingen hel uke" : streak.completedWeeks === 1 ? "1 hel uke" : `${streak.completedWeeks} hele uker`}</p></div>
      </article>
      <article class="stat">
        <p class="num">${e(formatKr(numbers.earned))}</p>
        <p class="muted">opptjent</p>
        <p class="tiny">Utbetalt ${e(formatKr(numbers.paid))}</p>
        <p class="tiny">Ikke utbetalt ${e(formatKr(numbers.unpaid))}</p>
      </article>
    </section>
    <section class="mascot">
      ${birdMarkup(bird.current.id, "calm", true)}
      <div>
        ${bird.current.name === "Fuglen" ? "" : `<p class="lede">${e(bird.current.name)}</p>`}
        <p class="tiny">${bird.next ? `Neste antrekk: ${e(bird.next.name)} etter ${bird.remaining} hele ${bird.remaining === 1 ? "uke" : "uker"}.` : "Alle antrekkene er låst opp."}</p>
        ${bonusBlock(bonus, numbers.pendingKr)}
        ${nestMarkup(coinCount(numbers.earned))}
      </div>
    </section>
    ${weekRules(current, today, state.settings, unchecked, failed, streak)}
    ${vm.role === "parent" ? "" : reminderCard(state)}
    ${installBlock(vm, true)}
  `;
}

function childHeader(vm) {
  const bird = birdProgress(streakInfo(vm.state, vm.today).completedWeeks);
  return `
    <header class="top compact">
      ${birdButton("logo", `<img class="logo" src="./icons/icon-192.png" alt="">`, vm.birdHello === "logo")}
      <div><h1>Hei, Fugl</h1></div>
      ${birdButton("mascot", birdMarkup(bird.current.id, vm.celebrate ? "happy" : "calm", true), vm.birdHello === "mascot")}
    </header>
  `;
}

function weekRules(current, today, settings, unchecked, failed, streak) {
  const here = current && isHere(today, settings);
  const lines = [];
  if (streak.pendingWouldQualify) lines.push("Streaken oppdateres når uken er godkjent.");
  if (failed) lines.push("Denne uken ble ikke hel, så streaken starter på nytt.");
  lines.push("En hel uke teller når alt er sendt inn innen fredagen og godkjent.");
  if (!here) lines.push("Når uken starter, får du en ny liste. Ingenting blir med fra forrige uke.");
  else if (current.closed) lines.push("Uken er sendt inn. Neste uke starter med en helt ny liste.");
  else if (unchecked.length) lines.push(`${unchecked.length} ${unchecked.length === 1 ? "oppgave" : "oppgaver"} som ikke er huket av, blir stengt og gir ingen penger. Neste uke starter på nytt.`);
  else lines.push("Alt du har huket av, sendes til en forelder. Neste uke starter på nytt.");
  return `<section class="card"><h3>Slik virker uken</h3>${lines.map((line) => `<p class="tiny">${e(line)}</p>`).join("")}</section>`;
}

function bonusBlock(bonus, pendingKr) {
  if (!bonus.need || !bonus.amount) {
    return pendingKr ? `<p class="tiny">Venter på godkjenning: ${e(formatKr(pendingKr))}</p>` : "";
  }
  const text = bonus.awarded
    ? `Du fikk bonusen på ${formatKr(bonus.amount)} denne uken.`
    : `${bonus.have} av ${bonus.need} godkjent. Bonus ${formatKr(bonus.amount)} når ${bonus.need} oppgaver er godkjent.`;
  return `<p class="tiny">${e(text)}${pendingKr ? ` Venter på godkjenning: ${e(formatKr(pendingKr))}.` : ""}</p>`;
}

function childLists(vm, current, open, pending, missed, approved) {
  const closed = current.closed;
  const checked = open.filter((item) => item.checked);
  const sum = checked.reduce((total, item) => total + item.amountKr, 0);
  return `
    ${open.map((item) => choreCard(item, vm, !vm.preview)).join("")}
    ${!closed ? choiceSection(vm.state, current) : ""}
    ${pending.length ? `<h2 class="section-title">Venter</h2>${pending.map((item) => choreCard(item, vm, false)).join("")}` : ""}
    ${approved.length ? `<h2 class="section-title">Godkjent</h2>${approved.map((item) => choreCard(item, vm, false)).join("")}` : ""}
    ${missed.length ? `<h2 class="section-title">Ikke gjort</h2>${missed.map((item) => choreCard(item, vm, false)).join("")}` : ""}
    ${dutiesBlock(vm)}
    ${closed || vm.preview || !open.length ? "" : `<button class="primary sticky above-dock" type="button" data-action="submit-week" data-period="${e(current.id)}" ${checked.length ? "" : "disabled"}>
      ${checked.length ? `Fullfør uke · ${e(formatKr(sum))}` : "Huk av det du har gjort"}
    </button>`}
  `;
}

function choiceSection(state, period) {
  const cards = groupsOf(state.chores).map((group) => {
    const taken = new Set(state.instances.filter((item) => item.periodId === period.id).map((item) => item.choreId));
    const chosen = (period.picks[group.name] || []).length;
    return { ...group, remaining: group.chores.filter((chore) => !taken.has(chore.id)), chosen };
  }).filter((group) => group.remaining.length && group.chosen < group.pick);
  if (!cards.length) return "";
  return cards.map((group) => `
    <h2 class="section-title">Velg ${group.pick - group.chosen} av disse</h2>
    ${group.remaining.map((chore) => `
      <article class="chore">
        <div class="chore-body">
          <div class="chore-top"><h2>${e(occurrenceLabel(chore, group.chores))}</h2><span class="price">${e(formatKr(chore.amountKr))}</span></div>
          <button class="ghost" type="button" data-action="pick" data-id="${e(chore.id)}">Velg denne</button>
        </div>
      </article>`).join("")}
  `).join("");
}

function choreCard(item, vm, interactive) {
  const peers = vm.state.instances.filter((other) => other.periodId === item.periodId);
  const title = occurrenceLabel(item, peers, vm.state.chores);
  const criteria = item.doneCriteria || [];
  const open = item.status === "open";
  const badge = item.status === "pending" ? `<span class="pill coral">Venter</span>`
    : item.status === "approved" ? `<span class="pill green">Godkjent</span>`
    : item.status === "missed" ? `<span class="pill grey">Ikke gjort</span>`
    : `<span class="price">${e(formatKr(item.amountKr))}</span>`;
  const area = item.egetOmrade ? `<span class="pill">Ditt område</span>` : "";
  const howtoOpen = vm.howtoId === item.id;
  const image = safeImage(item.instructionImage);
  return `
    <article class="chore ${e(item.status)}">
      <button class="check" type="button" data-action="toggle" data-id="${e(item.id)}" aria-pressed="${item.checked ? "true" : "false"}" ${open && interactive ? "" : "disabled"} aria-label="${item.checked ? "Ferdig" : "Ikke ferdig"}: ${e(title)}">
        <span class="box"></span>
      </button>
      <div class="chore-body">
        <div class="chore-top"><h2>${e(title)}</h2>${badge}</div>
        <div class="inline">${area}</div>
        ${item.reviewNote ? `<p class="warn">${e(item.reviewNote)}</p>` : ""}
        ${criteria.length && open ? `<div class="criteria">${criteria.map((line) => `
          <button type="button" class="${item.criteriaDone.includes(line) ? "on" : ""}" data-action="criterion" data-id="${e(item.id)}" data-criterion="${encodeURIComponent(line)}">${item.criteriaDone.includes(line) ? "✓ " : ""}${e(line)}</button>
        `).join("")}</div>` : ""}
        ${interactive && open ? `<div class="moves">
          <button class="tiny-btn" type="button" data-action="up" data-id="${e(item.id)}">Opp</button>
          <button class="tiny-btn" type="button" data-action="down" data-id="${e(item.id)}">Ned</button>
          ${item.choiceGroup && !item.checked ? `<button class="tiny-btn" type="button" data-action="unpick" data-id="${e(item.id)}">Velg bort</button>` : ""}
        </div>` : ""}
        ${item.instructions || image ? `<button class="text-btn" type="button" data-action="howto" data-id="${e(item.id)}">Slik gjør du det</button>` : ""}
        ${howtoOpen ? `<div class="howto"><p>${e(item.instructions || "")}</p>${image ? `<img src="${e(image)}" alt="">` : ""}</div>` : ""}
      </div>
    </article>`;
}

function dutiesBlock(vm) {
  const duties = vm.state.duties.filter((duty) => duty.active).sort((a, b) => a.position - b.position);
  if (!duties.length) return "";
  const checks = vm.state.dutyChecks[vm.today] || {};
  return `
    <h2 class="section-title">Hverdagsplikter</h2>
    ${duties.map((duty) => `
      <article class="duty">
        <button class="check" type="button" data-action="duty" data-id="${e(duty.id)}" aria-pressed="${checks[duty.id] ? "true" : "false"}" aria-label="${e(duty.title)}">
          <span class="box"></span>
        </button>
        <div class="duty-body"><h2>${e(duty.title)}</h2></div>
      </article>`).join("")}
  `;
}

function reminderCard(state) {
  const settings = state.settings;
  const own = settings.fuglReminderWeekday != null && settings.fuglReminderHour != null;
  const when = effectiveReminder(settings);
  const options = [0, 1, 2, 3, 4, 5, 6].map((day) => `<option value="${day}" ${day === when.weekday ? "selected" : ""}>${e(weekdayName(day))}</option>`).join("");
  const hours = Array.from({ length: 24 }, (_, hour) => `<option value="${hour}" ${hour === when.hour ? "selected" : ""}>${String(hour).padStart(2, "0")}:00</option>`).join("");
  return `
    <section class="card">
      <h3>Påminn meg</h3>
      <p class="tiny">${own ? "Du har valgt din egen tid." : "Du bruker tiden foreldrene har satt."} Vi sender et vennlig dytt hvis noe gjenstår.</p>
      <div class="add-row">
        <select id="remind-day" aria-label="Dag">${options}</select>
        <select id="remind-hour" aria-label="Klokkeslett">${hours}</select>
      </div>
      <button class="ghost" type="button" data-action="save-reminder">Lagre påminnelse</button>
      ${own ? `<button class="text-btn" type="button" data-action="clear-reminder">Bruk foreldrenes tid</button>` : ""}
    </section>`;
}

function parentView(vm) {
  if (vm.screen?.type === "chore") return `${accountLine(vm)}${choreEditor(vm.screen.chore)}`;
  if (vm.screen?.type === "duty") return `${accountLine(vm)}${dutyEditor(vm.screen.duty)}`;
  const tabs = {
    oppgaver: choresTab(vm),
    godkjenning: approveTab(vm),
    penger: moneyTab(vm),
    uker: weeksTab(vm),
    mer: settingsTab(vm),
  };
  const pending = vm.state.instances.filter((item) => item.status === "pending").length;
  return `
    <header class="top">
      ${birdButton("logo", `<img class="logo" src="./icons/icon-192.png" alt="">`, vm.birdHello === "logo")}
      <div>
        <h1>Forelder</h1>
        <p class="lede">${e(vm.memberName || "Mamma og Nils")}</p>
        ${vm.mode === "cloud" ? "" : `<p class="tiny">Ikke innlogget · prøver som forelder</p>`}
      </div>
    </header>
    ${accountLine(vm)}
    <button class="text-btn" type="button" data-action="preview">Se Fugls side</button>
    ${weekBanner(vm.state, vm.today, "parent")}
    ${tabs[vm.tab] || tabs.oppgaver}
    <nav class="dock">
      ${dockButton("oppgaver", "Oppgaver", vm.tab)}
      ${dockButton("godkjenning", `Godkjenn${pending ? ` <span class="dot">${pending}</span>` : ""}`, vm.tab, true)}
      ${dockButton("penger", "Penger", vm.tab)}
      ${dockButton("uker", "Uker", vm.tab)}
      ${dockButton("mer", "Mer", vm.tab)}
    </nav>`;
}

function dockButton(tab, label, current, html = false) {
  return `<button type="button" data-action="tab" data-tab="${tab}" class="${current === tab ? "on" : ""}">${html ? label : e(label)}</button>`;
}

function choresTab(vm) {
  const chores = vm.state.chores.slice().sort((a, b) => a.position - b.position);
  const duties = vm.state.duties.slice().sort((a, b) => a.position - b.position);
  const current = periodForDate(vm.today, vm.state.settings);
  const done = current ? vm.state.instances.filter((item) => item.periodId === current.id && (item.checked || item.status === "pending" || item.status === "approved")).length : 0;
  const total = current ? vm.state.instances.filter((item) => item.periodId === current.id && item.status !== "missed").length : 0;
  return `
    <section class="card">
      <h3>Oppgaver</h3>
      <p class="tiny">${current ? `Fugl har huket av ${done} denne uken.` : "Ingen aktiv uke nå."} Endringer i åpne oppgaver sees med en gang. En innsendt eller stengt uke endres ikke. Neste uke får en ny liste. Trykk «En gang til» for å ha samme oppgave to ganger. De vises som (1/2) og (2/2).</p>
      ${chores.map((chore) => `
        <div class="edit-row">
          <button class="tiny-btn" type="button" data-action="chore-up" data-id="${e(chore.id)}" aria-label="Flytt opp">↑</button>
          <button class="tiny-btn" type="button" data-action="chore-down" data-id="${e(chore.id)}" aria-label="Flytt ned">↓</button>
          <button class="edit-main" type="button" data-action="edit-chore" data-id="${e(chore.id)}">
            <span>${e(occurrenceLabel(chore, chores))}</span><span class="price">${e(formatKr(chore.amountKr))}</span>
          </button>
        </div>
        <p class="tiny"><button class="text-btn" type="button" data-action="duplicate-chore" data-id="${e(chore.id)}">En gang til</button>${chore.egetOmrade ? " Eget område." : ""}${chore.choiceGroup ? ` Valggruppe ${e(chore.choiceGroup)}, velg ${chore.choicePick}.` : ""}</p>
      `).join("")}
      <form class="add-row" data-form="add-chore">
        <input name="title" placeholder="Ny oppgave" maxlength="80" required aria-label="Ny oppgave">
        <input name="amount" inputmode="numeric" value="40" aria-label="Kroner" style="max-width:88px">
        <button class="ghost" type="submit">Legg til</button>
      </form>
    </section>
    <section class="card">
      <h3>Hverdagsplikter</h3>
      <p class="tiny">Korte ting som hører med i hverdagen. Ingen lønn, og de teller ikke på Fullfør uke.</p>
      ${duties.map((duty) => `
        <div class="edit-row">
          <button class="tiny-btn" type="button" data-action="duty-up" data-id="${e(duty.id)}">↑</button>
          <button class="tiny-btn" type="button" data-action="duty-down" data-id="${e(duty.id)}">↓</button>
          <button class="edit-main" type="button" data-action="edit-duty" data-id="${e(duty.id)}"><span>${e(duty.title)}</span></button>
        </div>`).join("")}
      <form class="add-row" data-form="add-duty">
        <input name="title" placeholder="Ny hverdagsplikt" maxlength="80" required aria-label="Ny hverdagsplikt">
        <button class="ghost" type="submit">Legg til</button>
      </form>
    </section>`;
}

function choreEditor(chore) {
  const isNew = !chore?.id;
  const criteria = (chore?.doneCriteria || []).join("\n");
  return `
    <button class="text-btn" type="button" data-action="close-screen">Tilbake</button>
    <form class="card stack ${chore?.egetOmrade ? "is-area" : ""}" data-form="save-chore" data-id="${e(chore?.id || "")}" data-position="${chore?.position ?? ""}" data-image="${e(chore?.instructionImage || "")}">
      <h3>${isNew ? "Ny oppgave" : "Rediger oppgave"}</h3>
      <label class="field"><span>Navn</span><input name="title" required maxlength="80" value="${e(chore?.title || "")}"></label>
      <label class="field"><span>Beløp i kroner</span><input name="amount" inputmode="numeric" required value="${chore?.amountKr ?? 40}"></label>
      <label class="field"><span>Ferdig når (ett punkt per linje)</span><textarea name="criteria" rows="4" placeholder="Speil klart">${e(criteria)}</textarea></label>
      <label class="field"><span>Slik gjør du det</span><textarea name="instructions" rows="4">${e(chore?.instructions || "")}</textarea></label>
      <label class="field"><span>Bilde, hvis hun trenger det</span><input name="image" type="file" accept="image/*"></label>
      <img class="preview" alt="" ${chore?.instructionImage ? `src="${e(safeImage(chore.instructionImage) || "")}"` : "hidden"}>
      <button class="text-btn" type="button" data-action="remove-image">Fjern bildet</button>
      <label class="checkline"><input name="eget" type="checkbox" ${chore?.egetOmrade ? "checked" : ""}> Eget område, samme hver uke</label>
      <div class="group-fields">
        <label class="field"><span>Valggruppe</span><input name="group" value="${e(chore?.choiceGroup || "")}" placeholder="La stå tom hvis den alltid skal med"></label>
        <label class="field"><span>Hvor mange skal hun velge i gruppen?</span><input name="pick" inputmode="numeric" value="${chore?.choicePick || 1}"></label>
      </div>
      <button class="primary" type="submit">Lagre</button>
      ${isNew ? "" : `<button class="ghost danger" type="button" data-action="delete-chore" data-id="${e(chore.id)}">Slett oppgaven</button>`}
    </form>`;
}

function dutyEditor(duty) {
  return `
    <button class="text-btn" type="button" data-action="close-screen">Tilbake</button>
    <form class="card stack" data-form="save-duty" data-id="${e(duty?.id || "")}" data-position="${duty?.position ?? ""}">
      <h3>Hverdagsplikt</h3>
      <label class="field"><span>Navn</span><input name="title" required maxlength="80" value="${e(duty?.title || "")}"></label>
      <button class="primary" type="submit">Lagre</button>
      ${duty?.id ? `<button class="ghost danger" type="button" data-action="delete-duty" data-id="${e(duty.id)}">Slett</button>` : ""}
    </form>`;
}

function approveTab(vm) {
  const groups = new Map();
  for (const item of vm.state.instances) {
    if (item.status !== "pending") continue;
    if (!groups.has(item.periodId)) groups.set(item.periodId, []);
    groups.get(item.periodId).push(item);
  }
  if (!groups.size) return `<section class="card"><h3>Godkjenning</h3><p>Ingenting venter. Så ryddig!</p></section>`;
  return [...groups.entries()].map(([periodId, items]) => {
    const period = vm.state.periods[periodId];
    const over = vm.today > period.end;
    return `
      <form class="card stack" data-form="send-back" data-period="${e(periodId)}">
        <h3>${e(formatRange(period.start, period.end))}</h3>
        <p class="tiny">${over ? "Uken er over. Hvis du sender tilbake, gir oppgaven ingen penger og flyttes ikke videre." : "Send tilbake først hvis noe må gjøres på nytt. Godkjenn tar alt som fortsatt venter."} ${e(payerName(payerFor(period, vm.state.settings)))} betaler det som godkjennes.</p>
        ${items.map((item) => `
          <label class="checkline"><input type="checkbox" name="back" value="${e(item.id)}"> ${e(occurrenceLabel(item, items, vm.state.chores))} · ${e(formatKr(item.amountKr))}</label>
        `).join("")}
        <label class="field"><span>Beskjed hvis noe må gjøres på nytt</span><textarea name="note" rows="3" placeholder="Speilet er ikke klart."></textarea></label>
        <button class="primary" type="button" data-action="approve" data-period="${e(periodId)}">Godkjenn det som venter</button>
        <button class="ghost" type="submit">${over ? "Avvis valgte" : "Send valgte tilbake"}</button>
      </form>`;
  }).join("");
}

function moneyTab(vm) {
  const numbers = stats(vm.state);
  const payouts = vm.state.payouts.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return `
    <section class="card">
      <h3>Ikke utbetalt</h3>
      <p class="num">${e(formatKr(numbers.unpaid))}</p>
      <p class="tiny">Opptjent ${e(formatKr(numbers.earned))}. Utbetalt ${e(formatKr(numbers.paid))}.</p>
    </section>
    ${payouts.map((payout) => {
      const period = vm.state.periods[payout.periodId];
      return `
        <article class="card">
          <div class="row"><strong>${e(formatKr(payout.amountKr))}</strong><span class="pill ${payout.paid ? "green" : "coral"}">${payout.paid ? "Betalt" : "Ikke betalt"}</span></div>
          <p class="tiny">${period ? e(formatRange(period.start, period.end)) : ""} · ${e(payerName(payout.payer))} betaler${payout.bonusKr ? ` · inkludert bonus ${e(formatKr(payout.bonusKr))}` : ""}</p>
          <p class="tiny">${(payout.detail || []).map((line) => `${e(line.title)} ${e(formatKr(line.amountKr))}`).join(" · ")}</p>
          ${payout.paid ? "" : `<button class="ghost" type="button" data-action="mark-paid" data-id="${e(payout.id)}">Marker som betalt</button>`}
        </article>`;
    }).join("") || `<p class="help">Ingen utbetalinger ennå.</p>`}
  `;
}

function weeksTab(vm) {
  const rows = periodSummaries(vm.state, vm.today).filter((row) => row.period.start <= vm.today);
  if (!rows.length) return `<section class="card"><h3>Uker</h3><p>Ingen uker ennå.</p></section>`;
  return `<section class="card history"><h3>Uker</h3>${rows.map(({ period, instances, status }) => `
    <details>
      <summary>${e(formatRange(period.start, period.end))} · ${e(STATUS[status] || status)}</summary>
      <label class="field"><span>Hvem betaler denne uken?</span>
        <select data-action="payer" data-period="${e(period.id)}">
          <option value="" ${period.payerOverride ? "" : "selected"}>Standard (${e(payerName(payerFor({ ...period, payerOverride: null }, vm.state.settings)))})</option>
          <option value="nils" ${period.payerOverride === "nils" ? "selected" : ""}>Nils</option>
          <option value="mor" ${period.payerOverride === "mor" ? "selected" : ""}>Mamma</option>
        </select>
      </label>
      ${instances.map((item) => `<p class="status-line"><span>${e(occurrenceLabel(item, instances, vm.state.chores))}</span><span>${e(STATUS_ITEM[item.status] || item.status)} · ${e(formatKr(item.amountKr))}</span></p>`).join("")}
    </details>
  `).join("")}</section>`;
}

const STATUS_ITEM = { open: "Åpen", pending: "Venter", approved: "Godkjent", missed: "Ikke gjort" };

function settingsTab(vm) {
  const settings = vm.state.settings;
  const dayOptions = (selected) => [0, 1, 2, 3, 4, 5, 6].map((day) => `<option value="${day}" ${Number(selected) === day ? "selected" : ""}>${e(weekdayName(day))}</option>`).join("");
  const emails = vm.state.allowedEmails || [];
  return `
    <form class="card stack" data-form="save-settings">
      <h3>Premie og ukeplan</h3>
      <label class="field"><span>Bonus når så mange oppgaver er godkjent i uken</span><input name="bonusChores" inputmode="numeric" value="${settings.bonusChores}"></label>
      <label class="field"><span>Bonusbeløp i kroner</span><input name="bonusAmount" inputmode="numeric" value="${settings.bonusAmount}"></label>
      <label class="field"><span>Første fredag</span><input name="anchorDate" type="date" value="${e(settings.anchorDate)}"></label>
      <label class="field"><span>Ny uke hver så mange dager</span><input name="cycleDays" inputmode="numeric" value="${settings.cycleDays}"></label>
      <label class="field"><span>Siste dag er så mange dager etter start (7 = fredag til fredag)</span><input name="stayDays" inputmode="numeric" value="${settings.stayDays}"></label>
      <label class="field"><span>Hvem betaler som standard?</span>
        <select name="payerMode">
          <option value="nils" ${settings.payerMode === "nils" ? "selected" : ""}>Alltid Nils</option>
          <option value="mor" ${settings.payerMode === "mor" ? "selected" : ""}>Alltid Mamma</option>
          <option value="alternate_nils" ${settings.payerMode === "alternate_nils" ? "selected" : ""}>Annenhver, Nils først</option>
          <option value="alternate_mor" ${settings.payerMode === "alternate_mor" ? "selected" : ""}>Annenhver, Mamma først</option>
        </select>
      </label>
      <label class="field"><span>Standard påminnelse</span>
        <span class="add-row">
          <select name="reminderWeekday">${dayOptions(settings.reminderWeekday)}</select>
          <select name="reminderHour">${Array.from({ length: 24 }, (_, hour) => `<option value="${hour}" ${settings.reminderHour === hour ? "selected" : ""}>${String(hour).padStart(2, "0")}:00</option>`).join("")}</select>
        </span>
      </label>
      <h3>Varsling med ntfy</h3>
      <p class="tiny">Lag et langt, hemmelig emne. Den som har emnet, kan lese varslene. Installer ntfy-appen og abonner på emnet.</p>
      ${topicField("ntfyNils", "Emne for Nils", settings.ntfyNils)}
      ${topicField("ntfyMor", "Emne for Mamma", settings.ntfyMor)}
      ${topicField("ntfyFugl", "Emne for Fugl", settings.ntfyFugl)}
      <button class="primary" type="submit">Lagre innstillinger</button>
      <button class="ghost" type="button" data-action="test-notify">Send testvarsel</button>
    </form>
    ${vm.mode === "cloud" ? `
      <section class="card">
        <h3>Familien</h3>
        <p class="tiny">Bare disse Google-kontoene kommer inn. Legg inn e-posten før de logger inn første gang.</p>
        ${emails.map((person) => `<div class="row"><span>${e(person.displayName || person.email)} · ${person.role === "child" ? "barn" : "forelder"}<br><span class="tiny">${e(person.email)}</span></span><button class="tiny-btn" type="button" data-action="delete-email" data-email="${e(person.email)}">Fjern</button></div>`).join("")}
        <form class="stack" data-form="add-email">
          <input name="email" type="email" required placeholder="navn@gmail.com" aria-label="E-post">
          <input name="displayName" placeholder="Navn" aria-label="Navn">
          <select name="role" aria-label="Rolle"><option value="parent">Forelder</option><option value="child">Barn</option></select>
          <button class="ghost" type="submit">Legg til</button>
        </form>
      </section>` : `<p class="tiny">Familielisten settes opp når Supabase er koblet på.</p>`}
    ${installBlock(vm, true)}
    ${vm.mode === "cloud" ? `<button class="ghost" type="button" data-action="logout">Logg ut</button>` : ""}
  `;
}

function topicField(name, label, value) {
  return `<label class="field"><span>${e(label)}</span><span class="add-row"><input name="${name}" value="${e(value || "")}" autocomplete="off"><button class="tiny-btn" type="button" data-action="topic" data-field="${name}">Lag</button></span></label>`;
}

