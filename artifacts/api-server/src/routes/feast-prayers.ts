/**
 * SEARCHING THE LESSER FEASTS' COLLECTS — and only searching them.
 *
 * Owner, 2026-12-10: "we cant display them in phoebe but show them in the
 * reader view, we could have them saved in the backend so when someone
 * searches they would come up."
 *
 * That sentence is the whole shape of this file. The collects are Forward
 * Movement's to publish, under permission from the Domestic and Foreign
 * Missionary Society; Phoebe holds them to MATCH on, and hands back a name, a
 * date and their link. There is no endpoint here that returns a prayer, and
 * lib/feastPrayers exports no function that would let one.
 *
 * PUBLIC, like the rest of the prayer library: Phoebe has readers with no
 * account, and a search box that answered only some of them would be worse
 * than one that answered none.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { searchFeastPrayers, feastPrayerCount, ingestFeastPrayers } from "../lib/feastPrayers";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/feast-prayers/search", async (req: Request, res: Response): Promise<void> => {
  const q = String(req.query.q ?? "").trim();
  // Two characters match most of the calendar and cost a full scan to do it.
  if (q.length < 3) {
    res.setHeader("Cache-Control", "public, max-age=300");
    res.json({ hits: [] });
    return;
  }
  /**
   * AN EMPTY TABLE FILLS ITSELF, once — the same provision the witness
   * prayers make. The scheduled walk runs weekly from two minutes after boot,
   * so the only way to be here with nothing is a deploy that has not walked
   * yet, and a reader searching then would conclude the feasts are not in the
   * library at all.
   */
  try {
    if ((await feastPrayerCount()) === 0) await ingestFeastPrayers();
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[feast-prayers] first-request ingest failed");
  }
  const hits = await searchFeastPrayers(q);
  // A day: Lesser Feasts and Fasts changes by General Convention.
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.json({ hits });
});

export default router;
