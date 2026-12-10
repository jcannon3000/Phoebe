/**
 * Reading a page on episcopalchurch.org into text Phoebe can set in a reader.
 *
 * Shared by lib/bibleStudy.ts (the coming Sunday's Bible study) and
 * lib/publicWitness.ts (the weekly Public Policy and Witness prayers). Both
 * are WordPress pages on the same site, so they share a fetcher, a block-level
 * text pass and a cache.
 *
 * WHY SERVER-SIDE AND NOT A LINK. The owner asked for these as readers inside
 * the app, section by section — which means the text has to be parsed
 * somewhere, and the only place with a stable clock and one cache is here.
 * This is the opposite decision from thevcs.org (routes/vcs.ts), which is
 * link-only: that site refuses server-side requests AND its commentary is
 * licensed writing we were told not to extract. These two pages are The
 * Episcopal Church's own, published for parish use and offered as Word and
 * PDF downloads on the page itself.
 *
 * NOTHING IS STORED. No table, no file in the repo — a TTL cache in memory,
 * re-read from the publisher on expiry, and every reader carries a link to
 * the original. If the church takes a page down, Phoebe stops showing it
 * within the hour rather than keeping a copy it has no business keeping.
 */

const UA = "PhoebeBot/1.0 (+https://withphoebe.app)";

export async function ecFetchText(url: string, timeoutMs = 12_000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

/** HTML entities, including the numeric ones WordPress emits for smart quotes. */
export function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, " ")
    .replace(/&#8217;|&rsquo;/gi, "’").replace(/&#8216;|&lsquo;/gi, "‘")
    .replace(/&#8220;|&ldquo;/gi, "“").replace(/&#8221;|&rdquo;/gi, "”")
    .replace(/&#8212;|&mdash;/gi, "—").replace(/&#8211;|&ndash;/gi, "–")
    .replace(/&#8230;|&hellip;/gi, "…")
    .replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    // LAST, for the reason inboundEmailParse spells out: decode it first and
    // "&amp;lt;" becomes "<" — the same escape one level deeper.
    .replace(/&amp;/gi, "&");
}

/**
 * A block of WordPress markup as READER TEXT.
 *
 * Keeps the three things that carry meaning in these pages and drops
 * everything else: a blank line between paragraphs, the single line breaks
 * inside a poem or a verse (`<br>` — the Isaiah passages are set that way),
 * and a bullet for each list item, because the studies ask their questions as
 * lists and a run-together paragraph of questions reads as prose.
 *
 * Tags are stripped AFTER entities are decoded, then once more, so an escaped
 * tag in the source can't become live markup in the output — the client sets
 * this as text, but the next surface to render a string as HTML shouldn't
 * inherit a hole.
 */
export function readerText(html: string): string {
  let s = html
    .replace(/<(script|style|noscript|svg|form)[\s\S]*?<\/\1>/gi, " ")
    // Figures and embeds are the PDF viewer and the share bar, never content.
    .replace(/<(figure|object|iframe)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|ul|ol)>/gi, "\n\n");
  s = decodeEntities(s.replace(/<[^>]+>/g, ""));
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t ]+/g, " ")
    .split("\n").map((line) => line.trim()).join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** The same, for a heading or a title: one line, no structure. */
export function oneLine(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

/**
 * The article's own content, between the theme's wrapper and the end of the
 * article. Both page types are checked because the site uses two templates:
 * `entry-content-wrap` for a Bible study, `news-article-body` for a post.
 */
export function articleBody(html: string): string | null {
  for (const re of [
    /<div[^>]*class="[^"]*entry-content-wrap[^"]*"[^>]*>/i,
    /<div[^>]*class="[^"]*news-article-body[^"]*"[^>]*>/i,
    /<div[^>]*class="[^"]*entry-content[^"]*"[^>]*>/i,
  ]) {
    const m = re.exec(html);
    if (!m) continue;
    const after = html.slice(m.index + m[0].length);
    const end = after.indexOf("</article>");
    return end > 0 ? after.slice(0, end) : after;
  }
  return null;
}

/** The paragraph-level blocks of an article body, in order, as raw HTML. */
export function blocks(body: string): { tag: string; inner: string }[] {
  const out: { tag: string; inner: string }[] = [];
  const re = /<(p|ul|ol|h[1-6]|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) out.push({ tag: m[1]!.toLowerCase(), inner: m[2]! });
  return out;
}

/** A paragraph that is ENTIRELY bold — how this site marks a prayer's name. */
/**
 * Is this paragraph nothing but bold text?
 *
 * On The Episcopal Church's prayer posts that is what a prayer's NAME looks
 * like, and the test has to survive two house styles: the current one writes
 * `<strong>For the Sick</strong>`, while posts from March to July 2025 wrote
 * `<em><strong>For the Sick</strong>&nbsp;</em>` — bold inside italic, with
 * the trailing space inside the wrapper. A strict reading of the newer style
 * silently lost eight weeks of prayers, so the italic/span wrappers and any
 * padding around them are peeled off first.
 */
export function isBoldOnly(inner: string): boolean {
  let s = inner.trim();
  for (let i = 0; i < 3; i += 1) {
    const peeled = s.replace(/^(\s|&nbsp;)*<(em|i|span)(\s[^>]*)?>([\s\S]*)<\/\2>(\s|&nbsp;)*$/i, "$4").trim();
    if (peeled === s) break;
    s = peeled;
  }
  return /^(\s|&nbsp;)*<(strong|b)>[\s\S]*<\/(strong|b)>(\s|&nbsp;)*$/i.test(s);
}

/** A tiny TTL cache. One entry per URL; a stale answer beats an empty page. */
export class TtlCache<T> {
  private readonly map = new Map<string, { at: number; value: T }>();
  constructor(private readonly ttlMs: number) {}
  get(key: string): T | null {
    const hit = this.map.get(key);
    if (!hit) return null;
    return Date.now() - hit.at < this.ttlMs ? hit.value : null;
  }
  /** The last value whatever its age — what a failed re-fetch falls back to. */
  stale(key: string): T | null {
    return this.map.get(key)?.value ?? null;
  }
  set(key: string, value: T): void {
    this.map.set(key, { at: Date.now(), value });
    // Bounded: these caches hold one entry per week, and a process that runs
    // for a year would otherwise keep every one of them.
    if (this.map.size > 64) {
      const oldest = [...this.map.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) this.map.delete(oldest[0]);
    }
  }
}

/** RSS `<item>`s as title + link + date, for either of this site's feeds. */
export function feedItems(xml: string): { title: string; url: string; published: string | null }[] {
  const out: { title: string; url: string; published: string | null }[] = [];
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const item = m[1] ?? "";
    const pick = (name: string) => {
      const r = new RegExp(`<${name}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`).exec(item);
      return r?.[1]?.trim() ?? "";
    };
    const url = pick("link");
    const title = oneLine(pick("title"));
    if (!url || !title) continue;
    const pub = pick("pubDate");
    const d = pub ? new Date(pub) : null;
    out.push({ title, url, published: d && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null });
  }
  return out;
}
