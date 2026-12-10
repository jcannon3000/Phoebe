import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { StudyPartKey } from "@/lib/bibleStudy";
import { nextSundayYmdNY } from "@/lib/sundayDate";

/**
 * THE STUDY WEEK (owner, 2026-12-10). Built admin-only, then opened to
 * everyone the same day; quizzes ahead of their day are locked (isStepLocked).
 *
 * "guide the user through these three pieces of content each week. One on
 * monday, one on wednesday and friday. Then on tuesday thursday and saturday
 * there is a quiz based on what was in the content from the day" · "Three
 * questions, maybe a fill the blank, in like a duolingo ui" · "let the admins
 * see the whole week" · "a card for each day of this week" · "in their admin
 * portal".
 *
 * A reading day is a short deck (pages/study-read): the passage the study is
 * on, in Phoebe's reader, then the study's movement on the publisher's page,
 * the way Lectio Divina pairs its slides with the passage. A quiz day is
 * pages/study-quiz. The questions are written by AI in Phoebe's own words and
 * stored server-side (api-server lib/studyQuiz.ts). Which days are done lives
 * on this device only.
 */

export type QuizQuestion =
  | { type: "choice"; prompt: string; options: string[]; answer: number; explain: string }
  | { type: "blank"; before: string; after: string; answer: string; bank: string[]; explain: string }
  | { type: "truefalse"; statement: string; answer: boolean; explain: string }
  | { type: "reflect"; prompt: string };

export type StudyQuiz = {
  sundayDate: string;
  studyUrl: string;
  studyTitle: string;
  days: Record<StudyPartKey, QuizQuestion[]>;
  createdAt: string;
};

export type StudyStep = {
  key: string;
  day: string;
  /** Days before the Sunday: Monday is 6, Saturday 1. */
  before: number;
  kind: "read" | "quiz";
  part: StudyPartKey;
  title: string;
  emoji: string;
};

export const PART_TITLE: Record<StudyPartKey, string> = {
  big: "Big Picture",
  deeper: "Deeper Meaning",
  invitation: "Invitation",
};

export const STUDY_STEPS: StudyStep[] = [
  { key: "big-read", day: "Monday", before: 6, kind: "read", part: "big", title: "Big Picture", emoji: "🔍" },
  { key: "big-quiz", day: "Tuesday", before: 5, kind: "quiz", part: "big", title: "Big Picture quiz", emoji: "✏️" },
  { key: "deeper-read", day: "Wednesday", before: 4, kind: "read", part: "deeper", title: "Deeper Meaning", emoji: "📖" },
  { key: "deeper-quiz", day: "Thursday", before: 3, kind: "quiz", part: "deeper", title: "Deeper Meaning quiz", emoji: "✏️" },
  { key: "invitation-read", day: "Friday", before: 2, kind: "read", part: "invitation", title: "Invitation", emoji: "🕯️" },
  { key: "invitation-quiz", day: "Saturday", before: 1, kind: "quiz", part: "invitation", title: "Invitation quiz", emoji: "✏️" },
];

/** The calendar date `before` days ahead of a YYYY-MM-DD Sunday, as "Mon, Dec 14". */
export function stepDateLabel(sundayDate: string, before: number): string {
  const [y, m, d] = sundayDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! - before, 12));
  return dt.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

/** Days from today (New York) to the Sunday: 6 on its Monday, 1 on its Saturday. */
export function daysToSunday(sundayDate: string): number {
  const todayNY = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [y, m, d] = sundayDate.split("-").map(Number);
  const [ty, tm, td] = todayNY.split("-").map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(ty!, tm! - 1, td!)) / 86_400_000);
}

/** Today's step for this Sunday, on the New York calendar; null outside Mon–Sat. */
export function todaysStepKey(sundayDate: string): string | null {
  const days = daysToSunday(sundayDate);
  return STUDY_STEPS.find((s) => s.before === days)?.key ?? null;
}

/** A step whose day has already gone by. */
export function isStepPast(sundayDate: string, step: StudyStep): boolean {
  return step.before > daysToSunday(sundayDate);
}

/**
 * THE ONE LOCK (owner, 2026-12-10: "let typical users see the full week, they
 * just cant do the quizes ahead"): a quiz whose day hasn't come. Readings are
 * open any day, and a day gone by can always be made up ("if someone is
 * behind in the week they can make up past ones"). Admins aren't locked.
 */
export function isStepLocked(sundayDate: string, step: StudyStep, isAdmin: boolean): boolean {
  if (isAdmin || step.kind !== "quiz") return false;
  return step.before < daysToSunday(sundayDate);
}

export function useStudyQuiz(sundayDate: string | null) {
  return useQuery<{ quiz: StudyQuiz | null }>({
    queryKey: ["/api/study-quiz", sundayDate],
    queryFn: async () => {
      const r = await apiRequest<{ quiz: StudyQuiz | null }>("GET", `/api/study-quiz?date=${sundayDate}`);
      // No open-ended questions (owner, 2026-12-10), whatever an older set holds.
      if (r?.quiz) {
        for (const k of Object.keys(r.quiz.days) as StudyPartKey[]) {
          r.quiz.days[k] = (r.quiz.days[k] ?? []).filter((q) => q.type !== "reflect");
        }
      }
      return r;
    },
    enabled: !!sundayDate,
    staleTime: 60_000,
  });
}

/**
 * HAPTICS (owner, 2026-12-10: "also make sure there are haptics"), through the
 * shell's one door (components/GlobalButtonHaptics). "light" for a tap or a
 * pick, "success" for a right answer or a finished day, "error" for a miss.
 */
export function studyHaptic(style: "light" | "medium" | "success" | "error" | "warning" | "celebration"): void {
  try { window.dispatchEvent(new CustomEvent("phoebe:haptic", { detail: { style } })); } catch { /* old shell */ }
}

// ─── progress, on this device ────────────────────────────────────────────────

const KEY = "phoebe:study-week";
const EVENT = "phoebe:study-week-changed";

function readAll(): Record<string, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return v && typeof v === "object" ? v : {};
  } catch {
    return {};
  }
}

export function markStudyStepDone(sundayDate: string, stepKey: string): void {
  try {
    const all = readAll();
    const done = new Set(all[sundayDate] ?? []);
    done.add(stepKey);
    // Keep only the last few weeks.
    const kept = Object.keys(all).sort().slice(-5);
    const next: Record<string, string[]> = {};
    for (const k of kept) next[k] = all[k]!;
    next[sundayDate] = [...done];
    localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(EVENT));
  } catch { /* private mode */ }
}

/**
 * THE ROUTINE CARD (owner, 2026-12-10: "have the study be aviable in routine
 * customization as an aditional practice"). Today's step of this week's study
 * and whether it is done — Monday to Saturday; null on Sunday, when there is
 * no step and so no card. The href opens today's step itself; the week page
 * is where earlier days are made up.
 */
export function useTodaysStudyStep(): { sundayDate: string; step: StudyStep; done: boolean; href: string } | null {
  const sundayDate = nextSundayYmdNY();
  const done = useStudyStepsDone(sundayDate);
  const key = todaysStepKey(sundayDate);
  const step = STUDY_STEPS.find((s) => s.key === key);
  if (!step) return null;
  return {
    sundayDate,
    step,
    done: done.has(step.key),
    href: `/study-${step.kind === "read" ? "read" : "quiz"}?date=${sundayDate}&part=${step.part}`,
  };
}

export function useStudyStepsDone(sundayDate: string | null): Set<string> {
  const read = useCallback(() => new Set(sundayDate ? readAll()[sundayDate] ?? [] : []), [sundayDate]);
  const [done, setDone] = useState<Set<string>>(read);
  useEffect(() => {
    setDone(read());
    const on = () => setDone(read());
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    window.addEventListener("focus", on);
    return () => {
      window.removeEventListener(EVENT, on);
      window.removeEventListener("storage", on);
      window.removeEventListener("focus", on);
    };
  }, [read]);
  return done;
}
