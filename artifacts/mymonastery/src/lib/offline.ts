/**
 * offline — is the device online, and which practices work without it.
 *
 * Owner (2026-09-05): "when they are offline, anything in their routine that
 * is not available offline, put in a third category after Next and Done
 * called Not Available Offline … and a menu list with cards of everything
 * that they can do offline."
 *
 * ONE registry, read by the home (the third section), the Available Offline
 * page, and anything else that has to answer "can this be done with no
 * connection".
 *
 * SCREENS ASK THE SWITCH, SAVING ASKS THE DEVICE. isOnline() honours the Admin
 * Tools "Simulate offline" toggle so the offline surfaces can be walked on a
 * device with no Airplane Mode; isReallyOnline() ignores it, because the daily
 * save must not stop the moment someone turns the toggle on to test — that
 * guarantees the empty phone it was meant to diagnose. A practice is offline-capable when everything it needs is
 * either bundled in the app or saved on the device by the prefetch
 * (officePrefetch: the offices, the readers' passages, Visio's pictures).
 */
import { useEffect, useState } from "react";

/**
 * A FORCED OFFLINE, for testing on a device.
 *
 * The iOS Simulator has no Airplane Mode of its own — it uses the Mac's
 * network stack — so there is no way to see the offline app without taking
 * the whole machine off the network. Admin Tools carries a switch that writes
 * this key ("Simulate offline"), and every reader of the connection honours
 * it. Off by default and only reachable from an admin screen; nothing writes
 * it on its own.
 */
export const DEBUG_OFFLINE_KEY = "phoebe:debug:offline";
export const DEBUG_OFFLINE_EVENT = "phoebe:debug-offline-changed";

export function debugOfflineForced(): boolean {
  try { return localStorage.getItem(DEBUG_OFFLINE_KEY) === "1"; } catch { return false; }
}

/** Flip the forced offline and tell everything listening — the same
 *  online/offline events the browser fires, so no listener needs to know. */
export function setDebugOffline(on: boolean): void {
  try {
    if (on) localStorage.setItem(DEBUG_OFFLINE_KEY, "1");
    else localStorage.removeItem(DEBUG_OFFLINE_KEY);
  } catch { /* private mode */ }
  try {
    window.dispatchEvent(new Event(DEBUG_OFFLINE_EVENT));
    window.dispatchEvent(new Event(on ? "offline" : "online"));
  } catch { /* ignore */ }
}

/**
 * THE REAL CONNECTION, ignoring the simulate-offline switch.
 *
 * Everything the PERSON sees goes through isOnline() below, switch included —
 * that is the point of it. But the prefetch must not: someone turns the
 * switch on to walk the offline app, and from then on the daily save never
 * runs, so the phone stays empty and the switch "proves" offline is broken.
 * Saving asks the device, never the toggle.
 */
export function isReallyOnline(): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  return !recentlyFailed();
}

/**
 * navigator.onLine LIES ON THE PHONE.
 *
 * In WKWebView it can keep reporting true in Airplane Mode — the interface is
 * up, nothing has told the page otherwise. Every guard written as "if we're
 * offline, don't wait / don't warn" then never fires, which is exactly what
 * the owner kept meeting: "it still said there was a problem with syncing", on
 * a phone in Airplane Mode, after that toast had been guarded twice.
 *
 * So the app also believes its own experience. A request that fails for a
 * network reason (not an HTTP status — the server answering IS a connection)
 * marks the recent past as offline, and that verdict expires on its own. The
 * first successful request clears it immediately.
 */
const RECENT_FAILURE_MS = 20_000;
let lastNetworkFailureAt = 0;
function recentlyFailed(): boolean {
  return lastNetworkFailureAt > 0 && Date.now() - lastNetworkFailureAt < RECENT_FAILURE_MS;
}
/** A fetch failed for a network reason — a refused connection, a timeout. */
let verdictLapse: ReturnType<typeof setTimeout> | null = null;
export function noteNetworkFailure(): void {
  const was = recentlyFailed();
  lastNetworkFailureAt = Date.now();
  // Tell the screens: useOnline() holds this in state, so without an event a
  // component that mounted while "online" never learns otherwise.
  if (!was) emitConnectionChanged();
  // …and tell them again when the verdict lapses. Nothing else fires then,
  // so a home that heard "offline" kept its cards in Not available after the
  // connection came back, until some unrelated event (audit, 2026-09-14).
  if (verdictLapse) clearTimeout(verdictLapse);
  verdictLapse = setTimeout(() => {
    verdictLapse = null;
    if (!recentlyFailed()) emitConnectionChanged();
  }, RECENT_FAILURE_MS + 50);
}
/** Something reached the server — whatever it answered, we have a connection. */
export function noteNetworkSuccess(): void {
  const was = recentlyFailed();
  lastNetworkFailureAt = 0;
  if (was) emitConnectionChanged();
}

function emitConnectionChanged(): void {
  try { window.dispatchEvent(new Event(DEBUG_OFFLINE_EVENT)); } catch { /* ignore */ }
}

/**
 * THE ONE EVERY SCREEN ASKS — and it must include the failure signal, or the
 * whole point of that signal is lost.
 *
 * It read navigator alone while isReallyOnline() did the real work, and the
 * prefetch was its only caller: so the sync toast, the Amen wait and the
 * office's fast close all still trusted a navigator that lies in Airplane
 * Mode. An audit caught it minutes after it shipped. The difference between
 * the two functions is the DEBUG SWITCH and nothing else.
 */
export function isOnline(): boolean {
  if (debugOfflineForced()) return false;
  return isReallyOnline();
}
/**
 * THE OS'S OWN WORD, WITHOUT THE FAILURE VERDICT — for actions that are cheap
 * to try and report their own outcome, like opening the in-app reader on a
 * page. isOnline() also says "offline" for 20 s after any request timed out,
 * and a signed-out phone has no saved page to fall back on in that window —
 * so a slow feed fetch was enough to keep the Visio passage from opening at
 * all (owner, 2026-09-12: "the scripture didn't load in the Visio Divina when
 * logged out"). The reader shows its own error page if the connection really
 * is down; refuse only when the OS says so (or the debug switch is on).
 */
export function osSaysOnline(): boolean {
  if (debugOfflineForced()) return false;
  return !(typeof navigator !== "undefined" && navigator.onLine === false);
}

/** The OS's own word — airplane mode, Wi-Fi off. (A captive portal or a
 *  dead server still reads "online"; NetworkBanner handles that separately.) */
export function useOnline(): boolean {
  const [online, setOnline] = useState<boolean>(isOnline);
  useEffect(() => {
    // Always re-read isOnline() rather than trusting the event's direction —
    // the forced offline above has to win over a real "online" event.
    const sync = () => setOnline(isOnline());
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    window.addEventListener(DEBUG_OFFLINE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
      window.removeEventListener(DEBUG_OFFLINE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return online;
}

export type OfflinePractice = {
  key: string;
  emoji: string;
  title: string;
  sub: string;
  href: string;
  /** How it comes to be on the phone. */
  how: "bundled" | "saved";
};

/**
 * Everything that can be kept with no connection. "bundled" practices ship
 * inside the app; "saved" ones are copied to the device ahead of time by the
 * daily prefetch (on Wi-Fi, for the coming weeks).
 */
export const OFFLINE_PRACTICES: OfflinePractice[] = [
  { key: "office", emoji: "📖", title: "Daily Offices", sub: "Morning, Midday and Evening Prayer, Compline and the devotions — saved for the coming month", href: "/bcp/daily-office", how: "saved" },
  { key: "scripture", emoji: "📜", title: "Scripture Reading", sub: "The day's lessons, with the passages saved to read here", href: "/bcp/daily-office?mode=scripture", how: "saved" },
  { key: "lectio", emoji: "📜", title: "Lectio Divina", sub: "Three slow readings of a passage saved on your phone", href: "/lectio", how: "saved" },
  { key: "guided-prayer", emoji: "🙌🏽", title: "Simple Guided Prayer", sub: "Three minutes to start your day", href: "/guided-prayer", how: "bundled" },
  { key: "examen", emoji: "🌗", title: "The Examen", sub: "Review the day with God", href: "/examen", how: "bundled" },
  { key: "cobreathe", emoji: "🌍", title: "Breathing Together", sub: "Breathing with creation", href: "/cobreathe", how: "bundled" },
  // Visio Divina's row is out with the practice (2026-12-22). Its prefetch is
  // off too — see VISIO_WINDOW_DAYS in lib/officePrefetch.ts — so this would
  // have promised a month of pictures nothing was saving.
  /**
   * THE ROSARY IS BUNDLED and was falling to "Not Available Offline" (audit,
   * 2026-09-07). Every word of it ships in the app — the prayers, the four
   * sets of mysteries with their meditations, the Anglican devotions — and
   * completion queues through the outbox like any other. Only two things reach
   * the network: the mystery's painting, and the scripture link, which already
   * says so plainly when there is nothing saved. Worded like Audio Divina's
   * entry: available for what it can do, honest about the rest.
   */
  { key: "rosary", emoji: "📿", title: "The Rosary", sub: "The prayers and mysteries are in the app; the paintings need a connection", href: "/rosary", how: "bundled" },
  // The phone holds four Sundays, both tracks, with their readings — and this
  // list, which is where people go to ask what works offline, never said so.
  { key: "sunday", emoji: "⛪", title: "This Sunday", sub: "The coming Sundays' readings, both tracks, saved four weeks ahead", href: "/this-sunday", how: "saved" },
  { key: "psalms", emoji: "🎼", title: "The Psalms", sub: "The Psalter, from the prayer book", href: "/psalms", how: "bundled" },
  { key: "contemplation", emoji: "🕯️", title: "Contemplation", sub: "The silent sit and its timer", href: "/contemplation", how: "bundled" },
  { key: "pray-breath", emoji: "🫁", title: "Pray the Breath", sub: "A breath prayer", href: "/pray-breath", how: "bundled" },
  { key: "prayer-list-card", emoji: "🕊️", title: "Prayer List", sub: "The people and things you hold — from the last copy on your phone", href: "/prayer-list", how: "saved" },
  { key: "compline", emoji: "🌙", title: "Compline", sub: "The night office, saved with the others", href: "/bcp/daily-office?mode=compline", how: "saved" },
  /**
   * AUDIO DIVINA CAME BACK (owner, 2026-09-06, in two steps). First: "audio
   * divina should be in there" — the Not available section — because the
   * library is a stream and a card that cannot do the thing it names does not
   * belong in the available list. Then, once the logging page was taught to
   * work without the catalogue: "then you would want to make it available
   * offline, cause right now it's gated to offline." So it is available for
   * what it can do — you type what you listened to and log it, and the log
   * queues until you are back — and the sub-line says the rest.
   */
  { key: "listening", emoji: "🎵", title: "Audio Divina", sub: "Log what you listened to by name; searching the library needs a connection", href: "/listening", how: "bundled" },
  { key: "gratitude", emoji: "🙏🏽", title: "Express gratitude", sub: "Logged here, sent when you're back online", href: "/dashboard", how: "bundled" },
  { key: "walk", emoji: "🚶🏽", title: "Contemplative Walk", sub: "Logged here, sent when you're back online", href: "/dashboard", how: "bundled" },
  // The sheet, via the home's hand-off — /reading-log was retired in b14a6fb0
  // and redirects to /dashboard, so this row promised a log and delivered the
  // home screen (audit, 2026-09-16).
  { key: "reading", emoji: "📚", title: "Reading", sub: "Logged here, sent when you're back online", href: "/dashboard?log=reading", how: "bundled" },
];

/**
 * THE KEYS THE HOME ACTUALLY USES, beside the registry's own.
 *
 * The registry above is also the /offline menu, so its keys read as practice
 * names; the home's card keys are not always the same word, and every key
 * this set doesn't know falls to "Not Available Offline". A simulator walk
 * (2026-09-05) found three cards wrongly parked there for exactly that
 * reason: the daily silence card is keyed "silence", the prayer list card
 * "prayer-list-card", and Audio Divina — which is a LOG, not a stream —
 * was simply missing.
 */
// "reading-plan" is here for the same reason "novena" is: /api/me/plans is
// in App.tsx's PERSISTED_QUERY_KEYS, so the day you are ON survives a cold
// boot and reads fine with no connection. (The LIBRARY still needs the
// network — browsing plans is not the practice.)
const EXTRA_OFFLINE_KEYS = ["silence", "prayer-list", "contemplation", "psalms", "guided-prayer", "novena", "reading-plan"];
const OFFLINE_KEYS = new Set([...OFFLINE_PRACTICES.map((p) => p.key), ...EXTRA_OFFLINE_KEYS]);

/**
 * DOES THIS SCREEN WORK WITH NO CONNECTION?
 *
 * The app raises "You're offline — this needs a connection" whenever a query
 * fails with nothing cached. That was written before there was an offline
 * layer, and now it fires over practices that are working perfectly from the
 * phone: the owner met it on Visio, mid-practice, with the saved picture on
 * screen (2026-09-06), and over the office. A background query failing is not
 * news to someone who is looking at the thing they asked for.
 *
 * The routes below are the practices the registry says work offline, plus the
 * decks they open. A failing query on one of these says nothing.
 */
const OFFLINE_ROUTES = [
  ...OFFLINE_PRACTICES.map((p) => p.href.split("?")[0] ?? p.href),
  "/bcp/daily-office", "/offline", "/dashboard", "/daily-progress",
  // The day you are on is persisted (see above), so a background query
  // failing here is not news to someone reading it.
  "/reading-plan",
];

/**
 * Is a HOME CARD one of the offline practices? Card keys are the rhythm's:
 * a side ("morning"/"evening" and their extra-/contemplation- forms) is an
 * office or a bundled practice; the rest are practice keys. Newsletters,
 * publications, podcasts, the icons and the spirituals all need the
 * network — their content is a web page or a stream, not a saved copy.
 */
export function cardAvailableOffline(cardKey: string, sideLevel?: string | null, sideKind?: string | null): boolean {
  /**
   * A practice done today that ISN'T in the rhythm rides in Done under an
   * `extra-practice-` key (see DailyProgressBody). Judge it by the practice it
   * actually is — without this it fell through to `return false` at the bottom
   * and a finished, fully-offline Visio was listed under "Not available".
   *
   * `extra-reflect-` is deliberately NOT unwrapped: a newsletter needs the web
   * whether or not it is in the rhythm, which is the same answer the routine's
   * own reflect- cards get, and the owner's rule that even a read newsletter
   * moves to "Not available" offline.
   */
  // The day's commemoration is Forward Movement's page — a connection, like
  // every newsletter. It is named here rather than left to fall through so the
  // answer is deliberate rather than incidental.
  if (cardKey === "hagiography") return false;
  if (cardKey.startsWith("extra-practice-")) {
    return OFFLINE_KEYS.has(cardKey.slice("extra-practice-".length));
  }
  if (OFFLINE_KEYS.has(cardKey)) return true;
  if (/^(morning|evening)$/.test(cardKey) || /^extra-(morning|evening)$/.test(cardKey)) {
    // A side whose prayer IS a newsletter (the "fdd" level) reads a web page.
    if (sideLevel === "fdd") return false;
    return true;
  }
  if (/^contemplation-(morning|evening)$/.test(cardKey)) {
    // Audio Divina streams; the rest are the sit, the breath, a walk, a look
    // at a saved picture, or a saved passage.
    return sideKind !== "audio";
  }
  // A practice of the reader's own is kept with a tap — nothing to fetch.
  if (cardKey.startsWith("custom-") || cardKey.startsWith("anchor-")) return true;
  return false;
}
