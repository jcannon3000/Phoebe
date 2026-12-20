import { useLocation } from "wouter";
import { PhoebeCard, usePhoebeLesson } from "@/components/PhoebeLessonCard";
import { studyHaptic, CARD_NAME } from "@/lib/studyWeek";
import { useRhythmState } from "@/hooks/useRhythmState";
import { EVENING_OPEN_HOUR } from "@/lib/customAnchors";
import { useOnline, cardAvailableOffline } from "@/lib/offline";

/**
 * THE DAILY QUIZ IS THE FIRST THING ON THE HOME (owner, 2026-12-20: "For those
 * who have the quiz in their daily routine, have it actually be the first thing
 * to show up as a hero, and have it like a quiz hero where it's the Phoebe
 * figure, take the quiz, and have it say daily quiz. So even if they haven't
 * done their morning thing, have that. So it's like the first thing they see").
 *
 * With the Daily Quiz in the routine and today's not yet done, it takes the
 * hero seat AHEAD of the morning practice, which waits in the list below as an
 * ordinary card, and ahead of a contemplation hero. Before this (2026-12-15) it
 * led only once the morning was kept and nothing else held the seat — that was
 * PhoebeLessonCard's useQuizLeadsHome / QuizHeroCard, no longer read anywhere.
 *
 * Two things still come first, as they did:
 *   • the evening practice from 4:30 PM (the hour the owner set for the
 *     evening hero, twice) — a quiz left undone by then goes back to the list;
 *   • no connection: the quiz reads the publisher's pages, so offline it isn't
 *     offered as the thing to do (cardAvailableOffline("study") is false).
 *
 * On a day with no quiz (a rest day; a Sunday with no review), studyActive is
 * false and nothing changes. DailyProgressBody and HomeLearnSection both read
 * this one rule, so the home never shows the quiz twice or not at all.
 */
export const QUIZ_HERO_EVENING_AFTER = EVENING_OPEN_HOUR * 60 + 30;

export function quizLeadsHome(s: {
  studyActive: boolean;
  studyDone: boolean;
  eveningActive: boolean;
  eveningDone: boolean;
  minutesNow: number;
  online: boolean;
}): boolean {
  const eveningLeads = s.eveningActive && !s.eveningDone && s.minutesNow >= QUIZ_HERO_EVENING_AFTER;
  return s.studyActive && !s.studyDone && !eveningLeads && (s.online || cardAvailableOffline("study"));
}

export function useQuizLeadsHome(): boolean {
  const r = useRhythmState();
  const online = useOnline();
  const now = new Date();
  return quizLeadsHome({
    studyActive: r.studyActive,
    studyDone: r.studyDone,
    eveningActive: r.eveningActive,
    eveningDone: r.eveningDone,
    minutesNow: now.getHours() * 60 + now.getMinutes(),
    online,
  });
}

/**
 * The hero itself: the saint quiz's shape — Phoebe, the big line, "Take the
 * quiz" — with "Daily Quiz" as the big line and today's subject (the reading,
 * the feast, or the Sunday Review) small above it. Opens today's step, the
 * same place the routine card opens.
 */
export function DailyQuizHero() {
  const [, setLocation] = useLocation();
  const lesson = usePhoebeLesson();
  if (!lesson) return null;
  return (
    <PhoebeCard
      eyebrow={lesson.step.title}
      title={CARD_NAME}
      cta="Take the quiz"
      onOpen={() => { studyHaptic("light"); setLocation(lesson.href); }}
      hero
    />
  );
}
