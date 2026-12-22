/**
 * pageCache — the reading's own PAGE, kept the way a browser keeps one.
 *
 * Owner (2026-09-06): "you should have the page downloaded just like how
 * Safari mobile has a read later". And 2026-12-22: the phone does it itself.
 *
 * So the phone asks the publisher for the page, exactly as it does when the
 * page is opened, and keeps what came back on this phone. Phoebe's server is
 * not involved: it neither fetches, holds nor hands out anyone's pages. Nothing
 * is taken out and nothing is restyled; the only change is that the page's own
 * stylesheets are written into it, since offline they could not be fetched.
 *
 * And it is a FALLBACK. The live page always opens when it can be reached; the
 * native reader shows this copy only when it can't (BibleWebViewController
 * showSavedCopy, ReaderActivity showSavedCopy).
 */
import { PAGES, storeGet, storePut, storeKeys, storeDelete, storePrune } from "@/lib/offlineStore";
import { boundedFetch } from "@/lib/boundedFetch";

export type SavedPage = {
  /** The page's own URL — the base the reader loads it against. */
  url: string;
  html: string;
  savedAt: number;
  /** Which saver wrote it — see SAVE_VERSION. */
  sv?: number;
};

/**
 * THE SAVER THAT WROTE THE PAGE. v1 saved the HTML alone, v2 came through our
 * server, v3 (2026-12-22) is the phone's own fetch. An older page answers FALSE
 * to "is this saved?", so the daily walk replaces it.
 */
const SAVE_VERSION = 3;

/**
 * A month, no longer: the walk saves READER_WINDOW_DAYS (28) ahead, so a copy
 * has to last that long to be there on its day, and is swept once its reading
 * has passed (prunePagesExcept).
 */
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** The publishers whose pages are kept for offline. A redirect of ours
 *  (withphoebe.app/api/…/today) is not one, and opens live. */
const SAVED_PUBLISHERS = ["oremus.org", "ssje.org", "henrinouwen.org", "forwardmovement.org", "sojo.net"];
function publisherOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return null;
    const h = u.hostname.toLowerCase();
    return SAVED_PUBLISHERS.find((d) => h === d || h.endsWith(`.${d}`)) ?? null;
  } catch { return null; }
}

/**
 * AN ERROR PAGE IS NOT A SAVED READING (2026-12-19). oremus lost its database
 * one evening and answered every passage with a few hundred bytes saying
 * "failed to connect to database", under a 200. So a page has to look like a
 * reading to count: not a few hundred bytes, not an oremus passage with no
 * passage in it, and not an empty shell that needs the network to fill itself
 * in (Forward Day by Day's is 3.7 KB of page around 44 characters of words).
 * One that fails reads as UNSAVED, and the daily walk tries again.
 */
function looksLikeReading(url: string, html: string): boolean {
  if (html.length < 2048) return false;
  try {
    const u = new URL(url);
    if (/(^|\.)oremus\.org$/i.test(u.hostname) && u.searchParams.has("passage")) {
      return /class\s*=\s*["'][^"']*\bbibletext\b/i.test(html);
    }
  } catch { /* not a URL: judge by its words alone */ }
  const words = html
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  return words.length > 400;
}

/** The exact shape the native reader asks for. Null when nothing is saved. */
export async function getSavedPage(url: string | null | undefined): Promise<SavedPage | null> {
  if (!url) return null;
  const page = await storeGet<SavedPage>(PAGES, url);
  return page && typeof page.html === "string" && looksLikeReading(url, page.html) ? page : null;
}

/** Is a CURRENT page here? One from an older saver answers false, so the walk
 *  replaces it. */
export async function hasSavedPage(url: string): Promise<boolean> {
  const page = await getSavedPage(url);
  return !!page && (page.sv ?? 1) >= SAVE_VERSION;
}

/**
 * A DAILY PAGE WHOSE URL NEVER CHANGES — a newsletter.
 *
 * The scripture pages are keyed by passage, so a saved copy is good for as
 * long as it is kept. A newsletter is the opposite: CAC, the Dean's
 * Commentary, Forward Day by Day and the rest all live at ONE address whose
 * contents change overnight. Keyed by URL like everything else, yesterday's
 * copy would be served as today's — which is exactly the bug the two VTS
 * caches produced in September, in a different place.
 *
 * So these two ask a different question: is the saved copy from TODAY. The
 * saver already records savedAt; nothing else had needed to read it.
 */
export async function getSavedPageToday(url: string | null | undefined): Promise<SavedPage | null> {
  const page = await getSavedPage(url);
  if (!page) return null;
  const savedYmd = new Date(page.savedAt).toLocaleDateString("en-CA");
  return savedYmd === new Date().toLocaleDateString("en-CA") ? page : null;
}

/**
 * Save today's copy, replacing yesterday's.
 *
 * cachePage returns early when ANY current page is stored, which is right for
 * a passage and wrong here — it would keep yesterday's newsletter forever. So
 * this clears the entry first and lets the saver run.
 */
export async function cachePageForToday(url: string): Promise<boolean> {
  if (!url) return false;
  if (await getSavedPageToday(url)) return true;
  try { await storeDelete(PAGES, url); } catch { /* nothing stored */ }
  return cachePage(url);
}

/** Asked for as the page itself would be: this phone's own browser name. */
const asBrowser = (): RequestInit => ({ headers: { "User-Agent": navigator.userAgent } });

/**
 * Write the publisher's own stylesheets into the page, in place, so the
 * cascade keeps its order. Null when one couldn't be had: a page missing its
 * looks is not kept, and the walk tries again. A stylesheet from somebody else
 * (a font service) stays a link; the page reads fine without it.
 */
async function withOwnStyles(html: string, pageUrl: string, publisher: string): Promise<string | null> {
  const tags = (html.match(/<link\b[^>]*>/gi) ?? []).filter((t) => /rel\s*=\s*["']?stylesheet/i.test(t));
  const sheets = await Promise.all(tags.map(async (tag) => {
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1]?.replace(/&(amp|#0?38);/gi, "&");
    if (!href) return { tag };
    let url: string;
    try { url = new URL(href, pageUrl).toString(); } catch { return { tag }; }
    if (publisherOf(url) !== publisher) return { tag };
    try {
      const res = await boundedFetch(url, asBrowser(), 15_000);
      return { tag, css: res.ok ? await res.text() : null };
    } catch { return { tag, css: null }; }
  }));
  let out = html;
  for (const { tag, css } of sheets) {
    if (css === undefined) continue;
    if (css === null) return null;
    const media = tag.match(/media\s*=\s*["']([^"']+)["']/i)?.[1];
    // A FUNCTION, not a string: `$&` and `$'` inside a stylesheet are
    // substitution patterns to String.replace and would corrupt it.
    out = out.replace(tag, () => `<style${media ? ` media="${media}"` : ""}>\n${css}\n</style>`);
  }
  return out;
}

/**
 * Fetch one page from its publisher and keep it. Best-effort; false when it
 * could not be saved. Native only (the walk that calls it is): there the
 * native HTTP bridge can read a publisher's page, which a web page may not.
 */
export async function cachePage(url: string): Promise<boolean> {
  const publisher = publisherOf(url);
  if (!publisher) return false;
  if (await hasSavedPage(url)) return true;
  try {
    const res = await boundedFetch(url, asBrowser(), 20_000);
    if (!res.ok) return false;
    const page = await res.text();
    if (page.length > 3 * 1024 * 1024 || !looksLikeReading(url, page)) return false;
    const html = await withOwnStyles(page, url, publisher);
    if (!html) return false;
    return storePut<SavedPage>(PAGES, url, { url, html, savedAt: Date.now(), sv: SAVE_VERSION });
  } catch { return false; }
}

/** Keep only the pages the coming weeks need. */
export async function prunePagesExcept(keep: Set<string>): Promise<void> {
  for (const key of await storeKeys(PAGES)) {
    if (!keep.has(key)) await storeDelete(PAGES, key);
  }
}

export function prunePages(): Promise<void> {
  return storePrune(PAGES, MAX_AGE_MS);
}
