import { useLocation } from "wouter";
import { useOnline } from "@/lib/offline";
import { MenuHub } from "@/components/MenuHub";
import { CourseHeroCard } from "@/components/CourseHeroCard";
import { leadCourse, useLearnCourses, type LearnCourse } from "@/lib/currentCourse";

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
 * On top, the course they are doing (owner, 2026-12-22: "whatever course they're
 * currently doing, or if they're not doing one, just have it be the saints of
 * the church. Have that be a hero card and show the progress"): lib/currentCourse
 * chooses it. Then the Courses, all three always and in the owner's order: the
 * Saints, Bishop Budde's Way of Love, Brother Lawrence. Each row carries its own
 * progress and opens the whole course; the hero opens its next lesson.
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

  const courses = useLearnCourses();
  const lead = leadCourse(courses);
  const [saints, wol, presence] = courses as [LearnCourse, LearnCourse, LearnCourse];
  const badge = (c: LearnCourse) => (c.total > 0 && c.done >= c.total ? "✓ Done" : undefined);
  const count = (c: LearnCourse) => `${c.done} of ${c.total} lessons`;

  return (
    <MenuHub
      title="Learn"
      emoji="🎓"
      subtitle="Guided courses in the life of prayer."
      ruledHeaders
      // The Way of Love streams its talks: nothing to play with no connection.
      headerSlot={lead && <CourseHeroCard course={lead} muted={lead.key === "wol" && !online} />}
      groups={[
        {
          header: "Courses",
          items: [
            {
              emoji: "😇",
              label: saints.name,
              sub: saints.begun && saints.total > 0 ? `A life, then four questions · ${count(saints)}` : "A life, then four questions",
              badge: badge(saints),
              onClick: () => go(saints.path),
            },
            {
              emoji: "❤️",
              label: wol.name,
              sub: wol.done > 0 ? `Bishop Mariann Budde · ${count(wol)}` : "Bishop Mariann Budde",
              badge: badge(wol),
              muted: !online,
              onClick: () => go(wol.path),
            },
            {
              emoji: "🌳",
              label: presence.name,
              sub: presence.begun ? `Brother Lawrence · ${count(presence)}` : `Brother Lawrence · ${presence.total} short lessons`,
              badge: badge(presence),
              onClick: () => go(presence.path),
            },
          ],
        },
      ]}
    />
  );
}
