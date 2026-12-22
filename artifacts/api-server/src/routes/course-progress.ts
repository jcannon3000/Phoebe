/**
 * POST /api/me/course-progress { saints: [{ lesson, at }], presence: [...], "wol-quiz": [{ lesson, at, data }] }
 *   → the same shape, with everything this person has finished on any device.
 * An empty body only reads. See lib/courseProgress.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { perUserRateLimit } from "../lib/rate-limit";
import { syncProgress } from "../lib/courseProgress";

const router: IRouter = Router();

router.post(
  "/me/course-progress",
  perUserRateLimit("course-progress", { max: 300, windowMs: 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const user = req.user as { id: number } | undefined;
    if (!user) { res.status(401).json({ error: "not_authenticated" }); return; }
    try {
      res.setHeader("Cache-Control", "no-store");
      res.json(await syncProgress(user.id, req.body));
    } catch (err) {
      console.warn("[course-progress] sync failed:", err);
      res.status(500).json({ error: "sync_failed" });
    }
  },
);

export default router;
