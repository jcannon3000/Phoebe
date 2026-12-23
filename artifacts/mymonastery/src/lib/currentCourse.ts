import { snapshotProgress, useCourseProgress } from "@/lib/courseProgress";
import { COURSE_NAME, COURSE_PATH, lessonHref, nextLesson, saintsCourseAt, useLessonsDone, useSaintsCourse } from "@/lib/saintsCourse";
import { PRESENCE_COURSE_NAME, PRESENCE_COURSE_PATH, PRESENCE_LESSON_COUNT, PRESENCE_UNITS, nextPresenceLesson, presenceCourseAt, presenceLessonHref, usePresenceDone } from "@/lib/presenceCourse";
import { WAY_OF_LOVE, WOL_LESSONS, WOL_TOTAL } from "@/lib/wayOfLoveCourse";
import { WOL_COURSE_PATH, useWolQuizResults } from "@/lib/wayOfLoveQuiz";

/**
 * THE THREE COURSES ON LEARN, AND THE ONE THAT LEADS (owner, 2026-12-22: "on
 * the Learn page, whatever course they're currently doing, or if they're not
 * doing one, just have it be the saints of the church. Have that be a hero card
 * and show the progress").
 */
export type LearnCourse = {
  key: "saints" | "wol" | "presence";
  name: string;
  /** For the hero's small top line, where the full name took two (owner,
   *  2026-12-23: "just do Brother Lawrence"). */
  shortName?: string;
  path: string;
  done: number;
  /** 0 until known: the Saints path comes from the server. */
  total: number;
  begun: boolean;
  /** When it was last worked on; 0 = never. */
  at: number;
  /** The next lesson's name, and where it opens. */
  next: string | null;
  nextHref: string;
  /** The unit that lesson is in: a count over all 277 saints would hardly move
   *  (owner, 2026-12-12: "their module progress"). */
  unit: { n: number; done: number; total: number } | null;
};

const finished = (c: LearnCourse) => c.total > 0 && c.done >= c.total;

/** The one worked on last of those under way; else the Saints; else, with the
 *  Saints finished, whichever is left. Null once every course is done. */
export function leadCourse(courses: LearnCourse[]): LearnCourse | null {
  const open = courses.filter((c) => !finished(c));
  const underWay = open.filter((c) => c.begun).sort((a, b) => b.at - a.at);
  return underWay[0] ?? open.find((c) => c.key === "saints") ?? open[0] ?? null;
}

type Unit = { lessons: { slug: string }[] };
function unitOf(units: Unit[], slug: string | undefined, done: Set<string>): LearnCourse["unit"] {
  const i = units.findIndex((u) => u.lessons.some((l) => l.slug === slug));
  if (i < 0) return null;
  const lessons = units[i]!.lessons;
  return { n: i + 1, done: lessons.filter((l) => done.has(l.slug)).length, total: lessons.length };
}

export function useLearnCourses(): LearnCourse[] {
  const saintsUnits = useSaintsCourse().data?.units ?? [];
  const saintsDone = useLessonsDone();
  const saintsAll = saintsUnits.flatMap((u) => u.lessons);
  const saintsNext = nextLesson(saintsUnits, saintsDone);
  const saintsCount = saintsAll.length ? saintsAll.filter((l) => saintsDone.has(l.slug)).length : saintsDone.size;

  // Lessons HEARD, as the home counts them. Not the course page's stricter
  // "heard and its quiz taken": someone three talks in, with no quiz taken,
  // would read as "0 of 8".
  const wol = useCourseProgress(WAY_OF_LOVE.id);
  const wolQuizzes = useWolQuizResults();
  const wolDone = WOL_LESSONS.filter((l) => wol.completed.has(l.key)).length;
  const wolNext = WOL_LESSONS.find((l) => !wol.completed.has(l.key));
  const wolQuizAt = Object.values(wolQuizzes).map((r) => Date.parse(r.at)).filter((n) => !Number.isNaN(n));

  const presenceDone = usePresenceDone();
  const presenceNext = nextPresenceLesson(presenceDone);
  const presenceCount = PRESENCE_UNITS.reduce((n, u) => n + u.lessons.filter((l) => presenceDone.has(l.slug)).length, 0);

  return [
    {
      key: "saints", name: COURSE_NAME, path: COURSE_PATH,
      done: saintsCount, total: saintsAll.length, begun: saintsCount > 0, at: saintsCourseAt(),
      next: saintsNext?.name ?? null,
      nextHref: saintsNext ? lessonHref(saintsNext.slug) : COURSE_PATH,
      unit: unitOf(saintsUnits, saintsNext?.slug, saintsDone),
    },
    {
      key: "wol", name: WAY_OF_LOVE.title, path: WOL_COURSE_PATH,
      done: wolDone, total: WOL_TOTAL,
      // A lesson finished, as for the other two: pressing play once isn't doing it.
      begun: wolDone > 0,
      at: Math.max(snapshotProgress(WAY_OF_LOVE.id).updatedAt ?? 0, ...wolQuizAt),
      next: !wolNext ? null : wolNext.key === WOL_LESSONS[0]?.key ? "The Way of Love" : wolNext.practice,
      // Its talks play on the course's own page.
      nextHref: WOL_COURSE_PATH,
      unit: null,
    },
    {
      key: "presence", name: PRESENCE_COURSE_NAME, shortName: "Brother Lawrence", path: PRESENCE_COURSE_PATH,
      done: presenceCount, total: PRESENCE_LESSON_COUNT, begun: presenceCount > 0, at: presenceCourseAt(),
      next: presenceNext?.name ?? null,
      nextHref: presenceNext ? presenceLessonHref(presenceNext.slug) : PRESENCE_COURSE_PATH,
      unit: unitOf(PRESENCE_UNITS, presenceNext?.slug, presenceDone),
    },
  ];
}
