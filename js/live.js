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
