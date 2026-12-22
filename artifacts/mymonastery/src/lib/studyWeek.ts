import { useCallback, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { StudyPartKey } from "@/lib/bibleStudy";
import type { GroupScore } from "@/lib/leagues";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { useAuth } from "@/hooks/useAuth";

/**
 * THE STUDY WEEK (owner, 2026-12-10). Built admin-only, then opened to
 * everyone the same day; quizzes ahead of their day are locked (isStepLocked).
 *
 * "guide the user through these three pieces of content each week" · "a card
 * for each day of this week" · and, later the same day, "three from the
 * existing and three from feast days … you only do three feast days max a
 * week, and then you fill in the others with the Bible studies".
 *
 * THE WEEK IS A PLAN the server lays out (api-server lib/studyWeekPlan): up to
 * three saints on their own days, the study's three parts on the rest. A day
 * is one of —
 *   saint  their life on Forward Movement's page, then four questions
 *   both   the passage and one part of the study, then its quiz
 * — each read-then-quiz in one sitting (owner: "combine the scripture/study
 * and quiz into one day … same with the saints"). "read" and "quiz" survive
 * only as the shapes an older server's plan may still send.
 * Readings live in pages/study-read, quizzes in pages/study-quiz. Which days
 * are done lives on this device, joined by the ones the server has for the
 * person signed in (useStudyStepsDone).
 */

export type QuizQuestion =
  | { type: "choice"; prompt: string; options: string[]; answer: number; explain: string }
  | { type: "blank"; before: string; after: string; answer: string; bank: string[]; explain: string }
  | { type: "truefalse"; statement: string; answer: boolean; explain: string }
  | { type: "reflect"; prompt: string }
  /** Two or three blanks in one quoted verse, from a word bank: the daily
   *  Gospel trivia's (lib/gospelTrivia). A blank between each of `parts`. */
  | { type: "blanks"; parts: string[]; answers: string[]; bank: string[]; explain: string };

export type StudyQuiz = {
  sundayDate: string;
  studyUrl: string;
  studyTitle: string;
  days: Record<StudyPartKey, QuizQuestion[]>;
  createdAt: string;
};

export type WeekSaint = {
  before: number;
  md: string;
  name: string;
  url: string;
  /** A feast of the church year (Christmas, the Epiphany), not one person's life. */
  feast?: true;
  /** From the week before, on a day that would have had no quiz: not their feast today. */
  borrowed?: true;
};
/** "Feast of Christmas", or "The life of Priscilla" on a day that isn't their feast. */
export const saintDayTitle = (s: WeekSaint): string => (s.borrowed ? (s.feast ? s.name.replace(/^the /, "The ") : `The life of ${s.name}`) : `Feast of ${s.name}`);

/** One day of the week's plan. `before` = days before the Sunday: Monday 6, Saturday 1. */
export type PlanDay = {
  before: number;
  key: string;
  kind: "saint" | "read" | "quiz" | "both";
  part?: StudyPartKey;
  saint?: WeekSaint;
};

export type StudyPlan = { sundayDate: string; days: PlanDay[] };

/**
 * DAILY QUIZZES (owner, 2026-12-12: "have it be daily quizzes as the feature
 * … instead of just big picture … do lectionary big picture"). The feature's
 * name everywhere it is shown; the study's parts are named for the lectionary
 * they are on, so a card reads "Daily Quiz · Lectionary Big Picture".
 */
export const FEATURE_NAME = "Daily Quizzes";
export const CARD_NAME = "Daily Quiz";
export const PART_TITLE: Record<StudyPartKey, string> = {
  big: "Lectionary Big Picture",
  deeper: "Lectionary Deeper Meaning",
  invitation: "Lectionary Invitation",
};
/** One word for the week strip, where every part would otherwise read "Lectionary". */
export const PART_SHORT: Record<StudyPartKey, string> = { big: "Big", deeper: "Deeper", invitation: "Invite" };
const PART_EMOJI: Record<StudyPartKey, string> = { big: "🔍", deeper: "📖", invitation: "🕯️" };
const WEEKDAY = ["Sunday", "Saturday", "Friday", "Thursday", "Wednesday", "Tuesday", "Monday"];

/** The plan when the server's can't be had (offline, an old server): the study on Monday, Wednesday, Friday. */
export function legacyPlan(sundayDate: string): StudyPlan {
  const parts: StudyPartKey[] = ["big", "deeper", "invitation"];
  return {
    sundayDate,
    days: parts.map((part, i) => ({ before: 6 - i * 2, key: `${part}-quiz`, kind: "both" as const, part })),
  };
}

/** The day's name, title, emoji and where it opens. */
export function dayInfo(sundayDate: string, d: PlanDay): { day: string; title: string; emoji: string; href: string; hasQuiz: boolean } {
  const day = WEEKDAY[d.before] ?? "";
  if (d.kind === "saint" && d.saint) {
    return { day, title: saintDayTitle(d.saint), emoji: "🕊️", href: `/study-read?date=${sundayDate}&saint=${d.saint.md}`, hasQuiz: true };
  }
  const part = d.part ?? "big";
  if (d.kind === "quiz") {
    return { day, title: `${PART_TITLE[part]} quiz`, emoji: "✏️", href: `/study-quiz?date=${sundayDate}&part=${part}`, hasQuiz: true };
  }
  return {
    day,
    title: PART_TITLE[part],
    emoji: PART_EMOJI[part],
    href: `/study-read?date=${sundayDate}&part=${part}${d.kind === "both" ? "&then=quiz" : ""}`,
    hasQuiz: d.kind === "both",
  };
}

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

/** Today's day of the plan; null outside Monday–Saturday. */
export function todaysPlanDay(plan: StudyPlan): PlanDay | null {
  const days = daysToSunday(plan.sundayDate);
  return plan.days.find((d) => d.before === days) ?? null;
}

/** A day that has already gone by. */
export function isStepPast(sundayDate: string, d: { before: number }): boolean {
  return d.before > daysToSunday(sundayDate);
}

/**
 * THE ONE LOCK (owner, 2026-12-10: "let typical users see the full week, they
 * just cant do the quizes ahead"): a quiz whose day hasn't come — a quiz day,
 * or the quiz at the end of a saint's or a study day. The reading itself is
 * open any day, and a day gone by can always be made up.
 *
 * ADMINS TOO (owner, 2026-12-12: "Make sure for all users, including the
 * admin, … it doesn't let them take the quiz until that day"). The server
 * never scored a quiz ahead of its day for anyone (studyScores recordQuiz →
 * not_open_yet), so an admin taking one early earned nothing — the points
 * that "weren't working". `_isAdmin` is kept so callers needn't change.
 */
export function isQuizLocked(sundayDate: string, d: PlanDay, _isAdmin?: boolean): boolean {
  if (d.kind === "read") return false;
  return d.before < daysToSunday(sundayDate);
}

export type StudyWeekData = {
  quiz: StudyQuiz | null;
  plan: StudyPlan | null;
  saintDays: Record<string, QuizQuestion[]>;
  /** The Sunday review's own questions (api-server lib/studyReview), once written. */
  review?: QuizQuestion[] | null;
};

/** The week: the study's quizzes, the plan, and the saints' quizzes (by plan key). */
export function useStudyWeek(sundayDate: string | null) {
  const q = useQuery<StudyWeekData>({
    queryKey: ["/api/study-quiz", sundayDate, "plan"],
    queryFn: async () => {
      const r = await apiRequest<Partial<StudyWeekData>>("GET", `/api/study-quiz?date=${sundayDate}`);
      const quiz = r?.quiz ?? null;
      // No open-ended questions (owner, 2026-12-10), whatever an older set holds.
      if (quiz) {
        for (const k of Object.keys(quiz.days) as StudyPartKey[]) {
          quiz.days[k] = (quiz.days[k] ?? []).filter((x) => x.type !== "reflect");
        }
      }
      return { quiz, plan: r?.plan ?? null, saintDays: r?.saintDays ?? {}, review: r?.review ?? null };
    },
    enabled: !!sundayDate,
    staleTime: 60_000,
  });
  const plan = q.data?.plan?.days?.length ? q.data.plan : sundayDate ? legacyPlan(sundayDate) : null;
  return { ...q, quiz: q.data?.quiz ?? null, saintDays: q.data?.saintDays ?? {}, review: q.data?.review ?? null, plan };
}

export type BoardRow = { name: string; avatarUrl: string | null; points: number; rank: number; isMe: boolean };
/** `score`: everyone's points together, above the rows (owner, 2026-12-22); missing from an answer saved before it. */
export type GroupBoard = { slug: string; name: string; emoji: string | null; score?: GroupScore; rows: BoardRow[] };

/**
 * THE GROUP LEADERBOARD (owner, 2026-12-10): my points this week and a board
 * for each of my groups — api-server lib/studyScores. Signed-in only.
 */
export function useStudyLeaderboard(sundayDate: string | null, enabled: boolean) {
  return useQuery<{ myPoints: number; groups: GroupBoard[] }>({
    queryKey: ["/api/study-quiz/leaderboard", sundayDate],
    queryFn: () => apiRequest("GET", `/api/study-quiz/leaderboard?date=${sundayDate}`),
    enabled: !!sundayDate && enabled,
    staleTime: 30_000,
  });
}

/** The questions for one day of the plan. */
export function questionsFor(data: { quiz: StudyQuiz | null; saintDays: Record<string, QuizQuestion[]> }, d: PlanDay | null | undefined): QuizQuestion[] {
  if (!d) return [];
  const raw = d.kind === "saint" ? data.saintDays[d.key] : d.part ? data.quiz?.days?.[d.part] : undefined;
  return (raw ?? []).filter((x) => x.type !== "reflect");
}

/**
 * HAPTICS (owner, 2026-12-10: "also make sure there are haptics"), through the
 * shell's one door (components/GlobalButtonHaptics). "light" for a tap or a
 * pick, "success" for a right answer or a finished day, "error" for a miss.
 */
export function studyHaptic(style: "light" | "medium" | "success" | "error" | "warning" | "celebration"): void {
  try { window.dispatchEvent(new CustomEvent("phoebe:haptic", { detail: { style } })); } catch { /* old shell */ }
}

// ─── progress ────────────────────────────────────────────────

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

export function markStudyStepDone(sundayDate: string, ...stepKeys: string[]): void {
  try {
    const all = readAll();
    const done = new Set(all[sundayDate] ?? []);
    // Nothing new: no write, and no event for the pages listening.
    if (stepKeys.every((k) => done.has(k))) return;
    for (const k of stepKeys) done.add(k);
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
 * customization as an aditional practice"). Today's day of this week's plan
 * and whether it is done — Monday to Saturday; null on Sunday, when there is
 * no day and so no card. The href opens today's day itself; the week page is
 * where earlier days are made up.
 */
/**
 * THE SUNDAY REVIEW (owner, 2026-12-12: "didnt i ask for a sunday quiz that
 * pulls questions from each day?"). On the Sunday that ends a week, one
 * question from each of the week's quizzes, in order: the k-th quiz day gives
 * its question k (wrapping). The server picks with the same rule
 * (api-server lib/studyScores reviewQuestions) and grades it under that
 * Sunday's week, so it counts toward Monday's winner. Open on that Sunday only.
 */
export const REVIEW_KEY = "sunday-review";
export const REVIEW_DAY: PlanDay = { before: 0, key: REVIEW_KEY, kind: "quiz" };
export const REVIEW_TITLE = "Sunday Review";
export function reviewQuestions(data: { quiz: StudyQuiz | null; saintDays: Record<string, QuizQuestion[]>; plan?: StudyPlan | null; review?: QuizQuestion[] | null }): QuizQuestion[] {
  // Its own questions, written to stand on their own (owner, 2026-12-13), when
  // they're written; the server grades the same list.
  if (data.review?.length) return data.review.filter((x) => x.type !== "reflect");
  const out: QuizQuestion[] = [];
  let k = 0;
  for (const d of data.plan?.days ?? []) {
    if (d.kind === "read") continue;
    const qs = questionsFor(data, d);
    if (!qs.length) continue;
    out.push(qs[k % qs.length]!);
    k++;
  }
  return out;
}

export function useTodaysStudyStep(): { sundayDate: string; step: { title: string; emoji: string; kind: "read" | "quiz" }; done: boolean; href: string; review?: boolean } | null {
  const sundayDate = nextSundayYmdNY();
  const week = useStudyWeek(sundayDate);
  const { plan } = week;
  const done = useStudyStepsDone(sundayDate);
  // Sunday: the week's plan is the one ending today, so its review is today's.
  if (plan && daysToSunday(sundayDate) === 0) {
    if (!reviewQuestions(week).length) return null;
    return {
      sundayDate,
      step: { title: REVIEW_TITLE, emoji: "🏁", kind: "quiz" },
      done: done.has(REVIEW_KEY),
      href: `/study-quiz?date=${sundayDate}&review=1`,
      review: true,
    };
  }
  const d = plan ? todaysPlanDay(plan) : null;
  if (!d) return null;
  const info = dayInfo(sundayDate, d);
  return {
    sundayDate,
    step: { title: info.title, emoji: info.emoji, kind: d.kind === "quiz" ? "quiz" : "read" },
    done: done.has(d.key),
    href: info.href,
  };
}

// ─── the streak, on this device ──────────────────────────────────────────────

/**
 * THE STREAK (owner, 2026-12-12: "on the completion, maybe do a streak of how
 * many days they have one with a kind of fire emoji").
 *
 * Days in a row with a quiz finished, counted by the date it was FINISHED (a
 * made-up Monday finished on Wednesday keeps Wednesday). A day with no quiz to
 * do never breaks it: every Sunday, and a week's rest days — remembered from
 * the plan whenever a quiz is finished, since an older week's plan is not to
 * hand later. Today unfinished doesn't break it either; it just isn't counted
 * yet.
 */
const STREAK_KEY = "phoebe:quiz-streak";
type StreakStore = { done: string[]; off: string[] };

function localYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function readStreak(): StreakStore {
  try {
    const v = JSON.parse(localStorage.getItem(STREAK_KEY) || "{}");
    return { done: Array.isArray(v?.done) ? v.done : [], off: Array.isArray(v?.off) ? v.off : [] };
  } catch {
    return { done: [], off: [] };
  }
}

/** Record today's finished quiz, and the week's rest days from its plan. */
export function recordQuizDay(plan: StudyPlan | null): void {
  try {
    const st = readStreak();
    const done = new Set(st.done);
    done.add(localYmd(new Date()));
    const off = new Set(st.off);
    if (plan) {
      const [y, m, d] = plan.sundayDate.split("-").map(Number);
      for (const before of [6, 5, 4, 3, 2, 1]) {
        if (plan.days.some((x) => x.before === before)) continue;
        off.add(localYmd(new Date(y!, m! - 1, d! - before)));
      }
    }
    // A year is plenty; keep the store small.
    const keep = (xs: Set<string>) => [...xs].sort().slice(-400);
    localStorage.setItem(STREAK_KEY, JSON.stringify({ done: keep(done), off: keep(off) }));
  } catch { /* private mode */ }
}

/** Days in a row, ending today (or yesterday, while today is still to do). */
export function quizStreak(): number {
  const st = readStreak();
  const done = new Set(st.done);
  const off = new Set(st.off);
  let n = 0;
  const day = new Date();
  for (let i = 0; i < 800; i++) {
    const ymd = localYmd(day);
    if (done.has(ymd)) n++;
    else if (i > 0 && day.getDay() !== 0 && !off.has(ymd)) break;
    day.setDate(day.getDate() - 1);
  }
  return n;
}

/**
 * THE LAST FEW DAYS OF THE STREAK (owner, 2026-12-13: "it says 2-day streak.
 * Have it show the last few days"). Oldest first, ending today: a day kept,
 * a day with nothing to do (Sunday, a rest day), or one missed. Today still
 * to do is "today", not missed.
 */
export function streakDays(count = 7): Array<{ ymd: string; label: string; state: "done" | "rest" | "missed" | "today" }> {
  const st = readStreak();
  const done = new Set(st.done);
  const off = new Set(st.off);
  const out: Array<{ ymd: string; label: string; state: "done" | "rest" | "missed" | "today" }> = [];
  const day = new Date();
  for (let i = 0; i < count; i++) {
    const ymd = localYmd(day);
    const state = done.has(ymd) ? "done" : day.getDay() === 0 || off.has(ymd) ? "rest" : i === 0 ? "today" : "missed";
    out.unshift({ ymd, label: day.toLocaleDateString("en-US", { weekday: "short" }), state });
    day.setDate(day.getDate() - 1);
  }
  return out;
}

/**
 * Which of a week's steps are done — on this device OR ANY OTHER (owner,
 * 2026-12-22: "sometimes it shows the daily quiz hero on web when i had already
 * done it on iphone"). A finished quiz is on the server for whoever is signed in
 * (its points), so those steps are asked for and kept here too, and asked again
 * whenever the page comes back to the front. Offline, or signed out, it is this
 * device's own record, as before.
 */
export function useStudyStepsDone(sundayDate: string | null): Set<string> {
  const { user } = useAuth();
  const uid = (user as { id?: number } | null)?.id ?? null;
  const { data: elsewhere } = useQuery<{ steps: string[] }>({
    queryKey: ["/api/study-quiz/done", sundayDate, uid],
    queryFn: () => apiRequest("GET", `/api/study-quiz/done?date=${sundayDate}`),
    enabled: !!sundayDate && uid !== null,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
  });
  useEffect(() => {
    if (sundayDate && Array.isArray(elsewhere?.steps) && elsewhere.steps.length) markStudyStepDone(sundayDate, ...elsewhere.steps);
  }, [sundayDate, elsewhere]);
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
