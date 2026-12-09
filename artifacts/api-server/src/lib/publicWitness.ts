/**
 * THE PUBLIC POLICY AND WITNESS WEEKLY PRAYERS.
 *
 * Owner, 2026-12-09: "then look through all these prayers and consider where
 * we could display them … you might have to do a similar thing of having
 * reader views display portions of the page, like taize".
 *
 * The Episcopal Church's Office of Government Relations publishes a short set
 * of intercessions every week — three or four, each with its own title, each
 * naming something happening now: a court case, people held in detention, an
 * outbreak. They are prayed aloud on a Monday by the Community of Francis and
 * Clare, and the page says plainly what they are for: "These prayers are not a
 * replacement for action; they are meant to offer space for grounding and
 * discernment as we seek to bear one another's burdens in the love and way of
 * Christ."
 *
 * SO THEY ARE INTERCESSIONS, and Phoebe already knows what to do with those.
 * This reads them one at a time, named, the way the Book of Common Prayer's
 * prayers are read (components/BcpTextReader) — rather than as one long page.
 *
 * WHERE THEY COME FROM. Each week is a WordPress post tagged
 * `public-policy-and-witness-weekly-prayers`, and that tag has a feed, so the
 * newest week is one cheap request. The prayers inside a post are marked by
 * the site's own convention: a paragraph that is entirely bold is a prayer's
 * name, and the paragraphs after it are that prayer.
 */

import { ecFetchText, articleBody, blocks, readerText, oneLine, isBoldOnly, feedItems, TtlCache } from "./ecPage";
import { logger } from "./logger";

const TAG_FEED = "https://www.episcopalchurch.org/tag/public-policy-and-witness-weekly-prayers/feed/";
export const WITNESS_HUB = "https://www.episcopalchurch.org/worship-prayer/public-policy-and-witness-weekly-prayers/";

export type WitnessPrayer = { id: string; title: string; text: string };
export type WitnessWeek = {
  /** "Public Witness Weekly Prayers – December 4" */
  title: string;
  url: string;
  published: string | null;
  /** The standing note at the head of every week — what these prayers are for. */
  about: string | null;
  prayers: WitnessPrayer[];
};

/* Two hours. A week's prayers are posted on a Wednesday for the Monday after,
   and are not edited; this is short enough that a correction lands the same
   morning and long enough that the publisher sees one request a week per
   process. */
const cache = new TtlCache<WitnessWeek[]>(2 * 60 * 60 * 1000);
const KEY = "weeks";

/** A stable id for a prayer within its week — its read-state key. */
function prayerId(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "prayer";
}

/**
 * A heading, or just a short bold line?
 *
 * The posts open with a psalm and a standing note, and some of those lines are
 * bold too. A prayer's name is a bold paragraph that is SHORT and is followed
 * by prose — so length is checked, and a heading with nothing under it is
 * dropped at the end rather than becoming an empty reader.
 */
function looksLikeTitle(text: string): boolean {
  return text.length > 3 && text.length <= 120 && !/[.!?]$/.test(text) && !/^“/.test(text);
}

export function parseWitnessPost(html: string, title: string, url: string, published: string | null): WitnessWeek | null {
  const body = articleBody(html);
  if (!body) return null;

  const prayers: { title: string; chunks: string[] }[] = [];
  const preamble: string[] = [];

  for (const b of blocks(body)) {
    const flat = oneLine(b.inner);
    if (!flat) continue;
    if (b.tag === "p" && isBoldOnly(b.inner) && looksLikeTitle(flat)) {
      prayers.push({ title: flat, chunks: [] });
      continue;
    }
    const text = readerText(b.inner);
    if (!text) continue;
    // The PDF one-pager's own link block, which the reader has no use for.
    if (/^(Download|EN Prayers one-pager|ES |Oraciones)/i.test(text) && text.length < 90) continue;
    if (prayers.length === 0) { preamble.push(text); continue; }
    prayers[prayers.length - 1]!.chunks.push(text);
  }

  /**
   * THE STANDING NOTE, not the whole preamble.
   *
   * Every week opens with the same psalm, the same paragraph about what these
   * prayers are and are not, and the same Zoom invitation. The sentence worth
   * carrying into the app is the one that says what they are FOR; the Zoom
   * link belongs to the publisher's page, and a reader who wants it is one tap
   * away. Picked by its own words rather than by position, because position is
   * what breaks when an editor adds a line.
   */
  const about = preamble.find((p) => /not a replacement for action/i.test(p))
    ?? preamble.find((p) => /each week/i.test(p))
    ?? null;

  const kept = prayers
    .filter((p) => p.chunks.join("").trim().length > 40)
    .map((p) => ({ id: prayerId(p.title), title: p.title, text: p.chunks.join("\n\n") }));
  if (kept.length === 0) return null;
  return { title, url, published, about, prayers: kept };
}

/**
 * The recent weeks, newest first — the newest is the one on offer, and the
 * rest are what "earlier weeks" lists.
 *
 * Only the newest post is PARSED on a cold cache: each one is a 300KB page,
 * and nobody is reading three weeks back on first open. The others arrive as
 * title and link, and are parsed when asked for by url.
 */
export async function witnessWeeks(limit = 6): Promise<WitnessWeek[]> {
  const hit = cache.get(KEY);
  if (hit) return hit.slice(0, limit);
  try {
    const items = feedItems(await ecFetchText(TAG_FEED)).slice(0, limit);
    if (items.length === 0) return cache.stale(KEY) ?? [];
    const weeks: WitnessWeek[] = [];
    for (const [i, it] of items.entries()) {
      if (i > 0) {
        // Listed, not read. `prayers: []` is what tells a caller it is a stub.
        weeks.push({ title: it.title, url: it.url, published: it.published, about: null, prayers: [] });
        continue;
      }
      const html = await ecFetchText(it.url, 15_000);
      const parsed = parseWitnessPost(html, it.title, it.url, it.published);
      if (parsed) weeks.push(parsed);
    }
    if (weeks.length === 0 || (weeks[0]?.prayers.length ?? 0) === 0) return cache.stale(KEY) ?? weeks;
    cache.set(KEY, weeks);
    return weeks;
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[public-witness] fetch failed");
    return cache.stale(KEY) ?? [];
  }
}

/** One week in full, by its url — for an earlier week opened from the list. */
export async function witnessWeekByUrl(url: string): Promise<WitnessWeek | null> {
  if (!/^https:\/\/www\.episcopalchurch\.org\//i.test(url)) return null;
  const weeks = await witnessWeeks();
  const known = weeks.find((w) => w.url === url);
  if (known && known.prayers.length > 0) return known;
  const listed = weeks.find((w) => w.url === url);
  /**
   * ONLY A URL THE FEED GAVE US is fetched.
   *
   * The url arrives from the client, and a server that fetches whatever it is
   * handed is a request-forgery tool pointed at this machine's network. The
   * feed is the allowlist.
   */
  if (!listed) return null;
  try {
    const html = await ecFetchText(url, 15_000);
    return parseWitnessPost(html, listed.title, url, listed.published);
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err), url }, "[public-witness] week fetch failed");
    return null;
  }
}
