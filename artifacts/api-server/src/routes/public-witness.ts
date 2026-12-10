/**
 * The Public Policy and Witness prayers, OUT OF OUR OWN TABLE.
 *
 * Owner, 2026-12-09: "we want not replicating the page on the episcopal
 * website, but to put these prayers in the database". So nothing here reads
 * the publisher on a request — lib/publicWitness ingests on a daily walk and
 * this serves what is held, which is what lets these sit in the prayer
 * library's search beside the Book of Common Prayer's prayers.
 *
 * PUBLIC: they are intercessions published for anyone to pray, and Phoebe has
 * readers with no account at all.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { listWitnessPrayers, ingestWitnessPrayers, WITNESS_HUB } from "../lib/publicWitness";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.get("/public-witness/prayers", async (_req: Request, res: Response): Promise<void> => {
  let prayers = await listWitnessPrayers();
  /**
   * AN EMPTY TABLE FILLS ITSELF, once.
   *
   * The scheduled walk starts ninety seconds after boot and runs daily, so
   * the only way to be here with nothing is a database that has never been
   * walked — a fresh deploy, or the first request after the migration. Better
   * to make the reader wait a few seconds than to show them an empty library
   * and have them conclude the feature is broken.
   */
  if (prayers.length === 0) {
    try {
      await ingestWitnessPrayers(4);
      prayers = await listWitnessPrayers();
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[public-witness] first-request ingest failed");
    }
  }
  // Half an hour: the content changes once a week, and this is the only thing
  // deciding how soon a new week reaches a phone that already has the old one.
  res.setHeader("Cache-Control", "public, max-age=1800");
  res.json({ hub: WITNESS_HUB, prayers });
});

export default router;
