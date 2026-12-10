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
    res.setHeader("Cache-Control", "no-store");
    res.json({ quiz, plan, saintDays });
  } catch (err) {
    console.warn("[study-quiz] read failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
}

// GET /api/study-quiz?date=YYYY-MM-DD — the stored quizzes, or null.
router.get("/study-quiz", serve);
// The admin-only path it started on; older bundles still ask here.
router.get("/admin/study-quiz", serve);

export default router;
