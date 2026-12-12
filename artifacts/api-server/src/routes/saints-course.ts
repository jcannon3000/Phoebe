/**
 * THE SAINTS COURSE (owner, 2026-12-12) — lib/saintsCourse.
 *   GET  /api/saints-course               the path: units and their lessons
 *   GET  /api/saints-course/quiz?slug=    a lesson's four questions (written once, the first time)
 *   POST /api/saints-course/answers       { slug, answers } — points, signed in only
 * Open to everyone, like the Daily Quizzes: progress is kept on the device.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { courseOutline, isCourseSlug, lessonQuiz } from "../lib/saintsCourse";
import { recordCourseQuiz, type Submission } from "../lib/studyScores";
import { perUserRateLimit } from "../lib/rate-limit";

type SessionUser = { id: number } | undefined;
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

router.post(
  "/saints-course/answers",
  perUserRateLimit("saints-course-answers", { max: 60, windowMs: 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user as SessionUser;
    if (!user) { res.status(401).json({ error: "not_authenticated" }); return; }
    const slug = String(req.body?.slug ?? "");
    if (!isCourseSlug(slug)) { res.status(400).json({ error: "bad_request" }); return; }
    try {
      const questions = await lessonQuiz(slug);
      if (!questions) { res.status(409).json({ ok: false, error: "no_such_quiz" }); return; }
      const r = await recordCourseQuiz(user.id, slug, questions, (req.body?.answers ?? []) as Submission[]);
      if (!r.ok) { res.status(409).json(r); return; }
      res.json(r);
    } catch (err) {
      console.warn("[saints-course] answers failed:", err);
      res.status(500).json({ error: "save_failed" });
    }
  },
);

export default router;
