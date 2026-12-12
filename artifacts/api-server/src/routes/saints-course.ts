/**
 * THE SAINTS COURSE (owner, 2026-12-12) — lib/saintsCourse.
 *   GET  /api/saints-course               the path: units and their lessons
 *   GET  /api/saints-course/quiz?slug=    a lesson's four questions (written once, the first time)
 * No points: the leaderboard counts the Daily Quizzes only (owner, 2026-12-12).
 * Open to everyone, like the Daily Quizzes: progress is kept on the device.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { courseOutline, isCourseSlug, lessonQuiz } from "../lib/saintsCourse";

const router: IRouter = Router();

router.get("/saints-course", (_req: Request, res: Response): void => {
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.json({ units: courseOutline() });
});

router.get("/saints-course/quiz", async (req: Request, res: Response): Promise<void> => {
  const slug = String(req.query["slug"] ?? "");
  if (!isCourseSlug(slug)) { res.status(404).json({ error: "no_such_lesson" }); return; }
  try {
    const questions = await lessonQuiz(slug);
    res.setHeader("Cache-Control", "no-store");
    if (!questions) { res.status(503).json({ error: "not_ready" }); return; }
    res.json({ slug, questions: questions.filter((q) => q.type !== "reflect") });
  } catch (err) {
    console.warn("[saints-course] quiz failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
});

export default router;
