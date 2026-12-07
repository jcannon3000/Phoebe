import type { WeeklyDeckSlide } from "@/lib/weeklyDeck";

/**
 * PLANS — the client's view of anything worked through one day at a time,
 * where the day advances on COMPLETION and never by the calendar.
 *
 * Two kinds ride one set of server tables (see the server's routes/plans.ts):
 *
 *   novena       — nine days toward one intention. Renders as one scrolling
 *                  page (pages/novena.tsx).
 *   reading_plan — an authored daily reading plan. Renders as an
 *                  Imprint-style deck of typed slides (WeeklyPlanDeck).
 *
 * A day's slides are DELIBERATELY the same shape as a leader's weekly-deck
 * slide, so the one authoring overlay (SlideDeckEditor) and the one player
 * (WeeklyPlanDeck) serve both features. Keep PlanSlide as an alias rather
 * than a copy: a second definition would drift from the server sanitizer's
 * word caps, and the caps are the only thing keeping a slide on one screen.
 */
export type PlanSlide = WeeklyDeckSlide;
export type PlanKind = "novena" | "reading_plan";
export type PlanPresentation = "page" | "deck";

/** A plan as the library lists it. */
export type PlanSummary = {
  id: number;
  code: string | null;
  title: string;
  kind: PlanKind;
  presentation: PlanPresentation;
  saint: string | null;
  author: string | null;
  summary: string | null;
  sourceNote: string | null;
  history: string | null;
  intention: string | null;
  dayCount: number;
  isCurrent: boolean;
  lastCompletedAt: string | null;
};

/** One plan the user is in the middle of, with the day they're on. */
export type ActivePlan = {
  planId: number;
  kind: PlanKind;
  presentation: PlanPresentation;
  title: string;
  saint: string | null;
  author: string | null;
  summary: string | null;
  dayCount: number;
  /** Where they actually are. Advances ONLY on complete. */
  currentDay: number;
  /** Which day to SHOW — currentDay, or the day just finished if they have
   *  already completed today's (so re-opening doesn't read ahead). */
  displayDayNumber: number;
  lastCompletedLocalDate: string | null;
  replacesSlot: "morning" | "evening" | null;
  day: { title: string | null; body: string; slides: PlanSlide[] | null } | null;
};

/** Today in the viewer's OWN timezone, YYYY-MM-DD — the same convention as
 *  practice_completion's localDate. The server does no date math: this is
 *  what decides whether today's day already counts as done. */
export function planLocalDay(): string {
  return new Date().toLocaleDateString("en-CA");
}

/** "Day 3 of 14". */
export function planDayLabel(day: number, count: number): string {
  return `Day ${day} of ${count}`;
}

/** Who a plan is BY — a novena names a saint, a reading plan an author.
 *  Returns null when naming it would just repeat the title, which is the
 *  common case for a novena ("A Novena of St. Francis of Assisi"). */
export function planByline(plan: { title: string; saint: string | null; author: string | null }): string | null {
  const who = plan.author ?? plan.saint;
  if (!who) return null;
  return plan.title.endsWith(who) ? null : who;
}
