/**
 * THE COLLECTS OF LESSER FEASTS AND FASTS — AN INDEX, NOT A LIBRARY.
 *
 * Owner, 2026-12-10: "What we want to do is also catalouge the lesser feast
 * prayers. Though we cant display them in phoebe but show them in the reader
 * view, we could have them saved in the backend so when someone searches they
 * would come up."
 *
 * Phoebe has held the NAMES and the DATES of the 277 commemorations since the
 * saints index was built (mymonastery lib/commemorations), and a tap has
 * always opened Forward Movement's own page in the in-app reader, because the
 * collects and the lives are theirs to publish: Lesser Feasts and Fasts 2024,
 * copyright the Domestic and Foreign Missionary Society, used by their
 * permission and not ours.
 *
 * What the names alone could not do is answer a search for the words of a
 * prayer. Someone looking for a collect about courage, or about healing, had
 * to already know whose feast it was. So the words are held HERE, server-side,
 * as an index:
 *
 *   • `searchFeastPrayers` takes a query and returns a NAME, a DATE and a
 *     LINK. It never returns `body`, and there is no route that does.
 *   • Tapping a result opens Forward Movement's page in the reader, cut to
 *     the collect (#phoebe-collect=1 — readerJS's phoebe-collect-only), with
 *     their permission notice intact at the foot, exactly as before.
 *
 * So the text is searched where it is stored and read where it is published.
 *
 * WHERE IT COMES FROM. Forward Movement's Daily Prayer is an Angular app: the
 * calendar page is rendered in the browser, so there is no HTML to parse. Both
 * halves travel with the app instead —
 *   • /data/kalendar.json, the calendar: slug, name and month/day;
 *   • app/main.<hash>.js, which carries a map of liturgical documents keyed
 *     "en-lff2022-<rite>-<slug>", each with the collect in `value`.
 * The hash changes whenever they deploy, so it is read from the page rather
 * than remembered, and a failed walk leaves what we already hold in place.
 */

import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { ecFetchText } from "./ecPage";
import { logger } from "./logger";

/**
 * Bumped when the walk below learns something it did not know. Rows written by
 * an older parser are re-read on the next ingest, which is what lets a fix
 * reach the whole calendar rather than only what is ingested next — the same
 * mechanism the witness prayers use, and for the same reason.
 */
export const PARSER_VERSION = 1;

const APP_ROOT = "https://prayer.forwardmovement.org";
const KALENDAR = `${APP_ROOT}/data/kalendar.json`;
/** Any page of theirs will do; this one is small and always exists. */
const SEED_PAGE = `${APP_ROOT}/calendar/absalom-jones`;

export type FeastPrayerHit = {
  slug: string;
  /** "ABSALOM JONES, Priest, 1818", as Forward Movement titles the day. */
  name: string;
  /** "February 13", or null for the handful their calendar leaves undated. */
  when: string | null;
  /** Their page, cut to the collect by the reader. */
  url: string;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2/13" → "February 13". Their field; ours only for reading back. */
function whenFrom(mmdd: string | null | undefined): string | null {
  if (!mmdd) return null;
  const m = /^(\d{1,2})\/(\d{1,2})$/.exec(mmdd.trim());
  if (!m) return null;
  const month = MONTHS[Number(m[1]) - 1];
  return month ? `${month} ${Number(m[2])}` : null;
}

/**
 * The balanced JSON value that begins at `from` in `src`.
 *
 * A regex cannot do this: the documents nest, and the collects are full of
 * quotes and escapes. So the brackets are counted, with the one rule that
 * matters — anything inside a string literal is not a bracket.
 */
function balanced(src: string, from: number): string | null {
  const open = src[from];
  const close = open === "[" ? "]" : open === "{" ? "}" : null;
  if (!close) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = from; i < src.length; i += 1) {
    const c = src[i]!;
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === "[" || c === "{") depth += 1;
    else if (c === "]" || c === "}") {
      depth -= 1;
      if (depth === 0) return src.slice(from, i + 1);
    }
  }
  return null;
}

type LdfDoc = { value?: unknown; category?: unknown; style?: unknown };

/** The paragraphs of a liturgical document, as one prayer. */
function docText(doc: LdfDoc): string {
  const v = doc.value;
  if (typeof v === "string") return v.trim();
  if (!Array.isArray(v)) return "";
  return v
    .map((p) => (typeof p === "string" ? p : ""))
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n")
    .trim();
}

/**
 * Every collect in their bundle, by slug.
 *
 * The keys read "en-lff2022-II-absalom-jones" — language, calendar, rite,
 * slug. Rite II is what the app shows and what is kept; a slug that has only
 * Rite I keeps that, so nothing is dropped for the sake of a preference.
 */
export function parseCollects(bundle: string): Map<string, string> {
  const out = new Map<string, string>();
  const rite1 = new Map<string, string>();
  const key = /"en-lff20\d\d-(I|II)-([a-z0-9][a-z0-9-]*)":/g;
  let m: RegExpExecArray | null;
  while ((m = key.exec(bundle))) {
    const at = bundle.indexOf("[", m.index + m[0].length - 1);
    if (at < 0) continue;
    const raw = balanced(bundle, at);
    if (!raw) continue;
    let docs: LdfDoc[];
    try { docs = JSON.parse(raw) as LdfDoc[]; } catch { continue; }
    if (!Array.isArray(docs)) continue;
    const text = docs.map(docText).filter(Boolean).join("\n\n").trim();
    if (text.length < 40) continue;
    const slug = m[2]!;
    if (m[1] === "II") { if (!out.has(slug)) out.set(slug, text); }
    else if (!rite1.has(slug)) rite1.set(slug, text);
  }
  for (const [slug, text] of rite1) if (!out.has(slug)) out.set(slug, text);
  return out;
}

/** The app bundle their calendar page loads today. */
async function bundleUrl(): Promise<string | null> {
  const html = await ecFetchText(SEED_PAGE, 15_000);
  const m = /(?:src=")?(app\/main\.[a-z0-9]+\.js)/i.exec(html);
  return m ? `${APP_ROOT}/${m[1]}` : null;
}

type KalendarEntry = { slug?: string; name?: string; mmdd?: string; kalendar?: string };

/**
 * Read the calendar and the collects, and store what has changed.
 *
 * Idempotent and cheap to repeat: two requests, then one upsert per
 * commemoration. Nothing is deleted — a slug they retire keeps its row, where
 * it does no harm and still answers a search for a prayer someone remembers.
 */
export async function ingestFeastPrayers(): Promise<{ seen: number; written: number }> {
  let url: string | null = null;
  try {
    url = await bundleUrl();
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[feast-prayers] page read failed");
    return { seen: 0, written: 0 };
  }
  if (!url) {
    logger.warn("[feast-prayers] no app bundle named on the calendar page");
    return { seen: 0, written: 0 };
  }

  let collects: Map<string, string>;
  let entries: KalendarEntry[];
  try {
    const [bundle, kalendar] = await Promise.all([
      ecFetchText(url, 40_000),
      ecFetchText(KALENDAR, 25_000),
    ]);
    collects = parseCollects(bundle);
    const parsed = JSON.parse(kalendar) as Record<string, KalendarEntry[]>;
    entries = Object.values(parsed).flat();
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[feast-prayers] bundle read failed");
    return { seen: 0, written: 0 };
  }

  /**
   * A COLLECT WITH NO DAY IS STILL A PRAYER WORTH FINDING, but a day's name is
   * what a result can be labelled by, so the calendar leads and the collects
   * fill in. Their calendar lists some slugs twice (a commemoration and its
   * eve); first name wins.
   */
  const named = new Map<string, { name: string; mmdd: string | null }>();
  for (const e of entries) {
    if (!e.slug || !e.name) continue;
    if (named.has(e.slug)) continue;
    named.set(e.slug, { name: e.name, mmdd: e.mmdd ?? null });
  }

  let written = 0;
  for (const [slug, body] of collects) {
    const meta = named.get(slug);
    if (!meta) continue;
    const res = await db.execute<{ id: number }>(sql`
      INSERT INTO feast_prayers (slug, name, mmdd, url, body, parser_version, updated_at)
      VALUES (${slug}, ${meta.name}, ${meta.mmdd}, ${`${APP_ROOT}/calendar/${slug}`},
              ${body}, ${PARSER_VERSION}, NOW())
      ON CONFLICT (slug) DO UPDATE
        SET name = EXCLUDED.name, mmdd = EXCLUDED.mmdd, url = EXCLUDED.url,
            body = EXCLUDED.body, parser_version = EXCLUDED.parser_version, updated_at = NOW()
        WHERE feast_prayers.body <> EXCLUDED.body
           OR feast_prayers.name <> EXCLUDED.name
           OR feast_prayers.parser_version < ${PARSER_VERSION}
      RETURNING id`);
    if (res.rows[0]) written += 1;
  }
  logger.info({ collects: collects.size, dated: named.size, written }, "[feast-prayers] ingest");
  return { seen: collects.size, written };
}

/**
 * ANSWER WITH A NAME, A DATE AND A LINK — never with the prayer.
 *
 * Every word of the query must appear, in the name or in the collect, so
 * "healing courage" narrows rather than widens. Ranked by where the match
 * falls: a feast whose NAME matches is almost always the one meant.
 */
export async function searchFeastPrayers(query: string, limit = 12): Promise<FeastPrayerHit[]> {
  const words = query.toLowerCase().split(/\s+/).map((w) => w.trim()).filter((w) => w.length >= 2).slice(0, 6);
  if (words.length === 0) return [];
  const every = words.map((w) => sql`(lower(name) LIKE ${`%${w}%`} OR lower(body) LIKE ${`%${w}%`})`);
  let where = every[0]!;
  for (const clause of every.slice(1)) where = sql`${where} AND ${clause}`;
  const first = `%${words[0]}%`;
  const res = await db.execute<{ slug: string; name: string; mmdd: string | null; url: string }>(sql`
    SELECT slug, name, mmdd, url
    FROM feast_prayers
    WHERE ${where}
    ORDER BY (CASE WHEN lower(name) LIKE ${first} THEN 0 ELSE 1 END), name
    LIMIT ${limit}`);
  return res.rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    when: whenFrom(r.mmdd),
    url: r.url,
  }));
}

/** How many collects are held — for the ingest's own one-time trigger. */
export async function feastPrayerCount(): Promise<number> {
  const res = await db.execute<{ n: number }>(sql`SELECT COUNT(*)::int AS n FROM feast_prayers`);
  return res.rows[0]?.n ?? 0;
}

/**
 * A WEEKLY WALK, started with the server.
 *
 * Lesser Feasts and Fasts changes by General Convention, not by the week; this
 * runs chiefly so that a deploy of theirs (a new bundle hash, a corrected
 * collect) is picked up without anyone remembering to ask.
 */
let started = false;
export function startFeastPrayerIngest(): void {
  if (started) return;
  started = true;
  const tick = () => {
    ingestFeastPrayers().catch((err) =>
      logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[feast-prayers] ingest failed"));
  };
  setTimeout(tick, 120_000).unref?.();
  setInterval(tick, 7 * 24 * 60 * 60_000).unref?.();
}
