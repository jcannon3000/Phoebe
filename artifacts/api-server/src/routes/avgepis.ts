// External-link helper for The Average Episcopalian.
//
// Mirrors routes/nouwen.ts and routes/grist.ts: GET /api/avgepis/today reads
// the public Substack feed, takes the newest post and 302-redirects there.
// Phoebe never reproduces their writing — Substack serves it, and the reader
// view only restyles the page in the reader's own browser.
//
// IT IS NOT DAILY, and that is the whole design problem (owner, 2026-12-07:
// "Could you include Average Episcopalian as a publication and put it in
// reflections, its not daily, you'll have to check for when it is updated").
//
// Measured the same day, the feed is MONTHLY — one post on the third Friday or
// so: 20 Nov, 16 Oct, 18 Sep, 21 Aug, 17 Jul 2026. Every other reflection
// source in Phoebe publishes daily or on weekdays, so a card that simply
// showed "the newest post" would present a three-week-old essay as today's
// reading, every day, for a month. That is exactly the bug Grist shipped with
// for two years (routes/grist.ts) and the one Sojourners' card was pulled for.
//
// So this route answers WHICH post and WHEN it landed, and lets the client
// decide whether there is anything new: `slug` identifies the issue and
// `ymd` is the day it was published. The client remembers the last slug the
// reader opened and stands the card down until the slug changes
// (useRhythmState's avgepisCountsToday). Nothing here guesses at freshness —
// a monthly publication has no staleness rule a server could apply, only an
// issue identity a reader can have finished.
//
// THE SUBDOMAIN IS averageepiscopalian, NOT theaverageepiscopalian. The owner
// sent substack.com/@theaverageepiscopalian — the author's profile handle,
// which is not the publication host: theaverageepiscopalian.substack.com/feed
// 302s away, averageepiscopalian.substack.com/feed answers 200 (verified
// 2026-12-07). Worth knowing before "fixing" the constant below.

import { Router, type IRouter, type Request, type Response } from "express";
import { isOnPublisherHost } from "../lib/urls";

const router: IRouter = Router();

const HOST = "averageepiscopalian.substack.com";
const FEED_URL = `https://${HOST}/feed`;
const INDEX_URL = `https://${HOST}/`;
const UA = "PhoebeBot/1.0 (+https://withphoebe.app)";

type Resolved = {
  url: string;
  title: string | null;
  /** The post's own path — "/p/whats-the-point-of-a-sermon". The client's
   *  identity for "this issue", so it can tell a new one from one it has
   *  already read. Null when we fell back to the publication's index. */
  slug: string | null;
  /** The day it was published, as YYYY-MM-DD, or null if unparseable. */
  ymd: string | null;
};

/** Cached for a while — this answer changes about once a month. */
let cache: { at: number; value: Resolved } | null = null;
const TTL_MS = 30 * 60 * 1000;

/**
 * The newest <item> in the feed.
 *
 * Scoped to <item> blocks deliberately: the channel header carries its own
 * <title> and <link>https://averageepiscopalian.substack.com</link>, so a
 * naive first-<link> match would resolve to the publication's front page every
 * time and look like it was working.
 */
function firstItem(xml: string): Resolved | null {
  const block = /<item>([\s\S]*?)<\/item>/i.exec(xml);
  if (!block) return null;
  const it = block[1] ?? "";
  const link = /<link>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/link>/i.exec(it)?.[1]?.trim();
  const rawTitle = /<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i.exec(it)?.[1]?.trim();
  const pubDate = /<pubDate>([\s\S]*?)<\/pubDate>/i.exec(it)?.[1]?.trim();
  // The permalink must live on the publication's own host — RSS allows an
  // offsite <link> and this value is handed straight to res.redirect below.
  // isOnPublisherHost PARSES the URL; the string-escaped regex this check used
  // to be written as could never match anything (reference_feed_host_pin).
  if (!isOnPublisherHost(link, HOST)) return null;
  let slug: string | null = null;
  try { slug = new URL(link).pathname || null; } catch { slug = null; }
  let ymd: string | null = null;
  if (pubDate) {
    const d = new Date(pubDate);
    if (!Number.isNaN(d.getTime())) ymd = d.toISOString().slice(0, 10);
  }
  return { url: link, title: rawTitle || null, slug, ymd };
}

export async function resolveLatestAvgEpis(): Promise<Resolved> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(FEED_URL, { headers: { "User-Agent": UA }, signal: controller.signal });
    if (!res.ok) throw new Error(`avgepis feed ${res.status}`);
    const found = firstItem(await res.text());
    const value = found ?? { url: INDEX_URL, title: null, slug: null, ymd: null };
    cache = { at: Date.now(), value };
    return value;
  } catch {
    // Never fail the tap: the publication's front page is a real page to read
    // from. Deliberately NOT cached — this is the failure path.
    return { url: INDEX_URL, title: null, slug: null, ymd: null };
  } finally {
    clearTimeout(timeout);
  }
}

// GET /api/avgepis/today → 302 to the newest post. Public, no auth.
// 302, not 301, so nothing caches the target permanently.
router.get("/avgepis/today", async (_req: Request, res: Response): Promise<void> => {
  const { url } = await resolveLatestAvgEpis();
  res.setHeader("Cache-Control", "public, max-age=900");
  res.redirect(302, url);
});

// GET /api/avgepis/today-meta → { url, title, slug, ymd }, for a card headline
// and for the client's "have I read this one?" check. No text of theirs.
router.get("/avgepis/today-meta", async (_req: Request, res: Response): Promise<void> => {
  const value = await resolveLatestAvgEpis();
  res.setHeader("Cache-Control", "public, max-age=900");
  res.json(value);
});

export default router;
