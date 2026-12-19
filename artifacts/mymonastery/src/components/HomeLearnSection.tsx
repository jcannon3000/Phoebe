// ─── Home "Learn" section — continue (or start) a course from the home ───────
//
// Sits right after the Daily progress spine: a "Learn" header, then one card
// per course you're TAKING — "Continue · <next episode>" with a play button and
// your progress bar. If you haven't started anything, a single quiet
// "Start course" card offers the platform's flagship instead of a menu of all.
//
// PLATFORM: every course appears on every platform. The two video courses
// (Centering Prayer, The Spiritual Journey) used to be web-only, because
// YouTube would not embed inside the app; their pages handle that themselves
// now (lib/videoEmbed), so nothing is hidden here.
//
// FOURTEEN DAYS (owner, 2026-09-16): a course nobody has engaged with for two
// weeks leaves the home — the "Start course" offer of the flagship too,
// counted from the day it was first offered. See selectHomeCourses and
// courseProgress.ts (COURSE_HOME_STALE_MS).

import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { useInViewOnce } from "@/hooks/useInViewOnce";
import { useSplashCleared } from "@/hooks/useSplashCleared";
import { PhoebeLessonCard, PhoebeCard, usePhoebeLesson, useQuizLeadsHome, SaintsCourseInviteCard } from "@/components/PhoebeLessonCard";
import { SaintQuizCard, quizTaken } from "@/components/SaintQuizCard";
import { useAuth } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";
import { useSaintsCourse, useLessonsDone, nextLesson, lessonHref, COURSE_PATH, COURSE_NAME } from "@/lib/saintsCourse";
import { PRESENCE_UNITS, PRESENCE_COURSE_PATH, usePresenceDone, nextPresenceLesson } from "@/lib/presenceCourse";
import { routineStarted, inheritedRoutine } from "@/lib/routineStart";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { Play } from "lucide-react";
import {
  useCourseProgress,
  useAnyCourseProgressTick,
  isCourseHiddenFromHome,
  COURSE_HIDDEN_EVENT,
  snapshotProgress,
  isCourseStaleForHome,
  courseOfferedSince,
  markCourseOffered,
} from "@/lib/courseProgress";
import {
  CENTERING_PRAYER,
  CENTERING_INDEX,
  SPIRITUAL_JOURNEY,
  JOURNEY_INDEX,
  videoLabel,
  type CourseIndex,
} from "@/lib/spiritualJourney";
import { WAY_OF_LOVE, WOL_LESSONS, WOL_TOTAL } from "@/lib/wayOfLoveCourse";
import { useCacCourses, useShowCourses, courseCompletion } from "@/lib/cacCourses";
import { useCacLibrary } from "@/hooks/useCacLibrary";
import { useBetaStatus } from "@/hooks/useDemo";

const FONT = "'Space Grotesk', sans-serif";
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
export type LearnCard = {
  key: string;
  /**
   * THE COURSE'S OWN ID — what lib/courseProgress stores progress and
   * "off my home screen" under.
   *
   * It is NOT the key: the podcast courses prefix theirs ("show-…", "cac-…")
   * so two lists can't collide, and the hidden-from-home filter was asking
   * about the prefixed key while every page wrote the raw id. So "Remove from
   * my home screen" wrote a row nothing ever read, and the card stayed
   * (owner, 2026-09-25, of the Bishop Budde podcast).
   */
  courseId: string;
  title: string;
  /** Extra context before the lesson count on the quiet second line — a
   *  season's own name, where the title carries only its number. */
  sub?: string;
  /** The card's emoji, in the rhythm card's left slot (owner, 2026-09-19:
   *  "Emoji on the left, cta on the right"). One per course, none of them a
   *  cross. */
  emoji: string;
  nextLabel: string;
  href: string;
  done: number;
  total: number;
  started: boolean;
  /** When this course's progress was last touched — playing an episode
   *  (setLast + markStarted) or finishing one. 0 = never. */
  updatedAt: number;
};

// The next lesson of a VIDEO course: resume the last-opened video if it isn't
// finished, else the first uncompleted one in course order.
function videoCourseCard(
  course: { id: string; title: string },
  emoji: string,
  index: CourseIndex,
  href: string,
  progress: { completed: Set<string>; completedCount: number; lastId?: string; started: boolean },
): Omit<LearnCard, "updatedAt"> {
  const { completed, completedCount, lastId } = progress;
  const resume = lastId && index.get(lastId) && !completed.has(lastId) ? index.get(lastId) : undefined;
  const nextVid = resume ?? index.videos.find((v) => !completed.has(v.id)) ?? index.videos[0];
  return {
    key: course.id,
    // A video course's key IS its id — the prefixes belong to the podcast
    // lists, which have two sources that could collide.
    courseId: course.id,
    emoji,
    title: course.title,
    nextLabel: nextVid ? videoLabel(nextVid) : "",
    href: nextVid ? `${href}?v=${nextVid.id}` : href,
    // Only THIS course's current videos count: an id completed under an older
    // syllabus must not make a course look finished early, or read "9 of 8".
    done: index.videos.filter((v) => completed.has(v.id)).length,
    total: index.total,
    // "Started" = an explicit play/open (markStarted) or real progress — NEVER
    // a mere page visit (lastId is stamped on visits for resume, so it can't
    // count here or browsing the Learn tab fills the home with Continue cards).
    started: completedCount > 0 || progress.started,
  };
}

/**
 * A SEASON CARD'S TWO LINES.
 *
 * These courses are seasons of a show, and the show's name is the long part:
 * "The Way of Love with Bishop Michael Curry · Season 2: Hope for the World
 * and in Our Lives" wanted 628px in a 237px line, so both cards read "The Way
 * of Love with Bish…" and the one thing telling the seasons apart was the part
 * that got cut (owner, 2026-09-19: each season is its own card, and it must be
 * clear which is which).
 *
 * So the season leads — what truncates is then the SHOW, which the cards share
 * anyway — and the season's own name goes to the second line, in front of the
 * lesson count. A course that is not a season of anything is unchanged.
 */
export function seasonCardLines(showTitle: string, courseTitle: string): { title: string; sub?: string } {
  const m = /^\s*(Season\s+\d+)\s*(?:[:\u2014-]\s*(.+))?$/i.exec(courseTitle);
  if (!m) return { title: `${showTitle} · ${courseTitle}` };
  /**
   * A SEASON WITH A NAME IS CALLED BY IT (owner, 2026-09-19, of Bishop
   * Curry's two: "Let's do The Way of Love: Seven Practices and The Way of
   * Love: Beyond the Church Walls").
   *
   * "Season 1 · The Way of Love" with the theme underneath told you the
   * ordinal and hid the subject. Where the show has named its season, that
   * name IS the course; the ordinal only stands in when there is nothing
   * better, and the leading "The" comes off so the line does not read
   * "The Way of Love: The Seven Practices".
   */
  const name = m[2]?.trim().replace(/^The\s+/i, "") || "";
  if (name) return { title: `${showTitle}: ${name}` };
  return { title: `${m[1]} · ${showTitle}` };
}

/**
 * WHICH COURSES THE HOME SHOWS — pure, so it can be tested without React.
 *
 * Active courses (started, unfinished, engaged within 14 days), most recently
 * engaged first. With nothing active, the one quiet "Start course" offer —
 * the flagship — as long as it is not itself lapsed: a started one that
 * went quiet for 14 days is gone like any other, and a never-started one
 * lapses 14 days after the home first offered it (`wolOfferedAt`, 0 = never
 * offered yet, so it shows and gets stamped).
 */
export function selectHomeCourses(
  onHome: LearnCard[],
  wolId: string,
  wolOfferedAt: number,
  now: number = Date.now(),
): LearnCard[] {
  const fresh = (c: LearnCard) => !isCourseStaleForHome(c.updatedAt, now);
  // MOST RECENTLY LISTENED FIRST (owner, 2026-09-05: "order the courses on
  // the home screen based on which one was listened to last"). Playing an
  // episode stamps the course's progress, so the one you had on last leads;
  // ties (never played, or equal stamps) keep the list's own order.
  const active = onHome
    .filter((c) => c.started && c.done < c.total && fresh(c))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  /**
   * ONE AT A TIME (owner, 2026-09-25: "Lets also show only one course at a
   * time").
   *
   * Someone part-way through three courses had three cards, and the home is a
   * day's rhythm rather than a shelf. The one they had on last leads — the
   * sort above is by when each was touched — so the card follows what they
   * are actually doing, and the others are a tap away under Courses.
   */
  if (active.length > 0) return active.slice(0, 1);
  const wol = onHome.find((c) => c.key === wolId);
  if (!wol || wol.done >= wol.total) return [];
  if (wol.started) return fresh(wol) ? [wol] : [];
  return wolOfferedAt === 0 || !isCourseStaleForHome(wolOfferedAt, now) ? [wol] : [];
}

export function HomeLearnSection() {
  /**
   * NOT BEFORE THERE IS A ROUTINE (owner, 2026-09-28). The newcomer's home is
   * five cards, one of which IS Learn — a courses band underneath would be
   * the same offer twice, and the noise those cards replace. Declared above
   * every hook below it is not possible (hooks must run unconditionally), so
   * this sits with them: see the note on hiddenTick for what that cost once.
   */
  const beforeRoutine = !routineStarted() && !inheritedRoutine();

  const [, setLocation] = useLocation();
  const centering = useCourseProgress(CENTERING_PRAYER.id);
  const journey = useCourseProgress(SPIRITUAL_JOURNEY.id);
  const wol = useCourseProgress(WAY_OF_LOVE.id);
  /**
   * RE-RENDER ON ANY COURSE'S PROGRESS (owner, 2026-09-14: "when someone is
   * finished with a course, make sure it disappears from the home screen …
   * make sure things are not stuck").
   *
   * The three hooks above are reactive, but the CAC season cards below read
   * progress through snapshotProgress() at render, so nothing told this
   * section when a season's last episode finished. Audio keeps playing on the
   * home in the mini-player, so a season could end right here and its card sit
   * on, finished, until something unrelated re-rendered. This tick is that
   * signal. Above the early return, like every hook here.
   */
  useAnyCourseProgressTick();

  /**
   * CAC seasons appear here too, once someone is actually listening (owner:
   * "if the admin is listening to it … showing up on their home screen like
   * the Bishop Buddy one").
   *
   * GATED ON THE SAME EXPRESSION as cac-courses / cac-show / cac-course and
   * the Learn row: `isAdmin || cacLibraryGranted`. A home card that opens a
   * page which then turns you away is worse than no card, and this is the
   * fifth surface that has to agree — widen one, widen all.
   *
   * The fetch is skipped entirely for everyone else rather than fetched and
   * filtered, so an ungranted account never asks for a catalogue it may not
   * see.
   */
  const { isAdmin } = useBetaStatus();
  const { enabled: cacLibraryGranted } = useCacLibrary();
  // NO CAC PODCASTS in Learn, not even for admins (owner, 2026-09-30) — so no
  // Continue card for a CAC course either, and the feed isn't fetched.
  const maySeeCac = false && (isAdmin || cacLibraryGranted);
  const { data: cacData } = useCacCourses({ enabled: maySeeCac });
  // No gate: the Way of Love show is the Episcopal Church's, not CAC's, and
  // every course in the app is offered to everyone (see /menu/learn).
  const { data: curryData } = useShowCourses("way-of-love-curry");
  // The Interior Castle, read aloud — a course like any other here, and a long
  // one, so a reader part-way through the Sixth Mansions needs the way back in
  // (owner, 2026-09-23: "Why is the audiobook not showing up in the home
  // screen when it is being done?"). Same show endpoint, same no-gate reason.
  const { data: castleData } = useShowCourses("interior-castle");

  const cards: LearnCard[] = [];
  /*
   * THE VIDEO COURSES ARE ON THE HOME EVERYWHERE NOW (owner, 2026-09-18).
   * They were web-only here because their pages refused to play in the app —
   * a card that opened a "watch this on the web" wall. The pages play on a
   * phone now (inline where YouTube embeds, through the in-app reader where it
   * doesn't — lib/videoEmbed), so a course someone is in the middle of belongs
   * on their home whatever they are holding.
   */
  {
    // NO GOSPEL SIMPLICITY (owner, 2026-12-12: "Let's take out the Gospel
    // Simplicity series from the Learn") — no card here either, so a
    // part-watched series can't bring it back onto the home.
    // 🧘🏽 the sit itself, 🧭 a journey — neither a cross.
    cards.push({ ...videoCourseCard(CENTERING_PRAYER, "\u{1F9D8}\u{1F3FD}", CENTERING_INDEX, "/centering-prayer", centering), updatedAt: snapshotProgress(CENTERING_PRAYER.id).updatedAt ?? 0 });
    cards.push({ ...videoCourseCard(SPIRITUAL_JOURNEY, "\u{1F9ED}", JOURNEY_INDEX, "/journey", journey), updatedAt: snapshotProgress(SPIRITUAL_JOURNEY.id).updatedAt ?? 0 });
  }
  {
    const nextLesson = WOL_LESSONS.find((l) => !wol.completed.has(l.key)) ?? WOL_LESSONS[0];
    cards.push({
      key: WAY_OF_LOVE.id,
      courseId: WAY_OF_LOVE.id,
      emoji: "\u{1F49A}", // 💚
      title: WAY_OF_LOVE.title,
      // Text only — no lesson emoji on the course cards (owner).
      // The first episode reads as the course's own name on the card (owner,
      // 2026-12-15: "when its on the first card as the first episode instead
      // of 'Introduction' Have it say 'The Way of Love with Bishop Budde'").
      nextLabel: !nextLesson ? "" : nextLesson.key === WOL_LESSONS[0]?.key ? WAY_OF_LOVE.title : nextLesson.practice,
      href: "/way-of-love-course",
      // The current lessons only, for the same reason as the video courses.
      done: WOL_LESSONS.filter((l) => wol.completed.has(l.key)).length,
      total: WOL_TOTAL,
      started: wol.completedCount > 0 || wol.started,
      updatedAt: snapshotProgress(WAY_OF_LOVE.id).updatedAt ?? 0,
    });
  }

  /**
   * One card per CAC SEASON in progress. Seasons rather than shows, because a
   * season is the thing with a start and an end — "Turning to the Mystics" as
   * a whole has thirteen of them and no finish line, so a progress bar across
   * the show would never move.
   *
   * The list below already drops anything not started or already finished, so
   * these are simply offered on the same terms as every other course and the
   * shared filter decides.
   */
  /**
   * …and one per season of Bishop Curry's Way of Love, the same way. His five
   * seasons (9522e0b6) come from the SHOW endpoint rather than the CAC one —
   * the show is the Episcopal Church's, open to everyone — so without this
   * loop a season someone had started could never reach the home.
   */
  for (const c of curryData?.courses ?? []) {
    const { completedCount, total, nextTitle, isStarted, updatedAt } = courseCompletion(c);
    if (!isStarted) continue;
    cards.push({
      // show- rather than cac-: the two loops would collide the day the Way of
      // Love joins CAC_COURSE_SHOW_SLUGS, which that list invites.
      key: `show-${c.id}`,
      courseId: c.id,
      // ❤️‍🔥 for the Way of Love's seasons: 💚 is the whole course's card
      // above, and these are the same love, taught.
      emoji: "\u{2764}\u{FE0F}\u{200D}\u{1F525}",
      ...seasonCardLines(c.showTitle, c.title),
      nextLabel: nextTitle ?? "",
      href: `/cac-course/${c.id}`,
      done: completedCount,
      total,
      started: true,
      updatedAt,
    });
  }

  /**
   * …and the audiobook, which is one course of 28 chapters rather than a set
   * of seasons. Its own loop rather than a shared one because each of these
   * shows picks its own emoji and card lines; the shared filter below still
   * decides whether it is offered.
   */
  for (const c of castleData?.courses ?? []) {
    const { completedCount, total, nextTitle, isStarted, updatedAt } = courseCompletion(c);
    if (!isStarted) continue;
    cards.push({
      key: `show-${c.id}`,
      courseId: c.id,
      emoji: "\u{1F3F0}", // 🏰 — the castle of the title
      title: c.showTitle,
      nextLabel: nextTitle ?? "",
      href: `/cac-course/${c.id}`,
      done: completedCount,
      total,
      started: true,
      updatedAt,
    });
  }

  for (const c of maySeeCac ? (cacData?.courses ?? []) : []) {
    const { completedCount, total, nextTitle, isStarted, updatedAt } = courseCompletion(c);
    if (!isStarted) continue;
    cards.push({
      key: `cac-${c.id}`,
      courseId: c.id,
      // The CAC's own emoji, the one its daily meditation card wears.
      emoji: "\u{1F335}",
      ...seasonCardLines(c.showTitle, c.title),
      nextLabel: nextTitle ?? "",
      href: `/cac-course/${c.id}`,
      done: completedCount,
      total,
      started: true,
      updatedAt,
    });
  }

  // ONLY ACTIVE courses appear on the home (owner): started and not yet
  // finished. A FRESH home with nothing in flight (owner, for first opens)
  // offers exactly one quiet "Start course" card — Bishop Budde's Experiencing
  // Jesus (id "way-of-love", renamed 2026-09-19; Curry's Way of Love is the
  // show above),
  // the flagship on every platform — instead of a menu of all. Once everything
  // is finished, the section disappears; starting something else happens from
  // the Learn tab.
  // …and not one the reader has taken off their home (owner). Re-read on the
  // change event so hiding one from its own page removes it here without a
  // reload.
  const [hiddenTick, setHiddenTick] = useState(0);
  useEffect(() => {
    const bump = () => setHiddenTick((n) => n + 1);
    window.addEventListener(COURSE_HIDDEN_EVENT, bump);
    return () => window.removeEventListener(COURSE_HIDDEN_EVENT, bump);
  }, []);
  // `hiddenTick` is read so the filter re-runs when the event fires; the value
  // itself carries no meaning.
  void hiddenTick;
  /**
   * THE VIEWPORT GATE, ABOVE THE EARLY RETURN — AND IT MUST SURVIVE IT.
   *
   * `useRef` and `useInView` used to sit AFTER `if (show.length === 0) return
   * null;` — so the moment `show` flips from non-empty to empty (a course
   * finishing, or `hiddenTick` changing what's hidden) the hook count for
   * this component changes between renders and React throws "Rendered fewer
   * hooks than expected." `hiddenTick` bumps on the same `COURSE_HIDDEN_EVENT`
   * this component listens for, and it fires on login and on app-resume via
   * `courseProgress.ts`'s snapshot re-read — so backgrounding and reopening
   * the app, on the HOME SCREEN, could take the whole app down.
   *
   * Hooks now run unconditionally; the early return moves below them. But
   * moving the hook up is only half of it: framer-motion's `useInView`
   * attaches its observer ONCE, at mount, and bails when the ref is still
   * null — which it is on every render this component returns null from. The
   * podcast courses arrive from `useShowCourses`, an ASYNC fetch, so a
   * started Bishop Curry season had no card on the first render and a stuck
   * `inView === false` on every render after it: the band mounted at opacity
   * 0 and left ~180px of blank ground between Done and Explore (owner,
   * 2026-11-22). `useInViewOnce` attaches on the node instead of on mount.
   */
  const [rootRef, inView] = useInViewOnce();
  // …and not while the splash is still over the home (owner, 2026-12-16:
  // "the learn things should cascade in"). On a short home this section is
  // in view at launch, so the observer fired under the cover and the whole
  // cascade was spent before the home was visible — see useSplashCleared.
  const splashCleared = useSplashCleared();
  // Today's Daily Quiz, offered with Phoebe at the top of Learn (owner,
  // 2026-12-12) — see PhoebeLessonCard for when. A hook, so above the returns.
  // Leading the home as its hero, it isn't repeated here.
  const quizLeads = useQuizLeadsHome();
  const lesson = usePhoebeLesson();
  // NOT SIGNED UP: Phoebe's card at the top of Learn is "Which saint are you? Take
  // the quiz" (owner, 2026-12-17) — open to anyone, and it ends on a sign-up. Their
  // own Phoebe cards (today's lesson, the Saints course invite) give way to it: one
  // Phoebe card at a time in this section. ONLY UNTIL THEY'VE TAKEN IT (owner,
  // 2026-12-17: "if they've already taken it, we shouldn't be showing it there");
  // after that their own cards return, and the quiz card shows nowhere on Home.
  const { user: learnUser } = useAuth();
  const guestQuiz = isDeviceLocalGuest(learnUser) && !quizTaken();
  // THE SAINTS COURSE, a standing card under Learn (owner, 2026-12-12: "have
  // this new Saints course be under learn") — lib/saintsCourse.
  const saintsCourse = useSaintsCourse();
  const saintsDone = useLessonsDone();
  const saintsUnits = saintsCourse.data?.units;
  const saintsTotal = (saintsUnits ?? []).reduce((n, u) => n + u.lessons.length, 0);
  const saintsCount = (saintsUnits ?? []).reduce((n, u) => n + u.lessons.filter((l) => saintsDone.has(l.slug)).length, 0);
  const saintsNext = nextLesson(saintsUnits, saintsDone);
  /**
   * ITS MODULE, NOT THE WHOLE COURSE (owner, 2026-12-12: "cards on the home
   * screen that shows what's next, like their module progress, kind of like
   * with the spiritual journey"). The unit the next lesson is in: its number
   * and name, the lesson up next, and how far through that unit they are.
   */
  const saintsUnitIdx = (saintsUnits ?? []).findIndex((u) => u.lessons.some((l) => l.slug === saintsNext?.slug));
  const saintsUnit = saintsUnitIdx >= 0 ? saintsUnits![saintsUnitIdx]! : null;
  const unitDone = saintsUnit ? saintsUnit.lessons.filter((l) => saintsDone.has(l.slug)).length : saintsCount;
  const unitTotal = saintsUnit ? saintsUnit.lessons.length : saintsTotal;
  /**
   * THE BROTHER LAWRENCE COURSE (owner, 2026-12-19) — lib/presenceCourse. The
   * Saints course's rule: here only once begun, as its progress row, its unit
   * and the lesson up next. Before that the Learn page offers it.
   */
  const presenceDone = usePresenceDone();
  const presenceNext = nextPresenceLesson(presenceDone);
  const presenceStarted = PRESENCE_UNITS.some((u) => u.lessons.some((l) => presenceDone.has(l.slug)));
  const presenceUnitIdx = PRESENCE_UNITS.findIndex((u) => u.lessons.some((l) => l.slug === presenceNext?.slug));
  const presenceUnit = presenceUnitIdx >= 0 ? PRESENCE_UNITS[presenceUnitIdx]! : null;
  const presenceUnitDone = presenceUnit ? presenceUnit.lessons.filter((l) => presenceDone.has(l.slug)).length : 1;
  const presenceUnitTotal = presenceUnit ? presenceUnit.lessons.length : 1;
  const onHome = cards.filter((c) => !isCourseHiddenFromHome(c.courseId));
  const show = selectHomeCourses(onHome, WAY_OF_LOVE.id, courseOfferedSince(WAY_OF_LOVE.id));
  // The never-started offer starts its 14-day clock the first time it is
  // actually shown. An effect (not a write during render), and above the
  // early return like every hook here; markCourseOffered is a no-op after
  // the first stamp.
  const offeringWol = show.length === 1 && show[0].key === WAY_OF_LOVE.id && !show[0].started;
  useEffect(() => {
    if (offeringWol) markCourseOffered(WAY_OF_LOVE.id);
  }, [offeringWol]);
  if (beforeRoutine) return null;
  // ONLY ONCE STARTED (owner, 2026-12-12: "don't default the quiz module on
  // the home screen learning. Only put it in there once they've started") —
  // the Learn page and the menu offer it before that.
  const saintsStarted = saintsTotal > 0 && saintsCount > 0;
  // Before it is begun, Phoebe offers it instead (owner, 2026-12-12: "put one
  // of these on learn advertising learning about the saints") — unless she is
  // already on the section with today's quiz, one Phoebe card at a time.
  // ALWAYS, until they begin it (owner, 2026-12-17: "under Learn, there should be a
  // hero for the Saint courses" · "still seeing learn without the hero for the daily
  // saints course"): it no longer waits on the course list loading.
  //
  // ONE HERO AT A TIME, THOUGH (owner, 2026-12-19: "only one hero at a time",
  // of a home carrying today's quiz hero AND this one, two Phoebe figures
  // stacked). So it stands aside whenever another Phoebe card is already on
  // the home: the saint quiz offered to a guest, or today's lesson —
  // `lesson`, not `lesson && !quizLeads`, because when the quiz LEADS the
  // home that card is still there, above this section.
  const saintsInvite = !guestQuiz && !saintsStarted && !lesson;
  // TODAY'S QUIZ DONE, THE COURSE UNDER WAY: Phoebe asks them on to the next
  // lesson instead of the plain progress card (owner, 2026-12-13: "if they've
  // done the daily quiz and the card under Learn for daily quiz is gone, and
  // they have a course going, like the Saints of the Church, instead of ...
  // the podcast card, do a Phoebe image card that somehow invites them to do
  // the next one"). Still one Phoebe card at a time: while today's quiz is
  // open hers is the quiz's, and the course keeps its progress card.
  const saintsPhoebe = !guestQuiz && saintsStarted && !lesson && !!saintsNext;
  /**
   * THE SAINTS COURSE IS THE DEFAULT COURSE (owner, 2026-12-16: "we're not
   * seeing the Saints course in Learn. That should be the default course
   * now"). While today's quiz holds the Phoebe card, the course is still
   * offered — as the plain "Start course" card, in the place the Bishop Budde
   * course used to be offered. That offer stands down: a course already begun
   * still shows (selectHomeCourses), a never-started one no longer does.
   */
  const saintsOffer = saintsTotal > 0 && !saintsStarted && !saintsInvite && !!saintsNext;
  const courses = saintsTotal > 0 || saintsInvite ? show.filter((c) => c.started) : show;
  // `lesson && !quizLeads`, not `lesson`: when today's quiz LEADS the home
  // its card is above this section, not in it, and a lesson that isn't drawn
  // here cannot be what keeps the heading from standing over nothing. That
  // mattered the moment the saints hero began standing aside for it
  // (2026-12-19, below) — before the course list arrives there is briefly
  // nothing else to show.
  if (courses.length === 0 && !(lesson && !quizLeads) && !saintsStarted && !saintsInvite && !saintsOffer && !guestQuiz && !presenceStarted) return null;

  // Fade-up cascade like the rhythm cards — the header rises first, each course
  // card a beat behind. Held hidden until the SECTION scrolls into view (it sits
  // below the fold, so an on-mount cascade would play off-screen and be missed),
  // then the whole cascade fires once, top-to-bottom, via the per-index delay.
  const enterUp = (i: number) => ({
    // Opacity only — no travel. Animating y lands the card on a fractional
    // pixel and the end-of-animation re-rasterise shifts its hairline border.
    // See the long note on enterUp in DailyProgressBody.
    initial: { opacity: 0 },
    animate: inView && splashCleared ? { opacity: 1 } : { opacity: 0 },
    transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] as const, delay: Math.min(i * 0.1, 1.2) },
  });

  return (
    <div className="mt-6" ref={rootRef}>
      {/* Same header recipe as the daily spine's "Next" / "Done" headings
          (DailyProgressBody.sectionHeader) so the sections read as siblings. */}
      <motion.div {...enterUp(0)} className="flex items-center gap-3 mb-2">
        <h3 className="text-lg font-semibold" style={{ color: WARM, fontFamily: FONT }}>Learn</h3>
        <div className="flex-1 h-px" style={{ background: "rgba(200,212,192,0.15)" }} />
      </motion.div>
      {/* One compositing layer for the whole list, like the home's Next and
          Done lists, so every card shares one origin. */}
      <div className="space-y-3" style={{ willChange: "transform" }}>
        {guestQuiz && (
          <motion.div {...enterUp(1)}>
            <SaintQuizCard />
          </motion.div>
        )}
        {lesson && !quizLeads && !guestQuiz && (
          <motion.div {...enterUp(1)}>
            <PhoebeLessonCard lesson={lesson} />
          </motion.div>
        )}
        {saintsInvite && (
          <motion.div {...enterUp(1)}>
            <SaintsCourseInviteCard />
          </motion.div>
        )}
        {saintsPhoebe && saintsNext && (
          <motion.div {...enterUp(1)}>
            <PhoebeCard
              eyebrow={`${COURSE_NAME}${saintsUnit ? ` · Unit ${saintsUnitIdx + 1}` : ""}`}
              title={`Next: ${saintsNext.name}`}
              // No line under the title, to keep the card short (owner,
              // 2026-12-13: "take out the secondary copy under the title to
              // condense the height of the card").
              cta="Do the next lesson"
              onOpen={() => setLocation(lessonHref(saintsNext.slug))}
            />
          </motion.div>
        )}
        {((saintsStarted && !saintsPhoebe) || saintsOffer) && (
          <motion.div {...enterUp(1 + (lesson ? 1 : 0))}>
            <button
              onClick={() => setLocation(COURSE_PATH)}
              className="w-full text-left rounded-2xl px-4 py-3.5 transition-opacity hover:opacity-95 active:scale-[0.99]"
              style={{ ...frostBox("rgba(9,26,16,0.4)"), boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}
            >
              <FrostLayers border="rgba(46,107,64,0.38)" />
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[10.5px] font-semibold uppercase tracking-widest leading-[14px]" style={{ color: "rgba(143,175,150,0.7)", fontFamily: FONT }}>
                    {saintsCount > 0 ? "Continue" : "Start course"} · {COURSE_NAME}{saintsUnit ? ` · Unit ${saintsUnitIdx + 1}` : ""}
                  </p>
                  <p className="truncate text-[15px] font-semibold mt-0.5 leading-5" style={{ color: WARM, fontFamily: FONT }}>
                    {saintsUnit && saintsNext ? `${saintsUnit.title} · ${saintsNext.name}` : "Every lesson done"}
                  </p>
                </div>
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full" style={{ background: "#23492F", color: WARM }} aria-hidden>
                  <Play size={16} style={{ marginLeft: 2 }} />
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <div className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(200,212,192,0.12)" }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.round((unitDone / Math.max(1, unitTotal)) * 100)}%`, background: "linear-gradient(90deg,#23492F,#4EA96C)" }} />
                </div>
                <span className="text-[11px] leading-4 flex-shrink-0" style={{ color: SAGE, fontFamily: FONT }}>
                  {unitDone} of {unitTotal}
                </span>
              </div>
            </button>
          </motion.div>
        )}
        {presenceStarted && (
          <motion.div {...enterUp(1 + (lesson ? 1 : 0) + (saintsStarted || saintsInvite || saintsOffer ? 1 : 0))}>
            <button
              onClick={() => setLocation(PRESENCE_COURSE_PATH)}
              className="w-full text-left rounded-2xl px-4 py-3.5 transition-opacity hover:opacity-95 active:scale-[0.99]"
              style={{ ...frostBox("rgba(9,26,16,0.4)"), boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}
            >
              <FrostLayers border="rgba(46,107,64,0.38)" />
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[10.5px] font-semibold uppercase tracking-widest leading-[14px]" style={{ color: "rgba(143,175,150,0.7)", fontFamily: FONT }}>
                    Continue · Brother Lawrence{presenceUnit ? ` · Unit ${presenceUnitIdx + 1}` : ""}
                  </p>
                  <p className="truncate text-[15px] font-semibold mt-0.5 leading-5" style={{ color: WARM, fontFamily: FONT }}>
                    {presenceUnit && presenceNext ? `${presenceUnit.title} · ${presenceNext.name}` : "Every lesson done"}
                  </p>
                </div>
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full" style={{ background: "#23492F", color: WARM }} aria-hidden>
                  <Play size={16} style={{ marginLeft: 2 }} />
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <div className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(200,212,192,0.12)" }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.round((presenceUnitDone / Math.max(1, presenceUnitTotal)) * 100)}%`, background: "linear-gradient(90deg,#23492F,#4EA96C)" }} />
                </div>
                <span className="text-[11px] leading-4 flex-shrink-0" style={{ color: SAGE, fontFamily: FONT }}>
                  {presenceUnitDone} of {presenceUnitTotal}
                </span>
              </div>
            </button>
          </motion.div>
        )}
        {courses.map((c, cardIdx) => {
          /**
           * THE OLD CARD, BACK (owner, 2026-09-19: "I actually like the old
           * Home Screen Ui better", of the PracticeCard treatment that briefly
           * replaced it in e06de496). Its own frame, the eyebrow, the lesson,
           * its bar and counter, and the round play. What stayed from the
           * days in between is the naming: the eyebrow leads with the SEASON
           * (seasonCardLines), so two seasons of one show no longer truncate
           * to the same words.
           */
          const pct = Math.round((c.done / Math.max(1, c.total)) * 100);
          return (
            <motion.div key={c.key} {...enterUp(cardIdx + 1 + (lesson ? 1 : 0) + (saintsStarted || saintsInvite || saintsOffer ? 1 : 0) + (presenceStarted ? 1 : 0))}>
            {/* FrostRing, not blur + border on the button (owner, 2026-09-15:
                "the ui is having the animation issues on the cards"). The
                app-wide index.css rules turned that into a 1.5px border under
                a ::before frost — the half-strokes and settle-after-load the
                home cards had. Every line is a whole pixel, so a card is 96px
                exactly: 1 + 14 + 40 + 10 + 16 + 14 + 1. The eyebrow truncates
                rather than wraps, so a long season name can't make one card
                taller than the rest. See reference_card_spacing_exact. */}
            <button
              onClick={() => setLocation(c.href)}
              className="w-full text-left rounded-2xl px-4 py-3.5 transition-opacity hover:opacity-95 active:scale-[0.99]"
              style={{ ...frostBox("rgba(9,26,16,0.4)"), boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}
            >
              <FrostLayers border="rgba(46,107,64,0.38)" />
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="truncate text-[10.5px] font-semibold uppercase tracking-widest leading-[14px]" style={{ color: "rgba(143,175,150,0.7)", fontFamily: FONT }}>
                    {c.started ? "Continue" : "Start course"} · {c.title}
                  </p>
                  <p className="truncate text-[15px] font-semibold mt-0.5 leading-5" style={{ color: WARM, fontFamily: FONT }}>
                    {/* The season's own name rides here, since this card has
                        two lines and the eyebrow above carries "Season 2 ·
                        <show>" (see seasonCardLines). */}
                    {[c.sub, c.nextLabel].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span
                  className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full"
                  // Darker than the palette's green (owner, 2026-09-19: "Make
                  // the continue a little darker") — the circle is the card's
                  // Continue, and at #2D5E3F it glared against the frosted
                  // ground it sits on.
                  style={{ background: "#23492F", color: WARM }}
                  aria-hidden
                >
                  <Play size={16} style={{ marginLeft: 2 }} />
                </span>
              </div>
              <div className="mt-2.5 flex items-center gap-2.5">
                <div className="h-1 flex-1 overflow-hidden rounded-full" style={{ background: "rgba(200,212,192,0.12)" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, background: "linear-gradient(90deg,#23492F,#4EA96C)" }} />
                </div>
                <span className="text-[11px] leading-4 flex-shrink-0" style={{ color: SAGE, fontFamily: FONT }}>
                  {c.done} of {c.total}
                </span>
              </div>
            </button>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
