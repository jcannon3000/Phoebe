import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useQueryClient } from "@tanstack/react-query";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { enqueueWrite, flushWrites } from "@/lib/writeOutbox";
import { useBibleStudy, studyPartUrl, type StudyPartKey } from "@/lib/bibleStudy";
import { openOfficeReading } from "@/lib/openExternal";
import {
  REVIEW_DAY, REVIEW_TITLE, reviewQuestions, useStudyLeaderboard, streakDays,
  markStudyStepDone, PART_TITLE, CARD_NAME, useStudyWeek, useStudyStepsDone, isQuizLocked, studyHaptic, questionsFor, dayInfo,
  recordQuizDay, quizStreak,
  type QuizQuestion, saintDayTitle,
} from "@/lib/studyWeek";
import { PhoebeSays } from "@/components/PhoebeSays";
import { useCollectSections } from "@/lib/prayerLibrary";
import { Board } from "@/pages/admin-study-week";
import { useQuizGroupsVisible } from "@/lib/appSettings";
import { useSaintsCourse, useLessonQuiz, findLesson, markLessonDone, COURSE_PATH, COURSE_NAME } from "@/lib/saintsCourse";
import { wolQuizFor, recordWolQuiz, WOL_COURSE_PATH } from "@/lib/wayOfLoveQuiz";
import { presenceQuizFor, markPresenceDone, PRESENCE_COURSE_PATH } from "@/lib/presenceCourse";
import { useGospelTrivia, useTodaysGospelTrivia, gospelFirstPoints, GOSPEL_NAME, GOSPEL_MAX_POINTS } from "@/lib/gospelTrivia";

function phoebeHaptic(ok: boolean): void {
  studyHaptic(ok ? "success" : "error");
}

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";
const GOOD = "#7FC48A";
const GOOD_BG = "rgba(46,107,64,0.92)";
const MISS = "#E8A6A0";
const MISS_BG = "rgba(92,38,38,0.94)";

/** A several-blank question's answer: one word per blank, null while empty. */
type Answer = number | string | boolean | null | Array<string | null>;

function isRight(q: QuizQuestion, a: Answer): boolean {
  switch (q.type) {
    case "choice": return a === q.answer;
    case "blank": return typeof a === "string" && a.toLowerCase() === q.answer.toLowerCase();
    case "truefalse": return a === q.answer;
    case "reflect": return true;
    case "blanks": return Array.isArray(a) && a.length === q.answers.length && q.answers.every((w, i) => (a[i] ?? "").toLowerCase() === w.toLowerCase());
  }
}

function rightAnswer(q: QuizQuestion): string {
  switch (q.type) {
    case "choice": return q.options[q.answer] ?? "";
    case "blank": return q.answer;
    case "truefalse": return q.answer ? "True" : "False";
    case "reflect": return "";
    case "blanks": return q.answers.join(" · ");
  }
}

const KIND_LABEL: Record<QuizQuestion["type"], string> = {
  choice: "Choose the answer",
  blank: "Fill in the blank",
  truefalse: "True or false?",
  reflect: "Reflect",
  blanks: "Fill in the blanks",
};

/** No space before a full stop or comma: "a leafless ___." */
const tightAfter = (s: string) => /^[.,;:!?’”)]/.test(s);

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
  const saintMd = params.get("saint");
  // A SAINTS COURSE LESSON (owner, 2026-12-12) — lib/saintsCourse.
  const lessonSlug = params.get("lesson");
  // A WAY OF LOVE LESSON (owner, 2026-12-15, a demo) — lib/wayOfLoveQuiz.
  // Written ahead and shipped with the app; graded here, scores nothing.
  const wolKey = lessonSlug ? null : params.get("wol");
  const wol = wolKey ? wolQuizFor(wolKey) : null;
  // A BROTHER LAWRENCE LESSON (owner, 2026-12-19) — lib/presenceCourse.
  // Written ahead and shipped with the app, like Way of Love's.
  const presenceSlug = lessonSlug || wolKey ? null : params.get("presence");
  const presence = presenceSlug ? presenceQuizFor(presenceSlug) : null;
  useEffect(() => { if (presenceSlug && !presence) setLocation(PRESENCE_COURSE_PATH); }, [presenceSlug, presence, setLocation]);
  // Any course: no points, no streak slide, no boards.
  const courseLesson = !!lessonSlug || !!wol || !!presence;
  /**
   * THE DAILY GOSPEL TRIVIA (owner, 2026-12-20) — lib/gospelTrivia. Its own
   * questions and points (2 or 3 the first time, 1 later, 2 more for all four),
   * the same closing slides as the Daily Quiz, no prayer after.
   */
  const gospelDay = courseLesson ? null : params.get("gospel");
  const gospel = !!gospelDay;
  const gt = useGospelTrivia(gospelDay);
  /** The week these points count in: the trivia's own, else the quiz's. */
  const weekSunday = gospel ? gt.data?.sundayDate ?? "" : sundayDate;
  // THE SUNDAY REVIEW — lib/studyWeek reviewQuestions.
  const review = !courseLesson && !gospel && params.get("review") === "1";
  const course = useSaintsCourse();
  const found = findLesson(course.data?.units, lessonSlug);
  const lessonQuiz = useLessonQuiz(lessonSlug);
  const { user, isLoading } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;
  const week = useStudyWeek(courseLesson || gospel ? null : sundayDate || null);
  const quizLoading = lessonSlug ? lessonQuiz.isLoading : wol || presence ? false : gospel ? gt.isLoading : week.isLoading;
  // This day of the week's plan: a saint's, or one part of the study.
  const step = courseLesson || gospel ? null : review ? (week.plan ? REVIEW_DAY : null) : week.plan?.days.find((d) => (saintMd
    ? d.kind === "saint" && d.saint?.md === saintMd
    : (d.kind === "quiz" || d.kind === "both") && d.part === part)) ?? null;
  const quizName = gospel ? GOSPEL_NAME : presence ? presence.name : wol ? wol.name : found ? found.lesson.name : review ? REVIEW_TITLE : step?.kind === "saint" ? (step.saint ? saintDayTitle(step.saint) : "Feast of the day") : PART_TITLE[part];
  // A quiz ahead of its day goes back to the week (owner: "they just cant do
  // the quizes ahead"); admins too (2026-12-12).
  const locked = !!sundayDate && !isLoading && !!step && isQuizLocked(sundayDate, step, isAdmin);
  useEffect(() => { if (locked) setLocation("/study-week"); }, [locked, setLocation]);

  const liveQuestions: QuizQuestion[] = gospel ? (gt.data?.questions ?? []) : presence ? presence.questions : wol ? wol.questions : lessonSlug
    ? (lessonQuiz.data?.questions ?? []).filter((x) => x.type !== "reflect")
    : review ? reviewQuestions(week) : questionsFor(week, step);
  /**
   * THE SET SHOWN STAYS THE SET (audit, 2026-12-15). The week refetches on
   * focus and after a minute, and the Sunday Review's own questions can be
   * written meanwhile, which swapped the questions mid-quiz. Held from the
   * first render that has them; the server is told which review set it was.
   */
  const shown = useRef<{ qs: QuizQuestion[]; ownReview: boolean } | null>(null);
  if (!shown.current && liveQuestions.length) shown.current = { qs: liveQuestions, ownReview: !!week.review?.length };
  const questions: QuizQuestion[] = shown.current?.qs ?? liveQuestions;
  const weekDone = useStudyStepsDone(weekSunday || null);
  /** This run's key among the week's done steps. */
  const doneKey = gospel ? gt.data?.stepKey ?? null : step?.key ?? null;
  const quizDays = (week.plan?.days ?? []).filter((d) => dayInfo(sundayDate, d).hasQuiz);

  /**
   * THE MISSED ONES COME BACK (owner, 2026-12-10: "2 points for getting it
   * right the first time, and then 1 point for going back and getting it after
   * trying it once before"). The queue starts as every question in order; a
   * question missed on its first try joins the end once, after a short "the
   * ones you missed" card. The server grades the tries (lib/studyScores).
   */
  const [queue, setQueue] = useState<number[] | null>(null);
  const [pos, setPos] = useState(0);
  // A Way of Love quiz opens on Phoebe's intro (owner, 2026-12-15: "when the
  // podcast episode finishes, go to the intro of the quiz").
  // ?go=1: arriving from the lesson deck, which already said what is coming.
  const [wolBegun, setWolBegun] = useState(() => params.get("go") === "1");
  const [tries, setTries] = useState<Record<number, Answer[]>>({});
  const [retryIntro, setRetryIntro] = useState(false);
  const [answer, setAnswer] = useState<Answer>(null);
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState<{ earned: number; weekPoints: number; perfectBonus?: number; streakBonus?: number; streak?: number; retake?: boolean } | null>(null);
  const boardVisible = useQuizGroupsVisible();
  const [endPage, setEndPage] = useState(0);
  // The groups' boards for the third closing slide — fetched once finished.
  const endBoard = useStudyLeaderboard(weekSunday || null, boardVisible && !courseLesson && !!user && finished);
  /**
   * THE BONUS, OFFERED AFTER THE DAILY QUIZ (owner, 2026-12-20: "after they do
   * the daily it should show up"): once the Daily Quiz's last slide is closed —
   * after its prayer, so nothing is skipped — today's Gospel trivia, if it's
   * written and not done yet.
   */
  const bonus = useTodaysGospelTrivia(!courseLesson && !gospel);
  const [showBonus, setShowBonus] = useState(false);
  const [streak, setStreak] = useState(0);
  /**
   * AFTER THE QUIZ, A PRAYER (owner, 2026-12-10: "after the quiz is over,
   * then show the collect itself just as a prayer" · on the study, "do another
   * slide of reflection to sit with, and don't have a field, more like a
   * prayer opportunity"). A saint's day closes on their collect; a study day
   * on that movement's own questions. Both open in the reader, cut to just
   * that (BibleWebViewController: phoebe-collect / phoebe-questions).
   */
  const [after, setAfter] = useState(false);
  const { data: study } = useBibleStudy(wol || gospel ? null : sundayDate || null);
  const studyPart = study?.parts?.find((p) => p.key === part) ?? null;
  // THE SUNDAY REVIEW CLOSES ON THIS SUNDAY'S COLLECT (owner, 2026-12-13: "at
  // the end, it did the lectionary big picture questions. Maybe it should be
  // the collect for this Sunday"). The prayer book's own words, kept on our
  // server (public domain), shown right here rather than in the reader.
  const collects = useCollectSections();
  const sundayCollect = (() => {
    if (!review) return null;
    const key = collects.data?.todayKey;
    for (const s of collects.data?.sections ?? []) for (const c of s.collects) if (c.key === key) return c;
    return null;
  })();
  const closing: { eyebrow: string; title: string; body: string; cta: string; open: () => void } | null =
    // A Way of Love quiz ends on its result — never on this week's lectionary
    // questions (owner, 2026-12-15).
    review || wol || presence || gospel
      ? null
    : found
      ? {
          eyebrow: "A prayer to close",
          title: `The collect for ${found.lesson.name}`,
          body: "The Church's own prayer for this day. It's at the top of the page on Forward Movement's website. Pray it slowly, aloud if you can.",
          cta: "Pray the collect",
          open: () => openOfficeReading(`${found.lesson.url}#phoebe-collect=1`, { officeTitle: COURSE_NAME, slideLabel: "After the quiz", sectionLabel: "Their collect" }),
        }
    : step?.kind === "saint" && step.saint
      ? {
          eyebrow: "A prayer to close",
          title: `The collect for ${step.saint.name}`,
          body: "The Church's own prayer for this day. It's at the top of the page on Forward Movement's website. Pray it slowly, aloud if you can.",
          cta: "Pray the collect",
          open: () => openOfficeReading(`${step.saint!.url}#phoebe-collect=1`, { officeTitle: CARD_NAME, slideLabel: "After the quiz", sectionLabel: step.saint!.feast ? "The collect" : "Their collect" }),
        }
      : study && studyPart
        ? {
            eyebrow: "To sit with",
            title: PART_TITLE[part],
            body: `The part you read on The Episcopal Church's website, “${studyPart.anchor}”, ends with a few questions. Open the page again and scroll down to them. Nothing to write down: read them slowly, let one stay with you, and bring it to God.`,
            cta: "Open the questions",
            open: () => openOfficeReading(studyPartUrl(study, studyPart, "questions"), { officeTitle: CARD_NAME, slideLabel: "After the quiz", sectionLabel: "To sit with" }),
          }
        : null;
  const qc = useQueryClient();
  const order = queue ?? questions.map((_, n) => n);
  const qi = order[pos] ?? 0;
  const q = questions[qi];
  const graded = questions.filter((x) => x.type !== "reflect").length;
  const onRetry = pos >= questions.length;
  /**
   * What a question is worth: the Daily Quiz's 4 the first time and 2 on the
   * second try (api-server lib/studyScores), the Gospel trivia's 2 (3 for the
   * several-blank one) and 1.
   */
  const firstPts = (n: number): number => { const qq = questions[n]; return gospel && qq ? gospelFirstPoints(qq) : 4; };
  const laterPts = gospel ? 1 : 2;
  /** Per question: 2 right first time, 1 right on the second try, 0 missed. */
  const pointsOf = (n: number): number => {
    const t = tries[n] ?? [];
    const qq = questions[n];
    if (!qq || !t.length) return 0;
    return isRight(qq, t[0] ?? null) ? 2 : t.slice(1).some((x) => isRight(qq, x)) ? 1 : 0;
  };
  const marks = questions.map((_, n) => pointsOf(n));
  const right = marks.filter((m) => m === 2).length;
  const localPoints = marks.reduce((sum, m, n) => sum + (m === 2 ? firstPts(n) : m === 1 ? laterPts : 0), 0);

  const canCheck = q
    ? q.type === "reflect" ? typeof answer === "string" && answer.trim().length > 0
      : q.type === "blanks" ? Array.isArray(answer) && answer.length === q.answers.length && answer.every((w) => !!w)
      : answer !== null
    : false;

  const check = () => {
    if (!q || !canCheck) return;
    const ok = isRight(q, answer);
    const first = !(tries[qi]?.length);
    setTries((t) => ({ ...t, [qi]: [...(t[qi] ?? []), answer] }));
    // Missed the first time: it comes back once, at the end.
    if (!ok && first) setQueue([...order, qi]);
    setChecked(true);
    phoebeHaptic(ok);
  };
  /**
   * NOT SENT IS KEPT, not dropped: the points, and "done" on their other devices
   * (useStudyStepsDone), both come from the server having these answers. The write
   * outbox sends them when it can; a refusal is final.
   */
  const keepUnsent = (err: unknown, url: string, body: Record<string, unknown>) => {
    if (err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429) return;
    enqueueWrite(`quiz-answers:${url}:${Date.now()}`, "POST", url, body);
    window.setTimeout(() => { void flushWrites(); }, 15_000);
  };
  const submit = (all: Record<number, Answer[]>) => {
    // A course lesson scores nothing (owner, 2026-12-12: "If you're doing it
    // through the module, those points don't count to the leaderboard").
    if (courseLesson) return;
    // A choice is sent as its words, not its place (see studyScores isRight).
    const answers = Object.entries(all).map(([n, t]) => {
      const q = questions[Number(n)];
      return { q: Number(n), tries: t.map((a) => (q?.type === "choice" && typeof a === "number" ? (q.options[a] ?? a) : a)) };
    });
    if (gospel) {
      if (!user || !gospelDay) return;
      apiRequest<{ ok: boolean; earned: number; weekPoints: number; perfectBonus?: number; streakBonus?: number; streak?: number; retake?: boolean }>("POST", "/api/gospel-trivia/answers", { date: gospelDay, answers })
        .then((r) => {
          if (r?.ok) setScore({ earned: r.earned, weekPoints: r.weekPoints, perfectBonus: r.perfectBonus, streakBonus: r.streakBonus, streak: r.streak, retake: r.retake });
          void qc.invalidateQueries({ queryKey: ["/api/study-quiz/leaderboard"] });
        })
        .catch((err) => keepUnsent(err, "/api/gospel-trivia/answers", { date: gospelDay, answers }));
      return;
    }
    if (!user || !step || !sundayDate) return;
    const body = {
      date: sundayDate, stepKey: step.key, answers,
      // WHICH REVIEW WAS ASKED (audit, 2026-12-15): its own questions can be
      // written while the page is open; the server grades the set shown.
      ...(review ? { reviewSet: shown.current?.ownReview ? "own" : "days" } : {}),
    };
    apiRequest<{ ok: boolean; earned: number; weekPoints: number; perfectBonus?: number; streakBonus?: number; streak?: number; retake?: boolean }>("POST", "/api/study-quiz/answers", body)
      .then((r) => {
        if (r?.ok) setScore({ earned: r.earned, weekPoints: r.weekPoints, perfectBonus: r.perfectBonus, streakBonus: r.streakBonus, streak: r.streak, retake: r.retake });
        void qc.invalidateQueries({ queryKey: ["/api/study-quiz/leaderboard"] });
      })
      .catch((err) => keepUnsent(err, "/api/study-quiz/answers", body));
  };
  const next = () => {
    if (pos + 1 >= order.length) {
      setFinished(true);
      if (step) markStudyStepDone(sundayDate, step.key);
      if (gospel && weekSunday && doneKey) markStudyStepDone(weekSunday, doneKey);
      if (lessonSlug) markLessonDone(lessonSlug, !!backTo);
      if (presenceSlug && presence) markPresenceDone(presenceSlug);
      // Its own card on the course page; listening is what completes the lesson.
      if (wolKey) recordWolQuiz(wolKey, right, graded);
      // A Way of Love lesson keeps no daily-quiz streak.
      // A Brother Lawrence lesson keeps it, as a Saints lesson does.
      if (!wol) recordQuizDay(lessonSlug || presence || gospel ? null : week.plan);
      setStreak(quizStreak());
      submit(tries);
      studyHaptic("celebration");
      return;
    }
    studyHaptic("light");
    if (pos + 1 === questions.length) setRetryIntro(true);
    setPos(pos + 1);
    setAnswer(null);
    setChecked(false);
  };
  /**
   * BACK WHERE IT CAME FROM (owner, 2026-12-12: "it should go to the home if
   * it came from the home"): a quiz opened from a reader's "Take quiz" names
   * the page it was opened on. Only an in-app path is followed.
   */
  const backTo = (() => { const b = params.get("back") ?? ""; return b.startsWith("/") && !b.startsWith("//") ? b : null; })();
  const close = () => { studyHaptic("light"); if (backTo) { setLocation(backTo); return; } if (gospel) { setLocation("/study-week"); return; } if (lessonSlug) { setLocation(COURSE_PATH); return; } if (presence) { setLocation(PRESENCE_COURSE_PATH); return; } if (wol) { setLocation(WOL_COURSE_PATH); return; } setLocation(isAdmin && document.referrer.includes("/admin") ? "/admin/study-week" : "/study-week"); };
  const pick = (a: Answer) => { studyHaptic("light"); setAnswer(a); };
  /** The end of the Daily Quiz's last slide: the bonus first, when there is one. */
  const offerBonus = !courseLesson && !gospel && !!bonus && !bonus.done;
  const endClose = () => { if (offerBonus) { studyHaptic("light"); setShowBonus(true); return; } close(); };

  if (locked) return null;
  const shell = (children: React.ReactNode, footer?: React.ReactNode) => (
    <div style={{ minHeight: "var(--app-dvh)", background: "radial-gradient(120% 80% at 50% 0%, #163a24 0%, #091A10 60%)", color: WARM, fontFamily: FONT, display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "calc(var(--safe-top, env(safe-area-inset-top)) + 16px) 18px 0" }}>
        <button type="button" aria-label="Close" onClick={close}
          style={{ background: "none", border: "none", color: SAGE, fontSize: 22, cursor: "pointer", padding: 4, lineHeight: 1 }}>✕</button>
        <div style={{ flex: 1, height: 14, borderRadius: 999, background: "rgba(240,237,230,0.12)", overflow: "hidden" }}>
          <div style={{
            height: "100%", borderRadius: 999, background: GOOD,
            width: `${order.length ? ((finished ? order.length : pos + (checked ? 1 : 0)) / order.length) * 100 : 0}%`,
            transition: "width 300ms ease",
          }} />
        </div>
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "26px 22px 0", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        {/* ALREADY DONE (owner, 2026-12-16: "if they've already done it,
            somehow indicate that they've done it"). On the first question
            only, so finishing today's run doesn't flash it in. */}
        {!!doneKey && weekDone.has(doneKey) && !finished && pos === 0 && !checked && (
          <p style={{ margin: "0 0 16px", padding: "10px 14px", borderRadius: 12, background: "rgba(140,200,150,0.14)", border: "1px solid rgba(140,200,150,0.4)", color: "#CFEFD3", fontSize: 14, fontWeight: 600, lineHeight: 1.4 }}>
            ✓ You've already done this one. Go again for practice; your points from the first time stand.
          </p>
        )}
        {children}
      </div>
      {footer}
    </div>
  );

  if (wol && !wolBegun) {
    // ?intro=1 = the talk just finished in the player (PodcastPlayer quizHref).
    const justHeard = params.get("intro") === "1";
    const pill = (primary: boolean): React.CSSProperties => ({
      width: "100%", padding: "16px", borderRadius: 16, fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: "pointer",
      border: primary ? "none" : "2px solid rgba(240,237,230,0.18)",
      background: primary ? GOOD : "transparent",
      color: primary ? "#0B2414" : WARM,
      boxShadow: primary ? "0 4px 0 #4E8F5A" : "none",
    });
    return shell(
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 12, paddingBottom: "calc(env(safe-area-inset-bottom) + 24px)" }}>
        <PhoebeSays size="large">
          {justHeard
            ? `That's the end of Bishop Budde's talk, "${wol.name}." Ready for ${wol.questions.length} questions on it?`
            : `${wol.questions.length} questions on Bishop Budde's talk, "${wol.name}." If you haven't listened yet, it's worth hearing first.`}
        </PhoebeSays>
        <button type="button" onClick={() => { studyHaptic("light"); setWolBegun(true); }} style={pill(true)}>Start the quiz</button>
        <button type="button" onClick={close} style={pill(false)}>Not now</button>
      </div>,
    );
  }
  if (quizLoading) {
    return shell(lessonSlug
      ? <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}><PhoebeSays>Getting your questions ready…</PhoebeSays></div>
      : <p style={{ color: SAGE }}>Loading…</p>);
  }
  if (!questions.length) {
    return shell(
      <div style={{ textAlign: "center", marginTop: 80 }}>
        <p style={{ fontSize: 18, margin: "0 0 8px" }}>This quiz isn't written yet.</p>
        <p style={{ color: SAGE, margin: 0 }}>{gospel ? "Phoebe is still writing today's questions. Try again in a few minutes." : lessonSlug ? "Phoebe couldn't write this lesson's questions just now. Try again in a few minutes." : saintMd ? "The saints' questions are written early in the week." : "The questions are written once this Sunday's reflection is published."}</p>
      </div>,
    );
  }

  if (finished && showBonus && bonus) {
    return shell(
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6, animation: "phoebe-study-after 420ms ease-out 1" }}>
        <style>{"@keyframes phoebe-study-after{from{opacity:0}to{opacity:1}}"}</style>
        <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "0 0 4px", textAlign: "center" }}>Bonus · {GOSPEL_NAME}</p>
        <PhoebeSays size="large">{`One more, if you like: today's Gospel, ${bonus.reference}. Read it, then four questions on it, for up to ${GOSPEL_MAX_POINTS} more points.`}</PhoebeSays>
      </div>,
      <div style={{ padding: "0 22px calc(env(safe-area-inset-bottom) + 24px)", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        <button type="button" onClick={() => { studyHaptic("light"); setLocation(bonus.href); }}
          style={{ width: "100%", padding: "16px", marginBottom: 10, borderRadius: 16, border: "none", background: GOOD, color: "#0B2414", fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 0 #4E8F5A" }}>
          Take the bonus
        </button>
        <button type="button" onClick={close}
          style={{ width: "100%", padding: "12px", borderRadius: 16, border: "2px solid rgba(46,107,64,0.6)", background: "transparent", color: WARM, fontFamily: FONT, fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
          Not now
        </button>
      </div>,
    );
  }

  if (finished && after && closing) {
    return shell(
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", textAlign: "center", alignItems: "center", gap: 10, animation: "phoebe-study-after 420ms ease-out 1" }}>
        <style>{"@keyframes phoebe-study-after{from{opacity:0}to{opacity:1}}"}</style>
        <span aria-hidden style={{ fontSize: 40 }}>{found || step?.kind === "saint" ? "🕯️" : "🕊️"}</span>
        <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "6px 0 0" }}>{closing.eyebrow}</p>
        <h1 style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.2, margin: "4px 0 0", maxWidth: 420 }}>{closing.title}</h1>
        <p style={{ fontSize: 17, lineHeight: 1.6, color: "rgba(240,237,230,0.85)", margin: "8px 0 0", maxWidth: 380 }}>{closing.body}</p>
      </div>,
      <div style={{ padding: "0 22px calc(env(safe-area-inset-bottom) + 24px)", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        <button type="button" onClick={() => { studyHaptic("light"); closing.open(); }}
          style={{ width: "100%", padding: "16px", marginBottom: 10, borderRadius: 16, border: "none", background: GOOD, color: "#0B2414", fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 0 #4E8F5A" }}>
          {closing.cta}
        </button>
        <button type="button" onClick={endClose}
          style={{ width: "100%", padding: "12px", borderRadius: 16, border: "2px solid rgba(46,107,64,0.6)", background: "transparent", color: WARM, fontFamily: FONT, fontSize: 16, fontWeight: 700, cursor: "pointer" }}>
          {offerBonus ? "Continue" : "Done"}
        </button>
      </div>,
    );
  }

  if (finished) {
    /**
     * THREE SLIDES, NOT ONE (owner, 2026-12-12, with a screenshot: "the final
     * slide has a lot … split it into 2 slides. First, the one that is
     * relevant to this quiz, and then the next one, and then maybe even show
     * the leaderboard of their group on a third. If they're in one. If they're
     * not in a group, don't show it").
     *   1. This quiz: Phoebe, the points, the bonuses, each answer.
     *   2. The week: the streak, this week's points, this week's quizzes.
     *   3. Their quiz groups' boards — only when they're in one.
     * A slide with nothing on it is left out; the last one's button is the
     * old Continue / Done.
     */
    // On Sunday's review the whole week's quizzes show too.
    const showWeekStrip = !!step && (review || quizDays.findIndex((d) => d.key === step.key) > 0);
    // Not after a course lesson (owner, 2026-12-13: "when it's just in the
    // course and it's not the daily quiz, don't do the streak slide").
    const weekSlide = !courseLesson && (streak > 0 || showWeekStrip || !!score);
    const boards = boardVisible && !courseLesson ? (endBoard.data?.groups ?? []) : [];
    const endSlides: Array<"result" | "week" | "board" | "collect"> = ["result", ...(weekSlide ? ["week" as const] : []), ...(boards.length ? ["board" as const] : []), ...(sundayCollect ? ["collect" as const] : [])];
    const at = Math.min(endPage, endSlides.length - 1);
    const which = endSlides[at];
    const last = at === endSlides.length - 1;
    return shell(
      <div key={which} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 10, animation: "phoebe-end-fade 320ms ease both" }}>
        <style>{"@keyframes phoebe-end-fade{from{opacity:0}to{opacity:1}}"}</style>
        {which === "result" && (<>
        {/* THE CLOSING SLIDE (owner, 2026-12-10: "have a closing slide
            showing how many they got right"). */}
        <img
          src="/brand/phoebe-character-420.png"
          alt=""
          aria-hidden
          style={{ width: 132, height: "auto", filter: "drop-shadow(0 10px 22px rgba(0,0,0,0.4))", animation: "phoebe-quiz-hop 700ms ease-out 1" }}
        />
        <style>{"@keyframes phoebe-quiz-hop{0%{transform:translateY(18px) scale(.92);opacity:0}60%{transform:translateY(-6px) scale(1.03);opacity:1}100%{transform:none}}"}</style>
        <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "10px 0 0" }}>
          {quizName} · Quiz complete
        </p>
        {graded > 0 && (
          <>
            {courseLesson ? (
              <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, color: GOOD, margin: "14px 0 0", letterSpacing: "-0.02em" }}>
                {right}<span style={{ color: SAGE, fontWeight: 600, fontSize: 30 }}> of {graded}</span>
              </div>
            ) : (
              <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, color: GOOD, margin: "14px 0 0", letterSpacing: "-0.02em" }}>
                +{score?.earned ?? localPoints}<span style={{ color: SAGE, fontWeight: 600, fontSize: 30 }}> points</span>
              </div>
            )}
            {/* TAKEN BEFORE: its first time's points stand (owner, 2026-12-15:
                a retake showed the first time's total as a perfect quiz). */}
            {!courseLesson && score?.retake && (
              <p style={{ fontSize: 14, color: SAGE, margin: "6px 0 0", maxWidth: 320, lineHeight: 1.45 }}>
                You'd taken this quiz before. Its points come from your first time{score.earned > 0 ? ", plus a point for each one you've now got" : ""}.
              </p>
            )}
            {/* THE BONUSES (owner, 2026-12-12) — lib/studyScores awardBonuses. */}
            {!!score?.perfectBonus && (
              <p style={{ fontSize: 15, fontWeight: 700, color: "#CFEFD3", margin: "6px 0 0" }}>⭐ +{score.perfectBonus} for a perfect quiz</p>
            )}
            {!!score?.streakBonus && (
              <p style={{ fontSize: 15, fontWeight: 700, color: "#FFD3A8", margin: "4px 0 0" }}>🔥 +{score.streakBonus} for a {score.streak}-day streak</p>
            )}
            <p style={{ fontSize: 19, fontWeight: 600, margin: "4px 0 0" }}>
              {right === graded ? "Every one right the first time" : `${right} of ${graded} right the first time`}
            </p>
            <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
              {marks.map((m, n) => (
                <div key={n} aria-label={courseLesson ? (m === 2 ? "Right first time" : m === 1 ? "Right on the second try" : "Missed") : m === 2 ? `Right first time, ${firstPts(n)} points` : m === 1 ? `Right on the second try, ${laterPts} ${laterPts === 1 ? "point" : "points"}` : "Missed"} style={{
                  width: 40, height: 40, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 15, fontWeight: 800, color: m ? "#0B2414" : "#3A1414", background: m === 2 ? GOOD : m === 1 ? "#C9DDB0" : MISS,
                }}>{m && (score?.retake || courseLesson) ? "✓" : m === 2 ? `+${firstPts(n)}` : m === 1 ? `+${laterPts}` : "✗"}</div>
              ))}
            </div>
            <p style={{ fontSize: 15, color: SAGE, margin: "18px 0 0", maxWidth: 340, lineHeight: 1.5 }}>
              {right === graded ? "You were paying close attention."
                // Every one got in the end, some on the second try: no "worth
                // another listen" (owner, 2026-12-16).
                : marks.length > 0 && marks.every((m) => m > 0) ? "You got every one in the end."
                : gospel ? "Worth another read of the Gospel." : wol ? "Worth another listen." : presence ? "Worth another read." : step?.saint?.feast ? "Worth another read." : saintMd || lessonSlug ? "Worth another look at their life." : "Worth a second look at the reflection before Sunday."}
            </p>
          </>
        )}
        </>)}
        {which === "week" && (<>
            {/* IT'S SUNDAY (owner, 2026-12-13: "have Phoebe in the slide ...
                about how many points they have this week ... time to brag to
                your friends at church, or something like that, because it's
                Sunday"). */}
            {review && score && (
              <div style={{ width: "100%", maxWidth: 420, textAlign: "left", marginBottom: 8 }}>
                <PhoebeSays>{score.weekPoints > 0
                  ? `${score.weekPoints} points this week! It's Sunday, so go ahead and brag a little to your friends at church.`
                  : "It's Sunday! See you at church, and back here tomorrow for a new week."}</PhoebeSays>
              </div>
            )}
            {score && !courseLesson && (
              <>
                <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: 0 }}>This week</p>
                <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.05, color: GOOD, margin: "6px 0 4px", letterSpacing: "-0.02em" }}>
                  {score.weekPoints}<span style={{ color: SAGE, fontWeight: 600, fontSize: 26 }}> {score.weekPoints === 1 ? "point" : "points"}</span>
                </div>
              </>
            )}
        {/* THE STREAK (owner, 2026-12-12: "a streak of how many days … with a
            kind of fire emoji"). lib/studyWeek quizStreak. */}
        {streak > 0 && (
          <div style={{
            display: "flex", alignItems: "center", gap: 8, marginTop: 18, padding: "10px 18px", borderRadius: 999,
            background: "rgba(255,150,60,0.14)", border: "2px solid rgba(255,170,90,0.45)",
            animation: "phoebe-quiz-hop 700ms ease-out 250ms both",
          }}>
            <span aria-hidden style={{ fontSize: 26, lineHeight: 1 }}>🔥</span>
            <span style={{ fontSize: 18, fontWeight: 800, color: "#FFD3A8" }}>
              {streak} day streak
            </span>
          </div>
        )}
        {/* The last week of it, not the number alone (owner, 2026-12-13:
            "it says 2-day streak. Have it show the last few days"). */}
        {streak > 0 && (
          <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 14 }}>
            {streakDays(7).map((d) => (
              <div key={d.ymd} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, width: 38 }}>
                <div aria-label={`${d.label}: ${d.state === "done" ? "kept" : d.state === "rest" ? "no quiz" : d.state === "today" ? "today" : "missed"}`} style={{
                  width: 32, height: 32, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16, lineHeight: 1,
                  background: d.state === "done" ? "rgba(255,150,60,0.18)" : "transparent",
                  border: d.state === "done" ? "2px solid rgba(255,170,90,0.55)" : d.state === "rest" ? "2px solid rgba(240,237,230,0.12)" : "2px dashed rgba(240,237,230,0.3)",
                  color: SAGE,
                }}>{d.state === "done" ? "🔥" : d.state === "rest" ? "·" : ""}</div>
                <span style={{ fontSize: 11, color: d.state === "done" ? "#FFD3A8" : SAGE }}>{d.label}</span>
              </div>
            ))}
          </div>
        )}
        {/* THE WEEK'S QUIZZES (owner, 2026-12-10: "on the second and third
            quiz for the qeek it should show the other quizes from that week …
            progress … that they have beeen completed"). This one counts as
            done: it was marked as the slide opened. */}
        {showWeekStrip && !!step && (
          <div style={{ marginTop: 22, width: "100%", maxWidth: 380 }}>
            <p style={{ fontSize: 12, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: "0 0 10px" }}>This week's quizzes</p>
            <div style={{ display: "flex", justifyContent: "center", gap: 12 }}>
              {quizDays.map((d) => {
                const s = { key: d.key, title: dayInfo(sundayDate, d).day.slice(0, 3) };
                const isDone = weekDone.has(d.key) || d.key === step!.key;
                return (
                  <div key={s.key} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, width: 52 }}>
                    <div style={{
                      width: 36, height: 36, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 16, fontWeight: 800,
                      background: isDone ? GOOD : "transparent", color: "#0B2414",
                      border: isDone ? "none" : "2px dashed rgba(240,237,230,0.35)",
                    }}>{isDone ? "✓" : ""}</div>
                    <span style={{ fontSize: 12, lineHeight: 1.3, color: isDone ? WARM : SAGE }}>{s.title}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        </>)}
        {which === "collect" && sundayCollect && (
          <div style={{ width: "100%", maxWidth: 440, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <span aria-hidden style={{ fontSize: 36 }}>🕯️</span>
            <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "6px 0 0" }}>A prayer to close</p>
            <h1 style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.25, margin: "2px 0 8px" }}>The collect for the {sundayCollect.title}</h1>
            <p style={{ fontSize: 18, lineHeight: 1.65, color: "rgba(240,237,230,0.92)", margin: 0, textAlign: "left" }}>{sundayCollect.text}</p>
            {sundayCollect.bcpReference && <p style={{ fontSize: 13, color: SAGE, margin: "8px 0 0" }}>{sundayCollect.bcpReference}</p>}
          </div>
        )}
        {which === "board" && (
          <div style={{ width: "100%", maxWidth: 440, textAlign: "left", display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: 0, textAlign: "center" }}>🏆 Your {boards.length === 1 ? "group" : "groups"} this week</p>
            {boards.map((g) => <Board key={g.slug} g={g} />)}
          </div>
        )}
      </div>,
      <div style={{ padding: "0 22px calc(env(safe-area-inset-bottom) + 24px)", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        <button type="button"
          onClick={!last ? () => { studyHaptic("light"); setEndPage(at + 1); } : closing ? () => { studyHaptic("light"); setAfter(true); } : endClose}
          className="w-full"
          style={{ width: "100%", padding: "16px", borderRadius: 16, border: "none", background: GOOD, color: "#0B2414", fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 0 #4E8F5A" }}>
          {which === "collect" ? "Amen" : !last || closing || offerBonus ? "Continue" : "Done"}
        </button>
      </div>,
    );
  }

  if (retryIntro) {
    return shell(
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
        <PhoebeSays>{`Let's go back to the ones you missed. Get one now for ${laterPts} ${laterPts === 1 ? "point" : "points"}.`}</PhoebeSays>
      </div>,
      <div style={{ padding: "18px 22px calc(env(safe-area-inset-bottom) + 24px)", maxWidth: 560, width: "100%", margin: "0 auto" }}>
        <button type="button" onClick={() => { studyHaptic("light"); setRetryIntro(false); }}
          style={{ width: "100%", padding: "16px", borderRadius: 16, border: "none", background: GOOD, color: "#0B2414", fontFamily: FONT, fontSize: 17, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 0 #4E8F5A" }}>
          Try again
        </button>
      </div>,
    );
  }

  const ok = checked && q ? isRight(q, answer) : false;
  // A first miss keeps the answer back, so the second try is a real one.
  const reveal = checked && !ok && onRetry;
  return shell(
    <>
      <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "0 0 12px" }}>
        {onRetry ? "Second try · " : ""}{KIND_LABEL[q!.type]}
      </p>

      {q!.type === "choice" && (
        <>
          <PhoebeSays>{q!.prompt}</PhoebeSays>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {q!.options.map((o, n) => (
              <Tile key={n} selected={answer === n} disabled={checked} onClick={() => pick(n)}>{o}</Tile>
            ))}
          </div>
        </>
      )}

      {q!.type === "truefalse" && (
        <>
          <PhoebeSays>{q!.statement}</PhoebeSays>
          <div style={{ display: "flex", gap: 12 }}>
            <Tile selected={answer === true} disabled={checked} onClick={() => pick(true)}>True</Tile>
            <Tile selected={answer === false} disabled={checked} onClick={() => pick(false)}>False</Tile>
          </div>
        </>
      )}

      {q!.type === "blank" && (() => {
        const bq = q as Extract<QuizQuestion, { type: "blank" }>;
        return (
          <>
            <PhoebeSays>Finish the sentence with one word.</PhoebeSays>
            <p style={{ fontSize: 23, fontWeight: 600, lineHeight: 1.7, margin: "0 0 30px" }}>
              {bq.before}{" "}
              <button
                type="button"
                disabled={checked || answer === null}
                onClick={() => pick(null)}
                style={{
                  display: "inline-block", minWidth: 96, padding: "2px 12px", margin: "0 2px", borderRadius: 12, fontFamily: FONT, fontSize: 21, fontWeight: 600,
                  color: WARM, cursor: "pointer", verticalAlign: "baseline",
                  background: answer ? "rgba(46,107,64,0.5)" : "transparent",
                  border: answer ? "2px solid rgba(168,197,160,0.9)" : "none",
                  borderBottom: answer ? "2px solid rgba(168,197,160,0.9)" : "3px solid rgba(240,237,230,0.5)",
                }}
              >
                {typeof answer === "string" ? answer : " "}
              </button>
              {tightAfter(bq.after) ? "" : " "}
              {bq.after}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
              {bq.bank.map((w) => {
                const used = answer === w;
                return (
                  <button key={w} type="button" disabled={checked || used} onClick={() => pick(w)}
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

      {/* SEVERAL BLANKS FROM ONE WORD BANK (owner, 2026-12-20: "One of them
          is have the fill in the blanks 2 or 3 blanks. And there's a word
          bank"). A word tapped in the bank fills the first empty blank; a
          filled blank tapped gives its word back. The pieces between the
          blanks are the Gospel's own, spaces and all (api-server
          lib/gospelTrivia placeQuote). */}
      {q!.type === "blanks" && (() => {
        const mq = q as Extract<QuizQuestion, { type: "blanks" }>;
        const n = mq.answers.length;
        const slots: Array<string | null> = Array.isArray(answer) ? answer : Array.from({ length: n }, () => null);
        const nextEmpty = slots.indexOf(null);
        const place = (w: string) => {
          if (nextEmpty < 0) return;
          const nextSlots = [...slots];
          nextSlots[nextEmpty] = w;
          pick(nextSlots);
        };
        const unplace = (i: number) => {
          const nextSlots = [...slots];
          nextSlots[i] = null;
          pick(nextSlots.every((x) => x === null) ? null : nextSlots);
        };
        return (
          <>
            <PhoebeSays>{`Fill in the ${n === 2 ? "two" : "three"} blanks from the words below.`}</PhoebeSays>
            <p style={{ fontSize: 21, fontWeight: 600, lineHeight: 1.75, margin: "0 0 30px" }}>
              {mq.parts.map((piece, i) => (
                <span key={i}>
                  {piece}
                  {i < n && (
                    <button
                      type="button"
                      aria-label={slots[i] ? `Blank ${i + 1}: ${slots[i]}. Tap to take it back.` : `Blank ${i + 1}, empty`}
                      disabled={checked || !slots[i]}
                      onClick={() => unplace(i)}
                      style={{
                        display: "inline-block", minWidth: 84, padding: "0 10px", margin: "0 2px", borderRadius: 12, fontFamily: FONT, fontSize: 19, fontWeight: 600,
                        color: WARM, cursor: slots[i] && !checked ? "pointer" : "default", verticalAlign: "baseline", lineHeight: 1.5,
                        background: slots[i] ? "rgba(46,107,64,0.5)" : "transparent",
                        border: slots[i] ? "2px solid rgba(168,197,160,0.9)" : "none",
                        borderBottom: slots[i] ? "2px solid rgba(168,197,160,0.9)" : `3px solid ${i === nextEmpty && !checked ? "rgba(168,197,160,0.95)" : "rgba(240,237,230,0.4)"}`,
                      }}
                    >
                      {slots[i] ?? " "}
                    </button>
                  )}
                </span>
              ))}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
              {mq.bank.map((w) => {
                const used = slots.includes(w);
                return (
                  <button key={w} type="button" disabled={checked || used || nextEmpty < 0} onClick={() => place(w)}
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
              {q.type === "reflect" ? "Thank you" : ok ? (onRetry ? `Got it!${courseLesson ? "" : ` +${laterPts}`}` : `Nicely done!${courseLesson ? "" : ` +${firstPts(qi)}`}`) : "Not quite"}
            </p>
            {!ok && !reveal && <p style={{ fontSize: 15, margin: "0 0 4px", color: WARM }}>It comes back at the end for another try.</p>}
            {reveal && <p style={{ fontSize: 15, margin: "0 0 4px", color: WARM }}>Answer: {rightAnswer(q)}</p>}
            {q.type !== "reflect" && q.explain && (ok || reveal) && <p style={{ fontSize: 15, lineHeight: 1.45, margin: 0, color: "rgba(240,237,230,0.9)" }}>{q.explain}</p>}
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
