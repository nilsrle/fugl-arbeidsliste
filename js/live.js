// Sanntid fra Supabase sier bare at noe er endret i familien. Appen laster da familien på nytt,
// men ikke mens den lagrer, rett etter en lagring, mens et skjema er åpent eller noe er skrevet uten
// å være sendt. Før 1.13.0 ble en slik hendelse forkastet, og endringen kom ikke før neste hendelse
// (FUGL-04). Nå huskes én ventende innlasting for familien som var åpen. Flere hendelser blir én
// innlasting. Køen prøver igjen til det er trygt. Byttes familien, eller logger noen ut, glemmes den.
//
// blocked() sier om en innlasting nå ville overskrevet noe. currentFamily() er familien som er åpen.
// reload() laster familien på nytt. timers kan byttes ut i testene.
export const RELOAD_DELAY = 500;
export const RELOAD_RETRY = 1500;

export function createReloadQueue({ blocked, currentFamily, reload, timers = globalThis, delay = RELOAD_DELAY, retry = RELOAD_RETRY }) {
  let pending = null;
  let timer = null;

  function arm(ms) {
    if (timer !== null) timers.clearTimeout(timer);
    timer = timers.setTimeout(run, ms);
  }

  function run() {
    timer = null;
    if (!pending) return;
    // Hendelsen gjaldt en annen familie enn den som er åpen nå. Den lastes ikke.
    if (pending.family !== currentFamily()) {
      pending = null;
      return;
    }
    if (blocked()) {
      arm(retry);
      return;
    }
    pending = null;
    reload();
  }

  return {
    // En hendelse fra sanntid, at telefonen våknet, eller at dagen er ny.
    request() {
      pending = { family: currentFamily() };
      arm(blocked() ? retry : delay);
    },
    // Ved utlogging og familiebytte.
    forget() {
      pending = null;
      if (timer !== null) timers.clearTimeout(timer);
      timer = null;
    },
    get pending() {
      return pending ? { ...pending } : null;
    },
  };
}

// Innloggingen sier fra når noe skjer med økten (onAuthStateChange i js/app.js). Før 1.19.0 lastet appen
// hele familien på nytt for hver hendelse, også når Supabase bare fornyet tokenet, omtrent én gang i
// timen, eller når fanen fikk fokus igjen. Innlastingen tegnet skjermen på nytt, og et skjema som var
// åpent, mistet det som var skrevet (AUTH-01). Nå lastes familien bare når kontoen er en annen enn før,
// ved utlogging, og når kontoen er endret (USER_UPDATED). Ellers byttes bare økten.
export function authNeedsReload(event, beforeUserId, afterUserId) {
  if (event === "SIGNED_OUT" || event === "USER_UPDATED") return true;
  return (beforeUserId || null) !== (afterUserId || null);
}
