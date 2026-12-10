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

import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { ecFetchText, articleBody, blocks, readerText, oneLine, isBoldOnly, feedItems } from "./ecPage";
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

/** The standing weekly note, which is not a prayer however long it runs. */
function isBoilerplate(text: string): boolean {
  return /not a replacement for action|Episcopal Public Policy Network|action alerts|join us as we share|share these prayers with your dioceses|bulletin insert/i.test(text);
}

/** An untitled prayer's opening words, as its name in the list. */
function firstLine(text: string, max = 62): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const stop = Math.max(cut.lastIndexOf(","), cut.lastIndexOf(" "));
  return `${(stop > 30 ? cut.slice(0, stop) : cut).trimEnd()}\u2026`;
}

export function parseWitnessPost(html: string, title: string, url: string, published: string | null): WitnessWeek | null {
  const body = articleBody(html);
  if (!body) return null;

  const prayers: { title: string; chunks: string[] }[] = [];
  const preamble: string[] = [];
  /** Every substantial paragraph, for the untitled weeks handled below. */
  const loose: string[] = [];

  for (const b of blocks(body)) {
    const flat = oneLine(b.inner);
    if (!flat) continue;
    if (b.tag === "p" && isBoldOnly(b.inner) && looksLikeTitle(flat)) {
      prayers.push({ title: flat, chunks: [] });
      continue;
    }
    /**
     * A THIRD HOUSE STYLE: title and prayer in ONE paragraph, divided by a
     * line break — `<strong><em>Prayer for Yemen</em>&nbsp;</strong><br>God
     * of all nations, …`. Several weeks in spring 2025 are written this way,
     * and read as bold-headed paragraphs they are a title with no prayer
     * under it, so the week was dropped whole.
     */
    const split = b.tag === "p" ? /^((?:\s|&nbsp;)*<(?:strong|b)>[\s\S]*?<\/(?:strong|b)>(?:\s|&nbsp;)*)<br\s*\/?>([\s\S]+)$/i.exec(b.inner.trim()) : null;
    if (split) {
      const head = oneLine(split[1]!);
      const rest = readerText(split[2]!);
      if (looksLikeTitle(head) && rest) {
        prayers.push({ title: head, chunks: [rest] });
        continue;
      }
    }
    const text = readerText(b.inner);
    if (!text) continue;
    // The PDF one-pager's own link block, which the reader has no use for.
    if (/^(Download|EN Prayers one-pager|ES |Oraciones)/i.test(text) && text.length < 90) continue;
    if (prayers.length === 0) { preamble.push(text); loose.push(text); continue; }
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

  let kept = prayers
    .filter((p) => p.chunks.join("").trim().length > 40)
    .map((p) => ({ id: prayerId(p.title), title: p.title, text: p.chunks.join("\n\n") }));

  /**
   * WEEKS WHOSE PRAYERS HAVE NO NAMES.
   *
   * A few posts from early 2025 print the intercessions one after another
   * with no heading at all. Dropping the week loses real prayers, so each
   * paragraph that prays — long, and ending in an Amen — is kept and listed
   * by its OPENING WORDS, the way an untitled poem is indexed by its first
   * line. The title is the prayer's own text, never a name invented here.
   */
  if (kept.length === 0) {
    kept = loose
      .filter((t) => t.length > 120 && /\bAmen\.?\s*$/.test(t) && !isBoilerplate(t))
      .map((t) => ({ id: prayerId(firstLine(t)), title: firstLine(t), text: t }));
  }
  if (kept.length === 0) return null;
  return { title, url, published, about, prayers: kept };
}

/* ── THE DATABASE ────────────────────────────────────────────────────────
 *
 * Owner, 2026-12-09: "we want not replicating the page on the episcopal
 * website, but to put these prayers in the database".
 *
 * So the fetching above is an INGEST, not a view. Everything a reader sees
 * comes out of `witness_prayers`, one row per prayer, which means they are
 * searchable beside the Book of Common Prayer's and they outlive the week
 * they were written for.
 */

/** "Public Witness Weekly Prayers – December 4" → "December 4". */
export function weekLabel(title: string): string {
  const m = /[–—-]\s*(.+)$/.exec(title.trim());
  return (m?.[1] ?? title).trim();
}

/**
 * Bump when the parser learns to read something it used to miss: every week
 * written by an older one is re-read on the next walk and topped up.
 *   1  bold-only headings
 *   2  + `<em><strong>` headings, `<strong>…</strong><br>` one-paragraph
 *        prayers, and untitled weeks listed by their opening words
 */
export const PARSER_VERSION = 2;

export type StoredPrayer = {
  id: number;
  title: string;
  text: string;
  week: string;
  weekUrl: string;
  published: string | null;
};

/**
 * Walk the feed and store what isn't held yet.
 *
 * Every week is re-read, not just the new one: a post is sometimes corrected
 * after publication, and `ON CONFLICT DO NOTHING` means a re-read costs
 * nothing. The first run fills the backlog — the tag feed carries ten weeks,
 * which is about thirty prayers.
 */
/**
 * EVERY WEEK THE PUBLISHER STILL HAS, not the ten the feed shows.
 *
 * The tag feed returns its newest ten, and `?paged=N` walks back from there
 * ten at a time — 89 weeks as of 2026-12-09, which is the whole archive
 * (page 10 comes back empty). Owner asked whether what we held was all of
 * them; it was the feed's ten.
 */
async function witnessFeedWeeks(maxPages: number): Promise<{ title: string; url: string; published: string | null }[]> {
  const out: { title: string; url: string; published: string | null }[] = [];
  const seen = new Set<string>();
  for (let page = 1; page <= maxPages; page += 1) {
    const url = page === 1 ? TAG_FEED : `${TAG_FEED}?paged=${page}`;
    let items;
    try {
      items = feedItems(await ecFetchText(url));
    } catch (err) {
      /**
       * ONE BAD PAGE IS NOT THE END OF THE ARCHIVE. Breaking here meant a
       * single timeout on page 3 silently truncated the walk to twenty
       * weeks, and the next run would make the same decision. The end of the
       * archive is a page with nothing new on it, which is tested below.
       */
      logger.warn({ err: err instanceof Error ? err.message : String(err), page }, "[public-witness] feed page failed");
      continue;
    }
    // An empty page is the end of the archive; so is a page that repeats
    // what we already have, which is how a feed says "no such page".
    const fresh = items.filter((it) => !seen.has(it.url));
    if (fresh.length === 0) break;
    for (const it of fresh) { seen.add(it.url); out.push(it); }
  }
  return out;
}

/**
 * Walk the archive and store what isn't held yet.
 *
 * Only a week we have never seen is FETCHED — the first run pulls 89 pages,
 * every run after it reads nine feed pages and stops. `ON CONFLICT DO
 * NOTHING` keeps a re-read free.
 */
export async function ingestWitnessPrayers(maxPages = 12): Promise<{ weeks: number; added: number }> {
  let added = 0;
  let seen = 0;
  const items = await witnessFeedWeeks(maxPages);
  if (items.length === 0) return { weeks: 0, added: 0 };
  for (const it of items) {
    const held = await db.execute<{ n: number; v: number | null }>(sql`
      SELECT COUNT(*)::int AS n, MIN(parser_version)::int AS v
      FROM witness_prayers WHERE week_url = ${it.url}`);
    // Held AND read by the current parser: nothing to do. Held by an older
    // one: re-read, and the insert below adds only what is missing.
    if ((held.rows[0]?.n ?? 0) > 0 && (held.rows[0]?.v ?? 0) >= PARSER_VERSION) continue;

    let parsed;
    try {
      parsed = parseWitnessPost(await ecFetchText(it.url, 15_000), it.title, it.url, it.published);
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err), url: it.url }, "[public-witness] week read failed");
      continue;
    }
    if (!parsed) continue;
    seen += 1;
    for (const [i, p] of parsed.prayers.entries()) {
      const res = await db.execute<{ id: number }>(sql`
        INSERT INTO witness_prayers (week_url, week_title, week_label, published, slug, title, body, position, parser_version)
        VALUES (${it.url}, ${it.title}, ${weekLabel(it.title)}, ${it.published},
                ${p.id}, ${p.title}, ${p.text}, ${i}, ${PARSER_VERSION})
        ON CONFLICT (week_url, slug) DO NOTHING
        RETURNING id`);
      if (res.rows[0]) added += 1;
    }
    // Stamped whether or not anything was added, so a week we have now read
    // with this parser is not re-fetched every day for the rest of its life.
    await db.execute(sql`
      UPDATE witness_prayers SET parser_version = ${PARSER_VERSION}
      WHERE week_url = ${it.url} AND parser_version < ${PARSER_VERSION}`);
  }
  if (added > 0 || seen > 0) logger.info({ weeks: seen, added, pagesWalked: items.length }, "[public-witness] ingest");
  return { weeks: seen, added };
}

/** Every stored prayer, newest week first. */
export async function listWitnessPrayers(limit = 600): Promise<StoredPrayer[]> {
  const res = await db.execute<{
    id: number; title: string; body: string; week_label: string; week_url: string; published: string | null;
  }>(sql`
    SELECT id, title, body, week_label, week_url,
           to_char(published, 'YYYY-MM-DD') AS published
    FROM witness_prayers
    ORDER BY published DESC NULLS LAST, position ASC
    LIMIT ${limit}`);
  return res.rows.map((r) => ({
    id: Number(r.id), title: r.title, text: r.body,
    week: r.week_label, weekUrl: r.week_url, published: r.published,
  }));
}

/**
 * A DAILY WALK, started with the server.
 *
 * The prayers are posted midweek for the Monday after, so a day's resolution
 * is plenty — this is not a feed anyone is waiting on by the minute, and the
 * publisher sees one request a day plus one page per genuinely new week.
 */
const INGEST_EVERY_MS = 24 * 60 * 60 * 1000;
const INGEST_DELAY_MS = 90 * 1000;

export function startWitnessPrayerIngest(): void {
  const tick = () => { void ingestWitnessPrayers().catch((err) => {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[public-witness] ingest tick failed");
  }); };
  // Not at boot: a cold start has a database to connect and an app to serve
  // before it pulls ten pages off someone else's site.
  setTimeout(() => { tick(); setInterval(tick, INGEST_EVERY_MS); }, INGEST_DELAY_MS);
  logger.info("[public-witness] ingest scheduled");
}
