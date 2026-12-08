import { birdMarkup, flameMarkup, nestMarkup } from "./bird.js";
import {
  birdProgress,
  bonusProgress,
  CHORE_ICONS,
  childName,
  choreIcon,
  choresFor,
  coinCount,
  diffDays,
  dutiesFor,
  dutyDone,
  effectiveReminder,
  formatDate,
  formatShortDate,
  formatKr,
  formatMoment,
  formatRange,
  groupsOf,
  guessIcon,
  installOffer,
  instanceIcon,
  occurrenceLabel,
  PAY_LATE_DAYS,
  unpaidDays,
  unpaidLabel,
  WEEKS_SHOWN,
  weeksAchieved,
  goalProgress,
  GOAL_TITLE_MAX,
  LIMITS,
  adultsOf,
  approvalPreview,
  homeName,
  instanceSort,
  isHere,
  MAX_OPEN_MISSIONS,
  missionStage,
  missionsFor,
  nextPeriodStart,
  openMissions,
  payerFor,
  payerModes,
  payerName,
  periodForDate,
  planFor,
  periodSummaries,
  safeImage,
  streakInfo,
  THANKS_MAX,
  walletFor,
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
  tom: "Ingen oppgaver",
};

// En «?» ved en overskrift. app.js viser og skjuler forklaringen uten å tegne siden på nytt,
// så det som er skrevet i et skjema, blir stående. ui.helpOpen husker hvilke som er åpne.
function helpTitle(title, id, vm) {
  const open = vm.helpOpen?.has(id);
  return `<div class="help-head"><h3>${e(title)}</h3><button class="help-btn" type="button" data-action="help" data-id="${e(id)}" aria-expanded="${open ? "true" : "false"}" aria-controls="help-${e(id)}" aria-label="Forklaring: ${e(title)}">?</button></div>`;
}

function helpBox(id, vm, lines) {
  return `<div class="help-box" id="help-${e(id)}" ${vm.helpOpen?.has(id) ? "" : "hidden"}>${lines.filter(Boolean).map((line) => `<p>${e(line)}</p>`).join("")}</div>`;
}

function dayLabel(iso) {
  return `${weekdayName(weekdayOf(iso))} ${formatDate(iso)}`;
}

// Siste dag for å sende inn er periodens siste dag. Dagen etter stenges uken av seg selv.
export function deadlineText(today, end) {
  const days = diffDays(today, end);
  if (days <= 0) return "Siste dag i dag";
  if (days === 1) return "Siste dag i morgen";
  return `Siste dag ${weekdayName(weekdayOf(end))}, om ${days} dager`;
}

export function renderApp(vm) {
  if (vm.authView === "loading") return `<main class="login"><p>Laster…</p></main>`;
  if (vm.authView === "login") return `${notice(vm)}${loginView(vm)}`;
  if (vm.authView === "denied") return deniedView(vm);
  const role = vm.preview ? "child" : vm.role;
  const body = role === "parent" ? parentView(vm) : childView(vm);
  return `${notice(vm)}${invitesCard(vm)}${deletedFamiliesCard(vm)}${body}${celebrateOverlay(vm)}`;
}

function celebrateOverlay(vm) {
  if (!vm.celebrate) return "";
  const bird = birdProgress(streakInfo(vm.state, vm.today, vm.child?.id).completedWeeks);
  return `
    <div class="overlay">
      <div class="celebrate" role="dialog" aria-modal="true" aria-label="${e(vm.celebrate.title)}">
        <canvas id="confetti"></canvas>
        ${birdMarkup(bird.current.id, "happy")}
        <h2>${e(vm.celebrate.title)}</h2>
        <p>${e(vm.celebrate.text)}</p>
        ${vm.celebrate.quote ? `<blockquote class="thanks"><p>«${e(vm.celebrate.quote)}»</p><footer>Hilsen fra en forelder</footer></blockquote>` : ""}
        <button class="primary" type="button" data-action="close-celebrate">Hurra</button>
      </div>
    </div>`;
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
      <img class="login-logo" src="./icons/logo-staende.png" alt="" width="480" height="410">
      <h1 class="sr">KryssAv</h1>
      ${loginIntro()}
      ${installBlock(vm)}
      <label class="field"><span>E-post</span><input id="login-email" type="email" autocomplete="username" value="${e(vm.pendingEmail || "")}" placeholder="navn@gmail.com"></label>
      <button class="primary" data-action="send-code" type="button">Send kode</button>
      ${vm.codeSent ? `
        <label class="field code-field"><span>Kode fra e-posten</span><input id="login-code" inputmode="numeric" autocomplete="one-time-code" placeholder="123456"></label>
        <button class="ghost" data-action="verify-code" type="button">Logg inn med kode</button>
      ` : ""}
      <div class="or"><span>eller</span></div>
      <button class="google-btn" data-action="login" type="button">${GOOGLE_G}<span>Logg inn med Google</span></button>
      ${vm.install?.apple && vm.install?.standalone ? `<p class="tiny google-hint">På iPhone kan Google åpne Safari, og da blir du ikke logget inn her. Bruk koden fra e-posten.</p>` : ""}
      ${vm.codeLogin ? `
        <details class="advanced join" ${vm.codeOpen ? "open" : ""}>
          <summary>Har du fått en kode av en voksen?</summary>
          <p class="tiny">Da trenger du ingen e-post. Koden gjelder i 15 minutter.</p>
          ${joinCodeForm("Logg inn med koden")}
        </details>` : ""}
      <p class="tiny privacy-link"><a href="./personvern.html">Personvern</a></p>
    </main>`;
}

// Kort om appen for den som lander på innloggingen uten å vite hva den er.
function loginIntro() {
  return `
    <section class="login-intro" aria-label="Om appen">
      <p class="login-lead">Oppgaver hjemme som blir til lommepenger.</p>
      <ul>
        <li>Barna huker av oppgavene sine og ser hva uken er verdt.</li>
        <li>De voksne godkjenner uken og betaler, med Vipps om dere vil.</li>
        <li>Barna kan by på egne oppdrag og spare mot et mål. Det passer også når barna bor i to hjem.</li>
      </ul>
      <p class="tiny">Ingen reklame og ingen sporing. Logg inn med e-posten som er lagt inn i familien.</p>
    </section>`;
}

// Invitasjoner fra en familie. Ingen blir med uten å svare ja (SEC-06).
function invitesCard(vm) {
  const invites = vm.invites || [];
  if (vm.mode !== "cloud" || vm.preview || !invites.length) return "";
  const as = (invite) => invite.role === "parent" ? "som forelder" : invite.childName ? `som ${e(invite.childName)}` : "som barn";
  return `
    <section class="card stack invites">
      <h2>${invites.length > 1 ? "Invitasjoner" : "Invitasjon"}</h2>
      ${invites.map((invite) => `
        <div class="invite">
          <p><strong>${e(invite.familyName || "En familie")}</strong> vil ha deg med ${as(invite)}.</p>
          <div class="pay-actions">
            <button class="primary" type="button" data-action="accept-invite" data-family="${e(invite.familyId)}" data-name="${e(invite.familyName || "")}">Bli med</button>
            <button class="ghost" type="button" data-action="decline-invite" data-family="${e(invite.familyId)}" data-name="${e(invite.familyName || "")}">Nei takk</button>
          </div>
        </div>`).join("")}
      <p class="tiny">Kjenner du ikke familien, trykk «Nei takk». Da fjernes e-posten din fra listen deres.</p>
    </section>`;
}

// Familier kontoen var forelder i, som er slettet de siste sju dagene (fra 1.12.0). En forelder kan angre.
function deletedFamiliesCard(vm) {
  const list = vm.deletedFamilies || [];
  if (vm.mode !== "cloud" || vm.preview || !list.length) return "";
  return `
    <section class="card stack invites deleted-families">
      <h2>${list.length > 1 ? "Slettede familier" : "Slettet familie"}</h2>
      ${list.map((family) => `
        <div class="invite">
          <p><strong>${e(family.familyName || "Familien")}</strong> er slettet${family.deletedBy ? ` av ${e(family.deletedBy)}` : ""}. Alt slettes for godt ${family.purgeDay ? e(formatShortDate(family.purgeDay)) : "om sju dager"}.</p>
          <button class="primary" type="button" data-action="restore-family" data-family="${e(family.familyId)}" data-name="${e(family.familyName || "")}">Angre sletting</button>
        </div>`).join("")}
      <p class="tiny">Da kommer alle som var med, tilbake, og alt er som før.</p>
    </section>`;
}

// Koden en voksen har laget under Mer. Den kan skrives med små bokstaver og mellomrom.
function joinCodeForm(button) {
  return `
    <form class="stack" data-form="join-code">
      <label class="field"><span>Koden</span><input name="code" required maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCDE-12345"></label>
      <button class="primary" type="submit">${e(button)}</button>
    </form>`;
}

// Den som oppretter familien, blir forelder i den. Barnet blir det første barnet.
function createFamilyForm(card) {
  return `
    <form class="${card ? "card " : ""}stack" data-form="create-family">
      ${card ? "<h2>Opprett en ny familie</h2>" : ""}
      <p class="tiny">Du blir forelder i familien. Flere barn, voksne og oppgaver legger du inn etterpå.</p>
      <label class="field"><span>Familiens navn</span><input name="familyName" required maxlength="60" autocomplete="off" placeholder="For eksempel Mamma og Per"></label>
      <label class="field"><span>Ditt navn</span><input name="adultName" required maxlength="40" autocomplete="given-name"></label>
      <label class="field"><span>Barnets navn</span><input name="childName" required maxlength="40" autocomplete="off"></label>
      <button class="primary" type="submit">Opprett familien</button>
    </form>`;
}

// Den som er med i flere familier, bytter her. Rollen kan være forskjellig i hver familie.
function familySwitcher(vm) {
  const families = vm.families || [];
  if (vm.mode !== "cloud" || vm.preview || families.length < 2) return "";
  return `
    <form class="card stack" data-form="switch-family">
      <h3>Familier</h3>
      <label class="field"><span>Du er med i ${families.length} familier</span>
        <select name="family">${families.map((family) => `<option value="${e(family.id)}" ${family.id === vm.familyId ? "selected" : ""}>${e(family.name || "Familie uten navn")} · ${family.role === "parent" ? "forelder" : "barn"}</option>`).join("")}</select>
      </label>
      <button class="ghost" type="submit">Bytt familie</button>
    </form>`;
}

// Bli med i en familie til, for eksempel hjemmet til den andre forelderen.
function joinOtherFamily(vm) {
  if (vm.mode !== "cloud" || vm.preview) return "";
  return `
    <details class="card advanced join">
      <summary>Bli med i en annen familie med kode</summary>
      <p class="tiny">En voksen i den andre familien lager koden under Mer → Konto og personvern.</p>
      ${joinCodeForm("Bli med")}
    </details>`;
}

// Koden forelderen nettopp laget. Den vises bare her og kan ikke hentes igjen.
function joinCodeBox(vm) {
  const code = vm.joinCode;
  if (!code) return "";
  const how = code.role === "parent"
    ? "Den voksne logger inn med e-post eller Google og skriver inn koden."
    : vm.codeLogin
      ? `Åpne appen på telefonen til ${e(code.label)}, trykk «Har du fått en kode av en voksen?» og skriv inn koden.`
      : `${e(code.label)} logger inn med e-post eller Google og skriver inn koden.`;
  // SEC-11: en kode for en voksen gir full tilgang. Den skal ikke vises der et barn kan se den.
  const warn = code.role === "parent"
    ? `<p class="tiny warn">Den som skriver koden, blir forelder. Gi den bare til den voksne, og ikke la et barn se den.</p>`
    : "";
  return `
    <div class="join-code" role="status">
      <p class="tiny">Kode for ${e(code.label)}</p>
      <p class="code-big">${e(code.code)}</p>
      <p class="tiny">Gjelder til kl. ${e(code.until)} og kan brukes én gang. ${how}</p>
      ${warn}
    </div>`;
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
        <li>Åpne KryssAv fra ikonet på hjemskjermen.</li>
      </ol>
      <p class="tiny">Logg inn fra ikonet. Innlogging i Safari blir ikke med til appen.</p>
    </details>`;
}

function accountLine(vm) {
  if (vm.mode !== "cloud") return "";
  const role = vm.role === "parent" ? "Forelder" : vm.role === "child" ? e(vm.child?.name || "barn") : "ingen rolle";
  const who = vm.anonymous ? "Innlogget med kode" : `Innlogget som ${e(vm.email || "ukjent e-post")}`;
  return `<p class="account">${who} · ${role}</p>`;
}

// Innlogget, men ikke med i en familie. Her kan man bruke en kode eller opprette en familie.
function deniedView(vm) {
  const who = vm.anonymous ? "Innlogget med kode" : `Innlogget som ${e(vm.email || "ukjent e-post")}`;
  return `
    <main class="login">
      ${birdMarkup("base", "calm")}
      <h1>${(vm.deletedFamilies || []).length && !(vm.invites || []).length ? "Familien er slettet" : "Ikke med ennå"}</h1>
      <p class="account">${who}</p>
      <p>${e(vm.error || "E-posten ligger ikke i familielisten, så ingenting kan lagres.")}</p>
      ${invitesCard(vm)}
      ${deletedFamiliesCard(vm)}
      <section class="card stack join">
        <h2>Har du fått en kode?</h2>
        <p class="tiny">En voksen i familien lager koden under Mer → Konto og personvern.</p>
        ${joinCodeForm("Bli med")}
      </section>
      ${vm.openFamilies && !vm.anonymous && vm.email ? createFamilyForm(true) : ""}
      <button class="ghost" data-action="logout" type="button">Logg ut</button>
      <p class="tiny privacy-link"><a href="./personvern.html">Personvern</a></p>
    </main>`;
}

function notice(vm) {
  const local = vm.mode === "local"
    ? `<div class="local-banner"><span><strong>Prøvemodus</strong> · lagres bare her</span>
        <div class="roles" aria-label="Bytt rolle">
          ${(vm.children || []).map((child) => `<button type="button" data-action="role" data-role="child" data-child="${e(child.id)}" class="${vm.role === "child" && !vm.preview && vm.child?.id === child.id ? "on" : ""}">${e(child.name)}</button>`).join("")}
          <button type="button" data-action="role" data-role="parent" class="${vm.role === "parent" && !vm.preview ? "on" : ""}">Forelder</button>
        </div>
      </div>`
    : "";
  const database = vm.dbWarning ? `<div class="local-banner" role="status"><span>${e(vm.dbWarning)}</span></div>` : "";
  const error = vm.error && vm.authView !== "denied" ? `<div class="note" role="alert">${e(vm.error)}</div>` : "";
  const ok = vm.notice ? `<div class="note ok" role="status">${e(vm.notice)}</div>` : "";
  return local + database + error + ok;
}

function weekBanner(child, today, role, home, state = null) {
  if (!child) return "";
  const here = isHere(today, child);
  const current = periodForDate(today, child);
  const next = nextPeriodStart(today, child);
  const who = role === "parent" ? `${child.name} er` : "Du er";
  if (here && current) {
    const closed = state?.periods?.[current.id]?.closed;
    const when = closed ? "Uken er sendt inn" : deadlineText(today, current.end);
    return `<section class="banner"><strong>${e(who)} hos ${e(home)} denne uken</strong><p>${e(formatRange(current.start, current.end))} · ${e(when)}</p></section>`;
  }
  if (today < child.anchorDate) {
    return `<section class="banner away"><strong>Første uke har ikke startet</strong><p>Den starter ${e(dayLabel(child.anchorDate))}.</p></section>`;
  }
  return `<section class="banner away"><strong>${e(who)} ikke hos ${e(home)} denne uken</strong><p>Neste uke starter ${e(dayLabel(next))}.</p></section>`;
}

function childView(vm) {
  if (!vm.child) {
    return `<main class="login">${birdMarkup("base", "calm")}<h1>Ingen barn ennå</h1><p>En forelder må legge til et barn under Mer → Barna.</p></main>`;
  }
  const tab = vm.tab === "meg" || vm.tab === "oppdrag" ? vm.tab : "oppgaver";
  const page = tab === "meg" ? childMine(vm) : tab === "oppdrag" ? childMissions(vm) : childTasks(vm);
  const offers = missionsFor(vm.state, vm.child.id).filter((mission) => mission.status === "countered").length;
  return `
    <main>${page}</main>
    <nav class="dock two three" aria-label="Sider">
      ${dockButton("oppgaver", "Oppgaver", tab)}
      ${dockButton("oppdrag", `Oppdrag${offers ? ` <span class="dot">${offers}</span>` : ""}`, tab, true)}
      ${dockButton("meg", "Meg", tab)}
    </nav>
  `;
}

// Felles oppgaver som et søsken har tatt, vises ikke for barnet. Én jobb, ett barn.
function childTasks(vm) {
  const { state, today, child } = vm;
  const current = periodForDate(today, child);
  const week = current ? state.instances.filter((item) => item.periodId === current.id) : [];
  const open = week.filter((item) => item.status === "open").sort(instanceSort);
  const pending = week.filter((item) => item.status === "pending");
  const missed = week.filter((item) => item.status === "missed");
  const approved = week.filter((item) => item.status === "approved");
  const period = current ? state.periods[current.id] || current : null;
  const here = current && isHere(today, child);
  const lists = here && period ? childLists(vm, period, open, pending, missed, approved) : null;
  return `
    <div class="split${lists ? " two" : ""}">
      <div class="split-side">
        ${childHeader(vm)}
        ${vm.preview ? `<button class="text-btn" type="button" data-action="preview">Tilbake til forelder</button>` : ""}
        ${weekBanner(child, today, "child", homeName(state), state).replace('class="banner', 'class="banner compact')}
        ${period?.feedback ? `<div class="note"><strong>Fra en forelder</strong><p>${e(period.feedback)}</p></div>` : ""}
        ${lists ? lists.side : ""}
      </div>
      ${lists ? `<div class="split-main">${lists.main}</div>` : ""}
    </div>
  `;
}

const MISSION_PILL = {
  proposed: `<span class="pill wait">Venter på svar</span>`,
  countered: `<span class="pill">Ny pris</span>`,
  rejected: `<span class="pill grey">Ikke godkjent</span>`,
  withdrawn: `<span class="pill grey">Trukket</span>`,
  waiting: `<span class="pill green">Godkjent</span>`,
  open: `<span class="pill green">I listen din</span>`,
  pending: `<span class="pill wait">Sendt inn</span>`,
  approved: `<span class="pill green">Ferdig</span>`,
  missed: `<span class="pill grey">Ikke gjort</span>`,
};

const MISSION_LINE = {
  proposed: "En voksen ser på forslaget ditt.",
  waiting: "Arbeidsoppgaven kommer i listen din når neste uke hos {home} starter.",
  open: "Arbeidsoppgaven ligger i listen din under Oppgaver. Huk den av og send den inn med uken.",
  pending: "Sendt inn. Venter på godkjenning.",
  approved: "Godkjent og betalt med uken.",
  missed: "Ble ikke gjort, så det ga ingen penger. Streaken din er ikke brutt.",
  withdrawn: "Du trakk tilbake forslaget.",
};

// Barnets egne oppdrag: foreslå et oppdrag, svar på en ny pris, se hva som har skjedd.
// Fanen heter Oppdrag. Inne i fanen ser barnet ordene «arbeidsoppgave», «forslag» og «ny pris».
// Foreldrene ser «oppdrag», «anbud» og «motbud».
function childMissions(vm) {
  const { state, child } = vm;
  const missions = missionsFor(state, child.id);
  const offers = missions.filter((mission) => mission.status === "countered");
  const rest = missions.filter((mission) => mission.status !== "countered").slice(0, 12);
  const full = openMissions(state, child.id).length >= MAX_OPEN_MISSIONS;
  const draft = vm.missionDraft || {};
  const locked = vm.preview ? "disabled" : "";
  return `
    ${childHeader(vm)}
    ${vm.preview ? `<button class="text-btn" type="button" data-action="preview">Tilbake til forelder</button>` : ""}
    ${offers.map((mission) => `
      <article class="card stack mission">
        <div class="row"><h3>${e(mission.title)}</h3>${MISSION_PILL.countered}</div>
        <p>Du ba om ${e(formatKr(mission.priceKr))}. En voksen vil gi deg <strong>${e(formatKr(mission.offerKr))}</strong>. Vil du gjøre det for ${e(formatKr(mission.offerKr))}?</p>
        ${mission.parentNote ? `<p class="tiny">«${e(mission.parentNote)}»</p>` : ""}
        <button class="primary" type="button" data-action="answer-offer" data-accept="1" data-id="${e(mission.id)}" ${locked}>Ja, ${e(formatKr(mission.offerKr))}</button>
        <button class="ghost" type="button" data-action="answer-offer" data-accept="0" data-id="${e(mission.id)}" ${locked}>Nei takk</button>
      </article>`).join("")}
    ${full
      ? `<section class="card">${helpTitle("Foreslå en arbeidsoppgave", "oppdrag", vm)}${missionHelp(vm)}<p>Du har ${MAX_OPEN_MISSIONS} forslag som venter på svar. Vent til en voksen har svart før du sender flere.</p></section>`
      : `<form class="card stack" data-form="propose-mission">
      ${helpTitle("Foreslå en arbeidsoppgave", "oppdrag", vm)}
      <p class="tiny">Ser du noe hjemme som bør fikses? Si hva du vil gjøre, og hvor mye du vil ha for det.</p>
      ${missions.length ? "" : `<ul class="examples">
        <li><strong>Noe er ødelagt.</strong> En løs knott eller en sykkel med flatt dekk.</li>
        <li><strong>Noe er skittent.</strong> Vinduene, bilen eller grillen.</li>
        <li><strong>Noe kan bli bedre.</strong> Boden, bokhylla eller lekekassa.</li>
      </ul>`}
      ${missionHelp(vm)}
      <label class="field"><span>Hva vil du fikse?</span><input name="title" maxlength="80" value="${e(draft.title || "")}" placeholder="Den løse knotten på skapet" ${locked}></label>
      <label class="field"><span>Hva er galt?</span><textarea name="problem" rows="3" maxlength="500" placeholder="Knotten faller av hver gang noen åpner skapet." ${locked}>${e(draft.problem || "")}</textarea></label>
      <label class="field"><span>Hvordan vil du fikse det?</span><textarea name="solution" rows="3" maxlength="500" placeholder="Skru den fast med skrutrekker." ${locked}>${e(draft.solution || "")}</textarea></label>
      <label class="field"><span>Hvor mange kroner vil du ha?</span><input name="price" inputmode="numeric" value="${e(draft.priceKr || "")}" placeholder="30" ${locked}></label>
      <button class="primary" type="submit" ${locked}>Send forslaget</button>
    </form>`}
    ${rest.length ? `<h2 class="section-title">Arbeidsoppgavene dine</h2>${rest.map((mission) => {
      const stage = missionStage(state, mission);
      const price = mission.status === "accepted" ? mission.amountKr : mission.priceKr;
      const line = mission.status === "rejected" ? (mission.parentNote || "") : (MISSION_LINE[stage] || "").replace("{home}", homeName(state));
      return `
      <article class="card mission">
        <div class="row"><h3>${e(mission.title)}</h3>${MISSION_PILL[stage] || ""}</div>
        <p class="tiny">${e(formatKr(price))}${mission.status === "rejected" ? " · Svar fra en voksen:" : ""}</p>
        ${line ? `<p class="tiny">${e(line)}</p>` : ""}
        ${mission.status === "proposed" ? `<button class="text-btn" type="button" data-action="withdraw-mission" data-id="${e(mission.id)}" ${locked}>Trekk tilbake</button>` : ""}
      </article>`;
    }).join("")}` : ""}
  `;
}

function missionHelp(vm) {
  return helpBox("oppdrag", vm, [
    "Skriv hva som er galt, hvordan du vil fikse det og hvor mye du vil ha for det. En voksen sier ja, foreslår en annen pris eller sier nei.",
    `Sier en voksen ja, kommer arbeidsoppgaven som en ekstra oppgave i listen din, denne uken eller neste gang du er hos ${homeName(vm.state)}. Du sender den inn sammen med uken, og den teller mot bonusen.`,
    "Arbeidsoppgavene er ekstra. Du trenger dem ikke for å få en hel uke. Blir arbeidsoppgaven ikke gjort, får du ikke penger for den, men streaken din fortsetter.",
  ]);
}

function childMine(vm) {
  const { state, today, child } = vm;
  const meta = periodForDate(today, child);
  const current = meta ? state.periods[meta.id] || null : null;
  const wallet = walletFor(state, child.id, today);
  const streak = streakInfo(state, today, child.id);
  const bird = birdProgress(streak.completedWeeks);
  const bonus = bonusProgress(state, current, child);
  const missed = current ? state.instances.filter((item) => item.periodId === current.id && item.status === "missed") : [];
  const open = current ? state.instances.filter((item) => item.periodId === current.id && item.status === "open") : [];
  const unchecked = open.filter((item) => !item.checked);
  const failed = current?.closed && missed.length > 0;
  // Fuglen og neste antrekk først, så lommeboken. Første dag møter barnet et mål, ikke en null.
  const goal = !bird.next ? "Alle antrekkene er låst opp."
    : streak.completedWeeks === 0 ? `Første hele uke gir fuglen et nytt antrekk: ${bird.next.name}.`
    : `Neste antrekk: ${bird.next.name} etter ${bird.remaining} hele ${bird.remaining === 1 ? "uke" : "uker"} til.`;
  const run = streak.completedWeeks === 0 ? ""
    : streak.streak > 0 ? `
      <article class="stat streak">
        <div class="badge">${flameMarkup()}<b>${streak.streak}</b></div>
        <div><p class="muted">${streak.streak === 1 ? "uke" : "uker"} på rad</p><p class="tiny">${streak.completedWeeks === 1 ? "1 hel uke" : `${streak.completedWeeks} hele uker`} totalt</p></div>
      </article>`
    : `<p class="tiny">${streak.completedWeeks === 1 ? "1 hel uke" : `${streak.completedWeeks} hele uker`} totalt. Neste hele uke starter en ny rekke.</p>`;
  return `
    ${childHeader(vm, false)}
    ${vm.preview ? `<button class="text-btn" type="button" data-action="preview">Tilbake til forelder</button><div class="note">Forhåndsvisning. Ingenting lagres.</div>` : ""}
    <section class="mascot">
      ${birdMarkup(bird.current.id, "calm", true)}
      <div>
        ${bird.current.name === "Fuglen" ? "" : `<p class="lede">${e(bird.current.name)}</p>`}
        <p class="tiny">${e(goal)}</p>
        ${run}
        ${bonusBlock(bonus, 0)}
      </div>
    </section>
    ${walletCard(wallet, "Til gode")}
    <section class="card nest-card">
      ${nestMarkup(coinCount(wallet.earned))}
      <p class="tiny">${wallet.earned ? `Reiret fylles med en mynt for hver 100 kr du har tjent. Du har tjent ${e(formatKr(wallet.earned))} til sammen.` : "Reiret fylles med mynter når du tjener penger. Den første kommer når en uke er godkjent."}</p>
    </section>
    ${goalCard(vm)}
    ${achievedList(vm.state, child?.id)}
    ${weekRules(vm, current, unchecked, failed, streak)}
    ${vm.role === "parent" ? "" : reminderCard(state, child)}
    ${aboutMe(vm)}
    ${installBlock(vm, true)}
    ${familySwitcher(vm)}
    ${joinOtherFamily(vm)}
    ${accountLine(vm)}
    ${vm.mode === "cloud" && !vm.preview ? `<button class="text-btn" type="button" data-action="logout">Logg ut</button>` : ""}
  `;
}

// Lommeboken: det store tallet er det som er godkjent og ikke betalt ennå.
function walletCard(wallet, title) {
  return `
    <section class="card wallet">
      <h3>${e(title)}</h3>
      <p class="wallet-num">${e(formatKr(wallet.owed))}</p>
      <p class="tiny">${wallet.paid ? `Utbetalt hittil ${e(formatKr(wallet.paid))}.` : "Ingenting er utbetalt ennå."}</p>
      <p class="wallet-label">Tjent</p>
      <dl class="wallet-grid">
        <div><dt>${e(wallet.weekLabel)}</dt><dd>${e(formatKr(wallet.weekKr))}</dd></div>
        <div><dt>${e(wallet.monthLabel)}</dt><dd>${e(formatKr(wallet.monthKr))}</dd></div>
        <div><dt>totalt</dt><dd>${e(formatKr(wallet.earned))}</dd></div>
      </dl>
      ${wallet.pendingKr ? `<p class="tiny">Venter på godkjenning: ${e(formatKr(wallet.pendingKr))}</p>` : ""}
    </section>`;
}

// Sparemålet på barnets Meg. Uten mål: et skjema. Med mål: fremdriften, og skjemaet bak «Endre målet».
function goalForm(vm, goal, label) {
  const locked = vm.preview ? "disabled" : "";
  return `
    <form class="stack" data-form="set-goal">
      <label class="field"><span>Hva sparer du til?</span><input name="title" maxlength="${GOAL_TITLE_MAX}" value="${e(goal?.title || "")}" placeholder="En ny sykkel" ${locked}></label>
      <label class="field"><span>Hvor mye koster det, i kroner?</span><input name="target" inputmode="numeric" value="${e(goal?.targetKr || "")}" placeholder="500" ${locked}></label>
      <button class="primary" type="submit" ${locked}>${e(label)}</button>
    </form>`;
}

function goalCard(vm) {
  const child = vm.child;
  if (!child) return "";
  const progress = goalProgress(vm.state, child.id);
  const locked = vm.preview ? "disabled" : "";
  if (!progress) {
    return `
    <section class="card goal">
      <h3>Sparemål</h3>
      <p class="tiny">Har du noe du sparer til? Det du tjener fra nå av, teller mot målet.</p>
      ${goalForm(vm, null, "Lag sparemål")}
    </section>`;
  }
  const { goal, earnedKr, leftKr, reached } = progress;
  return `
    <section class="card goal">
      <div class="row"><h3>${e(goal.title)}</h3>${reached ? `<span class="pill green">Nådd!</span>` : ""}</div>
      ${goalBar(progress)}
      <p class="tiny">${reached
        ? `Du har tjent ${e(formatKr(earnedKr))} siden du satte målet. Det holder til ${e(goal.title)}.`
        : `${e(formatKr(leftKr))} igjen. Det du tjener, teller fra da du satte målet.`}</p>
      ${reached ? `<button class="primary" type="button" data-action="end-goal" data-reached="1" ${locked}>Lag et nytt mål</button>` : ""}
      <details class="goal-edit">
        <summary>Endre målet</summary>
        ${goalForm(vm, goal, "Lagre")}
        ${reached ? "" : `<button class="text-btn" type="button" data-action="end-goal" ${locked}>Avslutt målet</button>`}
      </details>
    </section>`;
}

function goalBar({ goal, earnedKr }) {
  const shown = Math.min(earnedKr, goal.targetKr);
  return `
    <div class="progress">
      <div class="progress-top"><strong>${e(formatKr(shown).replace(" kr", ""))} av ${e(formatKr(goal.targetKr))}</strong></div>
      <progress max="${e(goal.targetKr)}" value="${e(shown)}" aria-label="${e(formatKr(earnedKr))} av ${e(formatKr(goal.targetKr))} til ${e(goal.title)}"></progress>
    </div>`;
}

// Foreldrene ser barnets sparemål under Penger, men endrer det ikke. Målet er barnets.
function goalSummary(state, child) {
  const progress = goalProgress(state, child.id);
  if (!progress) return "";
  return `
    <section class="card goal">
      <div class="row"><h3>Sparemål: ${e(progress.goal.title)}</h3>${progress.reached ? `<span class="pill green">Nådd</span>` : ""}</div>
      ${goalBar(progress)}
      <p class="tiny">Teller det ${e(child.name)} har tjent siden målet ble satt. Bare ${e(child.name)} kan endre det.</p>
    </section>`;
}

// «Det jeg har fått til»: én linje per uke der noe er godkjent, med oppgavene, beløpet og takken.
function achievedList(state, childId) {
  const weeks = weeksAchieved(state, childId);
  if (!weeks.length) return "";
  return `
    <section class="card">
      <h3>Det jeg har fått til</h3>
      <ul class="pay-list done-list">
        ${weeks.slice(0, WEEKS_SHOWN).map((week) => `
          <li>
            <span>
              <strong>${week.period ? e(formatRange(week.period.start, week.period.end)) : "Uke"}</strong>
              <span class="tiny">${week.count === 1 ? "1 oppgave" : `${e(week.count)} oppgaver`} · ${e(formatKr(week.amountKr))}${week.bonusKr ? `, med bonus ${e(formatKr(week.bonusKr))}` : ""}</span>
              ${week.titles.length ? `<span class="tiny">${e(week.titles.join(", "))}</span>` : ""}
              ${week.thanks.map((text) => `<span class="tiny thanks-line">«${e(text)}»</span>`).join("")}
            </span>
            <span class="pills">
              ${week.whole ? `<span class="pill green">Hel uke</span>` : ""}
              <span class="pill ${week.paid ? "green" : "wait"}">${week.paid ? "Betalt" : "Ikke betalt"}</span>
            </span>
          </li>`).join("")}
      </ul>
      ${weeks.length > WEEKS_SHOWN ? `<p class="tiny">Viser de ${WEEKS_SHOWN} siste ukene.</p>` : ""}
    </section>`;
}

// Én fugl i toppen. På Meg står den store fuglen lenger ned, så der vises bare hilsenen.
function childHeader(vm, mascot = true) {
  const bird = birdProgress(streakInfo(vm.state, vm.today, vm.child?.id).completedWeeks);
  return `
    <header class="top compact">
      <div><h1>Hei, ${e(vm.child?.name || "du")}</h1></div>
      ${mascot ? birdMarkup(bird.current.id, vm.celebrate ? "happy" : "calm", true) : ""}
    </header>
  `;
}

// Det som gjelder denne uken, står synlig. Reglene ligger bak «?».
function weekRules(vm, current, unchecked, failed, streak) {
  const here = current && isHere(vm.today, vm.child);
  const lines = [];
  if (streak.pendingWouldQualify) lines.push("Streaken oppdateres når uken er godkjent.");
  if (failed) lines.push("Denne uken ble ikke hel, så streaken starter på nytt.");
  if (!here) lines.push("Når uken starter, får du en ny liste.");
  else if (current.closed) lines.push("Uken er sendt inn.");
  else if (unchecked.length) lines.push(`${unchecked.length} ${unchecked.length === 1 ? "oppgave" : "oppgaver"} er ikke huket av ennå.`);
  else lines.push("Alt er huket av. Trykk Fullfør uke når du er ferdig.");
  return `<section class="card">${helpTitle("Slik virker uken", "uke", vm)}
    ${helpBox("uke", vm, [
      "En hel uke teller når alt er sendt inn innen siste dag i uken og godkjent.",
      "Det du har huket av, sendes til en forelder med Fullfør uke. Det som ikke er huket av, blir stengt og gir ingen penger.",
      vm.state.settings?.autoSubmit
        ? "Glemmer du å trykke, sendes det du har huket av, inn av seg selv når uken er over. Det som ikke er huket av, gir ingen penger."
        : "Glemmer du å trykke før uken er over, stenges hele uken. Da gir heller ikke det du har huket av, penger.",
      "Neste uke starter med en helt ny liste. Ingenting blir med fra forrige uke.",
    ])}
    ${lines.map((line) => `<p class="tiny">${e(line)}</p>`).join("")}</section>`;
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
  const left = open.length - checked.length;
  // «Neste» er den første oppgaven i listen som ikke er huket av.
  const next = closed || vm.reorder ? null : open.find((item) => !item.checked);
  const choices = !closed ? choiceSection(vm.state, current) : "";
  const empty = !open.length && !pending.length && !missed.length && !approved.length && !choices;
  return {
    side: weekProgress(vm, open, pending, missed, approved),
    main: `
    ${empty ? `<section class="card empty-card"><p><strong>Ingen oppgaver denne uken</strong></p><p class="tiny">Spør en voksen hvis du savner noe.</p></section>` : ""}
    ${open.map((item) => choreRow(item, vm, !vm.preview, item === next)).join("")}
    ${choices}
    ${pending.length ? `<h2 class="section-title">Venter</h2>${pending.map((item) => choreRow(item, vm, false)).join("")}` : ""}
    ${approved.length ? `<h2 class="section-title">Godkjent</h2>${approved.map((item) => choreRow(item, vm, false)).join("")}` : ""}
    ${missed.length ? `<h2 class="section-title">Ikke gjort</h2>${missed.map((item) => choreRow(item, vm, false)).join("")}` : ""}
    ${dutiesBlock(vm)}
    ${closed || vm.preview || !open.length ? "" : submitButton(current, checked, left, sum)}
  `,
  };
}

// Fremdriften viser kroner først, fordi det er det barnet jobber for.
// Knappen sier hva som sendes inn, og hva som blir stengt og gir 0 kr.
function submitButton(current, checked, left, sum) {
  if (!checked.length) {
    return `<button class="primary sticky above-dock" type="button" data-action="submit-week" data-period="${e(current.id)}" disabled>Huk av det du har gjort</button>`;
  }
  const label = left
    ? `Send inn ${checked.length} av ${checked.length + left} · ${formatKr(sum)}`
    : `Fullfør uke · ${formatKr(sum)}`;
  const note = left ? `<span class="btn-note">${left} ${left === 1 ? "oppgave blir stengt" : "oppgaver blir stengt"} og gir 0 kr</span>` : "";
  return `<button class="primary sticky above-dock" type="button" data-action="submit-week" data-period="${e(current.id)}">${e(label)}${note}</button>`;
}

function weekProgress(vm, open, pending, missed, approved) {
  const total = open.length + pending.length + missed.length + approved.length;
  if (!total) return "";
  const doneItems = [...open.filter((item) => item.checked), ...pending, ...approved];
  const done = doneItems.length;
  const doneKr = doneItems.reduce((sum, item) => sum + item.amountKr, 0);
  const totalKr = [...open, ...pending, ...missed, ...approved].reduce((sum, item) => sum + item.amountKr, 0);
  const canMove = !vm.preview && open.length > 1;
  return `
    <section class="progress">
      <div class="progress-top">
        <span><strong>${e(formatKr(doneKr).replace(" kr", ""))} av ${e(formatKr(totalKr))}</strong><span class="tiny progress-count">${done} av ${total} gjort</span></span>
        ${canMove ? `<button class="text-btn" type="button" data-action="reorder" aria-pressed="${vm.reorder ? "true" : "false"}">${vm.reorder ? "Ferdig" : "Endre rekkefølge"}</button>` : ""}
      </div>
      <progress max="${totalKr || total}" value="${totalKr ? doneKr : done}" aria-label="${e(formatKr(doneKr))} av ${e(formatKr(totalKr))}, ${done} av ${total} gjort"></progress>
    </section>`;
}

function choiceSection(state, period) {
  const taken = new Set(state.instances.filter((item) => item.periodId === period.id).map((item) => item.choreId));
  const cards = groupsOf(choresFor(state, period.childId)).map((group) => {
    const chosen = (period.picks?.[group.name] || []).length;
    return { ...group, remaining: group.chores.filter((chore) => !taken.has(chore.id)), chosen };
  }).filter((group) => group.remaining.length && group.chosen < group.pick);
  if (!cards.length) return "";
  return cards.map((group) => `
    <h2 class="section-title">Velg ${group.pick - group.chosen} av disse</h2>
    ${group.remaining.map((chore) => `
      <article class="chore row-item static">
        <div class="row-main">
          <span class="chore-icon" aria-hidden="true">${e(choreIcon(chore))}</span>
          <span class="row-text"><span class="row-title">${e(occurrenceLabel(chore, group.chores))}</span><span class="row-sub">${e(formatKr(chore.amountKr))}</span></span>
        </div>
        <button class="ghost" type="button" data-action="pick" data-id="${e(chore.id)}">Velg</button>
      </article>`).join("")}
  `).join("");
}

// Bildet står på oppgaven i katalogen (PERF-07, fra 1.20.0). En uke fra før 1.20.0 kan ha en egen kopi.
// Den brukes bare når oppgaven er borte fra katalogen og databasen ikke har tømt kopiene ennå.
function instructionImageOf(item, state) {
  const chore = item.choreId ? (state.chores || []).find((other) => other.id === item.choreId) : null;
  return chore ? chore.instructionImage || null : item.instructionImage || null;
}

// Én rad per oppgave: ikon, navn og beløp. Trykk på raden for punktene og «Slik gjør du det».
function choreRow(item, vm, interactive, isNext = false) {
  const peers = vm.state.instances.filter((other) => other.periodId === item.periodId);
  const title = occurrenceLabel(item, peers, vm.state.chores);
  const criteria = item.doneCriteria || [];
  const open = item.status === "open";
  const image = safeImage(instructionImageOf(item, vm.state));
  const canUnpick = interactive && open && item.choiceGroup && !item.checked;
  const hasMore = (criteria.length && open) || item.instructions || image || canUnpick;
  const reorder = vm.reorder && interactive && open;
  const expanded = hasMore && !reorder && vm.expandedId === item.id;
  const end = reorder
    ? `<span class="moves"><button class="tiny-btn" type="button" data-action="up" data-id="${e(item.id)}" aria-label="Flytt opp: ${e(title)}">↑</button><button class="tiny-btn" type="button" data-action="down" data-id="${e(item.id)}" aria-label="Flytt ned: ${e(title)}">↓</button></span>`
    : item.status === "pending" ? `<span class="pill wait">Venter</span>`
    : item.status === "approved" ? `<span class="pill green">Godkjent</span>`
    : item.status === "missed" ? `<span class="pill grey">Ikke gjort</span>`
    : "";
  // Beløpet står først på linjen under navnet, så navnet får hele bredden på en smal skjerm.
  const kr = item.status === "missed" ? "" : formatKr(item.amountKr);
  const sub = [
    item.missionId ? "Din arbeidsoppgave" : item.egetOmrade ? "Ditt område" : item.shared ? "Felles" : "",
    criteria.length && open ? `${item.criteriaDone.length} av ${criteria.length} punkter` : "",
    item.choiceGroup ? "Valgt av deg" : "",
  ].filter(Boolean).join(" · ");
  const label = `<span class="chore-icon" aria-hidden="true">${e(instanceIcon(vm.state, item))}</span>
      <span class="row-text"><span class="row-title">${e(title)}</span>${sub || kr || isNext ? `<span class="row-sub">${isNext ? `<span class="next-tag">Neste</span>` : ""}${kr ? `<strong class="row-kr">${e(kr)}</strong>` : ""}${kr && sub ? " · " : ""}${e(sub)}</span>` : ""}</span>
      ${hasMore && !reorder ? `<span class="chevron" aria-hidden="true">${expanded ? "▴" : "▾"}</span>` : ""}`;
  const main = hasMore && !reorder
    ? `<button class="row-main" type="button" data-action="expand" data-id="${e(item.id)}" aria-expanded="${expanded ? "true" : "false"}">${label}</button>`
    : `<div class="row-main">${label}</div>`;
  const check = open && !reorder
    ? `<button class="check" type="button" data-action="toggle" data-id="${e(item.id)}" aria-pressed="${item.checked ? "true" : "false"}" ${interactive ? "" : "disabled"} aria-label="${item.checked ? "Ferdig" : "Ikke ferdig"}: ${e(title)}"><span class="box"></span></button>`
    : "";
  // Innsendt og godkjent får samme hake, bare til å se på. Merkelappen sier det samme med ord.
  const sent = !reorder && (item.status === "pending" || item.status === "approved")
    ? `<span class="check is-static" aria-hidden="true"><span class="box"></span></span>`
    : "";
  return `
    <article class="chore row-item ${e(item.status)}${open && item.checked ? " checked" : ""} ${check || sent ? "" : "static"} ${expanded ? "expanded" : ""}">
      ${check}${sent}
      ${main}
      ${end}
      ${item.reviewNote ? `<p class="warn row-wide">${e(item.reviewNote)}</p>` : ""}
      ${expanded ? `<div class="row-wide row-more">
        ${criteria.length && open ? `<div class="criteria">${criteria.map((line) => `
          <button type="button" class="${item.criteriaDone.includes(line) ? "on" : ""}" data-action="criterion" data-id="${e(item.id)}" data-criterion="${encodeURIComponent(line)}" ${interactive ? "" : "disabled"}>${item.criteriaDone.includes(line) ? "✓ " : ""}${e(line)}</button>
        `).join("")}</div>` : ""}
        ${item.instructions || image ? `<div class="howto"><strong>Slik gjør du det</strong>${item.instructions ? `<p>${e(item.instructions)}</p>` : ""}${image ? `<img src="${e(image)}" alt="">` : ""}</div>` : ""}
        ${canUnpick ? `<button class="tiny-btn" type="button" data-action="unpick" data-id="${e(item.id)}">Velg bort</button>` : ""}
      </div>` : ""}
    </article>`;
}

function dutiesBlock(vm) {
  const childId = vm.child?.id;
  const duties = dutiesFor(vm.state, childId).filter((duty) => duty.active).sort((a, b) => a.position - b.position);
  if (!duties.length) return "";
  return `
    <h2 class="section-title">Hverdagsplikter</h2>
    ${duties.map((duty) => {
      const done = dutyDone(vm.state, childId, vm.today, duty.id);
      return `
      <article class="duty${done ? " done" : ""}">
        <button class="check" type="button" data-action="duty" data-id="${e(duty.id)}" aria-pressed="${done ? "true" : "false"}" aria-label="${e(duty.title)}">
          <span class="box"></span>
        </button>
        <div class="duty-body"><h2>${e(duty.title)}</h2></div>
      </article>`;
    }).join("")}
  `;
}

function reminderCard(state, child) {
  const own = child.reminderWeekday != null && child.reminderHour != null;
  const when = effectiveReminder(state.settings, child);
  const options = [0, 1, 2, 3, 4, 5, 6].map((day) => `<option value="${day}" ${day === when.weekday ? "selected" : ""}>${e(weekdayName(day))}</option>`).join("");
  const hours = Array.from({ length: 24 }, (_, hour) => `<option value="${hour}" ${hour === when.hour ? "selected" : ""}>${String(hour).padStart(2, "0")}:00</option>`).join("");
  return `
    <section class="card">
      <h3>Påminn meg</h3>
      <p class="tiny">${own ? "Du har valgt din egen tid." : "Du bruker tiden foreldrene har satt."} Vi sender et vennlig dytt den dagen hvis noe gjenstår, og på siste dag i uken.</p>
      <div class="add-row">
        <select id="remind-day" aria-label="Dag">${options}</select>
        <select id="remind-hour" aria-label="Klokkeslett">${hours}</select>
      </div>
      <button class="ghost" type="button" data-action="save-reminder">Lagre påminnelse</button>
      ${own ? `<button class="text-btn" type="button" data-action="clear-reminder">Bruk foreldrenes tid</button>` : ""}
    </section>`;
}

function parentView(vm) {
  if (vm.screen?.type === "chore") return `<main>${accountLine(vm)}${choreEditor(vm.screen.chore, vm)}</main>`;
  if (vm.screen?.type === "duty") return `<main>${accountLine(vm)}${dutyEditor(vm.screen.duty, vm)}</main>`;
  if (vm.screen?.type === "child") return `<main>${accountLine(vm)}${childEditor(vm.screen.child, vm)}</main>`;
  const tabs = {
    oppgaver: choresTab,
    godkjenning: approveTab,
    penger: moneyTab,
    uker: weeksTab,
    mer: settingsTab,
  };
  const pending = vm.state.instances.filter((item) => item.status === "pending").length
    + (vm.state.missions || []).filter((mission) => mission.status === "proposed").length;
  const tab = tabs[vm.tab] || tabs.oppgaver;
  const many = (vm.children || []).length > 1;
  // Godkjenning og Mer gjelder hele familien. De andre fanene viser barnet som er valgt.
  const perChild = vm.tab !== "godkjenning" && vm.tab !== "mer";
  // På nettbrett står barna og ukeoversikten til venstre og fanen til høyre (se .split i app.css).
  const side = perChild && vm.child;
  return `
    <header class="top app-bar">
      <img class="logo-wide" src="./icons/logo-liggende.png" alt="KryssAv" width="557" height="120">
      <div class="who">
        <h1>${e(homeName(vm.state))}</h1>
        <p class="lede">Forelder${vm.memberName && !vm.memberName.includes("@") ? ` · ${e(vm.memberName)}` : ""}</p>
      </div>
    </header>
    <main class="split${side ? " two" : ""}">
    ${side ? `<div class="split-side">
      ${childCards(vm, many)}
      <button class="text-btn" type="button" data-action="preview">Se ${e(possessive(vm.child.name))} side</button>
      ${tab === choresTab ? weekOverview(vm) : ""}
    </div>` : perChild ? childCards(vm, many) : ""}
    <div class="split-main">${tab(vm)}</div>
    </main>
    <nav class="dock" aria-label="Sider">
      ${dockButton("oppgaver", "Oppgaver", vm.tab)}
      ${dockButton("godkjenning", `Godkjenn${pending ? ` <span class="dot">${pending}</span>` : ""}`, vm.tab, true)}
      ${dockButton("penger", "Penger", vm.tab)}
      ${dockButton("uker", "Uker", vm.tab)}
      ${dockButton("mer", "Mer", vm.tab)}
    </nav>`;
}

// «Fugls», men «Mads'» når navnet slutter på s, x eller z.
export function possessive(name) {
  const text = String(name || "").trim();
  return /[sxz]$/i.test(text) ? `${text}'` : `${text}s`;
}

// Ett kort per barn: her eller borte, frist, hva som er gjort, hva som venter og hva barnet har til gode.
// Med flere barn er kortene også barnevelgeren.
function childCards(vm, many) {
  const cards = (vm.children || []).map((child) => {
    const current = periodForDate(vm.today, child);
    const period = current ? vm.state.periods[current.id] : null;
    const week = current ? vm.state.instances.filter((item) => item.periodId === current.id && item.status !== "taken") : [];
    const done = week.filter((item) => item.checked || item.status === "pending" || item.status === "approved").length;
    const total = week.filter((item) => item.status !== "missed").length;
    const waiting = vm.state.instances.filter((item) => item.childId === child.id && item.status === "pending").length;
    const owed = walletFor(vm.state, child.id, vm.today).owed;
    const where = current
      ? `Hos ${homeName(vm.state)} · ${period?.closed ? "sendt inn" : deadlineText(vm.today, current.end).replace("Siste dag", "siste dag")}`
      : vm.today < child.anchorDate ? `Første uke starter ${dayLabel(child.anchorDate)}`
      : `Ikke hos ${homeName(vm.state)} nå · neste uke starter ${dayLabel(nextPeriodStart(vm.today, child))}`;
    const counts = [current ? `${done} av ${total} gjort` : "", waiting ? `${waiting} venter` : ""].filter(Boolean).join(" · ");
    const inner = `
      <span class="kid-top"><strong>${e(child.name)}</strong><span class="kid-owed">${owed ? `${e(formatKr(owed))} til gode` : ""}</span></span>
      <span class="tiny">${e(where)}</span>
      ${counts ? `<span class="tiny">${e(counts)}</span>` : ""}`;
    const on = vm.child?.id === child.id;
    return many
      ? `<button type="button" class="kid-card ${on ? "on" : ""}" data-action="pick-child" data-child="${e(child.id)}" aria-pressed="${on ? "true" : "false"}">${inner}</button>`
      : `<div class="kid-card on">${inner}</div>`;
  });
  if (!cards.length) return "";
  return many ? `<nav class="kid-cards" aria-label="Velg barn">${cards.join("")}</nav>` : `<section class="kid-cards">${cards.join("")}</section>`;
}

// «Denne uken» for barnet som er valgt: det som gjenstår først, så det som er gjort.
// Bare til å lese. Forelderen endrer oppgavene i katalogen under.
const WEEK_ORDER = ["left", "checked", "pending", "approved", "missed"];
const WEEK_STATUS = { left: "Gjenstår", checked: "Huket av", pending: "Venter", approved: "Godkjent", missed: "Ikke gjort" };

function weekOverview(vm) {
  const child = vm.child;
  const current = child ? periodForDate(vm.today, child) : null;
  if (!current) return "";
  const period = vm.state.periods[current.id];
  const week = vm.state.instances.filter((item) => item.periodId === current.id && item.status !== "taken");
  const stateOf = (item) => item.status === "open" ? (item.checked ? "checked" : "left") : item.status;
  const items = week.slice().sort(instanceSort).sort((a, b) => WEEK_ORDER.indexOf(stateOf(a)) - WEEK_ORDER.indexOf(stateOf(b)));
  const left = items.filter((item) => stateOf(item) === "left").length;
  const done = items.filter((item) => ["checked", "pending", "approved"].includes(stateOf(item))).length;
  const total = items.filter((item) => item.status !== "missed").length;
  const when = period?.closed ? "Uken er sendt inn" : deadlineText(vm.today, current.end);
  const summary = !items.length ? "" : left ? `${left} ${left === 1 ? "oppgave gjenstår" : "oppgaver gjenstår"}` : period?.closed ? "Ingenting gjenstår." : "Alt er huket av.";
  return `
    <section class="card week-overview">
      <div class="row"><h3>Denne uken</h3>${items.length ? `<span class="tiny">${done} av ${total} gjort</span>` : ""}</div>
      <p class="tiny">${e(formatRange(current.start, current.end))} · ${e(when)}</p>
      ${items.length ? `
        <p class="week-left">${e(summary)}</p>
        <ul class="week-list">
          ${items.map((item) => {
            const status = stateOf(item);
            const look = status === "left" ? "" : status === "missed" ? "missed" : "done";
            return `<li class="week-item ${look}"><span class="mini-box" aria-hidden="true"></span><span class="week-title">${e(occurrenceLabel(item, week, vm.state.chores))}</span><span class="week-status">${e(WEEK_STATUS[status] || "")}</span></li>`;
          }).join("")}
        </ul>` : `<p class="empty">Ingen oppgaver denne uken.</p>`}
    </section>`;
}

function dockButton(tab, label, current, html = false) {
  const on = current === tab;
  return `<button type="button" data-action="tab" data-tab="${tab}" class="${on ? "on" : ""}"${on ? ' aria-current="page"' : ""}>${html ? label : e(label)}</button>`;
}

function choresTab(vm) {
  const child = vm.child;
  if (!child) return `<section class="card"><h3>Oppgaver</h3><p>Legg til et barn under Mer først.</p></section>`;
  const many = vm.children.length > 1;
  const chores = choresFor(vm.state, child.id).slice().sort((a, b) => a.position - b.position);
  const duties = dutiesFor(vm.state, child.id).slice().sort((a, b) => a.position - b.position);
  return `
    <section class="card">
      ${helpTitle(many ? `${possessive(child.name)} oppgaver` : "Oppgaver", "oppgaver", vm)}
      ${helpBox("oppgaver", vm, [
        "Trykk på en oppgave for å endre den. Endringer i åpne oppgaver sees med en gang. En innsendt eller stengt uke endres ikke. Neste uke får en ny liste.",
        "Skal samme oppgave gjøres to ganger, åpner du den og trykker «Lag en kopi». De vises som (1/2) og (2/2).",
        many ? "Felles oppgaver står hos alle barna. Den som huker av først, tar oppgaven, og den forsvinner hos de andre." : "",
      ])}
      ${chores.length > 1 || duties.length > 1 ? `<div class="progress-top"><p class="tiny">Trykk på en oppgave for å endre den.</p><button class="text-btn" type="button" data-action="reorder" aria-pressed="${vm.reorder ? "true" : "false"}">${vm.reorder ? "Ferdig" : "Endre rekkefølge"}</button></div>` : ""}
      ${chores.map((chore) => {
        const title = occurrenceLabel(chore, chores);
        const tags = [chore.childId ? "" : "Felles", chore.egetOmrade ? "Eget område" : "", chore.choiceGroup ? `Valggruppe ${chore.choiceGroup}, velg ${chore.choicePick}` : ""].filter(Boolean).join(" · ");
        return `
        <div class="edit-row">
          ${vm.reorder ? moveButtons("chore", chore.id, title) : ""}
          <button class="edit-main" type="button" data-action="edit-chore" data-id="${e(chore.id)}" aria-label="Endre ${e(title)}">
            <span class="edit-title"><span class="chore-icon small" aria-hidden="true">${e(choreIcon(chore))}</span><span class="row-text"><span>${e(title)}</span>${tags ? `<span class="row-sub">${e(tags)}</span>` : ""}</span></span><span class="price">${e(formatKr(chore.amountKr))}</span>${vm.reorder ? "" : `<span class="chevron" aria-hidden="true">✎</span>`}
          </button>
        </div>`;
      }).join("")}
      <form class="add-row" data-form="add-chore">
        <input name="title" placeholder="Ny oppgave for ${e(child.name)}" maxlength="80" required aria-label="Ny oppgave">
        <input name="amount" inputmode="numeric" value="40" aria-label="Kroner" style="max-width:88px">
        <button class="ghost" type="submit">Legg til</button>
      </form>
    </section>
    <section class="card">
      ${helpTitle("Hverdagsplikter", "plikter", vm)}
      ${helpBox("plikter", vm, ["Korte ting som hører med i hverdagen. Ingen lønn, og de teller ikke på Fullfør uke."])}
      ${duties.map((duty) => `
        <div class="edit-row">
          ${vm.reorder ? moveButtons("duty", duty.id, duty.title) : ""}
          <button class="edit-main" type="button" data-action="edit-duty" data-id="${e(duty.id)}" aria-label="Endre ${e(duty.title)}"><span>${e(duty.title)}</span>${many && !duty.childId ? `<span class="pill">Alle barna</span>` : ""}${vm.reorder ? "" : `<span class="chevron" aria-hidden="true">✎</span>`}</button>
        </div>`).join("")}
      <form class="add-row" data-form="add-duty">
        <input name="title" placeholder="Ny hverdagsplikt" maxlength="80" required aria-label="Ny hverdagsplikt">
        <button class="ghost" type="submit">Legg til</button>
      </form>
    </section>`;
}

// Pilene vises bare i «Endre rekkefølge», så listen ellers er rolig.
function moveButtons(kind, id, title) {
  return `<button class="tiny-btn" type="button" data-action="${kind}-up" data-id="${e(id)}" aria-label="Flytt opp: ${e(title)}">↑</button><button class="tiny-btn" type="button" data-action="${kind}-down" data-id="${e(id)}" aria-label="Flytt ned: ${e(title)}">↓</button>`;
}

function whoField(name, label, selected, vm, everyone) {
  const children = vm.children || [];
  if (children.length < 2) {
    return `<input type="hidden" name="${name}" value="${e(selected ?? children[0]?.id ?? "")}">`;
  }
  return `
    <label class="field"><span>${e(label)}</span>
      <select name="${name}">
        ${children.map((child) => `<option value="${e(child.id)}" ${selected === child.id ? "selected" : ""}>${e(child.name)}</option>`).join("")}
        <option value="" ${selected ? "" : "selected"}>${e(everyone)}</option>
      </select>
    </label>`;
}

// Filvelgeren er skjult bak knappen «Velg bilde». app.js bytter teksten og viser bildet.
function imageField(chore) {
  const image = safeImage(chore?.instructionImage) || "";
  return `
    <div class="field image-field">
      <span>Bilde, hvis barnet trenger det</span>
      <img class="preview" alt="" ${image ? `src="${e(image)}"` : "hidden"}>
      <div class="inline">
        <label class="ghost file-btn"><input name="image" type="file" accept="image/*"><span class="file-label">${image ? "Bytt bilde" : "Velg bilde"}</span></label>
        <button class="text-btn" type="button" data-action="remove-image" ${image ? "" : "hidden"}>Fjern bildet</button>
      </div>
    </div>`;
}

// Ikonene som runde knapper. «Automatisk» bruker ikonet appen gjetter fra navnet.
function iconField(chore) {
  const chosen = CHORE_ICONS.includes(chore?.icon) ? chore.icon : "";
  const option = (value, text, label) => `<label class="icon-choice" title="${e(label)}"><input type="radio" name="icon" value="${e(value)}" ${chosen === value ? "checked" : ""}><span aria-hidden="true">${e(text)}</span><span class="sr">${e(label)}</span></label>`;
  return `
    <fieldset class="field icons">
      <legend>Ikon</legend>
      <div class="icon-grid">
        ${option("", `Auto ${guessIcon(chore?.title)}`, "Automatisk fra navnet")}
        ${CHORE_ICONS.map((icon) => option(icon, icon, icon)).join("")}
      </div>
    </fieldset>`;
}

function choreEditor(chore, vm) {
  const isNew = !chore?.id;
  const criteria = (chore?.doneCriteria || []).join("\n");
  const who = chore?.id ? chore.childId : chore?.childId ?? vm.child?.id;
  // Har oppgaven noe av det avanserte, står «Flere valg» åpen, så ingenting er skjult.
  const advanced = !!(chore?.icon || chore?.instructions || chore?.instructionImage || chore?.egetOmrade || chore?.choiceGroup);
  return `
    <button class="text-btn" type="button" data-action="close-screen">Tilbake</button>
    <form class="card stack ${chore?.egetOmrade ? "is-area" : ""}" data-form="save-chore" data-id="${e(chore?.id || "")}" data-position="${chore?.position ?? ""}" data-image="${e(chore?.instructionImage || "")}">
      <h3>${isNew ? "Ny oppgave" : "Rediger oppgave"}</h3>
      <label class="field"><span>Navn</span><input name="title" required maxlength="80" value="${e(chore?.title || "")}"></label>
      <label class="field"><span>Beløp i kroner</span><input name="amount" inputmode="numeric" required value="${chore?.amountKr ?? 40}"></label>
      ${whoField("who", "Hvem gjør den?", who, vm, "Felles: den som gjør den først, får den")}
      <label class="field"><span>Ferdig når (ett punkt per linje)</span><textarea name="criteria" rows="4" placeholder="Speil klart">${e(criteria)}</textarea></label>
      <details class="advanced" ${advanced ? "open" : ""}>
        <summary>Flere valg: ikon, forklaring, bilde, eget område og valggruppe</summary>
        ${iconField(chore)}
        <label class="field"><span>Slik gjør du det</span><textarea name="instructions" rows="4" maxlength="${LIMITS.instructionsChars}">${e(chore?.instructions || "")}</textarea></label>
        ${imageField(chore)}
        <label class="checkline"><input name="eget" type="checkbox" ${chore?.egetOmrade ? "checked" : ""}> Eget område, samme hver uke</label>
        <div class="group-fields">
          <label class="field"><span>Valggruppe</span><input name="group" maxlength="${LIMITS.groupChars}" value="${e(chore?.choiceGroup || "")}" placeholder="La stå tom hvis den alltid skal med"></label>
          <label class="field"><span>Hvor mange skal barnet velge i gruppen? Tallet gjelder alle oppgavene i gruppen.</span><input name="pick" inputmode="numeric" value="${chore?.choicePick || 1}"></label>
        </div>
        ${(vm.children || []).length > 1 ? `<p class="tiny">En felles oppgave kan ikke være eget område eller ligge i en valggruppe.</p>` : ""}
      </details>
      <button class="primary" type="submit">Lagre</button>
      ${isNew ? "" : `<button class="ghost" type="button" data-action="duplicate-chore" data-id="${e(chore.id)}">Lag en kopi</button>`}
      ${isNew ? "" : `<button class="ghost danger" type="button" data-action="delete-chore" data-id="${e(chore.id)}">Slett oppgaven</button>`}
    </form>`;
}

function dutyEditor(duty, vm) {
  const who = duty?.id ? duty.childId : vm.child?.id;
  return `
    <button class="text-btn" type="button" data-action="close-screen">Tilbake</button>
    <form class="card stack" data-form="save-duty" data-id="${e(duty?.id || "")}" data-position="${duty?.position ?? ""}">
      <h3>Hverdagsplikt</h3>
      <label class="field"><span>Navn</span><input name="title" required maxlength="80" value="${e(duty?.title || "")}"></label>
      ${whoField("who", "Hvem gjelder den?", who, vm, "Alle barna")}
      <button class="primary" type="submit">Lagre</button>
      ${duty?.id ? `<button class="ghost danger" type="button" data-action="delete-duty" data-id="${e(duty.id)}">Slett</button>` : ""}
    </form>`;
}

function hourOptions(selected, blank = null) {
  const first = blank ? `<option value="" ${selected == null ? "selected" : ""}>${e(blank)}</option>` : "";
  return first + Array.from({ length: 24 }, (_, hour) => `<option value="${hour}" ${selected === hour ? "selected" : ""}>${String(hour).padStart(2, "0")}:00</option>`).join("");
}

function dayOptions(selected, blank = null) {
  const first = blank ? `<option value="" ${selected == null ? "selected" : ""}>${e(blank)}</option>` : "";
  return first + [0, 1, 2, 3, 4, 5, 6].map((day) => `<option value="${day}" ${selected === day ? "selected" : ""}>${e(weekdayName(day))}</option>`).join("");
}

function childEditor(child, vm) {
  const isNew = !child?.id;
  const name = child?.name || "";
  return `
    <button class="text-btn" type="button" data-action="close-screen">Tilbake</button>
    <form class="card stack" data-form="save-child" data-id="${e(child?.id || "")}">
      <h3>${isNew ? "Nytt barn" : e(name)}</h3>
      <label class="field"><span>Navn</span><input name="name" required maxlength="40" value="${e(name)}"></label>
      ${helpTitle("Ukeplan", "ukeplan", vm)}
      ${helpBox("ukeplan", vm, ["Hvert barn har sin egen plan. Søsken kan være hos dere i ulike uker.", "Setter du første dag tilbake i tid for å treffe samværet, lages ingen gamle uker."])}
      <label class="field"><span>Første dag i første uke</span><input name="anchorDate" type="date" required value="${e(child?.anchorDate || vm.today)}"></label>
      <label class="field"><span>Ny uke hver så mange dager</span><input name="cycleDays" inputmode="numeric" value="${child?.cycleDays ?? 7}"></label>
      <label class="field"><span>Siste dag er så mange dager etter start (6 = fredag til torsdag)</span><input name="stayDays" inputmode="numeric" value="${child?.stayDays ?? 6}"></label>
      <h3>Betaling</h3>
      <details class="advanced">
        <summary>Flere valg: bonus</summary>
        <label class="field"><span>Bonus når så mange oppgaver er godkjent i uken</span><input name="bonusChores" inputmode="numeric" value="${child?.bonusChores ?? 3}"></label>
        <label class="field"><span>Bonusbeløp i kroner</span><input name="bonusAmount" inputmode="numeric" value="${child?.bonusAmount ?? 50}"></label>
      </details>
      <label class="field"><span>Hvem betaler som standard?</span>
        <select name="payerMode">
          ${payerModes(adultsOf(vm.state)).map(({ value, label }) => `<option value="${e(value)}" ${child?.payerMode === value ? "selected" : ""}>${e(label)}</option>`).join("")}
        </select>
      </label>
      <h3>Påminnelse og varsel</h3>
      <label class="field"><span>Påminnelse</span>
        <span class="add-row">
          <select name="reminderWeekday" aria-label="Dag">${dayOptions(child?.reminderWeekday ?? null, "Familiens dag")}</select>
          <select name="reminderHour" aria-label="Klokkeslett">${hourOptions(child?.reminderHour ?? null, "Familiens tid")}</select>
        </span>
      </label>
      <p class="tiny">Barnet kan også velge sin egen tid under Meg.</p>
      ${topicField("ntfyTopic", name ? `Emne for ${name}` : "Emne for barnet", child?.ntfyTopic)}
      <button class="primary" type="submit">${isNew ? "Legg til barnet" : "Lagre"}</button>
    </form>
    ${isNew ? "" : deleteChildCard(child, vm)}`;
}

// Sletter barnet med alt som er barnets. Det siste barnet slettes sammen med hele familien.
function deleteChildCard(child, vm) {
  if ((vm.children || []).length < 2) {
    return `<p class="tiny">Det siste barnet kan ikke slettes alene. Hele familien slettes under Mer → Konto og personvern.</p>`;
  }
  return `
    <details class="card advanced">
      <summary>Slett ${e(child.name)}</summary>
      <p class="tiny">Ukene, pengene, anbudene, sparemålene, kontoene og oppgavene bare ${e(child.name)} har, slettes for godt. Felles oppgaver blir. Telefonen laster ned alt familien har før slettingen, så du har en kopi.</p>
      <button class="ghost danger" type="button" data-action="delete-child" data-id="${e(child.id)}">Slett ${e(child.name)} for godt</button>
    </details>`;
}

// Anbud fra barna: godkjenn, gi motbud eller avslå. Under: motbud som venter og godkjente oppdrag.
function missionAnswers(vm) {
  const { state } = vm;
  const many = (vm.children || []).length > 1;
  const all = missionsFor(state).slice().reverse();
  const proposed = all.filter((mission) => mission.status === "proposed");
  const countered = all.filter((mission) => mission.status === "countered");
  const active = all.filter((mission) => ["waiting", "open"].includes(missionStage(state, mission)));
  if (!proposed.length && !countered.length && !active.length) return "";
  const name = (mission) => childName(state, mission.childId);
  return `
    ${proposed.length ? `<h2 class="section-title">Anbud</h2>` : ""}
    ${proposed.map((mission) => `
      <form class="card stack mission" data-form="mission-answer" data-id="${e(mission.id)}">
        <div class="row"><h3>${e(mission.title)}</h3><span class="price">${e(formatKr(mission.priceKr))}</span></div>
        <p class="tiny">Anbud fra ${e(name(mission))}${mission.createdAt ? ` · ${e(formatDate(String(mission.createdAt).slice(0, 10)))}` : ""}</p>
        <p><strong>Problemet:</strong> ${e(mission.problem)}</p>
        <p><strong>Løsningen:</strong> ${e(mission.solution)}</p>
        <button class="primary" type="button" data-action="approve-mission" data-id="${e(mission.id)}">Godkjenn ${e(formatKr(mission.priceKr))}</button>
        <label class="field"><span>Motbud i kroner</span><input name="offer" inputmode="numeric" placeholder="For eksempel ${e(String(Math.max(1, Math.round(mission.priceKr / 2))))}"></label>
        <label class="field"><span>Beskjed til ${e(name(mission))}</span><textarea name="note" rows="2" maxlength="500" placeholder="Må være med hvis du avslår."></textarea></label>
        <button class="ghost" type="button" data-action="counter-mission" data-id="${e(mission.id)}">Send motbud</button>
        <button class="ghost" type="button" data-action="reject-mission" data-id="${e(mission.id)}">Avslå</button>
      </form>`).join("")}
    ${countered.length ? `<section class="card"><h3>Motbud som venter på svar</h3>${countered.map((mission) => `
      <p class="status-line"><span>${many ? `${e(name(mission))}: ` : ""}${e(mission.title)}</span><span>${e(formatKr(mission.offerKr))} (ba om ${e(formatKr(mission.priceKr))})</span></p>`).join("")}</section>` : ""}
    ${active.length ? `<section class="card"><h3>Godkjente oppdrag</h3>${active.map((mission) => `
      <div class="status-line"><span>${many ? `${e(name(mission))}: ` : ""}${e(mission.title)} · ${e(formatKr(mission.amountKr))}<br><span class="tiny">${missionStage(state, mission) === "open" ? "I listen denne uken" : "Kommer i neste uke"}</span></span>
        <button class="tiny-btn" type="button" data-action="cancel-mission" data-id="${e(mission.id)}">Avlys</button></div>`).join("")}</section>` : ""}
  `;
}

// Alt som venter, er godkjent som standard. Det som må gjøres på nytt, sendes tilbake på raden.
function approveTab(vm) {
  const groups = new Map();
  for (const item of vm.state.instances) {
    if (item.status !== "pending") continue;
    if (!groups.has(item.periodId)) groups.set(item.periodId, []);
    groups.get(item.periodId).push(item);
  }
  const missions = missionAnswers(vm);
  const offers = (vm.state.missions || []).some((mission) => mission.status === "proposed");
  const unpaid = toPay(vm);
  if (!groups.size) {
    return `${offers || unpaid ? "" : `<section class="card"><h3>Godkjenning</h3><p>Ingenting venter. Så ryddig!</p></section>`}${missions}${unpaid}`;
  }
  const many = (vm.children || []).length > 1;
  const adults = adultsOf(vm.state);
  return missions + [...groups.entries()]
    .map(([periodId, items]) => ({ periodId, items, period: vm.state.periods[periodId] }))
    .filter((group) => group.period)
    .sort((a, b) => a.period.start.localeCompare(b.period.start))
    .map(({ periodId, items, period }) => {
      const over = vm.today > period.end;
      const child = planFor(vm.state, period);
      const range = formatRange(period.start, period.end);
      const preview = approvalPreview(vm.state, periodId);
      const peers = vm.state.instances.filter((item) => item.periodId === periodId);
      const payer = payerName(preview.payer, adults);
      return `
      <form class="card stack approve" data-form="approve" data-period="${e(periodId)}">
        <h3>${many ? `${e(child.name)} · ${e(range)}` : e(range)}</h3>
        <p class="tiny">Alt under blir godkjent. Er noe ikke gjort godt nok, trykker du «${over ? "Avvis" : "Send tilbake"}» på den oppgaven.${over ? " Uken er over, så en avvist oppgave gir ingen penger." : ""}</p>
        <ul class="approve-list">
          ${items.map((item) => approveRow(item, peers, vm, periodId, over)).join("")}
        </ul>
        <label class="field"><span>Takk til ${e(child.name)} (valgfritt)</span><textarea name="thanks" rows="2" maxlength="${THANKS_MAX}" placeholder="Takk for at du tok badet så grundig!"></textarea></label>
        <button class="primary" type="submit">Godkjenn ${preview.count} · ${e(formatKr(preview.amountKr))}</button>
        <p class="tiny">${preview.bonusKr ? `Med bonus ${e(formatKr(preview.bonusKr))}. ` : ""}${e(payer)} betaler.</p>
      </form>`;
    }).join("") + unpaid;
}

function approveRow(item, peers, vm, periodId, over) {
  const title = occurrenceLabel(item, peers, vm.state.chores);
  const criteria = item.doneCriteria || [];
  const sub = [
    formatKr(item.amountKr),
    item.missionId ? "Eget oppdrag" : "",
    criteria.length ? `${(item.criteriaDone || []).length} av ${criteria.length} punkter` : "",
  ].filter(Boolean).join(" · ");
  const verb = over ? "Avvis" : "Send tilbake";
  return `
    <li class="approve-row">
      <div class="approve-main">
        <span class="chore-icon small" aria-hidden="true">${e(instanceIcon(vm.state, item))}</span>
        <span class="row-text"><span class="row-title">${e(title)}</span><span class="row-sub">${e(sub)}</span></span>
      </div>
      <details class="back">
        <summary>${verb}</summary>
        <label class="field"><span>Hva må gjøres på nytt?</span><textarea name="note-${e(item.id)}" rows="2" placeholder="Speilet er ikke klart."></textarea></label>
        <button class="ghost danger" type="button" data-action="send-back-one" data-id="${e(item.id)}" data-period="${e(periodId)}">${verb} «${e(title)}»</button>
      </details>
    </li>`;
}

// Det som er godkjent, men ikke betalt: hvem som betaler, og «Marker som betalt».
function toPay(vm) {
  const adults = adultsOf(vm.state);
  const unpaid = vm.state.payouts.filter((payout) => !payout.paid)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  if (!unpaid.length) return "";
  const many = (vm.children || []).length > 1;
  return `
    <h2 class="section-title">Å betale</h2>
    ${unpaid.map((payout) => {
      const period = vm.state.periods[payout.periodId];
      const who = many ? `${childName(vm.state, payout.childId)} · ` : "";
      const days = unpaidDays(payout, vm.today);
      const late = days !== null && days >= PAY_LATE_DAYS ? `<span class="pill coral">${e(unpaidLabel(days))}</span>` : "";
      return `
      <article class="card pay-row">
        <div class="row"><strong>${e(payerName(payout.payer, adults))} betaler ${e(formatKr(payout.amountKr))}</strong>${late}</div>
        <p class="tiny">${e(who)}${period ? e(formatRange(period.start, period.end)) : ""}${payout.bonusKr ? ` · med bonus ${e(formatKr(payout.bonusKr))}` : ""}</p>
        <div class="pay-actions">
          <button class="ghost" type="button" data-action="copy-amount" data-amount="${e(payout.amountKr)}" aria-label="Kopier beløpet ${e(formatKr(payout.amountKr))}">Kopier beløp</button>
          <button class="ghost" type="button" data-action="open-vipps" data-amount="${e(payout.amountKr)}" aria-label="Kopier beløpet ${e(formatKr(payout.amountKr))} og åpne Vipps">Åpne Vipps</button>
          <button class="ghost" type="button" data-action="mark-paid" data-id="${e(payout.id)}">Marker som betalt</button>
        </div>
      </article>`;
    }).join("")}`;
}

// Så mange uker og betalte utbetalinger vises før «Vis eldre». Etter tre år var fanen Uker 160 kB HTML,
// og hele appen tegnes på nytt ved hvert trykk (PERF-10, fra 1.20.0).
export const HISTORY_SHOWN = 12;

function showOlder(vm, list) {
  return !!vm.showOlder?.has?.(list);
}

function olderButton(list, hidden, label) {
  if (hidden <= 0) return "";
  return `<button class="ghost" type="button" data-action="show-older" data-list="${list}">${label} (${hidden})</button>`;
}

function moneyTab(vm) {
  const child = vm.child;
  if (!child) return `<section class="card"><h3>Penger</h3><p>Legg til et barn under Mer først.</p></section>`;
  const many = vm.children.length > 1;
  const wallet = walletFor(vm.state, child.id, vm.today);
  // Det som ikke er betalt, vises alltid. Av det som er betalt, bare de siste til forelderen ber om mer.
  // Den første som var skjult, får fokus når forelderen trykker «Vis eldre» (data-older-start).
  let paidSeen = 0;
  const first = wallet.payouts.filter((payout) => payout.paid)[HISTORY_SHOWN]?.id;
  const payouts = showOlder(vm, "payouts")
    ? wallet.payouts
    : wallet.payouts.filter((payout) => !payout.paid || (paidSeen += 1) <= HISTORY_SHOWN);
  return `
    ${walletCard(wallet, many ? `Til gode for ${child.name}` : "Til gode")}
    ${goalSummary(vm.state, child)}
    ${wallet.payouts.length ? `<h2 class="section-title">Utbetalinger</h2>` : ""}
    ${payouts.map((payout) => {
      const period = vm.state.periods[payout.periodId];
      const start = showOlder(vm, "payouts") && payout.id === first ? ` tabindex="-1" data-older-start="payouts"` : "";
      return `
        <article class="card"${start}>
          <div class="row"><strong>${e(formatKr(payout.amountKr))}</strong><span class="pill ${payout.paid ? "green" : "wait"}">${payout.paid ? "Betalt" : "Ikke betalt"}</span></div>
          <p class="tiny">${period ? e(formatRange(period.start, period.end)) : ""} · ${e(payerName(payout.payer, adultsOf(vm.state)))} betaler${payout.bonusKr ? ` · inkludert bonus ${e(formatKr(payout.bonusKr))}` : ""}</p>
          <p class="tiny">${(payout.detail || []).map((line) => `${e(line.title)} ${e(formatKr(line.amountKr))}`).join(" · ")}</p>
          ${payout.paid ? "" : `<button class="ghost" type="button" data-action="mark-paid" data-id="${e(payout.id)}">Marker som betalt</button>`}
        </article>`;
    }).join("") || `<p class="help">Ingen utbetalinger ennå.</p>`}
    ${olderButton("payouts", wallet.payouts.length - payouts.length, "Vis eldre utbetalinger")}
  `;
}

function weeksTab(vm) {
  const child = vm.child;
  if (!child) return `<section class="card"><h3>Uker</h3><p>Legg til et barn under Mer først.</p></section>`;
  const all = periodSummaries(vm.state, vm.today, child.id).filter((row) => row.period.start <= vm.today);
  if (!all.length) return `<section class="card"><h3>Uker</h3><p>Ingen uker ennå.</p></section>`;
  const rows = showOlder(vm, "weeks") ? all : all.slice(0, HISTORY_SHOWN);
  const adults = adultsOf(vm.state);
  const itemStatus = (item) => item.status === "taken"
    ? `Tatt av ${childName(vm.state, item.takenBy) || "et søsken"}`
    : STATUS_ITEM[item.status] || item.status;
  return `<section class="card history"><h3>${vm.children.length > 1 ? `${e(possessive(child.name))} uker` : "Uker"}</h3>${rows.map(({ period, instances, status }, index) => `
    <details>
      <summary${showOlder(vm, "weeks") && index === HISTORY_SHOWN ? ` data-older-start="weeks"` : ""}>${e(formatRange(period.start, period.end))} · ${e(STATUS[status] || status)}</summary>
      <label class="field"><span>Hvem betaler denne uken?</span>
        <select data-action="payer" data-period="${e(period.id)}">
          <option value="" ${period.payerOverride ? "" : "selected"}>Standard (${e(payerName(payerFor({ ...period, payerOverride: null }, child, adults), adults))})</option>
          ${adults.map((adult) => `<option value="${e(adult.id)}" ${period.payerOverride === adult.id ? "selected" : ""}>${e(adult.name)}</option>`).join("")}
        </select>
      </label>
      ${instances.map((item) => `<p class="status-line"><span>${e(occurrenceLabel(item, instances, vm.state.chores))}</span><span>${e(itemStatus(item))} · ${e(formatKr(item.amountKr))}</span></p>`).join("")}
    </details>
  `).join("")}${olderButton("weeks", all.length - rows.length, "Vis eldre uker")}</section>`;
}

const STATUS_ITEM = { open: "Åpen", pending: "Venter", approved: "Godkjent", missed: "Ikke gjort", taken: "Tatt" };

// Mer er delt i fire: Familien, Barna, Varsler og Konto og personvern. Emnene for ntfy ligger under «Avansert».
function settingsTab(vm) {
  const settings = vm.state.settings;
  const emails = vm.state.allowedEmails || [];
  const children = vm.children || [];
  const adults = adultsOf(vm.state);
  const who = (person) => {
    if (person.role !== "child") return "forelder";
    return person.childId ? `barn · ${childName(vm.state, person.childId)}` : "barn · ikke koblet til et barn";
  };
  const notified = [...adults, ...children].filter((person) => String(person.ntfyTopic || "").trim()).map((person) => person.name);
  // Når påminnelsen kjørte sist (OPS-03). Bare foreldrene får tidspunktet, og bare med Supabase.
  const reminderRan = formatMoment(vm.reminderRanAt);
  return `
    ${familySwitcher(vm)}
    <form class="card stack" data-form="save-settings">
      ${helpTitle("Familien", "familien", vm)}
      ${helpBox("familien", vm, [`Navnet står i barnas uke, for eksempel «${vm.children?.[0]?.name || "Barnet"} er hos ${homeName(vm.state)} denne uken».`, "De voksne betaler ukeslønnen og får varsler. Hvem som betaler for hvert barn, velger du på barnet."])}
      <label class="field"><span>Navn</span><input name="familyName" required maxlength="60" value="${e(vm.state.familyName || "")}" placeholder="For eksempel Mamma og Per"></label>
      <h3>Voksne</h3>
      ${adults.map((adult) => `
        <div class="adult stack">
          <label class="field"><span>Navn på den voksne</span><input name="adultName-${e(adult.id)}" required maxlength="40" value="${e(adult.name)}"></label>
          ${adults.length > 1 ? `<button class="text-btn" type="button" data-action="remove-adult" data-id="${e(adult.id)}">Fjern ${e(adult.name)}</button>` : ""}
        </div>`).join("")}
      <label class="field"><span>Ny voksen. Skriv navnet og trykk Lagre.</span><input name="newAdult" maxlength="40" placeholder="Navn" autocomplete="off"></label>
      <h3>Ukeslutt</h3>
      <label class="checkline"><input name="autoSubmit" type="checkbox" aria-describedby="auto-submit-help" ${settings.autoSubmit ? "checked" : ""}> Ved ukeslutt: send inn det som er huket av</label>
      <p class="tiny" id="auto-submit-help">Av: Glemmer barnet å trykke Fullfør uke, stenges hele uken og gir 0 kr. På: Det som er huket av, sendes inn på siste dag og venter på godkjenning. Resten gir 0 kr.</p>
      <button class="primary" type="submit">Lagre familien</button>
    </form>
    <section class="card">
      ${helpTitle("Barna", "barna", vm)}
      ${helpBox("barna", vm, ["Hvert barn har egen ukeplan, bonus, betaler og varsel. Barna ser bare sine egne oppgaver og penger."])}
      ${children.map((child) => `
        <div class="edit-row">
          <button class="edit-main" type="button" data-action="edit-child" data-id="${e(child.id)}">
            <span>${e(child.name)}</span><span class="tiny">Bonus ${e(formatKr(child.bonusAmount))} for ${child.bonusChores} godkjente</span><span class="chevron" aria-hidden="true">✎</span>
          </button>
        </div>`).join("")}
      <button class="ghost" type="button" data-action="new-child">Legg til barn</button>
    </section>
    <form class="card stack" data-form="save-settings">
      ${helpTitle("Varsler", "varsler", vm)}
      ${helpBox("varsler", vm, ["Påminnelsen går til barnet og de voksne på valgt dag og på siste dag i barnets uke, når noe ikke er sendt inn. Den teller bare det som ikke er huket av. Er alt huket av, minner den om Fullfør uke. Hvert barn kan få sin egen tid under Barna."])}
      <p class="${notified.length ? "" : "warn"}">${notified.length ? `Varsler er på for ${e(listNames(notified))}.` : "Ingen får varsler ennå. Fyll inn et emne under Avansert."}</p>
      ${reminderRan ? `<p class="tiny">Påminnelsen kjørte sist ${e(reminderRan)}.</p>` : ""}
      <label class="field"><span>Standard påminnelse</span>
        <span class="add-row">
          <select name="reminderWeekday" aria-label="Dag">${dayOptions(settings.reminderWeekday)}</select>
          <select name="reminderHour" aria-label="Klokkeslett">${hourOptions(settings.reminderHour)}</select>
        </span>
      </label>
      <details class="advanced">
        <summary>Avansert: emner i ntfy</summary>
        <p class="tiny">Lag et langt, hemmelig emne. Den som har emnet, kan lese varslene. Installer ntfy-appen og abonner på emnet. Barnas emner står på hvert barn. Barna ser ikke emnene til de voksne.</p>
        ${adults.map((adult) => topicField(`adultTopic-${adult.id}`, `Emne for ${adult.name}`, adult.ntfyTopic)).join("")}
      </details>
      <button class="primary" type="submit">Lagre varsler</button>
      <button class="ghost" type="button" data-action="test-notify">Send testvarsel</button>
    </form>
    <section class="card">
      ${helpTitle("Konto og personvern", "kontoer", vm)}
      ${helpBox("kontoer", vm, ["Bare kontoene i listen kommer inn. Den du legger inn, får en invitasjon og må si ja når de logger inn.", "En barnekonto må kobles til et barn.", "Har noen ikke e-post, eller vil du slippe å skrive den, lag en kode. En kode for et barn gjelder i 15 minutter, en kode for en voksen i 5. Den kan brukes én gang. Når en voksen kommer inn med kode, får de andre voksne varsel."])}
      ${accountLine(vm)}
      ${vm.mode === "cloud" ? `
        <h4>Kontoer</h4>
        ${emails.map((person) => `<div class="row"><span>${e(person.displayName || person.email)} · ${e(who(person))}<br><span class="tiny">${e(person.email)}</span></span><button class="tiny-btn" type="button" data-action="delete-email" data-email="${e(person.email)}">Fjern</button></div>`).join("")}
        <form class="stack" data-form="add-email">
          <input name="email" type="email" required placeholder="navn@gmail.com" aria-label="E-post">
          <input name="displayName" maxlength="${LIMITS.accountNameChars}" placeholder="Navn" aria-label="Navn">
          <select name="role" aria-label="Rolle"><option value="parent">Forelder</option><option value="child">Barn</option></select>
          <label class="field"><span>Hvilket barn? Gjelder bare barnekontoer.</span>
            <select name="childId">${children.map((child) => `<option value="${e(child.id)}">${e(child.name)}</option>`).join("")}</select>
          </label>
          <button class="ghost" type="submit">Legg til</button>
        </form>
        <h4>Kode for å bli med</h4>
        <form class="stack" data-form="make-code">
          <label class="field"><span>Hvem er koden for?</span>
            <select name="who">${children.map((child) => `<option value="${e(child.id)}">${e(child.name)}</option>`).join("")}<option value="parent">En voksen</option></select>
          </label>
          <button class="ghost" type="submit">Lag en kode</button>
        </form>
        ${joinCodeBox(vm)}
        ${(vm.codeMembers || []).length ? `
          <h4>Telefoner som logget inn med kode</h4>
          ${vm.codeMembers.map((device) => `<div class="row"><span>${e(childName(vm.state, device.childId) || "Ukjent barn")}<br><span class="tiny">Med siden ${e(formatDate(device.since))}</span></span><button class="tiny-btn" type="button" data-action="remove-code-member" data-user="${e(device.userId)}" data-name="${e(childName(vm.state, device.childId) || "")}">Fjern</button></div>`).join("")}` : ""}` : `<p class="tiny">Kontoene settes opp når Supabase er koblet på.</p>`}
      <p class="tiny">Appen har ingen reklame og ingen analyseverktøy. Dataene lagres i Supabase, i Irland (EU). Varsler går gjennom ntfy.sh. Skriften og Supabase-biblioteket ligger sammen med appen på GitHub Pages. Når sjekken mot roboter er på, ser Cloudflare Turnstile innloggingen.</p>
      ${privacyDetails(vm)}
      <p class="tiny"><a href="./personvern.html">Les hele personvernerklæringen</a></p>
      <h4>Last ned</h4>
      <p class="tiny">Alt familien har i appen, som du kan ta vare på eller ta med deg. Filen har navn, e-poster og beløp, så legg den et trygt sted.</p>
      <div class="pay-actions">
        <button class="ghost" type="button" data-action="export-data">Alt (JSON)</button>
        <button class="ghost" type="button" data-action="export-payouts">Utbetalinger (CSV)</button>
      </div>
      ${vm.mode === "cloud" ? `<button class="ghost" type="button" data-action="logout">Logg ut</button>` : ""}
      ${vm.mode === "cloud" ? deleteFamilyBox(vm) : ""}
    </section>
    ${joinOtherFamily(vm)}
    ${vm.mode === "cloud" && vm.openFamilies && !vm.anonymous ? `
      <details class="card advanced join">
        <summary>Opprett en ny familie</summary>
        ${createFamilyForm(false)}
      </details>` : ""}
    ${installBlock(vm, true)}
  `;
}

// Sletter hele familien. Navnet må skrives, så ingen gjør det ved et uhell. En forelder kan angre i sju dager.
function deleteFamilyBox(vm) {
  const name = vm.state.familyName || "";
  return `
    <details class="advanced">
      <summary>Slett hele familien</summary>
      <p class="tiny">Ingen kommer inn i familien lenger, og kodene slettes. De voksne får varsel. En forelder i familien kan angre i sju dager. Så slettes alt for godt: barna, de voksne, oppgavene, ukene, pengene, anbudene, sparemålene og kontoene. Telefonen laster ned alt familien har før slettingen, så du har en kopi.</p>
      <form class="stack" data-form="delete-family">
        <label class="field"><span>Skriv «${e(name)}» for å slette familien</span><input name="confirm" required autocomplete="off" spellcheck="false"></label>
        <button class="ghost danger" type="submit">Slett familien</button>
      </form>
    </details>`;
}

// Hva appen lagrer, for foreldrene. Listen må endres når appen lagrer noe nytt.
function privacyDetails(vm) {
  const home = homeName(vm.state);
  return `
    <details class="privacy">
      <summary>Hva appen lagrer</summary>
      <ul>
        <li>Familiens navn og de voksnes navn.</li>
        <li>E-postadressene i familielisten, og hvem som er forelder og barn. Supabase lagrer også e-posten til den som logger inn.</li>
        <li>For telefoner som logget inn med kode: en konto uten e-post, hvilket barn den er, og når den ble med. Kodene lagres bare som en hash, sammen med hvem som laget og brukte dem, og ryddes bort når de er over et døgn gamle. Det samme gjelder feil forsøk på å bruke en kode.</li>
        <li>For hvert barn: navnet, hvilke uker barnet er hos ${e(home)}, bonusen, hvem som betaler, påminnelsen og emnet for varsler.</li>
        <li>Oppgavene og pliktene, med beløp, forklaringer og bilder.</li>
        <li>For hver uke: hva barnet har huket av, når uken ble sendt inn, beskjeder og hva som ble godkjent.</li>
        <li>Anbudene barna har sendt, og svarene.</li>
        <li>Sparemålene barna har laget: navnet, beløpet og når målet ble satt og avsluttet.</li>
        <li>Utbetalingene, med takken og om de er betalt, og når den som betaler, fikk påminnelse.</li>
      </ul>
      <p class="tiny">Alt ligger i Supabase. Varslene går som tekst gjennom ntfy.sh, med navn og beløp. Søsken ser ikke hverandres oppgaver, penger, anbud eller sparemål, og barna ser ikke emnene til de voksne. Kontoer fjernes over. Et barn slettes under Barna, og hele familien nederst her.</p>
    </details>`;
}

// For barnet på Meg: hva appen vet, med enkle ord.
function aboutMe(vm) {
  const home = homeName(vm.state);
  return `
    <details class="card privacy">
      <summary>Dette vet appen om meg</summary>
      <ul>
        <li>Navnet ditt, og e-posten du logger inn med hvis du har en.</li>
        <li>Hvilke uker du er hos ${e(home)}.</li>
        <li>Oppgavene dine, hva du har huket av, og beskjedene du har fått.</li>
        <li>Arbeidsoppgavene du har foreslått.</li>
        <li>Sparemålet ditt, og de du har hatt før.</li>
        <li>Pengene du har tjent, og takken du har fått.</li>
      </ul>
      <p class="tiny">De voksne i familien kan se alt dette. Søsknene dine kan ikke se oppgavene, pengene, arbeidsoppgavene eller sparemålet ditt. Vil du at noe skal slettes, spør en voksen. <a href="./personvern.html">Personvern</a></p>
    </details>`;
}

// «Nils», «Nils og Fugl», «Nils, Mamma og Fugl».
function listNames(names) {
  if (names.length < 2) return names.join("");
  return `${names.slice(0, -1).join(", ")} og ${names[names.length - 1]}`;
}

function topicField(name, label, value) {
  return `<label class="field"><span>${e(label)}</span><span class="add-row"><input name="${e(name)}" value="${e(value || "")}" autocomplete="off"><button class="tiny-btn" type="button" data-action="topic" data-field="${e(name)}">Lag</button></span></label>`;
}

