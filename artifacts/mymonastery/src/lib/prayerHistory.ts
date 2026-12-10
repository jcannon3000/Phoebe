import { useEffect, useState } from "react";

/**
 * WHAT THIS PERSON ACTUALLY PRAYS.
 *
 * Owner, 2026-12-10: "on the prayers page, show a card for the most recent
 * prayer the person prayed, and their most prayed."
 *
 * A library of four hundred prayers is a good thing to be able to search and a
 * poor thing to arrive at — most people come back for the same few. These two
 * cards are the shortcut: the one you prayed last, and the one you pray.
 *
 * DEVICE-LOCAL, and deliberately so. What someone prays is about as private as
 * anything in this app, and nothing here needs a server to work: the whole
 * record is two reads of localStorage. The key sits under "phoebe:guest-" so
 * the logout wipe takes it with the rest of a device's stamps
 * ([[reference_logout_wipe_and_local_stamps]]) — signing out should not leave
 * the next person holding your prayers.
 *
 * COUNTED ON OPENING, not on finishing. A prayer has no end event: the slide
 * is closed by going back, and the week's intercessions are read on their
 * publisher's page, where Phoebe learns nothing. Opening one is the only
 * honest signal there is, and for "the one you keep coming back to" it is the
 * right one anyway.
 */

const KEY = "phoebe:guest-prayer-history";
/** Enough to hold a year of praying; a cap only so the key can't grow forever. */
const CAP = 300;

export type PrayedRecord = {
  /** The library's own entry id — what the prayers page reopens it by. */
  id: string;
  title: string;
  group: string;
  source: "prayer" | "collect" | "witness";
  /** Set for the ones read on a publisher's page, so the card opens it there. */
  url?: string;
  count: number;
  /** Epoch ms of the last time it was opened. */
  lastAt: number;
};

type Store = Record<string, PrayedRecord>;

function read(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as Store) : {};
  } catch {
    // A corrupt key is not worth a blank page — see [[reference_blank_screen_bug_class]].
    return {};
  }
}

function write(store: Store): void {
  try {
    const rows = Object.values(store);
    const kept = rows.length <= CAP
      ? store
      // Over the cap, the OLDEST go — not the least prayed, which would throw
      // away exactly the record that makes "most prayed" mean anything.
      : Object.fromEntries(
          rows.sort((a, b) => b.lastAt - a.lastAt).slice(0, CAP).map((r) => [r.id, r]),
        );
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // A full or blocked store costs this feature and nothing else.
  }
}

/** Everyone watching, so a card refreshes the moment a prayer is opened. */
const listeners = new Set<() => void>();
function announce(): void {
  for (const fn of [...listeners]) fn();
}

export function recordPrayed(entry: {
  id: string;
  title: string;
  group: string;
  source: "prayer" | "collect" | "witness";
  url?: string;
}): void {
  const store = read();
  const held = store[entry.id];
  store[entry.id] = {
    id: entry.id,
    // Refreshed every time: a prayer's category or its link can change under
    // it (a witness prayer's week URL, a collect's group), and a stale copy
    // would send the card somewhere that no longer exists.
    title: entry.title,
    group: entry.group,
    source: entry.source,
    ...(entry.url ? { url: entry.url } : {}),
    count: (held?.count ?? 0) + 1,
    lastAt: Date.now(),
  };
  write(store);
  announce();
}

export type PrayerHistory = {
  /** The last one opened. */
  recent: PrayedRecord | null;
  /**
   * The one opened most — null until there IS one, which means: opened at
   * least twice, and not simply the same prayer the recent card already shows.
   * Two cards saying one thing is worse than one card.
   */
  mostPrayed: PrayedRecord | null;
};

export function prayerHistory(): PrayerHistory {
  const rows = Object.values(read()).filter((r) => r && typeof r.id === "string");
  if (rows.length === 0) return { recent: null, mostPrayed: null };
  const recent = [...rows].sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0))[0] ?? null;
  // Ties go to the one prayed most recently — the habit that is still alive.
  const most = [...rows].sort((a, b) => (b.count ?? 0) - (a.count ?? 0) || (b.lastAt ?? 0) - (a.lastAt ?? 0))[0] ?? null;
  const mostPrayed = most && (most.count ?? 0) >= 2 && most.id !== recent?.id ? most : null;
  return { recent, mostPrayed };
}

/**
 * EVERY PRAYED PRAYER, BY ID — what the search weighs results against.
 *
 * Owner, 2026-12-10: "when you search it should also have some priority to
 * ones they have prayed recently." The two cards answer "take me back to it";
 * this answers the quieter half — when someone types "sick" and four prayers
 * match, the one they prayed on Tuesday is almost certainly the one they are
 * reaching for again.
 */
export type PrayedIndex = Record<string, { count: number; lastAt: number }>;

export function prayedIndex(): PrayedIndex {
  const out: PrayedIndex = {};
  for (const r of Object.values(read())) {
    if (!r || typeof r.id !== "string") continue;
    out[r.id] = { count: r.count ?? 0, lastAt: r.lastAt ?? 0 };
  }
  return out;
}

export function usePrayedIndex(): PrayedIndex {
  const [state, setState] = useState<PrayedIndex>(() => prayedIndex());
  useEffect(() => {
    const refresh = () => setState(prayedIndex());
    listeners.add(refresh);
    window.addEventListener("storage", refresh);
    refresh();
    return () => {
      listeners.delete(refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return state;
}

export function usePrayerHistory(): PrayerHistory {
  const [state, setState] = useState<PrayerHistory>(() => prayerHistory());
  useEffect(() => {
    const refresh = () => setState(prayerHistory());
    listeners.add(refresh);
    // Another tab, or the logout wipe, both of which this page should follow.
    window.addEventListener("storage", refresh);
    refresh();
    return () => {
      listeners.delete(refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  return state;
}
