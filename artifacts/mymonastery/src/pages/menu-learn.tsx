import { useLocation } from "wouter";
import { useOnline } from "@/lib/offline";
import { MenuHub } from "@/components/MenuHub";
import { useShowCourses, courseCompletion } from "@/lib/cacCourses";
import { seasonCardLines } from "@/components/HomeLearnSection";
import { PhoebeCard } from "@/components/PhoebeLessonCard";
import { useTodaysStudyStep, studyHaptic, CARD_NAME, useStudyLeaderboard } from "@/lib/studyWeek";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { useAuth } from "@/hooks/useAuth";
import { useQuizGroupsVisible } from "@/lib/appSettings";
import { Board } from "@/pages/admin-study-week";
import { useSaintsCourse, useLessonsDone, COURSE_PATH, COURSE_NAME } from "@/lib/saintsCourse";
import { PRESENCE_UNITS, PRESENCE_COURSE_NAME, PRESENCE_COURSE_PATH, PRESENCE_LESSON_COUNT, usePresenceDone } from "@/lib/presenceCourse";
import { WAY_OF_LOVE, WOL_LESSONS, WOL_TOTAL } from "@/lib/wayOfLoveCourse";
import { useCourseProgress } from "@/lib/courseProgress";
import { useTodaysGospelTrivia, GOSPEL_NAME, GOSPEL_MAX_POINTS } from "@/lib/gospelTrivia";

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
 *   1. Today's lesson, as Phoebe's card, done or not. Done, it says so and
 *      still opens. A day with no lesson (a rest day, a Sunday with no
 *      review) has no card, and the page starts at Courses. Under it, today's
 *      Gospel trivia, its own card (owner, 2026-12-20: "it should show up on
 *      the learn page as its own card") — lib/gospelTrivia — once written.
 *   2. Courses, in the owner's order: the Saints, Bishop Budde's Way of Love,
 *      Brother Lawrence. Each row carries its own progress.
 *   3. Listen: Presiding Bishop Curry's Way of Love, a row per season. The
 *      owner's list didn't name it and didn't take it out either.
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

  const todayStep = useTodaysStudyStep();
  const lessonCard = todayStep ? (
    <PhoebeCard
      eyebrow={todayStep.done ? `${CARD_NAME} · Done` : CARD_NAME}
      title={todayStep.step.title}
      cta={todayStep.done ? "✓ Done · Look again" : todayStep.review ? "Take the review" : "Do today's lesson"}
      onOpen={() => { studyHaptic("light"); go(todayStep.href); }}
    />
  ) : null;
  const trivia = useTodaysGospelTrivia();
  const triviaCard = trivia ? (
    <PhoebeCard
      eyebrow={`${GOSPEL_NAME} · ${trivia.done ? "Done" : "Bonus"}`}
      title={trivia.reference}
      body={`Read today's Gospel, then four questions on it. Up to ${GOSPEL_MAX_POINTS} points.`}
      cta={trivia.done ? "✓ Done · Look again" : "Take the trivia"}
      onOpen={() => { studyHaptic("light"); go(trivia.href); }}
    />
  ) : null;
  const hero = lessonCard || triviaCard ? (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>{lessonCard}{triviaCard}</div>
  ) : undefined;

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

  /**
   * THE OTHER Way of Love — Presiding Bishop Curry's (owner, 2026-09-19).
   * ONE ROW PER SEASON, so someone part-way through Season 1 who wants
   * Season 2 can see both from here; each row carries its own progress. Its
   * feed tags every episode with a season, and /cac-show's per-show endpoint
   * turns those into courses.
   */
  const { data: curryData } = useShowCourses("way-of-love-curry");
  const currySeasons = curryData?.courses ?? [];

  /**
   * THE LEADERBOARDS, HERE TOO (owner, 2026-12-20: "Lets also let the
   * leaderboards be seen on learn" · "On the learn page"). This week's board
   * for each of the reader's quiz groups — the same boards as the quiz week
   * page and the quiz's closing slide (lib/studyScores leaderboards), each
   * opening its group. After Courses, so the order the owner set on 2026-12-19
   * (today's lesson, then Courses) still holds.
   *
   * Only for someone signed in, in at least one group (owner, 2026-12-15: "make
   * sure that group features of leaderboards … are not being shown for people
   * who are not in groups"), and only where groups are switched on
   * (useQuizGroupsVisible). Nothing is drawn until the boards arrive: it sits
   * below Courses, and a heading that then vanished for everyone not in a
   * group would be worse than a section that appears.
   */
  const { user } = useAuth();
  const groupsVisible = useQuizGroupsVisible();
  const boards = useStudyLeaderboard(nextSundayYmdNY(), groupsVisible && !!user);
  const groupBoards = groupsVisible && user ? (boards.data?.groups ?? []) : [];

  return (
    <MenuHub
      title="Learn"
      emoji="🎓"
      subtitle="Guided courses in the life of prayer."
      headerSlot={hero}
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
        ...(groupBoards.length === 0 ? [] : [{
          header: "Leaderboard",
          items: [],
          content: (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {groupBoards.map((g) => <Board key={g.slug} g={g} />)}
            </div>
          ),
        }]),
        // Nothing to head when the feed hasn't answered yet: a lone header
        // over empty space reads as a section that failed.
        ...(currySeasons.length === 0 ? [] : [{
          // OFFLINE NOTHING HERE PLAYS (owner, 2026-09-06): streamed audio,
          // none of it saved to the phone, so the rows are muted and the
          // header says why.
          header: online ? "Listen" : "Listen · not available offline",
          items: currySeasons.map((c) => {
            const { completedCount, total } = courseCompletion(c);
            const { title, sub } = seasonCardLines(c.showTitle, c.title);
            return {
              emoji: "\u{1F49A}", // 💚 — no cross emojis (owner)
              label: title,
              // "0 of 12 complete" is just the length said awkwardly, so a
              // season nobody has played says how long it is instead.
              sub: [sub, c.author, completedCount > 0 ? `${completedCount} of ${total} complete` : `${total} episodes`]
                .filter(Boolean).join(" · "),
              muted: !online,
              onClick: () => go(`/cac-course/${c.id}`),
            };
          }),
        }]),
      ]}
    />
  );
}
