import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { StudyPartKey } from "@/lib/bibleStudy";

/**
 * THE STUDY WEEK — ADMIN ONLY FOR NOW (owner, 2026-12-10).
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

/** Today's step for this Sunday, on the New York calendar; null outside Mon–Sat. */
export function todaysStepKey(sundayDate: string): string | null {
  const todayNY = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [y, m, d] = sundayDate.split("-").map(Number);
  const [ty, tm, td] = todayNY.split("-").map(Number);
  const days = Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(ty!, tm! - 1, td!)) / 86_400_000);
  return STUDY_STEPS.find((s) => s.before === days)?.key ?? null;
}

export function useStudyQuiz(sundayDate: string | null) {
  return useQuery<{ quiz: StudyQuiz | null }>({
    queryKey: ["/api/admin/study-quiz", sundayDate],
    queryFn: () => apiRequest("GET", `/api/admin/study-quiz?date=${sundayDate}`),
    enabled: !!sundayDate,
    staleTime: 60_000,
  });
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
