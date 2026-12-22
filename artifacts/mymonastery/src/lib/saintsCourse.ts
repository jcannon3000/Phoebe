/**
 * THE SAINTS COURSE (owner, 2026-12-12: "Duolingo has like a course, and you
 * work through it … group saints … different modules with the different
 * saints" · "make sure major feasts are there too").
 *
 * The path (17 units, a lesson a saint or feast) comes from the server
 * (api-server lib/saintsCourse.data.ts). A lesson is the feast-day lesson
 * untied from its date: /study-read?lesson=<slug> (Phoebe, then their life in
 * the reader) → /study-quiz?lesson=<slug> (four questions) → their collect.
 *
 * PROGRESS IS KEPT ON THE DEVICE and shared with the person's others by
 * lib/courseSync (2026-12-22). A lesson is done once its
 * quiz is finished. THE PATH IS WALKED IN ORDER (owner, 2026-12-12: "dont
 * let users skip modules" · "they have to complete the first one first"):
 * only the next lesson, and those already done, open. A feast day's own quiz
 * (feastQuizAction) is the one way in out of order, and counts when done.
 * A finished lesson also keeps the quiz streak (lib/studyWeek).
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { QuizQuestion } from "@/lib/studyWeek";

export type CourseLesson = { slug: string; name: string; url: string };
export type CourseUnit = { key: string; title: string; emoji: string; blurb: string; lessons: CourseLesson[] };

export const COURSE_NAME = "Saints of the Church";

export function useSaintsCourse() {
  return useQuery<{ units: CourseUnit[] }>({
    queryKey: ["/api/saints-course"],
    queryFn: () => apiRequest("GET", "/api/saints-course"),
    staleTime: 60 * 60_000,
  });
}

/** One lesson and the unit it sits in, by slug. */
export function findLesson(units: CourseUnit[] | undefined, slug: string | null): { unit: CourseUnit; lesson: CourseLesson; index: number } | null {
  if (!units || !slug) return null;
  for (const unit of units) {
    const index = unit.lessons.findIndex((l) => l.slug === slug);
    if (index >= 0) return { unit, lesson: unit.lessons[index]!, index };
  }
  return null;
}

/** A lesson's four questions. Written on the server the first time anyone opens it, so the first open can take a few seconds. */
export function useLessonQuiz(slug: string | null) {
  return useQuery<{ questions: QuizQuestion[] }>({
    queryKey: ["/api/saints-course/quiz", slug],
    queryFn: () => apiRequest("GET", `/api/saints-course/quiz?slug=${encodeURIComponent(slug!)}`),
    enabled: !!slug,
    staleTime: Infinity,
    retry: 1,
  });
}

// ─── progress, on this device ────────────────────────────────────────────────

const KEY = "phoebe:saints-course";
const EVENT = "phoebe:saints-course-changed";

function readDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return Array.isArray(v?.done) ? v.done.filter((x: unknown) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/**
 * WHEN THE COURSE WAS LAST WORKED ON, so Learn can lead with the course someone
 * is doing (lib/currentCourse). 0 = never. Progress from before this was kept
 * counts from the day the course opened, the earliest it can have been.
 */
const OPENED = Date.UTC(2026, 11, 12);
export function saintsCourseAt(): number {
  try {
    const at = JSON.parse(localStorage.getItem(KEY) || "{}")?.at;
    if (typeof at === "number") return at;
  } catch { /* below */ }
  return readDone().length > 0 ? OPENED : 0;
}

/** `aside`: a feast day's own quiz, taken away from the path. It counts the
 *  lesson, but isn't someone working through the course. */
export function markLessonDone(slug: string, aside = false): void {
  try {
    const at = aside ? saintsCourseAt() : Date.now();
    const done = readDone();
    if (!done.includes(slug)) done.push(slug);
    localStorage.setItem(KEY, JSON.stringify({ done, at }));
    window.dispatchEvent(new Event(EVENT));
  } catch { /* private mode */ }
}

export function useLessonsDone(): Set<string> {
  const [done, setDone] = useState(() => new Set(readDone()));
  useEffect(() => {
    const on = () => setDone(new Set(readDone()));
    window.addEventListener(EVENT, on);
    window.addEventListener("storage", on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener("storage", on); };
  }, []);
  return done;
}

/** The lesson to do next: the first not yet done, in path order. */
export function nextLesson(units: CourseUnit[] | undefined, done: Set<string>): CourseLesson | null {
  for (const u of units ?? []) for (const l of u.lessons) if (!done.has(l.slug)) return l;
  return null;
}

/** Open to tap: a lesson done, or the one next on the whole path. */
export function isLessonOpen(slug: string, done: Set<string>, upNext: string | null): boolean {
  return done.has(slug) || slug === upNext;
}

export const lessonHref = (slug: string): string => `/study-read?lesson=${encodeURIComponent(slug)}`;
export const COURSE_PATH = "/saints-course";

/**
 * TAKE THE QUIZ FROM THE FEAST'S OWN PAGE (owner, 2026-12-12: "When you go
 * just through the typical feast, have a thing at the bottom that says take
 * quiz"). The day's Forward Movement page is a course lesson, so its quiz is
 * that lesson's: the reader's foot button goes straight to it, and finishing
 * it counts the lesson done on the path too. The few calendar days that are
 * anniversaries rather than lives aren't lessons, and get no button.
 */
const NOT_LESSONS = new Set(["independence-day", "first-bcp", "samuel-seabury", "barbara-harris"]);
export function feastQuizAction(feastUrl: string | null | undefined, go: (href: string) => void): { label: string; run: () => void } | undefined {
  const slug = /prayer\.forwardmovement\.org\/calendar\/([a-z0-9-]+)/.exec(feastUrl ?? "")?.[1];
  if (!slug || NOT_LESSONS.has(slug)) return undefined;
  // Back to where the feast was opened (owner, 2026-12-12: "it should go to
  // the home if it came from the home") — study-quiz reads ?back=.
  return { label: "Take quiz", run: () => go(`/study-quiz?lesson=${encodeURIComponent(slug)}&back=${encodeURIComponent(window.location.pathname)}`) };
}
