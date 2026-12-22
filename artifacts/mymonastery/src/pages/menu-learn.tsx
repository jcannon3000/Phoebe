import { useLocation } from "wouter";
import { useOnline } from "@/lib/offline";
import { MenuHub } from "@/components/MenuHub";
import { useSaintsCourse, useLessonsDone, COURSE_PATH, COURSE_NAME } from "@/lib/saintsCourse";
import { PRESENCE_UNITS, PRESENCE_COURSE_NAME, PRESENCE_COURSE_PATH, PRESENCE_LESSON_COUNT, usePresenceDone } from "@/lib/presenceCourse";
import { WAY_OF_LOVE, WOL_LESSONS, WOL_TOTAL } from "@/lib/wayOfLoveCourse";
import { useCourseProgress } from "@/lib/courseProgress";

/**
 * LEARN (/menu/learn — the drawer's Learn row and /menu's Learn group both
 * land here). Open to everyone, guests included.
 *
 * THE SHAPE (owner, 2026-12-19: "The practice of the presence of God should
 * not be under play … let's redo this … use the headers with lines like the
 * others … at the top, have the hero card be today's lesson … and then the
 * next one be courses. So you have the saints, you have the way of love with
 * Bishop Buddy, and then you have this one"):
 *
 * Now just the Courses, in the owner's order: the Saints, Bishop Budde's Way
 * of Love, Brother Lawrence. Each row carries its own progress.
 *
 * THE OTHER WAY OF LOVE, Presiding Bishop Curry's, was a Listen section here
 * until 2026-12-22 ("Put the Way of Love podcast there instead of on
 * courses"): it is on /menu/podcasts.
 *
 * THE QUIZZES HAVE THEIR OWN PAGE (owner, 2026-12-22: "How about we make one
 * page that calls daily quizzes and another page that calls learn, and that's
 * where we have the courses, and the leaderboard's not on the courses page").
 * Today's lesson, Gospel Trivia and the leaderboards were at the top of this
 * one; they are at /study-week now (pages/admin-study-week), which has its own
 * row on both menus.
 *
 * TAKEN OUT (same message: "Let's just take out the interior castle, and let's
 * take out centering prayer, the spiritual journey"): Interior Castle, Centering
 * Prayer and The Spiritual Journey are off this page, /menu's Learn group, the
 * home's Learn and /learn. Their routes still answer, so anyone part-way
 * through keeps their place, and one row brings a course back. No Play
 * section; no Watch or Audiobooks sections either, since nothing is left in
 * them. (Gospel Simplicity went the same way on 2026-12-12; the CAC podcasts
 * on 2026-09-30.)
 */
export default function MenuLearnPage() {
  const [, setLocation] = useLocation();
  const go = (p: string) => setLocation(p);
  const online = useOnline();

  // The Saints course: lessons done of its whole length, once the course has loaded.
  const saintsCourse = useSaintsCourse();
  const saintsLessonsDone = useLessonsDone();
  const saintsAll = (saintsCourse.data?.units ?? []).flatMap((u) => u.lessons);
  const saintsTotal = saintsAll.length;
  const saintsDoneCount = saintsAll.length ? saintsAll.filter((l) => saintsLessonsDone.has(l.slug)).length : saintsLessonsDone.size;

  // Bishop Budde's Way of Love: the current lessons only, as the home counts them.
  const wol = useCourseProgress(WAY_OF_LOVE.id);
  const wolDone = WOL_LESSONS.filter((l) => wol.completed.has(l.key)).length;

  // Brother Lawrence (lib/presenceCourse).
  const presenceDone = usePresenceDone();
  const presenceCount = PRESENCE_UNITS.reduce((n, u) => n + u.lessons.filter((l) => presenceDone.has(l.slug)).length, 0);

  return (
    <MenuHub
      title="Learn"
      emoji="🎓"
      subtitle="Guided courses in the life of prayer."
      ruledHeaders
      groups={[
        {
          header: "Courses",
          items: [
            {
              emoji: "😇",
              label: COURSE_NAME,
              sub: saintsDoneCount > 0 && saintsTotal > 0
                ? `A life, then four questions · ${saintsDoneCount} of ${saintsTotal} lessons`
                : "A life, then four questions",
              badge: saintsTotal > 0 && saintsDoneCount >= saintsTotal ? "✓ Done" : undefined,
              onClick: () => go(COURSE_PATH),
            },
            {
              emoji: "❤️",
              label: "The Way of Love with Bishop Budde",
              sub: wolDone > 0 ? `Bishop Mariann Budde · ${wolDone} of ${WOL_TOTAL} lessons` : "Bishop Mariann Budde",
              badge: wolDone >= WOL_TOTAL ? "✓ Done" : undefined,
              // Streamed audio: nothing to play with no connection.
              muted: !online,
              onClick: () => go("/way-of-love-course"),
            },
            {
              emoji: "🌳",
              label: PRESENCE_COURSE_NAME,
              sub: presenceCount > 0
                ? `Brother Lawrence · ${presenceCount} of ${PRESENCE_LESSON_COUNT} lessons`
                : `Brother Lawrence · ${PRESENCE_LESSON_COUNT} short lessons`,
              badge: presenceCount === PRESENCE_LESSON_COUNT ? "✓ Done" : undefined,
              onClick: () => go(PRESENCE_COURSE_PATH),
            },
          ],
        },
      ]}
    />
  );
}
