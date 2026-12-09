// SALT Project's weekly lectionary commentary, shown on This Sunday beside the
// other two (owner, 2026-12-09: "could we include the salk comentary in sundary
// lectionary").
//
// TITLES AND LINKS ONLY, as with the Living Church: the feed says which posts
// exist and when, and the commentary itself is read on saltproject.org.
import { Router, type IRouter, type Request, type Response } from "express";
import { feedPosts, type WeeklyPost } from "../lib/weeklyFeed";

const router: IRouter = Router();

// The commentary category only; the blog's other posts aren't about a Sunday.
const FEED_URL = "https://www.saltproject.org/progressive-christian-blog?format=rss&category=Lectionary+Commentary";

// At most one ask a minute even when it fails, one fetch shared by requests
// that arrive together, and a stale list kept over an empty one (see
// routes/living-church.ts for why each matters).
const MIN_GAP_MS = 60_000;
let lastTry = 0;
let lastPosts: WeeklyPost[] = [];
let inflight: Promise<WeeklyPost[]> | null = null;
function posts(): Promise<WeeklyPost[]> {
  if (inflight) return inflight;
  if (Date.now() - lastTry < MIN_GAP_MS) return Promise.resolve(lastPosts);
  lastTry = Date.now();
  inflight = feedPosts(FEED_URL)
    .then((list) => {
      if (list.length > 0) lastPosts = list;
      return lastPosts;
    })
    .finally(() => { inflight = null; });
  return inflight;
}

// GET /api/salt/posts → the newest commentaries, newest first.
router.get("/salt/posts", async (_req: Request, res: Response): Promise<void> => {
  const list = await posts();
  res.setHeader("Cache-Control", list.length > 0 ? "public, max-age=900" : "no-store");
  res.json(list.slice(0, 10));
});

export default router;
