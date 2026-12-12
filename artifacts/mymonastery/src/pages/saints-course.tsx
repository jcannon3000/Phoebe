import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { PhoebeSays } from "@/components/PhoebeSays";
import { studyHaptic, quizStreak } from "@/lib/studyWeek";
import {
  useSaintsCourse, useLessonsDone, nextLesson, isLessonOpen, lessonHref, COURSE_NAME, type CourseUnit,
} from "@/lib/saintsCourse";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";
const GOOD = "#7FC48A";

/**
 * THE SAINTS COURSE'S PATH (owner, 2026-12-12: "Duolingo has like a course,
 * and you work through it"). Seventeen units in the order of the Church's
 * story, each a column of lessons that winds down the page. Done lessons are
 * green; the next one in each unit glows; the rest wait their turn. The unit
 * you're in is open; the others fold to their banner. See lib/saintsCourse.
 */
export default function SaintsCoursePage() {
  const [, setLocation] = useLocation();
  const { data, isLoading, isError, refetch } = useSaintsCourse();
  const units = data?.units ?? [];
  const done = useLessonsDone();
  const upNext = nextLesson(units, done);
  const total = units.reduce((n, u) => n + u.lessons.length, 0);
  const doneCount = units.reduce((n, u) => n + u.lessons.filter((l) => done.has(l.slug)).length, 0);
  const streak = useMemo(() => quizStreak(), []);

  // The unit holding the next lesson starts open.
  const currentUnit = units.find((u) => u.lessons.some((l) => l.slug === upNext?.slug))?.key ?? units[0]?.key ?? null;
  const [open, setOpen] = useState<Set<string>>(new Set());
  const seeded = useRef(false);
  useEffect(() => {
    if (seeded.current || !currentUnit) return;
    seeded.current = true;
    setOpen(new Set([currentUnit]));
  }, [currentUnit]);
  const toggle = (key: string) => {
    studyHaptic("light");
    setOpen((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  };
  const go = (slug: string) => { studyHaptic("light"); setLocation(lessonHref(slug)); };

  return (
    <div style={{ minHeight: "var(--app-dvh)", background: "radial-gradient(120% 60% at 50% 0%, #163a24 0%, #091A10 60%)", color: WARM, fontFamily: FONT }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "calc(var(--safe-top, env(safe-area-inset-top)) + 14px) 18px 0" }}>
        <button
          type="button"
          aria-label="Back"
          // Home, always (owner, 2026-12-12: "When you back out of Saints of
          // the Church … if you had come from a quiz, it will go back to the
          // quiz. So make sure it's going back to the home page").
          onClick={() => { studyHaptic("light"); setLocation("/dashboard"); }}
          style={{ width: 40, height: 40, borderRadius: 999, border: "1px solid rgba(46,107,64,0.5)", background: "rgba(9,26,16,0.3)", color: WARM, fontSize: 18, cursor: "pointer" }}
        >
          ←
        </button>
        {streak > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "6px 14px", borderRadius: 999, background: "rgba(255,150,60,0.14)", border: "1.5px solid rgba(255,170,90,0.45)" }}>
            <span aria-hidden>🔥</span>
            <span style={{ fontWeight: 800, color: "#FFD3A8" }}>{streak}</span>
          </div>
        )}
      </div>

      <div style={{ maxWidth: 520, margin: "0 auto", padding: "18px 20px calc(env(safe-area-inset-bottom) + 40px)" }}>
        <p style={{ fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", color: SAGE, margin: "0 0 6px", fontWeight: 600 }}>A course</p>
        <h1 style={{ fontSize: 30, fontWeight: 700, margin: "0 0 14px", lineHeight: 1.15 }}>{COURSE_NAME}</h1>
        <PhoebeSays>
          {doneCount === 0
            ? "Meet the saints one at a time, from Mary and the apostles to the twentieth century. Each lesson is one life, then four questions."
            : upNext
              ? `${doneCount} of ${total} lessons done. Next up: ${upNext.name}.`
              : `You've met every one of them. ${total} lessons!`}
        </PhoebeSays>

        {total > 0 && (
          <div style={{ height: 10, borderRadius: 999, background: "rgba(240,237,230,0.12)", overflow: "hidden", margin: "4px 0 18px" }}>
            <div style={{ height: "100%", width: `${(doneCount / total) * 100}%`, background: GOOD, borderRadius: 999 }} />
          </div>
        )}

        {upNext && (
          <button
            type="button"
            onClick={() => go(upNext.slug)}
            style={{ width: "100%", padding: "16px", borderRadius: 16, border: "none", background: GOOD, color: "#0B2414", fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 0 #4E8F5A", marginBottom: 26 }}
          >
            {doneCount === 0 ? "Start the first lesson" : "Continue"}
          </button>
        )}

        {isLoading && <p style={{ color: SAGE, textAlign: "center" }}>Loading the path…</p>}
        {isError && (
          <div style={{ textAlign: "center", color: SAGE }}>
            <p style={{ margin: "0 0 10px" }}>The path didn't load.</p>
            <button type="button" onClick={() => void refetch()} className="rounded-full"
              style={{ background: "transparent", border: "1px solid rgba(168,197,160,0.5)", color: WARM, fontFamily: FONT, padding: "8px 18px", cursor: "pointer" }}>
              Try again
            </button>
          </div>
        )}

        {units.map((u, ui) => (
          <UnitBlock key={u.key} unit={u} n={ui + 1} done={done} upNext={upNext?.slug ?? null} isOpen={open.has(u.key)} onToggle={() => toggle(u.key)} onGo={go} />
        ))}
      </div>
    </div>
  );
}

function UnitBlock({ unit, n, done, upNext, isOpen, onToggle, onGo }: {
  unit: CourseUnit; n: number; done: Set<string>; upNext: string | null; isOpen: boolean; onToggle: () => void; onGo: (slug: string) => void;
}) {
  const count = unit.lessons.filter((l) => done.has(l.slug)).length;
  const complete = count === unit.lessons.length;
  return (
    <section style={{ marginBottom: 18 }}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        style={{
          width: "100%", display: "flex", alignItems: "center", gap: 14, textAlign: "left", padding: "16px 18px", borderRadius: 18,
          background: complete ? "rgba(46,107,64,0.55)" : "rgba(9,26,16,0.55)",
          border: `2px solid ${complete ? "rgba(127,196,138,0.7)" : "rgba(46,107,64,0.5)"}`, borderBottomWidth: 4,
          color: WARM, fontFamily: FONT, cursor: "pointer",
        }}
      >
        <span aria-hidden style={{ fontSize: 30, lineHeight: 1 }}>{unit.emoji}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 11.5, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 700 }}>
            Unit {n} · {count}/{unit.lessons.length}
          </span>
          <span style={{ display: "block", fontSize: 18, fontWeight: 700, lineHeight: 1.25, marginTop: 2 }}>{unit.title}</span>
          {isOpen && <span style={{ display: "block", fontSize: 14, lineHeight: 1.45, color: "rgba(240,237,230,0.78)", marginTop: 4 }}>{unit.blurb}</span>}
        </span>
        <span aria-hidden style={{ color: SAGE, fontSize: 16, transform: isOpen ? "rotate(90deg)" : "none", transition: "transform 160ms" }}>›</span>
      </button>

      {isOpen && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, padding: "22px 0 8px" }}>
          {unit.lessons.map((l, i) => {
            const isDone = done.has(l.slug);
            const isOpenLesson = isLessonOpen(l.slug, done, upNext);
            const isCurrent = isOpenLesson && !isDone;
            // The path winds: a gentle side-to-side, as Duolingo's does.
            const offset = Math.round(Math.sin(i * 0.9) * 70);
            return (
              <div key={l.slug} style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `translateX(${offset}px)`, width: 150 }}>
                <button
                  type="button"
                  disabled={!isOpenLesson}
                  aria-label={`${l.name}${isDone ? ", done" : isCurrent ? ", next" : ", locked"}`}
                  onClick={() => onGo(l.slug)}
                  style={{
                    width: isCurrent ? 76 : 64, height: isCurrent ? 76 : 64, borderRadius: 999, fontSize: isCurrent ? 28 : 24, fontWeight: 800,
                    display: "flex", alignItems: "center", justifyContent: "center", cursor: isOpenLesson ? "pointer" : "default",
                    background: isDone ? GOOD : isCurrent ? "#E9C46A" : "rgba(240,237,230,0.1)",
                    color: isDone || isCurrent ? "#0B2414" : "rgba(240,237,230,0.35)",
                    border: "none",
                    boxShadow: isDone ? "0 5px 0 #4E8F5A" : isCurrent ? "0 5px 0 #B08A2E, 0 0 0 6px rgba(233,196,106,0.22)" : "0 5px 0 rgba(0,0,0,0.25)",
                    animation: isCurrent ? "phoebe-path-breathe 2.4s ease-in-out infinite" : undefined,
                  }}
                >
                  {isDone ? "✓" : isCurrent ? "★" : "🔒"}
                </button>
                <span style={{ marginTop: 9, fontSize: 13, lineHeight: 1.3, textAlign: "center", color: isOpenLesson ? WARM : "rgba(240,237,230,0.45)", fontWeight: isCurrent ? 700 : 500 }}>
                  {l.name}
                </span>
              </div>
            );
          })}
          <style>{"@keyframes phoebe-path-breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.05)}}@media (prefers-reduced-motion: reduce){[style*=phoebe-path-breathe]{animation:none!important}}"}</style>
        </div>
      )}
    </section>
  );
}
