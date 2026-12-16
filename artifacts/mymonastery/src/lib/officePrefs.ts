// User-tunable office prefs that don't yet warrant a server column.
//
// All values live in localStorage — per-device, not synced. That's
// the right grain for "what do I want this morning?" preferences;
// promote to server prefs only if cross-device sync becomes
// important. Pattern matches FEED_REMINDER_LS_KEY in settings.tsx.
//
// Each pref exposes:
//   • a read function (get…)
//   • a write function (set…) that also dispatches a custom event so
//     mounted components can re-read without a remount.
//   • the event name as a const, for listeners to subscribe to.
//
// Subscribers usually want all three changes, so we also export
// useOfficePrefs() — a tiny hook that snapshots the prefs into React
// state and refreshes on any pref event.

import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { anchorPracticeFor } from "@/lib/anchorPractices";

// ── Storage keys ───────────────────────────────────────────────────
// Boolean prefs serialize as "1" / "0". Empty / malformed / missing
// → false. Keeping the format explicit makes Safari private-mode
// fallbacks easier to reason about than JSON.parse.
// Legacy per-source close-pill keys. Kept around so a previously
// migrated value can still be read once during the upgrade and folded
// into KEY_REFLECTION_SOURCE; new writes only touch the new key.
const KEY_SHOW_CAC_CLOSE = "phoebe:office:show-cac-close";
const KEY_SHOW_FDD_CLOSE = "phoebe:office:show-fdd-close";
const KEY_SHOW_SSJE_CLOSE = "phoebe:office:show-ssje-close";
// The user's EXPLICIT reflection-source pick from Settings → After the
// office (the close-pill radio). Mutually exclusive; "none" hides the
// close pill entirely. When this key is unset the effective source
// falls back to the visible home reflection card, then to FDD (see
// deriveReflectionSource). The CAC/FDD/SSJE *home cards* are a separate,
// independently toggled set of home modules — they are not driven by
// this value.
const KEY_REFLECTION_SOURCE = "phoebe:office:reflection-source";
// Which voice/tradition the audio office plays — Forward Movement (the
// US 1979 BCP offices, read aloud) or the Church of England (Common
// Worship Morning/Evening Prayer). The office-podcast player toggles
// this live; Settings sets the default. Per-device, like the reflection
// source.
const KEY_OFFICE_AUDIO_SOURCE = "phoebe:office:audio-source";
/**
 * HOW LECTIO DIVINA IS KEPT — the app's own slideshow (read it yourself, three
 * times, with the prompts) or the guided audio, Abiding Way Ministries' daily
 * lectio (owner, 2026-09-18: "instead of having guided lectio divina as its
 * own option … just have it as an option under lectio divina").
 *
 * ONE door either way: /lectio is still what every card, row and widget opens,
 * and it hands off to the audio when that is the choice. A second href in the
 * six places that name this practice is exactly the drift this app keeps
 * getting bitten by.
 */
const KEY_LECTIO_MODE = "phoebe:lectio:mode";
const KEY_INCLUDE_GRATITUDE_SLIDE = "phoebe:office:include-gratitude-slide";
// Default silent-contemplation length in minutes. 0 = off (no default;
// the Contemplation timer shows its picker). Set from the Daily Office
// wizard's meditation slide; read by the Contemplation page's "Begin"
// so a default skips the picker and starts a sit straight away.
const KEY_CONTEMPLATION_MINUTES = "phoebe:office:contemplation-minutes";
// Default "way to pray" for the full offices (Morning Prayer / Evening Prayer).
// "read" = the text slideshow (default); "listen" = the Forward Movement
// read-aloud podcast; "watch" = the National Cathedral morning broadcast;
// "book" = pray from your physical Book of Common Prayer — the office opens
// to the page-number guide instead of the slide deck.
// Only applies to the full offices — devotions and Compline always open as
// text (no listen/watch equivalents).
const KEY_DEFAULT_OFFICE_ENTRY = "phoebe:office:default-entry";

/**
 * The reflection sources a rule can carry. ALL SEVEN ARE TRACKED.
 *
 * Each has a per-side day-flag and a tracker in cacReadState, and opening one
 * satisfies the Reflect anchor. That was not always true: Nouwen, Sojourners
 * and Grist arrived as read-only links and were wired up afterwards, and this
 * comment went on saying they were unscored long after they weren't — which
 * is worse than no comment, because the next person adding a source reads it
 * as the rule.
 *
 * ADDING ONE means three things together, or the card goes green while the
 * anchor stays open: a tracker in cacReadState, a branch in creditAnchorsFor,
 * and a place in TRACKED_REFLECTION_SOURCES below.
 */
export type ReflectionSource = "cac" | "fdd" | "ssje" | "vts" | "nouwen" | "sojo" | "grist" | "payg" | "taizeprayer" | "avgepis" | "none";
const REFLECTION_SOURCES: ReflectionSource[] = ["cac", "fdd", "ssje", "nouwen", "sojo", "grist", "payg", "taizeprayer", "avgepis", "vts", "none"];
/** The sources that count toward the Reflect anchor when opened. */
// VTS LAST (owner, 2026-09-10: "just make sure it is at the bottom of the
// page") — this order is the newsletters hub's order. Grist is still tracked
// (a device that chose it keeps its card and its read-state) but is no longer
// OFFERED anywhere; see menu-newsletters DAILY and the customizers.
// "payg" is Pray As You Go Daily — heard, not read; its card opens the
// player (owner, 2026-09-17). Tracked and offered like the rest.
// "taizeprayer" is Brother Matthew's daily prayer from Taizé (owner,
// 2026-09-19) — NOT "taize", which is the weekly meditation.
export const TRACKED_REFLECTION_SOURCES = ["cac", "fdd", "ssje", "nouwen", "sojo", "grist", "payg", "taizeprayer", "avgepis", "vts"] as const;
/**
 * TRACKED BUT NOT OFFERED. A device that already chose one keeps its card and
 * its read-state; the newsletters hub and both customizers just stop listing
 * it.
 *
 * SOJOURNERS IS BACK, and was never really gone. It came out 2026-09-12
 * (owner: "we want Sojourners hid until they do another verse and voice")
 * because nothing recent could be found behind the dated permalink pattern the
 * resolver probed. Measured 2026-12-07, that pattern 404s for every December
 * date while sojo.net/daily-wisdom/latest answers 200 with a real issue — they
 * had changed their URLs, not stopped publishing, and the probe could never
 * have found them. Owner, 2026-12-07: "it looks like daily wisdom from
 * soujourners is being updated again, can we include it". routes/sojo.ts now
 * points at their own /latest page, so there is no staleness left to guess.
 *
 * GRIST IS OUT AGAIN (owner, 2026-12-07: "Take out Grist"), hours after asking
 * for it back the same day ("Lets put grist back in there"). Nothing is wrong
 * with it — its resolver was fixed that morning and serves the day's real
 * reporting — so this is a taste call, and everything behind the card stays
 * wired for whenever it comes back. Third time in this set: out 2026-09-10,
 * back and out again 2026-12-07.
 */
// Forward Day by Day and SSJE since 2026-09-30 (owner: "hide Forward Day by Day
// and SSJE from practices and the customizer, turning those off"). Unlike Grist
// and Sojourners they are also MOVED OFF existing routines — Forward to Nouwen,
// SSJE to Taizé Daily Prayer — by lib/retiredReflections.
// …and BACK on 2026-10-01 (owner: "lets bring back forward and SSJE" · "put
// SSJE and Forward back in"): offered again, at the bottom of the lists, and no
// longer moved off routines (lib/retiredReflections' map is empty).
// SOJOURNERS OUT (owner, 2026-12-09: "take out soujourners", then "take out
// the new substacks and also soujourners"). Not offered anywhere; a card
// someone already has keeps working. THE AVERAGE EPISCOPALIAN the same way
// (owner, 2026-12-09: "take average epsicopalian out").
export const UNOFFERED_REFLECTION_SOURCES: ReadonlySet<string> = new Set(["grist", "sojo", "avgepis"]);
export function isTrackedReflectionSource(s: ReflectionSource): boolean {
  return (TRACKED_REFLECTION_SOURCES as readonly string[]).includes(s);
}

/**
 * TWO SOURCES: CHANTED BCP, THEN THE CHURCH OF ENGLAND (owner, 2026-10-11:
 * "Actualy just take forward out its bad" · "So have the two be Chanted BCP
 * and Church of England", and the chanted one first).
 *
 * "forward-movement" stays in the TYPE because it is a value already stored on
 * phones, and getOfficeAudioSource has to recognise it in order to move those
 * listeners onto the chanted office. It is simply no longer offered anywhere.
 * Compline is NOT affected — that is Forward Movement's own feed through the
 * compline-office-podcast surface, a different thing from this picker.
 */
export type OfficeAudioSource = "forward-movement" | "church-of-england" | "gregory";
const OFFICE_AUDIO_SOURCES: OfficeAudioSource[] = ["gregory", "church-of-england"];

// "venite" opens the office on venite.app in the browser rather than in any
// Phoebe surface — Morning/Evening Prayer only (see lib/venite.ts).
export type DefaultOfficeEntry = "read" | "listen" | "watch" | "book" | "venite";
const DEFAULT_OFFICE_ENTRIES: DefaultOfficeEntry[] = ["read", "listen", "watch", "book", "venite"];

// ── Events ─────────────────────────────────────────────────────────
export const OFFICE_PREFS_EVENT = "phoebe:office-prefs";

// ── Generic boolean helpers ────────────────────────────────────────
function readBool(key: string): boolean {
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}

function writeBool(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch {
    /* private mode / quota — non-fatal */
  }
}

// Tri-state reader for prefs that default ON rather than OFF. Unset /
// malformed → returns the default; "1" → true; "0" → false. Lets us
// add "default true" prefs without losing the user's explicit opt-out
// (a plain readBool would have to be flipped, which we'd rather avoid
// so other prefs keep their "off until you ask" semantics).
function readBoolDefault(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    if (v === "1") return true;
    if (v === "0") return false;
    return fallback;
  } catch {
    return fallback;
  }
}

// ── Reflection source at office close ──
// One pill, the user's choice. Replaces the three independent
// CAC/FDD/SSJE booleans we briefly shipped.
//
// Precedence for which reflection actually surfaces (see
// deriveReflectionSource / useEffectiveReflectionSource):
//   1. An EXPLICIT settings pick (the radio in Settings → After the
//      office). Once set it wins — "they can also change this in
//      settings".
//   2. Otherwise, whichever reflection card the user has made visible
//      on their home screen — "if they have one on their home screen
//      visible, that's the one". Topmost in home order wins.
//   3. Otherwise the default, FDD ("Forward Day by Day").
//
// getExplicitReflectionSource() returns ONLY the explicit pick (or
// null), so callers can tell "user chose this" from "we defaulted".
// getReflectionSource() keeps its old signature for non-React / no-
// home-layout callers and folds in the FDD default.
export function getExplicitReflectionSource(): ReflectionSource | null {
  try {
    const raw = localStorage.getItem(KEY_REFLECTION_SOURCE);
    if (raw && (REFLECTION_SOURCES as string[]).includes(raw)) {
      return raw as ReflectionSource;
    }
  } catch { /* private mode */ }
  // Legacy migration — pick the first source whose old boolean is
  // explicitly "1". If none are explicit, return null (not chosen).
  try {
    if (localStorage.getItem(KEY_SHOW_CAC_CLOSE) === "1") return "cac";
    if (localStorage.getItem(KEY_SHOW_FDD_CLOSE) === "1") return "fdd";
    if (localStorage.getItem(KEY_SHOW_SSJE_CLOSE) === "1") return "ssje";
    // All three explicitly off → user opted out of reflections
    if (
      localStorage.getItem(KEY_SHOW_CAC_CLOSE) === "0" &&
      localStorage.getItem(KEY_SHOW_FDD_CLOSE) === "0" &&
      localStorage.getItem(KEY_SHOW_SSJE_CLOSE) === "0"
    ) return "none";
  } catch { /* non-fatal */ }
  return null;
}

// Backward-compatible reader: explicit pick, else the CAC default.
// Does NOT consult the home screen (no access to the server user here);
// React call sites that want the full precedence use
// useEffectiveReflectionSource() below. Default is CAC — the Center for Action
// and Contemplation daily meditation — the un-set-up reflection in the starter rule.
export function getReflectionSource(): ReflectionSource {
  return getExplicitReflectionSource() ?? "cac";
}

// Home layout shape we care about (mirror of AuthUser.homeLayout).
type HomeLayoutLike = { order: string[]; hidden: string[] } | null | undefined;

// The reflection card (if any) the user has surfaced on their home
// screen. CAC/FDD/SSJE are opt-in home modules: a card counts as
// "visible" when it's in the saved order and NOT in hidden. Cards that
// aren't in the saved order at all are opt-in-hidden (same guard the
// dashboard applies), so iterating the saved order and skipping hidden
// naturally ignores them. Topmost in order wins when several are on.
function visibleHomeReflection(homeLayout: HomeLayoutLike): ReflectionSource | null {
  if (!homeLayout) return null;
  const order = homeLayout.order ?? [];
  const hidden = new Set(homeLayout.hidden ?? []);
  for (const k of order) {
    if ((k === "cac" || k === "fdd" || k === "ssje" || k === "vts") && !hidden.has(k)) {
      return k;
    }
  }
  return null;
}

// Full precedence: explicit settings pick → visible home card → FDD.
// Forward Day by Day is the default reflection for un-set-up users (the starter
// rule); an explicit pick or a visible home reflection card still wins.
export function deriveReflectionSource(homeLayout: HomeLayoutLike): ReflectionSource {
  const explicit = getExplicitReflectionSource();
  if (explicit) return explicit;
  return visibleHomeReflection(homeLayout) ?? "cac";
}

export function setReflectionSource(v: ReflectionSource): void {
  try {
    localStorage.setItem(KEY_REFLECTION_SOURCE, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* private mode / quota — non-fatal */ }
}

// Derived booleans — kept for the existing Slide / dashboard call
// sites that branch on per-source flags. Each is true iff the user's
// chosen source matches; they're mutually exclusive by construction.
export function getShowCacClose(): boolean { return getReflectionSource() === "cac"; }
export function getShowFddClose(): boolean { return getReflectionSource() === "fdd"; }
export function getShowSsjeClose(): boolean { return getReflectionSource() === "ssje"; }
export function getShowVtsClose(): boolean { return getReflectionSource() === "vts"; }
// No public setters for the derived booleans — flipping reflection
// source is a single-radio operation now. Callers use setReflectionSource.

// (No NCMP close pill — NCMP is a live weekday broadcast that IS
// Morning Prayer at the National Cathedral, not a post-office
// reflection. The Resources entry surfaces it as its own thing,
// not as a CAC/FDD-style follow-on.)

// ── Audio office source (Forward Movement vs Church of England) ──
// Which tradition the read-aloud Morning/Evening Prayer plays. Forward
// Movement = the US 1979 BCP offices (the original, default); Church of
// England = Common Worship Morning/Evening Prayer. The office-podcast
// player lets you switch live; Settings sets the default.
//
// DEFAULT = THE CHANTED BCP, and anyone stored on Forward Movement is moved
// onto it (owner, 2026-10-11). A stored value that is no longer offered would
// otherwise leave the picker showing nothing selected while the server quietly
// kept serving the old feed — the listener would never hear the change.
export function getOfficeAudioSource(): OfficeAudioSource {
  try {
    const raw = localStorage.getItem(KEY_OFFICE_AUDIO_SOURCE);
    if (raw && (OFFICE_AUDIO_SOURCES as string[]).includes(raw)) {
      return raw as OfficeAudioSource;
    }
    // Retired: move them, and write it through so every other reader agrees.
    if (raw === "forward-movement") {
      try { localStorage.setItem(KEY_OFFICE_AUDIO_SOURCE, "gregory"); } catch { /* private mode */ }
      return "gregory";
    }
  } catch { /* private mode */ }
  return "gregory";
}
/**
 * END WITH THE PSALM QUIZ (owner, 2026-12-16: "Let's have a toggle if they
 * have a quiz … so it ends in the psalm quiz or not"). Per side. When on, the
 * side's Book of Common Prayer practice (the office, the devotion, Praying the
 * Psalms) hands off to /psalms-game for that office's psalms once it is done.
 * Off unless chosen; the default routine seeds it on for the morning.
 */
const psalmQuizKey = (side: "morning" | "evening") => `phoebe:office:psalm-quiz:${side}`;
export function getSidePsalmQuiz(side: "morning" | "evening"): boolean {
  try { return localStorage.getItem(psalmQuizKey(side)) === "1"; } catch { return false; }
}
export function setSidePsalmQuiz(side: "morning" | "evening", on: boolean): void {
  try {
    localStorage.setItem(psalmQuizKey(side), on ? "1" : "0");
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* private mode / quota — non-fatal */ }
}
/** Where a finished BCP practice goes when this side ends in the quiz. */
export function psalmQuizHref(side: "morning" | "evening"): string {
  return `/psalms-game?office=${side}&from=practice`;
}
export type LectioMode = "slideshow" | "audio";
export function getLectioMode(): LectioMode {
  try { return localStorage.getItem(KEY_LECTIO_MODE) === "audio" ? "audio" : "slideshow"; } catch { return "slideshow"; }
}
export function setLectioMode(v: LectioMode): void {
  try {
    localStorage.setItem(KEY_LECTIO_MODE, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* private mode / quota — non-fatal */ }
}

export function setOfficeAudioSource(v: OfficeAudioSource): void {
  try {
    localStorage.setItem(KEY_OFFICE_AUDIO_SOURCE, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* private mode / quota — non-fatal */ }
}

// ── Gratitude slide in the office ──
// When on, MorningPrayerSlideshow splices a "Personal Thanksgiving"
// slide in before the closing — a contemplative prompt that asks
// the user what they're grateful for today. Applies to BOTH morning
// and evening (the slideshow component is shared).
export function getIncludeGratitudeSlide(): boolean { return readBool(KEY_INCLUDE_GRATITUDE_SLIDE); }
export function setIncludeGratitudeSlide(v: boolean): void { writeBool(KEY_INCLUDE_GRATITUDE_SLIDE, v); }

// ── Default contemplation length ──
// 0 = off (no default; show the picker). A positive value is the
// preset sit length the Contemplation "Begin" uses to skip the picker.
export function getDefaultContemplationMinutes(): number {
  try {
    const raw = localStorage.getItem(KEY_CONTEMPLATION_MINUTES);
    // Unset → default to a 5-minute sit (the default daily practice) so Begin
    // skips the picker. An explicit "0" still means off / show the picker.
    if (raw === null) return 5;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 5;
  }
}
export function setDefaultContemplationMinutes(minutes: number): void {
  try {
    localStorage.setItem(KEY_CONTEMPLATION_MINUTES, String(Math.max(0, Math.round(minutes))));
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch {
    /* private mode / quota — non-fatal */
  }
}

// ── Default office entry mode ──
// Which of the three "ways to pray" opens automatically when the user
// navigates to a full Morning or Evening Prayer office. "read" is the
// text slideshow; "listen" navigates to the Forward Movement podcast
// player; "watch" navigates to the National Cathedral broadcast.
export function getDefaultOfficeEntry(): DefaultOfficeEntry {
  try {
    const raw = localStorage.getItem(KEY_DEFAULT_OFFICE_ENTRY);
    if (raw && (DEFAULT_OFFICE_ENTRIES as string[]).includes(raw)) return raw as DefaultOfficeEntry;
  } catch { /* private mode */ }
  // Owner: "have the default digital option for everyone be venite for the
  // offices." Only a FALLBACK — an explicit saved choice above still wins.
  //
  // Safe as a global default because every surface that offers a way to pray
  // clamps to what it actually supports: Venite is listed for the full
  // Morning/Evening office and for the short Daily Devotion (a different
  // Venite version, not a different office — see lib/venite.ts), while psalms
  // and Compline fall back to reading on screen rather than showing an option
  // that would open a blank Venite page.
  return "venite";
}
export function setDefaultOfficeEntry(v: DefaultOfficeEntry): void {
  try {
    localStorage.setItem(KEY_DEFAULT_OFFICE_ENTRY, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* private mode / quota — non-fatal */ }
}

// ── Per-side practice overrides (Morning / Evening split) ──
// The split Morning/Evening wizards (Daily Practice → Build your practice)
// let each side carry its own depth, way-to-pray, and reflection. Stored
// locally per side; when a side is unset, callers fall back to the single
// shared pref, so anyone who never opens the split flows is unaffected.
export type OfficeSide = "morning" | "evening";
// "fdd" = Forward Day by Day IS this side's prayer (replaces the office card for
// that side, per-user). "psalms" = Praying the Psalms IS this side's prayer
// (the appointed psalms, per the chosen cycle). Both per-user, set in Customize.
export type OfficeLevel = "ask" | "devotion" | "office" | "intercessions" | "reflect-sit" | "journal" | "fdd" | "readings" | "psalms" | "examen" | "creation" | "guided-prayer" | "custom" | "compline";
const OFFICE_LEVELS: OfficeLevel[] = ["ask", "devotion", "office", "intercessions", "reflect-sit", "journal", "fdd", "readings", "psalms", "examen", "creation", "guided-prayer", "custom", "compline"];
/** The same list as a set, for validating a level that arrived from a URL. */
export const OFFICE_LEVELS_SET: ReadonlySet<string> = new Set<string>(OFFICE_LEVELS);

/**
 * A DIFFERENT practice on certain days of the week.
 *
 * Owner, of the seminary's rule: "the chapel custom practice should just be on
 * the weekdays; for the Saturday we want it to be morning prayer, and on
 * Sunday be worship." A rule of life isn't always the same seven days running,
 * and until now a side had exactly one level for every day of the week.
 *
 * A rule matches when today's weekday is in its `days`. The first match wins;
 * anything unmatched falls through to the side's base level, so "Chapel on
 * weekdays" needs no rule of its own — it's simply what Saturday and Sunday
 * are excused from.
 *
 * Resolved INSIDE getSideLevel deliberately. That one getter is what the home
 * card, its title, begin-prayer's routing, the doneness clauses and the weekly
 * grid all read, so putting the day logic here means every one of those
 * follows the schedule without knowing it exists. Callers that want the RULE
 * rather than TODAY (the customizer, "which sides did they turn on") use
 * getSideBaseLevel / getExplicitSideLevel instead.
 */
export type SideDayRule = { days: number[]; level: OfficeLevel; customName?: string };

function dayRulesKey(side: OfficeSide): string {
  return `phoebe:office:level-days:${side}`;
}

export function getSideDayRules(side: OfficeSide): SideDayRule[] {
  try {
    const raw = localStorage.getItem(dayRulesKey(side));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    // Read defensively — a malformed row must not throw on every render, and a
    // level this build doesn't know would resolve to a card that can't be kept.
    return parsed.filter((r): r is SideDayRule =>
      !!r && typeof r === "object" &&
      Array.isArray((r as SideDayRule).days) &&
      (r as SideDayRule).days.every((n) => typeof n === "number" && n >= 0 && n <= 6) &&
      typeof (r as SideDayRule).level === "string" &&
      (OFFICE_LEVELS as string[]).includes((r as SideDayRule).level));
  } catch {
    return [];
  }
}

export function setSideDayRules(side: OfficeSide, rules: SideDayRule[]): void {
  try {
    if (rules.length === 0) localStorage.removeItem(dayRulesKey(side));
    else localStorage.setItem(dayRulesKey(side), JSON.stringify(rules));
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

/** Today's rule for this side, if any. */
function sideRuleForDay(side: OfficeSide, date: Date = new Date()): SideDayRule | null {
  const d = date.getDay();
  return getSideDayRules(side).find((r) => r.days.includes(d)) ?? null;
}

/**
 * The side's level IGNORING any day rules — the standing shape of the rule.
 * Use this in the customizer and anywhere describing the rule as a whole;
 * getSideLevel answers for TODAY.
 */
export function getSideBaseLevel(side: OfficeSide): OfficeLevel | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:level:${side}`);
    if (raw && (OFFICE_LEVELS as string[]).includes(raw)) return coerceRetiredLevel(raw as OfficeLevel);
  } catch { /* private mode */ }
  if (side === "morning") return "guided-prayer";
  if (side === "evening") return "readings";
  return null;
}

/**
 * A ONE-DAY SWAP of a side's practice (owner: from any practice's opening
 * slide, "choose a different practice … for that day only replace, for
 * example, Simple Guided Prayer with the Psalms … but then tomorrow it'll be
 * Simple Guided Prayer again").
 *
 * One key per side, the DATE INSIDE THE VALUE — a dated key name could never
 * live in ROUTINE_KEYS' fixed list, and this way a stale swap simply stops
 * matching rather than needing a cleanup pass. `from` is kept so the home
 * card can say what today stands in for ("Switched from Simple Guided
 * Prayer").
 *
 * getSideLevel consults it FIRST, above even the weekday day-rules: an
 * explicit "today I'm praying X" outranks the schedule. getExplicitSideLevel
 * deliberately does NOT see it — that getter answers "what did they CHOOSE",
 * which is what the customizer seeds and side-on/off read, and a one-day swap
 * is not a choice about the rule. Because every completion computation keys
 * on getSideLevel, the swap carries the whole chain with it: the home card,
 * begin-prayer's routing, the done-signal, and creditSideAnchor's undo-lift
 * all follow today's practice with no further wiring.
 */
// customName: today's named practice when the swap is to "custom" (Lectio
// Divina, Breathing Together — see PracticeSwitcher). fromName: the name the
// side had before, so "Switched from …" can say it after the name changes.
type SideDaySwap = { ymd: string; level: OfficeLevel; from: OfficeLevel | null; customName?: string; fromName?: string };
const daySwapKey = (side: OfficeSide) => `phoebe:office:day-swap:${side}`;
/**
 * THE CUSTOMIZER MUST NOT SEE THE SWAP — suppressed wholesale while it's
 * mounted, the same shape as routineSync's suspension. The customizer's
 * seeds read getSideLevel in a dozen places to answer "what is the standing
 * rule"; on a swapped day every one of them would have read today's stand-in
 * instead, and Save would have quietly promoted a one-day whim into the rule
 * itself. One flag beats patching each seed and hoping no future seed
 * forgets — the hand-copied-mirror lesson, applied in reverse.
 */
let daySwapSuppressed = false;
export function setDaySwapSuppressed(on: boolean): void { daySwapSuppressed = on; }
export function getSideDaySwap(side: OfficeSide): SideDaySwap | null {
  if (daySwapSuppressed) return null;
  try {
    const raw = localStorage.getItem(daySwapKey(side));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<SideDaySwap>;
    if (v?.ymd !== new Date().toLocaleDateString("en-CA")) return null; // stale = absent
    if (typeof v.level !== "string" || !(OFFICE_LEVELS as string[]).includes(v.level)) return null;
    const name = (x: unknown): string | undefined => (typeof x === "string" && x.trim() ? x.trim().slice(0, 80) : undefined);
    return {
      ymd: v.ymd, level: coerceRetiredLevel(v.level as OfficeLevel),
      from: (typeof v.from === "string" && (OFFICE_LEVELS as string[]).includes(v.from)) ? coerceRetiredLevel(v.from as OfficeLevel) : null,
      customName: name(v.customName), fromName: name(v.fromName),
    };
  } catch { return null; }
}
export function setSideDaySwap(side: OfficeSide, level: OfficeLevel, customName?: string): void {
  try {
    // `from` is what TODAY would have been without the swap — the day-rule's
    // answer on a Chapel Saturday, not the stored base — so the card's
    // "switched from" names the practice actually displaced. On a SECOND swap
    // the existing record's `from` is kept even when it's null: falling back
    // to getSideLevel there would read the current swap back and call the
    // stand-in the original.
    const existing = getSideDaySwap(side);
    const from = existing ? existing.from : getSideLevel(side);
    const fromName = existing ? (existing.fromName ?? null) : (from === "custom" ? (baseSideCustomName(side).trim() || null) : null);
    localStorage.setItem(daySwapKey(side), JSON.stringify({
      ymd: new Date().toLocaleDateString("en-CA"), level, from,
      ...(fromName ? { fromName } : {}),
      ...(level === "custom" && customName ? { customName } : {}),
    }));
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* private mode */ }
}
/** Picking your usual practice back clears the swap rather than recording a
 *  swap-to-itself — the "switched from" line has nothing left to say. */
export function clearSideDaySwap(side: OfficeSide): void {
  try {
    localStorage.removeItem(daySwapKey(side));
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* private mode */ }
}

// Depth/level per side. null = no per-side override → callers use the
// server-side global defaultPrayerLevel (begin-prayer already reads it).
export function getSideLevel(side: OfficeSide): OfficeLevel | null {
  const swap = getSideDaySwap(side);
  if (swap) return swap.level;
  const today = sideRuleForDay(side);
  if (today) return coerceRetiredLevel(today.level);
  try {
    const raw = localStorage.getItem(`phoebe:office:level:${side}`);
    if (raw && (OFFICE_LEVELS as string[]).includes(raw)) return coerceRetiredLevel(raw as OfficeLevel);
  } catch { /* private mode */ }
  // New-user default rule (owner, 2026-08-20): Morning = Simple Guided
  // Prayer, Evening = Daily Scripture Readings. Reflection defaults to CAC +
  // a 5-minute Silence goal + Co-Breathe, all handled in useRhythmState.
  // Only applies until the user explicitly picks a level for that side
  // (stored above).
  if (side === "morning") return "guided-prayer";
  if (side === "evening") return "readings";
  return null;
}

// Prayer requests / community intercessions are OFF for everyone (see
// hooks/usePrayerRequests.ts, 2026-07-23), so a side left on `intercessions`
// is a DEAD anchor: its home card routes to /prayer-mode, which PrayerGate
// bounces straight back to /dashboard, and useRhythmState has no done-clause
// for it — so the dot can never light no matter what the user does. This was
// also the built-in morning default, so it hit every user who never explicitly
// chose a morning practice. Read it back as the BCP office instead. Delete
// this coercion (and restore the default above) if intercessions return.
function coerceRetiredLevel(level: OfficeLevel): OfficeLevel {
  return level === "intercessions" ? "office" : level;
}
// Like getSideLevel but WITHOUT the new-user default — returns null when the
// user has not EXPLICITLY chosen a level for this side. Use this (not
// getSideLevel) for "has the user designed a rule yet?" / "which sides did they
// turn on?" checks, so the Morning=Psalms default never reads as a real choice.
export function getExplicitSideLevel(side: OfficeSide): OfficeLevel | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:level:${side}`);
    // Coerce retired levels here too. Leaving this getter raw meant a stored
    // "intercessions" leaked out of it while getSideLevel reported "office" for
    // the SAME side — so pilot-home routed to Daily Devotions, routine-print
    // dropped the office readings, and SimpleRuleEditor showed no row selected,
    // all while the home card prayed it as the office.
    if (raw && (OFFICE_LEVELS as string[]).includes(raw)) return coerceRetiredLevel(raw as OfficeLevel);
  } catch { /* private mode */ }
  return null;
}
export function setSideLevel(side: OfficeSide, v: OfficeLevel): void {
  try {
    localStorage.setItem(`phoebe:office:level:${side}`, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// How the user takes Forward Day by Day when it's their prayer / reflection:
// "written" = open today's FDD reading; "audio" = play the FDD podcast. Per
// device, default written. Drives the FDD home card.
export type FddMode = "written" | "audio";
export function getFddMode(): FddMode {
  try {
    return localStorage.getItem("phoebe:fdd-mode") === "audio" ? "audio" : "written";
  } catch { return "written"; }
}
export function setFddMode(v: FddMode): void {
  try {
    localStorage.setItem("phoebe:fdd-mode", v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// Which Psalter cycle "Praying the Psalms" follows: "office" = the daily-office
// lectionary appointment (in step with the office); "monthly" = the traditional
// 30-day Coverdale cycle (the whole Psalter every month — more psalms a day).
// Per device, default "office".
export type PsalmCycle = "office" | "monthly";
export function getPsalmCycle(): PsalmCycle {
  try {
    return localStorage.getItem("phoebe:psalm-cycle") === "monthly" ? "monthly" : "office";
  } catch { return "office"; }
}
export function setPsalmCycle(v: PsalmCycle): void {
  try {
    localStorage.setItem("phoebe:psalm-cycle", v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

/**
 * WHICH READINGS the Daily Scripture Reading deck includes.
 *
 * Owner: "if someone choses scripture reading in the customizer, the settings
 * slide should have four rows for each reading to check box … Psalms, Old
 * Testament, New Testament, Gospel. Have them all turned on at first, but they
 * could uncheck some of them if they want."
 *
 * ALL FOUR by default, and that default is what an absent key means — so
 * nothing already saved changes meaning and a reader who never opens the
 * setting keeps the whole appointed reading. Stored as a comma list under
 * `phoebe:scripture-scope` (already carried by the reset, prescribed-routine
 * and community-rule key lists; it rides ROUTINE_KEYS too, so the choice
 * follows the person across devices).
 *
 * An EMPTY list would be a deck with nothing in it, so the last part can't be
 * unchecked — setScriptureParts refuses to write empty.
 */
export type ScripturePart = "psalms" | "ot" | "nt" | "gospel";
export const SCRIPTURE_PARTS: ScripturePart[] = ["psalms", "ot", "nt", "gospel"];
export const SCRIPTURE_PART_LABEL: Record<ScripturePart, string> = {
  // "Epistle", not "New Testament" (owner, 2026-09-23: "Do not label the
  // Epistle as 'New Testament', since the Gospel is also New Testament"). The
  // stored key stays `nt`, so nobody's saved choice changes meaning.
  psalms: "Psalms", ot: "Old Testament", nt: "Epistle", gospel: "Gospel",
};
const SCRIPTURE_SCOPE_KEY = "phoebe:scripture-scope";
export function getScriptureParts(): ScripturePart[] {
  try {
    const raw = localStorage.getItem(SCRIPTURE_SCOPE_KEY);
    if (!raw) return [...SCRIPTURE_PARTS];
    const picked = raw.split(",").map((s) => s.trim()).filter((s): s is ScripturePart =>
      (SCRIPTURE_PARTS as string[]).includes(s));
    // A stored value we can't read at all (a legacy spelling, a corrupted
    // write) means "we don't know", which must not empty someone's reading.
    return picked.length > 0 ? picked : [...SCRIPTURE_PARTS];
  } catch { return [...SCRIPTURE_PARTS]; }
}
export function isScripturePartOn(part: ScripturePart): boolean {
  return getScriptureParts().includes(part);
}
export function setScriptureParts(parts: ScripturePart[]): void {
  const clean = SCRIPTURE_PARTS.filter((p) => parts.includes(p));
  if (clean.length === 0) return; // never an empty deck
  try {
    localStorage.setItem(SCRIPTURE_SCOPE_KEY, clean.join(","));
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}
/** Toggle one part, refusing to turn the last one off. */
export function toggleScripturePart(part: ScripturePart): void {
  const cur = getScriptureParts();
  const next = cur.includes(part) ? cur.filter((p) => p !== part) : [...cur, part];
  setScriptureParts(next);
}

// How the silent Contemplation card is kept: "timer" opens the countdown
// timer (/contemplation); "manual" just marks the sit done on tap, no timer
// — owner: "log method... either timer or manual log. or mark as done."
// Per device, default "timer" (the existing behavior). Only affects the
// SILENT sit — Breathing Together (the Co-Breathe breath) is a different
// practice with its own guided flow and isn't offered a manual-log choice.
export type ContemplationLogMethod = "timer" | "manual";
export function getContemplationLogMethod(): ContemplationLogMethod {
  try {
    return localStorage.getItem("phoebe:contemplation-log-method") === "manual" ? "manual" : "timer";
  } catch { return "timer"; }
}
export function setContemplationLogMethod(v: ContemplationLogMethod): void {
  try {
    localStorage.setItem("phoebe:contemplation-log-method", v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// Way to pray per side (read / listen / watch). Falls back to the shared
// default-office-entry when this side has no override.
/**
 * The side's OWN stored entry, or null — no per-side value, no global value,
 * no "venite" fallback.
 *
 * The counterpart to getExplicitSideLevel / getExplicitReflectionSource, and
 * for the same reason: getSideEntry answers "how do we open this", which is
 * never null, so it cannot be used to ask "did this person actually choose?"
 * The seed needs that second question — it writes the slideshow as the default
 * for a logged-out device and must not overwrite a real preference.
 */
export function getExplicitSideEntry(side: OfficeSide): DefaultOfficeEntry | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:entry:${side}`);
    if (raw && (DEFAULT_OFFICE_ENTRIES as string[]).includes(raw)) return raw as DefaultOfficeEntry;
    const global = localStorage.getItem(KEY_DEFAULT_OFFICE_ENTRY);
    if (global && (DEFAULT_OFFICE_ENTRIES as string[]).includes(global)) return global as DefaultOfficeEntry;
  } catch { /* private mode */ }
  return null;
}

export function getSideEntry(side: OfficeSide): DefaultOfficeEntry {
  try {
    const raw = localStorage.getItem(`phoebe:office:entry:${side}`);
    if (raw && (DEFAULT_OFFICE_ENTRIES as string[]).includes(raw)) return raw as DefaultOfficeEntry;
  } catch { /* private mode */ }
  return getDefaultOfficeEntry();
}
export function setSideEntry(side: OfficeSide, v: DefaultOfficeEntry): void {
  try {
    localStorage.setItem(`phoebe:office:entry:${side}`, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// Reflection per side. Returns ONLY the explicit per-side pick (or null);
// useEffectiveReflectionSource(side) folds in the shared precedence when null.
export function getSideReflectionExplicit(side: OfficeSide): ReflectionSource | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:reflection:${side}`);
    if (raw && (REFLECTION_SOURCES as string[]).includes(raw)) return raw as ReflectionSource;
  } catch { /* private mode */ }
  return null;
}
export function setSideReflection(side: OfficeSide, v: ReflectionSource): void {
  try {
    localStorage.setItem(`phoebe:office:reflection:${side}`, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// Name of a side's own custom practice (level "custom" — "Create your own" in
// the morning/evening way-step). Only meaningful when getSideLevel(side) ===
// "custom"; otherwise stale/unset.
export function getSideCustomName(side: OfficeSide): string {
  // A day SWAP to a named practice is today's name, ahead of the day rule —
  // the same order getSideLevel consults them in.
  const swap = getSideDaySwap(side);
  if (swap?.level === "custom" && swap.customName) return swap.customName;
  return baseSideCustomName(side);
}
/** A side's own-practice name WITHOUT today's swap — what the rule says. */
export function baseSideCustomName(side: OfficeSide): string {
  // A day rule that names its own practice wins for today — otherwise Sunday's
  // Worship would inherit the weekday name and the card would say "Chapel".
  const today = sideRuleForDay(side);
  if (today?.customName) return today.customName;
  try {
    return localStorage.getItem(`phoebe:office:custom-name:${side}`) ?? "";
  } catch { return ""; }
}
/** The name as STORED for the everyday rule - not today's weekend name or a day swap. What the
 *  customizer shows and writes back, so a Saturday visit cannot overwrite the weekday name. */
export function storedSideCustomName(side: OfficeSide): string {
  try {
    return localStorage.getItem(`phoebe:office:custom-name:${side}`) ?? "";
  } catch { return ""; }
}
export function setSideCustomName(side: OfficeSide, v: string): void {
  try {
    localStorage.setItem(`phoebe:office:custom-name:${side}`, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

/**
 * A SECOND practice on a side, alongside its anchor.
 *
 * Owner: "if they chose a secondary morning practice ... it should be a full
 * practice that leads to the practice." It used to be written as a custom
 * anchor — a log-only "Your daily practice / Log →" row that happened to be
 * titled "Morning Devotion" and had nothing to do with the Morning Devotion.
 *
 * Stored as a LEVEL, the same vocabulary the anchor uses, so the card can route
 * and complete through the machinery that already exists rather than a parallel
 * one. `anchorModesFor` was already written for exactly this case — when a
 * side's anchor is the full office, the devotion flag it checks is deliberately
 * NOT folded in, "a devotion prayed alongside it is an extra practice, not the
 * office" — so the two practices keep separate completions for free.
 *
 * "ask" (the anchor default) is the empty value here: no second practice.
 */
export function getSideExtra(side: OfficeSide): OfficeLevel | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:extra:${side}`);
    if (!raw || raw === "ask") return null;
    return (OFFICE_LEVELS as string[]).includes(raw) ? coerceRetiredLevel(raw as OfficeLevel) : null;
  } catch { return null; }
}
export function setSideExtra(side: OfficeSide, v: OfficeLevel | null): void {
  try {
    if (!v || v === "ask") localStorage.removeItem(`phoebe:office:extra:${side}`);
    else localStorage.setItem(`phoebe:office:extra:${side}`, v);
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

/**
 * The office MODE a level completes as — the `phoebe:office-completed:<mode>`
 * flag it writes when it finishes.
 *
 * Only levels that run through the office deck have one. Everything else
 * (the Examen, Audio Divina, a walk) keeps its own practice flag and never
 * reaches here.
 */
/**
 * The completion modes that belong to a side's ANCHOR.
 *
 * Lives here, not in useRhythmState, because two things need the same answer and
 * had drifted: what counts a side as prayed, and what an UNDO should clear.
 * officeManualLog's static SIDE_MODES said morning is ["morning",
 * "morning-devotion"] and evening is ["evening", "early-evening-devotion"] —
 * which is wrong in both directions. It missed "compline" (reachable: Compline
 * is offered as an evening anchor), so undoing such an evening cleared nothing
 * and the card would not un-tick; and it always cleared the devotion mode, so
 * undoing the ANCHOR also wiped a second practice's flag as collateral.
 */
export function anchorModesFor(side: OfficeSide): string[] {
  const devotionMode = side === "morning" ? "morning-devotion" : "early-evening-devotion";
  // The devotion MODE is shared by most non-office practices — psalms, Simple
  // Guided Prayer, the readings, FDD-as-prayer and a custom practice all write
  // that flag. Accepting only the office flag for those levels made their
  // anchors permanently un-kept. The exclusion is narrow: when the anchor is the
  // FULL OFFICE, a devotion prayed alongside it is an extra, not the office.
  const level = getSideLevel(side);
  if (level === "office") return [side];
  // …but when this side also carries a SECOND practice, the wide net is exactly
  // wrong: the extra writes one of these very flags, so the anchor would report
  // itself prayed the moment the extra was.
  if (getSideExtra(side)) {
    const own = extraOfficeMode(side, level ?? "ask");
    /**
     * When the anchor has no office mode of its OWN — a custom practice
     * ("Chapel"), a contemplative sit, FDD-as-prayer — it still has to occupy
     * one of the side's two completion slots so the extra can have the other.
     * It takes the SIDE slot, not the devotion one.
     *
     * Which slot it takes is not arbitrary. Reported: with Chapel as the
     * morning anchor, "I tried to add devotion as the secondary and it didn't
     * let me add devotion or anything other than the office." The devotion slot
     * is shared by devotion, psalms, the readings AND Simple Guided Prayer, so
     * a custom anchor sitting there ruled out four of the five office-shaped
     * practices at once and left only the full Office. Sitting on the side slot
     * costs exactly one option instead of four.
     */
    return [own ?? side];
  }
  // Compline as the side's own anchor completes as "compline", nothing else.
  if (level === "compline") return ["compline"];
  /**
   * Breathing Together completes as its OWN mode, not the side's.
   *
   * Reported: "when my whole routine is done, it still shows evening prayer as
   * if it hasn't been finished." The creation deck runs as resolvedMode
   * "creation-morning"/"creation-evening" and stamps
   * phoebe:office-completed:creation-<side>:<day> — but this function returned
   * [side, devotionMode], so officeLocalDone looked for the wrong two keys and
   * never found the one that was actually written. sideDone has no "creation"
   * clause either, so the side could NOT be kept by any route: the card stayed
   * in Next however faithfully it was prayed.
   *
   * PracticeSwitcher already knew — it omits Creation deliberately, with a
   * comment saying the level "cannot complete" and to fix it here. This is
   * that fix, so the omission there can be revisited.
   */
  if (level === "creation") return [`creation-${side}`];
  return [side, devotionMode];
}

export function extraOfficeMode(side: OfficeSide, level: OfficeLevel): string | null {
  if (level === "office") return side;
  if (level === "compline") return "compline";
  // Psalms / readings / the devotion / guided prayer all complete as the
  // side's DEVOTION mode — see anchorModesFor's note on the shared flag.
  if (level === "devotion" || level === "psalms" || level === "readings" || level === "guided-prayer") {
    return side === "morning" ? "morning-devotion" : "early-evening-devotion";
  }
  // Same mode the anchor uses (see anchorModesFor) — so Breathing Together as a
  // side's SECOND practice completes on the flag its deck actually writes.
  if (level === "creation") return `creation-${side}`;
  return null;
}

// What a side's card actually calls itself — extracted from DailyProgressBody
// so the per-slot summary (in Morning/Contemplative/Evening
// mode) names the SAME practice the home card does instead of a
// separately-maintained guess that drifts. `prayerKind` is useRhythmState's
// field of the same name; `t` is the caller's i18n function.
/**
 * The name of a practice named by an EXPLICIT level, or null when the level
 * doesn't pin one down on its own.
 *
 * Split out of sideOfficeTitle so a side's SECOND practice names itself the
 * same way its anchor would. Both callers want the same answer to the same
 * question, and two copies of this switch is exactly how the "readings" case
 * below went missing from one of them for a release.
 *
 * Returns null for the levels whose name depends on more than the level —
 * "custom" (which needs the stored name) and the office/devotion/ask family
 * (which the anchor resolves through prayerKind). Callers supply those.
 */
export function explicitLevelTitle(
  side: "Morning" | "Evening",
  lvl: OfficeLevel,
  t: (k: string, o?: Record<string, unknown>) => string,
): string | null {
  if (lvl === "psalms") {
    // "& Quiz" when the side ends in the psalm quiz (owner, 2026-12-16: "When
    // someone has the quiz turned on for Morning Psalms, have it say Morning
    // Psalms and quiz").
    if (getSidePsalmQuiz(side.toLowerCase() === "evening" ? "evening" : "morning")) {
      return t(`rhythm.card_${side.toLowerCase()}_psalms_quiz`, { defaultValue: `${side} Psalms & Quiz` });
    }
    return t(`rhythm.card_${side.toLowerCase()}_psalms`, { defaultValue: `${side} Psalms` });
  }
  if (lvl === "reflect-sit") return t("rhythm.card_contemplation", { defaultValue: "Contemplation" });
  if (lvl === "examen") return t("rhythm.card_examen", { defaultValue: "The Examen" });
  if (lvl === "compline") return t("rhythm.card_compline", { defaultValue: "Compline" });
  if (lvl === "guided-prayer") return t("rhythm.card_guided_prayer", { defaultValue: "Guided Prayer" });
  // "readings" was added as a full side anchor but never given a case here, so
  // it fell through to the prayerKind default and the card called itself
  // "Evening Devotion" — the wrong practice name on the evening card of the
  // signed-out default rule. Same drift the bcpOnSide helper was created to
  // stop: a new OfficeLevel has to be added to every switch that maps one.
  //
  // Owner: "if it's the evening practice, call the scripture card Evening
  // Scripture Reading." Side-prefixed like Morning/Evening Psalms above — as a
  // SIDE ANCHOR it belongs to that half of the day, which the standing
  // "Daily Scripture Readings" name (still used by the separate all-day card)
  // doesn't convey.
  if (lvl === "readings") {
    return t(`rhythm.card_${side.toLowerCase()}_readings`, { defaultValue: `${side} Scripture Reading` });
  }
  return null;
}

/** A SECOND practice's card title. Same names the anchor uses. */
export function extraPracticeTitle(
  side: "Morning" | "Evening",
  lvl: OfficeLevel,
  t: (k: string, o?: Record<string, unknown>) => string,
): string {
  return explicitLevelTitle(side, lvl, t)
    ?? (lvl === "intercessions"
      ? t("rhythm.card_community", { defaultValue: "Pray together" })
      : lvl === "devotion"
        ? t(`rhythm.card_${side.toLowerCase()}_devotion`, { defaultValue: `${side} Devotion` })
        : t(`rhythm.card_${side.toLowerCase()}`, { defaultValue: `${side} Prayer` }));
}

export function sideOfficeTitle(
  side: "Morning" | "Evening",
  prayerKind: string | undefined,
  t: (k: string, o?: Record<string, unknown>) => string,
): string {
  const lvl = getSideLevel(side.toLowerCase() as OfficeSide);
  const explicit = lvl ? explicitLevelTitle(side, lvl, t) : null;
  if (explicit) return explicit;
  /**
   * A REFLECTION as this side's prayer. The level is the sentinel "fdd"
   * whichever source it actually is, so titling it from the level alone
   * called a CAC or SSJE or Dean's-Commentary anchor "Morning Prayer" —
   * the generic fall-through at the bottom of this function. Name the
   * source the reader actually chose.
   */
  if (lvl === "fdd") {
    // EVERY SOURCE NAMED. It knew only CAC, SSJE and VTS, so a Nouwen or
    // Taizé side — every routine moved off Forward Day by Day and SSJE on
    // 2026-09-30 — was titled "Forward Day by Day". With no source of its own
    // a side reads the Nouwen devotion (lib/retiredReflections).
    const src = getSideReflectionExplicit(side.toLowerCase() as OfficeSide) ?? "nouwen";
    if (src === "cac") return "CAC Daily Meditation";
    if (src === "ssje") return "Brother, Give Us a Word";
    if (src === "vts") return "VTS Dean's Commentary";
    if (src === "nouwen") return "Daily Devotion"; // as the routine names it (PUBLICATION_NAME)
    if (src === "taizeprayer") return "Taizé Daily Prayer";
    if (src === "payg") return "Pray As You Go Daily";
    if (src === "sojo") return "Sojourners Daily Devotion";
    if (src === "grist") return "Grist";
    if (src === "avgepis") return "The Average Episcopalian";
    return "Forward Day by Day";
  }
  if (lvl === "custom") {
    const name = getSideCustomName(side.toLowerCase() as OfficeSide).trim();
    if (!name) return `${side} Practice`;
    // Owner: "if it's going to be the anchor, it has morning and then the
    // contemplative practice — a morning Contemplative Walk, morning Audio
    // Divina." Prefixed only for practices Phoebe knows, where it reads as a
    // name ("Morning Audio Divina"); a name they typed themselves is left
    // exactly as they wrote it, since "Morning my rosary time" is not an
    // improvement on "my rosary time".
    return anchorPracticeFor(name) ? `${side} ${name}` : name;
  }
  return prayerKind === "community"
    ? t("rhythm.card_community", { defaultValue: "Pray together" })
    : prayerKind === "devotion"
      ? t(`rhythm.card_${side.toLowerCase()}_devotion`, { defaultValue: `${side} Devotion` })
      : t(`rhythm.card_${side.toLowerCase()}`, { defaultValue: `${side} Prayer` });
}

// Confession per side. null = no per-side override → the office uses the
// shared server pref (bcpShowConfession). When set, the office fetch passes
// it to /api/office/{morning,evening}?confession=1|0 so the server assembler
// honors this side's choice.
export function getSideConfession(side: OfficeSide): boolean | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:confession:${side}`);
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch { /* private mode */ }
  return null;
}
export function setSideConfession(side: OfficeSide, v: boolean): void {
  try {
    localStorage.setItem(`phoebe:office:confession:${side}`, v ? "1" : "0");
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// Gratitude pause per side. Falls back to the shared global when unset.
export function getSideGratitude(side: OfficeSide): boolean {
  try {
    const raw = localStorage.getItem(`phoebe:office:gratitude:${side}`);
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch { /* private mode */ }
  return getIncludeGratitudeSlide();
}
export function setSideGratitude(side: OfficeSide, v: boolean): void {
  try {
    localStorage.setItem(`phoebe:office:gratitude:${side}`, v ? "1" : "0");
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// Silent-contemplation default (minutes; 0 = off) per side. Falls back to
// the shared global. The Contemplation page reads the side by time of day.
export function getSideMinutes(side: OfficeSide): number {
  try {
    const raw = localStorage.getItem(`phoebe:office:minutes:${side}`);
    const n = parseInt(raw ?? "", 10);
    if (Number.isFinite(n) && n >= 0 && raw !== null) return n;
  } catch { /* private mode */ }
  return getDefaultContemplationMinutes();
}
export function setSideMinutes(side: OfficeSide, minutes: number): void {
  try {
    localStorage.setItem(`phoebe:office:minutes:${side}`, String(Math.max(0, Math.round(minutes))));
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// "Community intercessions prayed WITHIN the office" per side — the customizer's
// Prayer List + Book of Common Prayer merge. The full office already surfaces the
// community intercessions, so this is a remembered UI intent (keeps the Prayer
// List row checked + the merge note on re-open), not a behavioral toggle.
export function getCommunityWithOffice(side: OfficeSide): boolean {
  try {
    return localStorage.getItem(`phoebe:office:community-within:${side}`) === "1";
  } catch { /* private mode */ }
  return false;
}
export function setCommunityWithOffice(side: OfficeSide, v: boolean): void {
  try {
    localStorage.setItem(`phoebe:office:community-within:${side}`, v ? "1" : "0");
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// Per-side Contemplative Prayer — is a silent sit part of the rhythm for THIS
// side? Drives the home's per-side "Morning/Evening Contemplation" cards (each
// its own card, completed independently). A never-set key returns null so
// callers can distinguish "not chosen per-side yet" (fall back to the legacy
// single silence goal) from an explicit on/off.
export function getSideContemplationExplicit(side: OfficeSide): boolean | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:contemplation:${side}`);
    if (raw === "1") return true;
    if (raw === "0") return false;
  } catch { /* private mode */ }
  return null;
}
export function getSideContemplation(side: OfficeSide): boolean {
  return getSideContemplationExplicit(side) === true;
}
export function setSideContemplation(side: OfficeSide, v: boolean): void {
  try {
    localStorage.setItem(`phoebe:office:contemplation:${side}`, v ? "1" : "0");
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

/**
 * WHICH contemplative practice a side keeps — per side, at last.
 *
 * Owner: "let's separate creation prayer and contemplative prayer."
 *
 * These two were told apart by ONE GLOBAL FLAG, `phoebe:contemplation-style`.
 * A rule could therefore hold only one of them at a time, and every attempt to
 * keep both produced the same family of bugs, over and over across this
 * project: a silent sit ticking the Breathing Together card; the customizer
 * retyping an evening of Breathing Together as silence; the weekly grid reading a
 * `cobreathe` column for a side that kept a `contemplation` one; the review
 * listing one practice twice. Every one of them was the same missing fact —
 * WHICH KIND, on WHICH SIDE.
 *
 * Falls back to the global flag when a side has never been written, so an
 * existing rule keeps meaning exactly what it meant before this key existed.
 * Both are ROUTINE_KEYS, so both sync.
 */
/**
 * WHICH contemplative practice — all five of them, not two.
 *
 * Owner: "it's not a custom practice/name in the first place." Choosing a
 * walk, sacred listening or Visio Divina as a side's practice used to be
 * stored as an `ownPractice` side with the practice's name typed into the
 * custom-name field — which meant the flow then asked "Create your own: what
 * will you pray in the evening?" with "Visio Divina" pre-filled, a question
 * the reader never asked for and an answer they never typed. These are the
 * app's own practices; they belong in the KIND, beside silence and the breath,
 * not disguised as something home-made.
 */
// "lectio" and "reading" joined 2026-09-04 (owner: Lectio Divina and Reading
// as a side's contemplative practice, "not just for the contemplative slide").
// "rosary" joined 2026-09-10 (owner: "make sure it's in the contemplative
// options both on that slide but also to program into morning or evening").
// "icons" joined the same day. "reading" stays in the TYPE so a side stored
// that way still parses, but the wizard no longer offers it (owner: "take out
// reading") and re-opens such a side as Contemplative Prayer.
// "payg" joined 2026-09-18 (owner: "Have pray as you ago be in the
// contemplative practice options for morning and eveing"): Pray As You Go
// Daily kept as a side's contemplative practice, heard rather than read.
export type ContemplationKind = "silent" | "creation" | "walk" | "audio" | "visio" | "lectio" | "reading" | "rosary" | "icons" | "payg";
const CONTEMPLATION_KINDS: ContemplationKind[] = ["silent", "creation", "walk", "audio", "visio", "lectio", "reading", "rosary", "icons", "payg"];

export function getContemplationStyleGlobal(): ContemplationKind {
  try {
    return localStorage.getItem("phoebe:contemplation-style") === "cobreathe" ? "creation" : "silent";
  } catch { return "silent"; }
}

/** null = this side has never said, so the caller may fall back. */
export function getSideContemplationKindExplicit(side: OfficeSide): ContemplationKind | null {
  try {
    const raw = localStorage.getItem(`phoebe:office:contemplation-kind:${side}`);
    if (raw && (CONTEMPLATION_KINDS as string[]).includes(raw)) return raw as ContemplationKind;
  } catch { /* private mode */ }
  return null;
}

export function getSideContemplationKind(side: OfficeSide): ContemplationKind {
  return getSideContemplationKindExplicit(side) ?? getContemplationStyleGlobal();
}

export function setSideContemplationKind(side: OfficeSide, kind: ContemplationKind): void {
  try {
    /**
     * PIN THE OTHER SIDE FIRST. The global written below is the FALLBACK for
     * any side without its own key — so on a legacy rule (contemplation on
     * both sides, neither kind key written), choosing Breathing Together for the
     * evening silently retyped the MORNING too: its card went 🌍, and a
     * silent sit already kept that morning stopped matching its day-flag and
     * un-ticked mid-day. Writing the other side's current effective kind as
     * its own key freezes it against the fallback shift; a side that already
     * has a key, or keeps no contemplation, needs nothing.
     */
    const other: OfficeSide = side === "morning" ? "evening" : "morning";
    if (getSideContemplation(other) && !getSideContemplationKindExplicit(other)) {
      localStorage.setItem(`phoebe:office:contemplation-kind:${other}`, getSideContemplationKind(other));
    }
    localStorage.setItem(`phoebe:office:contemplation-kind:${side}`, kind);
    // The global flag still drives surfaces that have no side to speak of —
    // /cobreathe's own entry point, the standalone breath card. Keep it in
    // step with the most recent per-side choice rather than letting it drift
    // into meaning something no side agrees with. Only the two SIT kinds have
    // an opinion about it; a walk/listen/visio side leaves it alone.
    if (kind === "creation" || kind === "silent") {
      localStorage.setItem("phoebe:contemplation-style", kind === "creation" ? "cobreathe" : "silent");
    }
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* non-fatal */ }
}

// ── React hook ─────────────────────────────────────────────────────
// Snapshot the prefs into state and refresh on any change. Use this
// instead of calling the getters in render — otherwise the component
// won't re-render when the user flips a toggle in Settings.
export function useOfficePrefs(): {
  reflectionSource: ReflectionSource;
  showCacClose: boolean;
  showFddClose: boolean;
  showSsjeClose: boolean;
  includeGratitudeSlide: boolean;
  defaultContemplationMinutes: number;
  officeAudioSource: OfficeAudioSource;
  defaultOfficeEntry: DefaultOfficeEntry;
} {
  const snapshot = () => {
    const src = getReflectionSource();
    return {
      reflectionSource: src,
      showCacClose: src === "cac",
      showFddClose: src === "fdd",
      showSsjeClose: src === "ssje",
      includeGratitudeSlide: getIncludeGratitudeSlide(),
      defaultContemplationMinutes: getDefaultContemplationMinutes(),
      officeAudioSource: getOfficeAudioSource(),
      defaultOfficeEntry: getDefaultOfficeEntry(),
    };
  };
  const [state, setState] = useState(snapshot);
  useEffect(() => {
    const refresh = () => setState(snapshot());
    window.addEventListener(OFFICE_PREFS_EVENT, refresh);
    return () => window.removeEventListener(OFFICE_PREFS_EVENT, refresh);
  }, []);
  return state;
}

// Effective reflection source for the close pill — runs the full
// precedence (explicit settings pick → visible home card → FDD).
// Pulls the user's home layout from useAuth, re-derives when that
// layout changes or when the user flips the radio in Settings. Use
// this anywhere the close-pill source is read; useOfficePrefs's raw
// reflectionSource (explicit-or-FDD, no home layer) is for the
// Settings radio's own "is this explicitly chosen?" needs.
export function useEffectiveReflectionSource(side?: OfficeSide): ReflectionSource {
  const { user } = useAuth();
  const homeLayout = user?.homeLayout ?? null;
  // Serialize the layout so the effect re-runs on content change, not
  // on every react-query reference churn.
  const homeKey = homeLayout
    ? `${homeLayout.order.join(",")}|${homeLayout.hidden.join(",")}`
    : "";
  // When a side is given, an explicit per-side reflection pick wins;
  // otherwise (and for the shared case) fall to the precedence: global
  // explicit pick → visible home card → FDD.
  const derive = (): ReflectionSource => {
    if (side) {
      const perSide = getSideReflectionExplicit(side);
      if (perSide) return perSide;
    }
    return deriveReflectionSource(homeLayout);
  };
  const [src, setSrc] = useState<ReflectionSource>(derive);
  useEffect(() => {
    const refresh = () => setSrc(derive());
    refresh();
    window.addEventListener(OFFICE_PREFS_EVENT, refresh);
    return () => window.removeEventListener(OFFICE_PREFS_EVENT, refresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeKey, side]);
  return src;
}

// ── National Cathedral Morning Prayer URL + broadcast window ──
// The page is the same every day; the schedule logic below decides
// what label to show on the close pill. Window is Mon-Fri 07:00-07:30
// US Eastern (broadcast lasts ~25 minutes). We compute "now in ET"
// via Intl.DateTimeFormat rather than naively touching the user's
// local clock — a PT user opening the office at 5:00 AM local should
// see "Live in 2 hours" since the broadcast is at 7 AM ET = 4 AM PT,
// which already passed.
// Direct deep-link to the cathedral's YouTube channel's "/live" path —
// YouTube auto-redirects to the current live stream during the broadcast
// window (Mon–Fri 7:00–7:30 ET) and to the most-recent stream's video
// page afterward. The cathedral.org `/worship/weekly-services/morning-
// prayer/` page we used to point at is a marketing index that lists the
// service but doesn't autoplay anything; this URL drops the user
// directly onto the actual video so they're praying with the
// broadcast in one tap, not two.
export const NCMP_URL = "https://www.youtube.com/@WashingtonNationalCathedral/live";

// Today's National Cathedral Morning Prayer state, computed in ET.
// `kind` drives the pill label; `show` is false on weekends so the
// pill disappears entirely (no broadcast Sat/Sun).
export type NcmpState =
  | { show: false }
  | { show: true; kind: "upcoming"; minutesUntil: number }
  | { show: true; kind: "live" }
  | { show: true; kind: "recording" };

export function getNcmpState(now: Date = new Date()): NcmpState {
  // Pull the ET wall-clock parts via Intl — handles DST automatically.
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const wd = parts.find(p => p.type === "weekday")?.value ?? "";
  const h = parseInt(parts.find(p => p.type === "hour")?.value ?? "0", 10);
  const m = parseInt(parts.find(p => p.type === "minute")?.value ?? "0", 10);
  const isWeekday = ["Mon", "Tue", "Wed", "Thu", "Fri"].includes(wd);
  if (!isWeekday) return { show: false };
  const minutesIntoDay = h * 60 + m;
  // Broadcast window: 07:00 - 07:30 ET (best estimate of typical length).
  const START = 7 * 60;
  const END = START + 30;
  if (minutesIntoDay >= START && minutesIntoDay < END) {
    return { show: true, kind: "live" };
  }
  if (minutesIntoDay < START) {
    return { show: true, kind: "upcoming", minutesUntil: START - minutesIntoDay };
  }
  // After the window has passed today — a recording lives on the same
  // URL until tomorrow's broadcast.
  return { show: true, kind: "recording" };
}
