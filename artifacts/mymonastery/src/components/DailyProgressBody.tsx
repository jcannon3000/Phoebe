/**
 * DailyProgressBody — the rhythm content of the /daily-progress page: the four
 * (+optional) practice anchors split into "Next" and "Done", plus the streak
 * card. Extracted so it can be reused as the home screen body for beta users
 * (the home becomes the daily-progress view) without duplicating the cards.
 *
 * Page chrome (back link, title, Customize) stays in daily-progress.tsx; this
 * is just the cards + streak.
 */

import { DailyQuizHero, quizLeadsHome } from "@/components/DailyQuizHero";
import { useState, useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { warmedHtml, warmPages } from "@/lib/warmedPages";
import { BeginHere } from "@/components/BeginHere";
import { routineStarted, inheritedRoutine } from "@/lib/routineStart";
import { markHagiographyRead, unmarkHagiographyToday } from "@/lib/cacReadState";
import { Link, useLocation, useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence, type TargetAndTransition, type Transition } from "framer-motion";
import { ReadingBookSheet } from "@/components/ReadingBookSheet";
import { getReadingBook, unlogReadingToday, pullReadingBookFromAccount, READING_BOOK_EVENT } from "@/lib/readingBook";
import { useTranslation } from "react-i18next";
import { getQueryClient, apiRequest } from "@/lib/queryClient";
import { useRhythmState } from "@/hooks/useRhythmState";
import { useEffectiveReflectionSource, getSideLevel, getSideMinutes, getSideCustomName, sideOfficeTitle, extraPracticeTitle, extraOfficeMode, type OfficeLevel, type ReflectionSource } from "@/lib/officePrefs";
import { useOnline, cardAvailableOffline } from "@/lib/offline";
import { daySwapNote } from "@/components/PracticeSwitcher";
import { rowIdToCardKeys } from "@/lib/routineOrder";
import { recordPracticeOpen, sortCardsByLearnedOrder, dayGroupFor, isMorningAnchor } from "@/lib/practiceOrderLearning";
import { hasReadReflectionToday, reflectionDwellMsToday, reflectionSourceUrl, reflectionInAppRoute, CAC_TODAY_URL, markCacRead, FDD_TODAY_URL, markFddRead, SSJE_TODAY_URL, markSsjeRead, VTS_TODAY_URL, markVtsRead, markNouwenRead, markSojoRead, markGristRead, markAvgEpisRead, markPaygRead, markTaizePrayerRead, markReflectionRead, markCustomPrayed, unmarkCustomPrayed, unlogReflectionToday, type TrackedReflection } from "@/lib/cacReadState";
import { openExternal, openExternalThenMarkRead } from "@/lib/openExternal";
import { openWeeklyIssue } from "@/lib/weeklies";
import { markInboxRead, unmarkInboxRead } from "@/lib/taizeInbox";
import { markCustomDoneToday, setCustomNotToday, unmarkCustomDoneToday, markAnchorOfficeIntent, logReadingToday, getReadingToday, getReadingTotal, readingUnitLabel, getCustomAnchors, getCustomDoneDays, anchorOnDay, getPracticeSlot, isSlotOpen, isSlotPast, slotOpensLabel, EVENING_OPEN_HOUR, CUSTOM_ANCHORS_EVENT, CUSTOM_DONE_EVENT, type CustomSlot, type ReadingConfig , curatedPromptFor } from "@/lib/customAnchors";
import { markPracticeDoneToday, unmarkPracticeDoneToday, setPracticeNotToday, hasPracticeDoneToday, type OptionalPractice } from "@/lib/practiceCompletion";
import { useVisioToday } from "@/hooks/useVisioToday";
import { undoOfficeToday } from "@/lib/officeManualLog";
import { anchorPracticeFor } from "@/lib/anchorPractices";
import { markContemplationSideDone } from "@/lib/contemplationSideDone";
import { readRecentCompletion, clearRecentCompletion } from "@/lib/recentCompletion";
import { logCelebrationEvent } from "@/lib/celebrationDebugLog";
import { swellHaptic } from "@/lib/swellHaptic";
import { playRoutineCompleteSwell } from "@/lib/amenFeedback";
import { isNativeShell } from "@/lib/isNativeShell";
import { consumeQuietHandoff, handoffSwell } from "@/lib/handoffQuiet";
import { CtaArrow } from "@/components/CtaArrow";
import { isFirstOpen } from "@/lib/firstOpen";
import { shouldShowFirstOpenOnboarding, isFirstOpenOnboardingActive, FIRST_OPEN_ONBOARDING_CLOSED_EVENT } from "@/lib/firstOpenOnboarding";
import { SilenceLadderCard } from "@/components/SilenceLadderCard";
import { useAuth } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";
import { usePrayerListEnabled } from "@/hooks/usePrayerRequests";
import { useGroupFeatures } from "@/hooks/useGroupFeatures";
import { waitingLabel, markTaizeRead, markAndrewsRead } from "@/lib/taizeInbox";
import { usePreviousIssues, usePreviousIssuesFor } from "@/hooks/usePreviousIssues";
import { feastQuizAction } from "@/lib/saintsCourse";

/** The card's emoji per source — the same ones the Reflections menu uses, so
 *  a reflection looks like itself wherever it appears. */
export const REFLECTION_EMOJI: Record<TrackedReflection, string> = {
  cac: "🌵", fdd: "📔", ssje: "✍🏽", vts: "🦩", nouwen: "😊", sojo: "🕊️", grist: "🌎", avgepis: "⛪",
  // Heard, not read — the headphones say so on every surface it appears on.
  payg: "🙇🏽",
  // The hill of Taizé at dawn — no cross; 🕯️ is already the weekly Taizé
  // meditation and Contemplation.
  taizeprayer: "🌄",
};

export const PUBLICATION_NAME: Record<Exclude<ReflectionSource, "none">, string> = {
  fdd: "Forward Day by Day",
  ssje: "Brother, Give Us a Word",
  cac: "Daily Meditation from the CAC",
  vts: "VTS Dean's Commentary",
  // "Daily Devotion" in the ROUTINE (owner, 2026-09-30: "Lets call the Henri
  // Nouwen Devotion when it shows up in the routine 'Daily Devotion'"). The
  // pickers where you CHOOSE a newsletter still say "Nouwen Daily Devotion", so
  // you can tell whose it is before you take it.
  nouwen: "Daily Devotion",
  sojo: "Sojourners — Verse and Voice",
  grist: "Grist Climate News",
  avgepis: "The Average Episcopalian",
  payg: "Pray As You Go Daily",
  taizeprayer: "Daily Prayer from Taizé",
};

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', system-ui, sans-serif";
// The most minutes a single contemplation SESSION should default to. The daily
// minutes goal (which can be 60+) is a whole-day accumulation target, never a
// per-sit length — so any card that launches the timer with a pre-filled length
// clamps to this. Users can still choose longer explicitly in the timer.
const SESSION_SIT_CAP = 20;
// Shared card outline — matches the home "+" FAB ring (dashboard.tsx), so every
// home card reads with the same soft sage edge rather than per-practice tints.
const CARD_BORDER = "rgba(200,212,192,0.30)";
/**
 * 1.5px, NOT 1px. The cards sit at fractional offsets (the text line-heights
 * above them never sum to whole pixels — measured tops of 498.713, 565.041,
 * 631.369px), and a 1px line that starts on a half pixel is painted as two
 * half-strength rows, invisible at 35%. Which cards suffer depends on their
 * exact offset, so the same home showed some borders and not others, and
 * "it came in right then got messed up" as the enter animation's composited
 * (pixel-snapped) layer was dropped. A compositing hint did not help: WebKit
 * carries the sub-pixel offset into the layer's paint. A 1.5px line always
 * covers whole device rows whichever fraction it starts on — at 2× three
 * rows, at 3× four or five — so it reads the same on every card, on every
 * screen, before and after the animation. Owner, 2026-09-10, after four
 * screenshots and three recordings: "this is a widespread issue".
 */
// 2px since 2026-09-11 (owner: "still slightly inconsistent on mobile … just a
// little more"): six device rows at 3× instead of four-and-a-half, so a
// half-pixel start changes the line by a sixth rather than a fifth. Opacity
// eased from 0.35 to 0.30 so the weight on screen stays what it was.
const CARD_BORDER_PX = "1.5px"; // owner 2026-09-11: "1.5 not 2px"; the frost inset stays 2px so the blur never reaches the stroke

// Subtle per-card lightness ramp for the routine card stack: a touch lighter at
// the top, easing a touch darker toward the bottom (tint 0 → 1). Stays in the
// frosted-green family; tint 0.4 ≈ the prior flat fill, so a lone card is
// unchanged. Keeps the frosted blur (applied separately by the card).
function cardTintBg(tint: number): string {
  const t = Math.max(0, Math.min(1, tint));
  const r = Math.round(26 - 16 * t);
  const g = Math.round(52 - 24 * t);
  const b = Math.round(36 - 18 * t);
  const a = (0.27 + 0.09 * t).toFixed(3);
  return `rgba(${r},${g},${b},${a})`;
}

// Weekly-grid row fill: ONE Phoebe-green family, stepping lightness across rows
// so each practice reads as a distinct SHADE of green (lighter at top → deeper
// toward the bottom). Returned at low opacity by the caller so the frosted leaf
// backdrop bleeds through and varies each bar's brightness organically.
function weeklyRowGreen(i: number, n: number): string {
  const t = n <= 1 ? 0.5 : i / (n - 1);
  const hue = 145, sat = 0.44, light = 0.58 - 0.28 * t;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const hp = hue / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else { r = c; b = x; }
  const m = light - c / 2;
  const to = (v: number) => Math.round((v + m) * 255);
  return `${to(r)},${to(g)},${to(b)}`;
}

// Practice-card palette: a calm, LOW-CHROMA cool ramp that walks the hue from
// the Phoebe forest green through teal/blue to a muted violet across the day's
// cards, by order. Every hue is cool, so it stays in harmony with the dark green
// ground; saturation eases DOWN toward purple, so the violet end reads as a
// whisper rather than a pop (saturated purple/teal is what made the cards shout).
// Returns an "r,g,b" string (the format the cards' rgba() helpers expect).
// Exported so other home surfaces (e.g. the Prayer List carousel) can shade
// their cards along the SAME green→violet ramp and read as one family.
/**
 * Unlog helpers for the server-backed cards (owner: every home card unlogs
 * by its ✓). Each one is practiceCompletion's unmark pattern: server DELETE
 * (with one retry) + a synchronous purge of THIS device's query cache — done
 * flags read `local || cachedServer`, and a stale cache held cards in Done
 * after the write landed (the iOS report that exposed the class).
 */
function unlogBreathToday(): void {
  const day = new Date().toLocaleDateString("en-CA");
  const del = () => apiRequest("DELETE", "/api/breath/today", { day });
  del().catch(() => { setTimeout(() => { del().catch(() => { /* offline */ }); }, 3000); });
  try {
    const qc = getQueryClient();
    qc?.setQueriesData({ queryKey: ["/api/breath/today"] }, (old: unknown) => {
      const o = old as { done?: boolean } | undefined;
      return o && typeof o === "object" ? { ...o, done: false } : old;
    });
    void qc?.invalidateQueries({ queryKey: ["/api/breath/today"] });
  } catch { /* non-fatal */ }
}
function unlogNovenaToday(): void {
  const localDate = new Date().toLocaleDateString("en-CA");
  const post = () => apiRequest("POST", "/api/me/novena/uncomplete", { localDate });
  post().catch(() => { setTimeout(() => { post().catch(() => { /* offline */ }); }, 3000); });
  try {
    const qc = getQueryClient();
    qc?.setQueriesData({ queryKey: ["/api/me/novena"] }, (old: unknown) => {
      const o = old as { lastCompletedLocalDate?: string | null } | undefined;
      if (!o || typeof o !== "object") return old;
      return { ...o, lastCompletedLocalDate: null };
    });
    void qc?.invalidateQueries({ queryKey: ["/api/me/novena"] });
  } catch { /* non-fatal */ }
}
/** Takes back TODAY's reading-plan day, stepping currentDay back with it, so
 *  the card's ✓ unlogs like every other card. The optimistic write clears
 *  lastCompletedLocalDate on the cached /api/me/plans rows rather than the
 *  single object the novena query holds — this endpoint returns an ARRAY, and
 *  spreading a stale object over it would blank the card. */
function unlogReadingPlanToday(planId: number): void {
  const localDate = new Date().toLocaleDateString("en-CA");
  const post = () => apiRequest("POST", `/api/me/plans/${planId}/uncomplete`, { localDate });
  post().catch(() => { setTimeout(() => { post().catch(() => { /* offline */ }); }, 3000); });
  try {
    const qc = getQueryClient();
    qc?.setQueriesData({ queryKey: ["/api/me/plans"] }, (old: unknown) => {
      const o = old as { active?: Array<{ planId?: number; lastCompletedLocalDate?: string | null }> } | undefined;
      if (!o || typeof o !== "object" || !Array.isArray(o.active)) return old;
      return {
        ...o,
        active: o.active.map((p) => (p.planId === planId ? { ...p, lastCompletedLocalDate: null } : p)),
      };
    });
    void qc?.invalidateQueries({ queryKey: ["/api/me/plans"] });
  } catch { /* non-fatal */ }
}

export function rhythmGradientRgb(i: number, n: number): string {
  const t = n <= 1 ? 0 : i / (n - 1);
  // A calm MONOCHROME green ramp — one held hue, easing from a lighter green to a
  // darker green across the day's cards, so the set reads as one family that
  // rests naturally on the dark forest background. No teal/violet drift.
  const hue = 146;                      // Phoebe forest green, held constant
  const sat = 0.36 - 0.08 * t;          // chroma eases gently toward the darker end
  const light = 0.50 - 0.26 * t;        // a notch DARKER overall: muted sage (top) → deep forest (bottom), low card-to-card variance
  // HSL → RGB.
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const hp = hue / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0, g = 0, b = 0;
  if (hp < 1) { r = c; g = x; }
  else if (hp < 2) { r = x; g = c; }
  else if (hp < 3) { g = c; b = x; }
  else if (hp < 4) { g = x; b = c; }
  else if (hp < 5) { r = x; b = c; }
  else { r = c; b = x; }
  const m = light - c / 2;
  const to = (v: number) => Math.round((v + m) * 255);
  return `${to(r)},${to(g)},${to(b)}`;
}

// A card subtitle that cycles between a few values, fading the old one DOWN and
// out and the new one UP and in (a gentle vertical crossfade) — never a hard
// switch. It's ONE truncating <p> animated with opacity + a tiny translateY:
// transforms don't affect layout, so the text can never grow wider/taller than
// its column and the card's pill never moves (the bug the plain swap fixed).
function CardSubtitleCycle({ values, className, style }: { values: string[]; className?: string; style?: CSSProperties }) {
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    if (values.length <= 1) return;
    let swap: ReturnType<typeof setTimeout> | undefined;
    const t = setInterval(() => {
      setShown(false); // fade the current value down and out…
      swap = setTimeout(() => {
        setIdx((i) => (i + 1) % values.length); // …swap while hidden…
        setShown(true); // …then fade the next value up and in.
      }, 260);
    }, 5000);
    return () => { clearInterval(t); if (swap) clearTimeout(swap); };
  }, [values.length]);
  const current = values[idx % values.length] ?? "";
  return (
    <p
      className={className}
      style={{
        overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        opacity: shown ? 1 : 0,
        // Pure crossfade — no vertical movement.
        transition: "opacity 0.26s ease",
        ...style,
      }}
    >
      {current}
    </p>
  );
}

// Streak card — the unified days-of-prayer run, with a dot for each of the last
// 14 days (filled = kept, ringed = today), plus the "others in your gardens"
// rail. Same /api/me/prayer-days the rhythm hook reads (React Query dedupes).
function StreakCard() {
  const { t } = useTranslation();
  const tz = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; }
  })();
  const { data } = useQuery<{ days: Array<{ ymd: string; kept: boolean }>; streak: number; last7: number; keptToday: boolean }>({
    queryKey: ["/api/me/prayer-days", tz],
    queryFn: () => apiRequest("GET", `/api/me/prayer-days?tz=${encodeURIComponent(tz)}`),
    staleTime: 60_000,
  });
  const { data: gardenWeek } = useQuery<{ count: number; people: Array<{ id: number; name: string | null; avatarUrl: string | null }> }>({
    queryKey: ["/api/me/garden-week"],
    queryFn: () => apiRequest("GET", "/api/me/garden-week"),
    staleTime: 5 * 60_000,
  });
  const gardenWeekCount = gardenWeek?.count ?? 0;
  const gardenFaces = (gardenWeek?.people ?? []).slice(0, 6);
  const gardenOverflow = Math.max(0, gardenWeekCount - gardenFaces.length);
  // (The 30-day commitment band, its day-30 review moment, and the shared
  // rhythm-party "with Sarah & Marcus" band are removed per owner — choosing a
  // rhythm just sets it; the card is the plain streak again.)
  // Guard the SHAPE, not just presence: a well-formed-but-partial 200 (shape
  // drift, a captive-portal HTML body that happened to parse, `{}`) would leave
  // `days` undefined and `days.map` below would throw — and because this card
  // renders on the home, that throw takes the WHOLE home to the error boundary.
  if (!data || !Array.isArray(data.days)) return null;
  const { days } = data;
  const streak = typeof data.streak === "number" ? data.streak : 0;
  const last7 = typeof data.last7 === "number" ? data.last7 : 0;
  const GREEN = "46,107,64";
  const GREEN_BRIGHT = "110,180,130";

  return (
    <div
      className="relative flex rounded-2xl overflow-hidden mt-6"
      style={{ background: "rgba(22,46,32, 0.330)", backdropFilter: "blur(11.34px)", WebkitBackdropFilter: "blur(11.34px)", border: `1px solid rgba(${GREEN},0.26)` }}
    >
      <div className="w-1 flex-shrink-0" style={{ background: `rgba(${GREEN_BRIGHT},0.7)` }} />
      <div className="flex-1 px-4 py-4">
        <div className="flex items-center gap-3">
          <span className="text-2xl flex-shrink-0">🔥</span>
          <p className="flex-1 min-w-0 leading-none" style={{ color: WARM, fontFamily: FONT, fontSize: 26, fontWeight: 700 }}>
            {streak}
            <span className="text-[13px] font-semibold ml-2" style={{ color: SAGE }}>
              {t("rhythm.streak_unit", { count: streak, defaultValue: streak === 1 ? "day rhythm" : "day rhythm" })}
            </span>
          </p>
          <p className="text-[12px] text-right flex-shrink-0" style={{ color: SAGE, fontFamily: FONT }}>
            {t("rhythm.last7_line", { last7, defaultValue: `Kept ${last7} of the last 7 days` })}
          </p>
        </div>
        <div className="flex items-center gap-1.5 mt-3.5">
          {days.map((d, i) => {
            const isToday = i === days.length - 1;
            return (
              <span
                key={d.ymd}
                title={d.ymd}
                className="flex-1 rounded-full"
                style={{
                  height: 8,
                  maxWidth: 22,
                  background: d.kept ? `rgba(${GREEN_BRIGHT},0.85)` : "rgba(143,175,150,0.16)",
                  border: isToday ? "1.5px solid rgba(240,237,230,0.75)" : "1px solid transparent",
                }}
              />
            );
          })}
        </div>
        <p className="text-[10.5px] mt-1.5" style={{ color: "rgba(143,175,150,0.5)", fontFamily: FONT }}>
          {t("rhythm.last14_label", { defaultValue: "Last 14 days" })}
        </p>
        {gardenWeekCount > 0 && (
          <div className="mt-3 pt-3 flex items-center gap-2.5" style={{ borderTop: "1px solid rgba(46,107,64,0.18)" }}>
            {gardenFaces.length > 0 && (
              <div className="flex items-center -space-x-2 flex-shrink-0">
                {gardenFaces.map((p) => (
                  p.avatarUrl ? (
                    <img key={p.id} src={p.avatarUrl} alt={p.name ?? ""} className="w-6 h-6 rounded-full object-cover" style={{ border: "1.5px solid #0C1F12" }} />
                  ) : (
                    <div key={p.id} className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-semibold" style={{ background: "#1A4A2E", color: "#A8C5A0", border: "1.5px solid #0C1F12" }}>
                      {(p.name ?? "?").trim().split(/\s+/).slice(0, 2).map((s) => s[0] ?? "").join("").toUpperCase().slice(0, 2) || "?"}
                    </div>
                  )
                ))}
                {gardenOverflow > 0 && (
                  <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-semibold" style={{ background: "rgba(46,107,64,0.35)", color: "#C8D4C0", border: "1.5px solid #0C1F12" }}>
                    +{gardenOverflow}
                  </div>
                )}
              </div>
            )}
            {/* Faces only — the "N others have prayed" count line is gone
                (owner: no prayed-count copy anywhere in the app). */}
            <p className="text-[12px]" style={{ color: SAGE, fontFamily: FONT, fontStyle: "italic" }}>
              {t("rhythm.garden_week_faces", { defaultValue: "Praying alongside you" })}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}


// One home-style practice card: a colored left accent bar, the practice, and
// its state today (a "kept" check or a CTA to begin).
export function PracticeCard({
  href, emoji, title, blurb, blurbCycle, cta, done, rgb, later, laterLabel, progress, alwaysShowProgress, hero, eyebrow, onClick, ctaOnly, onOpen, doneCta, pulse, pulseOnLoad = true, tint = 0.4, blurDelay, celebrate, onCheckClick, glintTitle, secondaryCta, onSecondary,
}: {
  /**
   * OPTIONAL. A card with neither `href` nor `onClick` is inert by design —
   * an inbox card with nothing waiting has nowhere to go, and giving it a
   * publisher's URL as a placeholder made wouter pushState a cross-origin
   * value and throw. Rendered as a plain div in that case.
   */
  href?: string; emoji: string; title: string; blurb: string; cta: string; done: boolean; rgb: string;
  /** Small uppercase label ABOVE the title in the hero layout — mirrors the
   *  office hero's "Book of Common Prayer" eyebrow. Hero-only; ignored on the
   *  compact row. */
  eyebrow?: string;
  /** Position in the routine card stack (0 = top/lightest → 1 = bottom/darkest),
   *  driving the subtle card-background lightness ramp. */
  tint?: number;
  later?: boolean; laterLabel?: string;
  progress?: { current: number; goal: number };
  /** Keep the progress bar visible even once the card is DONE — for a
   *  goal that spans the whole practice (a novena's day count), not just
   *  today (contemplation minutes), where the bar going away on completion
   *  would hide real information ("day 3 of 9") rather than just noise. */
  alwaysShowProgress?: boolean;
  /** When a DONE card should still invite action (e.g. contemplation can keep
   *  going past its goal), this CTA replaces the plain ✓ and the card stays
   *  tappable to `href`/`onClick`. */
  doneCta?: string;
  /** When set, the card runs this instead of navigating to `href` — e.g. the
   *  CAC reflection opens the meditation directly in the in-app browser. */
  onClick?: () => void;
  /** With `onClick`: only the CTA pill runs it — the card body is inert.
   *  Owner ("tapping the chapel card goes to done, it should just be on the
   *  cta"): for a card whose click LOGS rather than navigates, the whole
   *  body as a tap target logs on stray taps. */
  ctaOnly?: boolean;
  /** A SECOND action beside the main CTA — a quieter outlined pill. Added for
   *  the National Cathedral sermon, which can be read or heard (owner: "create
   *  a listen button"), where one CTA cannot say both. Shown only while the
   *  card is not done and not waiting, so it never sits next to a ✓. */
  secondaryCta?: string;
  onSecondary?: () => void;
  /** Fired when the card is OPENED, by either path — this is what teaches the
   *  home the order someone actually prays in (lib/practiceOrderLearning). */
  onOpen?: () => void;
  /** When set (and not done), the subtitle cross-fades between these values
   *  instead of showing the static blurb. */
  blurbCycle?: string[];
  /** Render the larger "what's next" hero layout — big emoji + title and a
   *  prominent CTA button. Used for the first card under Next. */
  hero?: boolean;
  /** Pulse the border color (like a today's-event card) to draw the eye to the
   *  next thing to do. The caller decides when (with its own guards). */
  pulse?: boolean;
  /** Gate the one-shot outline load-pulse so it only runs after the splash has
   *  faded (the cascade shouldn't fire behind the splash). */
  pulseOnLoad?: boolean;
  /** When set, the frosted backdrop blur RAMPS IN (0 → full) starting at this
   *  delay (seconds) — the card's cascade landing time — instead of the static
   *  blur that WebKit otherwise repaints for every card at once after the
   *  cascade settles. Each card's blur then arrives gradually as it lands. */
  blurDelay?: number;
  /** Play the just-completed moment on THIS card: the action pill drops away
   *  and a ✓ rises in its place (hero: the CTA button becomes "Completed"),
   *  and the border pulses to say "this one is done and on its way to Done".
   *  The card is rendered with done=true; this only drives the transition. */
  celebrate?: boolean;
  /** When set, a DONE card's plain ✓ (not the doneCta pill — that one stays
   *  tappable to keep going) becomes its own tap target: stops the click from
   *  reaching the card's own href/onClick and calls this instead, so tapping
   *  the check anywhere else on the card still opens the practice as normal. */
  onCheckClick?: () => void;
  /** One glint across the title, half a second after the card lands — only the
   *  Dean's Commentary card asks for it (owner, 2026-09-14: "do a glint on the
   *  deans comentary title when it loads"). index.css .title-glint. */
  glintTitle?: boolean;
}) {
  const waiting = !!later && !done;
  // Hold the pre-completion pill for a beat so the swap is something the user
  // SEES, rather than the card already wearing its ✓ when the home paints.
  const [celebrated, setCelebrated] = useState(!celebrate);
  useEffect(() => {
    if (!celebrate) { setCelebrated(true); return; }
    setCelebrated(false);
    const id = window.setTimeout(() => setCelebrated(true), 420);
    return () => window.clearTimeout(id);
  }, [celebrate]);
  // While celebrating and still showing the old pill, render the card as if it
  // weren't done yet — that's the state we're animating OUT of.
  const showPreDone = !!celebrate && !celebrated;
  // A progress bar (contemplation minutes, a novena's day count) used to just
  // PAINT at its final value on mount — a practice finishes on its own page,
  // so by the time the walk back to home renders this card, the fill is
  // already sitting there full with nothing to see. Reuse the SAME
  // showPreDone/celebrated beat the checkmark swap uses: render at 0% while
  // the pre-completion pill is still showing, then — the instant it flips to
  // the ✓ (i.e. once the user is actually looking at the home screen) — jump
  // to the true value, and the bar's existing `transition: width 0.3s`
  // animates the fill sweeping in right then, not before.
  const progressFillPct = (p: { current: number; goal: number }) =>
    showPreDone ? 0 : Math.min(100, Math.round((p.current / p.goal) * 100));
  // (`blurDelay` is still accepted so callers need no change; the blur no
  // longer animates — see `frost` below for why.)
  /**
   * THE BORDER IS DRAWN ON A BOX THAT CARRIES NOTHING ELSE.
   *
   * Owner, 2026-09-10, two screenshots (TestFlight and Safari): "some borders
   * are missing", "look at the top of the Morning Prayer card", "it's a glitch
   * in how it loads". The card's 1px border, its backdrop blur, its rounded
   * overflow clip and the -webkit-mask that hides Safari's blur seam all sat
   * on ONE element — and on WebKit a masked, blurred, rounded box repaints its
   * own antialiased edge as the blur layer is resampled, so the hairline
   * border came out drawn for part of an edge and gone for the rest, differing
   * card to card and load to load. Animating the blur in (0 → 11px on a
   * per-card delay) made every load a different roll.
   *
   * So: the OUTER box owns the border and the rounded clip and nothing else;
   * an INNER layer (`frost` below, z-index -1 inside an isolated outer) owns
   * the tint, the blur and the seam mask. The mask can only ever clip the
   * frost, never the border. The blur is static — the cascade still fades and
   * rises each card in; it just no longer re-rasterises a filter under a
   * border while doing it.
   */
  /**
   * SECOND PASS, from the phone's own pixels (owner's recording, the same
   * evening). The border was never absent — it is a 1px line at 35% and it
   * only reads where something dark sits behind it. Moving the TINT into the
   * frost left the outer box transparent, so the border composited over the
   * raw photograph and vanished wherever a bright fern lay behind it: "still
   * having issues with top borders". So the tint lives on the OUTER box again
   * (a background extends under its own border), and the frost carries only
   * the blur and the seam mask.
   *
   * And the blur RAMPS IN again — "there is a new animation part", "a light
   * accent blur that wasn't there before": with the blur present from the
   * first frame of a card's fade-in, the card glowed in instead of landing
   * and then frosting. The ramp is safe here because this layer has no
   * border to clip; that was the whole point of the split.
   */
  /**
   * THIRD PASS — THE ACTUAL CAUSE, from frames of the owner's recording at
   * full size: after landing, a card kept its corner arcs and lost the whole
   * straight top edge — the topmost pixel row of the box. The cards sit at
   * FRACTIONAL positions (tops measured at 498.713, 565.041, 631.369px; rows
   * are 59.133px tall — the text line-heights above never add up to whole
   * pixels), so a 1px line lands across two device rows at half strength
   * each, and at 35% that is invisible. While a card animates in it is
   * composited, and WebKit snaps composited layers to whole device pixels —
   * so the border was crisp "when it came in" — then the layer is dropped
   * and the box is painted at its true fractional offset: "then it gets out
   * of whack". Which cards suffer depends on their exact offset, which is
   * why it differed by card, by screen and by build.
   *
   * A compositing hint (will-change: transform) was tried and did NOT snap
   * the border — WebKit keeps the sub-pixel offset when painting into the
   * layer (measured at device resolution in the Simulator: Lectio's top edge
   * still at half strength). The fix is the line's thickness: see
   * CARD_BORDER_PX.
   */
  /**
   * STATIC BLUR (owner, 2026-09-10 late: "it does this top glow flash that
   * was never in there before"). A backdrop blur ramping from 0 to 11px
   * samples the bright card and button just above this one and, for the
   * 0.7s of the ramp, brightens the frost's top rows into a glow that then
   * fades — a flash along the top edge of every card as it lands. The card
   * still fades and rises in (enterUp); its frost is simply already frosted.
   * `blurDelay` is still accepted so callers need no change.
   */
  const frostRamp = { style: { backdropFilter: "blur(11.34px)", WebkitBackdropFilter: "blur(11.34px)" } } as const;
  const frost = (
    <motion.div
      aria-hidden
      {...frostRamp}
      style={{
        // INSET 1px, NOT 0 (owner, 2026-09-10, watching the Simulator: "the
        // hero doesn't have a bottom, Lectio doesn't have top or bottom … it's
        // almost like the card background is overflowing and is too large").
        // Exactly that. This frost is its own compositing layer, and WebKit
        // rounds a layer's bounds OUTWARD to whole device pixels; at a
        // fractional offset it grows by up to a device pixel and paints over
        // the border on whichever edge it crosses. Inset by a pixel it can
        // never reach the border however it rounds. The unfrosted 1px ring
        // inside the border sits under the tint and is invisible.
        position: "absolute", inset: 2, zIndex: -1, pointerEvents: "none", borderRadius: "inherit",
        WebkitMaskImage: "-webkit-radial-gradient(white, black)",
        ...("style" in frostRamp ? frostRamp.style : {}),
      }}
    />
  );
  /**
   * THE STROKE, PAINTED ABOVE THE FROST (owner, 2026-09-11, from a recording:
   * the cards "come in right but then settling in get messed up … make sure
   * the border stroke is above the background, the background is overlaying
   * it"). Exactly so: the frost is its own compositing layer at z -1, which
   * paints ABOVE the box's own border, and once the entrance transform ends
   * the layer re-rasterises at a fractional page offset and its rounded-out
   * bounds cover part of the stroke (frames at 3.68s vs 4.71s: a full band,
   * then half of one). A border painted by the box can never win that, so
   * the visible stroke is this overlay at z 1 — plain, uncomposited, always
   * on top of the frost. The box keeps a TRANSPARENT border of the same
   * width (layout unchanged) with background-clip: padding-box so the tint
   * ends at the ring, and the ring's radius matches the padding box's.
   */
  /**
   * FOURTH PASS — THE RING LIVES OUTSIDE THE CLIP (owner, 2026-09-11, from a
   * recording measured at device resolution: "the hero boarder is still
   * getting messed up after it settles"). Frame by frame, the hero's stroke
   * is four device rows wide while the entrance is running and ONE row the
   * instant it lands — bottom four rows to two — while every ordinary card
   * below it keeps its four. Sides stay four throughout. A uniform border
   * cannot render four rows on the left and one on the top unless something
   * takes the rest away, and the rows that lose it read as plain background,
   * not as a half-strength line: the ring is not thinned, it is ERASED.
   *
   * Both candidates for erasing it lived inside the card: the rounded
   * `overflow: hidden` clip, whose boundary the ring sat exactly on, and the
   * frost's compositing layer. So the ring moved OUT — it is now a sibling
   * painted over the clipped box, at the card's BORDER box (hence the plain
   * 1.5rem radius, not the inner one), where no clip of the card's and no
   * layer of the frost's can reach it. Nothing inside the card draws over it
   * any more; there is no z-order race left to lose.
   */
  const ringOverlay = (animate: TargetAndTransition, transition: Transition) => (
    <motion.div
      aria-hidden
      style={{
        position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none",
        borderRadius: "1.5rem", border: `${CARD_BORDER_PX} solid ${CARD_BORDER}`,
        // Its own layer for life. A composited backdrop-filter (the frost) can
        // out-paint a plain sibling whatever the z-order says — that is how the
        // stroke got buried the LAST time. A contentless ring costs one layer
        // and can never change what the frost samples: the frost reads what is
        // painted BELOW it, and the ring is above.
        willChange: "opacity",
      }}
      animate={animate}
      transition={transition}
    />
  );
  // Cycle the subtitle whenever a cycle is supplied — including on a DONE card
  // (so the reflection keeps flipping its publication name ↔ today's title even
  // after it's read). Cards that shouldn't cycle when done simply pass no cycle.
  const useCycle = !!blurbCycle && blurbCycle.length > 1;

  // Hero layout — a bigger, more prominent card for the next anchor, whatever
  // practice it happens to be.
  if (hero) {
    // The CTA spans the FULL width of the card (matching the width of the cards
    // below), sitting under the title rather than as a right-aligned pill.
    const heroCta = waiting ? (
      <div className="mt-4 w-full text-center rounded-full text-[14px] font-medium py-3" style={{ background: "transparent", color: "rgba(182,210,188,0.5)", border: "1px solid rgba(143,175,150,0.22)", fontFamily: FONT }}>
        {laterLabel}
      </div>
    ) : celebrate ? (
      // Just completed: the CTA drops away and "Completed ✓" rises in its
      // place. mode="wait" so the old label is gone before the new one lands —
      // a fade DOWN then UP, not a cross-dissolve.
      <div className="mt-4 relative" style={{ height: 48 }}>
        <AnimatePresence mode="wait" initial={false}>
          {showPreDone ? (
            <motion.div
              key="hero-cta"
              initial={{ opacity: 1, y: 0 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: "easeIn" }}
              className="absolute inset-0 w-full text-center rounded-full text-[15px] font-semibold flex items-center justify-center"
              style={{ background: `rgba(${rgb},0.85)`, color: WARM, fontFamily: FONT }}
            >
              {cta}<CtaArrow className="ml-1" />
            </motion.div>
          ) : (
            <motion.div
              key="hero-done"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
              className="absolute inset-0 w-full text-center rounded-full text-[15px] font-semibold flex items-center justify-center gap-2"
              style={{ background: `rgba(${rgb},0.28)`, color: WARM, border: `1px solid rgba(${rgb},0.55)`, fontFamily: FONT }}
            >
              <span aria-hidden>✓</span>Completed
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    ) : (
      <div
        role={ctaOnly && onClick ? "button" : undefined}
        tabIndex={ctaOnly && onClick ? 0 : undefined}
        onClick={ctaOnly && onClick ? (e) => { e.preventDefault(); e.stopPropagation(); onOpen?.(); onClick(); } : undefined}
        onKeyDown={ctaOnly && onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onClick(); } } : undefined}
        className="mt-4 w-full text-center rounded-full text-[15px] font-semibold py-3" style={{ background: `rgba(${rgb},0.85)`, color: WARM, fontFamily: FONT, cursor: ctaOnly && onClick ? "pointer" : undefined }}>
        {cta}<CtaArrow className="ml-1" />
      </div>
    );
    const heroRow = (
      // The ring is a SIBLING of the clipped card, never a child of it (see
      // ringOverlay). Press and hover live on this wrapper so the card and its
      // ring move as one.
      // `opacity` for a Later card lives on the WRAPPER, not on the card:
      // the ring is outside the card now, so dimming the card alone would leave
      // a full-strength outline around a faded card.
      <div className={`relative ${waiting ? "" : "transition-opacity hover:opacity-95 active:scale-[0.99]"}`} style={{ opacity: waiting ? 0.8 : 1 }}>
        <motion.div
          className="relative flex rounded-3xl overflow-hidden"
          style={{ background: cardTintBg(tint), backgroundClip: "padding-box", border: `${CARD_BORDER_PX} solid transparent`, isolation: "isolate" }}
        >
          {frost}
          <div className="w-1.5 flex-shrink-0" style={{ background: `rgba(${rgb},${waiting ? 0.4 : 0.72})` }} />
          <div className="flex-1 px-5 py-5">
            {/* Emoji sits to the RIGHT of the title, never as a leading icon
                column (owner). */}
            <div className="flex items-start gap-3.5">
              <div className="flex-1 min-w-0 overflow-hidden">
                {eyebrow ? (
                  <p
                    className="text-[11px] font-semibold uppercase tracking-widest truncate"
                    style={{ color: "rgba(143,175,150,0.55)", margin: 0, marginBottom: 4, fontFamily: FONT }}
                  >
                    {eyebrow}
                  </p>
                ) : null}
                <p className="text-[22px] font-bold leading-tight" style={{ color: WARM, fontFamily: FONT }}>
                  {title}{emoji ? <span className="ml-2" aria-hidden>{emoji}</span> : null}
                </p>
                {useCycle
                  ? <CardSubtitleCycle values={blurbCycle!} className="text-[13.5px] mt-1 leading-snug" style={{ color: SAGE }} />
                  : <p className="text-[13.5px] mt-1 leading-snug" style={{ color: SAGE }}>{blurb}</p>}
              </div>
            </div>
            {progress && progress.goal > 0 && (!done || alwaysShowProgress) && (
              <div className="mt-3.5 rounded-full overflow-hidden" style={{ height: 5, background: "rgba(143,175,150,0.16)" }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${progressFillPct(progress)}%`, background: `rgba(${rgb},0.85)`, transition: "width 0.3s" }}
                />
              </div>
            )}
            {heroCta}
          </div>
        </motion.div>
        {ringOverlay(
          celebrate ? { borderColor: [CARD_BORDER, `rgba(${rgb},0.95)`, CARD_BORDER] } : { borderColor: CARD_BORDER },
          celebrate ? { borderColor: { duration: 1.25, repeat: Infinity, ease: "easeInOut" } } : { borderColor: { duration: 0.3 } },
        )}
      </div>
    );
    if (waiting) return heroRow;
    // ctaOnly: the CTA above carries the handler; the body stays inert.
    if (onClick && ctaOnly) return <div className="block w-full">{heroRow}</div>;
    // A plain div (not a native <button>) for the onClick path — buttons
    // establish their own layout and don't let the flex middle shrink, which
    // shoved the pill off the right edge. role/tabIndex keep it accessible.
    if (onClick) return (
      <div role="button" tabIndex={0} onClick={onClick}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } }}
        className="block w-full cursor-pointer">{heroRow}</div>
    );
    if (href) return <Link href={href} className="block">{heroRow}</Link>;
    return <div className="block w-full">{heroRow}</div>;
  }

  // Just-completed compact card: the action pill fades DOWN and out, then the
  // ✓ rises up into its slot. The slot itself shrinks from the CTA's width
  // down to the ✓'s natural (much narrower) width as part of the swap —
  // giving the check a fixed wide box made it look like an oversized blank
  // pill instead of the same small ✓ the DONE state uses elsewhere.
  const pill = celebrate ? (
    <motion.span
      className="flex-shrink-0 relative inline-block overflow-hidden"
      style={{ height: 28 }}
      animate={{ width: showPreDone ? 84 : 32 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
    >
      <AnimatePresence mode="wait" initial={false}>
        {showPreDone ? (
          <motion.span
            key="cta"
            initial={{ opacity: 1, y: 0 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 9 }}
            transition={{ duration: 0.2, ease: "easeIn" }}
            className="absolute inset-0 rounded-full text-[12px] font-semibold flex items-center justify-center whitespace-nowrap"
            style={{ background: `rgba(${rgb},0.85)`, color: WARM }}
          >
            {cta}<CtaArrow className="ml-0.5" />
          </motion.span>
        ) : (
          <motion.span
            key="check"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }}
            transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
            className="absolute inset-0 rounded-full text-[12px] font-semibold flex items-center justify-center"
            style={{ background: `rgba(${rgb},0.18)`, color: "rgba(240,237,230,0.85)", border: `1px solid rgba(${rgb},0.45)` }}
          >✓</motion.span>
        )}
      </AnimatePresence>
    </motion.span>
  ) : done ? (
    doneCta ? (
      // Done, but still invites more (e.g. keep sitting past the contemplation
      // goal). A "✓ Sit again →" pill — the card stays tappable to its href.
      <span
        className="flex-shrink-0 inline-flex items-center gap-1 rounded-full text-[12px] font-semibold px-3.5 py-1.5 text-center"
        style={{ background: `rgba(${rgb},0.85)`, color: WARM }}
      >
        <span aria-hidden style={{ opacity: 0.85 }}>✓</span> {doneCta}<CtaArrow />
      </span>
    ) : (
      <span
        role={onCheckClick ? "button" : undefined}
        tabIndex={onCheckClick ? 0 : undefined}
        onClick={onCheckClick ? (e) => { e.preventDefault(); e.stopPropagation(); onCheckClick(); } : undefined}
        onKeyDown={onCheckClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onCheckClick(); } } : undefined}
        className="flex-shrink-0 rounded-full text-[12px] font-semibold px-3.5 py-1.5"
        style={{ background: `rgba(${rgb},0.18)`, color: "rgba(240,237,230,0.85)", border: `1px solid rgba(${rgb},0.45)`, cursor: onCheckClick ? "pointer" : undefined }}
      >✓</span>
    )
  ) : waiting ? (
    <span
      className="flex-shrink-0 rounded-full text-[12px] font-medium px-3.5 py-1.5 text-center"
      style={{ minWidth: 84, background: "transparent", color: "rgba(182,210,188,0.5)", border: "1px solid rgba(143,175,150,0.22)" }}
    >{laterLabel}</span>
  ) : (
    <span className="flex-shrink-0 inline-flex items-center gap-1.5">
      {secondaryCta && onSecondary ? (
        <span
          role="button"
          tabIndex={0}
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); onSecondary(); }}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onSecondary(); } }}
          className="flex-shrink-0 rounded-full text-[12px] font-semibold px-3 py-1.5 text-center"
          style={{ background: "transparent", color: "rgba(240,237,230,0.85)", border: `1px solid rgba(${rgb},0.5)`, cursor: "pointer" }}
        >{secondaryCta}</span>
      ) : null}
      <span
        role={ctaOnly && onClick ? "button" : undefined}
        tabIndex={ctaOnly && onClick ? 0 : undefined}
        onClick={ctaOnly && onClick ? (e) => { e.preventDefault(); e.stopPropagation(); onOpen?.(); onClick(); } : undefined}
        onKeyDown={ctaOnly && onClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); onClick(); } } : undefined}
        className="flex-shrink-0 rounded-full text-[12px] font-semibold px-3.5 py-1.5 text-center"
        style={{ minWidth: 84, background: `rgba(${rgb},0.85)`, color: WARM, cursor: ctaOnly && onClick ? "pointer" : undefined }}
      >
        {cta}<CtaArrow />
      </span>
    </span>
  );

  const restBorder = CARD_BORDER;
  const showProgressBar = !!progress && progress.goal > 0 && (!done || !!alwaysShowProgress);
  const row = (
    // The ring is a SIBLING of the clipped card (see ringOverlay); press and
    // hover live on this wrapper so card and ring move together.
    // Later-card dimming rides the wrapper so the ring fades with the card.
    <div className={`relative ${waiting ? "" : "transition-opacity hover:opacity-90 active:scale-[0.99]"}`} style={{ opacity: waiting ? 0.72 : 1 }}>
      <motion.div
        className="relative flex rounded-3xl overflow-hidden"
        // A 1px LAYOUT border, not CARD_BORDER_PX. The visible stroke is the
        // ring overlay (1.5px, drawn outside this box's clip); this border is
        // transparent and only spaces the tint. But a 1.5px border is rounded
        // to whole device pixels at layout time (4 of them on a 3× screen,
        // 1.333px), which put the fraction straight back into every card's
        // height — measured: card-to-card steps of 226–229 device px where
        // 228 was due. 1px is whole at every density; the tint now runs 0.5px
        // under the inside of the ring, which reads as the same stroke.
        style={{
          background: cardTintBg(tint), backgroundClip: "padding-box", border: "1px solid transparent", isolation: "isolate",
          // ONE HEIGHT, SET — not arrived at (owner, 2026-09-14: "unless it has
          // a progress bar, all cards should be the same height, and have the
          // same vertical padding … this shouldnt be so complicated"). 1px
          // border + 14px padding + a 37px row + 14px padding + 1px border.
          ...(showProgressBar ? {} : { height: 67 }),
        }}
      >
        {frost}
        <div className="w-1 flex-shrink-0" style={{ background: `rgba(${rgb},${waiting ? 0.4 : 0.7})` }} />
        <div className="flex-1 min-w-0 px-4 py-3.5">
          {/* ONE ROW HEIGHT (owner, 2026-09-12: "make sure the cards are the same
              height unless they have a progress bar under or hero"). The row's
              natural height is the two text lines — title (an 18px line) + 2px
              + subtitle (a 17px line) — and both truncate, so nothing grows
              past it; this floor keeps a card WITHOUT a subtitle, or one whose
              pill is the tallest thing in it, from coming up short. The progress
              bar below still adds to the cards that carry one.

              IN WHOLE PIXELS (owner, 2026-09-14: "it makes the cards be un
              even"). The lines were 14.5 × 1.25 = 18.125px and 12 × 1.375 =
              16.5px, so a card stood 67.625px tall and every card below the
              first began at a different fraction of a device pixel. Each card's
              frost and ring is its own compositing layer and each rounded its
              own way — measured at rest on the Simulator: identical cards 194 to
              198 device px tall with gaps of 27 to 31. At 18 + 2 + 17 a card is
              67px (with the box's 1px layout border — see below) and card-to-card
              is 75px, a whole number of device pixels at 2× and 3×, so every
              card lands on the same fraction and rounds the same way. */}
          <div className="flex items-center gap-3" style={{ minHeight: 37 }}>
            {/* Compact rows keep the emoji as a LEADING icon on the left (owner)
                — only the HERO layout moves it to the right of the title. */}
            {emoji ? (
              <span className="text-[15px] leading-none flex-shrink-0" aria-hidden>{emoji}</span>
            ) : null}
            <div className="flex-1 min-w-0 overflow-hidden">
              <p className="text-[14.5px] font-semibold leading-[18px] truncate" style={{ color: WARM, fontFamily: FONT }}>
                {/* blurDelay is the card's cascade delay + 0.25s and the fade
                    takes 0.55s, so +0.8s is half a second after it lands. */}
                <span
                  className={glintTitle ? "title-glint" : undefined}
                  style={glintTitle ? { animationDelay: `${(blurDelay ?? 0.25) + 0.8}s` } : undefined}
                >
                  {title}
                </span>
              </p>
              {useCycle
                ? <CardSubtitleCycle values={blurbCycle!} className="text-[12px] mt-0.5 leading-[17px] truncate" style={{ color: SAGE }} />
                : blurb ? <p className="text-[12px] mt-0.5 leading-[17px] truncate" style={{ color: SAGE }}>{blurb}</p> : null}
            </div>
            {pill}
          </div>
          {/* Progress bar spans the full width below the row — so "Begin" sits
              above it rather than beside it. Hidden once the card is DONE (a full
              bar under a ✓ is just noise). */}
          {showProgressBar && progress && (
            <div className="mt-3 rounded-full overflow-hidden" style={{ height: 4, background: "rgba(143,175,150,0.16)" }}>
              <div
                className="h-full rounded-full"
                style={{ width: `${progressFillPct(progress)}%`, background: `rgba(${rgb},0.85)`, transition: "width 0.3s" }}
              />
            </div>
          )}
        </div>
      </motion.div>
      {ringOverlay(
        // A just-completed card gets a BRIGHTER, quicker border pulse than the
        // ordinary "next up" pulse — it's saying "this one is done", and it
        // rides along as the card moves from Next down into Done. When neither
        // is on, the stroke is told its rest colour explicitly, so a pulse
        // that stops mid-cycle lands rather than freezing wherever it was.
        celebrate
          ? { borderColor: [restBorder, `rgba(${rgb},0.95)`, restBorder] }
          : pulse
            ? { borderColor: [restBorder, `rgba(${rgb},0.55)`, restBorder] }
            : { borderColor: restBorder },
        celebrate
          ? { borderColor: { duration: 1.25, repeat: Infinity, ease: "easeInOut" } }
          : pulse
            ? { borderColor: { duration: 2.2, repeat: Infinity, ease: "easeInOut" } }
            : { borderColor: { duration: 0.3 } },
      )}
    </div>
  );

  // A "Later" card is intentionally inert (e.g. Evening before 3 PM). Mark it
  // so it doesn't read as a tappable card that silently does nothing — a
  // not-allowed cursor on desktop and aria-disabled for assistive tech.
  if (waiting) return (
    <div aria-disabled="true" title={laterLabel ? `${title} — ${laterLabel.toLowerCase()}` : undefined} style={{ cursor: "not-allowed" }}>
      {row}
    </div>
  );
  // ctaOnly: the pill carries the handler; the body stays inert.
  if (onClick && ctaOnly) return <div className="block w-full">{row}</div>;
  // Plain div (not a native <button>) so the flex middle can shrink and the
  // pill stays put; role/tabIndex/keydown keep it accessible.
  if (onClick) return (
    <div role="button" tabIndex={0} onClick={() => { onOpen?.(); onClick(); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen?.(); onClick(); } }}
      className="block w-full cursor-pointer">{row}</div>
  );
  if (href) return <Link href={href} className="block" onClick={() => onOpen?.()}>{row}</Link>;
  // Nothing to open. The row still renders — its ✓ / undo affordances are
  // wired independently — it simply isn't a link.
  return <div className="block w-full">{row}</div>;
}

// Built-in OptionalPractices whose card reuses LogSheet via a sentinel
// logAnchorId (not a real custom anchor) — see the "walk" comment further
// down for why. One entry per sentinel; title is a function since it needs
// the caller's `t`.
const SENTINEL_PRACTICES: Partial<Record<string, { title: (t: (k: string, o?: Record<string, unknown>) => string) => string; emoji: string }>> = {
  walk: { title: (t) => t("rhythm.card_walk", { defaultValue: "Contemplative Walk" }), emoji: "🚶🏽" },
};

export function DailyProgressBody({ showStreak = true, showDone, renderOfficeHero, leadCard, maxUpcoming, onRemainingCount, mountTag = "unlabeled" }: { showStreak?: boolean; showDone?: boolean; renderOfficeHero?: (side: "morning" | "evening") => ReactNode; leadCard?: ReactNode; maxUpcoming?: number; onRemainingCount?: (count: number) => void; /** Diagnostic only — see lib/celebrationDebugLog.ts. Identifies which of dashboard.tsx's mutually-exclusive render branches mounted this instance. */ mountTag?: string }) {
  const { t } = useTranslation();
  const [, navigate] = useLocation();
  // Offline → the routine splits into what the phone can do and what it
  // can't (the third section below). lib/offline is the one registry.
  const online = useOnline();
  // Today's Visio artwork, so its card can name the image. Called here at the
  // top with the other hooks — never after an early return (this repo's
  // recurring crash class).
  const visioToday = useVisioToday();
  // The reading book, re-read whenever its sheet closes so the card's page
  // number and bar move the moment a page is logged.
  const [readingSheetOpen, setReadingSheetOpen] = useState(false);
  /**
   * ?log=reading OPENS THE SHEET — the only way in from outside the home, since
   * the log is a popup rather than a page. Read once, act, strip, exactly as
   * the dashboard handles its ?readings=<side> hand-off. The iOS widget's
   * Reading deep link and the Available Offline row both point here; they used
   * to point at /reading-log, which redirects to /dashboard, so the tap landed
   * on the home with no sheet and nothing logged (audit, 2026-09-16).
   */
  // KEYED ON THE QUERY, not on mount. A mount-only effect misses the case that
  // matters: the app is already on /dashboard and the deep link only changes
  // the query, so nothing remounts and the sheet never opens — measured on the
  // simulator, where the param also sat un-stripped in the URL. The widget
  // lands exactly that way (native-shell pushes the deep link after the app has
  // mounted at "/"), and so does the Available Offline row. useSearch re-renders
  // on a query change with the path unchanged; the dashboard's own ?readings=
  // hand-off is mount-only and gets away with it because it always arrives from
  // another route.
  const search = useSearch();
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.get("log") !== "reading") return;
      setReadingSheetOpen(true);
      // Stripped so a reload, or a Back to here, doesn't reopen the sheet. The
      // re-run this triggers returns at the check above.
      u.searchParams.delete("log");
      window.history.replaceState({}, "", u.pathname + (u.search ? u.search : ""));
    } catch { /* ignore */ }
  }, [search]);
  const [readingBook, setReadingBook] = useState(() => getReadingBook());
  /** Bumped when the routine begins, so this body swaps to the real rhythm. */
  const [, setStartTick] = useState(0);
  /**
   * THE BOOK FOLLOWS THE ACCOUNT (owner, 2026-09-19: "and save a users
   * progress"). Local-first as it always was — this only asks the account
   * whether it holds a newer copy, and pushes ours when it does not. A guest
   * gets a 401 and keeps their device's copy, which is the whole point of
   * local-first. Also listens, so logging a page anywhere redraws the card.
   */
  useEffect(() => {
    let alive = true;
    void pullReadingBookFromAccount().then((changed) => { if (alive && changed) setReadingBook(getReadingBook()); });
    const onChanged = () => setReadingBook(getReadingBook());
    window.addEventListener(READING_BOOK_EVENT, onChanged);
    return () => { alive = false; window.removeEventListener(READING_BOOK_EVENT, onChanged); };
  }, []);
  // ── The just-completed moment ────────────────────────────────────────────
  // Coming back from a practice, the card is already Done in state — so
  // without this it would simply be sitting in the Done list, with nothing to
  // watch. Instead: PIN it in Next wearing its old action pill, swap that pill
  // for a ✓, hold a beat, then let it drop into Done while the list closes up.
  // Read once at mount and consumed immediately, so the moment plays exactly
  // once per completion and never replays on a later visit.
  // Diagnostic-only instance id — see lib/celebrationDebugLog.ts. Lets the
  // log distinguish two DailyProgressBody mounts (e.g. a remount when
  // allHabitsDone flips) firing close together, even under the same tag.
  const instanceIdRef = useRef(Math.random().toString(36).slice(2, 8));
  const [celebrateKey] = useState<string | null>(() => {
    // readRecentCompletion's own default (60s) is sized for an in-app
    // office close, not a reflection — CAC/FDD/SSJE mark themselves read
    // the INSTANT the card is tapped (before the external site even opens,
    // see the `mark()` call below), so the stamp's clock starts ticking
    // before the person has read a word. A real newsletter read easily
    // runs several minutes; at 60s the stamp had always expired by the time
    // they walked back, so the card just appeared already in Done with no
    // moment to see — which is what was reported. 20 minutes comfortably
    // covers a slow read while still expiring long before a LATER, unrelated
    // visit could accidentally replay it.
    const recent = readRecentCompletion(20 * 60_000);
    if (recent) clearRecentCompletion();
    // Owner: "make sure there is only one time animation for each
    // completion, again sometimes it will do it twice." Log every mount's
    // consume attempt so a repeat can be diagnosed from the trail instead
    // of guessed at — see lib/celebrationDebugLog.ts.
    logCelebrationEvent({
      instanceId: instanceIdRef.current,
      mountTag,
      stampFound: !!recent,
      stampKey: recent?.key ?? null,
      stampAgeMs: recent ? Date.now() - recent.at : null,
      celebrating: !!recent,
    });
    return recent?.key ?? null;
  });
  // Phase 1: pinned in Next (pill → ✓). Phase 2: released into Done.
  const [pinnedInNext, setPinnedInNext] = useState<boolean>(!!celebrateKey);
  // The border keeps pulsing for a while AFTER it lands in Done, so the eye can
  // follow the card across the move.
  const [celebrating, setCelebrating] = useState<boolean>(!!celebrateKey);
  useEffect(() => {
    if (!celebrateKey) return;
    const release = window.setTimeout(() => setPinnedInNext(false), 2000);
    const stop = window.setTimeout(() => setCelebrating(false), 5000);
    return () => { window.clearTimeout(release); window.clearTimeout(stop); };
  }, [celebrateKey]);
  const { ready, morningDone, reflectDone, eveningDone, eveningActive, morningActive, silenceActive, morningContemplationActive, eveningContemplationActive, morningContemplationDone, eveningContemplationDone, reflectActive, reflections, prayerKind, contemplationMin, contemplationGoalMin, contemplationStyle, morningContemplationKind, eveningContemplationKind, contemplationLogMethod, examenActive, listeningActive, readingActive, podcastsActive, walkActive, cobreatheActive, visioActive, spiritualsActive, spiritualsDone, taizeActive, taizeShown, taizeDone, taizeWaiting, taizeLatest, andrewsActive, andrewsShown, andrewsDone, andrewsWaiting, andrewsLatest, weeklies, groupReflection, examenDone, listeningDone, readingDone, podcastsDone, walkDone, visioDone, iconsActive, iconsDone, rosaryActive, rosaryDone, lectioActive, lectioDone, cobreatheDone, customAnchors, novenaActive, novenaDone, novenaReplacesMorning, novenaReplacesEvening, novena, readingPlanActive, readingPlanDone, readingPlanReplacesMorning, readingPlanReplacesEvening, readingPlan, complineActive, complineDone, noondayActive, noondayDone, studyActive, studyDone, studyToday, prayerListDone, prayerListCardActive, hagiographyShown, hagiographyDone, hagiographyUrl, hagiographyName, intentionsTotalCount, intentionsPrayedCount, morningExtraLevel, eveningExtraLevel, morningExtraDone, eveningExtraDone } = useRhythmState();
  // On the common (fast, cached) path `ready` flips true well under a beat, so
  // we stay silent rather than flash a skeleton nobody needed. But the
  // rhythm queries this waits on carry NO offline/timeout fallback for a
  // signed-in user (unlike most of this app's other gates), and the persisted
  // query cache is deliberately busted once a day (a new localDayBuster) — so
  // the FIRST home load of the day, on a slow connection, could leave this
  // whole section returning null (nothing at all) for many seconds, reading
  // as broken rather than loading. Show a real skeleton once `ready` has
  // actually taken a moment, so a slow load is visibly "still coming" instead
  // of silently absent.
  const [showLoadSkeleton, setShowLoadSkeleton] = useState(false);
  useEffect(() => {
    if (ready) { setShowLoadSkeleton(false); return; }
    const id = window.setTimeout(() => setShowLoadSkeleton(true), 700);
    return () => window.clearTimeout(id);
  }, [ready]);
  const { user } = useAuth();
  // PUBLIC no-login version: a guest's rhythm is device-local — signed out OR
  // the anonymous device user (which exists only for push). The per-side
  // contemplation cards give way to ONE "Silence" goal card with a live
  // progress bar (useRhythmState already turns the per-side flags off and
  // returns the guest goal/minutes as contemplationGoalMin/contemplationMin),
  // and past noon an un-prayed morning office parks under "Tomorrow".
  const guest = isDeviceLocalGuest(user);
  const prayerListSurfaced = usePrayerListEnabled();
  const { hasPrayerGroup } = useGroupFeatures();
  const hour = new Date().getHours();
  /**
   * Minutes since midnight — the evening HERO needs a half hour, and `hour`
   * can't express one. Owner: "the evening anchor should not have a hero
   * until 4:30pm."
   *
   * Deliberately NOT a change to EVENING_OPEN_HOUR, which is a whole-hour
   * constant governing when the evening SLOT opens (and is read by
   * contemplationSideDone and the slot helpers besides). Moving that would
   * push every evening surface half an hour later to fix the one that leads.
   */
  const minutesNow = (() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); })();
  const EVENING_HERO_AFTER = EVENING_OPEN_HOUR * 60 + 30;
  // The evening side cards' "Later" state before the slot opens (4 PM). Spread
  // into the card; `later` is what renders the faded, inert pill.
  const eveningLater = hour < EVENING_OPEN_HOUR
    ? { later: true, laterLabel: t("rhythm.later", { defaultValue: "Later" }) }
    : { later: false };
  /**
   * A tick that lands ON the boundary, so 4:30 actually happens.
   *
   * `minutesNow` is a plain render-time read: a home screen left open at 4:29
   * would not sprout the evening hero at 4:30 until something else caused a
   * re-render. Usually a refetch-on-focus covered it, which is to say it
   * worked when you happened to look away and back — not a mechanism.
   *
   * One timer, armed only when the crossing is still ahead, firing once. Not
   * an interval: the rest of the day it would be a wake-up for nothing.
   */
  const [, forceClockTick] = useState(0);
  useEffect(() => {
    if (minutesNow >= EVENING_HERO_AFTER) return;
    const msUntil = (EVENING_HERO_AFTER - minutesNow) * 60_000 - new Date().getSeconds() * 1000;
    const t = window.setTimeout(() => forceClockTick((n) => n + 1), Math.max(1000, msUntil));
    return () => window.clearTimeout(t);
  }, [minutesNow, EVENING_HERO_AFTER]);
  // The custom-practice "Log" popup — which anchor's popup is open (by id).
  const [logAnchorId, setLogAnchorId] = useState<string | null>(null);
  // Tapping the ✓ on an already-Done card opens this instead of navigating —
  // Unlog puts it back in Next, Cancel just closes. Only cards that carry an
  // onUnlog handler (see the card builders above) are checkmark-tappable;
  // everything else keeps the plain "check goes nowhere, card body navigates"
  // behavior it always had.
  const [unlogTarget, setUnlogTarget] = useState<{ title: string; emoji: string; onUnlog: () => void } | null>(null);
  const kept = t("rhythm.kept", { defaultValue: "Kept today" });
  const prayed = t("rhythm.prayed", { defaultValue: "Prayed today" });
  const reflectionSource = useEffectiveReflectionSource();
  const reflectionSubtitle =
    reflectionSource && reflectionSource !== "none"
      ? PUBLICATION_NAME[reflectionSource]
      : t("rhythm.blurb_reflect", { defaultValue: "A few minutes with the day's word" });
  // Today's CAC meditation title (scraped) — so the reflection card can flip
  // between "CAC Daily Meditation" and the day's title.
  const { data: cacMeta } = useQuery<{ title?: string }>({
    queryKey: ["/api/cac/today-meta"],
    queryFn: () => apiRequest("GET", "/api/cac/today-meta"),
    staleTime: 60 * 60_000,
    enabled: reflectionSource === "cac",
  });
  const cacTitle = (cacMeta?.title ?? "").trim();
  // Same idea for today's VTS Dean's Commentary title.
  const { data: vtsMeta } = useQuery<{ title?: string; isToday?: boolean }>({
    queryKey: ["/api/vts/today-meta"],
    queryFn: () => apiRequest("GET", "/api/vts/today-meta"),
    staleTime: 60 * 60_000,
    // Gated on a VTS CARD being rendered — not on VTS being the single
    // "effective" reflection source. `reflections` is the SET the reader
    // follows (one card each); reflectionSource is a precedence-resolved
    // SINGLE source. Someone following CAC and VTS gets two cards while
    // reflectionSource resolves to just one of them, so gating on it left
    // the VTS card's own metadata unfetched — and the waiting-for-update
    // state below silently dead — for exactly the readers who have more
    // than one reflection.
    enabled: reflections.some((r) => r.source === "vts"),
  });
  const vtsTitle = (vtsMeta?.title ?? "").trim();
  /**
   * TODAY'S PRAY AS YOU GO SESSION, for the card's second line (owner,
   * 2026-09-17: "the titles of the podcasts are the date and then the title of
   * the episode, have the title of the episode be the second line of the
   * routine card"). Their feed titles every episode "Friday 18 September 2026
   * - Journey with Jesus", so the date is dropped and the name kept.
   *
   * Gated on a card being rendered, like the VTS fetch above. The day is sent
   * because their sessions are stamped for the day they are FOR, and the next
   * day's is up the evening before.
   */
  const { data: paygMeta } = useQuery<{ title?: string | null }>({
    queryKey: ["/api/podcast/pray-as-you-go/today", "card"],
    queryFn: () => apiRequest("GET", `/api/podcast/pray-as-you-go/today?date=${new Date().toLocaleDateString("en-CA")}`),
    staleTime: 60 * 60_000,
    enabled: reflections.some((r) => r.source === "payg"),
  });
  const paygTitle = (() => {
    const raw = (paygMeta?.title ?? "").trim();
    // "<weekday> <d Month yyyy> - <name>" → the name. Any other shape is kept
    // whole rather than guessed at.
    const m = /^[A-Za-z]+\s+\d{1,2}\s+[A-Za-z]+\s+\d{4}\s*[-–—]\s*(.+)$/.exec(raw);
    return (m?.[1] ?? raw).trim();
  })();
  /**
   * VTS posts the Dean's Commentary on WEEKDAY mornings, not always by the
   * time an early riser opens Phoebe. Owner: "if the Dean's commentary has
   * not been updated yet, and it's a weekday, put it in later faded, and
   * second line being waiting for update." Without this the card showed
   * yesterday's (or Friday's, on a Monday) title looking exactly like a
   * fresh one — no way to tell "today's is up" from "that's still stale."
   * `isToday` comes from the server comparing the feed's own pubDate against
   * today in VTS's timezone (routes/vts.ts) — not the reader's device clock,
   * which could disagree with when VTS actually considers "today" to start.
   */
  const vtsWeekday = (() => { const d = new Date().getDay(); return d >= 1 && d <= 5; })();
  const vtsWaitingForUpdate = reflections.some((r) => r.source === "vts") && vtsWeekday && vtsMeta?.isToday === false;
  // What you put on for today's Audio Divina — shown as the card's second line
  // once it's done (e.g. the album/track), in place of the generic "kept".
  const { data: listeningLogData } = useQuery<{ entries: Array<{ day: string; what: string }> }>({
    queryKey: ["/api/listening"],
    queryFn: () => apiRequest("GET", "/api/listening"),
    staleTime: 60_000,
    enabled: listeningActive,
  });
  // What you put on for today's Audio Divina (song / album / artist) — shown as
  // the card's second line once it's done. A day can hold several sittings, so
  // list them all, de-duped and in log order.
  const listeningWhat = listeningActive
    ? Array.from(new Set(
        (listeningLogData?.entries ?? [])
          .filter((e) => e.day === new Date().toLocaleDateString("en-CA"))
          .map((e) => (e.what ?? "").trim())
          .filter(Boolean),
      )).join(" · ")
    : "";
  // Office/devotion subtitle leads with the descriptive line, then flips
  // between the two things you carry in.
  // The subtitle has to follow the LEVEL the same way officeTitle does. When a
  // side is set to the Examen or Guided Prayer, "…with the office" is simply
  // wrong — that side isn't an office at all.
  const officeBlurbFor = (side: "morning" | "evening"): string => {
    const lvl = getSideLevel(side);
    if (lvl === "examen") return t("rhythm.blurb_examen", { defaultValue: "Review the day with God" });
    if (lvl === "guided-prayer") return t("rhythm.blurb_guided_prayer", { defaultValue: "Three Minutes to Start Your Day" });
    if (lvl === "reflect-sit") return t("rhythm.blurb_contemplation", { defaultValue: "Loving God in silence" });
    if (lvl === "psalms") return t("rhythm.blurb_psalms", { defaultValue: "Today's appointed psalms" });
    // Matches sideOfficeTitle's own "readings" case — without it the card read
    // "Mark the day's end with the office", describing an office the person
    // isn't praying.
    if (lvl === "readings") return t("rhythm.blurb_readings", { defaultValue: "Today's appointed readings" });
    if (lvl === "custom") return t("rhythm.blurb_custom", { defaultValue: "Tap to mark done" });
    return side === "morning"
      ? t("rhythm.blurb_morning", { defaultValue: "Begin the day with the office" })
      : t("rhythm.blurb_evening", { defaultValue: "Mark the day's end with the office" });
  };
  const morningBlurb = officeBlurbFor("morning");
  const eveningBlurb = officeBlurbFor("evening");
  // The BCP "…with community prayers" alternation only makes sense for an
  // actual office — don't cycle it under the Examen or a guided prayer.
  const cycleFor = (side: "morning" | "evening") => {
    const lvl = getSideLevel(side);
    return (lvl === "office" || lvl === "devotion" || lvl === "intercessions" || lvl === "ask");
  };
  // Guests never carry community intercessions into the office (that handoff
  // is stripped in guest mode), so their card must not promise them — the
  // subtitle stays on the BCP line instead of alternating.
  // EVENING NEVER SAYS IT EITHER (owner, 2026-10-01: "For evening prayer it
  // should not say with community prayers"). The alternation is the morning's
  // alone now, so it is a per-side list rather than one shared array.
  const officeCycleFor = (side: "morning" | "evening") =>
    guest || side === "evening"
      ? [t("rhythm.from_bcp", { defaultValue: "From the Book of Common Prayer" })]
      : [
          t("rhythm.from_bcp", { defaultValue: "From the Book of Common Prayer" }),
          t("rhythm.with_community", { defaultValue: "with community prayers" }),
        ];
  // Per-side Contemplative Prayer blurb — a silent sit is binary (kept this side
  // or not), so the card reads "kept" when done, else the sit length. The daily
  // minutes goal + ladder still set the timer length; they no longer gate the
  // per-side card (so evening stays inviting after the morning sit met the goal).
  // Each side's card carries its OWN sit length (the customizer's per-side
  // picker) — never the daily minutes goal (a 90-minute goal must not read
  // "90 minutes" on each card — owner). A single sit defaults to at most
  // SESSION_SIT_CAP (20): sensible stored values are clamped down to it, and
  // clearly-out-of-range values (legacy goal-splash artifacts) fall back to a
  // gentle 15.
  const sideSitMin = (side: "morning" | "evening"): number => {
    const raw = getSideMinutes(side);
    if (raw >= 5 && raw <= 30) return Math.min(raw, SESSION_SIT_CAP);
    return 15;
  };
  /**
   * THE KEPT LINE CANNOT NAME SILENCE ANY MORE (2026-10-01).
   *
   * A Breathing Together keep now satisfies a side whose contemplation is
   * "silent" (owner: "if they did breathing together from the contemplation
   * page that should count to from the contemplation card" —
   * lib/contemplationSideDone's kindMatchesRhythm). So this card can be kept
   * by a breath, and "You rested in silence today" then told the person they
   * had done something they hadn't.
   *
   * The invitation above it still names silence, because that is what the
   * card is ASKING for and what its timer runs. Only the past tense had to
   * widen: "rested with God" is true of a sit and of a breath, and does not
   * need to know which one happened — which this function has no way to tell.
   */
  const contemplationBlurbFor = (done: boolean, mins: number) => done
    ? t("rhythm.contemplation_kept", { defaultValue: "You rested with God today" })
    : t("rhythm.contemplation_side_len", { mins, defaultValue: `${mins} minutes of loving God in silence` });

  // Extracted to lib/officePrefs.ts (sideOfficeTitle) so /turn-learn-pray's
  // Morning/Contemplative/Evening per-slot summary names the same practice
  // this card does instead of a separately-maintained guess.
  const officeTitle = (side: "Morning" | "Evening") => sideOfficeTitle(side, prayerKind, t);

  /** The card for a side's second practice. See its use below for why. */
  const EXTRA_EMOJI: Partial<Record<OfficeLevel, string>> = {
    office: "\uD83D\uDCD6", devotion: "\uD83D\uDD4A\uFE0F", psalms: "\uD83D\uDCDC",
    readings: "\uD83D\uDCF0", compline: "\uD83C\uDF19", "guided-prayer": "\uD83D\uDE4C",
  };
  const extraCard = (side: "morning" | "evening", level: OfficeLevel, done: boolean) => {
    const cap = side === "morning" ? "Morning" : "Evening";
    return {
      key: `extra-${side}`, slot: side as CustomSlot,
      emoji: EXTRA_EMOJI[level] ?? "\uD83C\uDF3F",
      rgb: "96,140,110", done,
      href: `/begin-prayer?side=${side}&practice=${level}`,
      // Un-tick THIS practice only — not the whole side. Without the mode
      // argument this cleared the anchor's flag too (see undoOfficeToday).
      onUnlog: () => undoOfficeToday(side, extraOfficeMode(side, level) ?? undefined),
      title: extraPracticeTitle(cap, level, t),
      blurb: done ? prayed : t("rhythm.extra_blurb", { defaultValue: "Alongside your main practice" }),
      cta: t("rhythm.begin", { defaultValue: "Begin" }),
      // NEVER later (owner: "we don't want any cards to be later and faded
      // anymore — all available"): every practice opens whenever it's tapped.
      ...(side === "evening" ? eveningLater : { later: false }),
    };
  };

  // Custom practices slot into the rhythm by their time-of-day: morning ones
  // ride with Morning Prayer, midday after contemplation, afternoon after the
  // optional practices, evening with the evening office. Tapping toggles today's
  // check (no navigation), so each counts as a dot like the built-in anchors.
  const customCard = (a: (typeof customAnchors)[number]) => {
    const r = a.reading;
    const todayAmt = r ? getReadingToday(a.id) : 0;
    let blurb: string;
    if (a.done) {
      blurb = r && todayAmt > 0
        ? t("rhythm.read_done", { amount: todayAmt, unit: readingUnitLabel(r.unit, todayAmt), defaultValue: `${todayAmt} ${readingUnitLabel(r.unit, todayAmt)} today` })
        : kept;
    } else if (r) {
      blurb = r.goal
        ? t("rhythm.read_goal", { amount: r.goal, unit: readingUnitLabel(r.unit, r.goal), defaultValue: `Goal: ${r.goal} ${readingUnitLabel(r.unit, r.goal)}` })
        : t("rhythm.read_by", { unit: readingUnitLabel(r.unit, 2), defaultValue: `Log by ${readingUnitLabel(r.unit, 2)}` });
    } else {
      blurb = t("rhythm.custom_blurb", { defaultValue: "Your daily practice" });
    }
    return {
      key: `custom-${a.id}`, emoji: a.emoji || (r ? "📖" : "✅"), rgb: "143,170,150", done: a.done, href: "",
      // Tapping opens the Log popup (reading stepper, or Done / Not today).
      onClick: () => setLogAnchorId(a.id),
      // Tapping the ✓ on an already-done card opens the Unlog confirm
      // instead — puts it back in Next rather than re-opening the Log sheet.
      // UNLOG, not skip. This called setCustomNotToday, which sets today's
      // skip — so the sheet that says "puts it back in Next" made the card
      // disappear for the rest of the day instead, and on a weekly practice
      // threw the week away with no way back. Skipping is a separate verb and
      // has its own button in the log sheet.
      onUnlog: () => unmarkCustomDoneToday(a.id),
      title: a.title,
      blurb,
      cta: t("rhythm.log", { defaultValue: "Log" }), later: false,
    };
  };

  // Co-Breathe, Audio Divina, and the Examen now slot into the rhythm at the
  // time of day chosen in the customizer's contemplative step (getPracticeSlot),
  // the same way custom anchors do.
  const cobreatheCard = {
    key: "cobreathe", emoji: "🌍", rgb: "62,124,122", done: cobreatheDone,
    onUnlog: () => unlogBreathToday(),
    // Lands on the intro, NOT straight in: that screen carries Enter location.
    href: "/cobreathe",
    title: t("rhythm.card_cobreathe", { defaultValue: "Breathing Together" }),
    blurb: cobreatheDone ? kept : t("rhythm.blurb_cobreathe", { defaultValue: "Breathing together with God's creation" }),
    cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
  };
  /**
   * Visio Divina — praying with an artwork. A walked deck like the office, so
   * completion is finishing it, not a tap; the page marks it on the last slide.
   */
  /**
   * PRAYING WITH ICONS — one icon for the Monday-to-Sunday week, sat with
   * daily. The owner asked for it in the customizer; it had no home-layout
   * key at all and lived only as a page in the Practices menu, so there was
   * nothing for the customizer to offer.
   *
   * /icon-prayer, NOT /icons — dist/public/icons is the PWA icon directory
   * and the static server 301s /icons before the SPA route is reached.
   */
  const rosaryCard = {
    key: "rosary", emoji: "📿", rgb: "150,170,205", done: rosaryDone, href: "/rosary",
    onUnlog: () => unmarkPracticeDoneToday("rosary"),
    title: t("rhythm.card_rosary", { defaultValue: "The Rosary" }),
    blurb: rosaryDone ? kept : t("rhythm.blurb_rosary", { defaultValue: "Pray today's mysteries" }),
    cta: t("common.begin", { defaultValue: "Begin" }),
  };
  /**
   * LECTIO DIVINA AS ITS OWN CARD. Offered in both customizers, written into
   * the home layout by both, and drawn by neither — the only key in the "Add
   * a practice" set without a card. Picking it agreed and then showed nothing.
   * (Lectio is ALSO a side's contemplation kind; that path is unchanged and
   * renders through the side card, not here.)
   */
  const lectioCard = {
    key: "lectio", emoji: "📜", rgb: "150,170,205", done: lectioDone, href: "/lectio",
    onUnlog: () => unmarkPracticeDoneToday("lectio"),
    title: t("rhythm.card_lectio", { defaultValue: "Lectio Divina" }),
    blurb: lectioDone ? kept : t("rhythm.blurb_lectio", { defaultValue: "A passage read slowly, three times" }),
    cta: t("common.begin", { defaultValue: "Begin" }),
  };
  /**
   * LIVES OF THE SAINTS — the day's commemoration, read at Forward Movement.
   *
   * Named after whoever the day belongs to rather than carrying a generic
   * title, because it appears several times a week: "Lives of the Saints"
   * repeated five days running says nothing, "The Martyrs of Memphis" says
   * what today is.
   *
   * Opens THEIR page in the reader (see lib/liturgical/forwardMovementCalendar
   * for why it is a link and not our copy of the words) and marks itself kept
   * on the way out, like the newsletters.
   */
  const hagiographyCard = {
    key: "hagiography", emoji: "📜", rgb: "150,130,175", done: hagiographyDone,
    onClick: () => {
      if (!hagiographyUrl) return;
      openExternalThenMarkRead(hagiographyUrl, () => markHagiographyRead(), { reader: true, action: feastQuizAction(hagiographyUrl, navigate) });
    },
    onUnlog: () => unmarkHagiographyToday(),
    title: hagiographyName ?? t("rhythm.card_hagiography", { defaultValue: "Lives of the Saints" }),
    // The TITLE is the feast, and nothing else (owner: "just the feast name …
    // to keep it short"), so the second line is what says what kind of thing
    // this is. One word does it.
    blurb: hagiographyDone
      ? kept
      : t("rhythm.blurb_hagiography", { defaultValue: "Hagiography" }),
    cta: t("rhythm.read", { defaultValue: "Read" }),
  };
  const iconsCard = {
    key: "icons", emoji: "🪟", rgb: "170,140,110", done: iconsDone, href: "/icon-prayer",
    onUnlog: () => unmarkPracticeDoneToday("icons"),
    title: t("rhythm.card_icons", { defaultValue: "Praying with Icons" }),
    blurb: iconsDone ? kept : t("rhythm.blurb_icons", { defaultValue: "Sit with this week's icon" }),
    cta: t("common.begin", { defaultValue: "Begin" }),
  };

  /**
   * MEDITATING ON SPIRITUALS — a song from Slave Songs of the United States
   * (1867), sat with one line at a time.
   *
   * NO onUnlog. Every other optional practice unlogs by clearing its
   * day-flag; this one records its sit in lib/spiritualsHistory instead, and
   * undoing means removing a particular song from that record — which the
   * practice page owns, not this card. Same reasoning as the Taizé card.
   */
  const spiritualsCard = {
    key: "spirituals", emoji: "🎶", rgb: "150,120,90", done: spiritualsDone, href: "/spirituals",
    title: t("rhythm.card_spirituals", { defaultValue: "Meditating on Spirituals" }),
    blurb: spiritualsDone ? kept : t("rhythm.blurb_spirituals", { defaultValue: "Sit with a song, one line at a time" }),
    cta: t("common.begin", { defaultValue: "Begin" }),
  };

  const visioCard = {
    key: "visio", emoji: "🖼️", rgb: "150,130,170", done: visioDone, href: "/visio",
    onUnlog: () => unmarkPracticeDoneToday("visio"),
    title: t("rhythm.card_visio", { defaultValue: "Visio Divina" }),
    // The image's own name AND the passage it depicts (owner), from the same
    // computation the practice uses — falls back to the generic line only while
    // the lookup is settling, so the card never names a different picture from
    // the one it opens. Same "title · reference" shape the picture beat's own
    // eyebrow uses inside the practice.
    blurb: visioDone
      ? kept
      : (visioToday.chosen
        // The reference rides along ONLY when the work really depicts a reading
        // appointed this week (owner: "If it is not actually the passage from
        // this week, dont have it say the verse"). Otherwise the card names the
        // work alone — a same-book stand-in shouldn't look like the lectionary
        // sent you to it.
        ? [visioToday.chosen.art.title, visioToday.chosen.followsToday ? visioToday.chosen.ref : ""].filter(Boolean).join(" · ")
        : t("rhythm.blurb_visio", { defaultValue: "Pray with today's image" })),
    // "View", not "Begin" (owner, 2026-09-05) — the practice is looking at a
    // picture. The pill keeps every other card's width: the compact CTA has a
    // minWidth of 84 (see PracticeCard), so a shorter word centres inside the
    // same pill rather than shrinking it.
    cta: t("rhythm.view", { defaultValue: "View" }), later: false,
  };
  /**
   * The inbox card — Taizé's meditation.
   *
   * Its blurb is the meditation's own title, because that is what is actually
   * waiting; a generic line would make an inbox with one specific thing in it
   * look like a recurring chore. When nothing is waiting it says so plainly
   * rather than reading as kept-today, since it was very likely read days ago.
   *
   * NO onUnlog. Everything else here unlogs by clearing a day-flag, and this
   * has none — undoing means putting a particular meditation back, which the
   * practice page owns.
   */
  // The last seven issues for the reader's "Previous" menu (owner). Fetched
  // only while the card can show, so a home without the weeklies asks for
  // nothing.
  const taizePrevious = usePreviousIssues("taize", taizeShown);
  const andrewsPrevious = usePreviousIssues("andrews", andrewsShown);
  const weeklyPrevious = usePreviousIssuesFor(weeklies.map((w) => ({ source: w.key, enabled: w.shown })));
  /**
   * The pasted-in weeklies (lib/weeklies.ts) — one card each, on Taizé's
   * inbox terms: open marks it read; done is "read today"; the reader gets the
   * last seven under "Previous".
   */
  const weeklyCards = weeklies.filter((w) => w.shown).map((w) => ({
    key: w.key, emoji: w.emoji || "📰", rgb: "150,140,180",
    done: w.done,
    href: "",
    /**
     * BOTH KINDS OF PUBLICATION, through ONE decision (lib/weeklies'
     * openWeeklyIssue): a Substack opens the publisher's page in the in-app
     * browser, a mailed issue opens Phoebe's own reader. This card and the
     * reflections list have drifted apart before
     * ([[reference_second_renderer_drift]]), so neither holds the rule.
     */
    onClick: () => {
      const post = w.waiting ?? w.latest;
      if (!post) return;
      openWeeklyIssue({
        url: post.url,
        previous: weeklyPrevious[w.key] ?? [],
        navigate,
        // Only something WAITING is being completed; re-opening the one
        // already read must not re-stamp the day.
        onRead: () => { if (w.waiting) { markInboxRead(w.key, post.id); swellHaptic(); } },
      });
    },
    title: w.title,
    blurb: w.waiting
      ? [w.waiting.title, waitingLabel(w.waiting)].filter(Boolean).join(" · ")
      : t("rhythm.blurb_andrews_empty", { defaultValue: "Nothing new since the last one" }),
    // A sermon is listened to (owner, 2026-12-18) — same card, honest verb.
    cta: w.kind === "podcast"
      ? t("rhythm.listen", { defaultValue: "Listen" })
      : t("rhythm.read", { defaultValue: "Read" }),
    later: false,
  }));
  const taizeCard = {
    key: "taize", emoji: "🕯️", rgb: "120,150,175",
    done: taizeDone,
    href: "",
    /**
     * OPENS AND MARKS IT READ — the same pair the reflection cards use.
     *
     * Found by mapping the codebase: markTaizeRead had no caller anywhere, so
     * the card could be shown and opened but never completed. It would have
     * sat in Next for ever, and the inbox — whose whole point is that things
     * leave it — could never empty. An `href` alone opens the page and tells
     * the app nothing.
     *
     * Marked when the meditation is OPENED rather than on returning, because
     * the reader may finish on Taizé's site and never come back through the
     * app. That is the same trade every reflection card here makes.
     */
    onClick: () => {
      const m = taizeWaiting;
      if (m) {
        openExternalThenMarkRead(m.url, () => { markTaizeRead(m.id); swellHaptic(); }, { reader: true, previous: taizePrevious });
        return;
      }
      // Done — nothing new since the last one. Reopen the one already read
      // rather than no-op: markTaizeRead on an id already marked is a no-op,
      // so this is just "let them read it again," not a re-completion.
      const last = taizeLatest;
      if (last) openExternalThenMarkRead(last.url, () => {}, { reader: true, previous: taizePrevious });
    },
    title: t("rhythm.card_taize", { defaultValue: "Taizé meditation" }),
    blurb: taizeWaiting
      ? [taizeWaiting.title, waitingLabel(taizeWaiting)].filter(Boolean).join(" · ")
      : t("rhythm.blurb_taize_empty", { defaultValue: "Nothing new since the last one" }),
    cta: t("rhythm.read", { defaultValue: "Read" }), later: false,
  };

  /**
   * "ANDREW'S VERSION" — the weekly lectionary comment, on Taizé's terms.
   *
   * Owner: "create a weekly like taize version and make it admin only", and
   * "don't do a reader" — so tapping it opens the publication's own page as
   * they built it, not a stripped text column. Admin-only lives in
   * `andrewsActive` (useRhythmState), so this card simply never exists for a
   * reader.
   *
   * Marked read on OPEN, like every other card here that leaves for someone
   * else's site: the reader may finish there and never come back through the
   * app. And a card in Done still opens the post it just read, rather than
   * doing nothing — the fix its sibling needed.
   */
  const andrewsCard = {
    key: "andrews", emoji: "📰", rgb: "150,140,180",
    done: andrewsDone,
    href: "",
    onClick: () => {
      const post = andrewsWaiting;
      if (post) {
        openExternalThenMarkRead(post.url, () => { markAndrewsRead(post.id); swellHaptic(); }, { reader: true, previous: andrewsPrevious });
        return;
      }
      const last = andrewsLatest;
      if (last) openExternalThenMarkRead(last.url, () => {}, { reader: true, previous: andrewsPrevious });
    },
    title: t("rhythm.card_andrews", { defaultValue: "Andrew's Version" }),
    blurb: andrewsWaiting
      ? [andrewsWaiting.title, waitingLabel(andrewsWaiting)].filter(Boolean).join(" · ")
      : t("rhythm.blurb_andrews_empty", { defaultValue: "Nothing new since the last one" }),
    cta: t("rhythm.read", { defaultValue: "Read" }), later: false,
  };

  const groupReflectionCard = groupReflection ? {
    key: "group-reflection", emoji: groupReflection.url ? "🔗" : "✉️", rgb: "168,150,120",
    done: false,
    /**
     * A LINK POST opens the publisher's own page in the in-app browser — the
     * CAC newsletter's shape — and deliberately WITHOUT the reader view
     * (owner: "not a reader view inherently"). The reader restyles pages whose
     * shape we know; a leader can post anything, and stripping an unknown page
     * to a text column loses the thing that was worth sharing.
     *
     * Marked read on OPEN here, unlike a written reflection: the reader leaves
     * for someone else's site and may never come back through the app.
     */
    // Written by default; the link branch below OVERRIDES href, so it has to
    // come after it — a spread before `href` would be silently discarded.
    href: `/group-reflection/${groupReflection.reflectionId}`,
    ...(groupReflection.url ? {
      href: "",
      onClick: () => {
        const { url, reflectionId } = groupReflection;
        if (!url) return;
        openExternalThenMarkRead(url, () => {
          void apiRequest("POST", `/api/me/group-reflection/${reflectionId}/read`).catch(() => { /* best effort */ });
          swellHaptic();
        }, {
          reader: false,
          // An event or a giving page belongs to the parish's own platform;
          // handing it to the SYSTEM lets iOS open that app instead of a web
          // view that makes them sign in again. See OpenOpts.system.
          system: groupReflection.openExternally,
        });
      },
    } : {}),
    title: groupReflection.title,
    blurb: [groupReflection.groupName, groupReflection.authorName].filter(Boolean).join(" · ")
      || t("rhythm.blurb_group_reflection", { defaultValue: "A reflection for your group" }),
    // The leader's own wording when they gave one — they know whether this is
    // something to read, an event to RSVP to, or a page to learn more on.
    cta: groupReflection.ctaLabel || t("rhythm.read", { defaultValue: "Read" }),
    later: false,
  } : null;
  const listeningCard = {
    key: "listening", emoji: "🎵", rgb: "108,140,180", done: listeningDone, href: "/listening",
    onUnlog: () => unmarkPracticeDoneToday("listening"),
    title: t("rhythm.card_listening", { defaultValue: "Audio Divina" }),
    blurb: listeningDone ? (listeningWhat || kept) : t("rhythm.blurb_listening", { defaultValue: "Connecting with God through music" }),
    cta: t("rhythm.log", { defaultValue: "Log" }), later: false,
  };
  const examenCard = {
    key: "examen", emoji: "🌗", rgb: "150,120,180", done: examenDone, href: "/examen",
    onUnlog: () => unmarkPracticeDoneToday("examen"),
    title: t("rhythm.card_examen", { defaultValue: "The Examen" }),
    blurb: examenDone ? kept : t("rhythm.blurb_examen", { defaultValue: "Review the day with God" }),
    cta: t("rhythm.begin", { defaultValue: "Begin" }),
    // The Examen is ALWAYS an evening practice (examenSlot below), so it
    // waits like the other evening cards — "Later" before the evening
    // opens. It said later:false while the evening sit beside it said
    // "Later" (tester, 2026-09-10: "it didn't do the same for the Ignatian
    // Examen, which I also marked as an evening practice").
    ...eveningLater,
  };
  const cobreatheSlot = getPracticeSlot("cobreathe");
  const listeningSlot = getPracticeSlot("listening");
  const walkSlot = getPracticeSlot("walk");
  // The Examen is always an evening practice (no time-of-day picker).
  const examenSlot: CustomSlot = "evening";
  const walkCard = {
    key: "walk", emoji: "🚶🏽", rgb: "120,160,120", done: walkDone, href: "",
    // Owner: should work like a custom practice — tapping opens the SAME
    // Log popup a custom anchor's card does (Done / Not today), via the
    // "walk" sentinel id below, rather than either navigating to a separate
    // page (the old /walk-log flow) or silently toggling on tap (an earlier,
    // too-simplified attempt this session).
    onClick: () => setLogAnchorId("walk"),
    onUnlog: () => unmarkPracticeDoneToday("walk"),
    title: t("rhythm.card_walk", { defaultValue: "Contemplative Walk" }),
    blurb: walkDone ? kept : t("rhythm.blurb_walk", { defaultValue: "A walk as prayer" }),
    cta: t("rhythm.log", { defaultValue: "Log" }), later: false,
  };
  // Prayer List — owner: "if someone has at least one prayer in their
  // prayer list, they should have a card in their routine that says
  // prayer list. If they have completed all their prayers, that card
  // would go to done. The second line should say x out of x prayers have
  // been prayed." Active whenever there's at least one real intention;
  // done once every one of them has been walked past in PrayThrough today
  // (intentionsPrayedCount from useRhythmState, itself backed by
  // prayer_intention_prayed_days — see lib/intentionsPrayed.ts).
  /**
   * NEVER FOR A SIGNED-OUT DEVICE (owner, 2026-09-06: "for some reason prayer
   * list showed up on this logged out account ... make sure that does not
   * happen"). The card used to ask only "are there intentions?", and a
   * device-local guest is provisioned as an anonymous user whose intentions
   * endpoint can answer with rows — so the private list surfaced on a home
   * that has no account behind it. It now follows the same gate as every
   * other prayer-list surface, and a guest is excluded outright.
   *
   * AND IT MATCHES THE DRAWER ROW (audit, 2026-09-06). usePrayerListEnabled
   * alone is "pilot group or super admin", which is NARROWER than the menu row
   * the owner asked to bring back that same morning ("I asked for the prayer
   * list menu option to come back") — components/layout.tsx shows that row to
   * a member of any community whose prayer requests are on. A public-group
   * member was getting the row and no card. The row and the card answer the
   * same question now; the guest exclusion, which is what he actually reported,
   * is untouched.
   */
  // The one gate, computed in useRhythmState so the card, the header dot and
  // the anchor count cannot disagree (they did — see the note there).
  const prayerListActiveCard = prayerListCardActive;
  /**
   * Kept by WALKING the list, not by counting it off.
   *
   * Owner: "let's get rid of the 2 of 3 — if they go through the slideshow,
   * let's just have it slideshow completion, not how many they have left. They
   * might even skip them, but if they go through it, let's have it completed."
   *
   * Counting had two failures they hit in one sitting. It could never finish
   * for anyone who skipped a prayer, so the card sat at "2 of 3" after a
   * complete walk — and it made the card's done-state disagree with the weekly
   * row and the widget, which were already reading the practice flag. One
   * signal now: prayerListDone, set once when the slideshow finishes.
   */
  const prayerListDoneCard = prayerListActiveCard && prayerListDone;
  const prayerListCard = {
    // Owner: "the card on the home screen only does the personal list in
    // the bad ui" / "both should show up in the slideshows" — routes into
    // the SAME unified prayer-mode slideshow (community + personal, one
    // deck, one UI) instead of the separate PrayThrough screen intentions.tsx
    // used to open. Once done, though (owner: "when you click on it have
    // it go to the prayer list page not the slideshow") there's nothing
    // left to pray through — land on the list itself instead.
    key: "prayer-list-card", emoji: "🕊️", rgb: "96,140,180", done: prayerListDoneCard,
    onUnlog: () => unmarkPracticeDoneToday("prayer-list"),
    href: prayerListDoneCard ? "/prayer-list" : "/prayer-mode?reset=1",
    title: t("rhythm.card_prayer_list", { defaultValue: "Prayer List" }),
    // No count (owner). "2 of 3" turned a prayer list into a checklist and was
    // wrong as often as not.
    blurb: prayerListDoneCard
      ? t("rhythm.blurb_prayer_list_done", { defaultValue: "Prayed today" })
      : t("rhythm.blurb_prayer_list", {
          count: intentionsTotalCount,
          defaultValue: intentionsTotalCount === 1 ? "One prayer to pray through" : `${intentionsTotalCount} prayers to pray through`,
        }),
    cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
  };
  // Compline is only reachable after 7pm, but — like Evening Prayer below —
  // the card itself stays in Next all day as a disabled "Later" state
  // rather than disappearing outright (complineActive, from useRhythmState,
  // is now just "the user has this in their rhythm", never time-gated; a
  // card that vanishes when unselected-vs-not-yet-time are conflated read
  // as "Compline isn't holding" once it was picked). No customizer time
  // picker needed since it's always "evening" — the gate itself is the slot.
  const complineCard = {
    key: "compline", emoji: "🌙", rgb: "90,100,140", done: complineDone, href: "/bcp/daily-office?mode=compline",
    onUnlog: () => undoOfficeToday("compline"),
    title: t("rhythm.card_compline", { defaultValue: "Compline" }),
    blurb: complineDone ? kept : t("rhythm.blurb_compline", { defaultValue: "The night office" }),
    cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false, // never later (owner: all available)
  };
  // Midday Prayer — the prayer book's short office for noon, an opt-in card on
  // Compline's pattern: its own done flag (the noonday deck credits neither
  // side), never "Later", and fixed at midday in the list below.
  const noondayCard = {
    key: "noonday", emoji: "☀️", rgb: "110,150,140", done: noondayDone, href: "/bcp/daily-office?mode=noonday",
    onUnlog: () => undoOfficeToday("noonday"),
    title: t("rhythm.card_noonday", { defaultValue: "Midday Prayer" }),
    blurb: noondayDone ? kept : t("rhythm.blurb_noonday", { defaultValue: "The noonday office" }),
    cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
  };
  // THE STUDY WEEK (owner, 2026-12-10), an opt-in card Monday to Saturday:
  // today's step — a reading or a quiz — and it opens that step. Done is
  // today's step marked done on the device (lib/studyWeek); nothing to unlog.
  const studyCard = {
    key: "study", emoji: studyToday?.emoji ?? "📖", rgb: "120,150,120", done: studyDone, href: studyToday?.href ?? "/study-week",
    // DAILY QUIZ, then the day's subject (owner, 2026-12-12: "when it's in a
    // card on the routine quiz, and then the thing").
    // In the title itself (owner, 2026-12-12: "it needs to say daily quiz
    // like : and then what the quiz is").
    title: `${t("rhythm.card_daily_quiz", { defaultValue: "Daily Quiz" })}${studyToday?.title ? `: ${studyToday.title}` : ""}`,
    // Sunday's is the week's review, not a reading (owner, 2026-12-13: "the
    // Sunday card ... said reading and 4 questions, but that's not what it
    // is. So it should say a week review").
    blurb: studyDone ? kept : studyToday?.review
      ? t("rhythm.blurb_week_review", { defaultValue: "A review of the week" })
      : t("rhythm.blurb_daily_quiz", { defaultValue: "Read, then four questions" }),
    cta: t("rhythm.start_quiz", { defaultValue: "Start" }),
    later: false,
  };
  // Every rhythm card carries the time of day it belongs to (its CustomSlot).
  // We assemble them in a sensible base order, then STABLE-sort by that slot so
  // the list ALWAYS reads morning → midday → afternoon → evening, whatever mix
  // of practices the user has chosen and wherever each is slotted. The offices
  // and reflections anchor morning / evening; the optional practices (Co-Breathe,
  // Audio Divina, Walk, Journaling, customs) ride at their chosen slot;
  // the Examen is end-of-day, so it sits in the evening.
  // Breathing Together as a per-side anchor: when a side's contemplation style is
  // the breath, that side's card IS Breathing Together (🌍, opens /cobreathe for
  // this side) instead of a silent sit. Naming per the owner's rule: on ONE side
  // it's just "Breathing Together"; on BOTH, "Morning Breathing Together" / "Evening
  // Breathing Together" (kept to one line). When per-side Breathing Together is on, the
  // standalone Co-Breathe card is suppressed (below) so it isn't shown twice.
  /**
   * WHICH practice each side keeps — asked PER SIDE now (owner: "let's
   * separate creation prayer and contemplative prayer"). `contemplationStyle`
   * is only the aggregate; using it to decide what the MORNING card is meant a
   * rule couldn't hold the breath on one side and silence on the other, which
   * is the whole thing being separated.
   */
  const sideKind = (side: "morning" | "evening") =>
    side === "morning" ? morningContemplationKind : eveningContemplationKind;
  const sideIsCreation = (side: "morning" | "evening") => sideKind(side) === "creation";
  /** Is Lectio already a SIDE's practice? Then the layout card would double it. */
  const sideHasLectio =
    (morningContemplationActive && sideKind("morning") === "lectio")
    || (eveningContemplationActive && sideKind("evening") === "lectio");
  /** Same for Pray As You Go: kept as a side's practice, its reflection card
   *  would be the same session a second time. The customizer already switches
   *  the standing card off when it is chosen for a side (WayOfLoveRuleFlow),
   *  but a rule that arrived any other way must not double it either. */
  const sideHasPayg =
    (morningContemplationActive && sideKind("morning") === "payg")
    || (eveningContemplationActive && sideKind("evening") === "payg");
  /** Same for the Rosary — a side's practice since 2026-09-10. */
  const sideHasRosary =
    (morningContemplationActive && sideKind("morning") === "rosary")
    || (eveningContemplationActive && sideKind("evening") === "rosary");
  const sideHasIcons =
    (morningContemplationActive && sideKind("morning") === "icons")
    || (eveningContemplationActive && sideKind("evening") === "icons");
  /**
   * A side whose practice is a walk, sacred listening or Visio Divina — the
   * app's own practices, kept as this side's anchor rather than as standing
   * all-day cards (owner: "it's not a custom practice/name in the first
   * place"). Each names itself and opens its own page.
   */
  const NAMED_SIDE_PRACTICE: Record<string, { emoji: string; title: string; blurb: string; href: string }> = {
    walk: { emoji: "🚶🏽", title: t("rhythm.card_walk", { defaultValue: "Contemplative Walk" }), blurb: t("rhythm.blurb_walk", { defaultValue: "A walk kept as prayer" }), href: "" },
    audio: { emoji: "🎵", title: t("rhythm.card_listening", { defaultValue: "Audio Divina" }), blurb: t("rhythm.blurb_listening", { defaultValue: "Connecting with God through music" }), href: "/listening" },
    visio: { emoji: "🖼️", title: t("rhythm.card_visio", { defaultValue: "Visio Divina" }), blurb: t("rhythm.blurb_visio", { defaultValue: "Pray with the day's image" }), href: "/visio" },
    lectio: { emoji: "📜", title: t("rhythm.card_lectio", { defaultValue: "Lectio Divina" }), blurb: t("rhythm.blurb_lectio", { defaultValue: "Read a passage slowly, three times" }), href: "/lectio" },
    // No href, like the walk above: Reading's log is a POPUP, so the card opens
    // ReadingBookSheet (the onClick below). It pointed at /reading-log, retired
    // in b14a6fb0 and now a redirect to /dashboard — so a side whose practice is
    // Reading bounced to the home, logged nothing, and sat in Next all evening
    // (audit, 2026-09-16).
    reading: { emoji: "📚", title: t("rhythm.card_reading", { defaultValue: "Reading" }), blurb: t("rhythm.blurb_reading_side", { defaultValue: "A page a day" }), href: "" },
    rosary: { emoji: "📿", title: t("rhythm.card_rosary", { defaultValue: "The Rosary" }), blurb: t("rhythm.blurb_rosary", { defaultValue: "Pray today's mysteries" }), href: "/rosary" },
    icons: { emoji: "🪟", title: t("rhythm.card_icons", { defaultValue: "Praying with Icons" }), blurb: t("rhythm.blurb_icons_side", { defaultValue: "This week's icon" }), href: "/icon-prayer" },
    // Pray As You Go as this side's contemplative practice — the card opens
    // the player on the day's session, and the player's own credit is what
    // marks it kept (see useRhythmState's kindKept).
    payg: { emoji: "🙇🏽", title: t("rhythm.card_payg", { defaultValue: "Pray As You Go Daily" }), blurb: t("rhythm.blurb_payg", { defaultValue: "Guided prayer and reflection on scripture" }), href: "/reflect/payg" },
  };
  const namedSide = (side: "morning" | "evening") => NAMED_SIDE_PRACTICE[sideKind(side)] ?? null;
  // Kept for the handful of places that genuinely have no side in hand.
  const creationStyle = contemplationStyle === "cobreathe";
  const creationBothSides = sideIsCreation("morning") && sideIsCreation("evening")
    && morningContemplationActive && eveningContemplationActive;
  const creationTitle = (side: "morning" | "evening"): string =>
    creationBothSides
      ? (side === "morning"
          ? t("rhythm.card_morning_creation", { defaultValue: "Morning Breathing Together" })
          : t("rhythm.card_evening_creation", { defaultValue: "Evening Breathing Together" }))
      : t("rhythm.card_creation", { defaultValue: "Breathing Together" });
  const creationBlurb = (done: boolean): string =>
    done ? kept : t("rhythm.blurb_cobreathe", { defaultValue: "Breathing together with God's creation" });
  const rawCards = [
    // Morning drops off Daily progress once the morning is past (afternoon) and
    // it wasn't prayed — we don't nag about a missed morning in Next; past noon
    // an undone morning drops to the "Tomorrow" section (the partition below), so
    // it's included here regardless of the hour rather than silently omitted.
    // A novena in "replace" mode takes over this slot entirely — its own
    // card here instead of the office/contemplation anchor, so the two
    // never double up (and never double-count in the pill/widget, which
    // mirror this same novenaReplacesMorning/Evening gate).
    ...(novenaReplacesMorning && novena ? [{
      key: "novena", slot: "morning" as CustomSlot, emoji: "🕊️", rgb: "150,120,90", done: novenaDone,
      onUnlog: () => unlogNovenaToday(),
      href: "/novena",
      title: novena.title,
      blurb: novenaDone
        ? kept
        : t("rhythm.novena_day_of", { day: novena.currentDay, count: novena.dayCount, defaultValue: `Day ${novena.currentDay} of ${novena.dayCount}` }),
      progress: { current: novena.currentDay - 1, goal: novena.dayCount },
      alwaysShowProgress: true,
      cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
    }] : []),
    // A reading plan in "replace" mode, same shape. The server refuses to let
    // two active plans claim the SAME side (slot_taken), so this and the
    // novena entry above can never both be present — but the && order still
    // puts the novena first, matching the dot and widget builders, so if that
    // guarantee ever breaks the three renderers break the SAME way instead of
    // disagreeing about which one won.
    ...(readingPlanReplacesMorning && readingPlan && !novenaReplacesMorning ? [{
      key: "reading-plan", slot: "morning" as CustomSlot, emoji: "📖", rgb: "150,120,90", done: readingPlanDone,
      onUnlog: () => unlogReadingPlanToday(readingPlan.planId),
      href: "/reading-plan",
      title: readingPlan.title,
      blurb: readingPlanDone
        ? kept
        : t("rhythm.plan_day_of", { day: readingPlan.currentDay, count: readingPlan.dayCount, defaultValue: `Day ${readingPlan.currentDay} of ${readingPlan.dayCount}` }),
      progress: { current: readingPlan.currentDay - 1, goal: readingPlan.dayCount },
      alwaysShowProgress: true,
      cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
    }] : []),
    ...(morningActive && !novenaReplacesMorning && !readingPlanReplacesMorning ? [{
      key: "morning", slot: "morning" as CustomSlot,
      // A contemplative practice serving as the anchor wears its own face —
      // a morning of sacred listening shouldn't be badged with the sunrise
      // used for the Daily Office.
      emoji: (getSideLevel("morning") === "custom" && anchorPracticeFor(getSideCustomName("morning"))?.emoji) || "🌅",
      rgb: "46,107,64", done: morningDone,
      // A user's own named practice has no page to open — tapping just marks
      // it done for the day, same shape as a custom anchor's check.
      // Owner: the practice can BE the anchor. So when the custom name is one
      // Phoebe knows, the card opens that practice; completing it there ticks
      // this anchor (see anchorPracticeDone in useRhythmState). A name they
      // typed themselves has no page, and keeps the tap-to-mark-done it had.
      href: getSideLevel("morning") === "custom"
        ? (anchorPracticeFor(getSideCustomName("morning"))?.href ?? "")
        : "/begin-prayer?side=morning",
      /**
       * The card body MARKS. It never un-marks.
       *
       * Owner, of Chapel: "tapping the card should not automatically unlog it
       * and then relog it — it should only be when you tap the check that a
       * popup comes up."
       *
       * It used to be a straight toggle, from back when the ✓ on a named
       * practice did nothing and the body was the only way back. The ✓ has
       * carried an onUnlog since (just below), so the toggle stopped being
       * the only door and started being a trap: the whole card is a large tap
       * target, undoing a kept practice is destructive, and it happened on a
       * stray tap with no confirmation — while the ✓ two inches away asks
       * first. One gesture that silently undoes and one that confirms, for
       * the same act.
       *
       * So the body only ever moves the practice INTO Done, which is what
       * makes it safe to leave as a big target. Coming back out goes through
       * the ✓ and its popup.
       */
      ...(getSideLevel("morning") === "custom" && !anchorPracticeFor(getSideCustomName("morning"))?.href
        ? { onClick: () => { if (!morningDone) markCustomPrayed("morning"); }, ctaOnly: true } : {}),
      // Owner: "make sure I can click the check mark on the offices to undo
      // them" — and then: the same for a custom practice.
      //
      // A custom level was excluded here because tapping the CARD already
      // toggles it. But that's the one affordance nobody finds: every other
      // practice on this screen is undone by tapping its ✓, so a named
      // practice was the only kind whose check did nothing. It gets the same
      // ✓ now, routed through unmarkCustomPrayed (which also tombstones the
      // server's session — see cacReadState) rather than undoOfficeToday.
      // This is now the ONLY way to un-mark a named practice — see the
      // card-body note above for why the body stopped doing it too.
      onUnlog: getSideLevel("morning") === "custom"
        ? () => unmarkCustomPrayed("morning")
        : () => undoOfficeToday("morning"),
      title: officeTitle("Morning"),
      // A one-day swap names what it stands in for — "Switched from Simple
      // Guided Prayer" — while today's practice is still undone (owner). Done,
      // the card says what done cards say.
      blurb: morningDone ? prayed : (daySwapNote("morning") ?? morningBlurb),
      blurbCycle: (morningDone || !cycleFor("morning")) ? undefined : [morningBlurb, ...officeCycleFor("morning")],
      cta: getSideLevel("morning") === "custom" && !anchorPracticeFor(getSideCustomName("morning"))?.href ? t("rhythm.log", { defaultValue: "Log" }) : t("rhythm.begin", { defaultValue: "Begin" }), later: false,
    }] : []),
    /**
     * A side's SECOND practice — a real card that opens the real practice.
     *
     * Owner: "if they chose a secondary morning practice ... it should be a
     * full practice that leads to the practice." It used to be written as a
     * custom anchor, so someone whose morning was Morning Prayer AND a short
     * devotion got the office plus a checkbox captioned "Your daily practice".
     *
     * Routed through /begin-prayer with ?practice=, so it reaches its page
     * through the same router the anchor uses — the Venite hand-off, the
     * readings' Forward Movement open, the psalms reader. Its own emoji is
     * deliberately not the anchor's sunrise: two cards on one side badged
     * identically read as a duplicate rather than a second practice.
     */
    ...(morningExtraLevel ? [extraCard("morning", morningExtraLevel, morningExtraDone)] : []),
    ...(novenaReplacesEvening && novena ? [{
      key: "novena", slot: "evening" as CustomSlot, emoji: "🕊️", rgb: "150,120,90", done: novenaDone,
      onUnlog: () => unlogNovenaToday(),
      href: "/novena",
      title: novena.title,
      blurb: novenaDone
        ? kept
        : t("rhythm.novena_day_of", { day: novena.currentDay, count: novena.dayCount, defaultValue: `Day ${novena.currentDay} of ${novena.dayCount}` }),
      progress: { current: novena.currentDay - 1, goal: novena.dayCount },
      alwaysShowProgress: true,
      cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
    }] : []),
    ...(readingPlanReplacesEvening && readingPlan && !novenaReplacesEvening ? [{
      key: "reading-plan", slot: "evening" as CustomSlot, emoji: "📖", rgb: "150,120,90", done: readingPlanDone,
      onUnlog: () => unlogReadingPlanToday(readingPlan.planId),
      href: "/reading-plan",
      title: readingPlan.title,
      blurb: readingPlanDone
        ? kept
        : t("rhythm.plan_day_of", { day: readingPlan.currentDay, count: readingPlan.dayCount, defaultValue: `Day ${readingPlan.currentDay} of ${readingPlan.dayCount}` }),
      progress: { current: readingPlan.currentDay - 1, goal: readingPlan.dayCount },
      alwaysShowProgress: true,
      cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
    }] : []),
    ...(eveningActive && !novenaReplacesEvening && !readingPlanReplacesEvening ? [{
      // Evening leads the evening slot but stays a quiet "later" card until 3 PM,
      // so the morning rhythm leads the day; from 3 PM on it becomes the office
      // hero. Opt-in — off by default (evening pref "none").
      key: "evening", slot: "evening" as CustomSlot,
      emoji: (getSideLevel("evening") === "custom" && anchorPracticeFor(getSideCustomName("evening"))?.emoji) || "🌙",
      rgb: "46,107,64", done: eveningDone,
      href: getSideLevel("evening") === "custom"
        ? (anchorPracticeFor(getSideCustomName("evening"))?.href ?? "")
        : "/begin-prayer?side=evening",
      // Marks only, never un-marks — see the morning card's note.
      ...(getSideLevel("evening") === "custom" && !anchorPracticeFor(getSideCustomName("evening"))?.href
        ? { onClick: () => { if (!eveningDone) markCustomPrayed("evening"); }, ctaOnly: true } : {}),
      // Same as morning above — a named evening practice's ✓ undoes it too.
      onUnlog: getSideLevel("evening") === "custom"
        ? () => unmarkCustomPrayed("evening")
        : () => undoOfficeToday("evening"),
      /**
       * THE EVENING KEEPS ITS NAME ALL EVENING (owner: "lets get rid of
       * however the evening anchor gets changed to close the day … the
       * name").
       *
       * After 8pm the card renamed itself "Close the day" and demoted the
       * actual practice to the second line. It meant a card you had looked at
       * all day became a different card at a certain hour — the one practice
       * whose name moved — and "Close the day" names a mood rather than the
       * thing you are about to pray. Evening Prayer is Evening Prayer at
       * nine o'clock.
       */
      title: officeTitle("Evening"),
      blurb: eveningDone
        ? prayed
        : (daySwapNote("evening") ?? eveningBlurb),
      blurbCycle: (eveningDone || !cycleFor("evening")) ? undefined : [eveningBlurb, ...officeCycleFor("evening")],
      cta: getSideLevel("evening") === "custom" && !anchorPracticeFor(getSideCustomName("evening"))?.href ? t("rhythm.log", { defaultValue: "Log" }) : t("rhythm.begin", { defaultValue: "Begin" }),
      /**
       * "Later" until the evening opens (owner, 2026-09-05: "let's bring
       * back having the evening practice saying later and becoming available
       * at 4pm" — reversing the earlier "all available"). The three evening
       * SIDE cards (this, Evening Contemplation, the evening extra) wear it;
       * the evening-slot custom anchors don't — they were never the "evening
       * practice". Mirrored for the widget in lib/widgetSync.ts.
       */
      ...eveningLater,
    }] : []),
    ...(eveningExtraLevel ? [extraCard("evening", eveningExtraLevel, eveningExtraDone)] : []),
    // Reflection cards lead the morning (default second, right after Morning).
    // One card per reflection newsletter the user follows — each its own card +
    // dot, opening that source's reading directly (and marking it read).
    ...reflections.filter((r) => !(r.source === "payg" && sideHasPayg)).map((r) => {
      const url = reflectionSourceUrl(r.source);
      // A map, not a chain: a chain's final `: markVtsRead` would have marked
      // the Dean's Commentary read when someone opened Sojourners.
      const MARK_READ: Record<TrackedReflection, () => void> = {
        cac: markCacRead, fdd: markFddRead, ssje: markSsjeRead, vts: markVtsRead,
        nouwen: markNouwenRead, sojo: markSojoRead, grist: markGristRead, avgepis: markAvgEpisRead,
        // Never called: Pray As You Go opens the player, which marks it once
        // it has been heard. The map has to be complete, so it points at the
        // same mark rather than a no-op that could hide a wiring mistake.
        payg: markPaygRead,
        taizeprayer: markTaizePrayerRead,
      };
      const mark = MARK_READ[r.source];
      const scrapedTitle = r.source === "cac" ? cacTitle : r.source === "vts" ? vtsTitle : r.source === "payg" ? paygTitle : "";
      // Two sources open INSIDE Phoebe and mark themselves read there: VTS,
      // whose text we have permission to carry (vts-reading.tsx), and Pray As
      // You Go, which is heard rather than read — its route hands the day's
      // session to the audio player (reflect-payg.tsx). Everything else opens
      // the publisher's own page.
      const inApp = reflectionInAppRoute(r.source);
      const isVts = r.source === "vts";
      const waitingForUpdate = isVts && vtsWaitingForUpdate;
      return {
        key: `reflect-${r.source}`, slot: "morning" as CustomSlot, emoji: REFLECTION_EMOJI[r.source], rgb: "96,141,209", done: r.done, href: inApp ?? "",
        onUnlog: () => unlogReflectionToday(r.source),
        title: PUBLICATION_NAME[r.source],
        blurb: waitingForUpdate
          ? t("rhythm.vts_waiting", { defaultValue: "Waiting for update" })
          : (scrapedTitle || (r.done ? kept : t("rhythm.blurb_reflect", { defaultValue: "A few minutes with the day's word" }))),
        blurbCycle: undefined,
        // Faded, non-actionable — same treatment the evening card uses before
        // its own open hour. laterLabel doubles as the CTA/hero text; the
        // blurb above already carries the "Waiting for update" line, so this
        // just needs to be non-empty for the faded state to render correctly.
        ...(waitingForUpdate ? { later: true, laterLabel: t("rhythm.vts_waiting", { defaultValue: "Waiting for update" }) } : {}),
        // BUG FIXED (CAC/FDD/SSJE only): `mark()` — the actual read-tracking
        // call that flips this card's dot — used to fire HERE, immediately
        // at tap time, completely bypassing openExternalThenMarkRead's whole
        // "wait for the browser to actually close" mechanism (it was handed
        // `swellHaptic`, a haptic buzz with no read-tracking effect, as its
        // "markRead" callback — so on close all that happened was a
        // vibration; the dot had already flipped the instant they tapped
        // "Read"). This is what "the reflection animation isn't waiting
        // until I come back" was — the wait-for-close mechanism itself
        // works correctly (verified: the reader-view Swift path already
        // fires its dismiss event properly), this card just never actually
        // used it for the thing that mattered. VTS has no onClick at all —
        // it navigates via href and marks read itself once the reader is
        // actually stepped through (see vts-reading.tsx).
        // savedHtml: this morning's copy, when the walk got one. CAC and the
        // Dean's Commentary can take five seconds to reach live; a warmed copy
        // renders at once. Read SYNCHRONOUSLY here — the store is async and on
        // web the open has to happen inside the tap's own tick.
        ...(inApp ? {} : { onClick: () => openExternalThenMarkRead(url, () => { mark(); swellHaptic(); }, { reader: true, savedHtml: warmedHtml(url) }) }),
        // "Listen" for the one that is heard rather than read.
        cta: r.source === "payg" ? t("rhythm.listen", { defaultValue: "Listen" }) : t("rhythm.read", { defaultValue: "Read" }), later: false,
      };
    }),
    // Per-side Contemplative Prayer — Morning / Evening Contemplation, each its
    // own card at its slot, completed independently (a sit from this card clears
    // THIS side; ?side= tells the timer which). Evening stays in Next even after
    // the morning sit met the daily minutes goal.
    // Manual log method (owner: "log method... either timer or manual log")
    // only applies to the silent sit — Breathing Together keeps its own guided
    // breath flow regardless. When on, the card marks itself done on tap
    // instead of opening the countdown timer.
    ...(morningContemplationActive ? [{
      key: "contemplation-morning", slot: "morning" as CustomSlot, emoji: namedSide("morning")?.emoji ?? (sideIsCreation("morning") ? "🌍" : "🕯️"), rgb: "62,124,122", done: morningContemplationDone,
      // Breathing Together → the breath for this side; silent + timer → the sit
      // timer at THIS SIDE's length (?sit=N), skipping the length picker;
      // silent + manual → no navigation, just marks the sit done.
      href: namedSide("morning") ? namedSide("morning")!.href
        : sideIsCreation("morning") || contemplationLogMethod === "timer" ? (sideIsCreation("morning") ? "/cobreathe?side=morning" : `/contemplation?begin=1&side=morning&sit=${sideSitMin("morning")}`) : "",
      // Manual marks a SILENT sit only. A named practice (Pray As You Go,
      // Visio, the Rosary…) opens its own page and keeps itself; marking a
      // sit here celebrated it without the practice being done (2026-09-28).
      ...(!namedSide("morning") && !sideIsCreation("morning") && contemplationLogMethod === "manual" ? { onClick: () => markContemplationSideDone("morning", "silent") } : {}),
      // Reading is logged in its sheet, not by marking the sit done — so this
      // spread comes AFTER the manual one and wins for that kind.
      ...(sideKind("morning") === "reading" ? { onClick: () => setReadingSheetOpen(true) } : {}),
      // A walk side has no page (href ""): it logs in the same sheet the
      // standing walk card opens. It had no tap at all in timer mode, and in
      // manual mode marked a silent sit the walk side never reads.
      ...(sideKind("morning") === "walk" ? { onClick: () => setLogAnchorId("walk") } : {}),
      title: namedSide("morning")?.title ?? (sideIsCreation("morning") ? creationTitle("morning") : t("rhythm.card_morning_contemplation", { defaultValue: "Morning Contemplation" })),
      blurb: namedSide("morning")?.blurb ?? (sideIsCreation("morning") ? creationBlurb(morningContemplationDone) : contemplationBlurbFor(morningContemplationDone, sideSitMin("morning"))),
      cta: !namedSide("morning") && !sideIsCreation("morning") && contemplationLogMethod === "manual" ? t("rhythm.mark_done", { defaultValue: "Mark done" }) : t("rhythm.begin", { defaultValue: "Begin" }), later: false,
      // Breathing Together, once done, just reads as kept (checked) like the other
      // rhythm cards — no "breathe again" repeat CTA. Silent contemplation keeps
      // "Sit again" (it has no ceiling) unless it's a manual mark (nothing to redo).
      // A CHECK, NOT A REPEAT (owner: "lets change the contemplation card cta
      // in done from sit again to a check"). With no doneCta the card renders
      // the same ✓ every other kept practice shows — and that ✓ is the unlog
      // control, so a mis-tap is undoable here exactly as it is elsewhere.
      // Sitting again is still a tap on the card itself; it just stops being
      // the loudest thing on a card whose work is finished.
    }] : []),
    ...(eveningContemplationActive ? [{
      key: "contemplation-evening", slot: "evening" as CustomSlot, emoji: namedSide("evening")?.emoji ?? (sideIsCreation("evening") ? "🌍" : "🕯️"), rgb: "62,124,122", done: eveningContemplationDone,
      href: namedSide("evening") ? namedSide("evening")!.href
        : sideIsCreation("evening") || contemplationLogMethod === "timer" ? (sideIsCreation("evening") ? "/cobreathe?side=evening" : `/contemplation?begin=1&side=evening&sit=${sideSitMin("evening")}`) : "",
      // Manual marks a SILENT sit only. A named practice (Pray As You Go,
      // Visio, the Rosary…) opens its own page and keeps itself; marking a
      // sit here celebrated it without the practice being done (2026-09-28).
      ...(!namedSide("evening") && !sideIsCreation("evening") && contemplationLogMethod === "manual" ? { onClick: () => markContemplationSideDone("evening", "silent") } : {}),
      // Reading is logged in its sheet, not by marking the sit done — so this
      // spread comes AFTER the manual one and wins for that kind.
      ...(sideKind("evening") === "reading" ? { onClick: () => setReadingSheetOpen(true) } : {}),
      // A walk side has no page (href ""): it logs in the same sheet the
      // standing walk card opens. It had no tap at all in timer mode, and in
      // manual mode marked a silent sit the walk side never reads.
      ...(sideKind("evening") === "walk" ? { onClick: () => setLogAnchorId("walk") } : {}),
      title: namedSide("evening")?.title ?? (sideIsCreation("evening") ? creationTitle("evening") : t("rhythm.card_evening_contemplation", { defaultValue: "Evening Contemplation" })),
      blurb: namedSide("evening")?.blurb ?? (sideIsCreation("evening") ? creationBlurb(eveningContemplationDone) : contemplationBlurbFor(eveningContemplationDone, sideSitMin("evening"))),
      cta: !namedSide("evening") && !sideIsCreation("evening") && contemplationLogMethod === "manual" ? t("rhythm.mark_done", { defaultValue: "Mark done" }) : t("rhythm.begin", { defaultValue: "Begin" }), ...eveningLater,
      // See the morning card above — the ✓ is the whole done state.
    }] : []),
    // SOLO "Silence" goal card — ONE card with a PROGRESS BAR of today's
    // minutes toward the daily goal. Shown whenever a goal is set and NEITHER
    // side carries a contemplation card (all guests; signed-in users who set
    // only the minutes goal on the Silence step) — a saved goal must always be
    // visible somewhere. ALSO shown when Breathing Together (the breath) is the
    // active style even though a per-side card IS present: unlike a silent
    // sit's blurb (which names that side's length), the Breathing Together card's
    // blurb never mentions minutes or the daily goal at all, so the goal
    // progress ("N of M min today") would otherwise be invisible everywhere.
    // Signed-in minutes come from the server's sit stats. Begin opens the timer
    // straight at the goal length; past goal it stays tappable to sit again.
    // MIRRORS useRhythmState.silenceGoalCardActive exactly (per-side SILENT
    // sits suppress; every other kind coexists with the goal) — these two must
    // agree or the dot/count disagree with the card.
    ...(contemplationGoalMin > 0 && !(
      (morningContemplationActive && morningContemplationKind === "silent") ||
      (eveningContemplationActive && eveningContemplationKind === "silent")
    ) ? [{
      key: "silence", slot: "anytime" as CustomSlot, emoji: "🕯️", rgb: "62,124,122",
      done: contemplationMin >= contemplationGoalMin,
      // The daily goal is an accumulation target for the whole day — NOT the
      // length of a single sit. A 60-min goal must never open a 60-min timer;
      // a session's default length is capped at SESSION_SIT_CAP (20). The user
      // can still pick longer explicitly in the timer's own length dropdown.
      href: `/contemplation?begin=1&sit=${Math.min(contemplationGoalMin, SESSION_SIT_CAP)}`,
      title: t("rhythm.card_silence", { defaultValue: "Contemplation" }),
      // Owner: "when contemplative prayer is in done, it should say x of x
      // minutes." The minutes STAY once the goal is met — this is the one
      // card in the rhythm with a real number behind it, and blanking the
      // line at the finish threw away the only thing it could say that the
      // ✓ doesn't. (It read as an empty second line for a while under an
      // earlier "take out the sit-again stuff" pass; that removed a
      // repeat-CTA blurb, not the count.) Same string either side of the
      // goal, so the line doesn't change shape when it's reached — and it
      // keeps counting past it: sit 25 toward 20 and it says so.
      blurb: t("rhythm.silence_of_goal", { current: contemplationMin, goal: contemplationGoalMin, defaultValue: `${contemplationMin} of ${contemplationGoalMin} min today` }),
      progress: { current: contemplationMin, goal: contemplationGoalMin },
      cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
      // See the morning card above — the ✓ is the whole done state.
    }] : []),
    // The active novena — one card while it's in progress, gone once the
    // final day is marked done (novenaActive drops the moment the server
    // flips status to "completed"). Progress bar counts completed days
    // (currentDay - 1) toward dayCount, same pattern as the silence goal card.
    // Placed ahead of the optional practices below (not after them): those
    // often share this same "anytime" slot rank, and Next's cap (maxUpcoming,
    // see dashboard.tsx) slices off whatever falls past position 7 — a novena
    // the person deliberately started is the one card that should never be
    // the thing silently pushed out by a passive add-on practice.
    ...(novenaActive && novena && !novenaReplacesMorning && !novenaReplacesEvening ? [{
      key: "novena", slot: "anytime" as CustomSlot, emoji: "🕊️", rgb: "150,120,90", done: novenaDone,
      onUnlog: () => unlogNovenaToday(),
      href: "/novena",
      title: novena.title,
      blurb: novenaDone
        ? kept
        : t("rhythm.novena_day_of", { day: novena.currentDay, count: novena.dayCount, defaultValue: `Day ${novena.currentDay} of ${novena.dayCount}` }),
      progress: { current: novena.currentDay - 1, goal: novena.dayCount },
      alwaysShowProgress: true,
      cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
    }] : []),
    // The active reading plan, riding "anytime" alongside the novena above
    // for the same reason: it is a card the person deliberately started, so
    // it sits AHEAD of the optional practices below rather than competing
    // with them for the last of Next's seven places.
    ...(readingPlanActive && readingPlan && !readingPlanReplacesMorning && !readingPlanReplacesEvening ? [{
      key: "reading-plan", slot: "anytime" as CustomSlot, emoji: "📖", rgb: "150,120,90", done: readingPlanDone,
      onUnlog: () => unlogReadingPlanToday(readingPlan.planId),
      href: "/reading-plan",
      title: readingPlan.title,
      blurb: readingPlanDone
        ? kept
        : t("rhythm.plan_day_of", { day: readingPlan.currentDay, count: readingPlan.dayCount, defaultValue: `Day ${readingPlan.currentDay} of ${readingPlan.dayCount}` }),
      progress: { current: readingPlan.currentDay - 1, goal: readingPlan.dayCount },
      alwaysShowProgress: true,
      cta: t("rhythm.begin", { defaultValue: "Begin" }), later: false,
    }] : []),
    // Optional practices ride at the time of day the user chose for each.
    ...(cobreatheActive && !(creationStyle && (morningContemplationActive || eveningContemplationActive)) ? [{ ...cobreatheCard, slot: cobreatheSlot }] : []),
    ...(listeningActive ? [{ ...listeningCard, slot: listeningSlot }] : []),
    ...(walkActive ? [{ ...walkCard, slot: walkSlot }] : []),
    ...(visioActive ? [{ ...visioCard, slot: getPracticeSlot("visio") }] : []),
    ...(spiritualsActive ? [{ ...spiritualsCard, slot: getPracticeSlot("spirituals") }] : []),
    ...(iconsActive && !sideHasIcons ? [{ ...iconsCard, slot: getPracticeSlot("icons") }] : []),
    ...(rosaryActive && !sideHasRosary ? [{ ...rosaryCard, slot: getPracticeSlot("rosary") }] : []),
    // Only on days that carry a commemoration — see hagiographyShown.
    ...(hagiographyShown ? [{ ...hagiographyCard, slot: "anytime" as const }] : []),
    /**
     * Only when lectio is a LAYOUT card, not when it is a side's kind — a side
     * that prays Lectio already draws its own card, and both would show the
     * same practice twice on one screen.
     */
    ...(lectioActive && !sideHasLectio ? [{ ...lectioCard, slot: getPracticeSlot("lectio") }] : []),
    // Only while something is waiting or it was read today (owner) — see taizeShown.
    ...(taizeShown ? [{ ...taizeCard, slot: getPracticeSlot("taize") }] : []),
    // A weekly comment belongs to no hour in particular, like its sibling.
    ...(andrewsShown ? [{ ...andrewsCard, slot: "anytime" as const }] : []),
    ...weeklyCards.map((c) => ({ ...c, slot: "anytime" as const })),
    // No slot lookup: it isn't a scheduled practice, it's post that arrived.
    ...(groupReflectionCard ? [{ ...groupReflectionCard, slot: "anytime" as CustomSlot }] : []),
    // Prayer List is a standalone "anytime" practice — it left the
    // morning/evening sides entirely (owner, 2026-08-26: "take your prayer
    // list out of the morning and evening side"), so the card no longer moves
    // with a slot pick. (The separate bottom-of-home PrayerListSection block
    // was removed (owner) — this Next/Done routine card is the only
    // home-screen surface left; full access lives at the header pill.)
    ...(prayerListActiveCard ? [{ ...prayerListCard, slot: "anytime" as CustomSlot }] : []),
    // complineActive already folds in the after-7pm gate (useRhythmState.ts)
    // — fixed to "evening" since there's no earlier time it could ever show.
    ...(complineActive ? [{ ...complineCard, slot: "evening" as CustomSlot }] : []),
    ...(noondayActive ? [{ ...noondayCard, slot: "midday" as CustomSlot }] : []),
    ...(studyActive ? [{ ...studyCard, slot: "anytime" as CustomSlot }] : []),
    // `anchorOnDay` — a custom practice can be scoped to weekdays (a community
    // meal, say). On an off day it simply isn't part of the rhythm — no card,
    // and nothing downstream counting a dot it can never fill.
    ...customAnchors.filter((a) => !a.skipped && anchorOnDay(a)).map((a) => ({ ...customCard(a), slot: a.slot })),
    /**
     * READING — a book, with a progress bar through it (owner: "just like the
     * contemplation card in the daily flow, which has a progress bar … page
     * thirty two of two hundred and thirty five").
     *
     * No href: the log is a POPUP (owner), so the card opens ReadingBookSheet
     * rather than navigating. The sheet handles both states — setting the book
     * up the first time, and asking for a page after that.
     *
     * `alwaysShowProgress` because this bar measures the BOOK, not today: it
     * would be wrong for it to vanish the moment a page is logged, which is
     * exactly when someone wants to see how far in they are. Same reason the
     * novena's day count carries the flag.
     */
    ...(readingActive ? [{
      key: "reading", slot: getPracticeSlot("reading"), emoji: "📚", rgb: "108,140,180",
      done: readingDone,
      onClick: () => setReadingSheetOpen(true),
      onUnlog: () => { unlogReadingToday(); unmarkPracticeDoneToday("reading"); },
      title: readingBook ? readingBook.title : t("rhythm.card_reading", { defaultValue: "Reading" }),
      blurb: readingBook
        ? t("rhythm.blurb_reading_page", {
            defaultValue: "Page {{page}} of {{total}}",
            page: readingBook.currentPage, total: readingBook.totalPages,
          })
        : t("rhythm.blurb_reading_setup", { defaultValue: "Start a book" }),
      ...(readingBook ? { progress: { current: readingBook.currentPage, goal: readingBook.totalPages }, alwaysShowProgress: true } : {}),
      cta: t("rhythm.log", { defaultValue: "Log" }), later: false,
    }] : []),
    ...(podcastsActive ? [{
      key: "podcasts", slot: "afternoon" as CustomSlot, emoji: "🎙️", rgb: "150,120,150", done: podcastsDone, href: "/podcast-log",
      onUnlog: () => unmarkPracticeDoneToday("podcasts"),
      title: t("rhythm.card_podcasts", { defaultValue: "Podcasts" }),
      blurb: podcastsDone ? kept : t("rhythm.blurb_podcasts", { defaultValue: "Log what you listened to" }),
      cta: t("rhythm.log", { defaultValue: "Log" }), later: false,
    }] : []),
    // The Examen is an end-of-day reflection — it belongs to evening. Suppressed
    // when the evening anchor itself IS the Examen (getSideLevel === "examen"):
    // that's already rendered above as the "evening" card (retitled "The Examen"
    // by officeTitle), so this standalone add-on card would otherwise double it.
    ...(examenActive && getSideLevel("morning") !== "examen" && getSideLevel("evening") !== "examen" ? [{ ...examenCard, slot: examenSlot }] : []),
    // Prayer List is NOT a routine anchor — no card here. It's already woven
    // into the offices (BCP office / Simple Guided Prayer / Psalms) as
    // slides, and gets its own dedicated section on the home screen (see
    // PrayerListSection in dashboard.tsx) rather than a Next/Done rhythm row.
    /**
     * A PRACTICE YOU DID THAT ISN'T IN YOUR RHYTHM — shown in Done, today only.
     *
     * Owner: "what if anytime you complete an extra practice it goes into your
     * done category on the home screen, if it wasnt in your routine … like if
     * you went to the practices page and did a practice that wasnt in your
     * routine … but it wouldnt be in your routine tomorrow, just shows in done
     * today."
     *
     * Until now the Practices page could log a real practice and the home had
     * nothing to say about it: no card exists for a practice the layout doesn't
     * carry, so the day you sat with an icon or walked was invisible on the
     * very screen that reports the day.
     *
     * Three things this deliberately is NOT:
     *   • not in Next — it is already done, so it never asks to be done again;
     *   • not in the layout — nothing is written, so tomorrow it is simply gone
     *     (the flag behind it is per-day, and that is the whole mechanism);
     *   • not counted — the dots, the anchor total and "the day is kept" all
     *     read the rhythm's own practices in useRhythmState. An extra is not
     *     part of the rhythm, so counting it would let a practice you were
     *     never asked for fill a dot for one you were.
     *
     * `inRhythm` has to know about a practice serving as a SIDE's contemplation
     * as well as having its own card — otherwise Lectio as your evening
     * practice would draw its side card AND an extra, twice for one reading.
     */
    ...(() => {
      const sideHasKind = (kind: string) =>
        (morningContemplationActive && sideKind("morning") === kind)
        || (eveningContemplationActive && sideKind("evening") === kind);
      const inRhythm: Partial<Record<OptionalPractice, boolean>> = {
        examen: examenActive || getSideLevel("morning") === "examen" || getSideLevel("evening") === "examen",
        listening: listeningActive || sideHasKind("audio"),
        reading: readingActive || sideHasKind("reading"),
        walk: walkActive || sideHasKind("walk"),
        visio: visioActive || sideHasKind("visio"),
        // lectioActive TOO — every other entry here ORs the layout flag with
        // the side kind, and this one omitted it. So someone with Lectio as a
        // STANDALONE practice got two identical "Lectio Divina" rows in Done:
        // the rhythm's own card and an extra. Exactly the double this map
        // exists to prevent.
        lectio: lectioActive || sideHasKind("lectio"),
        podcasts: podcastsActive,
        icons: iconsActive || sideHasKind("icons"),
        spirituals: spiritualsActive,
        rosary: rosaryActive || sideHasKind("rosary"),
      };
      // Prayer List is left out on purpose — it has its own home section
      // rather than a rhythm row (see the note just above).
      const meta: Array<{ key: OptionalPractice; emoji: string; title: string; href?: string }> = [
        { key: "examen", emoji: "🌗", title: t("rhythm.card_examen", { defaultValue: "The Examen" }), href: "/examen" },
        { key: "listening", emoji: "🎵", title: t("rhythm.card_listening", { defaultValue: "Audio Divina" }), href: "/listening" },
        { key: "reading", emoji: "📚", title: t("rhythm.card_reading", { defaultValue: "Reading" }) },
        { key: "walk", emoji: "🚶🏽", title: t("rhythm.card_walk", { defaultValue: "Contemplative Walk" }) },
        { key: "visio", emoji: "🖼️", title: t("rhythm.card_visio", { defaultValue: "Visio Divina" }), href: "/visio" },
        { key: "lectio", emoji: "📜", title: t("rhythm.card_lectio", { defaultValue: "Lectio Divina" }), href: "/lectio" },
        { key: "podcasts", emoji: "🎙️", title: t("rhythm.card_podcasts", { defaultValue: "Podcasts" }), href: "/podcast-log" },
        { key: "icons", emoji: "🪟", title: t("rhythm.card_icons", { defaultValue: "Praying with Icons" }), href: "/icon-prayer" },
        { key: "spirituals", emoji: "🎶", title: t("rhythm.card_spirituals", { defaultValue: "Spirituals" }), href: "/spirituals" },
        { key: "rosary", emoji: "📿", title: t("rhythm.card_rosary", { defaultValue: "Rosary" }), href: "/rosary" },
      ];
      return meta
        .filter((m) => !inRhythm[m.key] && hasPracticeDoneToday(m.key))
        .map((m) => ({
          key: `extra-practice-${m.key}`,
          slot: "anytime" as CustomSlot,
          emoji: m.emoji,
          rgb: "150,140,160",
          done: true,
          ...(m.href ? { href: m.href } : {}),
          onUnlog: () => unmarkPracticeDoneToday(m.key),
          title: m.title,
          blurb: kept,
          cta: t("rhythm.log", { defaultValue: "Log" }),
          later: false,
        }));
    })(),
    /**
     * A NEWSLETTER YOU READ THAT ISN'T IN YOUR RHYTHM — Done, today only, and
     * only after a REAL read.
     *
     * Owner: "if it is a newsletter, make sure they read it for more the 10
     * seconds before putting it in done … this is only if its a newsletter not
     * in their routine. if it was in their routine in next just opening moves
     * it to done."
     *
     * So the bar is deliberately asymmetric, and that asymmetry is the point:
     * a newsletter you CHOSE is kept by opening it — you already decided it is
     * part of your day. One you merely wandered into from the Reflections menu
     * has to earn the row, or a tap and an immediate back-swipe would decorate
     * the day with something nobody read.
     *
     * The span comes from the reader's own open→close (lib/openExternal), which
     * is the only honest measure available here. When nothing measured it — a
     * plain web tab, or a surface that marks on open — there is no evidence of
     * a real read, so no card. Silence is not a pass.
     */
    ...(() => {
      const EXTRA_READ_MS = 10_000;
      const inRhythm = new Set(reflections.map((r) => r.source));
      return (["cac", "fdd", "ssje", "nouwen", "sojo", "grist", "payg", "taizeprayer", "avgepis", "vts"] as TrackedReflection[])
        .filter((src) => !inRhythm.has(src)
          && hasReadReflectionToday(src)
          && (reflectionDwellMsToday(src) ?? 0) >= EXTRA_READ_MS)
        .map((src) => {
          /**
           * A PUBLISHER'S URL IS NOT AN href (owner, 2026-09-19: "For some
           * reason when Taize prayer is in done it doesn't open" — and "But I
           * can click the card in practice and it opens", which is what
           * placed it here rather than in the card itself).
           *
           * This row used `href: inAppRoute ?? reflectionSourceUrl(src)`, and
           * for every source that opens at its publisher's own page — Taizé,
           * CAC, SSJE, Nouwen, Sojourners, Grist, Forward Day by Day — that
           * put an https:// address into a wouter <Link>, which pushStates a
           * cross-origin value and throws. The card looked ordinary and did
           * nothing. Only VTS and Pray As You Go, which have real in-app
           * routes, ever worked.
           *
           * So: an in-app route stays an href; everything else opens the way
           * its own rhythm card opens it, in Phoebe's reader.
           */
          const inApp = reflectionInAppRoute(src);
          const url = reflectionSourceUrl(src);
          return {
            key: `extra-reflect-${src}`,
            slot: "anytime" as CustomSlot,
            emoji: REFLECTION_EMOJI[src],
            rgb: "150,140,160",
            done: true,
            href: inApp ?? "",
            ...(inApp || !url ? {} : { onClick: () => openExternalThenMarkRead(url, () => markReflectionRead(src), { reader: true, savedHtml: warmedHtml(url) }) }),
            onUnlog: () => unlogReflectionToday(src),
            title: PUBLICATION_NAME[src],
            blurb: kept,
            cta: t("rhythm.read", { defaultValue: "Read" }),
            later: false,
          };
        });
    })(),
    // The day's saint, read from the feast line by someone who does NOT keep
    // the hagiography card: it still lands in Done (owner, 2026-09-12). The
    // card itself covers the subscribed case (hagiographyShown).
    ...(hagiographyUrl && hagiographyDone && !hagiographyShown ? [{
      key: "extra-hagiography",
      slot: "anytime" as CustomSlot,
      emoji: "📜",
      rgb: "150,130,175",
      done: true,
      onClick: () => openExternalThenMarkRead(hagiographyUrl, () => markHagiographyRead(), { reader: true, action: feastQuizAction(hagiographyUrl, navigate) }),
      onUnlog: () => unmarkHagiographyToday(),
      title: hagiographyName ?? t("rhythm.card_hagiography", { defaultValue: "Lives of the Saints" }),
      blurb: kept,
      cta: t("rhythm.read", { defaultValue: "Read" }),
      later: false,
    }] : []),
  ];
  // The morning- and evening-slotted cards bookend the list (unchanged — a
  // stable sort on SLOT_RANK, since every card sharing a slot already carries
  // the same rank, so ties fall back to array order). The middle group
  // (anytime/midday/afternoon — the optional add-on practices) is instead
  // reordered to echo the sequence the user actually practiced them in
  // YESTERDAY, not today's fixed feature order: yesterdayOrderRank below maps
  // a card key to its position in that sequence; a card with no entry (never
  // done yesterday, or one of the day-only-tracked keys like a novena or a
  // custom anchor) falls after everything that DOES have one, per owner.
  const { data: yesterdayOrderData } = useQuery<{ order: string[] }>({
    queryKey: ["/api/me/yesterday-order"],
    queryFn: () => apiRequest("GET", "/api/me/yesterday-order"),
    staleTime: 5 * 60_000,
  });
  const yesterdayOrderRank = new Map((yesterdayOrderData?.order ?? []).map((key, i) => [key, i]));
  // One shared definition with the header dots and the widget (see
  // lib/practiceOrderLearning dayGroupFor): a publication counts as morning
  // however it is slotted, so "newsletters second" reaches Taizé, Andrew's and
  // the weeklies too — all three are slotted "anytime" and could never rise out
  // of the middle group before (audit, 2026-09-06).
  const cardGroup = (c: { key: string; slot: CustomSlot }): number => dayGroupFor(c.key, c.slot);
  // Yesterday's real order applies WITHIN every slot group, not only the
  // anytime/midday/afternoon middle one.
  //
  // Owner: "I'll do contemplation first and then Dean's Commentary, and they
  // show up 2nd and 4th the next day." Both of those cards are slotted
  // "morning" — per-side Contemplation, and every reflection card — so the
  // old `ga === 1` condition skipped them: the two practices most likely to
  // be done back-to-back were exactly the two that could never reorder.
  //
  // Slot grouping stays the OUTER sort on purpose, even though the feed now
  // reports the offices too (owner: "there should be endpoints in that when
  // they're completed"), so nearly every card can rank.
  //
  // Letting rank win outright reads wrong the moment a day is incomplete: skip
  // Morning Prayer yesterday but pray Compline, and Compline is the only
  // ranked card — so it sits at the top of the list at 8am, above the morning
  // office you're about to pray. Grouping first keeps morning above evening
  // always, and orders WITHIN each group by what actually happened, which is
  // where the owner's report lives (Contemplation and Dean's Commentary are
  // both morning-slotted). A card with no record keeps its slotted place,
  // after the ones that have one.
  /**
   * NEWSLETTERS ARE ALWAYS SECOND (owner, 2026-09-06: "make newsletters show
   * up second after the morning practice").
   *
   * Their base position already was second — the reflection cards are built
   * straight after the morning anchor — but yesterday's real order below could
   * lift any other morning-slotted card above them (Visio sat second all
   * morning because it ranked and the newsletter didn't). Pinning is deliberate
   * and narrow: the morning anchor first, then every daily or weekly
   * publication, then everything else in yesterday's order as before. The
   * owner's earlier "Contemplation and Dean's Commentary show up 2nd and 4th
   * the next day" still governs the cards this doesn't name.
   */
  const pinRank = (key: string, slot?: string | null): 0 | 1 | 2 =>
    // The morning anchor by any of its keys — a no-office rhythm is led by its
    // contemplation, and the newsletter must not outrank it (audit). A plan in
    // replace-mode wears the bare key here and names its side in the slot, so
    // the slot has to come with it.
    isMorningAnchor(key, slot) ? 0
      : (key.startsWith("reflect-") || key.startsWith("w:") || key === "taize" || key === "andrews") ? 1
      : 2;
  const sortedCards = rawCards
    .map((c, idx) => ({ c, idx }))
    .sort((a, b) => {
      const ga = cardGroup(a.c), gb = cardGroup(b.c);
      if (ga !== gb) return ga - gb;
      const pa = pinRank(a.c.key, a.c.slot), pb = pinRank(b.c.key, b.c.slot);
      if (pa !== pb) return pa - pb;
      const ra = yesterdayOrderRank.has(a.c.key) ? yesterdayOrderRank.get(a.c.key)! : Infinity;
      const rb = yesterdayOrderRank.has(b.c.key) ? yesterdayOrderRank.get(b.c.key)! : Infinity;
      if (ra !== rb) return ra - rb;
      return a.idx - b.idx; // stable tiebreak — original base order
    })
    .map((x) => x.c);
  // Time-gate each slotted card: you can't complete a practice before its slot's
  // window opens (Midday 10 AM, Afternoon 2 PM, Evening 5 PM). Morning + Anytime
  // are always open. A gated card stays a quiet, non-tappable "Later" card (the
  // existing `later` treatment) until its window arrives — no time on the pill.
  // No slot-window "Later" state any more (owner: "we don't want any cards
  // to be later and faded anymore — all available"). Slots still ORDER the
  // day; they no longer gate it.
  /**
   * Pull this morning's saved copies into memory so a tap can read them
   * synchronously — see lib/warmedPages for why it cannot be a lookup at tap
   * time. Reflections only: these are the pages that keep people waiting.
   */
  useEffect(() => {
    void warmPages(reflections.map((r) => reflectionSourceUrl(r.source)));
  }, [reflections]);

  const cards = sortedCards;

  // When a dedicated office hero is supplied (the beta home), the office shows
  // as that full hero instead of a practice row. The hero is the next office to
  // pray: morning while it's still undone, otherwise evening. We drop the hero's
  // side from the rows; the OTHER side stays as a small row (e.g. evening drops
  // small in the list when morning isn't done yet).
  // Morning leads as the office hero until it's prayed. After morning, the day
  // belongs to reflection → contemplation (small cards); the evening office
  // stays a quiet "later" card and only becomes the hero from 5 PM on (matches
  // the splash + the dashboard "what's next" hero — Evening never leads earlier).
  /**
   * THE USER'S OWN ORDER outranks the built-in slot order (owner: practices
   * are standalone "and then you as the user order them"). Cards the saved
   * order doesn't know keep build order at the end.
   *
   * SORT FIRST, THEN COLOUR (owner: "make sure the shading of the ctas are in
   * the vertical custom order"). Colour used to be assigned by BUILD position
   * and the list sorted afterwards — deliberately, so dragging a card up
   * wouldn't repaint the rhythm. But that guarantee is what broke the ramp:
   * the accent no longer descends in the order the person actually sees, so a
   * list read top to bottom showed its greens shuffled. The ramp is a property
   * of POSITION IN THE LIST, so it has to be read off the sorted list. A drag
   * now does re-shade the cards it moves past, which is the correct behaviour
   * — the gradient belongs to the column, not to the practice.
   */
  /**
   * BUILT-IN ORDER, not the person's drag order (owner: "let's turn back the
   * ordering of cards based on what order the user uses — I have never seen
   * this working on my account", and "morning anchor first always").
   *
   * The saved order kept ranking a practice above the morning anchor, and the
   * ordering it was meant to express never once behaved for him. The built-in
   * order is the day's own shape — morning first, then the anytime practices,
   * then the evening — which is what "morning anchor first" asks for and what
   * the slot ranks already encode. The saved order is still WRITTEN (the flat
   * list's drag), it is simply no longer what the surfaces read.
   */
  // The learned order runs INSIDE the day's shape, never over it: slot group
  // first (so evening stays last), then the helper's own tiers — morning
  // anchor, newsletters, then the habit. Before this it re-sorted the whole
  // list and put any practice the log had seen above every one it hadn't.
  const coloredCards = sortCardsByLearnedOrder(cards, (c) => cardGroup(c))
    .map((c, i, arr) => ({ ...c, rgb: rhythmGradientRgb(i, arr.length) }));
  /**
   * THE NOTIFICATION'S PRACTICE IS THE HERO (owner: "the ones they set as
   * their practices associated with their notification should be their
   * heroes"). The customizer's last slide binds each nudge to a practice;
   * the home leads with the morning notification's practice until the
   * evening window opens (5 PM), then the evening's.
   *
   * Empty target ("your usual practice"), a target that's done or whose slot
   * hasn't opened, or a target row that no longer exists all fall back to the
   * time-led hero below — the pre-notification behaviour, so nobody who never
   * touched the slide sees anything change.
   */
  const notifyHero = (() => {
    if (!renderOfficeHero) return null;
    const timeSide: "morning" | "evening" = hour >= EVENING_OPEN_HOUR ? "evening" : "morning";
    let target = "";
    try { target = localStorage.getItem(`phoebe:notify-target:${timeSide}`) ?? ""; } catch { /* private mode */ }
    if (!target || target === `side:${timeSide}`) return null;
    if (target === "side:morning" || target === "side:evening") {
      const sd = target.slice(5) as "morning" | "evening";
      const active = sd === "morning" ? morningActive : eveningActive;
      const done = sd === "morning" ? morningDone : eveningDone;
      return active && !done ? { kind: "side" as const, side: sd } : null;
    }
    const keys = rowIdToCardKeys(target);
    const card = coloredCards.find((c) => keys.includes(c.key));
    if (!card || card.done || card.later) return null;
    /**
     * ONLY AN ANCHOR IS EVER THE HERO (owner, looking at Audio Divina filling
     * the hero seat with a Log button: "it should only be the anchors").
     *
     * The notification's target still leads the day — it rides the TOP of the
     * Next list, which is what keeps the notification's promise that this is
     * where your day starts. It just doesn't become a billboard. A hero is the
     * home saying "this is the practice your day is built around", and a
     * log-only practice or a sacred-listening card is not that, however
     * legitimately it was notified.
     *
     * This generalises a rule that was already here for contemplation alone
     * ("if contemplation is one of the notification practices, don't make it a
     * hero — just have it at the top"). The same reasoning covers every
     * non-anchor; contemplation was simply the first one he saw.
     *
     * A side target — side:morning / side:evening — is handled above and DOES
     * take the hero, because that is the anchor by definition.
     */
    return { kind: "top" as const, card };
  })();
  /**
   * THE DAILY QUIZ COMES FIRST (owner, 2026-12-20: "have it actually be the
   * first thing to show up as a hero … even if they haven't done their morning
   * thing"). With the quiz in the routine and today's undone it takes the
   * hero seat ahead of the morning office and any contemplation hero; those
   * wait in the list as ordinary cards. The evening still takes the seat at
   * 4:30. The rule is DailyQuizHero's quizLeadsHome, which the home's Learn
   * section reads too. Only where heroes render, and only while today's quiz
   * card is actually in the list.
   */
  const quizFirst = !!renderOfficeHero
    && quizLeadsHome({ studyActive, studyDone, eveningActive, eveningDone, minutesNow, online })
    && coloredCards.some((c) => c.key === "study");
  const heroSide: "morning" | "evening" | null = quizFirst ? null :
    /**
     * THE NOTIFY TARGET IS NOT AN EXEMPTION FROM 4:30.
     *
     * The owner has asked for this twice — "the evening anchor should not have
     * a hero until 4:30pm", then "didn't I ask you not to have the hero until
     * 4:30pm?" — and both fixes gated the two arms below while leaving this
     * one, which is reached FIRST, with no clock check at all.
     *
     * It is not a perverse configuration either: an evening-only rhythm has
     * no `side:morning` or `extra:morning` row for the notify picker to seed
     * from, so the auto-seed falls to the first row in the person's order,
     * which is `side:evening` — stored under the MORNING key. Their 9am home
     * then led with Evening Prayer.
     *
     * A morning nudge pointing at an evening practice still works: it simply
     * doesn't get to make it the hero before the evening starts.
     */
    notifyHero?.kind === "side" && (notifyHero.side !== "evening" || minutesNow >= EVENING_HERO_AFTER)
      ? notifyHero.side
    /**
     * A PINNED PRACTICE NO LONGER COSTS THE HERO (owner: "not getting a hero",
     * with the recording showing Contemplation pinned first and the morning
     * practice sitting in the list beneath it).
     *
     * "top" is what a notification pointed at any non-anchor produces: the
     * practice rides the top of the list rather than becoming a billboard.
     * But suppressing the office hero as well left the whole home heroless —
     * which is what he was looking at. The two are not in conflict: the
     * morning or evening practice leads, and the pinned practice is first in
     * the list under it.
     */
    // Morning leads while it's still morning — past noon a not-yet-prayed
    // morning steps aside (matching the omitted morning card and the
    // dashboard's "what's next" gate). Evening takes the hero at 4:30
    // (owner: "evening shows hero at 4pm", then "the evening anchor should
    // not have a hero until 4:30pm"). The evening slot still OPENS at 4 —
    // the card is there and prayable; it just doesn't lead the screen yet.
    : (morningActive && !morningDone && hour < 12) ? "morning"
    : (eveningActive && minutesNow >= EVENING_HERO_AFTER && !eveningDone) ? "evening"
    /**
     * …AND IF NOTHING ELSE LEADS, an unprayed side practice does — whatever
     * the hour (owner: "restore hero cards for morning and evening practice",
     * "unless there is no hero").
     *
     * The two windows above leave a hole in the middle of the day: past noon
     * with the morning still unprayed, or any time before 4 PM once the
     * morning is kept, the home led with nothing at all. Stepping the morning
     * aside at noon is right while something else can take the lead; it is
     * not right when the alternative is no hero. Evening first — by the time
     * this applies the morning is usually behind you.
     */
    // …BUT THE EVENING STILL WAITS FOR 4:30. This fallback is what actually
    // put Evening Prayer at the top of the screen at 3:32pm after the gate
    // above was added: the gate was necessary and not sufficient, because
    // this arm fires "whatever the hour" and an unprayed evening always
    // matched it. The owner allowed the consequence in advance — "unless
    // there is no hero" — so between a kept morning and 4:30 the home now
    // leads with nothing, which is the point.
    : (eveningActive && !eveningDone && minutesNow >= EVENING_HERO_AFTER) ? "evening"
    : (morningActive && !morningDone) ? "morning"
    : null;
  // The same two lookups the offline split uses further down, defined here so
  // the hero can be judged by them too.
  const sideKindForKey = (key: string) => key.endsWith("morning") ? morningContemplationKind : key.endsWith("evening") ? eveningContemplationKind : null;
  const sideLevelForKey = (key: string) => key.endsWith("morning") ? getSideLevel("morning") : key.endsWith("evening") ? getSideLevel("evening") : null;
  /**
   * THE HERO IS TESTED FOR OFFLINE AVAILABILITY LIKE EVERY OTHER CARD (audit,
   * 2026-09-06). The hero is pulled OUT of visibleCards before the offline
   * split runs, so the one practice at the top of the screen — the biggest
   * card on the home — was never asked whether it works with no connection.
   * A side whose prayer is a newsletter, or the readings, would sit there
   * offline looking like the thing to do next. Refusing it the hero seat puts
   * it back in the ordinary list, where the split moves it to "Not available".
   */
  const heroSideUnavailableOffline = !online && heroSide !== null
    && !cardAvailableOffline(heroSide, sideLevelForKey(heroSide), sideKindForKey(heroSide));
  const showOfficeHero = !!renderOfficeHero && heroSide !== null && !heroSideUnavailableOffline;
  const officeHero = showOfficeHero ? renderOfficeHero!(heroSide!) : null;
  // Shade each card along the green→purple ramp by its position in the FULL day
  // order (so a card keeps its colour whether it's Next or Done, and the ramp
  // doesn't reshuffle as things get kept). The office hero keeps its own colour.
  // When the rhythm has NO office at all, the morning Contemplation card leads
  // the day as the hero — a big anchor card ABOVE the reflection — so a
  // contemplation-only rhythm still has a clear "start here". Only where heroes
  // render (renderOfficeHero present), while a contemplation sit is still undone.
  // Morning Contemplation leads all day; Evening Contemplation only takes the
  // hero from 4:30 on — mirroring the evening office, which never leads
  // earlier, and moving with it when that time changes.
  const noOffice = !morningActive && !eveningActive;
  const contemplationHero = (!!renderOfficeHero && noOffice)
    ? coloredCards.find((c) =>
        !c.done && (
          // Morning leads ONLY while it's still morning — exactly like the
          // office heroSide (past noon an undone morning steps aside; it never
          // sits as a giant hero at night). Evening takes the hero from 5 PM.
          (c.key === "contemplation-morning" && hour < 12) ||
          (c.key === "contemplation-evening" && minutesNow >= EVENING_HERO_AFTER)
        ))
    : undefined;
  // The generic card-hero seat: the notification's chosen practice when one
  // is set (and undone, and open), else the contemplation hero as before.
  // A "top"-kind target (contemplation) suppresses the contemplation hero
  // outright — otherwise a no-office rhythm's fallback would re-promote the
  // very card the owner said to keep small.
  // The hero seat when no office leads: the side's own contemplation, which IS
  // that side's anchor. A notification target never lands here any more — it
  // pins to the top of the list instead (see notifyHero).
  // Same test for the contemplation hero: an Audio Divina sit cannot be the
  // hero with no connection (its library is a stream).
  const cardHero = (quizFirst || notifyHero?.kind === "top") ? undefined
    : (contemplationHero && !online
        && !cardAvailableOffline(contemplationHero.key, sideLevelForKey(contemplationHero.key), sideKindForKey(contemplationHero.key)))
      ? undefined
      : contemplationHero;
  // Today's quiz in the hero seat (see quizFirst above). It used to lead only
  // once the morning was kept and nothing else did (2026-12-15); now it leads
  // first, so the office and contemplation heroes above stand down for it.
  const quizHero = quizFirst;
  // Whether SOME card leads the Next list as a hero (office, target, or contemplation).
  const heroLeads = !!officeHero || !!cardHero || quizHero;
  const unpinnedCards = showOfficeHero
    ? coloredCards.filter((c) => c.key !== heroSide)
    : cardHero
      ? coloredCards.filter((c) => c.key !== cardHero.key)
      : quizHero
        ? coloredCards.filter((c) => c.key !== "study")
        : coloredCards;
  // The pinned target leads the list as an ordinary small card.
  const visibleCards = notifyHero?.kind === "top"
    ? [notifyHero.card, ...unpinnedCards.filter((c) => c.key !== notifyHero.card.key)]
    : unpinnedCards;

  // Every undone practice stays in Next (never vanishes, never rolls to a
  // separate "Tomorrow" section — both read as confusing / data-loss). A card
  // whose slot hasn't opened yet is still shown, quietly, as a "Later" card
  // (handled above), so Next is simply "what's left of your rhythm today".
  //
  // The ONE exception (the general Tomorrow section was removed in ff092ee6 and
  // stays removed): a GUEST's morning office once noon has passed. An
  // un-prayed morning isn't "missed", and it isn't really "next" either — it
  // belongs to tomorrow morning — so from 12 PM on, the undone morning card
  // waits under a small "Tomorrow" divider at the bottom instead of sitting in
  // Next. It stays tappable (praying it anyway completes today's), and the new
  // day restores it to Next. Signed-in full-app users keep the no-Tomorrow rule.
  // The morning ANCHOR card — the office, or (when Breathing Together / a silent
  // sit IS the morning prayer, so there's no office) the morning contemplation
  // card. Past noon an undone morning anchor belongs to tomorrow morning, so it
  // waits under the "Tomorrow" divider rather than nagging in Next — exactly as
  // the office does.
  const morningAnchorKey = visibleCards.some((c) => c.key === "morning")
    ? "morning"
    : visibleCards.some((c) => c.key === "contemplation-morning")
      ? "contemplation-morning"
      : null;
  const guestMorningTomorrow = guest
    && hour >= 12
    && !!morningAnchorKey
    && visibleCards.some((c) => c.key === morningAnchorKey && !c.done);
  const tomorrowDisplay = guestMorningTomorrow
    ? visibleCards.filter((c) => c.key === morningAnchorKey)
    : [];
  // While the completion moment is pinned, the just-done card stays in Next
  // (that's the whole point — the user watches it finish there first).
  const pinnedKey = pinnedInNext ? celebrateKey : null;
  // Strictly undone cards — NOT the pinned-celebration inclusion above (that
  // card is actually done, just lingering in Next for the animation), and
  // not a guest's morning deferred to tomorrow (it isn't "left today"). Plus
  // the office/contemplation hero when it's leading — it's excluded from
  // visibleCards for rendering (see heroSide filter above) but is undone by
  // construction whenever it exists. This is the same "what's left of your
  // rhythm today" count the Next section shows, minus the pinned exception —
  // reported upward so callers (the iOS app-icon badge) can mirror it exactly
  // instead of hand-rolling a second, driftable copy of this logic.
  const remainingCount =
    visibleCards.filter((c) => !c.done && !(guestMorningTomorrow && c.key === morningAnchorKey)).length
    + (heroLeads ? 1 : 0);
  useEffect(() => {
    onRemainingCount?.(remainingCount);
  }, [remainingCount, onRemainingCount]);
  // ── The whole-routine swell ──────────────────────────────────────────────
  // Nothing left undone, AND we arrived here off a fresh completion
  // (celebrateKey — set by the practice we just came back from, read once at
  // mount): the practice that just finished was the LAST one. That earns the
  // app's one big sound — the chapel tone walked up its three octave steps so
  // you hear the progression climb — plus a haptic on each step.
  //
  // Gated on celebrateKey, not on remainingCount alone: without it, merely
  // opening the home on an already-finished day would replay the swell on
  // every visit. Gated on `ready` too, since remainingCount is 0 while the
  // rhythm queries are still settling and that zero means "unknown", not
  // "done". The ref makes it fire exactly once per mount.
  const sweptRef = useRef(false);
  useEffect(() => {
    if (sweptRef.current) return;
    if (!ready || !celebrateKey || remainingCount !== 0) return;
    sweptRef.current = true;
    playRoutineCompleteSwell();
  }, [ready, celebrateKey, remainingCount]);
  const upcomingDisplayAll = (() => {
    const all = visibleCards.filter((c) => (!c.done || c.key === pinnedKey) && !(guestMorningTomorrow && c.key === morningAnchorKey));
    if (maxUpcoming == null) return all;
    // Cap the Next section: never show more than `maxUpcoming` cards (the office
    // hero counts as one). The rest stay on /daily-progress.
    return all.slice(0, Math.max(0, maxUpcoming - (heroLeads ? 1 : 0)));
  })();
  /**
   * NOT AVAILABLE OFFLINE (owner, 2026-09-05): with no connection, anything in
   * the routine that needs one leaves Next for its own section after Done.
   * A side card is judged by what its practice IS (a newsletter-as-prayer
   * or Audio Divina need the network; an office, a sit, a saved reading do
   * not); everything else by its practice key.
   */
  const sideKindFor = (key: string) => key.endsWith("morning") ? morningContemplationKind : key.endsWith("evening") ? eveningContemplationKind : null;
  const sideLevelFor = (key: string) => key.endsWith("morning") ? getSideLevel("morning") : key.endsWith("evening") ? getSideLevel("evening") : null;
  const worksOffline = (c: { key: string }) => cardAvailableOffline(c.key, sideLevelFor(c.key), sideKindFor(c.key));
  const upcomingDisplay = online ? upcomingDisplayAll : upcomingDisplayAll.filter(worksOffline);
  // Everything kept today stays in the Done section all day — until the whole
  // day's rhythm is complete — so the home always reflects what's been prayed.
  /**
   * KEPT TODAY — but offline, a practice that needs a connection leaves Done
   * for "Not available" too (owner, 2026-09-06: "newsletters, even if they are
   * in done they should move to not available, because they would not be able
   * to be loaded").
   *
   * Reading this morning's reflection does not put it on the phone; tapping it
   * again offline opens the same web page and fails. A ✓ that cannot be
   * re-opened is a promise the app can't keep, so the card sits with the
   * others it can't reach — and the section shows on a day when everything
   * has already been kept, which is when he first looked for it and found
   * nothing.
   */
  const completedAll = visibleCards.filter((c) => c.done && c.key !== pinnedKey);
  const completedDisplay = online ? completedAll : completedAll.filter(worksOffline);
  const offlineUnavailable = online
    ? []
    : [...upcomingDisplayAll, ...completedAll].filter((c) => !worksOffline(c));
  const showDoneSection = (showStreak || showDone) && completedDisplay.length > 0;
  const showTomorrowSection = tomorrowDisplay.length > 0;

  // On the native first app-open the splash covers the home; hold the card
  // cascade (fade-up + outline pulse + haptics) until the splash has faded DOWN
  // so the user actually sees it rise. Gate on the "splash-done-once" flag —
  // which is stamped only when the splash FADES (not "splash-shown", set at its
  // start, which raced the home into starting early). On web, or once the splash
  // has finished this session, cascade immediately.
  const [splashCleared, setSplashCleared] = useState<boolean>(() => {
    if (!isNativeShell()) return true;
    // The first-open intro renders OVER the home. Hold the cards (and their
    // cascade haptics) until it dissolves, so nothing loads/ticks behind it.
    if (shouldShowFirstOpenOnboarding()) return false;
    // First launch shows no splash (see OpeningSplash), so there's nothing to
    // wait for — paint the cards instantly instead of holding them out.
    if (isFirstOpen()) return true;
    try { return sessionStorage.getItem("phoebe:splash-done-once") !== null; } catch { return true; }
  });

  useEffect(() => {
    if (splashCleared) return;
    const clear = () => setSplashCleared(true);
    window.addEventListener("phoebe:splash-done", clear);
    window.addEventListener(FIRST_OPEN_ONBOARDING_CLOSED_EVENT, clear);
    // Fallback only if the event is somehow missed — must outlast the splash,
    // which is now a 0.7s beat + 0.7s fade (2026-09-04), not the old ~9s. On
    // the first TestFlight open of that build the cards sat hidden for the old
    // 12s (owner: "the cards didn't load"). While the first-open intro is
    // still up (a slow read), keep waiting rather than un-gating behind it.
    let id = window.setTimeout(function fb() {
      if (isFirstOpenOnboardingActive()) { id = window.setTimeout(fb, 4000); return; }
      clear();
      // 6.5s (was 3.5s), 2026-12-10: the native splash now holds until its
      // photo decodes (up to 4.5s), and the beat and fade start after it.
    }, 6500);
    return () => { window.removeEventListener("phoebe:splash-done", clear); window.removeEventListener(FIRST_OPEN_ONBOARDING_CLOSED_EVENT, clear); window.clearTimeout(id); };
  }, [splashCleared]);

  // A haptic ticks under EACH card as it cascades in (native only, once per
  // mount). Started ~0.5s in (they read early synced to the visual stagger).
  // Every tick is the SAME intensity + length — no escalation.
  const cascadeHaptedRef = useRef(false);
  useEffect(() => {
    if (!ready || !splashCleared || cascadeHaptedRef.current) return;
    // Never tick under cards while the first-open intro is still up (they're
    // behind the overlay). The dissolve flips splashCleared → this re-runs.
    if (isFirstOpenOnboardingActive()) return;
    cascadeHaptedRef.current = true;
    if (!isNativeShell()) return;
    // HANDED BACK, NOT ARRIVED. Pray As You Go and the guided lectio land here
    // with their audio already playing; the cascade then reads as the home
    // loading in the background behind the music (owner, 2026-09-18). One
    // swell says "you're back" without pretending this was an arrival.
    if (consumeQuietHandoff()) { handoffSwell(); return; }
    // Count the office HERO card too (it leads the Next list at enterUp(0)), so
    // it gets the first tick and every card below cascades a haptic IN the same
    // top-to-bottom (time-of-day) order they rise in. Without the hero in the
    // count it cascaded in silently and the ticks lagged the cards by one.
    const count = (heroLeads ? 1 : 0) + upcomingDisplay.length + (showDoneSection ? completedDisplay.length : 0) + (showTomorrowSection ? tomorrowDisplay.length : 0);
    const START_DELAY = 200;   // ms — small hold so it doesn't fire early
    const STEP = 110;          // ms between cards
    const PEAK = 0.42;         // every tick's strength (uniform)
    const DURATION_MS = 110;   // every tick's length (uniform)
    const timers: number[] = [];
    for (let i = 0; i < count; i++) {
      timers.push(window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent("phoebe:haptic", { detail: { style: "tick", peak: PEAK, durationMs: DURATION_MS } }));
      }, START_DELAY + i * STEP));
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [ready, splashCleared, upcomingDisplay.length, completedDisplay.length, showDoneSection, tomorrowDisplay.length, showTomorrowSection, heroLeads]);

  // Matches the Prayer List title row — a larger mixed-case heading with a
  // divider line trailing off to the right.
  const sectionHeader = (label: string) => (
    <div className="flex items-center gap-3 mb-2">
      <h3 className="text-lg font-semibold" style={{ color: WARM, fontFamily: FONT }}>
        {label}
      </h3>
      <div className="flex-1 h-px" style={{ background: "rgba(200,212,192,0.15)" }} />
    </div>
  );
  // The lead practice card (the next thing to do) pulses its border like a
  // today's-event card — EXCEPT when it's too early to nudge: Evening prayer
  // before 5pm, or Contemplation already >50% of its goal before 3pm.
  const lead = upcomingDisplay[0] as (undefined | (typeof cards)[number] & { later?: boolean });
  const leadPulse = !!lead && !lead.done && !lead.later && (
    lead.key === "evening" ? hour >= EVENING_OPEN_HOUR
    // Don't nag a contemplation card early if today's sit already covered
    // >50% of the goal before 3pm (matches the old single-silence behaviour).
    : (lead.key === "contemplation-morning" || lead.key === "contemplation-evening") ? !(contemplationGoalMin > 0 && contemplationMin > contemplationGoalMin * 0.5 && hour < 15)
    : true
  );

  // A subtle lightness ramp across the WHOLE routine stack (Next → Done →
  // Tomorrow) — the top card sits a touch lighter, easing darker toward the bottom.
  const stackCount = upcomingDisplay.length + completedDisplay.length + tomorrowDisplay.length;
  const tintFor = (globalIdx: number) => (stackCount <= 1 ? 0.4 : globalIdx / (stackCount - 1));

  const renderCard = (c: (typeof cards)[number], pulse = false, tint = 0.4, blurDelay?: number) => (
    <PracticeCard
      href={c.href}
      emoji={c.emoji}
      title={c.title}
      blurb={c.blurb}
      cta={c.cta}
      done={c.done}
      rgb={c.rgb}
      tint={tint}
      later={c.later}
      laterLabel={("laterLabel" in c && c.laterLabel) ? (c.laterLabel as string) : t("rhythm.later", { defaultValue: "Later" })}
      progress={(c as { progress?: { current: number; goal: number } }).progress}
      alwaysShowProgress={(c as { alwaysShowProgress?: boolean }).alwaysShowProgress}
      blurbCycle={(c as { blurbCycle?: string[] }).blurbCycle}
      onClick={"onClick" in c ? (c.onClick as (() => void) | undefined) : undefined}
      ctaOnly={(c as { ctaOnly?: boolean }).ctaOnly}
      onOpen={() => recordPracticeOpen(c.key)}
      doneCta={(c as { doneCta?: string }).doneCta}
      secondaryCta={(c as { secondaryCta?: string }).secondaryCta}
      onSecondary={(c as { onSecondary?: () => void }).onSecondary}
      pulse={pulse}
      pulseOnLoad={splashCleared}
      blurDelay={blurDelay}
      celebrate={celebrating && c.key === celebrateKey}
      // The class goes on when the cascade starts (splashCleared), so its
      // delay counts from the same moment as the card's own fade. Not on a
      // return from a practice — the cards are already there then.
      glintTitle={c.key === "reflect-vts" && splashCleared && !celebrateKey}
      onCheckClick={
        "onUnlog" in c && c.onUnlog
          ? () => setUnlogTarget({ title: c.title, emoji: c.emoji, onUnlog: c.onUnlog as () => void })
          : undefined
      }
    />
  );
  // The card that LEADS the Next list as a hero: the office hero when there is
  // one, otherwise the morning Contemplation card in the big hero layout.
  // When Breathing Together (the breath) is the anchor and it LEADS as the hero,
  // mirror the office hero exactly: no emoji + a small-caps "CREATION PRAYER"
  // eyebrow above the title (the office hero shows "BOOK OF COMMON PRAYER" and
  // no emoji). The compact list card keeps its 🌍.
  // The hero IS one side, so ask that side (the aggregate stripped the 🕯️ and
  // put a "CREATION PRAYER" eyebrow over the title "Morning Contemplation").
  const heroIsCreation = !!cardHero
    && (cardHero.key === "contemplation-morning" ? sideIsCreation("morning")
      : cardHero.key === "contemplation-evening" ? sideIsCreation("evening")
        : false);
  const heroNode = officeHero ?? (quizHero ? <DailyQuizHero /> : null) ?? (cardHero ? (
    <PracticeCard
      href={cardHero.href}
      emoji={heroIsCreation ? "" : cardHero.emoji}
      eyebrow={heroIsCreation ? t("rhythm.creation_eyebrow", { defaultValue: "Breathing Together" }) : undefined}
      title={cardHero.title}
      blurb={cardHero.blurb}
      cta={cardHero.cta}
      done={cardHero.done}
      rgb={cardHero.rgb}
      hero
      later={cardHero.later}
      progress={(cardHero as { progress?: { current: number; goal: number } }).progress}
      doneCta={(cardHero as { doneCta?: string }).doneCta}
      onClick={"onClick" in cardHero ? (cardHero as { onClick?: () => void }).onClick : undefined}
      ctaOnly={(cardHero as { ctaOnly?: boolean }).ctaOnly}
      onOpen={() => recordPracticeOpen(cardHero.key)}
      pulseOnLoad={splashCleared}
    />
  ) : null);
  // The blur on a card starts as it LANDS — its cascade delay (enterUp) plus a
  // little, so the frosted backdrop ramps in just as the card settles. min()
  // caps it to the same ceiling enterUp uses so late cards don't lag too far.
  const blurLand = (i: number) => Math.min(i * 0.1, 0.7) + 0.25;

  // Gentle staggered fade-up — each card rises in just after the one above it.
  // A clear cascade: a touch more travel + a longer per-card gap so the cards
  // visibly load one after another rather than appearing all at once.
  // Returning from a practice, the cards are ALREADY THERE — no cascade. The
  // completion moment is the thing to watch, and a stagger underneath it just
  // competes for attention.
  /**
   * THE CARDS FADE IN. THEY DO NOT RISE.
   *
   * Owner: "the borders shimmy up a little bit at the end of the animation …
   * it would be best if they just held still", and then, of the first attempt,
   * "they are still settling in wrong and end up looking weird."
   *
   * The border was never moving on its own — the card was. Animating `y` puts
   * the card on a GPU layer at fractional pixels; when it lands, the transform
   * stops being a transform, the layer is discarded, and the whole card
   * re-rasterises snapped to whole pixels. A hairline border straddling a half
   * pixel lands a fraction from where it sat a frame earlier. That is the
   * twitch, and it is worst on these cards precisely because of the thing the
   * card-border note already records: a frost layer that rounds outward over a
   * hairline at fractional offsets.
   *
   * The first fix pinned the layer with translateZ(0) so it would never be
   * discarded. It stopped the snap and cost more than it bought: a permanently
   * composited layer changes how the frost's blur is sampled underneath, which
   * is the "looking weird".
   *
   * So: remove the cause rather than pin it. With no transform there is no
   * fractional placement, no layer to discard and nothing to re-rasterise — the
   * card is drawn at its final position from the first frame and only its
   * opacity changes. The cascade still reads as a stagger, because the stagger
   * was always in the DELAY, not in the travel.
   */
  /**
   * …AND HOLD (owner, 2026-09-12, recording: "borders are still shimmying up
   * at the end of the animation, i want them to come in and hold"). Even with
   * no travel, the fade itself puts the card on a compositing layer that is
   * discarded the frame the fade ends, and the card re-rasterises snapped a
   * device pixel from where it was — measured on the simulator: each card's
   * ring moved 1–3 device px as its own fade finished. A will-change the
   * animation library does not get to remove keeps that layer for good, so
   * the last frame of the fade IS the resting frame. It is the state the
   * owner pointed at as the one to keep ("the 3.68 cards is what we want").
   */
  /**
   * …AND NO LONGER HELD (owner, 2026-09-14: "the spacing is not exactly
   * uniform … there is no reason it should not be exact … i shouldnt be able
   * to tell they are off through eyeballing it"). Logged from WebKit on the
   * Simulator: every Done card laid out at exactly 67px, tops at exactly 0,
   * 75, 150, 225, 300 — and yet on screen the fourth card was painted 2px
   * below its own layout box, text, ring and all. The held layer is a
   * compositing layer per card for the life of the page, and WebKit left one
   * of them where the card USED to be. The card rows are whole pixels now
   * (67px tall, 75px apart), so the end of a fade has no fraction to snap out
   * of and there is nothing left for the hold to protect.
   */
  const hold = {};
  const enterUp = (i: number) => (celebrateKey ? {
    initial: false as const,
    animate: { opacity: 1 },
    transition: { duration: 0 },
    ...hold,
  } : {
    initial: { opacity: 0 },
    animate: splashCleared ? { opacity: 1 } : { opacity: 0 },
    transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] as const, delay: Math.min(i * 0.1, 0.7) },
    ...hold,
  });
  // Hold the first paint until the rhythm queries have settled (so cards don't
  // jump from Next to Done as data lands), then fade each card up in turn.
  // A load that's still not ready after 700ms gets a real skeleton instead of
  // staying silent — see showLoadSkeleton above.
  if (!ready) {
    if (!showLoadSkeleton) return null;
    return (
      <div className="space-y-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-20 rounded-xl animate-pulse" style={{ background: "#0F2818" }} />
        ))}
      </div>
    );
  }

  /**
   * BEFORE THERE IS A ROUTINE, THERE IS NO RHYTHM TO DRAW (owner,
   * 2026-09-28). A person who has not asked for one meets five ways to pray
   * instead of a day already planned for them — see components/BeginHere.
   *
   * Below the ready gate on purpose: the cards should arrive with the rest of
   * the home rather than flashing in before the queries settle. `inherited`
   * covers everyone from before this existed — a saved layout or a chosen
   * office side means they have a rhythm, whatever this flag says, and their
   * home must not empty itself out from under them.
   */
  if (!routineStarted() && !inheritedRoutine()) {
    return <BeginHere onStarted={() => setStartTick((n) => n + 1)} />;
  }

  // Gap above Done — the same whether Next holds cards or only the hero. The
  // hero-only case used to take mt-8 for "breathing room"; owner, 2026-09-14,
  // recording: "look how much space there is under the hero when it is the
  // only practice left" — it read as a hole, not air.
  const doneGapCls = !(upcomingDisplay.length > 0 || heroLeads) ? "" : "mt-4";

  // Cascade base index for each section — must count the hero card (it leads the
  // Next list at enterUp(0)), or the Done/Tomorrow sections rise one step early
  // and overlap the last Next card instead of following it. Matches the haptic
  // count above so the ticks and the visual cascade stay in the same order.
  const doneBase = (heroLeads ? 1 : 0) + upcomingDisplay.length;
  const tomorrowBase = doneBase + (showDoneSection ? completedDisplay.length : 0);

  return (
    <div>
      {/* A prayer-requests card leads the whole thing when there's something
          waiting. */}
      {leadCard && <motion.div {...enterUp(0)} className="mb-3">{leadCard}</motion.div>}
      {(upcomingDisplay.length > 0 || heroLeads) && (
        <>
          {/* The section title fades up with the cascade too (visual only — the
              haptic ticks are scheduled per CARD, so titles never buzz).
              mt-3 = a touch more air above "Next" (owner) — the welcome/date
              stack above was crowding it. */}
          <motion.div {...enterUp(0)} className="mt-3">{sectionHeader(t("daily_progress.next_heading", { defaultValue: "Next" }))}</motion.div>
          {/* ONE LAYER PER LIST (owner, 2026-09-14: "the spacing is not exactly
              uniform … there is no reason it should not be exact"). A card's
              frost is a backdrop blur, which WebKit always draws on its own
              compositing layer, and the card's clipped box and its ring get
              layers with it. Laid out, the cards were exact — logged from
              WebKit on the Simulator: tops at 0, 75, 150, 225, 300, every
              height 67, no transforms — yet on screen whole cards sat up to 4
              device px off that grid, a different card each launch, because
              each card's layers were placed from their own origin and snapped
              to the pixel grid their own way. One compositing layer for the
              list gives every card's layers one shared origin 75px apart, and
              they land on the grid to within a fifth of a device pixel, frosting
              unchanged. Done and Tomorrow do the same. */}
          <div className="flex flex-col gap-2" style={{ willChange: "transform" }}>
            {/* The hero leads the Next list — the office, or (with no office)
                the morning Contemplation card, above the reflection. */}
            {heroNode && <motion.div {...enterUp(0)}>{heroNode}</motion.div>}
            {/* Leave AnimatePresence's OWN `initial` prop at its default
                (true) — setting it false here previously suppressed EVERY
                card's entrance fade-up on every mount, not just during a
                completion (that broke the ordinary cascade entirely). Each
                card's own `initial` (from enterUp, below) already correctly
                skips the animation on a celebrateKey mount and plays it
                otherwise — that per-child value is what should differ, not
                this wrapper. */}
            {/* KEYED ON THE CONNECTION. When it drops, cards move from Next
                into "Not Available Offline" — and AnimatePresence held the
                leaving card mounted at full opacity, so the reflection showed
                in BOTH lists at once (seen on the dev server, 2026-09-05).
                Re-keying discards the exiting children instead of waiting on
                an exit that never completed; the cards that remain simply
                play their entrance again. */}
            <AnimatePresence key={online ? "online" : "offline"}>
              {upcomingDisplay.map((c, i) => {
                const enter = enterUp(i + (heroLeads ? 1 : 0));
                return (
                  <motion.div
                    key={c.key}
                    // Always on (not just during a celebrateKey mount) — a card can
                    // also drop out of Next from an inline completion on THIS same
                    // mounted instance (tapping Log on Reading/Podcasts/Prayer List,
                    // etc.), and the cards below it need the same smooth reflow up
                    // rather than snapping into place.
                    layout
                    layoutDependency={upcomingDisplay.length}
                    exit={c.key === celebrateKey ? { opacity: 0, y: 10, transition: { duration: 0.26, ease: "easeIn" } } : { opacity: 0, transition: { duration: 0.2 } }}
                    {...enter}
                    transition={{ ...enter.transition, layout: { duration: 0.32, ease: [0.16, 1, 0.3, 1] } }}
                  >
                    {renderCard(c, i === 0 && leadPulse, tintFor(i), blurLand(i + (heroLeads ? 1 : 0)))}
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </>
      )}
      {/* The "Done" list lives on the Daily Progress page (showStreak) and on the
          home (showDone). */}
      {showDoneSection && (
        <div className={doneGapCls}>
          <motion.div {...enterUp(doneBase)}>{sectionHeader(t("daily_progress.done_heading", { defaultValue: "Done" }))}</motion.div>
          {/* One layer per list — see the Next list above. */}
          <div className="flex flex-col gap-2" style={{ willChange: "transform" }}>
            {completedDisplay.map((c, i) => {
              // Always on — a card newly arriving in Done (from an inline
              // completion, not just the celebrate-navigation flow) needs the
              // rest of this list to smoothly reflow down, not snap.
              const enter = c.key === celebrateKey
                ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.34, ease: [0.16, 1, 0.3, 1] as const }, ...hold }
                : enterUp(doneBase + i);
              return (
                <motion.div
                  key={c.key}
                  layout
                  layoutDependency={completedDisplay.length}
                  {...enter}
                  transition={{ ...enter.transition, layout: { duration: 0.32, ease: [0.16, 1, 0.3, 1] } }}
                >
                  {renderCard(c, false, tintFor(doneBase + i), blurLand(doneBase + i))}
                </motion.div>
              );
            })}
          </div>
        </div>
      )}
      {/* "Tomorrow" — undone practices whose time-of-day has passed (e.g. morning
          practices when you set up in the evening). At the bottom, so Next stays
          focused on what's left today. Still tappable if you want to do one now. */}
      {showTomorrowSection && (
        <div className={(upcomingDisplay.length > 0 || heroLeads || showDoneSection) ? "mt-8" : ""}>
          <motion.div {...enterUp(tomorrowBase)}>
            {sectionHeader(t("daily_progress.tomorrow_heading", { defaultValue: "Tomorrow" }))}
          </motion.div>
          {/* One layer per list — see the Next list above. */}
          <div className="flex flex-col gap-2" style={{ willChange: "transform" }}>
            {tomorrowDisplay.map((c, i) => {
              const idx = tomorrowBase + i;
              return (
                <motion.div key={c.key} {...enterUp(idx)}>
                  {renderCard(c, false, tintFor(idx), blurLand(idx))}
                </motion.div>
              );
            })}
          </div>
        </div>
      )}

      {/* The HERO is tested too — see heroUnavailableOffline above. */}
      {!online && offlineUnavailable.length > 0 && (
        <div className="mt-8">
          {/* Owner (2026-09-06): "have any practice not available offline in their
              routine be in a section called Not available" — and only when they
              actually are offline, which the `!online` gate above is. */}
          {sectionHeader(t("daily_progress.offline_heading", { defaultValue: "Not available" }))}
          {/* Inert, not merely dim (audit, 2026-09-06): these were fully
              tappable, so a person could tap a card the app had just told them
              needs a connection and land on a page that cannot load. `later`
              is the existing treatment for a card that is present but not
              actionable, and it carries the aria-disabled and the not-allowed
              cursor with it. */}
          <div className="flex flex-col gap-2" style={{ opacity: 0.6 }}>
            {offlineUnavailable.map((c, i) => (
              <div key={c.key}>{renderCard(
                // The union of card shapes doesn't carry laterLabel on every
                // member; the renderer reads it off whatever it is given.
                { ...c, later: true, laterLabel: t("daily_progress.offline_later", { defaultValue: "Offline" }) } as Parameters<typeof renderCard>[0],
                false, tintFor(i), undefined,
              )}</div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => navigate("/offline")}
            className="mt-3 w-full rounded-full text-[14px] font-semibold py-3"
            style={{ background: "rgba(200,212,192,0.10)", color: WARM, border: "1px solid rgba(200,212,192,0.18)", fontFamily: FONT }}
          >
            {/* Owner: "under the cards of that section, there should be a wide
                pill that says practices available offline ... that goes to a
                special page where it lists all the practices they can do
                offline" — /offline is that page. */}
            {t("daily_progress.offline_see_all", { defaultValue: "Practices available offline" })}<CtaArrow />
          </button>
        </div>
      )}

      {/* Weekly progress grid removed — the rhythm is a fresh start each day
          ("every day we begin again"), so no week-at-a-glance accumulation. */}

      {/* "Grow my silence" climb — bottom of the rhythm for anyone on the
          ladder (self-gates to null otherwise). Only on the Daily Progress page
          (showStreak), NOT the home; the Contemplation page renders it directly. */}
      {showStreak && <SilenceLadderCard className="mt-4" />}

      {/* Log popup for a custom practice — a reading logs an amount
          (chapter/page/time); a plain practice is just Done / Not today.
          "walk" is a sentinel id, not a real custom anchor: it reuses this
          exact same sheet (owner: it should work like a custom practice)
          via onLog/onSkip overrides rather than markCustomDoneToday/
          setCustomNotToday, since it's a built-in OptionalPractice, not a
          user-created anchor. */}
      {logAnchorId && SENTINEL_PRACTICES[logAnchorId] ? (
        <LogSheet
          anchor={{ id: logAnchorId, title: SENTINEL_PRACTICES[logAnchorId].title(t), emoji: SENTINEL_PRACTICES[logAnchorId].emoji }}
          onClose={() => setLogAnchorId(null)}
          t={t}
          onLog={() => markPracticeDoneToday(logAnchorId as OptionalPractice)}
          onSkip={() => setPracticeNotToday(logAnchorId as OptionalPractice)}
        />
      ) : logAnchorId && (() => {
        const a = customAnchors.find((x) => x.id === logAnchorId);
        if (!a) return null;
        return (
          <LogSheet
            anchor={a}
            onClose={() => setLogAnchorId(null)}
            t={t}
            // VTS's Chapel: a second door to keeping it — pray the office here
            // and it counts (owner: "chapel is sometimes morning prayer, and a
            // student could use it instead of the physical BCP"). The stamp is
            // the INTENT; useRhythmState credits the practice once that office
            // is actually completed, so tapping through and abandoning the
            // office keeps nothing.
            middle={a.office ? {
              label: a.office === "morning"
                ? t("rhythm.log_open_morning_prayer", { defaultValue: "Open Morning Prayer" })
                : t("rhythm.log_open_evening_prayer", { defaultValue: "Open Evening Prayer" }),
              onClick: () => {
                markAnchorOfficeIntent(a.id);
                // The BCP office ITSELF, not "whatever my morning practice
                // is" — /begin-prayer opens the person's own morning practice,
                // which for VTS is Simple Guided Prayer. The whole point here
                // is praying Morning Prayer in place of the physical book.
                navigate(`/bcp/daily-office?mode=${a.office}`);
              },
            } : null}
          />
        );
      })()}

      {readingSheetOpen && (
        <ReadingBookSheet
          t={t}
          onClose={() => { setReadingSheetOpen(false); setReadingBook(getReadingBook()); }}
          onLogged={(b) => { setReadingBook(b); markPracticeDoneToday("reading"); }}
          onSkip={() => setPracticeNotToday("reading")}
        />
      )}

      {/* Tapping the ✓ on a Done card opens this instead of navigating —
          Unlog puts it back in Next, Cancel just closes. */}
      {unlogTarget && (
        <UnlogSheet
          title={unlogTarget.title}
          emoji={unlogTarget.emoji}
          onClose={() => setUnlogTarget(null)}
          onUnlog={() => { unlogTarget.onUnlog(); setUnlogTarget(null); }}
          t={t}
        />
      )}
    </div>
  );
}

// UnlogSheet — the same bottom-sheet shell as LogSheet (visually), for the
// opposite moment: confirming you want to take a DONE card back out of Done
// and into Next. Deliberately just two choices, no stepper — undoing a
// reading amount isn't this popup's job, it only clears the done flag.
function UnlogSheet({
  title, emoji, onClose, onUnlog, t,
}: {
  title: string; emoji: string; onClose: () => void; onUnlog: () => void;
  t: (k: string, o?: Record<string, unknown>) => string;
}) {
  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center"
      style={{ background: "rgba(6,18,11,0.6)", backdropFilter: "blur(2px)", WebkitBackdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      <div
        className="w-full"
        style={{ maxWidth: 460, margin: "0 10px", background: "rgba(6,18,11,0.62)", backdropFilter: "blur(14.4px)", WebkitBackdropFilter: "blur(14.4px)", border: "1px solid rgba(111,175,133,0.25)", borderRadius: "20px 20px 0 0", padding: "20px 20px calc(env(safe-area-inset-bottom, 0px) + 18px)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <span style={{ fontSize: 26 }}>{emoji || "✅"}</span>
          <p className="text-[17px] font-semibold" style={{ color: WARM, fontFamily: FONT }}>{title}</p>
        </div>

        <button
          type="button"
          onClick={onUnlog}
          className="w-full rounded-2xl py-3.5 text-[15px] font-semibold active:scale-[0.99]"
          style={{ background: "rgba(46,107,64,0.9)", color: WARM, border: "1px solid rgba(46,107,64,0.6)", fontFamily: FONT }}
        >
          {t("rhythm.unlog", { defaultValue: "Unlog" })}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-2xl py-3 mt-2 text-[14px] font-semibold active:scale-[0.99]"
          style={{ background: "transparent", color: "rgba(182,210,188,0.85)", border: "1px solid rgba(143,175,150,0.3)", fontFamily: FONT }}
        >
          {t("common.cancel", { defaultValue: "Cancel" })}
        </button>
      </div>
    </div>
  );
}

// LogSheet — the bottom-sheet that records today's log for a custom anchor.
// Plain anchors get Done / Not today. Reading rituals get a number stepper in
// their unit (with the daily goal pre-filled and a running total for context),
// a Log button, and Not today.
//
// onLog/onSkip let a caller override what "Done" / "Not today" actually DO,
// defaulting to markCustomDoneToday/setCustomNotToday when omitted (every
// existing custom-anchor call site keeps working unchanged). Contemplative
// Walk reuses this exact sheet via these overrides — it's a built-in
// OptionalPractice, not a user-created custom anchor, so it needs
// markPracticeDoneToday/unmarkPracticeDoneToday instead, but should look and
// behave identically (owner: "it should work like a custom practice").
function LogSheet({
  anchor,
  onClose,
  t,
  onLog,
  onSkip,
  middle,
}: {
  anchor: { id: string; title: string; emoji: string; reading?: ReadingConfig; prompt?: string };
  onClose: () => void;
  t: (k: string, o?: Record<string, unknown>) => string;
  onLog?: () => void;
  onSkip?: () => void;
  /** A SECOND way to keep this practice, offered between Done and Not today
   *  — VTS's Chapel can be kept by praying Morning Prayer here. */
  middle?: { label: string; onClick: () => void } | null;
}) {
  const reading = anchor.reading;
  const loggedToday = reading ? getReadingToday(anchor.id) : 0;
  const total = reading ? getReadingTotal(anchor.id) : 0;
  // Seed the stepper from what's already logged today, else the goal, else 1.
  const [amount, setAmount] = useState<number>(
    loggedToday > 0 ? loggedToday : reading?.goal && reading.goal > 0 ? reading.goal : 1,
  );
  const unit = reading?.unit ?? "chapter";
  const isTime = unit === "minute";
  const stepBy = isTime ? 5 : 1;
  const bump = (d: number) => setAmount((n) => Math.max(0, n + d));

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center"
      style={{ background: "rgba(6,18,11,0.6)", backdropFilter: "blur(2px)", WebkitBackdropFilter: "blur(2px)" }}
      onClick={onClose}
    >
      <div
        className="w-full"
        style={{ maxWidth: 460, margin: "0 10px", background: "rgba(6,18,11,0.62)", backdropFilter: "blur(14.4px)", WebkitBackdropFilter: "blur(14.4px)", border: "1px solid rgba(111,175,133,0.25)", borderRadius: "20px 20px 0 0", padding: "20px 20px calc(env(safe-area-inset-bottom, 0px) + 18px)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 mb-4">
          <span style={{ fontSize: 26 }}>{anchor.emoji || (reading ? "📖" : "✅")}</span>
          <p className="text-[17px] font-semibold" style={{ color: WARM, fontFamily: FONT }}>{anchor.title}</p>
        </div>

        {reading ? (
          <>
            <p className="text-[12.5px] mb-2" style={{ color: SAGE, fontFamily: FONT }}>
              {isTime
                ? t("rhythm.read_how_long", { defaultValue: "How long did you read today?" })
                : t("rhythm.read_how_much", { defaultValue: `How much did you read today?` })}
            </p>
            {/* − [n unit] + stepper */}
            <div className="flex items-center justify-center gap-4 mb-1.5">
              <button
                type="button"
                onClick={() => bump(-stepBy)}
                aria-label={t("common.decrease", { defaultValue: "Decrease" })}
                className="rounded-full flex items-center justify-center active:scale-[0.95]"
                style={{ width: 44, height: 44, background: "rgba(46,107,64,0.18)", border: "1px solid rgba(46,107,64,0.4)", color: WARM, fontSize: 22, fontFamily: FONT }}
              >−</button>
              <div className="text-center" style={{ minWidth: 120 }}>
                <span className="text-[30px] font-bold" style={{ color: WARM, fontFamily: FONT }}>{amount}</span>
                <span className="text-[14px] ml-1.5" style={{ color: SAGE, fontFamily: FONT }}>{readingUnitLabel(unit, amount)}</span>
              </div>
              <button
                type="button"
                onClick={() => bump(stepBy)}
                aria-label={t("common.increase", { defaultValue: "Increase" })}
                className="rounded-full flex items-center justify-center active:scale-[0.95]"
                style={{ width: 44, height: 44, background: "rgba(46,107,64,0.18)", border: "1px solid rgba(46,107,64,0.4)", color: WARM, fontSize: 22, fontFamily: FONT }}
              >+</button>
            </div>
            {/* Running total — where they've read up to so far. */}
            {(total > 0 || loggedToday > 0) && (
              <p className="text-[12px] text-center mb-3" style={{ color: "rgba(143,175,150,0.7)", fontFamily: FONT }}>
                {t("rhythm.read_total", {
                  amount: total - loggedToday + amount,
                  unit: readingUnitLabel(unit, total - loggedToday + amount),
                  defaultValue: `${total - loggedToday + amount} ${readingUnitLabel(unit, total - loggedToday + amount)} in all`,
                })}
              </p>
            )}
            <button
              type="button"
              disabled={amount <= 0}
              onClick={() => { if (amount > 0) { logReadingToday(anchor.id, amount); onClose(); } }}
              className="w-full rounded-2xl py-3.5 mt-1 text-[15px] font-semibold active:scale-[0.99] disabled:opacity-40"
              style={{ background: "rgba(46,107,64,0.9)", color: WARM, border: "1px solid rgba(46,107,64,0.6)", fontFamily: FONT }}
            >
              ✓ {t("rhythm.log_reading", { defaultValue: "Log it" })}
            </button>
          </>
        ) : (
          <>
            {/* THE QUESTION, when the practice carries one. A relational
                practice is something you either did with another person today
                or didn't, and asking it plainly reads truer than a checkbox
                labelled with the practice's own name. */}
            {curatedPromptFor(anchor) && (
              <p
                className="text-[15px] text-center mb-3"
                style={{ color: "rgba(240,237,230,0.92)", fontFamily: FONT, lineHeight: 1.5 }}
              >
                {curatedPromptFor(anchor)}
              </p>
            )}
          <button
            type="button"
            onClick={() => { (onLog ?? (() => markCustomDoneToday(anchor.id)))(); onClose(); }}
            className="w-full rounded-2xl py-3.5 text-[15px] font-semibold active:scale-[0.99]"
            style={{ background: "rgba(46,107,64,0.9)", color: WARM, border: "1px solid rgba(46,107,64,0.6)", fontFamily: FONT }}
          >
            ✓ {curatedPromptFor(anchor)
              ? t("rhythm.log_yes", { defaultValue: "Yes" })
              : t("rhythm.log_done", { defaultValue: "Done" })}
          </button>
          </>
        )}

        {middle && (
          <button
            type="button"
            onClick={() => { middle.onClick(); onClose(); }}
            className="w-full rounded-2xl py-3.5 mt-2 text-[15px] font-semibold active:scale-[0.99]"
            style={{ background: "rgba(46,107,64,0.28)", color: WARM, border: "1px solid rgba(46,107,64,0.5)", fontFamily: FONT }}
          >
            {middle.label}<CtaArrow />
          </button>
        )}

        <button
          type="button"
          onClick={() => { (onSkip ?? (() => setCustomNotToday(anchor.id)))(); onClose(); }}
          className="w-full rounded-2xl py-3 mt-2 text-[14px] font-semibold active:scale-[0.99]"
          style={{ background: "transparent", color: "rgba(182,210,188,0.85)", border: "1px solid rgba(143,175,150,0.3)", fontFamily: FONT }}
        >
          {t("rhythm.log_not_today", { defaultValue: "Not today" })}
        </button>
      </div>
    </div>
  );
}

