/**
 * The Public Policy and Witness weekly prayers — see lib/publicWitness.ts.
 *
 * PUBLIC. They are intercessions The Episcopal Church publishes for anyone to
 * pray, and Phoebe has readers with no account at all.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { witnessWeeks, witnessWeekByUrl, WITNESS_HUB } from "../lib/publicWitness";

const router: IRouter = Router();

/**
 * GET /api/public-witness — this week's prayers, and the earlier weeks listed.
 *
 * Half an hour at the edge against six on the server: the server's cache is
 * what protects the publisher, and this one only decides how soon a new week
 * reaches a phone that has the old one.
 */
router.get("/public-witness", async (_req: Request, res: Response): Promise<void> => {
  const weeks = await witnessWeeks();
  res.setHeader("Cache-Control", "public, max-age=1800");
  res.json({ hub: WITNESS_HUB, weeks });
});

/**
 * GET /api/public-witness/week?url=… — an earlier week, in full.
 *
 * The url is checked against the feed before anything is fetched (see
 * witnessWeekByUrl): a server that fetches whatever a client hands it is a
 * request-forgery tool aimed at its own network.
 */
router.get("/public-witness/week", async (req: Request, res: Response): Promise<void> => {
  const url = String(req.query["url"] ?? "").trim();
  if (!url) { res.status(400).json({ error: "url is required" }); return; }
  const week = await witnessWeekByUrl(url);
  if (!week) { res.status(404).json({ error: "not found" }); return; }
  res.setHeader("Cache-Control", "public, max-age=1800");
  res.json(week);
});

export default router;
