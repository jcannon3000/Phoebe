/**
 * THE PRACTICE OF THE PRESENCE OF GOD — A COURSE (owner, 2026-12-19: "could you
 * make a course with it? … splitting it into sections and doing quizes? … like
 * the saint lives ui" · "the Saints course one, where to split them into short
 * bites that they read one at a time. And then take a quiz on, like it's a
 * Duolingo module, and then we want the UI of like the path").
 *
 * Twenty lessons, one for each of the book's own sections (the Preface, the four
 * Conversations, the fifteen Letters), in four units (lessons.ts), walked in
 * order on a path drawn like the Saints course's (pages/presence-course). A
 * lesson is the Saints lesson's deck (pages/study-read, ?presence=<slug>): Phoebe
 * says what is coming, then the section a part at a time in Phoebe's reader,
 * then four questions on the Saints quiz page (pages/study-quiz, ?presence=).
 *
 * THE TEXT is the Fleming H. Revell translation, public domain in the United
 * States. Not the 2002 edition the owner first found, which is in copyright. Its
 * lesson pages are static (public/texts/presence, made by
 * scripts/presence-course-pages.mts) and open in the native reader exactly as a
 * saint's life does; this module never loads the text.
 *
 * Like the Saints course: no points, and progress is kept on the device and
 * shared with the person's others by lib/courseSync.
 */
import { useEffect, useState } from "react";
import type { QuizQuestion } from "@/lib/studyWeek";
import { isNativeShell } from "@/lib/isNativeShell";
import { PRESENCE_UNITS, type PresenceLesson, type PresenceUnit } from "./lessons";
import { PRESENCE_BITES } from "./bites";
import { PRESENCE_QUIZZES } from "./quizzes";

export { PRESENCE_UNITS, type PresenceLesson, type PresenceUnit };

export const PRESENCE_COURSE_NAME = "The Practice of the Presence of God";
export const PRESENCE_AUTHOR = "Brother Lawrence";
/**
 * The reader's title for these readings. Short, so the bar doesn't cut it off;
 * and the native reader keys the quiz's green ground on it
 * (BibleWebViewController.isQuizReading), as it does "Saints of the Church".
 */
export const PRESENCE_READER_TITLE = "Brother Lawrence";
export const PRESENCE_COURSE_PATH = "/presence-course";

const ALL = PRESENCE_UNITS.flatMap((u) => u.lessons);
export const PRESENCE_LESSON_COUNT = ALL.length;

export function findPresenceLesson(slug: string | null): { unit: PresenceUnit; unitIndex: number; lesson: PresenceLesson; index: number } | null {
  if (!slug) return null;
  for (const [unitIndex, unit] of PRESENCE_UNITS.entries()) {
    const index = unit.lessons.findIndex((l) => l.slug === slug);
    if (index >= 0) return { unit, unitIndex, lesson: unit.lessons[index]!, index };
  }
  return null;
}

/** How many parts a lesson is read in. */
export const presenceBites = (slug: string): number => PRESENCE_BITES[slug] ?? 1;

/**
 * Part k (1-based) of a lesson's page. In the app, always Phoebe's site: the
 * reader cannot open the app's own bundle (capacitor://localhost on iOS,
 * https://localhost on Android, which only the app's own web view serves).
 * In a browser, this site, so a preview serves its own copy.
 */
export function presencePartUrl(slug: string, k: number, web = false): string {
  const origin = !isNativeShell() && typeof window !== "undefined" && /^https?:$/.test(window.location.protocol) ? window.location.origin : "https://withphoebe.app";
  return `${origin}/texts/presence/${encodeURIComponent(slug)}.html?b=${k}${web ? "&web=1" : ""}`;
}

export const presenceLessonHref = (slug: string): string => `/study-read?presence=${encodeURIComponent(slug)}`;
export const presenceQuizHref = (slug: string): string => `/study-quiz?presence=${encodeURIComponent(slug)}&go=1`;

// ── Progress, on this device (the Saints course's shape) ──
const KEY = "phoebe:presence-course";
const EVENT = "phoebe:presence-course-changed";

function readDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return Array.isArray(v?.done) ? v.done.filter((x: unknown) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** When it was last worked on, as lib/saintsCourse's saintsCourseAt. */
const OPENED = Date.UTC(2026, 11, 19);
export function presenceCourseAt(): number {
  try {
    const at = JSON.parse(localStorage.getItem(KEY) || "{}")?.at;
    if (typeof at === "number") return at;
  } catch { /* below */ }
  return readDone().length > 0 ? OPENED : 0;
}

/** A lesson is done when its quiz is finished. */
export function markPresenceDone(slug: string): void {
  try {
    const done = readDone();
    if (!done.includes(slug)) done.push(slug);
    localStorage.setItem(KEY, JSON.stringify({ done, at: Date.now() }));
    window.dispatchEvent(new Event(EVENT));
  } catch { /* private mode */ }
}

export function usePresenceDone(): Set<string> {
  const [done, setDone] = useState(() => new Set(readDone()));
  useEffect(() => {
    const on = () => setDone(new Set(readDone()));
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener("storage", on); };
  }, []);
  return done;
}

/** The next lesson on the path, in order; null once every lesson is done. */
export function nextPresenceLesson(done: Set<string>): PresenceLesson | null {
  return ALL.find((l) => !done.has(l.slug)) ?? null;
}

// ── The questions ──
/** A small, stable hash: the same lesson always shows its options in the same order. */
function seedOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function shuffled<T>(xs: T[], seed: number): T[] {
  const a = [...xs];
  let s = seed || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * A lesson's four questions. Written with the right option first (quizzes.ts);
 * shown in an order shuffled once per lesson, the same every time.
 */
export function presenceQuizFor(slug: string): { name: string; questions: QuizQuestion[] } | null {
  const found = findPresenceLesson(slug);
  const qs = PRESENCE_QUIZZES[slug];
  if (!found || !qs?.length) return null;
  const questions = qs.map((q, i): QuizQuestion => {
    const seed = seedOf(`${slug}:${i}`);
    if (q.type === "choice") {
      const order = shuffled(q.options.map((_, n) => n), seed);
      return { ...q, options: order.map((n) => q.options[n]!), answer: order.indexOf(q.answer) };
    }
    if (q.type === "blank") return { ...q, bank: shuffled(q.bank, seed) };
    return q;
  });
  return { name: found.lesson.name, questions };
}
