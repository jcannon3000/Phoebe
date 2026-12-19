import { useLocation } from "wouter";
import { useOnline } from "@/lib/offline";
import { MenuHub } from "@/components/MenuHub";
import { useBetaStatus } from "@/hooks/useDemo";
import { useMemo } from "react";
import { useCacLibrary } from "@/hooks/useCacLibrary";
import { useCacCourses, useShowCourses, courseCompletion } from "@/lib/cacCourses";
import { seasonCardLines } from "@/components/HomeLearnSection";
import { SaintsCourseInviteCard, PhoebeCard } from "@/components/PhoebeLessonCard";
import { useTodaysStudyStep } from "@/lib/studyWeek";
import { useSaintsCourse, useLessonsDone, nextLesson, lessonHref, COURSE_PATH, COURSE_NAME } from "@/lib/saintsCourse";
import { PRESENCE_UNITS, PRESENCE_COURSE_NAME, PRESENCE_COURSE_PATH, PRESENCE_LESSON_COUNT, usePresenceDone } from "@/lib/presenceCourse";

// Courses — the guided courses, as their own menu category (the drawer's
// Courses row and /menu's Courses group both land here). Open to everyone,
// guests included — courses are part of the light experience.
//
// TWO SECTIONS, LISTEN AND WATCH (owner, 2026-09-18: "on courses make two
// sections, one's audio one's video"). Listen leads, because The Way of Love
// leads (owner, 2026-09-05).
//
// EVERY COURSE ON EVERY PLATFORM (owner, 2026-09-18: "Why am I still not
// seeing the centering prayer courses on mobile?"). Centering Prayer and The
// Spiritual Journey are YouTube courses, and this page used to hide them in
// the app because YouTube wouldn't embed there. It does now — inline on
// Android, through the in-app reader on iOS (lib/videoEmbed, ad450600) — but
// only /learn and the home were changed then, and this page, the one the
// menu actually opens, kept its web-only gate.
export default function MenuLearnPage() {
  const [, setLocation] = useLocation();
  const go = (p: string) => setLocation(p);
  /**
   * CAC Courses sits here for ADMINS (owner: "i want admins to see CAC courses
   * under learn like the way of love").
   *
   * Gated on exactly the same test /cac-courses itself uses to admit a visitor
   * — its own guard is `if (!isBeta && !isAdmin)`. Deliberately the SAME
   * expression rather than a similar one: a row shown more widely than the
   * page admits is a row that bounces people into a "not open yet" screen, and
   * a row shown less widely hides a feature from someone who can use it. If
   * that guard is ever widened, widen it here in the same change.
   *
   * It rides CAC's podcast feeds, so — like The Way of Love — it works on iOS
   * as well as web.
   */
  const { isAdmin } = useBetaStatus();
  // Pilot groups too — the SAME test the three CAC pages use to admit a
  // visitor, so this row is never offered to someone they turn away.
  const { enabled: cacLibraryGranted } = useCacLibrary();
  // The CAC shows, one row each — the same grouping the CAC Courses page draws.
  const { data: cacData } = useCacCourses();
  /**
   * THE OTHER Way of Love — Presiding Bishop Curry's (owner, 2026-09-19:
   * "Can we add this as courses" · "The first course was with Budde not
   * curry" · "We don't have this as a course").
   *
   * His show was already in the audio library; what it wasn't was a course.
   * It needs no new page: its feed tags every episode with a season, so the
   * same per-show endpoint that turns CAC's seasons into courses turns his
   * into five, and /cac-show renders them — it gates only on a show being
   * CAC's, and this is the Episcopal Church's. So this row is open to
   * everyone, like Bishop Budde's above it.
   */
  const { data: curryData } = useShowCourses("way-of-love-curry");
  const currySeasons = curryData?.courses ?? [];
  /**
   * THE INTERIOR CASTLE, read aloud (owner, 2026-09-23, with the Apple link:
   * "COULD WE PUT THIS IN A COURSE UI?"). Same answer as Curry's show: no new
   * page, no new endpoint — the feed is in the shows registry and the per-show
   * courses endpoint hands it back as ONE course (it has no seasons), so this
   * row goes straight to the course rather than to a show page with a single
   * row on it. It follows the endpoint, so the count is never written down.
   */
  const { data: castleData } = useShowCourses("interior-castle");
  const castleCourses = castleData?.courses ?? [];
  const shows = useMemo(() => {
    const byShow = new Map<string, { showSlug: string; showTitle: string; author: string; seasonCount: number }>();
    for (const c of cacData?.courses ?? []) {
      const existing = byShow.get(c.showSlug);
      if (existing) { existing.seasonCount += 1; continue; }
      byShow.set(c.showSlug, { showSlug: c.showSlug, showTitle: c.showTitle, author: c.author, seasonCount: 1 });
    }
    return [...byShow.values()];
  }, [cacData]);
  const online = useOnline();
  // PLAY: today's lesson, marked once done (owner, 2026-12-16).
  const todayStep = useTodaysStudyStep();
  const saintsCourse = useSaintsCourse();
  const saintsLessonsDone = useLessonsDone();
  const saintsAll = (saintsCourse.data?.units ?? []).flatMap((u) => u.lessons);
  const saintsTotal = saintsAll.length;
  const saintsDoneCount = saintsAll.length ? saintsAll.filter((l) => saintsLessonsDone.has(l.slug)).length : saintsLessonsDone.size;
  // Once begun, the same Phoebe card the home's Learn shows: its unit, and
  // the next lesson (owner, 2026-12-15: "have the Saints course be
  // represented with a feature card with the Phoebe icon on it, just like it
  // would be on the Learn section of the home screen").
  // THE BROTHER LAWRENCE COURSE (owner, 2026-12-19) — lib/presenceCourse.
  const presenceDone = usePresenceDone();
  const presenceCount = PRESENCE_UNITS.reduce((n, u) => n + u.lessons.filter((l) => presenceDone.has(l.slug)).length, 0);
  const saintsUnits = saintsCourse.data?.units;
  const saintsNext = nextLesson(saintsUnits, saintsLessonsDone);
  const saintsUnitIdx = (saintsUnits ?? []).findIndex((u) => u.lessons.some((l) => l.slug === saintsNext?.slug));
  const saintsCard = saintsDoneCount === 0 || !saintsNext
    ? <SaintsCourseInviteCard />
    : (
      <PhoebeCard
        eyebrow={`${COURSE_NAME}${saintsUnitIdx >= 0 ? ` · Unit ${saintsUnitIdx + 1}` : ""}`}
        title={`Next: ${saintsNext.name}`}
        cta="Do the next lesson"
        onOpen={() => go(lessonHref(saintsNext.slug))}
      />
    );
  return (
    <MenuHub
      title="Learn"
      emoji="🎓"
      subtitle="Guided courses in the life of prayer."
      // Phoebe offers the saints course until it is begun; then its row, with progress.
      headerSlot={saintsCard}
      groups={[
        // Today's lesson, once there is one. (The psalms game that sat
        // beside it was withdrawn 2026-12-17: "get rid of the Psalm quiz
        // entirely".) Then the Brother Lawrence course, the Saints course's
        // kind: read a little, then four questions.
        {
          header: "Play",
          items: [
            ...(todayStep ? [{
              emoji: todayStep.step.emoji,
              label: "Today's Lesson",
              sub: todayStep.step.title,
              badge: todayStep.done ? "✓ Done" : undefined,
              onClick: () => go(todayStep.href),
            }] : []),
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
        {
          /**
           * OFFLINE NOTHING HERE PLAYS (owner, 2026-09-06: "same thing with
           * courses"). Every course is streamed audio or video and none is
           * saved to the phone, so with no connection the rows are muted and
           * each section says so rather than letting someone tap into a dead
           * player.
           */
          header: online ? "Listen" : "Listen · not available offline",
          items: [
            // Way of Love first (owner, 2026-09-05), then every CAC show as
            // its own row — "bring them out of the folder of just CAC Courses".
            { emoji: "❤️", label: "The Way of Love with Bishop Budde", sub: "Bishop Mariann Budde", muted: !online, onClick: () => go("/way-of-love-course") },
            /**
             * ONE ROW PER SEASON of the Presiding Bishop's Way of Love (owner,
             * 2026-09-19: "And have its own card on the courses page"). It was
             * a single row for the show that you then drilled into, so someone
             * part-way through Season 1 who wanted Season 2 could not see
             * either from here. Each row carries its own progress, so starting
             * one while the other is half-done reads correctly.
             *
             * Named so each says WHOSE: the row above is Bishop Budde's course.
             * The CAC's own shows keep a row per SHOW below — there are dozens
             * of seasons there, and listing them flat would bury everything
             * else on this page.
             */
            ...currySeasons.map((c) => {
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
            // NO CAC PODCASTS (owner, 2026-09-30: "Get rid of the CAC Podcasts
            // in learn even for admins"). The per-show rows are gone for
            // everyone; the Curry seasons above ride the same feed machinery
            // and stay.
          ],
        },
        {
          header: online ? "Watch" : "Watch · not available offline",
          items: [
            /**
             * NO GOSPEL SIMPLICITY (owner, 2026-12-12: "Let's take out the
             * Gospel Simplicity series from the Learn"). The three
             * conversations from Austin Suggs's channel are off all three
             * Learn surfaces — here, the menu hub, and the home's Learn
             * section. /bcp-videos still answers, so anyone part-way through
             * keeps their place and one row brings the series back; see
             * lib/bcpVideos.
             */
            { emoji: "🕯️", label: "Centering Prayer", sub: "Learn the practice with Fr. Keating", muted: !online, onClick: () => go("/centering-prayer") },
            { emoji: "🎓", label: "The Spiritual Journey", sub: "Keating's full contemplative series", muted: !online, onClick: () => go("/journey") },
          ],
        },
        /**
         * AUDIOBOOKS — a section of its own (owner, 2026-09-23: "Make the
         * second section 'Audiobooks'" · "put it in there"). A book read
         * straight through is a different thing from a course of talks, and
         * saying so lets more of them arrive here without crowding Listen.
         *
         * LAST, under the videos (owner, 2026-10-21: "I want Interior Castle
         * to be bellow the videos on the learn page"). It sat between Listen
         * and Watch, which put a single book above every course on the page.
         */
        // Nothing to head when the feed hasn't answered yet — a lone header
        // over empty space reads as a section that failed.
        ...(castleCourses.length === 0 ? [] : [{
          header: online ? "Audiobooks" : "Audiobooks · not available offline",
          items: castleCourses.map((c) => {
            const { completedCount, total } = courseCompletion(c);
            return {
              emoji: "🏰",
              label: c.showTitle,
              // Chapters, not episodes — it is a book.
              sub: [c.author, completedCount > 0 ? `${completedCount} of ${total} complete` : `${total} chapters`]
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
