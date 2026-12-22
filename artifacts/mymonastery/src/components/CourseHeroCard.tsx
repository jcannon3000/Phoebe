import { useLocation } from "wouter";
import { HeroCardShell } from "@/components/HeroCardShell";
import { studyHaptic } from "@/lib/studyWeek";
import type { LearnCourse } from "@/lib/currentCourse";

const FONT = "'Space Grotesk', system-ui, sans-serif";
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";

/**
 * THE COURSE THAT LEADS LEARN (owner, 2026-12-22: "Have that be a hero card and
 * show the progress"). PhoebeCard's hero, with a progress bar over the pill.
 *
 * Begun, it opens the next lesson itself, as the home's Phoebe card does; the
 * course's row below opens the whole path. Not begun, it opens the course.
 */
export function CourseHeroCard({ course, muted = false }: { course: LearnCourse; muted?: boolean }) {
  const [, setLocation] = useLocation();
  const { unit } = course;
  const open = () => { studyHaptic("light"); setLocation(course.begun ? course.nextHref : course.path); };
  const bar = course.begun && unit ? unit : course;
  // A blank line holds the height until the Saints path has loaded.
  const words = !course.total ? "\u00A0"
    : !course.begun ? `${course.total} lessons`
    : unit ? `${unit.done} of ${unit.total} in Unit ${unit.n}`
    : `${course.done} of ${course.total} lessons`;
  return (
    <HeroCardShell
      role="button"
      tabIndex={0}
      onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
      // Whole-pixel lines below and one layer for the card, as MenuHub's lists
      // have: at 185.5px tall on a half pixel, its border thinned and thickened
      // edge by edge as the page settled (owner, 2026-12-22: "the shimmying").
      style={{ cursor: "pointer", opacity: muted ? 0.62 : 1, willChange: "transform" }}
    >
      <div style={{ display: "flex", alignItems: "flex-end", gap: 14, flex: 1, minWidth: 0, paddingLeft: 12 }}>
        {/* Cut at the waist in the source art, so she stands on the card's edge. */}
        <img src="/brand/phoebe-character-420.png" alt="" aria-hidden width={104} height={133} style={{ width: 104, height: 133, display: "block", flexShrink: 0 }} />
        <div style={{ flex: 1, minWidth: 0, padding: "18px 16px 18px 0", textAlign: "left", fontFamily: FONT }}>
          <p style={{ margin: 0, color: SAGE, fontSize: 11, lineHeight: "16px", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase" }}>
            {course.begun ? course.name : "Start a course"}
          </p>
          <h2 style={{ margin: "4px 0 0", color: WARM, fontSize: 22, lineHeight: "26px", fontWeight: 700, letterSpacing: "-0.015em" }}>
            {course.begun && course.next ? `Next: ${course.next}` : course.name}
          </h2>
          <div
            role="progressbar"
            aria-label={`${course.name} progress`}
            aria-valuemin={0}
            aria-valuemax={bar.total || 1}
            aria-valuenow={bar.done}
            style={{ height: 6, borderRadius: 999, background: "rgba(200,212,192,0.16)", overflow: "hidden", marginTop: 12 }}
          >
            <div style={{ height: "100%", width: `${(bar.done / Math.max(1, bar.total)) * 100}%`, background: "#7FC48A", borderRadius: 999 }} />
          </div>
          <p style={{ margin: "6px 0 0", color: SAGE, fontSize: 13, lineHeight: "18px" }}>{words}</p>
          <span
            style={{
              display: "block", width: "fit-content", marginTop: 12, background: "rgba(46,107,64,0.78)", border: "1px solid rgba(110,180,130,0.55)",
              boxShadow: "inset 0 1px 0 rgba(255,255,255,0.1)", color: WARM, borderRadius: 999,
              padding: "11px 20px", fontSize: 15, lineHeight: "22px", fontWeight: 700,
            }}
          >
            {course.begun ? "Continue" : "Start the course"}
          </span>
        </div>
      </div>
    </HeroCardShell>
  );
}
