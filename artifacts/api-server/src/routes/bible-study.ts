/**
 * The coming Sunday's Bible study, in three parts — see lib/bibleStudy.ts.
 *
 * PUBLIC, and cached at the edge for an hour. There is nothing user-specific
 * in it, the publisher is read at most once every six hours per process, and
 * This Sunday is a page guests can open.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { bibleStudyFor } from "../lib/bibleStudy";
import { nextSundayDate } from "../lib/rclLectionary";

const router: IRouter = Router();

const YMD = /^\d{4}-\d{2}-\d{2}$/;

router.get("/bible-study/sunday", async (req: Request, res: Response): Promise<void> => {
  const asked = String(req.query["date"] ?? "").trim();
  /**
   * The SAME Sunday This Sunday is showing.
   *
   * `?date=` so the page and the study can never disagree — the client already
   * knows which Sunday it resolved (lib/sundayDate, which deliberately mirrors
   * nextSundayDate's New York clock), and a server that re-derived it would
   * differ from the page for the few hours either side of midnight.
   */
  const date = YMD.test(asked) ? asked : nextSundayDate().toISOString().slice(0, 10);
  const study = await bibleStudyFor(date);
  // An hour at the edge whether or not there is a study: a Sunday whose study
  // hasn't been written yet must not be re-asked on every open either.
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.json(study ?? { sundayDate: date, parts: [] });
});

export default router;
