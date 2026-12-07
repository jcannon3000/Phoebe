// External-link helper for Sojourners' Verse and Voice.
//
// Mirrors routes/nouwen.ts, routes/vts.ts and routes/avgepis.ts: GET
// /api/sojo/today 302-redirects to the current issue. Phoebe never reproduces
// their text — sojo.net serves it, and the reader view only restyles the page
// in the reader's own browser.
//
// THEY HAVE A "LATEST" PAGE NOW, AND IT IS THE WHOLE ANSWER.
//
// This route used to PROBE. Sojourners' permalinks were derivable —
// https://sojo.net/daily-wisdom/verse-and-voice-MMDDYY — but deriving a URL is
// not the same as knowing it exists, and when they ran behind the derived URL
// 404'd into their own error page, which the reader rendered unstyled, masthead
// and subscribe footer and all. So the resolver walked back up to 14 weekdays
// looking for the first day that answered 200, and reported `stale` when the
// newest issue it could find was three weekdays old, which is why the card came
// out on 2026-09-10: by then nothing recent answered at all.
//
// Measured 2026-12-07, every December date 404s on the dated pattern —
// 120226 through 120726 — while https://sojo.net/daily-wisdom/latest answers
// 200 and renders a real issue (1 Thessalonians 5:16-18, Thomas Merton). The
// dated scheme is simply gone; what looked like Sojourners going quiet was
// Sojourners changing their URLs, and the probe could never have found them.
// Owner, 2026-12-07: "it looks like daily wisdom from soujourners is being
// updated again, can we include it", with that link.
//
// /latest is canonically theirs and self-resolving, so there is nothing left to
// probe, nothing to cache and no staleness to guess: the publisher decides what
// "today" means. `ymd` and `stale` stay in the response because the client
// reads them (useRhythmState's sojoCountsToday) — ymd is honestly null, because
// the page carries no date we can read, and stale is false because /latest is
// by definition not stale.

import { Router, type IRouter, type Request, type Response } from "express";

const router: IRouter = Router();

/** Sojourners' own "the latest issue" page. Not a guess — their canonical one. */
const LATEST_URL = "https://sojo.net/daily-wisdom/latest";

type Resolved = { url: string; ymd: string | null; stale: boolean };

export async function resolveTodaySojo(): Promise<Resolved> {
  return { url: LATEST_URL, ymd: null, stale: false };
}

// GET /api/sojo/today → 302 to the current issue. Public, no auth.
// 302, not 301, so nothing caches the target permanently.
router.get("/sojo/today", async (_req: Request, res: Response): Promise<void> => {
  const { url } = await resolveTodaySojo();
  res.setHeader("Cache-Control", "public, max-age=900");
  res.redirect(302, url);
});

// GET /api/sojo/today-meta → { url, ymd, stale }.
router.get("/sojo/today-meta", async (_req: Request, res: Response): Promise<void> => {
  const { url, ymd, stale } = await resolveTodaySojo();
  res.setHeader("Cache-Control", "public, max-age=900");
  res.json({ url, ymd, stale });
});

export default router;
