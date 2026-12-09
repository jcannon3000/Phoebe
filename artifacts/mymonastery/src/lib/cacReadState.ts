import { getQueryClient, apiRequest } from "@/lib/queryClient";
import { noteReflectionView } from "@/lib/reflectionViews";
import { enqueueWrite, flushWrites, dropWrite } from "@/lib/writeOutbox";
import { enqueueSession } from "@/lib/sessionOutbox";
import { getSideLevel, getSideReflectionExplicit } from "@/lib/officePrefs";
import { markRecentCompletion } from "@/lib/recentCompletion";
import { undoOfficeToday, clearOfficeUndoToday } from "@/lib/officeManualLog";
import { clearOfficeReminderNotifications } from "@/lib/officeReminders";

/**
 * OFFLINE-SAFE WRITES (owner audit, 2026-09-12: "when things are offline, they
 * sync to the device, and once they come back online the activity syncs to
 * the account"). Every read-mark and credited session here was a
 * fire-and-forget POST with an empty catch: the phone kept the day, the
 * account never heard. Each now falls back to the outboxes, which drain on
 * the next "online" / app-active — same as the office's own manual log.
 */
function postOrQueue(id: string, url: string, body: Record<string, unknown>): void {
  void apiRequest("POST", url, body).catch(() => {
    enqueueWrite(id, "POST", url, body);
    void flushWrites();
  });
}
// Every side CREDIT posted through here is tagged `source: "credit:<practice>"`.
// It is saved exactly like an office prayed from the book (60s, 99 slides,
// completed), so without the tag App Metrics could not tell Simple Guided
// Prayer, Psalms or a reading from an office (2026-09-15).
function postSessionOrQueue(body: Record<string, unknown>): void {
  void apiRequest("POST", "/api/prayer-sessions", body).catch(() => { enqueueSession(body); });
}

// Does this side's rhythm actually prescribe `level`? Psalms and PACT credit a
// side's OFFICE when they're that side's chosen prayer — but they're also
// readable on their own, and crediting then made the office card read "Prayed"
// for an office the user never opened (owner's call: only credit when it IS
// that side's anchor). The local practice flag is still stamped either way, so
// the reading is never lost; only the office-crediting session POST is gated.
function sideIsSetTo(side: "morning" | "evening", level: string): boolean {
  try { return getSideLevel(side) === level; } catch { return false; }
}

// Owner: "if morning prayer is completed either in the checklist... there
// should be no more [morning] prayer notifications in my notification
// center." clearOfficeReminderNotifications() was only ever called from the
// BCP office deck itself + the manual book-log — so a side whose chosen
// prayer is Psalms, Simple Guided Prayer, a custom practice, or FDD (Psalms
// is the new-user MORNING DEFAULT) never cleared the reminder at all, even
// once fully prayed. Same sideIsSetTo gate the office-crediting POST above
// already uses, so reading e.g. Psalms as a mere reflection on a side where
// it ISN'T the chosen anchor doesn't clear a reminder for prayer that
// hasn't actually happened yet.
/**
 * This side's ANCHOR practice was just prayed — credit it properly.
 *
 * Two things have to happen, and only one of them used to:
 *
 *  1. Silence today's reminder for that side (what this always did).
 *
 *  2. LIFT TODAY'S UNDO. Un-logging a side writes a tombstone that masks every
 *     non-local completion signal for the rest of the day (see
 *     officeManualLog's undoOfficeToday). Praying the practice again has to
 *     clear it, or the side can never be marked done again until midnight —
 *     the card's own "completed ✓" pill reads the practice's own flag and goes
 *     green while the rhythm's `morningDone` stays masked, so the card sits in
 *     Next wearing a tick. Reported as: "I completed simple guided and it
 *     didn't go to done."
 *
 *     markCustomPrayed learned this once already, for Chapel ("I had chapel as
 *     done, then I just tapped the card and it jumped to Next, then I could
 *     not get it to mark as done") — and the lesson stayed in that one
 *     function while psalms, guided prayer, FDD, the readings and the three
 *     newsletters-as-anchor all kept the same hole. Fixing it HERE covers
 *     every one of them, and every one added later, because they all already
 *     call this.
 *
 * Both are gated on the practice actually BEING this side's anchor — reading
 * FDD as an add-on must not clear a deliberate undo of the morning office.
 */
function creditSideAnchor(side: "morning" | "evening", level: string): void {
  if (!sideIsSetTo(side, level)) return;
  clearOfficeUndoToday(side);
  clearOfficeReminderNotifications(side);
}

// Tracks whether the user has tapped a daily-reflection link today,
// so surfaces that link to it (the dashboard module + the Morning
// Prayer closing pill) can flip their label between "Read" and
// "Read again."
//
// Storage is localStorage for instant, offline-safe per-device state, AND a
// best-effort server write on each read so the state syncs across devices —
// the daily-progress "Reflect" anchor reads the server side back, so a read
// on mobile shows on web and vice versa. CAC writes to cac_reads (which also
// powers community read-presence); FDD/SSJE write to reflection_reads.
//
// "Today" is computed in the user's LOCAL timezone. We don't try to
// align to a publisher's publish-day rollover — the publisher handles
// "what's today's content" on their side. For the label, local-day
// is what feels like "today" to the reader.
//
// Three daily-reflection sources share this module:
//   • CAC Daily Reflection (Center for Action & Contemplation)
//   • Forward Day by Day (Forward Movement)
//   • SSJE Reflections (Society of Saint John the Evangelist —
//     "Brother, Give Us a Word")
// Each gets its own storage key + custom event so the dashboard
// cards don't ghost-update each other when only one is tapped.

// Today's local date as YYYY-MM-DD. Format is en-CA — that locale
// renders ISO-style 2024-05-26 instead of US 5/26/2024, so the
// strings compare correctly without any parsing.
function todayLocalISO(): string {
  return new Date().toLocaleDateString("en-CA");
}

// Factory: returns a tiny tracker tied to one localStorage key + one
// custom event. Keeps the per-source surfaces honest without a
// second copy of the same logic.
// `cardKey` is the home card this tracker completes — stamped on the day's
// FIRST mark so the home can play that card's completion moment.
/** A stamp that looks like an ISO date, or null. Shared by both keys below. */
function readStamp(key: string): string | null {
  try {
    const v = localStorage.getItem(key);
    return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

/**
 * EVERY KEY A DAY TRACKER OWNS, collected as each tracker is made.
 *
 * The logout wipe (resetDeviceRuleForLogout) asks isDailyReadStateKey instead
 * of listing them. The prefixes it listed — "phoebe:cac-", "phoebe:psalms-read"
 * and the rest — were this factory's EVENT names, hyphenated where the keys
 * have colons, so they matched nothing: the next account signed in on a phone
 * that day inherited the last person's reads, cards already in Done, and the
 * surviving `:synced` stamp made that account's own first read skip its POST.
 * A tracker writes its storage key and `${storageKey}:<suffix>` (`:synced`,
 * `:dwell`), so a new tracker or suffix is wiped without anyone remembering to.
 */
const TRACKER_STORAGE_KEYS = new Set<string>();
export function isDailyReadStateKey(key: string): boolean {
  for (const k of TRACKER_STORAGE_KEYS) {
    if (key === k || key.startsWith(`${k}:`)) return true;
  }
  return false;
}

function makeDailyReadTracker(storageKey: string, eventName: string, syncRead: (ymd: string) => void | Promise<unknown>, cardKey?: string) {
  TRACKER_STORAGE_KEYS.add(storageKey);
  // The day the SERVER has acknowledged, kept apart from the day the reader
  // tapped — see markRead's note on why conflating them lost reads.
  const syncedKey = `${storageKey}:synced`;
  return {
    /** "YYYY-MM-DD" of the last tap, or null. Returns null on storage errors. */
    getLastReadDay(): string | null {
      try {
        const v = localStorage.getItem(storageKey);
        if (typeof v !== "string") return null;
        // Defensive: only return values that look like an ISO date so a
        // corrupted key doesn't poison the comparison below.
        return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
      } catch {
        return null;
      }
    },
    /** True if the user tapped this reflection today (local timezone). */
    hasReadToday(): boolean {
      return this.getLastReadDay() === todayLocalISO();
    },
    /**
     * How long the reader actually stayed with it, in ms, if the surface that
     * marked it knew. Null when nothing measured — a web tab, or a path that
     * marks on open.
     *
     * The routine's own newsletters do not care: opening one is keeping it,
     * and that is unchanged. This exists for a newsletter that ISN'T in the
     * rhythm, which the home shows in Done only after a real read (owner: "if
     * it is a newsletter, make sure they read it for more than 10 seconds
     * before putting it in done … this is only if its a newsletter not in
     * their routine").
     */
    dwellMsToday(): number | null {
      try {
        const raw = localStorage.getItem(`${storageKey}:dwell`);
        if (!raw) return null;
        const [ymd, ms] = raw.split("|");
        if (ymd !== todayLocalISO()) return null;
        const n = Number(ms);
        return Number.isFinite(n) ? n : null;
      } catch { return null; }
    },
    /** Stamp today as read locally + notify listeners, and best-effort sync to
     *  the server so the read shows up on the user's other devices too.
     *  `dwellMs` is how long the reader was open, when the caller measured it. */
    markRead(dwellMs?: number): void {
      const ymd = todayLocalISO();
      if (typeof dwellMs === "number" && Number.isFinite(dwellMs)) {
        // Keep the LONGEST read of the day: someone who opens it briefly, comes
        // back and reads properly has read it properly.
        try {
          const prev = this.dwellMsToday() ?? 0;
          localStorage.setItem(`${storageKey}:dwell`, `${ymd}|${Math.max(prev, Math.round(dwellMs))}`);
        } catch { /* private mode */ }
      }
      /**
       * Sync only on the day's FIRST mark — but judged by whether the SERVER
       * has it, not by whether the local stamp is set.
       *
       * Those are different, and conflating them lost reads. The guard used to
       * be `getLastReadDay() === ymd`: the same key markRead is about to write.
       * So any path that stamped the day locally without a successful POST —
       * an offline read, a failed request (this call swallows its own errors),
       * a surface that marks on open as well as on finish — permanently
       * suppressed the sync for that day. The card said kept, and the server
       * never heard.
       *
       * Reported on the Dean's Commentary: "my streak was at 10 yesterday, I
       * did it again, and it's now at 10 again." The streak is computed
       * server-side from these rows, so a read that never lands can't move it,
       * however many times you read.
       *
       * Tracking the CONFIRMED day separately also makes the retry below
       * possible: a read stamped locally but never acknowledged stays pending
       * and is re-sent on the next app start or reconnect.
       */
      const alreadyConfirmed = readStamp(syncedKey) === ymd;
      // "phoebe:<source>:last-read-day" → the Reflections page's ordering.
      noteReflectionView(storageKey.split(":")[1]!);
      try {
        localStorage.setItem(storageKey, ymd);
        window.dispatchEvent(new Event(eventName));
      } catch {
        /* private mode / quota — non-fatal */
      }
      if (alreadyConfirmed) return;
      if (cardKey) markRecentCompletion(cardKey);
      void this.syncPending();
    },
    /**
     * Send today's read if it hasn't been confirmed yet. Safe to call at any
     * time — it no-ops unless there is a local read the server hasn't
     * acknowledged. Called on every mark, and again on app start / reconnect.
     */
    async syncPending(): Promise<void> {
      const ymd = todayLocalISO();
      if (this.getLastReadDay() !== ymd) return;
      if (readStamp(syncedKey) === ymd) return;
      try {
        await syncRead(ymd);
        try { localStorage.setItem(syncedKey, ymd); } catch { /* non-fatal */ }
      } catch {
        // Offline, signed out, or a server hiccup — leave it pending so the
        // next flush tries again rather than losing the day.
      }
    },
    /** Clear today's mark (only if it's actually set today) + notify listeners
     *  — the undo half of markRead, for surfaces where re-tapping an
     *  already-done card should toggle it back off rather than no-op re-mark
     *  the same day. Local-only: there's no matching "un-sync" call, since the
     *  server-side session row this credited is a historical fact either way. */
    unmarkRead(): void {
      if (this.getLastReadDay() !== todayLocalISO()) return;
      try {
        localStorage.removeItem(storageKey);
        window.dispatchEvent(new Event(eventName));
      } catch {
        /* private mode / quota — non-fatal */
      }
    },
    /** Event name to subscribe to for hot updates from other surfaces. */
    eventName,
  };
}

const cacTracker = makeDailyReadTracker(
  "phoebe:cac:last-read-day", "phoebe:cac-read",
  (ymd) => { postOrQueue(`cac-read:${ymd}`, "/api/cac/read", { ymd }); },
  "reflect-cac",
);
const fddTracker = makeDailyReadTracker(
  "phoebe:fdd:last-read-day", "phoebe:fdd-read",
  (ymd) => { postOrQueue(`reflect-read:fdd:${ymd}`, "/api/reflections/read", { source: "fdd", ymd }); },
  "reflect-fdd",
);
const ssjeTracker = makeDailyReadTracker(
  "phoebe:ssje:last-read-day", "phoebe:ssje-read",
  (ymd) => { postOrQueue(`reflect-read:ssje:${ymd}`, "/api/reflections/read", { source: "ssje", ymd }); },
  "reflect-ssje",
);
const vtsTracker = makeDailyReadTracker(
  "phoebe:vts:last-read-day", "phoebe:vts-read",
  (ymd) => { postOrQueue(`reflect-read:vts:${ymd}`, "/api/reflections/read", { source: "vts", ymd }); },
  "reflect-vts",
);
/**
 * NOUWEN, SOJOURNERS AND GRIST TRACK LIKE THE REST.
 *
 * Owner: "make sure all reflections are availble in the customizer and they
 * save when a user implements them." These three arrived as LINKS ONLY — a
 * page to open from the Reflections menu, with no tracker and no day-flag —
 * which is exactly why they could not be chosen: a rhythm is made of things
 * that can be kept, and nothing here could record having been read. So they
 * get the same day tracker every other source has, and everything downstream
 * (the home card, the dot, the streak, the office's closing pill) follows
 * from that one fact rather than from a special case per surface.
 */
const nouwenTracker = makeDailyReadTracker(
  "phoebe:nouwen:last-read-day", "phoebe:nouwen-read",
  (ymd) => { postOrQueue(`reflect-read:nouwen:${ymd}`, "/api/reflections/read", { source: "nouwen", ymd }); },
  "reflect-nouwen",
);
const sojoTracker = makeDailyReadTracker(
  "phoebe:sojo:last-read-day", "phoebe:sojo-read",
  (ymd) => { postOrQueue(`reflect-read:sojo:${ymd}`, "/api/reflections/read", { source: "sojo", ymd }); },
  "reflect-sojo",
);
/**
 * PRAY AS YOU GO — the one that is HEARD (owner, 2026-09-17: "we want it as a
 * daily reflection, but it comes up as an audio player", "instead of opening
 * to there website … open to play the podcast").
 *
 * Every other source here is a page the reader opens; this one is the Jesuits'
 * daily session played in Phoebe's own player (pages/reflect-payg), and the
 * player marks it read once it has been heard. Everything downstream — the
 * card, its dot, the streak, a side that takes it as its prayer — reads this
 * tracker exactly as it reads the others.
 */
const paygTracker = makeDailyReadTracker(
  "phoebe:payg:last-read-day", "phoebe:payg-read",
  (ymd) => { postOrQueue(`reflect-read:payg:${ymd}`, "/api/reflections/read", { source: "payg", ymd }); },
  "reflect-payg",
);
/**
 * TAIZÉ DAILY PRAYER — Brother Matthew's short prayer for the day (owner,
 * 2026-09-19: "create a new daily with the Taize daily prayer … like the SSJE
 * reader"). The page lists several days; the reader keeps only today's card
 * (BibleWebViewController readerJS, taizePick). Read-gated like SSJE: opening
 * it is not reading it. Key "taizeprayer", NOT "taize" — that is the weekly
 * meditation.
 */
const taizePrayerTracker = makeDailyReadTracker(
  "phoebe:taizeprayer:last-read-day", "phoebe:taizeprayer-read",
  (ymd) => { postOrQueue(`reflect-read:taizeprayer:${ymd}`, "/api/reflections/read", { source: "taizeprayer", ymd }); },
  "reflect-taizeprayer",
);
/**
 * THE DAY'S COMMEMORATION — the life behind the feast.
 *
 * Synced as reflection_reads source "hagiography" (2026-09-15). It was a
 * device-only day-flag, which kept it off App Metrics entirely — owner: "Someone
 * who only keeps those doesn't show as praying … Fix this." Nothing reads it
 * back across devices yet; the flag here still drives the card.
 */
const hagiographyTracker = makeDailyReadTracker(
  "phoebe:hagiography:last-read-day", "phoebe:hagiography-read",
  (ymd) => { postOrQueue(`reflect-read:hagiography:${ymd}`, "/api/reflections/read", { source: "hagiography", ymd }); },
  "hagiography",
);
export const HAGIOGRAPHY_READ_EVENT = hagiographyTracker.eventName;
export function hasReadHagiographyToday(): boolean { return hagiographyTracker.hasReadToday(); }
export function markHagiographyRead(): void { hagiographyTracker.markRead(); }
export function unmarkHagiographyToday(): void { hagiographyTracker.unmarkRead(); }

const gristTracker = makeDailyReadTracker(
  "phoebe:grist:last-read-day", "phoebe:grist-read",
  (ymd) => { postOrQueue(`reflect-read:grist:${ymd}`, "/api/reflections/read", { source: "grist", ymd }); },
  "reflect-grist",
);
/**
 * THE AVERAGE EPISCOPALIAN — the first MONTHLY source (owner, 2026-12-07:
 * "Could you include Average Episcopalian as a publication and put it in
 * reflections, its not daily, you'll have to check for when it is updated").
 *
 * The DAY tracker below is the ordinary one, deliberately: once the reader
 * opens an issue, the card, the dot, the week's kept days, the widget and the
 * streak must all behave exactly as they do for CAC — one value, one seam
 * (reference_completion_signal_invariant). What is different about a monthly
 * publication is not how a read is recorded, it is whether there is anything
 * to read, and that question is answered by ISSUE IDENTITY rather than by the
 * date: see the slug store below.
 */
const avgEpisTracker = makeDailyReadTracker(
  "phoebe:avgepis:last-read-day", "phoebe:avgepis-read",
  (ymd) => { postOrQueue(`reflect-read:avgepis:${ymd}`, "/api/reflections/read", { source: "avgepis", ymd }); },
  "reflect-avgepis",
);

/**
 * EVERY TRACKED SOURCE, IN ONE PLACE.
 *
 * What used to stand here was a ternary chain per question — read tracker,
 * unlog tracker, anchor credit, per-side flag — each ending in a bare `:
 * fddTracker` fallback. A chain like that does not fail when a source is
 * added to the type: it silently answers "fdd" for the new one, so a Nouwen
 * read would have flipped Forward Day by Day's dot. A map cannot do that —
 * TypeScript requires the record to be complete, so adding an eighth source
 * is a compile error at every site that must learn about it, which is what
 * you want from a list this widely consulted.
 */
export type TrackedReflection = "cac" | "fdd" | "ssje" | "vts" | "nouwen" | "sojo" | "grist" | "payg" | "taizeprayer" | "avgepis";
const DAY_TRACKERS: Record<TrackedReflection, ReturnType<typeof makeDailyReadTracker>> = {
  cac: cacTracker, fdd: fddTracker, ssje: ssjeTracker, vts: vtsTracker,
  nouwen: nouwenTracker, sojo: sojoTracker, grist: gristTracker, payg: paygTracker,
  taizeprayer: taizePrayerTracker, avgepis: avgEpisTracker,
};

/**
 * FULLY unlog today's reflection read — the ✓ on a reflection card (owner:
 * every home card unlogs by its check). Three coordinated halves, mirroring
 * practiceCompletion's unmark:
 *   1. the local read stamp (tracker.unmarkRead) + its synced marker, so the
 *      pending-sync retry doesn't quietly re-mark the day;
 *   2. the server row (DELETE — /api/cac/read for CAC, /api/reflections/read
 *      for the rest), so other devices agree;
 *   3. THIS device's React-Query cache of /api/me/reflections-read — done is
 *      local || server, and a cache still carrying today's read kept the
 *      card in Done after both writes landed (the same stale-cache class the
 *      iOS unlog report exposed on practice-completion).
 */
export function unlogReflectionToday(source: TrackedReflection): void {
  const ymd = todayLocalISO();
  const tracker = DAY_TRACKERS[source];
  tracker.unmarkRead();
  // A read that failed to post is still waiting in the outbox under this id;
  // take it back too, or the next flush marks the day read again on every
  // device (audit, 2026-09-14). Same ids as postOrQueue's callers above.
  dropWrite(source === "cac" ? `cac-read:${ymd}` : `reflect-read:${source}:${ymd}`);
  try { localStorage.removeItem(`phoebe:${source}:last-read-day:synced`); } catch { /* non-fatal */ }
  const del = source === "cac"
    ? () => apiRequest("DELETE", "/api/cac/read", { ymd })
    : () => apiRequest("DELETE", "/api/reflections/read", { source, ymd });
  del().catch(() => { setTimeout(() => { del().catch(() => { /* offline — local already cleared */ }); }, 3000); });
  try {
    const qc = getQueryClient();
    qc?.setQueriesData({ queryKey: ["/api/me/reflections-read"] }, (old: unknown) => {
      const o = old as Record<string, boolean> | undefined;
      if (!o || typeof o !== "object") return old;
      return { ...o, [source]: false };
    });
    void qc?.invalidateQueries({ queryKey: ["/api/me/reflections-read"] });
  } catch { /* non-fatal */ }
}

/**
 * Re-send any read the server hasn't acknowledged yet.
 *
 * Owner: "every time the user reads it should log that, so we can see what
 * their streak is at." A read is stamped locally the instant it happens, but
 * the POST that the STREAK is computed from can fail — offline, a dropped
 * request, signed out at that moment — and markRead swallows its own errors.
 * Without this, that day was simply never recorded and the streak sat still
 * however many times the reader came back.
 *
 * Called on app start and whenever the device reconnects, alongside the
 * prayer-session outbox flush. Each tracker no-ops unless it has a read from
 * TODAY that hasn't been confirmed.
 */
export function retryPendingReflectionReads(): void {
  for (const t of [cacTracker, fddTracker, ssjeTracker, vtsTracker]) {
    void t.syncPending();
  }
}
// Praying the Psalms — the done tracker for the psalms office form.
// SIDE-SCOPED: morning and evening psalms are tracked separately, so praying the
// morning psalms doesn't mark the evening side done (a user can have psalms on
// both). Both fire the same event so every listener refreshes.
export const PSALMS_READ_EVENT = "phoebe:psalms-read";

/** Psalms USED TO BE local-only — the tracker was built with a no-op sync while
 *  the CAC/FDD/SSJE trackers beside it POSTed. Since guestSeed seeds psalms into
 *  both sides, that made the DEFAULT practice the one that recorded nothing:
 *  a month of morning + evening psalms left zero rows on the server, so streak,
 *  office history, the weekly grid and the parish rollup were all empty, the
 *  reminder cron never learned the user had prayed, and everything vanished on
 *  reinstall. (2026-07-21 data audit.)
 *
 *  Psalms is one of the three BCP forms a side can take (office / devotion /
 *  psalms), so it credits that side's office. We deliberately reuse the DEVOTION
 *  surfaces rather than minting `morning-psalms`: those four surfaces are the
 *  ones every existing rollup already agrees on (office-history-week, the office
 *  streak, practice-week, walkProgress), so this counts everywhere with no server
 *  change and without adding a sixth surface set that disagrees with the other
 *  five. Which form was actually prayed stays recorded in the routine's per-side
 *  level. Mirrors markOfficeBookComplete in lib/officeManualLog.ts. */
function syncPsalmsSession(side: "morning" | "evening"): void {
  // Only when Psalms IS this side's prayer — see sideIsSetTo above.
  if (!sideIsSetTo(side, "psalms")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:psalms",
    durationSeconds: 60,
    // Clears the "actually prayed an office" (>=3 slides) filter the community
    // rollups apply.
    slidesCompleted: 99,
    completed: true,
    startedAt: now.toISOString(),
    endedAt: now.toISOString(),
  });
}

const psalmsTrackerMorning = makeDailyReadTracker("phoebe:psalms:morning:last-read-day", PSALMS_READ_EVENT, () => syncPsalmsSession("morning"), "morning");
const psalmsTrackerEvening = makeDailyReadTracker("phoebe:psalms:evening:last-read-day", PSALMS_READ_EVENT, () => syncPsalmsSession("evening"), "evening");
const psalmsTrackerFor = (side: "morning" | "evening") => (side === "evening" ? psalmsTrackerEvening : psalmsTrackerMorning);
export function hasPrayedPsalmsToday(side: "morning" | "evening" = "morning"): boolean { return psalmsTrackerFor(side).hasReadToday(); }
export function markPsalmsPrayed(side: "morning" | "evening" = "morning"): void { psalmsTrackerFor(side).markRead(); creditSideAnchor(side, "psalms"); }

// Simple Guided Prayer (Praise / Confession / Thanksgiving / Supplication) —
// same shape as Psalms above: a per-side alternative to the BCP office, so
// morning and evening are tracked independently (a user can pray it on one
// side, both, or neither). Reuses the devotion surfaces for rollup credit
// (office-history-week, streak, practice-week, the parish rollup) — same
// reasoning as syncPsalmsSession: those surfaces are what every existing
// rollup already agrees on, so this counts everywhere with no server change.
export const GUIDED_PRAYER_READ_EVENT = "phoebe:guided-prayer-read";
function syncGuidedPrayerSession(side: "morning" | "evening"): void {
  // Only when Simple Guided Prayer IS this side's prayer — see sideIsSetTo.
  if (!sideIsSetTo(side, "guided-prayer")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:guided-prayer",
    durationSeconds: 60,
    slidesCompleted: 99,
    completed: true,
    startedAt: now.toISOString(),
    endedAt: now.toISOString(),
  });
}
const guidedPrayerTrackerMorning = makeDailyReadTracker("phoebe:guided-prayer:morning:last-read-day", GUIDED_PRAYER_READ_EVENT, () => syncGuidedPrayerSession("morning"), "morning");
const guidedPrayerTrackerEvening = makeDailyReadTracker("phoebe:guided-prayer:evening:last-read-day", GUIDED_PRAYER_READ_EVENT, () => syncGuidedPrayerSession("evening"), "evening");
const guidedPrayerTrackerFor = (side: "morning" | "evening") => (side === "evening" ? guidedPrayerTrackerEvening : guidedPrayerTrackerMorning);
export function hasPrayedGuidedPrayerToday(side: "morning" | "evening" = "morning"): boolean { return guidedPrayerTrackerFor(side).hasReadToday(); }
export function markGuidedPrayerPrayed(side: "morning" | "evening" = "morning"): void { guidedPrayerTrackerFor(side).markRead(); creditSideAnchor(side, "guided-prayer"); }

// A side's own "Create your own" practice (level "custom", named via
// officePrefs.getSideCustomName) — same shape as Simple Guided Prayer above,
// just a plain tap-to-mark-done instead of a slideshow.
export const CUSTOM_PRAYER_READ_EVENT = "phoebe:custom-prayer-read";
function syncCustomPrayerSession(side: "morning" | "evening"): void {
  // Only when this side's own practice IS this side's prayer — see sideIsSetTo.
  if (!sideIsSetTo(side, "custom")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:custom",
    durationSeconds: 60,
    slidesCompleted: 99,
    completed: true,
    startedAt: now.toISOString(),
    endedAt: now.toISOString(),
  });
}
const customPrayerTrackerMorning = makeDailyReadTracker("phoebe:custom-prayer:morning:last-read-day", CUSTOM_PRAYER_READ_EVENT, () => syncCustomPrayerSession("morning"), "morning");
const customPrayerTrackerEvening = makeDailyReadTracker("phoebe:custom-prayer:evening:last-read-day", CUSTOM_PRAYER_READ_EVENT, () => syncCustomPrayerSession("evening"), "evening");
const customPrayerTrackerFor = (side: "morning" | "evening") => (side === "evening" ? customPrayerTrackerEvening : customPrayerTrackerMorning);
export function hasPrayedCustomToday(side: "morning" | "evening" = "morning"): boolean { return customPrayerTrackerFor(side).hasReadToday(); }
/**
 * Mark a "Create your own" side practice as prayed.
 *
 * Lifts today's undo tombstone as well as setting the stamp. unmarkCustomPrayed
 * writes that tombstone (it has to — see its note), and a side's done-state is
 * masked by it for the rest of the day, so without this a practice undone once
 * could never be marked done again. logOfficeToday clears the same keys inline
 * for every other level, on the same reasoning: a deliberate re-log outranks an
 * earlier undo.
 */
export function markCustomPrayed(side: "morning" | "evening" = "morning"): void {
  customPrayerTrackerFor(side).markRead();
  clearOfficeUndoToday(side);
  creditSideAnchor(side, "custom");
}
/**
 * Un-mark a "Create your own" side practice.
 *
 * Clearing the local stamp is not enough. markCustomPrayed ALSO posts a
 * prayer_session (syncCustomPrayerSession above), and a side's done-state is
 * the local flag OR the server's office history for today — so dropping only
 * the local half left the server still saying "kept", the card snapped
 * straight back to done, and the practice could not be un-logged at all.
 *
 * So it takes the same route every other level's undo takes: undoOfficeToday
 * writes a per-side TOMBSTONE that masks the server signal for the rest of the
 * day. (Reached from the card's ✓ and its confirm popup. The card BODY used
 * to call this too, as a toggle; owner asked for that to stop — an undo big
 * enough to hit by accident, with no confirmation, next to a ✓ that asks
 * first. See DailyProgressBody's card-body note.)
 */
export function unmarkCustomPrayed(side: "morning" | "evening" = "morning"): void {
  customPrayerTrackerFor(side).unmarkRead();
  undoOfficeToday(side);
}

// Forward Day by Day USED AS a side's prayer — the office slot, not the
// reflection card. Same shape as Psalms / Simple Guided Prayer above and for the
// same reason: FDD's global read-flag (`fddTracker` below) is ONE key, so a
// single read lit the reflection card AND both offices at once. These per-side
// keys are separate from that global one — reading FDD as a reflection still
// stamps only the reflection; taking FDD AS this side's prayer stamps this side.
export const FDD_PRAYED_EVENT = "phoebe:fdd-prayed";
function syncFddSession(side: "morning" | "evening"): void {
  // Only when Forward Day by Day IS this side's prayer — see sideIsSetTo above.
  if (!sideIsSetTo(side, "fdd")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:fdd",
    durationSeconds: 60,
    slidesCompleted: 99,
    completed: true,
    startedAt: now.toISOString(),
    endedAt: now.toISOString(),
  });
}
const fddTrackerMorning = makeDailyReadTracker("phoebe:fdd:morning:last-read-day", FDD_PRAYED_EVENT, () => syncFddSession("morning"), "morning");
const fddTrackerEvening = makeDailyReadTracker("phoebe:fdd:evening:last-read-day", FDD_PRAYED_EVENT, () => syncFddSession("evening"), "evening");
const fddTrackerFor = (side: "morning" | "evening") => (side === "evening" ? fddTrackerEvening : fddTrackerMorning);
export function hasPrayedFddToday(side: "morning" | "evening" = "morning"): boolean { return fddTrackerFor(side).hasReadToday(); }
export function markFddPrayed(side: "morning" | "evening" = "morning"): void { fddTrackerFor(side).markRead(); creditSideAnchor(side, "fdd"); }

/**
 * Any of the four reflection sources can serve as a side's actual ANCHOR
 * (the "Reflection" row in the customizer — see WayOfLoveRuleFlow.tsx's own
 * note on this) — not just Forward Day by Day, which is all this originally
 * supported. Owner: "audit especially how any newsletter can be an anchor
 * practice, make sure this works properly."
 *
 * Mirrors fddTrackerMorning/Evening exactly, one factory call per source, so
 * CAC/SSJE/VTS get the SAME separation FDD already had: reading one as a
 * plain reflection (the global tracker above) stamps only the reflection;
 * taking it AS this side's prayer stamps this side too, and posts its own
 * prayer-session row so office-history / streaks / cross-device sync all
 * see it — the exact thing that was missing (the "Reflection" row wrote
 * level "fdd" unconditionally regardless of which source was actually
 * chosen, so CAC/SSJE/VTS never credited anything as an anchor at all).
 *
 * The LEVEL stays the single string "fdd" for every source (a deliberate,
 * pre-existing sentinel meaning "a reflection is this side's anchor" — see
 * getSideLevel/OfficeLevel); WHICH source is a separate question these
 * trackers don't need to answer themselves, only the callers that already
 * know which source they're crediting.
 */
function syncCacSession(side: "morning" | "evening"): void {
  if (!sideIsSetTo(side, "fdd")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:cac",
    durationSeconds: 60, slidesCompleted: 99, completed: true,
    startedAt: now.toISOString(), endedAt: now.toISOString(),
  });
}
export const CAC_PRAYED_EVENT = "phoebe:cac-prayed";
const cacTrackerMorning = makeDailyReadTracker("phoebe:cac:morning:last-read-day", CAC_PRAYED_EVENT, () => syncCacSession("morning"), "morning");
const cacTrackerEvening = makeDailyReadTracker("phoebe:cac:evening:last-read-day", CAC_PRAYED_EVENT, () => syncCacSession("evening"), "evening");
const cacTrackerFor = (side: "morning" | "evening") => (side === "evening" ? cacTrackerEvening : cacTrackerMorning);
export function hasPrayedCacToday(side: "morning" | "evening" = "morning"): boolean { return cacTrackerFor(side).hasReadToday(); }
export function markCacPrayed(side: "morning" | "evening" = "morning"): void { cacTrackerFor(side).markRead(); creditSideAnchor(side, "fdd"); }

function syncSsjeSession(side: "morning" | "evening"): void {
  if (!sideIsSetTo(side, "fdd")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:ssje",
    durationSeconds: 60, slidesCompleted: 99, completed: true,
    startedAt: now.toISOString(), endedAt: now.toISOString(),
  });
}
export const SSJE_PRAYED_EVENT = "phoebe:ssje-prayed";
const ssjeTrackerMorning = makeDailyReadTracker("phoebe:ssje:morning:last-read-day", SSJE_PRAYED_EVENT, () => syncSsjeSession("morning"), "morning");
const ssjeTrackerEvening = makeDailyReadTracker("phoebe:ssje:evening:last-read-day", SSJE_PRAYED_EVENT, () => syncSsjeSession("evening"), "evening");
const ssjeTrackerFor = (side: "morning" | "evening") => (side === "evening" ? ssjeTrackerEvening : ssjeTrackerMorning);
export function hasPrayedSsjeToday(side: "morning" | "evening" = "morning"): boolean { return ssjeTrackerFor(side).hasReadToday(); }
export function markSsjePrayed(side: "morning" | "evening" = "morning"): void { ssjeTrackerFor(side).markRead(); creditSideAnchor(side, "fdd"); }

function syncVtsSession(side: "morning" | "evening"): void {
  if (!sideIsSetTo(side, "fdd")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:vts",
    durationSeconds: 60, slidesCompleted: 99, completed: true,
    startedAt: now.toISOString(), endedAt: now.toISOString(),
  });
}
export const VTS_PRAYED_EVENT = "phoebe:vts-prayed";
const vtsTrackerMorning = makeDailyReadTracker("phoebe:vts:morning:last-read-day", VTS_PRAYED_EVENT, () => syncVtsSession("morning"), "morning");
const vtsTrackerEvening = makeDailyReadTracker("phoebe:vts:evening:last-read-day", VTS_PRAYED_EVENT, () => syncVtsSession("evening"), "evening");
const vtsTrackerFor = (side: "morning" | "evening") => (side === "evening" ? vtsTrackerEvening : vtsTrackerMorning);
export function hasPrayedVtsToday(side: "morning" | "evening" = "morning"): boolean { return vtsTrackerFor(side).hasReadToday(); }
export function markVtsPrayed(side: "morning" | "evening" = "morning"): void { vtsTrackerFor(side).markRead(); creditSideAnchor(side, "fdd"); }

/**
 * THE PER-SIDE FLAG for the three sources that just gained one.
 *
 * A reflection can be a side's ANCHOR — the thing that side's prayer IS —
 * and then the side needs its own kept-today flag, separate from the global
 * "read it somewhere today". Same shape as VTS above, including the session
 * post, which is what makes a newsletter-as-prayer show up in the week's
 * kept days rather than only on the card.
 */
const nouwenTrackerMorning = makeDailyReadTracker("phoebe:nouwen:morning:last-read-day", "phoebe:nouwen-prayed", () => syncVtsSession("morning"), "morning");
const nouwenTrackerEvening = makeDailyReadTracker("phoebe:nouwen:evening:last-read-day", "phoebe:nouwen-prayed", () => syncVtsSession("evening"), "evening");
const sojoTrackerMorning = makeDailyReadTracker("phoebe:sojo:morning:last-read-day", "phoebe:sojo-prayed", () => syncVtsSession("morning"), "morning");
const sojoTrackerEvening = makeDailyReadTracker("phoebe:sojo:evening:last-read-day", "phoebe:sojo-prayed", () => syncVtsSession("evening"), "evening");
const gristTrackerMorning = makeDailyReadTracker("phoebe:grist:morning:last-read-day", "phoebe:grist-prayed", () => syncVtsSession("morning"), "morning");
const gristTrackerEvening = makeDailyReadTracker("phoebe:grist:evening:last-read-day", "phoebe:grist-prayed", () => syncVtsSession("evening"), "evening");
const paygTrackerMorning = makeDailyReadTracker("phoebe:payg:morning:last-read-day", "phoebe:payg-prayed", () => syncVtsSession("morning"), "morning");
const paygTrackerEvening = makeDailyReadTracker("phoebe:payg:evening:last-read-day", "phoebe:payg-prayed", () => syncVtsSession("evening"), "evening");
const taizePrayerTrackerMorning = makeDailyReadTracker("phoebe:taizeprayer:morning:last-read-day", "phoebe:taizeprayer-prayed", () => syncVtsSession("morning"), "morning");
const taizePrayerTrackerEvening = makeDailyReadTracker("phoebe:taizeprayer:evening:last-read-day", "phoebe:taizeprayer-prayed", () => syncVtsSession("evening"), "evening");
const avgEpisTrackerMorning = makeDailyReadTracker("phoebe:avgepis:morning:last-read-day", "phoebe:avgepis-prayed", () => syncVtsSession("morning"), "morning");
const avgEpisTrackerEvening = makeDailyReadTracker("phoebe:avgepis:evening:last-read-day", "phoebe:avgepis-prayed", () => syncVtsSession("evening"), "evening");

/** Per-side kept flag for every tracked source — see DAY_TRACKERS' note on
 *  why this is a map and not another ternary chain. */
const SIDE_TRACKERS: Record<TrackedReflection, (side: "morning" | "evening") => ReturnType<typeof makeDailyReadTracker>> = {
  cac: cacTrackerFor, fdd: fddTrackerFor, ssje: ssjeTrackerFor, vts: vtsTrackerFor,
  nouwen: (side) => (side === "evening" ? nouwenTrackerEvening : nouwenTrackerMorning),
  sojo: (side) => (side === "evening" ? sojoTrackerEvening : sojoTrackerMorning),
  grist: (side) => (side === "evening" ? gristTrackerEvening : gristTrackerMorning),
  payg: (side) => (side === "evening" ? paygTrackerEvening : paygTrackerMorning),
  taizeprayer: (side) => (side === "evening" ? taizePrayerTrackerEvening : taizePrayerTrackerMorning),
  avgepis: (side) => (side === "evening" ? avgEpisTrackerEvening : avgEpisTrackerMorning),
};

/**
 * Reading a newsletter ONCE should satisfy it once, wherever it appears.
 *
 * A source can be BOTH a side's anchor (level "fdd", named after the source by
 * sideOfficeTitle — so a CAC anchor's card reads "CAC Daily Meditation") and a
 * reflection card in the home layout. Picking Reflection as the morning anchor
 * in the customizer produces exactly that pairing by default, because the
 * side's reflection is set from the same newsletter list the card comes from.
 *
 * The two are tracked by DIFFERENT flags — hasReadCacToday() for the card,
 * hasPrayedCacToday(side) for the anchor — so the reader saw two cards with
 * the identical title and reading it cleared only one of them. Crossing the
 * credit here, at the two write points, keeps every reader of those flags
 * (cards, dots, weekly rows, the widget, the bell) consistent without anyone
 * having to know about the pairing.
 */
function sidesAnchoredTo(source: TrackedReflection): Array<"morning" | "evening"> {
  const out: Array<"morning" | "evening"> = [];
  for (const side of ["morning", "evening"] as const) {
    try {
      if (getSideLevel(side) !== "fdd") continue;
      if ((getSideReflectionExplicit(side) ?? "fdd") === source) out.push(side);
    } catch { /* storage unavailable — no cross-credit, never a throw */ }
  }
  return out;
}

/** The global "read it today" tracker for a source — the reflection CARD's flag. */
function readTrackerFor(source: TrackedReflection) {
  return DAY_TRACKERS[source];
}

/**
 * Mark a source read, and credit any side whose ANCHOR is that source.
 * Called from every mark*Read below rather than from the cards, so a read
 * from anywhere counts everywhere.
 */
function creditAnchorsFor(source: TrackedReflection): void {
  for (const side of sidesAnchoredTo(source)) {
    SIDE_TRACKERS[source](side).markRead();
    // Every reflection anchor stores level "fdd" — the sentinel for "a
    // newsletter is this side's prayer" — whichever source it actually is.
    creditSideAnchor(side, "fdd");
  }
}

/** Which per-side tracker owns a given reflection source's anchor credit. */
export function hasPrayedReflectionToday(source: TrackedReflection, side: "morning" | "evening" = "morning"): boolean {
  return SIDE_TRACKERS[source](side).hasReadToday();
}
export function markReflectionPrayed(source: TrackedReflection, side: "morning" | "evening" = "morning"): void {
  // …and the card's own flag, so the anchor and the reflection card can't
  // disagree about a newsletter that was read once. Writing the tracker
  // directly (not mark*Read) keeps this one hop — mark*Read credits anchors,
  // which is the direction we're already coming from.
  try { readTrackerFor(source).markRead(); } catch { /* non-fatal */ }
  SIDE_TRACKERS[source](side).markRead();
  creditSideAnchor(side, "fdd");
}

// Daily Scripture Readings (Forward Movement's daily-readings page) USED AS
// a side's prayer — same shape as FDD above, anchor-only (no separate
// reflection-newsletter concept — this practice is never offered as one of
// the CAC/FDD/SSJE/VTS reflection choices, it only exists as a side anchor).
export const READINGS_PRAYED_EVENT = "phoebe:readings-prayed";
function syncReadingsSession(side: "morning" | "evening"): void {
  // Only when Daily Scripture Readings IS this side's prayer — see sideIsSetTo above.
  if (!sideIsSetTo(side, "readings")) return;
  const now = new Date();
  postSessionOrQueue({
    surface: side === "morning" ? "morning-devotion" : "early-evening-devotion",
    source: "credit:readings",
    durationSeconds: 60,
    slidesCompleted: 99,
    completed: true,
    startedAt: now.toISOString(),
    endedAt: now.toISOString(),
  });
}
const readingsTrackerMorning = makeDailyReadTracker("phoebe:readings:morning:last-read-day", READINGS_PRAYED_EVENT, () => syncReadingsSession("morning"), "morning");
const readingsTrackerEvening = makeDailyReadTracker("phoebe:readings:evening:last-read-day", READINGS_PRAYED_EVENT, () => syncReadingsSession("evening"), "evening");
const readingsTrackerFor = (side: "morning" | "evening") => (side === "evening" ? readingsTrackerEvening : readingsTrackerMorning);
export function hasPrayedReadingsToday(side: "morning" | "evening" = "morning"): boolean { return readingsTrackerFor(side).hasReadToday(); }
export function markReadingsPrayed(side: "morning" | "evening" = "morning"): void { readingsTrackerFor(side).markRead(); creditSideAnchor(side, "readings"); }

// Forward Movement's daily-readings page — a real page per calendar date
// (https://prayer.forwardmovement.org/daily-readings/YYYY-MM-DD), unlike
// FDD's single stable URL, so this is a function of "today" rather than a
// constant. Local calendar day, matching todayLocalISO's own convention.
export function getReadingsTodayUrl(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const ymd = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `https://prayer.forwardmovement.org/daily-readings/${ymd}`;
}

/** Open today's Daily Scripture Readings and credit this side's anchor once
 *  the reader actually closes it (matching recordFddOpened's shape). */
export function recordReadingsOpened(opts?: { side?: "morning" | "evening" }): void {
  if (opts?.side) markReadingsPrayed(opts.side);
}

// ── CAC Daily Reflection (Center for Action & Contemplation) ──
// /api/cac/today on the server 302-redirects to today's permalink with
// a 9 AM ET publish-day cache in front; we always link via that route
// rather than directly at cac.org/daily-meditations/.
export const CAC_TODAY_URL = "https://withphoebe.app/api/cac/today";
export const CAC_READ_EVENT = cacTracker.eventName;
export function getCacReadDay(): string | null { return cacTracker.getLastReadDay(); }
export function hasReadCacToday(): boolean { return cacTracker.hasReadToday(); }
export function markCacRead(dwellMs?: number): void { cacTracker.markRead(dwellMs); creditAnchorsFor("cac"); }

// ── Return-to-reflection redirect (shared by all three sources) ──
// When a daily reflection is opened from a surface that should send the reader
// to an in-app reflection page on their way back (the home cards), we stash the
// destination path here. ReflectionReturnRedirect (mounted globally) consumes it
// once when the WebView becomes visible again — i.e. the in-app browser is
// dismissed — and navigates there. Opt-in per call (flagReturn) so a surface
// that's ALREADY on a reflection page (e.g. the reader's own "Open" button)
// doesn't bounce the reader on return.
export const REFLECTION_RETURN_KEY = "phoebe:reflection-return";
function flagReflectionReturn(path: string): void {
  try { sessionStorage.setItem(REFLECTION_RETURN_KEY, path); } catch { /* private mode / quota */ }
}

// Record opening today's CAC reflection: flip the local "read" state (which
// also syncs to cac_reads server-side via markRead, powering community
// read-presence) and — when opened from a surface that should redirect on
// return (the home card) — stash the return path the redirect watches.
export function recordCacOpened(opts?: { flagReturn?: boolean; dwellMs?: number }): void {
  markCacRead(opts?.dwellMs);
  if (opts?.flagReturn) flagReflectionReturn("/reflect/cac");
}

// ── VTS Dean's Commentary (Virginia Theological Seminary) ──
// Same shape as CAC: VTS's blog has per-article permalinks (not a same-URL
// SPA like FDD/SSJE), so "today's" URL has to be resolved server-side —
// /api/vts/today 302-redirects to the newest post tagged Dean's Commentary
// (see api-server/src/routes/vts.ts). Read-state rides the shared
// reflection_reads table (like FDD/SSJE) rather than a bespoke table — no
// community read-presence/journal for this source, and (unlike CAC/FDD/SSJE)
// no dedicated /menu/reflections/vts reader page — VTS almost certainly sends
// X-Frame-Options like CAC does, so it opens externally same as CAC's own
// "Read" tap; there's just no multi-tab hub entry for it yet.
export const VTS_TODAY_URL = "https://withphoebe.app/api/vts/today";
export const VTS_READ_EVENT = vtsTracker.eventName;
export function getVtsReadDay(): string | null { return vtsTracker.getLastReadDay(); }
export function hasReadVtsToday(): boolean { return vtsTracker.hasReadToday(); }
/**
 * Mark today's Dean's Commentary read.
 *
 * NO-OP ON A WEEKEND. VTS publishes weekdays only, and /api/vts/today keeps
 * serving Friday's post through Saturday and Sunday — so reading it on a
 * weekend is re-reading Friday's piece, not a new day's. Stamping the weekend
 * as its own "day read" counted one commentary twice, which is how the streak
 * slide could report more days read than the publication had actually
 * published (11 read against 10 possible publishing days). The streak itself
 * already walks publishing days only; this keeps the underlying rows honest
 * too, rather than fixing it at the display layer.
 */
export function markVtsRead(dwellMs?: number): void {
  if (!isVtsPublishingDay()) return;
  vtsTracker.markRead(dwellMs);
  creditAnchorsFor("vts");
}
// VTS only publishes Dean's Commentary on weekdays — Saturday/Sunday there's
// nothing new (the server just keeps serving Friday's post). Rather than
// show a stale "today's reading" that isn't actually today's, the card and
// anchor hide entirely on the viewer's local weekend, same treatment NCMP's
// card gets for its own weekday-only broadcast (see getNcmpState).
export function isVtsPublishingDay(now: Date = new Date()): boolean {
  const day = now.getDay(); // 0 = Sunday, 6 = Saturday
  return day !== 0 && day !== 6;
}

/**
 * IS TODAY'S COMMENTARY STILL PLAUSIBLY COMING?
 *
 * `isToday === false` means the feed's newest piece is not from today — but
 * that covers two different mornings:
 *
 *   • 7am on an ordinary weekday. VTS posts on weekday MORNINGS and hasn't
 *     yet. Owner: "if the Dean's commentary has not been updated yet, and
 *     it's a weekday, put it in later faded, and second line being waiting
 *     for update." The card belongs in the routine; it just isn't ready.
 *
 *   • Labor Day. Nothing is coming at all. Owner: "today was labor day so
 *     there was no update to the deans commentary … in those cases dont have
 *     it show up in ther routine."
 *
 * The feed cannot tell these apart — on both, the newest item is Friday's —
 * so the clock does. Before the cutoff the card waits; after it, the day is
 * plainly not going to bring one and the card leaves the rhythm rather than
 * standing there as an anchor nothing can fill.
 *
 * New York, because that is when VTS considers a day to have started; the
 * reader's own timezone would move the cutoff around the world.
 */
const VTS_LATEST_PLAUSIBLE_HOUR = 13; // 1pm ET — VTS posts in the morning.
export function isVtsStillExpected(now: Date = new Date()): boolean {
  if (!isVtsPublishingDay(now)) return false;
  try {
    const h = Number(new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York", hour: "numeric", hour12: false,
    }).format(now));
    return Number.isFinite(h) && h < VTS_LATEST_PLAUSIBLE_HOUR;
  } catch {
    // No Intl timezone data — treat it as still coming rather than hiding a
    // commentary that may well be there.
    return true;
  }
}
export function recordVtsOpened(): void { markVtsRead(); }

// ── Forward Day by Day (Forward Movement) ──
// FDD's prayer.forwardmovement.org/fdd is an SPA that loads today's
// reading client-side from its own backend, so the same URL every day
// resolves to "today" — no server route needed on our side.
export const FDD_TODAY_URL = "https://prayer.forwardmovement.org/fdd";
export const FDD_READ_EVENT = fddTracker.eventName;
export function getFddReadDay(): string | null { return fddTracker.getLastReadDay(); }
export function hasReadFddToday(): boolean { return fddTracker.hasReadToday(); }
export function markFddRead(dwellMs?: number): void { fddTracker.markRead(dwellMs); creditAnchorsFor("fdd"); }
// Opened from the home card → mark read + (when flagged) stash the return path
// so coming back from the browser lands on the FDD journey page (/reflect/fdd
// — read-aloud + sit), matching CAC's return to its companion page. Was the
// inline reader (/menu/reflections/fdd), which just re-showed what they'd read.
// `side` is passed ONLY when the reader arrived here as that side's PRAYER (the
// Morning/Evening card → /begin-prayer → the home FDD slot). It additionally
// stamps that side's day-flag (and, gated on the side really being set to fdd,
// POSTs the office-crediting session). Omit it on the plain reflection card so a
// reflection read never ticks an office dot.
export function recordFddOpened(opts?: { flagReturn?: boolean; side?: "morning" | "evening"; dwellMs?: number }): void {
  markFddRead(opts?.dwellMs);
  if (opts?.side) markFddPrayed(opts.side);
  if (opts?.flagReturn) flagReflectionReturn("/reflect/fdd");
}

// ── SSJE Reflections (Society of Saint John the Evangelist) ──
// SSJE's daily "Word" reflection from the Cambridge MA Episcopal
// monastery. The page itself loads today's word client-side, so the
// same URL every day resolves to "today" — matching FDD's pattern.
// No server-side route on our end.
// ── Nouwen, Sojourners, Grist ────────────────────────────────────────────
// Owner asked for each of these as a reflection people can open. They ARRIVED
// as links only — no tracker, no day-flag, counting toward nothing — and this
// heading said so long after it stopped being true. Each now has a per-side
// daily tracker further down this file and a branch in creditAnchorsFor, and
// all three are in TRACKED_REFLECTION_SOURCES, so opening one satisfies the
// Reflect anchor exactly as CAC or SSJE does.
//
// What is still particular to them is HOW they are fetched:
//
// NOUWEN goes through our own server because his permalinks are opaque
// Squarespace slugs and the meditations index renders client-side (fetching
// it server-side returns zero post links). /api/nouwen/today reads their RSS
// and 302s to the newest — the same shape as /api/vts/today.
export const NOUWEN_TODAY_URL = "https://withphoebe.app/api/nouwen/today";
export function hasReadNouwenToday(): boolean { return nouwenTracker.hasReadToday(); }
export function markNouwenRead(dwellMs?: number): void { nouwenTracker.markRead(dwellMs); creditAnchorsFor("nouwen"); }

// GRIST resolves server-side, exactly as Nouwen and VTS do.
//
// This used to be https://go.grist.org/newsletter/preview/the-daily, with a
// comment saying that URL "always renders the current issue, so no resolution
// is needed". It does not: measured 2026-09-02, it renders the issue of
// 25 JANUARY 2024. It is a preview of one captured issue. Readers were being
// served news nearly two years old under the label "the day's climate
// reporting", and nothing errored — which is why it went unnoticed for so long.
//
// /api/grist/today reads Grist's RSS (which IS current) and 302s to the newest
// piece. See routes/grist.ts for why the newsletter itself can't be resolved:
// Grist's newsletter archive URLs all 302 to their homepage.
export const GRIST_TODAY_URL = "https://withphoebe.app/api/grist/today";
export function hasReadGristToday(): boolean { return gristTracker.hasReadToday(); }
export function markGristRead(dwellMs?: number): void { gristTracker.markRead(dwellMs); creditAnchorsFor("grist"); }

/**
 * THE AVERAGE EPISCOPALIAN — monthly, so the card asks "is there a NEW ONE?"
 * rather than "is it today's?".
 *
 * Measured 2026-12-07 the feed carries one post a month, around the third
 * Friday: 20 Nov, 16 Oct, 18 Sep, 21 Aug. Treated like every daily source, its
 * card would offer a three-week-old essay as the day's reading for weeks on
 * end — the bug Grist shipped with for two years and the one Sojourners' card
 * was pulled for. So the client remembers WHICH ISSUE was last read, by the
 * slug /api/avgepis/today-meta returns, and useRhythmState stands the card
 * down once the newest issue is one this device has already finished.
 *
 * The day tracker above still records the read, unchanged, so the dot, the
 * week and the streak need to know nothing about any of this. The stamp here
 * is the extra fact: not "was something read today" but "which issue".
 */
const AVGEPIS_ISSUE_KEY = "phoebe:avgepis:issue-read";
export const AVGEPIS_TODAY_URL = "https://withphoebe.app/api/avgepis/today";
export function hasReadAvgEpisToday(): boolean { return avgEpisTracker.hasReadToday(); }
/** The slug of the last issue this device finished, or null. */
export function lastReadAvgEpisIssue(): string | null {
  try { return localStorage.getItem(AVGEPIS_ISSUE_KEY); } catch { return null; }
}
/**
 * Is there something here to read? True when we do not know yet (no slug from
 * the server), because hiding a card on an unanswered check is the same
 * mistake as showing a stale one — the rule sojoCountsToday already follows.
 * Also true for the rest of the DAY an issue was read, so the read registers
 * as a kept card and a dot instead of vanishing on the tap.
 */
export function avgEpisHasUnread(latestSlug: string | null | undefined): boolean {
  if (!latestSlug) return true;
  if (hasReadAvgEpisToday()) return true;
  return lastReadAvgEpisIssue() !== latestSlug;
}
/**
 * Remember that THIS issue is the one that has been read.
 *
 * Separate from markAvgEpisRead because the surfaces that record a read — the
 * home card, the Reflections page, the external-link helper — all work by
 * SOURCE and none of them knows the slug. useRhythmState does, from the meta
 * query, so it closes the loop there: whenever the day tracker says the source
 * was read today and the server has named the current issue, that pairing is
 * stamped here. Idempotent, and a no-op without a slug.
 */
export function noteAvgEpisIssueRead(slug: string | null | undefined): void {
  if (!slug) return;
  try {
    if (localStorage.getItem(AVGEPIS_ISSUE_KEY) !== slug) localStorage.setItem(AVGEPIS_ISSUE_KEY, slug);
  } catch { /* private mode */ }
}
export function markAvgEpisRead(dwellMs?: number, slug?: string | null): void {
  avgEpisTracker.markRead(dwellMs);
  creditAnchorsFor("avgepis");
  // Without the slug this is still a real read — the day tracker has it — the
  // card simply cannot stand down until a later open supplies one.
  if (slug) { try { localStorage.setItem(AVGEPIS_ISSUE_KEY, slug); } catch { /* private mode */ } }
}

/** SOJOURNERS' Verse and Voice — RESOLVED SERVER-SIDE, as Nouwen and VTS are. */
export function sojournersTodayUrl(): string {
  /**
   * TWO WRONG ANSWERS CAME BEFORE THIS ONE, and both looked like Phoebe being
   * broken rather than like a bug.
   *
   * First the client DERIVED the URL — /daily-wisdom/verse-and-voice-MMDDYY
   * from today's date, mapping Sat/Sun back to Friday. The format was right;
   * the assumption that the issue exists was not. Sojourners is sometimes days
   * behind, and the derived URL then 404s (measured 2026-09-02: 090226 and
   * 090126 both 404, 083126 and 082826 both 200) — and on their 404 page the
   * reader's isolate target is absent, so the stylesheet switches off and their
   * raw site renders, masthead and subscribe footer and all.
   *
   * Then the server PROBED, walking back up to 14 weekdays for the first day
   * that answered 200 and reporting `stale` when the newest was three weekdays
   * old. By 2026-09-12 nothing recent answered and the card came out.
   *
   * It turned out they had changed their permalinks, not stopped publishing:
   * measured 2026-12-07, every December date 404s on the dated pattern while
   * sojo.net/daily-wisdom/latest answers 200 with a real issue. /api/sojo/today
   * now 302s to that page, which is canonically theirs — there is nothing left
   * to derive, probe or guess.
   */
  return "https://withphoebe.app/api/sojo/today";
}

export function hasReadSojoToday(): boolean { return sojoTracker.hasReadToday(); }
export function markSojoRead(dwellMs?: number): void { sojoTracker.markRead(dwellMs); creditAnchorsFor("sojo"); }

export const SSJE_TODAY_URL = "https://www.ssje.org/word/";
/** The whole Prayer & Reflection page — the reader picks today's card out of it. */
export const TAIZE_PRAYER_TODAY_URL = "https://www.taize.fr/en/prayer-and-reflection#daily-prayers-of-brother-matthew";

export function hasReadTaizePrayerToday(): boolean { return taizePrayerTracker.hasReadToday(); }
export function markTaizePrayerRead(dwellMs?: number): void { taizePrayerTracker.markRead(dwellMs); creditAnchorsFor("taizeprayer"); }

/**
 * A reflection source → the page to open. ONE place, because the two callers
 * that resolved this inline were ternary chains ending in a bare fallback:
 * DailyProgressBody fell through to VTS and begin-prayer to FDD, so a rule set
 * to any source they did not name opened somebody else's writing with no error
 * anywhere. Adding three sources to the union is exactly the change that would
 * have shipped that.
 */
export function reflectionSourceUrl(source: string): string {
  switch (source) {
    case "cac": return CAC_TODAY_URL;
    case "fdd": return FDD_TODAY_URL;
    case "ssje": return SSJE_TODAY_URL;
    case "vts": return VTS_TODAY_URL;
    case "nouwen": return NOUWEN_TODAY_URL;
    case "sojo": return sojournersTodayUrl();
    case "grist": return GRIST_TODAY_URL;
    case "avgepis": return AVGEPIS_TODAY_URL;
    case "taizeprayer": return TAIZE_PRAYER_TODAY_URL;
    // Pray As You Go has no page to open: its card plays the day's session in
    // Phoebe (reflectionInAppRoute below). Empty rather than the FDD default,
    // which would open somebody else's writing.
    case "payg": return "";
    default: return FDD_TODAY_URL;
  }
}

/**
 * A reflection that opens INSIDE Phoebe rather than at its publisher's page.
 * VTS gave permission to bring its text in (pages/vts-reading); Pray As You Go
 * is listened to, so its card opens the player (pages/reflect-payg). Every
 * other source opens the publisher's own page — reflectionSourceUrl above.
 */
export function reflectionInAppRoute(source: string): string | null {
  switch (source) {
    case "vts": return "/vts-reading";
    case "payg": return "/reflect/payg";
    default: return null;
  }
}

/**
 * Mark a reflection read BY SOURCE — for a surface that knows the key rather
 * than the function, like the audio player crediting a session it has heard.
 * Same two steps every mark*Read does: the day tracker, then any side whose
 * prayer this is.
 */
export function markReflectionRead(source: TrackedReflection, dwellMs?: number): void {
  DAY_TRACKERS[source].markRead(dwellMs);
  creditAnchorsFor(source);
}

/** Pray As You Go — read = HEARD: the player marks it (pages/reflect-payg). */
export const PAYG_READ_EVENT = paygTracker.eventName;
export function hasReadPaygToday(): boolean { return paygTracker.hasReadToday(); }
export function markPaygRead(dwellMs?: number): void { paygTracker.markRead(dwellMs); creditAnchorsFor("payg"); }

export const SSJE_READ_EVENT = ssjeTracker.eventName;
export function getSsjeReadDay(): string | null { return ssjeTracker.getLastReadDay(); }
export function hasReadSsjeToday(): boolean { return ssjeTracker.hasReadToday(); }
export function markSsjeRead(dwellMs?: number): void { ssjeTracker.markRead(dwellMs); creditAnchorsFor("ssje"); }
// Opened from the home card → mark read + (when flagged) stash the return path
// so coming back from the browser lands on the in-app reflection reader.
export function recordSsjeOpened(opts?: { flagReturn?: boolean; dwellMs?: number }): void {
  markSsjeRead(opts?.dwellMs);
  if (opts?.flagReturn) flagReflectionReturn("/menu/reflections/ssje");
}


/**
 * How long a reflection's reader was open today, in ms — null when nothing
 * measured it (a plain web tab, or a surface that marks on open).
 *
 * Only the home's EXTRA newsletter cards consult this: a newsletter that is
 * part of the rhythm is kept by opening it, unchanged.
 */
export function reflectionDwellMsToday(source: string): number | null {
  const t = ({
    cac: cacTracker, fdd: fddTracker, ssje: ssjeTracker, vts: vtsTracker,
    nouwen: nouwenTracker, sojo: sojoTracker, grist: gristTracker, payg: paygTracker,
    taizeprayer: taizePrayerTracker, avgepis: avgEpisTracker,
  } as Record<string, { dwellMsToday(): number | null } | undefined>)[source];
  return t ? t.dwellMsToday() : null;
}

/** Read today? — by source key, the counterpart to reflectionDwellMsToday. */
export function hasReadReflectionToday(source: string): boolean {
  const t = ({
    cac: cacTracker, fdd: fddTracker, ssje: ssjeTracker, vts: vtsTracker,
    nouwen: nouwenTracker, sojo: sojoTracker, grist: gristTracker, payg: paygTracker,
    taizeprayer: taizePrayerTracker, avgepis: avgEpisTracker,
  } as Record<string, { hasReadToday(): boolean } | undefined>)[source];
  return t ? t.hasReadToday() : false;
}

/**
 * Record how long a reflection was actually read, WITHOUT marking it read.
 *
 * The in-app readers (the VTS slideshow) mark themselves read the moment the
 * reader steps off the title slide — right, for the rhythm's own newsletters —
 * but that early moment is no measure of a read. This lets such a page report
 * the real span when it closes, so an EXTRA (not-in-your-rhythm) newsletter
 * can clear the ten-second bar the home holds it to. Keeps the longest span of
 * the day, exactly as markRead does.
 */
export function recordReflectionDwell(source: string, dwellMs: number): void {
  if (!Number.isFinite(dwellMs) || dwellMs <= 0) return;
  const KEYS: Record<string, string> = {
    cac: "phoebe:cac:last-read-day", fdd: "phoebe:fdd:last-read-day",
    ssje: "phoebe:ssje:last-read-day", vts: "phoebe:vts:last-read-day",
    nouwen: "phoebe:nouwen:last-read-day", sojo: "phoebe:sojo:last-read-day",
    grist: "phoebe:grist:last-read-day", payg: "phoebe:payg:last-read-day",
    taizeprayer: "phoebe:taizeprayer:last-read-day",
    avgepis: "phoebe:avgepis:last-read-day",
  };
  const base = KEYS[source];
  if (!base) return;
  try {
    const ymd = todayLocalISO();
    const prev = reflectionDwellMsToday(source) ?? 0;
    localStorage.setItem(`${base}:dwell`, `${ymd}|${Math.max(prev, Math.round(dwellMs))}`);
  } catch { /* private mode */ }
}
