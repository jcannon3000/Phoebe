import { COMMUNITY_FEATURES_ENABLED } from "@/lib/communityFlag";
import { useState, useEffect, useMemo } from "react";
import { forwardMovementFeastUrl } from "@/lib/liturgical/forwardMovementCalendar";
import { hasReadHagiographyToday } from "@/lib/cacReadState";
import { getDay, readLesserFeastsPref } from "@/lib/liturgical";
import { usePrayerListEnabled } from "@/hooks/usePrayerRequests";
import { useGroupFeatures } from "@/hooks/useGroupFeatures";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAndrewsVisible } from "@/lib/appSettings";
import {
  hasReadCacToday, hasReadFddToday, hasReadSsjeToday, hasReadVtsToday, isVtsPublishingDay, isVtsStillExpected,
  CAC_READ_EVENT, FDD_READ_EVENT, SSJE_READ_EVENT, VTS_READ_EVENT, PAYG_READ_EVENT,
  hasPrayedPsalmsToday, PSALMS_READ_EVENT,
  hasPrayedGuidedPrayerToday, GUIDED_PRAYER_READ_EVENT,
  hasPrayedFddToday, FDD_PRAYED_EVENT,
  hasPrayedReflectionToday, CAC_PRAYED_EVENT, SSJE_PRAYED_EVENT, VTS_PRAYED_EVENT,
  hasPrayedReadingsToday, READINGS_PRAYED_EVENT, hasReadPaygToday, hasReadTaizePrayerToday,
  hasPrayedCustomToday, CUSTOM_PRAYER_READ_EVENT,
  hasReadNouwenToday,
  hasReadSojoToday,
  hasReadGristToday,
  hasReadAvgEpisToday,
  avgEpisHasUnread,
  noteAvgEpisIssueRead,
  type TrackedReflection,
} from "@/lib/cacReadState";
import { hasPracticeDoneToday, hasPracticeSkippedToday, PRACTICE_DONE_EVENT, isPracticeUnloggedToday } from "@/lib/practiceCompletion";
import { waitingMeditation, waitingItem, TAIZE_READ_EVENT, type InboxItem, inboxReadToday } from "@/lib/taizeInbox";
import { useWeeklies, useWeeklyLatest, weeklySourceId } from "@/lib/weeklies";

export type WeeklyCardState = {
  slug: string; key: `w:${string}`; title: string; subtitle: string; emoji: string;
  /** A sermon show ("podcast") is listened to, not read — see the card's cta. */
  kind: "feed" | "email" | "podcast";
  active: boolean; shown: boolean; done: boolean;
  waiting: InboxItem | null; latest: InboxItem | null;
};
import { getSpiritualsHistory } from "@/lib/spiritualsHistory";
import { spiritualsVisible } from "@/lib/spiritualsFlag";
import { practiceOnDay } from "@/lib/practiceDays";
import { getCustomAnchors, isCustomDoneToday, isCustomSkippedToday, anchorOnDay, hasAnchorOfficeIntentToday, CUSTOM_ANCHORS_EVENT, CUSTOM_DONE_EVENT, type CustomSlot, type ReadingConfig, type CustomAnchor } from "@/lib/customAnchors";
import { OFFICE_DONE_EVENT, isOfficeUndoneToday, isOfficeModeUndoneToday, isOfficeLoggedToday } from "@/lib/officeManualLog";
import { anchorPracticeFor } from "@/lib/anchorPractices";
import { anchorModesFor, getSideLevel, getExplicitSideLevel, getSideContemplation, getSideContemplationExplicit, getSideCustomName, getSideReflectionExplicit, useEffectiveReflectionSource, getContemplationLogMethod, getSideExtra, extraOfficeMode, type OfficeLevel, OFFICE_PREFS_EVENT, getSideContemplationKind, getContemplationStyleGlobal, type ContemplationKind as SideContemplationKind } from "@/lib/officePrefs";
import { isOnline } from "@/lib/offline";
import { pendingSecondsToday } from "@/lib/contemplationPending";
import { hasContemplationSideDoneToday, CONTEMPLATION_SIDE_DONE_EVENT, type ContemplationKind } from "@/lib/contemplationSideDone";
import { INTENTION_PRAYED_EVENT } from "@/lib/intentionsPrayed";

/**
 * The contemplative practice THIS SIDE is set to — the Breathing Together breath
 * or the silent sit.
 *
 * PER SIDE. This read the one global style key, which meant a rule keeping
 * silence in the morning and the breath in the evening asked the wrong
 * question of one of them: the global holds the LAST-written side's kind, so a
 * finished morning silent sit (stamped `date|silent`) was checked against
 * "cobreathe" and read as not kept — all day, on the card, the dot, the weekly
 * grid and the widget. That is the completion-signal invariant broken at its
 * source. Read straight from officePrefs so it can run inside the state
 * initializers and listeners that sit above the derived values below.
 */
function sideContemplationKind(side: "morning" | "evening"): ContemplationKind {
  return getSideContemplationKind(side) === "creation" ? "cobreathe" : "silent";
}
import { ROUTINE_SYNCED_EVENT } from "@/lib/routineSync";
import { useAuth } from "@/hooks/useAuth";
import { useEntitlements } from "@/hooks/useEntitlements";
import { isDeviceLocalGuest } from "@/lib/guestFlag";
import { isFirstOpen } from "@/lib/firstOpen";
import { getGuestSilenceGoalMin } from "@/lib/guestSeed";
import { getGuestSilenceMinutesToday, guestBreathKeptToday, GUEST_SILENCE_EVENT } from "@/lib/guestSilenceLog";
import { readCachedHomeLayout } from "@/lib/homeLayoutCache";
import { NOVENAS_ENABLED } from "@/lib/novenaFlag";
import { READING_PLANS_ENABLED } from "@/lib/readingPlanFlag";
import type { ActivePlan } from "@/lib/plans";
import { useTodaysStudyStep } from "@/lib/studyWeek";

// How the user has chosen to pray the daily office — drives whether the
// Morning/Evening anchor reads "Prayer", "Devotion", or "Pray together".
export type PrayerKind = "office" | "devotion" | "community";

// ── useRhythmState ───────────────────────────────────────────────────────────
//
// The shared source of truth for "today's rhythm": the four daily anchors
// (Morning · Reflect · Silence · Evening) and the streak / garden counts.
// Extracted from the TodaysRhythm card so three surfaces can agree without
// duplicating the logic:
//   • TodaysRhythm (the full card — home was, now the closing slide + page)
//   • the header "Daily progress" pill (renders four dots from the done flags)
//   • the /daily-progress page
// Every queryKey matches what the dashboard / contemplation page already
// fetch, so React Query dedupes — calling this hook in several places adds no
// network. Reflection state is localStorage-only and live-updates off the
// read events the reflection cards fire.

function localDay(): string {
  return new Date().toLocaleDateString("en-CA");
}

// Did the user finish an office on a given side today, per the localStorage
// flags the office viewer writes synchronously (before the server query lands)?
/**
 * Which office-completion flags satisfy a SIDE'S ANCHOR.
 *
 * Owner: "the main thing they chose is the anchor, which goes in their weekly
 * practice, and the devotion would show up as an additional practice that is
 * not their anchor."
 *
 * This used to accept the office flag OR the devotion flag for a side, which
 * was fine while a side could only hold one of them. Now that a devotion can
 * ride alongside the office as an extra practice, that OR would let praying
 * the two-minute devotion tick Morning Prayer as kept — filling the anchor's
 * weekly dot for a practice they hadn't done.
 *
 * So the anchor accepts only ITS OWN flag: the devotion counts when the
 * devotion IS the anchor, and not otherwise. The additional practice keeps its
 * own card and its own completion.
 */

/**
 * The completion flags a side's SECOND practice writes.
 *
 * Deliberately narrow — exactly the one mode that practice runs as, never the
 * anchor's. anchorModesFor casts a wide net because a side's anchor can be any
 * of half a dozen levels that all complete as the devotion; an extra is one
 * known level, so it can ask for exactly its own flag.
 *
 * Empty when the extra shares a mode with the anchor. Nothing can tell those
 * two apart — one flag, two practices — so the customizer never stores such a
 * pair (it falls back to a plain logged practice instead), and this returns
 * nothing rather than reporting the anchor's prayer as the extra's.
 */
function extraModesFor(side: "morning" | "evening"): string[] {
  const level = getSideExtra(side);
  if (!level) return [];
  const mode = extraOfficeMode(side, level);
  if (!mode) return [];
  if (anchorModesFor(side).includes(mode)) return [];
  return [mode];
}

/**
 * The PrayerSurface a client-side office MODE writes server-side.
 *
 * Mirrors api-server's officeManualLog surfaceForMode — the server posts this
 * exact mapping (see lib/officeManualLog.ts's own note on why it has to), and
 * this is what lets anchorSurfaceHit/extraSurfaceHit ask the SAME "which
 * practice wrote this" question of the server's data that anchorModesFor /
 * extraModesFor already ask of the local flags.
 */
function officeModeToSurface(mode: string): string | null {
  if (mode === "morning") return "morning-prayer";
  if (mode === "evening") return "evening-prayer";
  if (mode === "compline") return "compline";
  if (mode === "morning-devotion") return "morning-devotion";
  if (mode === "early-evening-devotion") return "early-evening-devotion";
  // The creation deck posts its prayer-session under the SIDE's surface
  // (bcp-daily-office maps creation-morning → "morning-prayer",
  // creation-evening → "evening-prayer"), so the server signal has to be
  // asked for under that name — otherwise anchorSurfaceHit misses a side that
  // the server already knows was prayed, and only the local flag saves it.
  if (mode === "creation-morning") return "morning-prayer";
  if (mode === "creation-evening") return "evening-prayer";
  return null;
}

/** Which reflection source is THIS side's anchor, when its level says a
 *  reflection is. Defaults to fdd — the historical behaviour, and the level
 *  sentinel's own name — when no explicit per-side pick has synced yet. */
function anchorReflectionSource(side: "morning" | "evening"): TrackedReflection {
  const explicit = getSideReflectionExplicit(side);
  return explicit && explicit !== "none" && explicit !== "fdd" ? explicit : "fdd";
}

function officeLocalDone(sides: string[]): boolean {
  const day = localDay();
  try {
    return sides.some((s) => localStorage.getItem(`phoebe:office-completed:${s}:${day}`) !== null);
  } catch {
    return false;
  }
}

export type RhythmState = {
  /** Have the done-state queries settled? Consumers fade in their first paint
   *  on this so the Next/Done split doesn't visibly reshuffle as data lands. */
  ready: boolean;
  /** A SECOND practice on the side, alongside its anchor — the level it is,
   *  or null for none. Null also when the stored extra can't be distinguished
   *  from the anchor (see extraModesFor). */
  morningExtraLevel: OfficeLevel | null;
  eveningExtraLevel: OfficeLevel | null;
  morningExtraDone: boolean;
  eveningExtraDone: boolean;
  morningDone: boolean;
  reflectDone: boolean;
  silenceDone: boolean;
  eveningDone: boolean;
  /** Whether the evening office is part of the rhythm (evening pref != "none").
   *  Off by default, so an un-set-up user's rhythm is 3 anchors, not 4. */
  eveningActive: boolean;
  /** Whether each core anchor is part of the rhythm: morning prayer (morning
   *  pref != "none"), contemplation (a goal is set), reflection (a source is
   *  chosen). A user who turns one off drops its card + dot + weekly row. */
  morningActive: boolean;
  silenceActive: boolean;
  /** The single aggregate silence GOAL card (a goal is set but neither per-side
   *  contemplation card is on) — its own dot in the pill, distinct from the two
   *  per-side contemplation dots. */
  soloSilenceActive: boolean;
  /** The silence GOAL card as the home actually RENDERS it: the solo card, OR
   *  the goal-progress card that rides ALONGSIDE per-side Breathing Together
   *  cards (whose blurbs never show minutes). Dot/count consumers must use
   *  THIS (with silenceGoalCardDone), not soloSilenceActive, or the
   *  creation-style goal card has no dot. */
  silenceGoalCardActive: boolean;
  silenceGoalCardDone: boolean;
  /** The STANDALONE Co-Breathe card — false when per-side Breathing Together
   *  cards replace it (DailyProgressBody suppresses the standalone card then,
   *  so a dot on bare cobreatheActive would have no card). */
  cobreatheStandaloneActive: boolean;
  /** Per-side Contemplative Prayer — the Morning / Evening Contemplation cards.
   *  Each is its own card, kept independently (a sit from one side's card clears
   *  that side; evening stays visible after the morning sit meets the goal). */
  morningContemplationActive: boolean;
  eveningContemplationActive: boolean;
  morningContemplationDone: boolean;
  eveningContemplationDone: boolean;
  reflectActive: boolean;
  /** Each reflection newsletter the user follows (cac/fdd/ssje/vts) — one per
   *  chosen source, each its OWN card + dot + done-state. Empty when none chosen. */
  reflections: Array<{ source: TrackedReflection; done: boolean }>;
  /** Optional practices the user added from the Customize flow (visible on the
   *  home layout) — each adds a checkmark to Daily progress. */
  examenActive: boolean;
  listeningActive: boolean;
  readingActive: boolean;
  podcastsActive: boolean;
  walkActive: boolean;
  /** Visio Divina — praying with an artwork. */
  visioActive: boolean;
  /**
   * THE INBOX. Taizé's meditations don't arrive daily, so this pair does not
   * behave like the others: `taizeDone` is true when nothing is WAITING —
   * either because the newest was read (whenever that was) or because none has
   * been posted — and it is never reset by the day turning over.
   */
  taizeActive: boolean;
  /** The Taizé card exists today: a meditation is waiting, or one was read today. */
  taizeShown: boolean;
  /** The newest item REGARDLESS of whether it has been read — the undo needs
   *  it, and `waiting` is null in exactly the case undo applies to. */
  taizeDone: boolean;
  /** The meditation waiting to be read, or null when the inbox is empty. */
  taizeWaiting: { id: string; title: string; url: string; published: string | null } | null;
  /**
   * The newest item REGARDLESS of whether it has been read.
   *
   * The Done-state card still needs somewhere to point: tapping it used to be
   * a no-op once `taizeWaiting` went null (already read), so the card sat in
   * Done with no way back into the meditation you just read. This is that
   * meditation — reopening it doesn't re-mark anything, since it's already
   * marked.
   */
  taizeLatest: { id: string; title: string; url: string; published: string | null } | null;
  /**
   * "Andrew's Version" — a WEEKLY lectionary comment, on the same inbox terms
   * as Taizé (owner: "create a weekly like taize version and make it admin
   * only"). ADMIN ONLY for now: `andrewsActive` is false for everyone else, so
   * the card, its dot and its query never exist for a reader.
   */
  andrewsActive: boolean;
  /** See taizeShown. */
  andrewsShown: boolean;
  andrewsDone: boolean;
  andrewsWaiting: { id: string; title: string; url: string; published: string | null } | null;
  andrewsLatest: { id: string; title: string; url: string; published: string | null } | null;
  /**
   * The pasted-in Substack weeklies the person follows (lib/weeklies.ts), on
   * the same inbox terms as Taizé: a card while an issue waits or was read
   * today. `key` is the card/read-state id ("w:<slug>").
   */
  weeklies: WeeklyCardState[];
  /**
   * A group admin's weekly reflection, waiting to be read.
   *
   * NO `active` FLAG, deliberately — unlike every other optional practice this
   * one is not chosen in the customizer. The owner's words were "it would go
   * into the inbox of all the people in the group": the group puts it there,
   * the person doesn't opt in. So it appears when there is one and is absent
   * when there isn't, and there is no card to turn on or off.
   */
  groupReflection: {
    id: string; reflectionId: number; title: string; body: string;
    authorName: string | null; groupName: string | null; published: string | null;
    /** Set when a leader posted a LINK rather than writing — opens their page. */
    url: string | null;
    /** Leave the app entirely — see OpenOpts.system and the schema's note. */
    openExternally: boolean;
    /** What the button says: "Learn more", "RSVP". Null → "Read". */
    ctaLabel: string | null;
  } | null;
  /** Compline (the night office) as an opt-in add-on card — only ever true
   *  from 7pm local on, since it's the office for the end of the day. */
  complineActive: boolean;
  /** Midday Prayer (the noonday office) as an opt-in routine card. */
  noondayActive: boolean;
  /** The study week as an opt-in routine card, Monday to Saturday. */
  studyActive: boolean;
  /** Today's step of the study week, for its card (title + where it opens). */
  studyToday: { title: string; emoji: string; href: string; kind: "read" | "quiz"; review?: boolean } | null;
  cobreatheActive: boolean;
  prayerListActive: boolean;
  /** The card/dot/count gate — see where it is computed. */
  prayerListCardActive: boolean;
  /** The day's commemoration draws a card — see where it is computed. */
  hagiographyShown: boolean;
  hagiographyDone: boolean;
  hagiographyUrl: string | null;
  hagiographyName: string | null;
  examenDone: boolean;
  listeningDone: boolean;
  readingDone: boolean;
  podcastsDone: boolean;
  walkDone: boolean;
  visioDone: boolean;
  iconsActive: boolean;
  iconsDone: boolean;
  rosaryActive: boolean;
  rosaryDone: boolean;
  /**
   * Lectio Divina as a STANDALONE practice, not only as a side's kind.
   *
   * It was offered in the light customizer's "Add a practice" row and in
   * WayOfLoveRuleFlow, both of which write `lectio` into the home layout —
   * and nothing here ever read it. So the layout said lectio was on
   * (`order` contained it, `hidden` did not) and no card was ever drawn:
   * you picked Lectio Divina and the app agreed and then showed you nothing.
   * Every sibling key (listening, examen, walk, visio, icons, taize,
   * spirituals, rosary) had this pair; lectio was the one that did not.
   */
  lectioActive: boolean;
  lectioDone: boolean;
  spiritualsActive: boolean;
  spiritualsDone: boolean;
  complineDone: boolean;
  noondayDone: boolean;
  studyDone: boolean;
  cobreatheDone: boolean;
  prayerListDone: boolean;
  /** The personal prayer list ("intentions") — real per-item counts for the
   *  Prayer List routine card. Distinct from prayerListActive/prayerListDone
   *  above (the older manual all-or-nothing check-off, still used for the
   *  weekly grid / widget). Card is active whenever intentionsTotalCount > 0
   *  and done once intentionsPrayedCount reaches it. */
  intentionsTotalCount: number;
  intentionsPrayedCount: number;
  /** User-defined custom practices (title + emoji + a per-day check) — each an
   *  extra anchor: shows as a Daily-progress card and counts as a dot. */
  // Reuses CustomAnchor rather than re-listing its fields: this hand-kept copy
  // had already drifted (it was missing `days`, so a weekday-scoped anchor lost
  // its scoping the moment it passed through here).
  customAnchors: Array<CustomAnchor & { done: boolean; skipped: boolean }>;
  /** How many anchors exist for this user — the four core ones plus any
   *  active optional practices (gratitude / examen). The denominator of the
   *  "N of X kept" header. */
  totalAnchors: number;
  /** How many anchors are kept today (out of totalAnchors). */
  doneCount: number;
  streak: number;
  last7: number;
  keptToday: boolean;
  gardenCount: number;
  cobreatheCount: number;
  /** Office / Devotion / community — so the Morning & Evening labels match
   *  what the user actually prays (their Customize-home / Rule of Life pick). */
  prayerKind: PrayerKind;
  /** Today's contemplation minutes and the daily goal (0 = no goal) — for the
   *  Contemplation card's goal progress. */
  contemplationMin: number;
  contemplationGoalMin: number;
  /** The style a side's contemplation takes: a silent sit, or the Creation
   *  Prayer breath. Global (a side is office OR contemplation, so one flag
   *  covers whichever sides are contemplative). Drives per-side card naming +
   *  routing in DailyProgressBody. */
  contemplationStyle: "silent" | "cobreathe";
  /** Which contemplative practice EACH side keeps — never infer this from
   *  `contemplationStyle`, which is only the aggregate. All five kinds: the
   *  silent sit, the breath, a walk, sacred listening, Visio Divina. */
  morningContemplationKind: SideContemplationKind;
  eveningContemplationKind: SideContemplationKind;
  contemplationLogMethod: "timer" | "manual";
  /** "Grow my silence" ladder state when enabled (else null) — the current rung
   *  drives contemplationGoalMin; daysToNext/nextLevel feed the card. */
  silenceLadder: { level: number; levelDays: number; daysToNext: number; nextLevel: number; atMax: boolean } | null;
  /** The user's active novena (server-tracked, at most one at a time) — a
   *  card + dot ONLY while one is active; it drops out of the routine once
   *  the ninth (or however many) day is completed. currentDay/dayCount are
   *  1-indexed; done is "already prayed today's day". */
  novenaActive: boolean;
  novenaDone: boolean;
  /** Set only in "replace" mode — the novena stands in for that side's
   *  anchor card/dot instead of riding alongside as its own. */
  novenaReplacesMorning: boolean;
  novenaReplacesEvening: boolean;
  novena: { novenaId: number; title: string; saint: string | null; currentDay: number; displayDayNumber: number; dayCount: number; replacesSlot: "morning" | "evening" | null; day: { title: string | null; body: string } | null } | null;
  /** The user's active daily READING PLAN (server-tracked, one at a time, and
   *  independent of the novena above — a person may be doing both). Same
   *  advance-on-completion rule: currentDay moves only when they mark the day
   *  done, never with the calendar, so two people who start the same plan on
   *  the same morning are on different days by Thursday. */
  readingPlanActive: boolean;
  readingPlanDone: boolean;
  /** Set only in "replace" mode — the plan stands in for that side's anchor
   *  card/dot instead of riding alongside as its own. */
  readingPlanReplacesMorning: boolean;
  readingPlanReplacesEvening: boolean;
  readingPlan: ActivePlan | null;
};

// Is an optional-practice card surfaced on the user's home layout? A card
// counts as active when the layout is the current version AND the key is in
// the saved order and NOT hidden — the same rule the dashboard applies. Cards
// absent from the order are opt-in-hidden, so a user who never added
// gratitude/examen has no extra anchor.
function homeCardActive(
  homeLayout: { order?: string[]; hidden?: string[]; v?: number } | null | undefined,
  key: string,
): boolean {
  // Honor the saved layout REGARDLESS of version — a version mismatch must never
  // silently drop a card the user added (the recurring "I lost my practice on a
  // code change" bug). The home reconciles new/removed modules by merging.
  if (!homeLayout) return false;
  const order = homeLayout.order ?? [];
  const hidden = new Set(homeLayout.hidden ?? []);
  if (!order.includes(key) || hidden.has(key)) return false;
  /**
   * "NOT TODAY" — a practice skipped for the day leaves the day. Folded in
   * here for the same reason as the weekday rule below: every optional
   * practice's *Active flag reads this helper, so the card, its pill dot, the
   * day's count and the widget drop it together, and a skip neither counts as
   * done nor holds the day open.
   *
   * The skip used to be read per practice (a `walkSkipped` flag beside
   * walkActive), so when the Reading sheet began writing one, nothing read it:
   * "Not today" did nothing and the card stayed in Next. The stamp carries its
   * date, so it lapses at midnight.
   */
  if (hasPracticeSkippedToday(key)) return false;
  /**
   * Days of the week (owner: "all routine cards can be specified as to what
   * days of the week"). Folded in HERE, at the one helper every optional
   * practice's *Active flag reads, so the card and its dot can never disagree
   * — that is this repo's completion-signal invariant, and the reason a
   * separate filter over the card list would have been the wrong fix.
   *
   * It matters concretely: a practice with a dot but no card holds
   * `allHabitsDone` false all day, so the day can never read as complete. The
   * comment on the customAnchors filter further down says the same thing about
   * anchorOnDay; this is that rule for every other practice.
   *
   * Unscoped practices are kept every day, so this is inert for anyone who
   * hasn't scheduled anything.
   */
  return practiceOnDay(key);
}

export function useRhythmState(): RhythmState {
  const day = localDay();
  const tzName = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } })();
  const { user, isLoading: authLoading } = useAuth();
  const andrewsVisible = useAndrewsVisible();
  // Feed-gated reflections (VTS) — see the selectedReflections filter below.
  const entitlements = useEntitlements();
  // PUBLIC no-login version: a guest (flag on, auth settled, signed out OR the
  // anonymous device user) runs the WHOLE rhythm on device-local state — every
  // server query below is off, `ready` doesn't wait on them, the home layout
  // comes from the local cache the guest customizer writes, and the silence
  // goal/minutes come from the guest keys. The anonymous user exists only for
  // push — treating it as signed-in put fresh devices on empty server prefs
  // (no Silence card, the legacy no-layout Co-Breathe default). Flag off, or
  // any REAL signed-in account, and nothing changes.
  // On a genuine FIRST launch there can be no prior session, so don't wait out
  // the /api/auth/me round-trip before treating this as the device-local guest
  // — the seeded rhythm paints instantly from local state instead of blanking
  // until auth settles. Once auth resolves it's the anonymous device user, so
  // `guest` stays true; a real signed-in account is impossible on a first open.
  const guest = (!authLoading || isFirstOpen()) && isDeviceLocalGuest(user);
  const prayerListSurfaced = usePrayerListEnabled();
  const { hasPrayerGroup } = useGroupFeatures();
  // The layout that decides which optional cards are active: the signed-in
  // user's server layout, or — for a guest — the device-local cache.
  const hl = guest ? readCachedHomeLayout() : user?.homeLayout;

  // Reflection read-state. localStorage is per-device and flips instantly, but
  // doesn't sync across devices (read CAC on mobile → web wouldn't know). CAC
  // reads are also logged server-side, so we OR in a server check below; the
  // local flags keep the anchor responsive on the device that did the reading.
  const [reflectLocal, setReflectLocal] = useState(
    () => hasReadCacToday() || hasReadFddToday() || hasReadSsjeToday(),
  );
  // FDD / Psalms / Simple Guided Prayer used AS a side's morning/evening PRAYER
  // (not just a reflection) must light that side's done-state. Tracked
  // reactively with the same robust return-to-app signals as the reflection
  // read-state.
  // `fdd` is the GLOBAL reflection flag (the reflection card reads it). The
  // per-side `fddMorning`/`fddEvening` flags are what an office side keys on —
  // the global one lit BOTH sides plus the reflection card off a single read.
  const [prayerRead, setPrayerRead] = useState(() => ({
    fdd: hasReadFddToday(),
    // A side whose anchor is a REFLECTION stores level "fdd" whichever source
    // it actually is (the level is a sentinel meaning "a reflection is this
    // side's prayer"; getSideReflectionExplicit names the source). Ask the
    // tracker for THAT source, or CAC/SSJE/VTS-as-anchor could never light
    // their side — only Forward Day by Day ever did.
    fddMorning: hasPrayedReflectionToday(anchorReflectionSource("morning"), "morning"),
    fddEvening: hasPrayedReflectionToday(anchorReflectionSource("evening"), "evening"),
    readingsMorning: hasPrayedReadingsToday("morning"), readingsEvening: hasPrayedReadingsToday("evening"),
    psalmsMorning: hasPrayedPsalmsToday("morning"), psalmsEvening: hasPrayedPsalmsToday("evening"),
    guidedPrayerMorning: hasPrayedGuidedPrayerToday("morning"), guidedPrayerEvening: hasPrayedGuidedPrayerToday("evening"),
    customMorning: hasPrayedCustomToday("morning"), customEvening: hasPrayedCustomToday("evening"),
  }));
  useEffect(() => {
    const recheck = () => {
      setReflectLocal(hasReadCacToday() || hasReadFddToday() || hasReadSsjeToday());
      setPrayerRead({
        fdd: hasReadFddToday(),
        // A side whose anchor is a REFLECTION stores level "fdd" whichever source
    // it actually is (the level is a sentinel meaning "a reflection is this
    // side's prayer"; getSideReflectionExplicit names the source). Ask the
    // tracker for THAT source, or CAC/SSJE/VTS-as-anchor could never light
    // their side — only Forward Day by Day ever did.
    fddMorning: hasPrayedReflectionToday(anchorReflectionSource("morning"), "morning"),
    fddEvening: hasPrayedReflectionToday(anchorReflectionSource("evening"), "evening"),
        readingsMorning: hasPrayedReadingsToday("morning"), readingsEvening: hasPrayedReadingsToday("evening"),
        psalmsMorning: hasPrayedPsalmsToday("morning"), psalmsEvening: hasPrayedPsalmsToday("evening"),
        guidedPrayerMorning: hasPrayedGuidedPrayerToday("morning"), guidedPrayerEvening: hasPrayedGuidedPrayerToday("evening"),
        customMorning: hasPrayedCustomToday("morning"), customEvening: hasPrayedCustomToday("evening"),
      });
    };
    // The reflection is read on a separate surface (often the in-app browser),
    // which stamps localStorage + fires a read-event. We re-check on those
    // events, but iOS WebViews don't fire `visibilitychange` reliably when the
    // in-app browser is dismissed — so the anchor "sometimes" didn't flip on
    // return. Listen on the broader set of return-to-app signals (focus,
    // pageshow, the native resume event) plus the storage event so the check
    // is robust however the read landed.
    window.addEventListener(CAC_READ_EVENT, recheck);
    window.addEventListener(FDD_READ_EVENT, recheck);
    window.addEventListener(SSJE_READ_EVENT, recheck);
    window.addEventListener(VTS_READ_EVENT, recheck);
    // Pray As You Go is marked read by the PLAYER, which can be running while
    // the home is on screen — without this the card only caught up on the next
    // refetch or app-resume. (nouwen/sojo/grist still wait for one; their
    // trackers export no event constant to listen for.)
    window.addEventListener(PAYG_READ_EVENT, recheck);
    window.addEventListener(PSALMS_READ_EVENT, recheck);
    window.addEventListener(GUIDED_PRAYER_READ_EVENT, recheck);
    window.addEventListener(CUSTOM_PRAYER_READ_EVENT, recheck);
    window.addEventListener(FDD_PRAYED_EVENT, recheck);
    // The other three reflection sources fire their OWN prayed-events when
    // used as an anchor — without these listeners a CAC/SSJE/VTS anchor
    // wouldn't refresh its side until some unrelated event happened to.
    window.addEventListener(CAC_PRAYED_EVENT, recheck);
    window.addEventListener(SSJE_PRAYED_EVENT, recheck);
    window.addEventListener(VTS_PRAYED_EVENT, recheck);
    window.addEventListener(READINGS_PRAYED_EVENT, recheck);
    window.addEventListener("visibilitychange", recheck);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    window.addEventListener("storage", recheck);
    // Native shell signals: the app returning to the foreground, and — the
    // important one for reflections — the in-app browser being dismissed
    // (a reflection opened externally stamps read-state, then fires this).
    window.addEventListener("phoebe:appactive", recheck);
    window.addEventListener("phoebe:browserfinished", recheck);
    // A cross-device routine sync rewrote the local office levels / slots — force
    // a re-read so the cards reflect the synced rhythm (lib/routineSync).
    window.addEventListener(ROUTINE_SYNCED_EVENT, recheck);
    /**
     * An inbox item was marked read (or un-read) IN THIS DOCUMENT.
     *
     * markInboxRead has fired this since it was written and nothing listened.
     * The Taizé card gets away with it because it opens a
     * browser first, and `phoebe:browserfinished` / `focus` happen to cover
     * the return trip. The Cathedral's LISTEN button doesn't open anything —
     * it starts the podcast player in-app — so its card's move to Done relied
     * on the player context incidentally re-rendering. Now it doesn't.
     */
    window.addEventListener(TAIZE_READ_EVENT, recheck);
    // A goal changed in-document (e.g. a guest sets a silence goal) — the
    // `storage` event only fires cross-tab, so without this the home wouldn't
    // grow the new goal card until a reload. OFFICE_PREFS_EVENT
    // and GUEST_SILENCE_EVENT fire same-document; recheck's fresh setState forces
    // the re-render that re-reads the (device-local) goals.
    window.addEventListener(OFFICE_PREFS_EVENT, recheck);
    window.addEventListener(GUEST_SILENCE_EVENT, recheck);
    return () => {
      window.removeEventListener(CAC_READ_EVENT, recheck);
      window.removeEventListener(FDD_READ_EVENT, recheck);
      window.removeEventListener(SSJE_READ_EVENT, recheck);
      window.removeEventListener(VTS_READ_EVENT, recheck);
      window.removeEventListener(PAYG_READ_EVENT, recheck);
      window.removeEventListener(PSALMS_READ_EVENT, recheck);
      window.removeEventListener(GUIDED_PRAYER_READ_EVENT, recheck);
      window.removeEventListener(CUSTOM_PRAYER_READ_EVENT, recheck);
      window.removeEventListener(FDD_PRAYED_EVENT, recheck);
      window.removeEventListener(CAC_PRAYED_EVENT, recheck);
      window.removeEventListener(SSJE_PRAYED_EVENT, recheck);
      window.removeEventListener(VTS_PRAYED_EVENT, recheck);
      window.removeEventListener(READINGS_PRAYED_EVENT, recheck);
      window.removeEventListener("visibilitychange", recheck);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      window.removeEventListener("storage", recheck);
      window.removeEventListener("phoebe:appactive", recheck);
      window.removeEventListener("phoebe:browserfinished", recheck);
      window.removeEventListener(ROUTINE_SYNCED_EVENT, recheck);
      window.removeEventListener(TAIZE_READ_EVENT, recheck);
      window.removeEventListener(OFFICE_PREFS_EVENT, recheck);
      window.removeEventListener(GUEST_SILENCE_EVENT, recheck);
    };
  }, []);

  // Optional-practice completion (gratitude / examen). Instant local flags flip
  // the anchor the moment the user finishes; we re-check on the shared event +
  // return-to-app signals, and OR in the server rows below for cross-device.
  const [practiceLocal, setPracticeLocal] = useState(() => ({
    examen: hasPracticeDoneToday("examen"),
    listening: hasPracticeDoneToday("listening"),
    reading: hasPracticeDoneToday("reading"),
    lectio: hasPracticeDoneToday("lectio"),
    podcasts: hasPracticeDoneToday("podcasts"),
    walk: hasPracticeDoneToday("walk"),
    visio: hasPracticeDoneToday("visio"),
    icons: hasPracticeDoneToday("icons"),
    rosary: hasPracticeDoneToday("rosary"),
    spirituals: hasPracticeDoneToday("spirituals"),
    prayerList: hasPracticeDoneToday("prayer-list"),
  }));
  useEffect(() => {
    const recheck = () => setPracticeLocal({
      examen: hasPracticeDoneToday("examen"),
      listening: hasPracticeDoneToday("listening"),
      reading: hasPracticeDoneToday("reading"),
    lectio: hasPracticeDoneToday("lectio"),
      podcasts: hasPracticeDoneToday("podcasts"),
      walk: hasPracticeDoneToday("walk"),
      visio: hasPracticeDoneToday("visio"),
    icons: hasPracticeDoneToday("icons"),
    rosary: hasPracticeDoneToday("rosary"),
    spirituals: hasPracticeDoneToday("spirituals"),
      prayerList: hasPracticeDoneToday("prayer-list"),
    });
    window.addEventListener(PRACTICE_DONE_EVENT, recheck);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    window.addEventListener("storage", recheck);
    window.addEventListener("phoebe:appactive", recheck);
    // Guest silence log — a finished guest sit writes device-local minutes and
    // fires this; the recheck's fresh state object re-renders the hook so the
    // guest contemplationMin below re-reads the tally.
    window.addEventListener(GUEST_SILENCE_EVENT, recheck);
    return () => {
      window.removeEventListener(PRACTICE_DONE_EVENT, recheck);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      window.removeEventListener("storage", recheck);
      window.removeEventListener("phoebe:appactive", recheck);
      window.removeEventListener(GUEST_SILENCE_EVENT, recheck);
    };
  }, []);

  // Custom user-defined practices (title + emoji + a per-day check). Re-read the
  // list AND each check on the custom-anchor events + return-to-app signals so a
  // tick — here or on another surface — flips the dot live.
  const [customAnchors, setCustomAnchors] = useState(() =>
    getCustomAnchors().map((a) => ({ ...a, done: isCustomDoneToday(a.id), skipped: isCustomSkippedToday(a.id) })),
  );
  useEffect(() => {
    const recheck = () =>
      setCustomAnchors(getCustomAnchors().map((a) => ({ ...a, done: isCustomDoneToday(a.id), skipped: isCustomSkippedToday(a.id) })));
    window.addEventListener(CUSTOM_ANCHORS_EVENT, recheck);
    window.addEventListener(CUSTOM_DONE_EVENT, recheck);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    window.addEventListener("storage", recheck);
    window.addEventListener("phoebe:appactive", recheck);
    return () => {
      window.removeEventListener(CUSTOM_ANCHORS_EVENT, recheck);
      window.removeEventListener(CUSTOM_DONE_EVENT, recheck);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      window.removeEventListener("storage", recheck);
      window.removeEventListener("phoebe:appactive", recheck);
    };
  }, []);

  // Office completion — the instant local flags the office viewer AND the
  // physical-book quick-log write. ORed with the server office-history below;
  // the local flag flips the anchor the moment the office is logged, and the
  // OFFICE_DONE_EVENT lets an in-place quick-log refresh the home without a nav.
  const [officeLocal, setOfficeLocal] = useState(() => ({
    morning: officeLocalDone(anchorModesFor("morning")),
    evening: officeLocalDone(anchorModesFor("evening")),
    // Compline tracked on its own too — as an opt-in add-on card it needs a
    // done-flag independent of the evening anchor (which compline also
    // satisfies, hence its presence in BOTH lists).
    compline: officeLocalDone(["compline"]),
    // Midday Prayer likewise — an add-on card that is no side's anchor.
    noonday: officeLocalDone(["noonday"]),
    // A side's SECOND practice completes on its own mode flag — which is a
    // different flag from the anchor's whenever the two run through different
    // office modes (see extraModesFor). That separation is the whole reason a
    // second practice can be a real practice rather than a checkbox.
    morningExtra: officeLocalDone(extraModesFor("morning")),
    eveningExtra: officeLocalDone(extraModesFor("evening")),
  }));
  // "I didn't actually pray this" — set by tapping the ✓ on a done office card
  // (lib/officeManualLog). Masks the SERVER-derived done signals for the rest
  // of the day; the local flag deliberately still wins, so praying again
  // re-completes the card without any writer needing to know about undo.
  const [officeUndone, setOfficeUndone] = useState(() => ({
    morning: isOfficeUndoneToday("morning"),
    evening: isOfficeUndoneToday("evening"),
    compline: isOfficeUndoneToday("compline"),
    noonday: isOfficeUndoneToday("noonday"),
  }));
  useEffect(() => {
    const recheck = () => {
      setOfficeLocal({
        morning: officeLocalDone(anchorModesFor("morning")),
        evening: officeLocalDone(anchorModesFor("evening")),
        compline: officeLocalDone(["compline"]),
        noonday: officeLocalDone(["noonday"]),
        morningExtra: officeLocalDone(extraModesFor("morning")),
        eveningExtra: officeLocalDone(extraModesFor("evening")),
      });
      setOfficeUndone({
        morning: isOfficeUndoneToday("morning"),
        evening: isOfficeUndoneToday("evening"),
        compline: isOfficeUndoneToday("compline"),
        noonday: isOfficeUndoneToday("noonday"),
      });
    };
    window.addEventListener(OFFICE_DONE_EVENT, recheck);
    // Also on a PREFS change: anchorModesFor() reads the side's level, so
    // switching between the office and the devotion changes which completion
    // flag counts. Without this the anchor kept answering with the old level
    // until some unrelated event (a focus, an app resume) happened to refresh
    // it — a dependency this effect gained when the anchor stopped accepting
    // both flags.
    window.addEventListener(OFFICE_PREFS_EVENT, recheck);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    window.addEventListener("storage", recheck);
    window.addEventListener("phoebe:appactive", recheck);
    return () => {
      window.removeEventListener(OFFICE_DONE_EVENT, recheck);
      window.removeEventListener(OFFICE_PREFS_EVENT, recheck);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      window.removeEventListener("storage", recheck);
      window.removeEventListener("phoebe:appactive", recheck);
    };
  }, []);

  // Per-side contemplation completion (which side's sit is kept today) — its
  // own day-flag so an undone evening sit stays in Next even after the morning
  // sit met the daily minutes goal. The flag is matched against the user's
  // contemplation STYLE: a side styled as Breathing Together (the Co-Breathe
  // breath) is only kept by the breath, and a side styled as the silent sit is
  // only kept by a silent sit — they're different practices, so keeping one
  // must not tick the other's card. (Legacy flags carry no kind and satisfy
  // either, so a day already kept before this shipped doesn't flip back.)
  const [contemplationSideDone, setContemplationSideDone] = useState(() => ({
    morning: hasContemplationSideDoneToday("morning", sideContemplationKind("morning")),
    evening: hasContemplationSideDoneToday("evening", sideContemplationKind("evening")),
  }));
  useEffect(() => {
    const recheck = () => setContemplationSideDone({
      morning: hasContemplationSideDoneToday("morning", sideContemplationKind("morning")),
      evening: hasContemplationSideDoneToday("evening", sideContemplationKind("evening")),
    });
    window.addEventListener(CONTEMPLATION_SIDE_DONE_EVENT, recheck);
    // The day-flag match is KEYED BY KIND, and kinds change through
    // setSideContemplationKind, which announces itself on OFFICE_PREFS_EVENT
    // — not on the side-done event. Without this, flipping a side's kind
    // re-rendered the card with the new face while the done-flag still held
    // the old kind's answer until the next focus.
    window.addEventListener(OFFICE_PREFS_EVENT, recheck);
    window.addEventListener("focus", recheck);
    window.addEventListener("pageshow", recheck);
    window.addEventListener("storage", recheck);
    window.addEventListener("phoebe:appactive", recheck);
    return () => {
      window.removeEventListener(CONTEMPLATION_SIDE_DONE_EVENT, recheck);
      window.removeEventListener(OFFICE_PREFS_EVENT, recheck);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pageshow", recheck);
      window.removeEventListener("storage", recheck);
      window.removeEventListener("phoebe:appactive", recheck);
    };
  }, []);

  const { data: officeHistory } = useQuery<{ days: Array<{ ymd: string; morning: boolean; evening: boolean; compline: boolean; noonday?: boolean; surfaces?: string[] }> }>({
    // Date-scoped so a day rollover always re-fetches instead of serving the
    // pre-midnight cached week (same reasoning as contemplation-stats' key).
    // Without `day` here, an app backgrounded overnight came back holding
    // YESTERDAY's array — whose last row is yesterday — and Morning/Evening read
    // "Prayed" on a fresh day. `day` is recomputed from the wall clock every
    // render, so the key changes the moment the date rolls over.
    queryKey: ["/api/me/office-history-week", day, tzName],
    // ?tz= is load-bearing here. The route buckets the week by the user's local
    // day, and todayOffice is `lastOfficeDay.ymd === day` — so a stale stored
    // timezone shifts the server's whole week and that guard fails, dropping the
    // cross-device office signal to nothing every evening for anyone west of
    // UTC. Sending it also backfills users.timezone (see resolveUserTz).
    queryFn: () => apiRequest("GET", `/api/me/office-history-week?tz=${encodeURIComponent(tzName)}`),
    staleTime: 30_000,
    enabled: !guest,
  });

  // The user's active novena (if any) — server-tracked, one at a time.
  // currentDay only ever advances via POST /me/novena/complete, never by the
  // calendar; lastCompletedLocalDate vs today (`day`) is what makes the card
  // read "done" for the rest of today and reset fresh tomorrow.
  const { data: novenaData } = useQuery<{
    active: null | {
      novenaId: number; title: string; saint: string | null; dayCount: number;
      currentDay: number; displayDayNumber: number; lastCompletedLocalDate: string | null;
      replacesSlot: "morning" | "evening" | null;
      day: { title: string | null; body: string } | null;
    };
  }>({
    queryKey: ["/api/me/novena", day],
    queryFn: () => apiRequest("GET", `/api/me/novena?localDate=${encodeURIComponent(day)}`),
    staleTime: 30_000,
    // `guest` (isDeviceLocalGuest) tracks isAnonymous — but Practices/the
    // library gate novena REACHABILITY on useGuestMode's isGuest (pilot
    // group / super-admin), a different flag. An anonymous-provisioned
    // account that's also a pilot member or super admin could reach the
    // library, start a novena (the server only checks it has a user id at
    // all), and then never see it anywhere that reads this query — the
    // active-novena card, the switch-ask, all of it silently staying null.
    // Gate on having any account at all, matching what the server accepts.
    enabled: !!user,
  });
  // Novenas hidden for all users per owner request — see lib/novenaFlag.ts.
  // Every consumer (layout.tsx dots, DailyProgressBody's anytime card,
  // widgetSync) reads novenaActive/novena off this hook, so forcing both to
  // their "nothing active" values here hides it everywhere without
  // touching each call site.
  const activeNovena = NOVENAS_ENABLED ? (novenaData?.active ?? null) : null;
  const novenaActive = !!activeNovena;
  const novenaDone = novenaActive && activeNovena!.lastCompletedLocalDate === day;
  // "Replace" mode — the novena stands in for that side's anchor entirely
  // (its own card at the "morning"/"evening" slot, no separate anytime
  // card, and the side's normal office/contemplation content stays
  // suppressed) rather than riding alongside as an extra card. Reverts
  // automatically once the novena is no longer active, since nothing reads
  // these once activeNovena is null.
  const novenaReplacesMorning = novenaActive && activeNovena!.replacesSlot === "morning";
  const novenaReplacesEvening = novenaActive && activeNovena!.replacesSlot === "evening";

  // The user's active daily READING PLAN. Same tables and the same
  // advance-on-completion rule as the novena above, but a separate channel:
  // the server allows one active plan PER KIND, so somebody may be praying a
  // novena and working through a reading plan in the same season.
  //
  // This is a SECOND query rather than folding the novena above onto
  // /api/me/plans (which returns both kinds in one call) on purpose: novenas
  // are currently off behind NOVENAS_ENABLED and rewiring a dormant feature
  // to prove a point about request counts is how a dormant feature comes back
  // broken. When novenas are next turned on, collapse the two onto
  // /api/me/plans and derive both channels from its `active` array — the
  // endpoint is already shaped for it.
  const { data: plansData } = useQuery<{ active: ActivePlan[] }>({
    queryKey: ["/api/me/plans", day],
    queryFn: () => apiRequest("GET", `/api/me/plans?localDate=${encodeURIComponent(day)}`),
    staleTime: 30_000,
    // Gate on having ANY account, matching what the server accepts — not on
    // `guest`. A device-provisioned account that is also a pilot member can
    // reach the library and start a plan, and gating this on the narrower
    // flag would leave its card, dot and widget item silently null. Same
    // mistake the novena query above documents.
    enabled: !!user && READING_PLANS_ENABLED,
  });
  // ONE gate, here, rather than at each call site — the card, the dot and the
  // widget all read these four values, so forcing them to their
  // "nothing active" shape hides the feature everywhere at once.
  // See lib/readingPlanFlag.ts.
  const readingPlan = READING_PLANS_ENABLED
    ? (plansData?.active?.find((p) => p.kind === "reading_plan") ?? null)
    : null;
  const readingPlanActive = !!readingPlan;
  const readingPlanDone = readingPlanActive && readingPlan!.lastCompletedLocalDate === day;
  // "Replace" mode — the plan stands in for that side's anchor entirely
  // rather than riding alongside as an extra card. Reverts on its own once
  // the plan is no longer active, since nothing reads these when it is null.
  const readingPlanReplacesMorning = readingPlanActive && readingPlan!.replacesSlot === "morning";
  const readingPlanReplacesEvening = readingPlanActive && readingPlan!.replacesSlot === "evening";

  // Server-backed completion rows for the optional practices (cross-device).
  // Only fetched/used for the practices the user has actually added.
  const examenActive = homeCardActive(hl, "examen");
  // Audio Divina (listening as a way of prayer) is live as a logging-first
  // practice — it appears ONLY when the user selects it in the customizer
  // (homeCardActive reads the saved home layout).
  const listeningActive = homeCardActive(hl, "listening");
  // Reading + Podcasts — logging-first practices added from the "Add to your
  // day" step; each its own home card + dot.
  const readingActive = homeCardActive(hl, "reading");
  const podcastsActive = homeCardActive(hl, "podcasts");
  // Contemplative Walk — a slotted contemplative practice, logged like reading.
  // "Not today" drops it out for the rest of the day, same as a skipped custom
  // anchor; homeCardActive folds that skip in for every practice card.
  const walkActive = homeCardActive(hl, "walk");
  /**
   * VISIO DIVINA IS NOT A DAILY CARD ANY MORE (owner, 2026-09-30: "Lets also
   * take out visio divina out of practice in both the menu and customizer,
   * we'll just have that under sunday").
   *
   * It was always a WEEKLY picture (memory "project_visio_act_catalogue")
   * standing in a row of daily practices, and This Sunday already carries it.
   * FALSE HERE, not in each renderer: this is the one value the card, the
   * progress dot, the day's total and the widget all read
   * (reference_completion_signal_invariant), so they cannot disagree about
   * whether today has one.
   *
   * A saved layout may still carry "visio" — nothing deletes it, it simply
   * draws nothing — and a per-SIDE Visio contemplation (a morning whose
   * contemplative form IS the picture) is a different thing and untouched:
   * that reads sideHasKind("visio"), not this.
   */
  const visioActive = false;
  /**
   * Praying with Icons — one icon chosen for the week, sat with daily. The
   * WEEK is the icon's; the sitting is the day's, so completion is day-scoped
   * like every other practice card.
   *
   * RETIRED 2026-12-22, the same way and in the same place as Visio above
   * (owner: take the pictures out of the other practices too). The practice IS
   * its picture, so there was no trimming it. One gate, not each renderer: the
   * card, the progress dot, the day's total and the widget row all read this,
   * so they stop together and cannot disagree
   * ([[reference_completion_signal_invariant]]). /icon-prayer and its gallery
   * still answer for a bookmark; nothing points at them. Restore by putting
   * `homeCardActive(hl, "icons")` back here.
   */
  const iconsActive = false;
  // The Rosary — admin-only while it is being tried, so the card only ever
  // appears for someone who could put it in their rule in the first place.
  const rosaryActive = homeCardActive(hl, "rosary");
  /**
   * THE DAY'S COMMEMORATION — on days that have one.
   *
   * Conditional in the same way Taizé and the weeklies are: the card is in the
   * rhythm all year, but it only DRAWS on a day that actually carries a
   * commemoration (owner: "just like the others that arnt every day, it would
   * just show up on the days there is one"). Roughly 277 days of the year.
   *
   * `hagiographyShown` is the gate every renderer reads — the card, the pill
   * dot, the widget and the day's total — so none of them can disagree about
   * whether today has one.
   */
  const hagiographyUrl = forwardMovementFeastUrl();
  /** Whose day it is — the card names them, because it appears several times a
   *  week and a generic repeated line would say nothing. */
  const hagiographyName = (() => {
    try {
      const d = getDay(new Date(), { observeLesserFeasts: readLesserFeastsPref() });
      return d.commemoration ?? (d.rank === "principal_feast" || d.rank === "holy_day" ? d.name : null);
    } catch { return null; }
  })();
  /**
   * …AND IT IS A CARD AGAIN (owner, 2026-10-01: "Lets make haigriohpies a
   * reflection practice again, and in customizer" · "THen put it back in the
   * default routine" · "only on days when there was one"), reversing his own
   * 2026-09-30 call to take it out.
   *
   * "ONLY ON DAYS WHEN THERE WAS ONE" is this line and nothing else: the URL
   * is the day's commemoration, so on the ~88 days the calendar keeps none
   * there is nothing to read and the card, the dot, the day's total and the
   * widget all stay away together — one gate, as
   * reference_completion_signal_invariant requires. The card is in the rhythm
   * all year; it simply draws on about 277 days of it.
   *
   * The feast line under the date still opens the same life and still calls
   * markHagiographyRead (since 2026-09-12), so a day read from there is kept
   * either way. DailyProgressBody's Done entry for the life stays gated on
   * `!hagiographyShown`: with the card back, a commemoration day is covered by
   * the card and the eyebrow path carries the rest. That is the shape it had
   * before 776611ff.
   */
  const hagiographyActive = homeCardActive(hl, "hagiography");
  const hagiographyShown = hagiographyActive && !!hagiographyUrl;
  const hagiographyDone = hasReadHagiographyToday();
  const lectioActive = homeCardActive(hl, "lectio");
  // Spirituals is admin-only, not public — see lib/spiritualsFlag.ts. Every
  // consumer (DailyProgressBody's card, the layout dots, widgetSync) reads
  // spiritualsActive off this hook, so gating it here governs all of them
  // without touching each call site — and without pulling the key back out of
  // the ten lists that must agree.
  const spiritualsActive = spiritualsVisible(user?.isSuperAdmin)
    && homeCardActive(hl, "spirituals");
  /**
   * THE WEEKLY TAIZÉ MEDITATION IS RETIRED (owner, 2026-09-23: "Get ride of
   * the weekly Taize reflection").
   *
   * Held false at the ONE gate the card, the layout pill and the Reflections
   * row all read, so it cannot come back through a stale home layout on a
   * device that already had it — the same shape the Sojourners pause uses.
   * The tracking and read-state stay (a device that read one keeps its
   * record), and Taizé's other three things are untouched: the daily prayer,
   * the songs catalogue and the Saturday stream.
   */
  const taizeActive = false;
  // …and the weekly one, gated on the layout AND on being an admin. Both
  // halves matter: the gate is what makes it admin-only, and the layout key is
  // what lets an admin turn it off like any other card.
  // Who may see it is the Admin Tools switch (lib/appSettings) — one
  // computation shared with every other gate, so none of them can disagree.
  const andrewsActive = andrewsVisible && homeCardActive(hl, "andrews");
  // Compline — the night office, offered as a contemplative add-on card.
  // complineActive means "the user has this in their rhythm" (mirrors every
  // other *Active flag — never time-gated, so the card is reliably present
  // in Next and the customizer reflects the choice immediately after
  // saving). The 7pm-only rule is a "not yet" state on that SAME card
  // (DailyProgressBody sets later: hour < 19), exactly how Evening Prayer
  // stays visible all day but shows "Later" until its own hour — not an
  // on/off toggle that makes the card vanish, which read as "it isn't
  // holding" when it was actually just correctly absent before 7pm.
  const complineActive = homeCardActive(hl, "compline");
  // Midday Prayer — the noonday office as an opt-in card, on the same terms as
  // Compline: on when the layout keeps it, never time-gated.
  const noondayActive = homeCardActive(hl, "noonday");
  // THE STUDY WEEK (owner, 2026-12-10: "have the study be aviable in routine
  // customization as an aditional practice"). On when the layout keeps it, and
  // only on a day that HAS a step (Monday–Saturday) — one flag, so the card
  // and its dot can't disagree. Done = today's step marked done on this device.
  const studyStep = useTodaysStudyStep();
  const studyActive = homeCardActive(hl, "study") && !!studyStep;
  const studyDone = studyActive && !!studyStep?.done;
  const studyToday = studyStep
    ? { title: studyStep.step.title, emoji: studyStep.step.emoji, href: studyStep.href, kind: studyStep.step.kind, review: !!studyStep.review }
    : null;
  // Co-Breathe as a standalone anchor — added from the customizer's contemplative
  // step at a chosen time of day (separate from picking Co-Breathe as a side's
  // contemplation STYLE). Its done-state comes from /api/breath/today below.
  // On by default for an un-set-up user (no saved home layout) — Co-Breathe is
  // part of the starter rhythm (Prayer List · Contemplation · CAC · Silence ·
  // Co-Breathe). Once the user customizes, the saved layout decides. GUESTS are
  // the exception: their seeded rule (M/E Office · FDD · silence goal) has no
  // Co-Breathe — it appears only if their customizer adds it to the layout.
  const cobreatheActive = homeCardActive(hl, "cobreathe") || (!guest && !user?.homeLayout);
  // Personal prayer list — a logging-first practice (prayed through its
  // slideshow); appears only when selected in the customizer AND only when the
  // prayer-request feature is available to this account (pilot-group-only,
  // 2026-07-29 — "My Prayer List" now reads the private list (prayer_
  // intentions), not the community prayer_requests garden, so it no longer
  // needs to ride on prayerRequestsEnabled (which stays permanently false —
  // community prayer requests are off for everyone, no exceptions). Gating
  // the private list on that flag was stale and blocked the restored
  // feature entirely.
  //
  // homeCardActive() requires the key to already be IN the saved order —
  // fine for practices that existed when a user first customized, but every
  // existing account's saved layout predates this feature (the card never
  // worked, so nobody would have added it) and simply doesn't list
  // "prayer-list" at all. Rather than defaulting a brand-new capability to
  // invisible for every current user, treat it as active unless explicitly
  // hidden — the customizer can still turn it off from here.
  const prayerListActive = COMMUNITY_FEATURES_ENABLED && !(new Set(hl?.hidden ?? []).has("prayer-list"));
  const anyExtraActive = examenActive || listeningActive || readingActive || podcastsActive || walkActive || visioActive || complineActive || noondayActive || studyActive || prayerListActive;
  // Server filters rows on weekStart >= since, and today's row carries THIS
  // week's Sunday as weekStart — so we ask from the week start, then match the
  // exact localDate below. (Passing today would drop the row on any non-Sunday.)
  const weekStartDay = useMemo(() => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay());
    return d.toLocaleDateString("en-CA");
  }, []);
  const { data: completions } = useQuery<{ completions: Array<{ section: string; localDate: string }> }>({
    queryKey: ["/api/practice-completion", weekStartDay],
    queryFn: () => apiRequest("GET", `/api/practice-completion?since=${weekStartDay}`),
    staleTime: 30_000,
    enabled: anyExtraActive && !guest,
  });
  const serverDone = (section: string) =>
    // …unless this device un-logged it today and the DELETE hasn't landed
    // yet (offline). Without this the cached row kept the card in Done after
    // an undo, with nothing to say why.
    !isPracticeUnloggedToday(section)
    && !!completions?.completions?.some((c) => c.section === section && c.localDate === day);

  // Personal prayer list ("intentions") — the Prayer List routine card
  // reads real counts here (owner: "if someone has at least one prayer in
  // their prayer list, they should have a card... second line should say
  // X out of X prayers have been prayed"), not the old single manual
  // check-off flag. Fetched with ?ymd= so the server can tell us which
  // items were walked past in PrayThrough today.
  const qc = useQueryClient();
  useEffect(() => {
    const onPrayed = () => qc.invalidateQueries({ queryKey: ["/api/prayer-intentions"] });
    window.addEventListener(INTENTION_PRAYED_EVENT, onPrayed);
    return () => window.removeEventListener(INTENTION_PRAYED_EVENT, onPrayed);
  }, [qc]);
  const { data: intentionsData } = useQuery<{ intentions: Array<{ id: number; answered: boolean; prayedToday: boolean }> }>({
    queryKey: ["/api/prayer-intentions", day],
    queryFn: () => apiRequest("GET", `/api/prayer-intentions?ymd=${day}`),
    staleTime: 30_000,
    enabled: !guest,
  });
  const activeIntentions = (intentionsData?.intentions ?? []).filter((it) => !it.answered);

  // Communal prayers — owner: "make sure the practice card is accounting
  // for the communal prayers," so the routine card's "X of X" reflects the
  // WHOLE unified /prayer-list page (community + personal), not just the
  // private list. Reuses the exact query keys prayer-list.tsx / dashboard.tsx
  // already fetch elsewhere on the page, so React Query dedupes — this adds
  // no new network round-trip beyond /api/prayer-feeds/today.
  const { data: communityMomentsData } = useQuery<{ moments: Array<{ templateType: string | null; prayerFeedId: number | null; myPrayedToday?: boolean }> }>({
    queryKey: ["/api/moments"],
    queryFn: () => apiRequest("GET", "/api/moments"),
    staleTime: 30_000,
    enabled: !guest,
  });
  const { data: communityRequestsData } = useQuery<Array<{ isAnswered: boolean; needsRenewal: boolean; isOwnRequest: boolean; myAmenedToday?: boolean }>>({
    queryKey: ["/api/prayer-requests"],
    queryFn: () => apiRequest("GET", "/api/prayer-requests"),
    staleTime: 30_000,
    enabled: !guest,
  });
  const { data: communityFeedTodayData } = useQuery<{ entries: Array<{ feedSlug: string; prayedToday: boolean }> }>({
    queryKey: ["/api/prayer-feeds/today"],
    queryFn: () => apiRequest("GET", "/api/prayer-feeds/today"),
    staleTime: 30_000,
    enabled: !guest,
  });
  // Array.isArray, not `?? []` — the nullish guard only covers undefined. When
  // the API answers 500 (or an older server falls through to the SPA shell),
  // apiRequest hands back a non-array body, .filter throws, and because this
  // hook feeds the whole home screen the app lands in the error boundary:
  // "Something interrupted us" instead of a rhythm. Same shape as the other
  // list guards below, which read through an object property and so already
  // land on undefined rather than on a string.
  const othersActiveRequests = (Array.isArray(communityRequestsData) ? communityRequestsData : []).filter(
    (r) => !r.isAnswered && !r.needsRenewal && !r.isOwnRequest,
  );
  // VTS is practices-only — excluded from the prayer list everywhere else
  // (prayer-list.tsx, prayer-feed-detail.tsx, home, communities-browse); the
  // count must match or the card would show items the page never displays.
  const communityFeedEntries = (communityFeedTodayData?.entries ?? []).filter((e) => e.feedSlug !== "vts");
  const communityIntercessions = (communityMomentsData?.moments ?? []).filter(
    (m) => m.templateType === "intercession" && m.prayerFeedId == null,
  );
  const communityTotalCount = othersActiveRequests.length + communityFeedEntries.length + communityIntercessions.length;
  const communityPrayedCount =
    othersActiveRequests.filter((r) => r.myAmenedToday).length +
    communityFeedEntries.filter((e) => e.prayedToday).length +
    communityIntercessions.filter((m) => m.myPrayedToday).length;

  const intentionsTotalCount = activeIntentions.length + communityTotalCount;
  /**
   * THE PRAYER-LIST GATE — ONE COMPUTATION (completion-signal invariant).
   *
   * The card required !guest AND (surfaced || a group with prayer requests on)
   * AND a non-empty list; the pill dot and the anchor count required only the
   * non-empty list. So a signed-in person in no group, not a pilot member, who
   * merely FOLLOWED a prayer feed got a dot and an anchor with no card behind
   * them — nothing could ever fill them, allHabitsDone never flipped, and the
   * "day is kept" home never arrived for them at all.
   *
   * Everything reads this now: the card, the dot, the count.
   */
  const prayerListCardActive = COMMUNITY_FEATURES_ENABLED && !guest && (prayerListSurfaced || hasPrayerGroup) && intentionsTotalCount > 0;
  const intentionsPrayedCount = activeIntentions.filter((it) => it.prayedToday).length + communityPrayedCount;

  // Local midnight of `day` (which is recomputed from the wall clock on every
  // render), NOT a value frozen at mount. If the app stays alive across midnight
  // — backgrounded overnight on iOS, then reopened — a mount-time `useMemo([])`
  // would keep yesterday's date in BOTH the query key and the server's
  // `todaySince` param, so contemplation-stats would keep serving/counting
  // yesterday's minutes ("residual minutes from yesterday on today's routine").
  // Deriving from `day` re-keys + refetches with today's boundary the moment the
  // date rolls over (a `recheck` re-render on app resume triggers it).
  const todaySince = useMemo(() => {
    const [y, mo, d] = day.split("-").map(Number);
    return new Date(y, mo - 1, d, 0, 0, 0, 0).toISOString();
  }, [day]);
  const tz = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; }
  }, []);
  const { data: contStats } = useQuery<{ todaySeconds: number }>({
    queryKey: ["/api/me/contemplation-stats", todaySince.slice(0, 10), tz],
    queryFn: () => apiRequest("GET", `/api/me/contemplation-stats?todaySince=${encodeURIComponent(todaySince)}&tz=${encodeURIComponent(tz)}`),
    staleTime: 30_000,
    enabled: !guest,
  });

  const { data: cobreathe } = useQuery<{ done: boolean; count: number }>({
    queryKey: ["/api/breath/today", day],
    queryFn: () => apiRequest("GET", `/api/breath/today?day=${day}`),
    staleTime: 60_000,
    enabled: !guest,
  });

  const { data: rhythm } = useQuery<{ streak: number; last7: number; keptToday: boolean }>({
    queryKey: ["/api/me/prayer-days", tz],
    queryFn: () => apiRequest("GET", `/api/me/prayer-days?tz=${encodeURIComponent(tz)}`),
    staleTime: 60_000,
    enabled: !guest,
  });

  // Cross-device per-side contemplation done — the server echo of the
  // localStorage day-flags (a sit posts its resolved side with the session;
  // this reads it back), so a sit done on the iPhone shows done on the web.
  // ORed with the local flags below; signed-in only (guests are one-device).
  // `kind` narrows the echo to the practice this rhythm's contemplative sides
  // are actually set to, so a silent sit never reports a Breathing Together side
  // kept (and vice versa) — the server-side half of the same rule the local
  // day-flags follow.
  // PER SIDE, so a split rule's echo is right on both. One `kind` for both
  // sides meant the side whose practice differed from the global could never
  // read done from another device — a morning sit finished on the phone stayed
  // open on the web all day. Two narrow queries rather than one wide one: the
  // server filters by kind, and the two sides may want different filters.
  const morningEchoKind = sideContemplationKind("morning");
  const eveningEchoKind = sideContemplationKind("evening");
  const { data: sidesTodayMorning } = useQuery<{ morning: boolean; evening: boolean }>({
    // Date-scoped so a day rollover always re-fetches rather than serving a
    // pre-midnight cached answer (same reasoning as contemplation-stats' key).
    queryKey: ["/api/me/contemplation-sides-today", tz, day, morningEchoKind],
    queryFn: () => apiRequest("GET", `/api/me/contemplation-sides-today?tz=${encodeURIComponent(tz)}&kind=${morningEchoKind}`) as Promise<{ morning: boolean; evening: boolean }>,
    staleTime: 60_000,
    enabled: !guest && !!user,
  });
  const { data: sidesTodayEvening } = useQuery<{ morning: boolean; evening: boolean }>({
    queryKey: ["/api/me/contemplation-sides-today", tz, day, eveningEchoKind],
    queryFn: () => apiRequest("GET", `/api/me/contemplation-sides-today?tz=${encodeURIComponent(tz)}&kind=${eveningEchoKind}`) as Promise<{ morning: boolean; evening: boolean }>,
    staleTime: 60_000,
    enabled: !guest && !!user,
  });
  // Each side reads the echo fetched with ITS OWN kind.
  const sidesToday = {
    morning: !!sidesTodayMorning?.morning,
    evening: !!sidesTodayEvening?.evening,
  };

  const { data: prayerStreak } = useQuery<{ gardenPrayedTodayCount?: number }>({
    queryKey: ["/api/prayer-streak"],
    queryFn: () => apiRequest("GET", "/api/prayer-streak"),
    staleTime: 60_000,
    enabled: !guest,
  });

  // Server-backed reflection reads (CAC + FDD + SSJE + VTS) for today — so the
  // Reflect anchor is correct on a device that didn't do the reading (e.g. web,
  // after reading on mobile). OR'd with the instant local flag below.
  const { data: reflRead } = useQuery<Partial<Record<TrackedReflection, boolean>>>({
    queryKey: ["/api/me/reflections-read", day],
    queryFn: () => apiRequest("GET", `/api/me/reflections-read?ymd=${day}`),
    staleTime: 60_000,
    enabled: !guest,
  });

  /**
   * The newest Taizé meditation, for the inbox card.
   *
   * NOT keyed on the day, unlike almost every query in this hook — the
   * meditations arrive irregularly (measured: 27 Aug, 13 Aug, 6 Aug, 30 Jul),
   * so a per-day key would refetch daily to learn nothing. Half an hour is
   * plenty for something published weekly-ish, and the server caches it again
   * behind that so one fetch serves every device.
   *
   * Fetched only when the card is actually in the rhythm; an empty response
   * (204 when nothing parsed) simply leaves the inbox empty.
   */
  /**
   * The newest reflection from any group this person belongs to.
   *
   * Signed-in only — it is scoped to membership, and a guest belongs to no
   * group. The route answers 204 when there is nothing, which arrives here as
   * an empty body; `?? null` keeps that out of the card.
   */
  const { data: groupReflectionQueried } = useQuery<{
    id: string; reflectionId: number; title: string; body: string;
    authorName: string | null; groupName: string | null; published: string | null;
    url: string | null; openExternally: boolean; ctaLabel: string | null; read: boolean;
  } | null>({
    queryKey: ["/api/me/group-reflection/latest"],
    queryFn: () => apiRequest("GET", "/api/me/group-reflection/latest"),
    staleTime: 10 * 60_000,
    enabled: !guest && COMMUNITY_FEATURES_ENABLED,
  });
  // A group's reflection is a community feature: with the switch off there is
  // no card, not even from a cached answer — every tap bounced home (audit,
  // 2026-09-14).
  const groupReflectionRaw: typeof groupReflectionQueried = COMMUNITY_FEATURES_ENABLED ? groupReflectionQueried : null;

  const { data: taizeLatest } = useQuery<InboxItem | null>({
    queryKey: ["/api/taize/latest"],
    // `?? null` because these routes answer 204 when nothing is published, and
    // apiRequest turns an empty body into undefined — which react-query treats
    // as a programming error ("Query data cannot be undefined") and throws,
    // instead of simply meaning "the inbox is empty". Seen in the console the
    // first time these three cards were exercised.
    queryFn: async () => (await apiRequest("GET", "/api/taize/latest")) ?? null,
    staleTime: 30 * 60_000,
    enabled: taizeActive,
  });
  // Pasted-in weeklies: the list (with `subscribed`) and one newest-post map.
  const weeklySources = useWeeklies();
  const anyWeekly = weeklySources.some((w) => w.subscribed);
  const weeklyLatest = useWeeklyLatest(anyWeekly);
  const { data: andrewsLatest } = useQuery<InboxItem | null>({
    queryKey: ["/api/andrews/latest"],
    // `?? null` for the same reason as its sibling above: 204 → undefined →
    // react-query throws, when all it means is "nothing published".
    queryFn: async () => (await apiRequest("GET", "/api/andrews/latest")) ?? null,
    staleTime: 30 * 60_000,
    enabled: andrewsActive,
  });
  /**
   * THE OTHER INBOX, on exactly the same terms —
   * weekly and the National Cathedral's sermons (owner: "try to integrate the
   * weekly here", "doing National Cathedral Sermons as a newsletter in the
   * imbox way"). Both publish real RSS, both are resolved server-side, and
   * both are fetched only when their card is actually in the rhythm.
   */

  // ANY tracked source counts as "reflected today" — spelled out per source
  // it would quietly stop counting the next one added (this line already had
  // that shape and was missing Nouwen, Sojourners and Grist).
  const reflectDone = reflectLocal || Object.values(reflRead ?? {}).some(Boolean);

  // What the user prays for the office — global default (office-prefs) OR a
  // per-side override. Mirrors the home prayer card's resolution, so the
  // Morning/Evening anchors read "Devotion"/"Prayer"/"Pray together" to match.
  const { data: officePrefs } = useQuery<{ defaultPrayerLevel?: "devotion" | "office" | "intercessions"; contemplationGoalMinutes?: number; dailyStepGoal?: number; dailyStepReachedDate?: string | null; morning?: string; evening?: string }>({
    queryKey: ["/api/me/office-prefs"],
    queryFn: () => apiRequest("GET", "/api/me/office-prefs"),
    staleTime: 60_000,
    enabled: !guest,
  });
  // "Grow my silence" ladder — the GET also runs the server-side daily catch-up
  // eval (advancing / easing the rung) and returns the authoritative current
  // rung. Only fetched when the user has the ladder enabled; `day` in the key
  // refetches each local day so the eval runs once a day.
  const ladderEnabled = !!user?.silenceLadder?.enabled;
  const { data: ladderData } = useQuery<{ enabled: boolean; level?: number; levelDays?: number; daysToNext?: number; nextLevel?: number; atMax?: boolean }>({
    queryKey: ["/api/me/silence-ladder", day],
    queryFn: () => apiRequest("GET", "/api/me/silence-ladder"),
    enabled: ladderEnabled,
    staleTime: 60_000,
  });
  const dpl = officePrefs?.defaultPrayerLevel;
  const ml = getSideLevel("morning");
  const el = getSideLevel("evening");
  const prayerKind: PrayerKind =
    (dpl === "office" || ml === "office" || el === "office") ? "office"
    : (dpl === "devotion" || ml === "devotion" || el === "devotion") ? "devotion"
    : (dpl === "intercessions" || ml === "intercessions" || el === "intercessions") ? "community"
    : "devotion";

  // The LAST row of the week is only today's when its ymd IS today. The re-keyed
  // query above refetches at rollover, but React Query still hands back the
  // previous data while that refetch is in flight (and an offline/persisted
  // cache may never refresh) — so guard the read too, or a stale last row keeps
  // the offices marked "Prayed" into the new day. Same check dashboard.tsx makes.
  const lastOfficeDay = officeHistory?.days?.[officeHistory.days.length - 1];
  const todayOffice = lastOfficeDay?.ymd === day ? lastOfficeDay : undefined;
  /**
   * Anchor-vs-extra, read from the SERVER — the counterpart to
   * anchorModesFor/extraModesFor's LOCAL read.
   *
   * Reported: a secondary practice logged correctly on the phone (the local
   * flag), but the OTHER device (web) showed the ANCHOR as done instead.
   * todayOffice.morning/.evening are a blunt "was ANY known surface logged for
   * this side" boolean (fine for the weekly grid, which only wants a per-day
   * dot) — a side's second practice satisfies that boolean exactly as well as
   * its anchor does, so it can't tell them apart. todayOffice.surfaces carries
   * the RAW surfaces instead, so these ask the SAME "which specific practice"
   * question of the server's data that officeLocal already asks of this
   * device's own flags.
   *
   * `surfaces` is undefined for a response cached from before this field
   * existed — falls back to the old blunt boolean for the ANCHOR check only
   * (never worse than today), and to `false` for the extra (which had no
   * server signal at all before this).
   */
  const anchorSurfaceHit = (side: "morning" | "evening"): boolean => {
    const surfaces = todayOffice?.surfaces;
    if (!surfaces) return side === "morning" ? !!todayOffice?.morning : !!todayOffice?.evening;
    return anchorModesFor(side).some((m) => {
      const surf = officeModeToSurface(m);
      return surf != null && surfaces.includes(surf);
    });
  };
  const extraSurfaceHit = (side: "morning" | "evening"): boolean => {
    const surfaces = todayOffice?.surfaces;
    if (!surfaces) return false;
    return extraModesFor(side).some((m) => {
      const surf = officeModeToSurface(m);
      return surf != null && surfaces.includes(surf);
    });
  };
  // A side is kept when the practice that side is SET TO has been done. Every
  // level that can be a side's prayer needs a clause here — a missing one means
  // that side can never be marked kept and its dot stays unlit forever, which
  // is exactly what happened to `examen` and `creation` (reflect-sit): they
  // were selectable as a side's prayer but had no clause, so the card was
  // permanently open. `examen` is tracked by the shared practice flag;
  // `reflect-sit`/creation by the per-side contemplation day-flag (which, since
  // today, also carries WHICH contemplative practice was kept).
  const examenKept = practiceLocal.examen || serverDone("examen");
  // Same expression as morning/eveningContemplationDone below — inlined because
  // those are declared further down (after the per-side active flags) and this
  // block runs first.
  const morningSatKept = contemplationSideDone.morning || sidesToday.morning;
  const eveningSatKept = contemplationSideDone.evening || sidesToday.evening;
  // (The Prayer List no longer satisfies a side — owner, 2026-08-26: "take
  // your prayer list out of the morning and evening side." It's a standalone
  // practice with its own card, dot and weekly row; the office anchors are
  // kept by praying them.)
  /**
   * WHETHER IT WAS KEPT — not whether the module is visible.
   *
   * Reported: "the prayer list is not counting as done, I have gone through it
   * several times… it needs to log", and "this was working yesterday."
   *
   * This used to AND in prayerListActive, which is purely a home-layout
   * visibility flag (`!hidden.has("prayer-list")`). The card, though, renders
   * off intentionsTotalCount > 0 — having prayers waiting, regardless of the
   * layout. So the moment "prayer-list" landed in `hidden`, the card went on
   * showing and prayerListDone was pinned false forever: walking the whole
   * slideshow, marking the practice, syncing the server, none of it could move
   * a value that was ANDed against a hidden flag.
   *
   * And it lands in `hidden` easily — adoptRule sets extras.prayerList = false,
   * so commit() pushes "prayer-list" into offKeys. Adopting ANY preset today
   * silently made this card uncompletable, which is exactly the regression:
   * it worked yesterday, before the routine was re-committed.
   *
   * Doneness and visibility are now separate questions, and each consumer
   * pairs this with its own activity test (see the dot below, which uses the
   * same intentionsTotalCount gate the card does).
   */
  const prayerListDone = practiceLocal.prayerList || serverDone("prayer-list");
  /**
   * A side whose custom anchor names a real practice completes when THAT
   * practice is kept.
   *
   * Owner: "the framework that the Audio Divina could be your morning or
   * evening anchor." Without this the anchor is a checkbox wearing the
   * practice's name — you could listen for twenty minutes and your morning
   * would still read as unprayed, because the two knew nothing about each
   * other.
   *
   * Reads the RAW done signals, not listeningDone / walkDone / cobreatheDone
   * below: those are gated on the practice having its own home card, which is
   * exactly what it doesn't have when it's serving as the anchor.
   */
  const anchorPracticeDone = (side: "morning" | "evening"): boolean => {
    if (getSideLevel(side) !== "custom") return false;
    const practice = anchorPracticeFor(getSideCustomName(side));
    if (!practice) return false;
    // A guest's breath is kept on the device (lib/guestSilenceLog).
    if (practice.key === "cobreathe") return (cobreathe?.done ?? false) || (guest && guestBreathKeptToday());
    return practiceLocal[practice.key] || serverDone(practice.key);
  };

  const morningDone = officeLocal.morning || (!officeUndone.morning && (anchorSurfaceHit("morning")
    || (ml === "fdd" && prayerRead.fddMorning) || (ml === "readings" && prayerRead.readingsMorning)
    || (ml === "psalms" && prayerRead.psalmsMorning)
    || (ml === "guided-prayer" && prayerRead.guidedPrayerMorning)
    || (ml === "custom" && (prayerRead.customMorning || anchorPracticeDone("morning")))
    || (ml === "examen" && examenKept)
    || (ml === "reflect-sit" && morningSatKept)));
  const eveningDone = officeLocal.evening || (!officeUndone.evening && (anchorSurfaceHit("evening")
    || (el === "fdd" && prayerRead.fddEvening) || (el === "readings" && prayerRead.readingsEvening)
    || (el === "psalms" && prayerRead.psalmsEvening)
    || (el === "guided-prayer" && prayerRead.guidedPrayerEvening)
    || (el === "custom" && (prayerRead.customEvening || anchorPracticeDone("evening")))
    || (el === "examen" && examenKept)
    // Compline satisfies the evening anchor ONLY when it IS that anchor.
    // officeLocal.evening deliberately no longer folds the compline flag in
    // (see officeLocalDone's sides list): as a standalone add-on card,
    // praying Compline is its own act and must not tick Evening Prayer.
    || (el === "compline" && (officeLocal.compline || !!todayOffice?.compline))
    || (el === "reflect-sit" && eveningSatKept)));

  // Contemplation (was "Silence"): today's minutes = Phoebe in-app sits only
  // (a Cobreathe breath logs a contemplation sit, so it's already counted
  // here). It only counts as KEPT once the daily goal is met — if no goal is
  // set, any silence counts. GUESTS can't post prayer_sessions — their minutes
  // come from the device-local sit tally.
  const contemplationMin = guest
    ? getGuestSilenceMinutesToday()
    // …plus any sit still waiting in the outbox: the server's tally cannot
    // include a session it has not received, and a sit taken with no
    // connection must still count on the phone that kept it.
    : Math.floor(((contStats?.todaySeconds ?? 0) + pendingSecondsToday()) / 60);
  const rawGoalMin = officePrefs?.contemplationGoalMinutes ?? 0;
  // Starter rule: an un-set-up user (no saved home layout) gets a 5-minute
  // silence by default — alongside Morning/Evening Psalms + Forward Day by Day.
  // Once they customize (which writes a home layout) their chosen goal wins,
  // including 0 = "no daily goal". The column's DB default is 0, so the value
  // alone can't tell uncustomized-0 from chosen-0 — the home layout is the
  // "have they designed a rule yet?" signal (same as the reflection fallback).
  // When the ladder is on, the current rung IS the goal (the ladder GET just
  // re-evaluated it). Otherwise a saved goal, or the 5-minute starter default.
  // GUESTS have no server pref or ladder — the goal is the device-local guest
  // key (seeded at 5 min; the guest customizer's silence step rewrites it).
  const ladderLevel = ladderEnabled && typeof ladderData?.level === "number" ? ladderData.level : null;
  const contemplationGoalMin = guest
    ? getGuestSilenceGoalMin()
    : ladderLevel != null ? ladderLevel : ((!hl && rawGoalMin === 0) ? 5 : rawGoalMin);

  const examenDone = examenActive && (practiceLocal.examen || serverDone("examen"));
  const listeningDone = listeningActive && (practiceLocal.listening || serverDone("listening"));
  const readingDone = readingActive && (practiceLocal.reading || serverDone("reading"));
  const podcastsDone = podcastsActive && (practiceLocal.podcasts || serverDone("podcasts"));
  const walkDone = walkActive && (practiceLocal.walk || serverDone("walk"));
  const visioDone = visioActive && (practiceLocal.visio || serverDone("visio"));
  const iconsDone = iconsActive && (practiceLocal.icons || serverDone("icons"));
  const rosaryDone = rosaryActive && (practiceLocal.rosary || serverDone("rosary"));
  const lectioDone = lectioActive && (practiceLocal.lectio || serverDone("lectio"));
  /**
   * SPIRITUALS COUNTS FROM ITS OWN HISTORY as well as the usual two.
   *
   * The practice records a sit in lib/spiritualsHistory (device-local, like
   * the icon and Visio histories) and deliberately does NOT call
   * markPracticeDoneToday — so on the standard pair alone the card would sit
   * in Next all day after someone had prayed it. Reading the history for
   * today is what makes the card, the dot and the widget agree with what the
   * practice itself believes, which is this repo's completion-signal rule:
   * one computation, not three opinions.
   */
  const spiritualsDone = spiritualsActive && (
    practiceLocal.spirituals || serverDone("spirituals")
    || getSpiritualsHistory().some((h) => h.ymd === day)
  );
  /**
   * THE INBOX'S DONE, which is deliberately not any of the machinery above.
   *
   * practiceLocal and serverDone are both keyed on the DAY. Reading either
   * here would put a meditation someone already read back in front of them
   * every morning until Taizé posted again — the exact behaviour an inbox
   * exists to avoid. `waitingMeditation` answers the only question that
   * matters: is anything unread right now.
   *
   * Empty inbox counts as DONE, not as absent. A card that is active but can
   * never be completed holds allHabitsDone false all day, so the day would
   * never read as finished in the week between meditations.
   */
  const taizeWaiting = taizeActive ? waitingMeditation(taizeLatest) : null;
  /**
   * DONE = READ TODAY, not "nothing waiting". Owner (2026-09-04): "weekly
   * newsletters shouldn't show in Done after the day they were read." With
   * `waiting == null` alone, a meditation read on Monday sat in Done until
   * Taizé posted the next one. Now the card is done only on the day it was
   * read; on the days after, with nothing waiting, it isn't shown at all —
   * see taizeShown/andrewsShown, which every renderer reads.
   */
  const taizeDone = taizeActive && taizeWaiting == null && !!taizeLatest && inboxReadToday("taize", taizeLatest.id);
  const andrewsWaiting = andrewsActive ? waitingItem("andrews", andrewsLatest) : null;
  const andrewsDone = andrewsActive && andrewsWaiting == null && !!andrewsLatest && inboxReadToday("andrews", andrewsLatest.id);
  /** Whether the weekly card exists TODAY: something to read, or read today. */
  const taizeShown = taizeActive && (taizeWaiting != null || taizeDone);
  const andrewsShown = andrewsActive && (andrewsWaiting != null || andrewsDone);
  const weeklies: WeeklyCardState[] = weeklySources
    .filter((w) => w.subscribed)
    .map((w) => {
      const key = weeklySourceId(w.slug);
      const latest = weeklyLatest?.[w.slug] ?? null;
      const waiting = waitingItem(key, latest);
      const done = waiting == null && !!latest && inboxReadToday(key, latest.id);
      return { slug: w.slug, key, title: w.title, subtitle: w.subtitle, emoji: w.emoji, kind: w.kind, active: true, shown: waiting != null || done, done, waiting, latest };
    });
  /**
   * Waiting only while UNREAD. The server tells us whether this person has
   * read it (per-user, not per-device — see the route), so a reflection read
   * on another device simply never becomes a card here.
   *
   * Deliberately NOT folded into allHabitsDone: a reflection someone else
   * wrote this week is an offer, not a duty, and letting it hold the day open
   * would make another person's writing decide whether your day is complete.
   */
  const groupReflection = groupReflectionRaw && !groupReflectionRaw.read
    ? {
        id: groupReflectionRaw.id,
        reflectionId: groupReflectionRaw.reflectionId,
        title: groupReflectionRaw.title,
        body: groupReflectionRaw.body,
        authorName: groupReflectionRaw.authorName,
        groupName: groupReflectionRaw.groupName,
        published: groupReflectionRaw.published,
        url: groupReflectionRaw.url ?? null,
        openExternally: !!groupReflectionRaw.openExternally,
        ctaLabel: groupReflectionRaw.ctaLabel ?? null,
      }
    : null;
  // Same rule for the other two: an empty inbox is DONE, not absent, or the
  // day could never read as finished in the week between publications.
  // Compline is an OFFICE, so its done-state comes from the office flags (the
  // office viewer's local stamp) — not the practice_completion table the
  // logging-first practices use.
  //
  // ONLY its own flag. This used to also accept `todayOffice.evening`, which
  // meant praying Evening Prayer silently ticked the separate Compline card
  // too — two distinct offices sharing one completion token, the same
  // shared-flag class of bug as the Psalms/office one. When Compline is the
  // EVENING ANCHOR (el === "compline") it isn't a separate card at all — it
  // satisfies eveningDone below and complineActive is false — so there's no
  // case where the two should credit each other.
  const complineDone = complineActive && (officeLocal.compline || (!officeUndone.compline && !!todayOffice?.compline));
  // Midday Prayer the same way, from ONLY its own flag: its deck credits
  // neither side, so it can't tick Morning or Evening Prayer, nor they it.
  const noondayDone = noondayActive && (officeLocal.noonday || (!officeUndone.noonday && !!todayOffice?.noonday));
  // Co-Breathe is kept once a sit is completed today (server-tracked).
  const cobreatheDone = cobreatheActive && ((cobreathe?.done ?? false) || (guest && guestBreathKeptToday()));

  // The four core anchors plus whichever optional practices the user added.
  // Evening is an OPT-IN anchor — off by default (evening office pref "none"),
  // so an un-set-up user keeps three dots: morning · contemplation · reflection.
  // The customizer (rule-of-life) sets the evening pref to a level when enabled,
  // which flips this on. While prefs load, treat evening as off (no flash).
  // Each core anchor is part of the rhythm only when the user keeps it:
  // morning/evening prayer when the office pref isn't "none", contemplation
  // when a goal is set, reflection when a source is chosen. While prefs load we
  // fall back to each anchor's SERVER default (morning "devotion", goal 5 min,
  // reflection on, evening off) so the default-on anchors don't pop in once the
  // prefs query lands — only the genuinely-off ones stay hidden.
  const reflectionSource = useEffectiveReflectionSource();
  // Whether an office is part of the rhythm must come from its CHOSEN LEVEL
  // (set by the customizer's setSideLevel), NOT the `morning`/`evening` reminder
  // field — `commit` writes that reminder field to "none" whenever the user
  // declines a reminder, which was hiding the office anchor for anyone who
  // picked the office but no reminder. A real level (anything but "ask"/"none")
  // means the office is in the rhythm; otherwise fall back to the server pref
  // (cross-device + the un-set-up morning-on default).
  // A chosen office level (anything but the "ask"/not-chosen sentinel or null)
  // means the office is in the rhythm. null falls back to the server pref.
  const isActiveLevel = (l: typeof ml) => l != null && l !== "ask";
  // For "is this side part of the rhythm?" use the EXPLICIT level (null unless the
  // user actually chose one) — NOT getSideLevel, whose new-user defaults
  // (morning "intercessions", evening "reflect-sit") are active levels and would
  // force a side on even after the user turned it OFF in the customizer.
  const mlExplicit = getExplicitSideLevel("morning");
  const elExplicit = getExplicitSideLevel("evening");
  // Has the user designed a rule yet? A saved home layout is ONE signal (for a
  // guest, the device-local cached layout their customizer writes) — but the
  // basic /customize page sets an explicit per-side level directly WITHOUT
  // ever saving a home layout, so an explicit level on either side counts too.
  // Without this, turning a side OFF ("ask") via the basic customizer had no
  // effect: customized stayed false, the fallback branch below ignored the
  // explicit "ask" and kept the side on anyway (a stale default masquerading
  // as "the office is still your prayer").
  const customized = !!hl || mlExplicit != null || elExplicit != null;
  // A side a CUSTOMIZED user explicitly set on THIS device is authoritative —
  // "ask" means they turned it off, and that wins even over a stale server pref
  // (e.g. an office-prefs PUT that was dropped). With no explicit local level we
  // fall back to the cross-device server pref (off unless it's a real office).
  // Un-set-up users keep the starter rule (Morning + Evening on by default).
  const morningActive = customized
    ? (mlExplicit != null ? isActiveLevel(mlExplicit) : ((officePrefs?.morning ?? null) != null && officePrefs?.morning !== "none"))
    : (isActiveLevel(ml) || (officePrefs?.morning ?? "devotion") !== "none");
  const eveningActive = customized
    ? (elExplicit != null ? isActiveLevel(elExplicit) : ((officePrefs?.evening ?? null) != null && officePrefs?.evening !== "none"))
    : (isActiveLevel(el) || (officePrefs?.evening ?? "devotion") !== "none");
  // Per-side Contemplative Prayer → the home's Morning / Evening Contemplation
  // cards. A per-side card appears ONLY when the user EXPLICITLY chose
  // Contemplative Prayer on that side in the customizer (which writes the
  // per-side flag). A plain minutes goal with NO per-side pick is NOT a per-side
  // card — it renders as the single "solo silence" goal card below (the same
  // shape guests / logged-out users see), so the two views stay consistent.
  //
  // This deliberately does NOT auto-migrate a bare goal into BOTH per-side cards.
  // That old behavior added a phantom "Morning Contemplation" on login: the
  // per-side flags are device-local (not server-synced), so a signed-in user's
  // fresh session has none set, and the office-prefs GET default goal (5) then
  // flipped both sides on — a card the user never asked for. A goal is a goal;
  // per-side contemplation is only what they picked per side.
  /**
   * WHICH contemplative practice each side keeps — PER SIDE.
   *
   * Owner: "let's separate creation prayer and contemplative prayer." One
   * global flag used to answer this for the whole rule, so a person could
   * keep the breath OR silence but never both, and every attempt to hold both
   * produced the same bug in a new place. The kind lives on the side now (see
   * officePrefs.getSideContemplationKind), falling back to the old global for
   * a rule that predates the key.
   *
   * `contemplationStyle` stays as the AGGREGATE for the surfaces that have no
   * side to ask about (the standalone breath card, /cobreathe's own entry).
   * It reads "cobreathe" when either side keeps the breath — so it can no
   * longer be used to decide what a PARTICULAR side is; use the per-side
   * values for that.
   */
  const morningContemplationKind = getSideContemplationKind("morning");
  const eveningContemplationKind = getSideContemplationKind("evening");
  // "timer" (default) opens the countdown timer; "manual" just marks the sit
  // done on tap — owner: "log method... either timer or manual log."
  const contemplationLogMethod = getContemplationLogMethod();
  const perSideContemplationSet = getSideContemplationExplicit("morning") !== null || getSideContemplationExplicit("evening") !== null;
  // A guest who has NOT explicitly chosen per-side contemplation keeps the ONE
  // silence goal card (their default 5-min sit renders as the aggregate solo
  // card below), NOT two per-side cards. But a guest who DID explicitly pick a
  // per-side anchor — e.g. Breathing Together (the breath) as Morning + Evening in
  // the basic /customize editor, which sets both per-side flags — must get the
  // Morning/Evening Breathing Together cards like any signed-in user. So the guest
  // restriction applies only to the un-chosen fallback branch, not the explicit
  // per-side pick.
  const morningContemplationActive = customized
    ? (perSideContemplationSet ? getSideContemplation("morning") : false)
    : (!guest && getSideLevel("morning") === "reflect-sit");
  const eveningContemplationActive = customized
    ? (perSideContemplationSet ? getSideContemplation("evening") : false)
    : (!guest && getSideLevel("evening") === "reflect-sit");
  // Local day-flag OR the server's cross-device echo — a sit done on another
  // device (which POSTed its contemplationSide) reads done here too.
  /**
   * A side whose practice is a WALK, SACRED LISTENING or VISIO DIVINA is kept
   * when that practice is kept — those have their own done-flags and their own
   * pages; they were never sit-shaped. (The sit and the breath keep the
   * per-side day-flag + the cross-device echo above.)
   */
  const kindKept = (kind: SideContemplationKind): boolean | null =>
    // The raw keeping, NOT the *Done flags — those are gated on *Active (the
    // standing all-day card), and a side that keeps the practice as its own
    // anchor deliberately has no standing card.
    kind === "walk" ? (practiceLocal.walk || serverDone("walk"))
      : kind === "audio" ? (practiceLocal.listening || serverDone("listening"))
        : kind === "visio" ? (practiceLocal.visio || serverDone("visio"))
          // A side that keeps Lectio Divina or Reading as its contemplative
          // practice (owner, 2026-09-04) is done when that practice was.
          : kind === "lectio" ? (practiceLocal.lectio || serverDone("lectio"))
            : kind === "reading" ? (practiceLocal.reading || serverDone("reading"))
              : kind === "rosary" ? (practiceLocal.rosary || serverDone("rosary"))
                : kind === "icons" ? (practiceLocal.icons || serverDone("icons"))
                  // Pray As You Go is kept by being HEARD — the player marks
                  // the reflection read (locally, and on the server through
                  // /api/reflections/read), so that one flag is what this side
                  // reads too rather than a practice-completion of its own.
                  : kind === "payg" ? (hasReadPaygToday() || !!reflRead?.payg)
                    : null;
  const morningContemplationDone = kindKept(morningContemplationKind)
    ?? (contemplationSideDone.morning || sidesToday.morning);
  const eveningContemplationDone = kindKept(eveningContemplationKind)
    ?? (contemplationSideDone.evening || sidesToday.evening);
  // SOLO silence — a daily minutes goal with NO per-side contemplation card on
  // either side. The goal must still be visible somewhere, so it gets its own
  // single "Silence" card with a progress bar (DailyProgressBody) and exactly
  // one dot below. Guests are always in this shape (their per-side flags are
  // forced off above); a signed-in user lands here by setting minutes on the
  // Silence step without checking Contemplative Prayer on a side.
  const soloSilenceActive = contemplationGoalMin > 0 && !morningContemplationActive && !eveningContemplationActive;
  // Aggregate, for the single-silence consumers (splash / widget / prayer-mode /
  // routine-print / TodaysRhythm): active if either side is, or the solo goal
  // is; done when every active side is kept — or, solo, when today's minutes
  // have reached the goal (goal-met semantics — the progress bar stays visible
  // while under goal).
  const silenceActive = morningContemplationActive || eveningContemplationActive || soloSilenceActive;
  const silenceDone = soloSilenceActive
    ? contemplationMin >= contemplationGoalMin
    : (silenceActive
      && (!morningContemplationActive || morningContemplationDone)
      && (!eveningContemplationActive || eveningContemplationDone));
  // Breathing Together (the breath) as the per-side style: the home suppresses the
  // standalone Co-Breathe card (the per-side cards ARE it) but ALSO renders the
  // minutes-goal card alongside (the breath cards never show goal progress).
  // These two mirror those exact render rules so dots/counts match the cards.
  const morningIsCreation = morningContemplationActive && morningContemplationKind === "creation";
  const eveningIsCreation = eveningContemplationActive && eveningContemplationKind === "creation";
  const creationPerSide = morningIsCreation || eveningIsCreation;
  // The aggregate, for consumers with no side in hand. Derived from the sides
  // that are actually ON rather than from the raw flag, so a stale global left
  // over from a practice nobody keeps any more can't speak for the rule.
  const contemplationStyle: "silent" | "cobreathe" = creationPerSide
    ? "cobreathe"
    : ((morningContemplationActive || eveningContemplationActive)
      ? "silent"
      : (getContemplationStyleGlobal() === "creation" ? "cobreathe" : "silent"));
  /**
   * Suppressed only by a per-side SILENT sit — the same rule the edit list,
   * the review screen and the server's describeSpec now all share. The old
   * gate special-cased CREATION and treated every other kind as silence, so
   * the moment a side became Visio Divina (or a walk, or listening) the
   * 60-minute goal lost its card: still named in the customizer's Silence
   * row, invisible on the home, and the day completed without it. A visio
   * side prays with an image; it doesn't keep the silence.
   */
  const silentPerSide = (morningContemplationActive && morningContemplationKind === "silent")
    || (eveningContemplationActive && eveningContemplationKind === "silent");
  const silenceGoalCardActive = contemplationGoalMin > 0 && !silentPerSide;
  // goal > 0 is load-bearing: with no goal this was `0 >= 0` — true from
  // midnight — and /turn-learn-pray's contemplative slot read "kept" before
  // the person had done anything, every day, for anyone without a minutes
  // goal. A card that isn't active can't be done.
  const silenceGoalCardDone = contemplationGoalMin > 0 && contemplationMin >= contemplationGoalMin;
  const cobreatheStandaloneActive = cobreatheActive && !creationPerSide;
  // Each reflection newsletter the user follows is its OWN anchor (card + dot).
  // The selected set is the reflection home-modules that are on; an un-set-up
  // user with no saved layout falls back to the single effective source.
  // ALL SEVEN. Owner: "make sure all reflections are availble in the
  // customizer and they save when a user implements them" — a source missing
  // from this list can be turned on in a layout and still never appear, since
  // this is what turns a saved module into a card with a dot.
  const REFLECT_SOURCES = ["fdd", "cac", "ssje", "vts", "nouwen", "sojo", "grist", "payg", "taizeprayer", "avgepis"] as const;
  const reflectLocalDone: Record<TrackedReflection, boolean> = {
    fdd: hasReadFddToday(), cac: hasReadCacToday(), ssje: hasReadSsjeToday(),
    vts: hasReadVtsToday(), nouwen: hasReadNouwenToday(), sojo: hasReadSojoToday(),
    grist: hasReadGristToday(), payg: hasReadPaygToday(), taizeprayer: hasReadTaizePrayerToday(),
    avgepis: hasReadAvgEpisToday(),
  };
  const reflectDoneFor = (s: TrackedReflection): boolean =>
    reflectLocalDone[s] || !!reflRead?.[s];
  const fromLayout = REFLECT_SOURCES.filter((s) => homeCardActive(hl, s));
  // New-user default rule includes a reflection (Forward Day by Day). When the
  // user has NO saved home layout (un-set-up), fall back to the single effective
  // reflection source — defaults to FDD, or "none" if they turned reflections
  // off. A user who HAS customized their layout keeps exactly the reflection
  // cards they chose there (no auto-add). (Guests: same rule against the local
  // cached layout — the seeded guest rule reaches FDD via this fallback.)
  const reflectFallback: TrackedReflection[] =
    (!hl && reflectionSource !== "none" && (REFLECT_SOURCES as readonly string[]).includes(reflectionSource))
      ? [reflectionSource as TrackedReflection]
      : [];
  const chosenReflections: TrackedReflection[] =
    fromLayout.length > 0 ? [...fromLayout] : reflectFallback;
  // Drop VTS from the selected set when it shouldn't count today, so it
  // neither shows a card nor sits in the rhythm as a permanently-undone
  // anchor. Two independent reasons:
  //   • not entitled — the Dean's Commentary is VTS-follower-only, and a
  //     layout saved while following must stop counting once they unfollow;
  //   • the weekend — VTS only publishes weekdays (isVtsPublishingDay).
  // The card self-hides for both too, but doing it here is what keeps
  // reflectActive/reflectDone honest when VTS is the ONLY chosen source
  // (otherwise the day could never read as complete).
  /**
   * …AND ONLY WHEN THERE IS ACTUALLY A COMMENTARY TODAY.
   *
   * A weekday is not the same as a publishing day. Labor Day 2026-09-07 was a
   * Monday, VTS posted nothing, and the card still sat in the rhythm as a
   * permanently-undone anchor (owner: "today was labor day so there was no
   * update to the deans commentary … in those cases dont have it show up in
   * the routine"). The feed already tells us — resolveToday() compares the
   * newest item's pubDate against the NEW YORK day and returns isToday — the
   * home just wasn't asking.
   *
   * Undecided (still loading, offline, or the request failed) reads as
   * PUBLISHING, exactly as Sojourners does below: hiding a real commentary
   * because a check hasn't answered would be the worse of the two mistakes.
   * The weekday test stays in front of it as the cheap local gate, so no
   * request goes out on a Saturday at all.
   */
  const { data: vtsMeta } = useQuery<{ title: string; url: string; isToday?: boolean }>({
    queryKey: ["/api/vts/today-meta"],
    queryFn: () => apiRequest("GET", "/api/vts/today-meta") as Promise<{ title: string; url: string; isToday?: boolean }>,
    enabled: !guest && entitlements.vts && isVtsPublishingDay() && chosenReflections.includes("vts"),
    staleTime: 30 * 60_000,
  });
  const vtsCountsToday = entitlements.vts && isVtsPublishingDay()
    && (vtsMeta?.isToday !== false || isVtsStillExpected());
  /**
   * …AND SOJOURNERS ONLY WHILE THEY ARE PUBLISHING.
   *
   * Their resolver looks back up to a fortnight for the newest issue that
   * exists, which is right for a holiday and wrong for a publication that has
   * stopped: on 2026-09-06 the newest was 08-31, and the card offered a
   * six-day-old devotion as today's word (owner: "it seems like Sojourners
   * stopped posting, don't show Sojourners until they have new content").
   * The server says whether the newest issue is stale — three weekdays with
   * nothing — and the card stands down until they publish again. Dropped at
   * the same seam as VTS above so the card, the dot and the done-count agree,
   * and the SUBSCRIPTION is untouched: nobody loses a source they chose, it
   * simply returns the day there is something to read.
   */
  const { data: sojoMeta } = useQuery<{ url: string; ymd: string | null; stale?: boolean }>({
    queryKey: ["/api/sojo/today-meta"],
    queryFn: () => apiRequest("GET", "/api/sojo/today-meta") as Promise<{ url: string; ymd: string | null; stale?: boolean }>,
    enabled: !guest && chosenReflections.includes("sojo"),
    staleTime: 30 * 60_000,
  });
  // Undecided (still loading, or the request failed) reads as PUBLISHING —
  // hiding a card because a check hasn't answered would be the same mistake
  // as showing a stale one.
  const sojoCountsToday = sojoMeta?.stale !== true;
  /**
   * …AND THE MONTHLY ONE STANDS DOWN ONCE ITS ISSUE HAS BEEN READ.
   *
   * The Average Episcopalian publishes about once a month (owner, 2026-12-07:
   * "its not daily, you'll have to check for when it is updated"). Every other
   * source here answers "is today's out?"; this one has to answer "is there a
   * NEW one?", because treating a monthly post as a daily reading would put a
   * three-week-old essay on the home screen as today's — the bug Grist shipped
   * with for two years and the one Sojourners' card was pulled for.
   *
   * The server names the issue (its slug) and the device remembers the last
   * slug it finished, so this is an identity check, not a staleness guess. A
   * read counts for the rest of ITS day, so the card is kept and dotted on the
   * day it is read rather than disappearing under the tap. Dropped at the same
   * seam as VTS and Sojourners below, so the card, the dot, reflectActive and
   * the done-count cannot disagree — and the SUBSCRIPTION is untouched: the
   * card simply returns when they publish again.
   */
  const { data: avgEpisMeta } = useQuery<{ url: string; title: string | null; slug: string | null; ymd: string | null }>({
    queryKey: ["/api/avgepis/today-meta"],
    queryFn: () => apiRequest("GET", "/api/avgepis/today-meta") as Promise<{ url: string; title: string | null; slug: string | null; ymd: string | null }>,
    enabled: !guest && chosenReflections.includes("avgepis"),
    staleTime: 30 * 60_000,
  });
  // Undecided (still loading, or the request failed) reads as UNREAD — hiding
  // a card because a check hasn't answered is the same mistake as showing a
  // stale one. avgEpisHasUnread owns that rule.
  const avgEpisCountsToday = avgEpisHasUnread(avgEpisMeta?.slug);
  /**
   * CLOSE THE LOOP. Every surface that records a reflection read works by
   * SOURCE — the home card, the Reflections page, openExternalThenMarkRead —
   * and none of them is handed the issue slug. This is the one place that has
   * both facts, so it pairs them: read today + the server's current slug means
   * that issue is finished, and tomorrow the card stands down until the next
   * one. Without this the stamp would never be written and a monthly card
   * would behave exactly like a daily one.
   */
  const avgEpisReadToday = reflectLocalDone.avgepis || !!reflRead?.avgepis;
  useEffect(() => {
    if (avgEpisReadToday) noteAvgEpisIssueRead(avgEpisMeta?.slug);
  }, [avgEpisReadToday, avgEpisMeta?.slug]);
  /**
   * …and drop a source a SIDE'S ANCHOR already is.
   *
   * Reported: "I turned on Forward Day by Day for morning, but it then had it
   * twice" — a 🌅 "Forward Day by Day · Prayed today" anchor card AND a 📖
   * "Forward Day by Day · Kept today" newsletter card, for one reading. FDD is
   * the one reflection source that can also be an office level, and the
   * newsletter set is read from the home layout, which knows nothing about the
   * anchors. Same rule the standalone Examen card already follows (suppressed
   * when a side's anchor IS the Examen): the anchor owns the practice, so the
   * add-on card stands down. Filtered HERE, at the same seam as the VTS drop,
   * so the card, the dot, reflectActive and the done-count all agree.
   */
  const anchorReflectionSources = new Set(
    (["morning", "evening"] as const)
      // "fdd" is a SENTINEL for "a newsletter is this side's prayer" — WHICH
      // one comes from the side's own reflection pref, so match on the source,
      // never on the level. Matching the level alone would hide the Forward
      // Day by Day card for someone whose anchor actually reads the CAC.
      .filter((sd) => getSideLevel(sd) === "fdd")
      // With no source of its own a reflection side reads the Nouwen devotion
      // (lib/retiredReflections, 2026-09-30) — the same default sideOfficeTitle
      // uses, so the first render before the migration agrees with it.
      .map((sd) => getSideReflectionExplicit(sd) ?? "nouwen"),
  );
  const selectedReflections = (vtsCountsToday
    ? chosenReflections
    : chosenReflections.filter((s) => s !== "vts")
  ).filter((s) => sojoCountsToday || s !== "sojo")
    .filter((s) => avgEpisCountsToday || s !== "avgepis")
    .filter((s) => !anchorReflectionSources.has(s));
  const reflections = selectedReflections.map((s) => ({ source: s, done: reflectDoneFor(s) }));
  const reflectActive = reflections.length > 0;
  // Count contemplation PER SIDE (Morning + Evening Contemplation), matching the
  // two per-side cards the home renders — not the single `silenceActive`
  // aggregate, which under-counted the dots (2 dots for 3 cards). silenceActive/
  // silenceDone stay as aggregates for the splash/widget/what's-next consumers.
  // Declared ABOVE coreFlags because coreFlags now counts them. They used to
  // live ~60 lines below it; reading them from there would be a
  // use-before-declaration evaluated during render — a throw, not a misread.
  const morningExtraLevel = extraModesFor("morning").length > 0 ? getSideExtra("morning") : null;
  const eveningExtraLevel = extraModesFor("evening").length > 0 ? getSideExtra("evening") : null;
  /**
   * …and honour an undo of THIS practice specifically.
   *
   * The extra's ✓ passes onlyMode, which deliberately sets no SIDE tombstone —
   * masking the side would un-do the anchor too. But with no tombstone at all,
   * clearing the local flag left extraSurfaceHit reading the untouched server
   * row, so the card un-ticked and then lit straight back up on the next
   * refetch. undoOfficeToday now stamps a mode-scoped tombstone; this reads it.
   */
  const extraModeUndone = (side: "morning" | "evening"): boolean => {
    const modes = extraModesFor(side);
    return modes.length > 0 && modes.every((m) => isOfficeModeUndoneToday(m));
  };
  const morningExtraDone = officeLocal.morningExtra
    || (!extraModeUndone("morning") && extraSurfaceHit("morning"));
  const eveningExtraDone = officeLocal.eveningExtra
    || (!extraModeUndone("evening") && extraSurfaceHit("evening"));
  const coreFlags = [
    ...(morningActive ? [morningDone] : []),
    // A side's SECOND practice has its own card, so it needs its own dot. It
    // had neither a dot here nor a row in the weekly grid, so the pill counted
    // fewer anchors than the home showed cards — and "the day is kept" could
    // never fire for anyone keeping two practices on a side, because the
    // second one's completion was counted nowhere.
    ...(morningExtraLevel ? [morningExtraDone] : []),
    ...(morningContemplationActive ? [morningContemplationDone] : []),
    // The SOLO Silence goal anchor — one goal card (with a progress bar) when
    // neither side carries a contemplation card (all guests; signed-in users
    // who set only the minutes goal), so it counts exactly one dot here and
    // the dots always match the cards.
    ...(silenceGoalCardActive ? [silenceGoalCardDone] : []),
    // ONE dot for every newsletter together, not one per source. Each
    // newsletter still gets its own card (reflections.map above) — this only
    // changes the daily-progress tally, which used to add a dot per source
    // (three newsletters read as three anchors kept, when the person did one
    // thing: caught up on their reading). Filled only once every chosen
    // source is read today.
    ...(reflectActive ? [reflections.every((r) => r.done)] : []),
    ...(eveningActive ? [eveningDone] : []),
    ...(eveningExtraLevel ? [eveningExtraDone] : []),
    ...(eveningContemplationActive ? [eveningContemplationDone] : []),
  ];
  /**
   * A practice that can ALSO be kept by praying the office (VTS's Chapel).
   *
   * Chapel is sometimes Morning Prayer, and a student without the physical
   * prayer book should be able to pray it here and have it count (owner). The
   * practice's log sheet offers "Open Morning Prayer"; taking that door leaves
   * an intent stamp, and the credit is DERIVED here from that stamp plus the
   * office's own completion — rather than written when the office finishes.
   *
   * Derived, because the office already owns the fact of being prayed (it
   * counts only when its slideshow is finished) and a second stamp could
   * disagree with it. Doing it HERE, above the flags, is what keeps the card,
   * the day's dots and the widget reading one value — the completion-signal
   * invariant this hook exists to hold.
   */
  const customAnchorsWithOfficeCredit = customAnchors.map((a) => (
    !a.done && a.office && hasAnchorOfficeIntentToday(a.id)
      // THE OFFICE'S OWN FLAG, not the side's done-state.
      //
      // morningDone answers "is this person's morning practice complete",
      // which is a different question. VTS's morning is Simple Guided
      // Prayer, so completing SGP would have credited Chapel for an office
      // nobody prayed — and on a side carrying a second practice the reverse
      // also failed, because the side's completion modes exclude the full
      // office there. isOfficeLoggedToday asks the only question this
      // feature is about: was Morning Prayer itself prayed today.
      && isOfficeLoggedToday(a.office)
      ? { ...a, done: true }
      : a
  ));

  const extraFlags = [
    ...(cobreatheStandaloneActive ? [cobreatheDone] : []),
    ...(listeningActive ? [listeningDone] : []),
    ...(readingActive ? [readingDone] : []),
    ...(podcastsActive ? [podcastsDone] : []),
    ...(walkActive ? [walkDone] : []),
    ...(visioActive ? [visioDone] : []),
    ...(iconsActive && !(morningContemplationKind === "icons" || eveningContemplationKind === "icons") ? [iconsDone] : []),
    /**
     * SPIRITUALS, THE ROSARY AND LECTIO COUNT TOO (audit, 2026-09-08).
     *
     * All three draw a home card and — since the pill was completed — a dot,
     * but none of them reached this list, so the day could read as KEPT with
     * one of them still in Next. Someone with the Rosary in their rhythm
     * prayed everything else and watched the routine hand over to the
     * finished-day home while the pill directly above it still showed an
     * unfilled rosary dot. The pill fix did not cause that; it made a
     * long-standing miscount visible.
     *
     * Lectio's card is suppressed when a side's contemplation IS lectio (it is
     * rendered as that side instead), so it counts only in the standalone
     * case — the same gate its card uses.
     */
    ...(spiritualsActive ? [spiritualsDone] : []),
    // Same rule as Lectio below: a side that keeps the Rosary already counts
    // it as that side's practice.
    ...(rosaryActive && !(morningContemplationKind === "rosary" || eveningContemplationKind === "rosary") ? [rosaryDone] : []),
    ...(hagiographyShown ? [hagiographyDone] : []),
    ...(lectioActive && !(morningContemplationKind === "lectio" || eveningContemplationKind === "lectio") ? [lectioDone] : []),
    ...(complineActive ? [complineDone] : []),
    ...(noondayActive ? [noondayDone] : []),
    ...(studyActive ? [studyDone] : []),
    // Only an anchor when there IS a list. The layout check alone counted it
    // for everyone — including guests, whose intentions query never runs — so
    // totalAnchors carried a practice with no card and no dot, doneCount
    // stopped one short forever, and "the day is kept" could never fire. The
    // card and the pill dot already gate on this; the count now agrees.
    // Matches the CARD's own gate (prayerListActiveCard = intentionsTotalCount
    // > 0) so the pill can't count a different number of practices than the
    // home shows. Guests, whose intentions query never runs, stay excluded.
    ...(prayerListCardActive ? [prayerListDone] : []),
    ...(examenActive ? [examenDone] : []),
    /**
     * THE THREE INBOXES COUNT — they draw a card, so they get a dot.
     *
     * They were left out of both flag lists, so the home could report "the
     * day is kept" and play the whole-routine swell with an unread Taizé
     * meditation still sitting in Next, and the widget's dot count disagreed
     * with the home's. Card, dot, pill and widget read one computation; that
     * is the rule these three were quietly outside of.
     *
     * Their `done` is already the right shape: `waiting == null` means either
     * nothing new was published or this one has been read, and neither is a
     * thing the person still owes today. That is what makes an inbox an
     * inbox — an empty one is kept, not skipped.
     */
    // Weekly inbox cards count only on the days they exist (see taizeShown).
    ...(taizeShown ? [taizeDone] : []),
    ...(andrewsShown ? [andrewsDone] : []),
    ...weeklies.filter((w) => w.shown).map((w) => w.done),
    // "Not today" customs drop out entirely — no dot, not counted. Same for a
    // custom scoped to weekdays on a day it isn't kept (anchorOnDay): it draws
    // NO card on that day, so counting it here would add a dot that can never
    // fill and hold `allHabitsDone` false all Saturday — the day could never
    // read as complete.
    ...customAnchorsWithOfficeCredit.filter((a) => !a.skipped && anchorOnDay(a)).map((a) => a.done),
  ];
  const allFlags = [...coreFlags, ...extraFlags];
  const totalAnchors = allFlags.length;
  const doneCount = allFlags.filter(Boolean).length;

  // Have the queries that determine each card's done-state resolved? Until
  // they have, every "*Done" flag reads false, so the cards would all render
  // under "Next" and then visibly jump into "Done" as the data lands. Consumers
  // gate their first paint on this to fade in the settled split instead of
  // animating that reshuffle. (Cached navigations resolve synchronously, so
  // this is true on the first render and the fade just plays once.)
  // Offline, the per-anchor completions query can't load (and may not be cached
  // on a cold boot), so don't let it block the routine from painting — the
  // structure still comes from the persisted office history / prefs / layout.
  // The extras just read "not done yet" until the connection returns.
  // isOnline(), not navigator directly — it also honours the forced offline
  // Admin Tools can set (there is no Airplane Mode on the Simulator).
  const offline = !isOnline();
  // A GUEST has no server queries to settle — the rhythm is device-local, so
  // the first paint is ready immediately.
  /**
   * COLD START OFFLINE MUST STILL PAINT (audit, 2026-09-06).
   *
   * These four had no `|| offline` escape, unlike the inboxes below — so a
   * launch with no connection and no persisted copy of them left `ready` false
   * for ever and the home showed its pulsing skeleton and nothing else. Toggling
   * Airplane Mode with the app already open hid it (the queries had resolved);
   * opening the app cold on a plane did not. The rhythm's own local state — the
   * levels, the layout, the day's flags — is on the device and can be drawn
   * without any of these; what they add is history and server-side completion,
   * which is exactly what a person offline can do without.
   */
  const ready = guest || offline || (
    officeHistory !== undefined &&
    contStats !== undefined &&
    reflRead !== undefined &&
    officePrefs !== undefined &&
    (!anyExtraActive || completions !== undefined || offline) &&
    /**
     * The three inboxes settle before the first paint too.
     *
     * `waitingItem(source, undefined)` returns null, and null reads as done —
     * so an unsettled query painted the card in DONE ("Nothing new since the
     * last one") and then visibly threw it back into Next when the fetch
     * landed. That is the reshuffle `ready` exists to prevent, and now that
     * these count toward the day it would flip "the day is kept" too.
     *
     * `offline` still short-circuits, and the routes answer 204 with a 9s
     * timeout, so a dead upstream costs one wait rather than a blank home.
     */
    (!taizeActive || taizeLatest !== undefined || offline) &&
    (!andrewsActive || andrewsLatest !== undefined || offline) &&
    (!anyWeekly || weeklyLatest !== undefined || offline));

  /**
   * The side's SECOND practice — active when one is stored AND it can be told
   * apart from the anchor. extraModesFor returns nothing for a colliding pair,
   * and a card whose done-state is really the anchor's would be worse than no
   * card, so the two conditions are the same condition.
   */

  return {
    ready,
    morningExtraLevel,
    eveningExtraLevel,
    morningExtraDone,
    eveningExtraDone,
    morningDone,
    reflectDone,
    silenceDone,
    eveningDone,
    eveningActive,
    morningActive,
    silenceActive,
    soloSilenceActive,
    silenceGoalCardActive,
    silenceGoalCardDone,
    cobreatheStandaloneActive,
    morningContemplationActive,
    eveningContemplationActive,
    morningContemplationDone,
    eveningContemplationDone,
    reflectActive,
    reflections,
    examenActive,
    listeningActive,
    readingActive,
    podcastsActive,
    walkActive,
    visioActive,
    taizeActive,
    taizeShown,
    taizeDone,
    taizeWaiting,
    taizeLatest: taizeLatest ?? null,
    andrewsActive,
    andrewsShown,
    andrewsDone,
    andrewsWaiting,
    andrewsLatest: andrewsLatest ?? null,
    weeklies,
    groupReflection,
    complineActive,
    noondayActive,
    studyActive,
    studyToday,
    cobreatheActive,
    prayerListActive,
    prayerListCardActive,
    hagiographyShown,
    hagiographyDone,
    hagiographyUrl,
    hagiographyName,
    examenDone,
    listeningDone,
    readingDone,
    podcastsDone,
    walkDone,
    visioDone,
    iconsActive,
    iconsDone,
    rosaryActive,
    rosaryDone,
    lectioActive,
    lectioDone,
    spiritualsActive,
    spiritualsDone,
    complineDone,
    noondayDone,
    studyDone,
    cobreatheDone,
    prayerListDone,
    intentionsTotalCount,
    intentionsPrayedCount,
    customAnchors: customAnchorsWithOfficeCredit,
    totalAnchors,
    doneCount,
    streak: rhythm?.streak ?? 0,
    last7: rhythm?.last7 ?? 0,
    keptToday: !!rhythm?.keptToday,
    gardenCount: prayerStreak?.gardenPrayedTodayCount ?? 0,
    cobreatheCount: cobreathe?.count ?? 0,
    prayerKind,
    contemplationMin,
    contemplationGoalMin,
    contemplationStyle,
    morningContemplationKind,
    eveningContemplationKind,
    contemplationLogMethod,
    silenceLadder: ladderEnabled && ladderData?.enabled && typeof ladderData.level === "number"
      ? { level: ladderData.level, levelDays: ladderData.levelDays ?? 0, daysToNext: ladderData.daysToNext ?? 0, nextLevel: ladderData.nextLevel ?? ladderData.level, atMax: !!ladderData.atMax }
      : null,
    novenaActive,
    novenaDone,
    novenaReplacesMorning,
    novenaReplacesEvening,
    novena: activeNovena
      ? { novenaId: activeNovena.novenaId, title: activeNovena.title, saint: activeNovena.saint, currentDay: activeNovena.currentDay, displayDayNumber: activeNovena.displayDayNumber, dayCount: activeNovena.dayCount, replacesSlot: activeNovena.replacesSlot, day: activeNovena.day }
      : null,
    readingPlanActive,
    readingPlanDone,
    readingPlanReplacesMorning,
    readingPlanReplacesEvening,
    readingPlan,
  };
}
