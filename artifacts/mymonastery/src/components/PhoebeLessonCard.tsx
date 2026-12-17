import { useLocation } from "wouter";
import { useTodaysStudyStep, studyHaptic, CARD_NAME } from "@/lib/studyWeek";
import { HeroCardShell } from "@/components/HeroCardShell";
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
  return (
    <PhoebeCard
      eyebrow={CARD_NAME}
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

/**
 * PhoebeHelpCard's shape: Phoebe standing on the card's bottom edge at the left, the words and a pill to her right.
 *
 * NO STREAK ON THESE (owner, 2026-12-17: "take the streak off the hero for the
 * quiz, and also for the learn"). It was a flame pill in the top right
 * (2026-12-16); the streak still shows where it is earned, on the quiz's own
 * closing slide and the Saints course page.
 */
export function PhoebeCard({ eyebrow, title, body, cta, onOpen, hero = false }: { eyebrow: string; title: string; body?: string; cta: string; onOpen: () => void; hero?: boolean }) {
  // Phoebe, the words and the pill: the card's inside, the same for both seats.
  const inside = (
    <>
      {/* Cut at the waist in the source art, so she stands on the card's edge. */}
      <img
        src="/brand/phoebe-character-420.png"
        alt=""
        aria-hidden
        width={104}
        style={{ width: 104, height: "auto", display: "block", flexShrink: 0 }}
      />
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
    </>
  );
  const press = {
    role: "button" as const,
    tabIndex: 0,
    onClick: onOpen,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(); } },
  };
  // IN THE HERO SEAT: THE HOME'S ONE SAFE BUILD (owner, 2026-12-17: "when
  // there's a hero for the quiz, it's doing that weird thing where the full
  // border doesn't show, like the top of the border gets cut off"). This card
  // drew its tint, its rounded clip AND its 1.5px border on one element, the
  // construction every other hero was rebuilt away from: the stroke comes in
  // whole while the entrance is composited and loses its straight top row once
  // the layer settles at a fractional offset. HeroCardShell keeps the ring as
  // a sibling above the clip, so nothing the card does can shave it. The same
  // card as every other hero, and so the same ring.
  if (hero) {
    return (
      <HeroCardShell {...press} style={{ cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 14, flex: 1, minWidth: 0, paddingLeft: 12 }}>
          {inside}
        </div>
      </HeroCardShell>
    );
  }
  return (
    <div
      {...press}
      style={{
        display: "flex", alignItems: "flex-end", gap: 14, cursor: "pointer",
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(143,175,150,0.22)",
        borderRadius: 22, paddingLeft: 12, overflow: "hidden",
        position: "relative",
      }}
    >
      {inside}
    </div>
  );
}
