import { Router, type IRouter, type Request, type Response } from "express";

/**
 * GET /api/reader/page?url=… — one reading's PAGE, for the device to keep.
 *
 * Owner (2026-09-06): "no you should not be extracting text, that's a
 * copyright issue … you should have the page downloaded just like how Safari
 * mobile has a read later, then overlay the reader over the saved page, and
 * get the same result."
 *
 * So this is a proxy, not a parser: it returns the publisher's page as sent,
 * and the device keeps it the way a browser keeps a page for reading later.
 * The reader that runs over the live page then runs over the saved one, which
 * is why the offline reading looks identical — it is the same code over the
 * same page.
 *
 * Only the hosts Phoebe's reader already opens, so this cannot be turned into
 * a general-purpose fetcher: the same list BibleWebViewController.
 * isReaderHostName keeps (oremus, SSJE, Nouwen, Forward Movement, Sojourners).
 */
const router: IRouter = Router();

/**
 * SAY WHO IS ASKING.
 *
 * This used to send Safari's own string, so a publisher reading their logs
 * saw an iPhone, not Phoebe. That is the wrong posture for a fetch Phoebe's
 * SERVER makes on a reader's behalf: the people whose pages these are should
 * be able to see us, rate-limit us, or write and ask us to stop. An honest
 * agent with a URL is also what makes a permission conversation possible
 * (the NRSV reaches these pages under oremus's own licence).
 *
 * No e-mail address here on purpose: one in a User-Agent has to be an
 * address somebody actually reads. Add a real one if you want publishers
 * to be able to write, rather than having to find the site first.
 */
const UA = "PhoebeApp/1.0 (+https://withphoebe.app)";
const READER_HOSTS = ["oremus.org", "ssje.org", "henrinouwen.org", "forwardmovement.org", "sojo.net"];
const MAX_BYTES = 3 * 1024 * 1024;
/** Per-asset and total budgets for what gets inlined into the saved page. */
const MAX_ASSET_BYTES = 512 * 1024;
const MAX_INLINE_TOTAL = 1.5 * 1024 * 1024;
const TIMEOUT_MS = 12_000;
const TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE = 400;
/**
 * THE CACHE IS BOUNDED IN BYTES, NOT JUST IN ENTRIES.
 *
 * 400 entries sounds modest until you price one: a saved page is a whole
 * publisher page with its stylesheets and images base64-inlined, up to
 * MAX_BYTES (3 MB) each, and a JS string is UTF-16 — so resident is twice the
 * text. 400 x 3 MB is 2.3 GB of RSS for a cache nobody sized.
 *
 * It is also swept. The TTL above used to be checked only when an entry was
 * READ, and the sole eviction was FIFO at 400 entries, so a page saved once
 * and never asked for again was held for the life of the process. The process
 * ran 41 days without a restart and Railway billed 1.82 GB of resident memory
 * for this service — $18.62 of a $23.86 month. (2026-12-06.)
 *
 * 64 MB holds roughly a hundred typical readings, which is far more than a day
 * of them, and costs about 65 cents a month instead of eighteen dollars.
 */
const MAX_CACHE_BYTES = 64 * 1024 * 1024;
/** What an entry costs in RSS: UTF-16, so two bytes per character. */
const entryBytes = (html: string): number => html.length * 2;

const cache = new Map<string, { at: number; html: string; bytes: number }>();
let cacheBytes = 0;

function dropEntry(key: string): void {
  const e = cache.get(key);
  if (!e) return;
  cacheBytes -= e.bytes;
  cache.delete(key);
}

/** Every entry past its TTL, gone — not only the ones someone happened to ask for. */
function sweepCache(): void {
  const now = Date.now();
  for (const [k, e] of cache) if (now - e.at >= TTL_MS) { cacheBytes -= e.bytes; cache.delete(k); }
}

/**
 * Hourly, and unref'd so an idle server still parks: the whole point is the
 * process that sits untouched for weeks, which is exactly when a sweep that
 * only runs on a request never runs at all.
 */
setInterval(sweepCache, 60 * 60 * 1000).unref();

function allowedHost(host: string): boolean {
  const h = host.toLowerCase();
  return READER_HOSTS.some((d) => h === d || h.endsWith(`.${d}`));
}

/**
 * EVERY REDIRECT HOP IS RE-CHECKED AGAINST THE ALLOWLIST.
 *
 * `allowedHost()` only ever saw the URL we were handed. Node's `fetch`
 * follows redirects itself, so an allowlisted publisher that 302s (or whose
 * DNS/edge is ever compromised) could walk this server's fetch to any
 * address at all — including the metadata service and anything else on the
 * deploy's private network. Following the chain by hand, and validating each
 * hop the same way as hop zero, keeps "the reader only opens these hosts"
 * true for the whole request rather than just its first packet.
 */
// `Response` in this file is Express's, not the global fetch one.
type FetchResponse = Awaited<ReturnType<typeof fetch>>;

async function fetchAllowed(
  url: string,
  init: { headers?: Record<string, string>; signal: AbortSignal },
  maxRedirects = 4,
): Promise<FetchResponse | null> {
  let current = url;
  for (let hop = 0; ; hop++) {
    let u: URL;
    try { u = new URL(current); } catch { return null; }
    if (u.protocol !== "https:" || !allowedHost(u.hostname)) return null;
    const res = await fetch(current, { ...init, redirect: "manual" });
    if (res.status < 300 || res.status >= 400) return res;
    const loc = res.headers.get("location");
    if (!loc || hop >= maxRedirects) return null;
    current = new URL(loc, current).toString();
  }
}

/**
 * INLINE WHAT THE PAGE NEEDS TO LOOK LIKE ITSELF.
 *
 * The reader loads the saved page with its own URL as base, so relative links
 * resolve — but offline nothing can be FETCHED, and oremus's whole appearance
 * (the red masthead, the serif, the checkboxes) lives in four stylesheets it
 * links. Saved without them, "Standard" offline is unstyled HTML, which is
 * exactly what the owner said must not happen: "if I hit Standard I should see
 * the actual oremus page."
 *
 * So the stylesheets — and any small images and scripts — travel INSIDE the
 * saved page. Budgeted, and best-effort per asset: one that can't be fetched
 * simply stays a link, which is no worse than before.
 */
async function inlineAssets(html: string, pageUrl: string, signal: AbortSignal): Promise<{ html: string; missed: number }> {
  let budget = MAX_INLINE_TOTAL;
  const get = async (rawHref: string): Promise<{ text: string; bytes: number; type: string } | null> => {
    if (budget <= 0) return null;
    let target: URL;
    try { target = new URL(rawHref, pageUrl); } catch { return null; }
    if (target.protocol !== "https:" || !allowedHost(target.hostname)) return null;
    try {
      const res = await fetchAllowed(target.toString(), { headers: { "User-Agent": UA }, signal });
      if (!res?.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength === 0 || buf.byteLength > MAX_ASSET_BYTES || buf.byteLength > budget) return null;
      budget -= buf.byteLength;
      return { text: buf.toString("utf8"), bytes: buf.byteLength, type: res.headers.get("content-type")?.split(";")[0] ?? "" };
    } catch { return null; }
  };

  /**
   * HOW MANY ASSETS WE COULD NOT INLINE. A page whose stylesheets timed out
   * still LOOKS like a page: it was cached for a day and every phone that
   * saved that reading in the next 24 hours got a permanently half-styled
   * copy — and "Standard" showing unstyled markup is precisely what the owner
   * called out. The caller refuses to cache a page with misses.
   */
  let missed = 0;

  // Stylesheets → <style>, in place, so the cascade keeps its order.
  const links = Array.from(html.matchAll(/<link\b[^>]*>/gi)).map((m) => m[0]);
  for (const tag of links) {
    if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) continue;
    const href = tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!href) continue;
    const media = tag.match(/media\s*=\s*["']([^"']+)["']/i)?.[1];
    const asset = await get(href);
    if (!asset) { missed++; continue; }
    // A FUNCTION, not a string: `$&`, "$`" and `$'` inside fetched CSS/JS are
    // substitution patterns to String.replace and would corrupt the asset.
    // oremus has no `$` today; the allowlist also carries jQuery-era pages
    // where `$(…)` is on every line.
    html = html.replace(tag, () => `<style${media ? ` media="${media}"` : ""}>\n${asset.text}\n</style>`);
  }

  // Scripts the page loads for itself (oremus's dark-mode toggle lives in one).
  // The closing tag may sit far from the opening one (oremus's overlib script
  // has a newline and a comment between), so match the OPENING tag and swap
  // just that, leaving the </script> where it is.
  const scripts = Array.from(html.matchAll(/<script\b[^>]*\ssrc\s*=\s*["']([^"']+)["'][^>]*>/gi));
  for (const [tag, src] of scripts) {
    const asset = await get(src!);
    if (!asset) { missed++; continue; }
    html = html.replace(tag, () => `<script>\n${asset.text}\n//`);
  }

  // Images, as data URIs — oremus has none today, but SSJE and Nouwen do.
  const imgs = Array.from(html.matchAll(/<img\b[^>]*src\s*=\s*["']([^"']+)["'][^>]*>/gi));
  for (const [tag, src] of imgs) {
    if (!src || src.startsWith("data:")) continue;
    let target: URL;
    try { target = new URL(src, pageUrl); } catch { continue; }
    if (target.protocol !== "https:" || !allowedHost(target.hostname)) continue;
    if (budget <= 0) break;
    try {
      const res = await fetchAllowed(target.toString(), { headers: { "User-Agent": UA }, signal });
      if (!res?.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.byteLength === 0 || buf.byteLength > MAX_ASSET_BYTES || buf.byteLength > budget) continue;
      budget -= buf.byteLength;
      const type = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
      html = html.replace(tag, tag.replace(src, `data:${type};base64,${buf.toString("base64")}`));
    } catch { /* leave the link */ }
  }
  return { html, missed };
}

/**
 * AN ERROR PAGE IS NOT A READING (2026-12-19).
 *
 * oremus lost its database for a while that evening and answered every
 * passage with a 228-byte page reading "failed to connect to database" —
 * under a 200. `upstream.ok` let it through, it had no stylesheets to miss,
 * so it would have been cached here for a day, sent with a day's
 * Cache-Control, and kept on any phone that saved that reading: the
 * scripture slide showing a database error long after oremus came back.
 *
 * So a page has to look like what it claims to be before it is passed on:
 * an oremus passage must carry its passage (`bibletext`, the block the
 * reader styles), and no reading from any host is a few hundred bytes.
 */
function looksLikeReading(url: URL, html: string): boolean {
  if (html.length < 2048) return false;
  if (/(^|\.)oremus\.org$/i.test(url.hostname) && url.searchParams.has("passage")) {
    return /class\s*=\s*["'][^"']*\bbibletext\b/i.test(html);
  }
  return true;
}

router.get("/reader/page", async (req: Request, res: Response): Promise<void> => {
  const raw = String(req.query["url"] ?? "").trim();
  let target: URL;
  try { target = new URL(raw); } catch { res.status(400).json({ error: "A page URL is needed." }); return; }
  if (target.protocol !== "https:" || !allowedHost(target.hostname)) {
    res.status(400).json({ error: "That page isn't one Phoebe's reader opens." });
    return;
  }
  const key = target.toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at >= TTL_MS) dropEntry(key);
  else if (hit) {
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.json({ url: key, html: hit.html });
    return;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const upstream = await fetchAllowed(key, { headers: { "User-Agent": UA, Accept: "text/html" }, signal: controller.signal });
    if (!upstream?.ok) { res.status(502).json({ error: "That page could not be read right now." }); return; }
    const page = await upstream.text();
    // An error page under a 200: not cached, not sent, so nothing keeps it.
    if (!looksLikeReading(target, page)) {
      res.setHeader("Cache-Control", "no-store");
      res.status(502).json({ error: "That page could not be read right now." });
      return;
    }
    const { html, missed } = await inlineAssets(page, key, controller.signal);
    // A page, not a download: anything this large is not a reading.
    if (!html || html.length > MAX_BYTES) { res.status(502).json({ error: "That page could not be read right now." }); return; }
    /**
     * A HALF-INLINED PAGE IS NOT SAVED — not here for a day, and not on the
     * phone. One slow moment mid-inline used to be baked into the day cache
     * and handed to every device that saved that reading, permanently
     * half-styled, and nothing on either side ever checked. `partial` tells
     * the client not to store it; the page is still returned, because a
     * reader who is on the network right now can perfectly well read it.
     */
    if (missed === 0) {
      sweepCache();
      const bytes = entryBytes(html);
      // One reading must never be able to evict the whole cache for itself.
      if (bytes <= MAX_CACHE_BYTES) {
        dropEntry(key);
        // Oldest first, until this one fits on both counts.
        while (cache.size >= MAX_CACHE || cacheBytes + bytes > MAX_CACHE_BYTES) {
          const oldest = cache.keys().next().value as string | undefined;
          if (oldest === undefined) break;
          dropEntry(oldest);
        }
        cache.set(key, { at: Date.now(), html, bytes });
        cacheBytes += bytes;
      }
      res.setHeader("Cache-Control", "public, max-age=86400");
    } else {
      res.setHeader("Cache-Control", "no-store");
    }
    res.json({ url: key, html, ...(missed > 0 ? { partial: true } : {}) });
  } catch {
    if (hit) { res.setHeader("Cache-Control", "public, max-age=300"); res.json({ url: key, html: hit.html }); return; }
    res.status(502).json({ error: "That page could not be read right now." });
  } finally {
    clearTimeout(timeout);
  }
});

export default router;
