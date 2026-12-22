/**
 * The study week's quizzes. See lib/studyQuiz.ts.
 *
 * OPEN TO EVERYONE (owner, 2026-12-10: "let typical users see the full week,
 * they just cant do the quizes ahead") — the day lock lives in the client; the
 * questions themselves are no secret. No sign-in needed: progress is kept on
 * the device, and the app has readers with no account at all.
 *
 * READ ONLY. The quizzes are written by the server's own weekly job
 * (startStudyQuizScheduler), never on request (owner: "we just want the ai api
 * call once a week to make the questions").
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { storedStudyQuiz } from "../lib/studyQuiz";
import { planFor } from "../lib/studyWeekPlan";
import { recordQuiz, stepsDone, leaderboards, daysToSunday, recordGospelTrivia, weekSundayOf, type Submission } from "../lib/studyScores";
import { storedGospelTrivia, ensureGospelTrivia, gospelRefFor, gospelStepKey, nyToday, addDay } from "../lib/gospelTrivia";
import { bibleUrl } from "../lib/bibleGatewayUrl";
import { storedReviewQuiz, ensureReviewQuiz } from "../lib/studyReview";
import { perUserRateLimit } from "../lib/rate-limit";
import { readAppSettings } from "./app-settings";
import { isSuperAdminUser } from "../lib/superAdmin";

type SessionUser = { id: number } | undefined;

const router: IRouter = Router();
const YMD = /^\d{4}-\d{2}-\d{2}$/;

async function serve(req: Request, res: Response): Promise<void> {
  const date = String(req.query["date"] ?? "");
  if (!YMD.test(date)) { res.status(400).json({ error: "bad_date" }); return; }
  try {
    const quiz = await storedStudyQuiz(date);
    // Never hand out an open-ended question, even from a set written before
    // they were taken out and not yet rewritten.
    if (quiz) {
      for (const k of Object.keys(quiz.days) as (keyof typeof quiz.days)[]) {
        quiz.days[k] = quiz.days[k].filter((q) => q.type !== "reflect");
      }
    }
    // THE WEEK'S PLAN (owner, 2026-12-10): which days are saints and which
    // the study, and the saints' own questions, keyed by their plan key.
    const { plan, saintDays } = await planFor(date).catch(() => ({ plan: null, saintDays: {} }));
    // THE SUNDAY REVIEW'S OWN QUESTIONS (lib/studyReview): written the first
    // time they're asked for on the week's Saturday or Sunday.
    const toSunday = daysToSunday(date);
    const review = toSunday >= 0 && toSunday <= 1 ? await storedReviewQuiz(date).catch(() => null) : null;
    if (!review && toSunday >= 0 && toSunday <= 1) void ensureReviewQuiz(date);
    res.setHeader("Cache-Control", "no-store");
    res.json({ quiz, plan, saintDays, review });
  } catch (err) {
    console.warn("[study-quiz] read failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
}

// GET /api/study-quiz?date=YYYY-MM-DD — the stored quizzes, or null.
router.get("/study-quiz", serve);
// The admin-only path it started on; older bundles still ask here.
router.get("/admin/study-quiz", serve);

/**
 * POINTS AND THE GROUP LEADERBOARD (owner, 2026-12-10) — lib/studyScores.
 * Signed-in only: a score belongs to a person, and a board to their groups.
 */
// POST /api/study-quiz/answers { date, stepKey, answers: [{ q, tries: [...] }] }
router.post(
  "/study-quiz/answers",
  perUserRateLimit("study-quiz-answers", { max: 60, windowMs: 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user as SessionUser;
    if (!user) { res.status(401).json({ error: "not_authenticated" }); return; }
    const date = String(req.body?.date ?? "");
    const stepKey = String(req.body?.stepKey ?? "");
    if (!YMD.test(date) || !/^[a-z0-9-]{1,40}$/.test(stepKey)) { res.status(400).json({ error: "bad_request" }); return; }
    try {
      const set = req.body?.reviewSet === "days" ? "days" : req.body?.reviewSet === "own" ? "own" : undefined;
      const r = await recordQuiz(user.id, date, stepKey, (req.body?.answers ?? []) as Submission[], set);
      if (!r.ok) { res.status(409).json(r); return; }
      res.json(r);
    } catch (err) {
      console.warn("[study-quiz] answers failed:", err);
      res.status(500).json({ error: "save_failed" });
    }
  },
);

// GET /api/study-quiz/done?date= — which of the week's steps this person has
// finished, on any device. Read by the client's useStudyStepsDone.
router.get("/study-quiz/done", async (req: Request, res: Response): Promise<void> => {
  const user = req.user as SessionUser;
  if (!user) { res.status(401).json({ error: "not_authenticated" }); return; }
  const date = String(req.query["date"] ?? "");
  if (!YMD.test(date)) { res.status(400).json({ error: "bad_date" }); return; }
  try {
    res.setHeader("Cache-Control", "no-store");
    res.json({ steps: await stepsDone(user.id, date) });
  } catch (err) {
    console.warn("[study-quiz] done failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
});

// GET /api/study-quiz/leaderboard?date= — my points this week + each of my groups' boards.
router.get("/study-quiz/leaderboard", async (req: Request, res: Response): Promise<void> => {
  const user = req.user as SessionUser;
  if (!user) { res.status(401).json({ error: "not_authenticated" }); return; }
  const date = String(req.query["date"] ?? "");
  if (!YMD.test(date)) { res.status(400).json({ error: "bad_date" }); return; }
  try {
    res.setHeader("Cache-Control", "no-store");
    const board = await leaderboards(user.id, date);
    // QUIZ GROUPS ARE SWITCHED (owner, 2026-12-12: "turn it on only for
    // admins, but the switch be in the app so I can turn it on and off for
    // everyone") — Admin Tools, quizGroupsPublic.
    if (!(await readAppSettings()).quizGroupsPublic && !(await isSuperAdminUser(user.id))) board.groups = [];
    res.json(board);
  } catch (err) {
    console.warn("[study-quiz] leaderboard failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
});

/**
 * THE DAILY GOSPEL TRIVIA (owner, 2026-12-20) — lib/gospelTrivia. Open to
 * everyone like the quizzes above; the points are signed-in only.
 *
 * GET /api/gospel-trivia?date=YYYY-MM-DD (today in New York by default): the
 * day's Gospel, the oremus page it's read on, and its four questions, or
 * `questions: null` while they're still being written. Asking for today's or
 * tomorrow's nudges the writer; it keeps its own few-tries-a-day limit, and
 * no other day is ever written on request.
 */
router.get("/gospel-trivia", async (req: Request, res: Response): Promise<void> => {
  const today = nyToday();
  const raw = String(req.query["date"] ?? "");
  const day = raw ? raw : today;
  if (!YMD.test(day)) { res.status(400).json({ error: "bad_date" }); return; }
  try {
    const stored = await storedGospelTrivia(day);
    const reference = stored?.reference ?? gospelRefFor(day);
    const url = stored?.url ?? (reference ? bibleUrl(reference) : null);
    if (!stored && reference && (day === today || day === addDay(today, 1))) void ensureGospelTrivia(day);
    res.setHeader("Cache-Control", "no-store");
    res.json({ day, reference, url, sundayDate: weekSundayOf(day), stepKey: gospelStepKey(day), questions: stored?.questions ?? null });
  } catch (err) {
    console.warn("[gospel-trivia] read failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
});

// POST /api/gospel-trivia/answers { date, answers: [{ q, tries: [...] }] }
router.post(
  "/gospel-trivia/answers",
  perUserRateLimit("gospel-trivia-answers", { max: 30, windowMs: 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user as SessionUser;
    if (!user) { res.status(401).json({ error: "not_authenticated" }); return; }
    const date = String(req.body?.date ?? "");
    if (!YMD.test(date)) { res.status(400).json({ error: "bad_request" }); return; }
    try {
      const r = await recordGospelTrivia(user.id, date, (req.body?.answers ?? []) as Submission[]);
      if (!r.ok) { res.status(409).json(r); return; }
      res.json(r);
    } catch (err) {
      console.warn("[gospel-trivia] answers failed:", err);
      res.status(500).json({ error: "save_failed" });
    }
  },
);

export default router;
