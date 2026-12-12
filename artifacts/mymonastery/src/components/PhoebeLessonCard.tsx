import { useLocation } from "wouter";
import { useTodaysStudyStep, quizStreak, studyHaptic, CARD_NAME } from "@/lib/studyWeek";
import { useRhythmState } from "@/hooks/useRhythmState";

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
 * and it isn't done. Not for someone who already has Daily Quiz in their
 * routine: their routine card is that same lesson, and two cards for one thing
 * is the noise the home avoids. useTodaysStudyStep reads the same week plan
 * and done-set as the routine card, so finishing the quiz takes this away too.
 */
export function usePhoebeLesson() {
  const today = useTodaysStudyStep();
  const { studyActive } = useRhythmState();
  if (!today || today.done || studyActive) return null;
  return today;
}

export function PhoebeLessonCard({ lesson }: { lesson: NonNullable<ReturnType<typeof usePhoebeLesson>> }) {
  const [, setLocation] = useLocation();
  const streak = quizStreak();
  const open = () => { studyHaptic("light"); setLocation(lesson.href); };
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
      style={{
        display: "flex", alignItems: "flex-end", gap: 14, cursor: "pointer",
        background: "rgba(255,255,255,0.04)", border: "1px solid rgba(143,175,150,0.22)",
        borderRadius: 22, paddingLeft: 12, overflow: "hidden",
      }}
    >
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
          {CARD_NAME}{streak > 0 ? ` · 🔥 ${streak}` : ""}
        </p>
        <h2 style={{ margin: "4px 0 0", color: WARM, fontFamily: FONT, fontSize: 22, fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.2 }}>
          {lesson.step.title}
        </h2>
        <p style={{ margin: "6px 0 0", color: "rgba(240,237,230,0.75)", fontFamily: FONT, fontSize: 14, lineHeight: 1.45 }}>
          A short read, then four questions.
        </p>
        <span
          style={{
            display: "inline-block", marginTop: 14, background: "rgba(46,107,64,0.78)", border: "1px solid rgba(110,180,130,0.55)",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1)", color: WARM, borderRadius: 999,
            padding: "11px 20px", fontSize: 15, fontWeight: 700, fontFamily: FONT,
          }}
        >
          Do today's lesson
        </span>
      </div>
    </div>
  );
}
