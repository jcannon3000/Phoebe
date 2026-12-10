/**
 * The study week's quizzes — ADMIN ONLY for now (owner, 2026-12-10: "admin
 * feature only for right now"). See lib/studyQuiz.ts.
 *
 * READ ONLY. The quizzes are written by the server's own weekly job
 * (startStudyQuizScheduler), never on request (owner: "we just want the ai api
 * call once a week to make the questions").
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { isSuperAdminUser } from "../lib/superAdmin";
import { storedStudyQuiz } from "../lib/studyQuiz";

const router: IRouter = Router();
const YMD = /^\d{4}-\d{2}-\d{2}$/;

// GET /api/admin/study-quiz?date=YYYY-MM-DD — the stored quizzes, or null.
router.get("/admin/study-quiz", async (req: Request, res: Response): Promise<void> => {
  const u = req.user as { id?: number } | undefined;
  const userId = typeof u?.id === "number" ? u.id : null;
  if (userId == null) { res.status(401).json({ error: "unauthorized" }); return; }
  if (!(await isSuperAdminUser(userId))) { res.status(403).json({ error: "forbidden" }); return; }
  const date = String(req.query["date"] ?? "");
  if (!YMD.test(date)) { res.status(400).json({ error: "bad_date" }); return; }
  try {
    res.setHeader("Cache-Control", "no-store");
    res.json({ quiz: await storedStudyQuiz(date) });
  } catch (err) {
    console.warn("[study-quiz] read failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
});

export default router;
