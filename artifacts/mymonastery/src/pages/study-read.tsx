import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useBibleStudy, studyPartUrl, type StudyPartKey } from "@/lib/bibleStudy";
import { bibleUrl } from "@/lib/bibleGatewayUrl";
import { openOfficeReading } from "@/lib/openExternal";
import { markStudyStepDone, PART_TITLE, studyHaptic, useStudyWeek, dayInfo, isQuizLocked, type PlanDay } from "@/lib/studyWeek";
import { useAuth } from "@/hooks/useAuth";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";

type Slide = { kind: "intro" | "word" | "study" | "life" | "done" };

/**
 * A READING DAY OF THE STUDY WEEK (owner, 2026-12-10: "just like how lectio
 * divina brings together the reader of the passage with in phoebe slides,
 * show whatever reading the the studies are refencing beofre you show the
 * study").
 *
 * Four beats: what today is; the passage the study is on (oremus, in the
 * reader, as Lectio opens it); the day's movement of the study (the
 * publisher's page in the reader, dressed by readerJS's studyPick); done. The
 * reader's own Back / Next pill moves this deck, the same events Lectio
 * listens to. See lib/studyWeek.
 */
export default function StudyReadPage() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const sundayDate = params.get("date") || "";
  const part = (params.get("part") || "big") as StudyPartKey;
  const saintMd = params.get("saint");
  const { user } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;

  const { data: study } = useBibleStudy(sundayDate || null);
  const week = useStudyWeek(sundayDate || null);
  // This day of the plan: a saint's, or one part of the study.
  const day: PlanDay | null = week.plan?.days.find((d) => (saintMd
    ? d.kind === "saint" && d.saint?.md === saintMd
    : d.kind !== "saint" && d.kind !== "quiz" && d.part === part)) ?? null;
  const saint = saintMd ? day?.saint ?? null : null;
  // A "both" day (and a saint's) goes on to its quiz once the reading is done.
  const thenQuiz = !!saintMd || params.get("then") === "quiz" || day?.kind === "both";
  const quizDay: PlanDay | null = saintMd ? day : (thenQuiz ? day : week.plan?.days.find((d) => d.kind === "quiz" && d.part === part) ?? null);
  const quizLocked = !!quizDay && !!sundayDate && isQuizLocked(sundayDate, quizDay, isAdmin);
  const studyPart = study?.parts?.find((p) => p.key === part) ?? null;
  const wordRef = study?.wordRef ?? null;
  const wordUrl = !saintMd && wordRef ? bibleUrl(wordRef) : null;

  const slides: Slide[] = useMemo(() => saintMd
    ? [{ kind: "intro" }, { kind: "life" }, { kind: "done" }]
    : [
      { kind: "intro" },
      ...(wordUrl ? [{ kind: "word" as const }] : []),
      { kind: "study" },
      { kind: "done" },
    ], [wordUrl, saintMd]);
  const [i, setI] = useState(0);
  const total = slides.length;
  const label = (n: number) => `${n + 1} of ${total}`;
  const officeTitle = saintMd ? "Saint of the Day" : "Bible Study";

  /** Open a reading beat in the same tick as the tap (web popup rules). */
  const openFor = (n: number) => {
    const s = slides[n];
    if (!s) return;
    if (s.kind === "word" && wordUrl) {
      // The study rides along, so the reader's Next crossfades straight to it
      // instead of closing and opening again (owner, 2026-12-10: "it kinda
      // glitches between loading each slide").
      const nextSlide = slides[n + 1];
      const next = nextSlide?.kind === "study" && study && studyPart
        ? { url: studyPartUrl(study, studyPart, "noq"), slideLabel: label(n + 1), sectionLabel: PART_TITLE[part] }
        : undefined;
      openOfficeReading(wordUrl, { officeTitle, slideLabel: label(n), sectionLabel: "The Word", next });
    } else if (s.kind === "study" && study && studyPart) {
      // Without its questions: those come after the quiz, to sit with.
      openOfficeReading(studyPartUrl(study, studyPart, "noq"), { officeTitle, slideLabel: label(n), sectionLabel: PART_TITLE[part] });
    } else if (s.kind === "life" && saint) {
      // Forward Movement's own page, as the feast-day card opens it.
      // The life alone: their collect is prayed after the quiz.
      openOfficeReading(`${saint.url}#phoebe-life=1`, { officeTitle, slideLabel: label(n), sectionLabel: "Their life" });
    }
  };
  const goTo = (n: number) => {
    const t = Math.max(0, Math.min(total - 1, n));
    if (t !== iRef.current) studyHaptic("light");
    setI(t);
    openFor(t);
  };

  // The reader's own Back / Next pill.
  const iRef = useRef(i);
  iRef.current = i;
  useEffect(() => {
    const prev = () => goTo(iRef.current - 1);
    const next = () => goTo(iRef.current + 1);
    // The reader already loaded the next page itself: just keep count.
    const movedOn = () => setI((n) => Math.min(slides.length - 1, n + 1));
    window.addEventListener("phoebe:office-prev-slide", prev);
    window.addEventListener("phoebe:office-next-slide", next);
    window.addEventListener("phoebe:office-next-in-place", movedOn);
    return () => {
      window.removeEventListener("phoebe:office-prev-slide", prev);
      window.removeEventListener("phoebe:office-next-slide", next);
      window.removeEventListener("phoebe:office-next-in-place", movedOn);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides, study, studyPart, saint]);

  const quizHref = saintMd
    ? `/study-quiz?date=${sundayDate}&saint=${saintMd}`
    : `/study-quiz?date=${sundayDate}&part=${part}`;
  const finish = () => {
    // The reading is marked as read; the day itself is kept by its quiz.
    if (!saintMd) markStudyStepDone(sundayDate, `${part}-read`);
    if (thenQuiz && !quizLocked) {
      studyHaptic("light");
      setLocation(quizHref);
      return;
    }
    studyHaptic("success");
    setLocation("/study-week");
  };

  const slide = slides[i]!;
  const quizDayName = quizDay ? dayInfo(sundayDate, quizDay).day : "Tomorrow";
  const dayName = day ? dayInfo(sundayDate, day).day : "";

  let eyebrow = saintMd ? `${dayName} · Saint of the day` : `${dayName} · Bible study`;
  let title = saintMd ? (saint?.name ?? "") : PART_TITLE[part];
  let body = saintMd
    ? "Read their life, then four short questions on it."
    : wordRef
      ? `First the passage this week's study is on, ${wordRef}. Then the study's ${PART_TITLE[part]}${thenQuiz ? ", and four questions" : ""}.`
      : `This week's study, its ${PART_TITLE[part]}.`;
  let action: { label: string; onClick: () => void } | null = null;
  if (slide.kind === "word") {
    eyebrow = "The Word";
    title = wordRef ?? "";
    body = "Read the passage slowly, once through, before the study.";
    action = { label: "Open the passage", onClick: () => openFor(i) };
  } else if (slide.kind === "study") {
    eyebrow = "The study";
    title = PART_TITLE[part];
    body = studyPart?.minutes ? `About ${studyPart.minutes} minutes, from The Episcopal Church.` : "From The Episcopal Church.";
    action = { label: `Read ${PART_TITLE[part]}`, onClick: () => openFor(i) };
  } else if (slide.kind === "life") {
    eyebrow = "Their life";
    title = saint?.name ?? "";
    body = "From Forward Movement's calendar of the saints.";
    action = { label: "Read their life", onClick: () => openFor(i) };
  } else if (slide.kind === "done") {
    eyebrow = "Well read";
    if (thenQuiz && !quizLocked) {
      title = "Now, four questions";
      body = saintMd ? `On ${saint?.name ?? "their life"}.` : "Three on the study, one on the passage.";
      action = { label: "Take the quiz", onClick: finish };
    } else {
      title = "That's today";
      body = `${quizDayName}: four short questions on what you read.`;
      action = { label: "Done", onClick: finish };
    }
  }

  return (
    <div style={{ minHeight: "var(--app-dvh)", background: "radial-gradient(120% 80% at 50% 0%, #163a24 0%, #091A10 60%)", color: WARM, fontFamily: FONT, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", padding: "calc(var(--safe-top, env(safe-area-inset-top)) + 14px) 18px 0" }}>
        <button
          type="button"
          aria-label="Close"
          onClick={() => { studyHaptic("light"); setLocation("/study-week"); }}
          style={{ width: 40, height: 40, borderRadius: 999, border: "1px solid rgba(46,107,64,0.5)", background: "rgba(9,26,16,0.3)", color: WARM, fontSize: 18, cursor: "pointer" }}
        >
          ✕
        </button>
      </div>
      {/* A soft fade from one slide to the next (owner, 2026-12-10: "a smooth
          transition from one slide to the next"); opacity only, keyed on the slide. */}
      <style>{"@keyframes phoebe-study-slide{from{opacity:0}to{opacity:1}}"}</style>
      <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 28px", animation: "phoebe-study-slide 380ms ease both" }}>
        <p style={{ fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", color: SAGE, margin: "0 0 12px", fontWeight: 600 }}>{eyebrow}</p>
        <h1 style={{ fontSize: 30, fontWeight: 700, margin: "0 0 14px", lineHeight: 1.2 }}>{title}</h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, color: "rgba(240,237,230,0.85)", margin: "0 0 26px", maxWidth: 420 }}>{body}</p>
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="rounded-full"
            style={{ background: "rgba(46,107,64,0.55)", border: "1px solid rgba(168,197,160,0.5)", color: WARM, fontFamily: FONT, fontSize: 16, fontWeight: 600, padding: "13px 26px", cursor: "pointer" }}
          >
            {action.label}
          </button>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "center", padding: "0 0 calc(env(safe-area-inset-bottom) + 22px)" }}>
        <div className="rounded-full" style={{ display: "flex", alignItems: "center", gap: 14, padding: "8px 10px", background: "rgba(9,26,16,0.55)", border: "1px solid rgba(46,107,64,0.45)" }}>
          <button type="button" onClick={() => goTo(i - 1)} disabled={i === 0}
            className="rounded-full" style={{ padding: "9px 18px", background: "transparent", border: "1px solid rgba(46,107,64,0.5)", color: WARM, fontFamily: FONT, fontWeight: 600, opacity: i === 0 ? 0.4 : 1, cursor: "pointer" }}>
            Back
          </button>
          <span style={{ fontSize: 11.5, letterSpacing: "0.16em", color: SAGE, textTransform: "uppercase" }}>{label(i)}</span>
          <button type="button" onClick={() => (i === total - 1 ? finish() : goTo(i + 1))}
            className="rounded-full" style={{ padding: "9px 18px", background: "rgba(46,107,64,0.75)", border: "none", color: WARM, fontFamily: FONT, fontWeight: 600, cursor: "pointer" }}>
            {i === total - 1 ? (thenQuiz && !quizLocked ? "Quiz" : "Done") : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
