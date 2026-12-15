import { useLocation } from "wouter";
import { useTodaysStudyStep, quizStreak, studyHaptic, CARD_NAME } from "@/lib/studyWeek";
import { useRhythmState } from "@/hooks/useRhythmState";
import { EVENING_OPEN_HOUR } from "@/lib/customAnchors";

const FONT = "'Space Grotesk', system-ui, sans-serif";
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";

/**
 * TODAY'S LESSON, UNDER LEARN (owner, 2026-12-12: "For those who haven't done
 * the quiz today, what if we put a card that looks like … what we do for the
 * default routine of having Phoebe in there under Learn … and do today's
 * lesson").
 *
 * PhoebeHelpCard's shape (the curated-routine card): Phoebe standing on the
 * card's bottom edge at the left, the line and a pill to her right.
 *
 * Shown only when there IS a lesson today (Monday to Saturday, not a rest day)
 * and it isn't done — for everyone, Daily Quiz in their routine or not (owner,
 * 2026-12-12: "I actually didn't see that new card"; it had been held back
 * from anyone with the quiz in their routine, which the default routine now
 * is). Finished, it goes (owner: "if they've done it, make that card
 * disappear"): useTodaysStudyStep reads the same week plan and done-set as
 * the routine card, so the quiz finishing takes both.
 */
export function usePhoebeLesson() {
  const today = useTodaysStudyStep();
  if (!today || today.done) return null;
  return today;
}

/**
 * THE QUIZ LEADS THE HOME (owner, 2026-12-15: "If someone has done the
 * morning devotion and they have their quiz, have the quiz show up as a
 * hero" · "have the big card that shows up in the Learn be the Hero Card"
 * · "but maybe with a similar border"). With Daily Quiz in the routine and
 * undone, once the morning practice is kept (or there is none), and until
 * the evening practice takes the hero at 4:30. DailyProgressBody puts it in
 * the hero seat only when nothing else holds it; Learn drops its copy then.
 */
export function useQuizLeadsHome(): boolean {
  const r = useRhythmState();
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const eveningLeads = r.eveningActive && !r.eveningDone && mins >= EVENING_OPEN_HOUR * 60 + 30;
  return r.studyActive && !r.studyDone && (!r.morningActive || r.morningDone) && !eveningLeads;
}

/** Today's lesson card in the hero seat: the Learn card, with the hero's ring. */
export function QuizHeroCard() {
  const lesson = usePhoebeLesson();
  if (!lesson) return null;
  return <PhoebeLessonCard lesson={lesson} hero />;
}

export function PhoebeLessonCard({ lesson, hero = false }: { lesson: NonNullable<ReturnType<typeof usePhoebeLesson>>; hero?: boolean }) {
  const [, setLocation] = useLocation();
  const streak = quizStreak();
  return (
    <PhoebeCard
      eyebrow={`${CARD_NAME}${streak > 0 ? ` · 🔥 ${streak}` : ""}`}
      title={lesson.step.title}
      // Sunday's is the week's review, not a reading (owner, 2026-12-13).
      body={lesson.review ? "A review of the week." : "A short read, then four questions."}
      cta={lesson.review ? "Take the review" : "Do today's lesson"}
      onOpen={() => { studyHaptic("light"); setLocation(lesson.href); }}
      hero={hero}
    />
  );
}

/**
 * THE SAINTS COURSE, OFFERED BY PHOEBE (owner, 2026-12-12: "maybe also put one
 * of these on learn advertising learning about the saints"). On the Learn page,
 * and in the home's Learn until the course is begun (then its progress card
 * takes over).
 */
export function SaintsCourseInviteCard() {
  const [, setLocation] = useLocation();
  return (
    <PhoebeCard
      eyebrow="Saints of the Church"
      title="Learn about the saints"
      body="From Mary and the apostles to today: one life at a time, then four questions."
      cta="Start the course"
      onOpen={() => { studyHaptic("light"); setLocation("/saints-course"); }}
    />
  );
}

/** PhoebeHelpCard's shape: Phoebe standing on the card's bottom edge at the left, the words and a pill to her right. */
/**
 * NO FIGURE ON THESE (owner, 2026-12-15: "take out phoebe at the bottom if
 * phoebe is at the top", then "actually just take those bottom phoebes out
 * everywhere"). Phoebe stands on the welcome card at the top and speaks in
 * the decks; the Learn cards are words and a pill.
 */
export function PhoebeCard({ eyebrow, title, body, cta, onOpen, hero = false }: { eyebrow: string; title: string; body?: string; cta: string; onOpen: () => void; hero?: boolean }) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } }}
      style={{
        display: "flex", alignItems: "center", gap: 14, cursor: "pointer",
        // As a hero: HeroCardShell's tint and its 1.5px sage ring.
        background: hero ? "rgba(9,26,16,0.297)" : "rgba(255,255,255,0.04)",
        border: hero ? "1.5px solid rgba(200,212,192,0.30)" : "1px solid rgba(143,175,150,0.22)",
        borderRadius: hero ? 24 : 22, paddingLeft: 20, overflow: "hidden",
      }}
    >
      <div style={{ flex: 1, minWidth: 0, padding: "18px 16px 18px 0", textAlign: "left" }}>
        <p style={{ margin: 0, color: SAGE, fontFamily: FONT, fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>
          {eyebrow}
        </p>
        <h2 style={{ margin: "4px 0 0", color: WARM, fontFamily: FONT, fontSize: 22, fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.2 }}>
          {title}
        </h2>
        {body && (
          <p style={{ margin: "6px 0 0", color: "rgba(240,237,230,0.75)", fontFamily: FONT, fontSize: 14, lineHeight: 1.45 }}>
            {body}
          </p>
        )}
        <span
          style={{
            display: "inline-block", marginTop: 14, background: "rgba(46,107,64,0.78)", border: "1px solid rgba(110,180,130,0.55)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1)", color: WARM, borderRadius: 999,
            padding: "11px 20px", fontSize: 15, fontWeight: 700, fontFamily: FONT,
          }}
        >
          {cta}
        </span>
      </div>
    </div>
  );
}
