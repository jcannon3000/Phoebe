import { useEffect, useMemo, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import type { StudyPartKey } from "@/lib/bibleStudy";
import { markStudyStepDone, PART_TITLE, STUDY_STEPS, useStudyQuiz, type QuizQuestion } from "@/lib/studyWeek";

/** The shell's one haptic door (components/GlobalButtonHaptics). */
function phoebeHaptic(ok: boolean): void {
  try { window.dispatchEvent(new CustomEvent("phoebe:haptic", { detail: { style: ok ? "success" : "light" } })); } catch { /* old shell */ }
}

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";
const GOOD = "#7FC48A";
const GOOD_BG = "rgba(46,107,64,0.92)";
const MISS = "#E8A6A0";
const MISS_BG = "rgba(92,38,38,0.94)";

type Answer = number | string | boolean | null;

function isRight(q: QuizQuestion, a: Answer): boolean {
  switch (q.type) {
    case "choice": return a === q.answer;
    case "blank": return typeof a === "string" && a.toLowerCase() === q.answer.toLowerCase();
    case "truefalse": return a === q.answer;
    case "reflect": return true;
  }
}

function rightAnswer(q: QuizQuestion): string {
  switch (q.type) {
    case "choice": return q.options[q.answer] ?? "";
    case "blank": return q.answer;
    case "truefalse": return q.answer ? "True" : "False";
    case "reflect": return "";
  }
}

const KIND_LABEL: Record<QuizQuestion["type"], string> = {
  choice: "Choose the answer",
  blank: "Fill in the blank",
  truefalse: "True or false?",
  reflect: "Reflect",
};

function Tile({ children, selected, onClick, disabled }: { children: React.ReactNode; selected: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        width: "100%", textAlign: "left", padding: "16px 18px", borderRadius: 16, fontFamily: FONT, fontSize: 17, lineHeight: 1.4,
        color: WARM, cursor: disabled ? "default" : "pointer",
        background: selected ? "rgba(46,107,64,0.45)" : "rgba(9,26,16,0.45)",
        border: `2px solid ${selected ? "rgba(168,197,160,0.9)" : "rgba(46,107,64,0.5)"}`,
        borderBottomWidth: 4,
        transition: "background 120ms, border-color 120ms",
      }}
    >
      {children}
    </button>
  );
}

/**
 * A QUIZ DAY OF THE STUDY WEEK (owner, 2026-12-10: "Three questions, maybe a
 * fill the blank, in like a duolingo ui").
 *
 * One question a screen, a progress bar along the top, a Check button that
 * turns into a green or soft-red sheet with a one-line explanation, and a
 * small celebration at the end. Questions are AI-written in Phoebe's own words
 * (api-server lib/studyQuiz); a "reflect" question is answered in a sentence,
 * kept nowhere, and never graded. Admin only for now — see lib/studyWeek.
 */
export default function StudyQuizPage() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const sundayDate = params.get("date") || "";
  const part = (params.get("part") || "big") as StudyPartKey;
  const { user, isLoading } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;
  useEffect(() => { if (!isLoading && !isAdmin) setLocation("/"); }, [isLoading, isAdmin, setLocation]);

  const { data, isLoading: quizLoading } = useStudyQuiz(isAdmin && sundayDate ? sundayDate : null);
  const questions: QuizQuestion[] = data?.quiz?.days?.[part] ?? [];
  const step = STUDY_STEPS.find((s) => s.kind === "quiz" && s.part === part)!;

  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState<Answer>(null);
  const [checked, setChecked] = useState(false);
  const [right, setRight] = useState(0);
  /** One mark per graded question, for the closing slide. */
  const [marks, setMarks] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);
  const q = questions[i];
  const graded = questions.filter((x) => x.type !== "reflect").length;

  const canCheck = q
    ? q.type === "reflect" ? typeof answer === "string" && answer.trim().length > 0 : answer !== null
    : false;

  const check = () => {
    if (!q || !canCheck) return;
    const ok = isRight(q, answer);
    if (ok && q.type !== "reflect") setRight((n) => n + 1);
    if (q.type !== "reflect") setMarks((m) => [...m, ok]);
    setChecked(true);
    phoebeHaptic(ok);
  };
  const next = () => {
    if (i + 1 >= questions.length) { setFinished(true); markStudyStepDone(sundayDate, step.key); return; }
    setI(i + 1);
    setAnswer(null);
    setChecked(false);
  };
  const close = () => setLocation("/admin/study-week");

  if (!isAdmin) return null;
  const shell = (children: React.ReactNode, footer?: React.ReactNode) => (
    <div style={{ minHeight: "var(--app-dvh)", background: "radial-gradient(120% 80% at 50% 0%, #163a24 0%, #091A10 60%)", color: WARM, fontFamily: FONT, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "calc(var(--safe-top, env(safe-area-inset-top)) + 16px) 18px 0" }}>
        <button type="button" aria-label="Close" onClick={close}
          style={{ background: "none", border: "none", color: SAGE, fontSize: 22, cursor: "pointer", padding: 4, lineHeight: 1 }}>✕</button>
        <div style={{ flex: 1, height: 14, borderRadius: 999, background: "rgba(240,237,230,0.12)", overflow: "hidden" }}>
          <div style={{
            height: "100%", borderRadius: 999, background: GOOD,
            width: `${questions.length ? ((finished ? questions.length : i + (checked ? 1 : 0)) / questions.length) * 100 : 0}%`,
            transition: "width 300ms ease",
          }} />
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "26px 22px 0", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        {children}
      </div>
      {footer}
    </div>
  );

  if (quizLoading) return shell(<p style={{ color: SAGE }}>Loading…</p>);
  if (!questions.length) {
    return shell(
      <div style={{ textAlign: "center", marginTop: 80 }}>
        <p style={{ fontSize: 18, margin: "0 0 8px" }}>This quiz isn't written yet.</p>
        <p style={{ color: SAGE, margin: 0 }}>The questions are written once the week's study is published.</p>
      </div>,
    );
  }

  if (finished) {
    return shell(
      <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10 }}>
        {/* THE CLOSING SLIDE (owner, 2026-12-10: "have a closing slide
            showing how many they got right"). */}
        <div style={{ fontSize: 60, lineHeight: 1 }}>{graded > 0 && right === graded ? "🎉" : "🌿"}</div>
        <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "10px 0 0" }}>
          {PART_TITLE[part]} · Quiz complete
        </p>
        {graded > 0 && (
          <>
            <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, color: GOOD, margin: "14px 0 0", letterSpacing: "-0.02em" }}>
              {right}<span style={{ color: SAGE, fontWeight: 600 }}> / {graded}</span>
            </div>
            <p style={{ fontSize: 19, fontWeight: 600, margin: "4px 0 0" }}>
              {right === graded ? "You got every one right" : right === 0 ? "None right this time" : `You got ${right} of ${graded} right`}
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              {marks.map((m, n) => (
                <div key={n} aria-label={m ? "Right" : "Missed"} style={{
                  width: 40, height: 40, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 18, fontWeight: 800, color: m ? "#0B2414" : "#3A1414", background: m ? GOOD : MISS,
                }}>{m ? "✓" : "✗"}</div>
              ))}
            </div>
            <p style={{ fontSize: 15, color: SAGE, margin: "18px 0 0", maxWidth: 340, lineHeight: 1.5 }}>
              {right === graded ? "You were paying close attention." : "Worth a second look at the study before Sunday."}
            </p>
          </>
        )}
      </div>,
      <div style={{ padding: "0 22px calc(env(safe-area-inset-bottom) + 24px)", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        <button type="button" onClick={close} className="w-full"
          style={{ width: "100%", padding: "16px", borderRadius: 16, border: "none", background: GOOD, color: "#0B2414", fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 0 #4E8F5A" }}>
          Done
        </button>
      </div>,
    );
  }

  const ok = checked && q ? isRight(q, answer) : false;
  return shell(
    <>
      <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "0 0 12px" }}>
        {KIND_LABEL[q!.type]}
      </p>

      {q!.type === "choice" && (
        <>
          <h2 style={{ fontSize: 23, fontWeight: 700, lineHeight: 1.35, margin: "0 0 22px" }}>{q!.prompt}</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {q!.options.map((o, n) => (
              <Tile key={n} selected={answer === n} disabled={checked} onClick={() => setAnswer(n)}>{o}</Tile>
            ))}
          </div>
        </>
      )}

      {q!.type === "truefalse" && (
        <>
          <h2 style={{ fontSize: 23, fontWeight: 700, lineHeight: 1.35, margin: "0 0 22px" }}>{q!.statement}</h2>
          <div style={{ display: "flex", gap: 12 }}>
            <Tile selected={answer === true} disabled={checked} onClick={() => setAnswer(true)}>True</Tile>
            <Tile selected={answer === false} disabled={checked} onClick={() => setAnswer(false)}>False</Tile>
          </div>
        </>
      )}

      {q!.type === "blank" && (() => {
        const bq = q as Extract<QuizQuestion, { type: "blank" }>;
        return (
          <>
            <p style={{ fontSize: 23, fontWeight: 600, lineHeight: 1.7, margin: "0 0 30px" }}>
              {bq.before}{" "}
              <button
                type="button"
                disabled={checked || answer === null}
                onClick={() => setAnswer(null)}
                style={{
                  display: "inline-block", minWidth: 96, padding: "2px 12px", margin: "0 2px", borderRadius: 12, fontFamily: FONT, fontSize: 21, fontWeight: 600,
                  color: WARM, cursor: "pointer", verticalAlign: "baseline",
                  background: answer ? "rgba(46,107,64,0.5)" : "transparent",
                  border: answer ? "2px solid rgba(168,197,160,0.9)" : "none",
                  borderBottom: answer ? "2px solid rgba(168,197,160,0.9)" : "3px solid rgba(240,237,230,0.5)",
                }}
              >
                {typeof answer === "string" ? answer : " "}
              </button>{" "}
              {bq.after}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
              {bq.bank.map((w) => {
                const used = answer === w;
                return (
                  <button key={w} type="button" disabled={checked || used} onClick={() => setAnswer(w)}
                    style={{
                      padding: "11px 18px", borderRadius: 14, fontFamily: FONT, fontSize: 17, fontWeight: 600, cursor: "pointer",
                      color: used ? "transparent" : WARM, background: used ? "rgba(240,237,230,0.06)" : "rgba(9,26,16,0.5)",
                      border: "2px solid rgba(46,107,64,0.55)", borderBottomWidth: 4,
                    }}>
                    {w}
                  </button>
                );
              })}
            </div>
          </>
        );
      })()}

      {q!.type === "reflect" && (
        <>
          <h2 style={{ fontSize: 23, fontWeight: 700, lineHeight: 1.35, margin: "0 0 18px" }}>{q!.prompt}</h2>
          <textarea
            value={typeof answer === "string" ? answer : ""}
            onChange={(e) => setAnswer(e.target.value)}
            disabled={checked}
            rows={5}
            placeholder="A sentence or two, just for you."
            style={{
              width: "100%", padding: "14px 16px", borderRadius: 16, fontFamily: FONT, fontSize: 16, lineHeight: 1.5,
              color: WARM, background: "rgba(9,26,16,0.45)", border: "2px solid rgba(46,107,64,0.5)", resize: "none", outline: "none",
            }}
          />
          <p style={{ fontSize: 12.5, color: SAGE, margin: "8px 2px 0" }}>Not saved anywhere and not graded.</p>
        </>
      )}
    </>,
    <div style={{
      padding: "18px 22px calc(env(safe-area-inset-bottom) + 24px)",
      background: checked ? (ok ? GOOD_BG : MISS_BG) : "transparent",
      transition: "background 160ms",
    }}>
      <div style={{ maxWidth: 560, margin: "0 auto" }}>
        {checked && q && (
          <div style={{ marginBottom: 14 }}>
            <p style={{ fontSize: 20, fontWeight: 700, margin: "0 0 4px", color: ok ? "#CFEFD3" : "#F6D2CE" }}>
              {q.type === "reflect" ? "Thank you" : ok ? "Nicely done!" : "Not quite"}
            </p>
            {!ok && <p style={{ fontSize: 15, margin: "0 0 4px", color: WARM }}>Answer: {rightAnswer(q)}</p>}
            {q.type !== "reflect" && q.explain && <p style={{ fontSize: 15, lineHeight: 1.45, margin: 0, color: "rgba(240,237,230,0.9)" }}>{q.explain}</p>}
          </div>
        )}
        <button
          type="button"
          onClick={checked ? next : check}
          disabled={!checked && !canCheck}
          style={{
            width: "100%", padding: "16px", borderRadius: 16, border: "none", fontFamily: FONT, fontSize: 17, fontWeight: 700,
            cursor: checked || canCheck ? "pointer" : "default",
            background: checked ? (ok ? GOOD : MISS) : canCheck ? GOOD : "rgba(240,237,230,0.12)",
            color: checked || canCheck ? "#0B2414" : "rgba(240,237,230,0.4)",
            boxShadow: checked || canCheck ? `0 4px 0 ${checked && !ok ? "#B9716B" : "#4E8F5A"}` : "none",
          }}
        >
          {checked ? "Continue" : q?.type === "reflect" ? "Done" : "Check"}
        </button>
      </div>
    </div>,
  );
}
