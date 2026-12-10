/**
 * THE COMING SUNDAY'S BIBLE STUDY — THE LINK, NOT THE TEXT.
 *
 * The Episcopal Church publishes one study a week at
 * episcopalchurch.org/bible_study, written for a parish group to work through
 * aloud in timed movements. Phoebe offers three of its movements on This
 * Sunday:
 *
 *   BIG PICTURE | <15 MINS
 *   DEEPER MEANING | <15 MINS
 *   INVITATION | <10 MINS
 *
 * — the three the owner named on 2026-12-09, in the page's own words.
 *
 * NOTHING OF THE STUDY IS COPIED INTO PHOEBE (owner, same day: "dont copy the
 * text into phoebe"). An earlier build parsed every section and re-rendered
 * it in an in-app reader; it does not any more, and the parsing that is left
 * reads structure only — which markers the page carries and how many minutes
 * each claims — so a card can be honest about what it opens.
 *
 * THE TAIZÉ MODEL (owner: "do the taize prayer model … where it is displaying
 * a part of that page as a reader"): a card hands the publisher's own URL to
 * Phoebe's reader, with a text fragment that lands the reader on that
 * section. The words stay on their page; what Phoebe adds is the place to
 * start.
 */

import { ecFetchText, articleBody, blocks, oneLine, feedItems, TtlCache } from "./ecPage";
import { logger } from "./logger";

const FEED = "https://www.episcopalchurch.org/bible_study/feed/";
const INDEX = "https://www.episcopalchurch.org/bible_study/";

/** The three movements, in the order the page prints them. */
export type StudyPartKey = "big" | "deeper" | "invitation";
export type StudyPart = {
  key: StudyPartKey;
  /** What the card says — the page's own marker, in title case. */
  title: string;
  minutes: number | null;
  /**
   * The marker's exact words, for the `#:~:text=` fragment that lands the
   * reader on it. A browser that doesn't do text fragments opens the page at
   * the top, which is where it would have opened anyway.
   */
  anchor: string;
};
export type BibleStudy = {
  /** The Sunday this study was found for, YYYY-MM-DD. */
  sundayDate: string;
  /** "Bible Study: Advent 3 (B) – Dec. 13, 2026" */
  title: string;
  url: string;
  parts: StudyPart[];
  /**
   * The passage the study is on — "Luke 1:26-38", read from under its THE
   * WORD marker. A citation, not text: the study week shows the passage in
   * Phoebe's reader before the study (owner, 2026-12-10: "just like how lectio
   * divina brings together the reader of the passage with in phoebe slides").
   */
  wordRef: string | null;
};

/* Six hours: a study is published weeks ahead and never edited after. */
const cache = new TtlCache<BibleStudy>(6 * 60 * 60 * 1000);

/**
 * The slug of every study ends in its Sunday — `…-dec-13-2026`.
 *
 * Matched on the SLUG rather than the title because the title's month is AP
 * style ("Dec.", "Sept.", but "March") while the slug is plain lowercase, and
 * because a title is copy an editor can reword where a permalink is not. Both
 * three-letter and spelled-out months are accepted: the site has used
 * "sept-21" and "sep-21" in different years.
 */
function slugDateCandidates(ymd: string): string[] {
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return [];
  const names: Record<number, string[]> = {
    1: ["jan", "january"], 2: ["feb", "february"], 3: ["mar", "march"], 4: ["apr", "april"],
    5: ["may"], 6: ["jun", "june"], 7: ["jul", "july"], 8: ["aug", "august"],
    9: ["sep", "sept", "september"], 10: ["oct", "october"], 11: ["nov", "november"], 12: ["dec", "december"],
  };
  return (names[m] ?? []).map((mon) => `-${mon}-${d}-${y}`);
}

/** The study for a Sunday, from the feed; null when the feed hasn't it yet. */
async function findStudyUrl(ymd: string): Promise<{ title: string; url: string } | null> {
  const wanted = slugDateCandidates(ymd);
  if (wanted.length === 0) return null;
  const match = (items: { title: string; url: string }[]) =>
    items.find((it) => {
      const slug = it.url.toLowerCase().replace(/\/+$/, "");
      return wanted.some((w) => slug.endsWith(w));
    }) ?? null;

  const items = feedItems(await ecFetchText(FEED));
  const hit = match(items);
  if (hit) return { title: hit.title, url: hit.url };

  /**
   * THE FEED HOLDS TEN. That is about two months, which covers the coming
   * Sunday every normal week — but the feed is also the only list that is
   * cheap, so when it misses we look at the index page before giving up. A
   * Sunday whose study simply hasn't been written yet returns null, and the
   * cards stand down rather than showing the wrong week's study.
   */
  try {
    const html = await ecFetchText(INDEX);
    const links = [...html.matchAll(/href="(https:\/\/www\.episcopalchurch\.org\/bible_study\/[^"]+)"/gi)]
      .map((m) => ({ title: "", url: m[1]! }));
    const second = match(links);
    if (second) {
      // The feed is where titles come from; the index gives only the link.
      return { title: "", url: second.url };
    }
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[bible-study] index lookup failed");
  }
  return null;
}

/** `THE WORD | <10 MINS` → its name and its minutes. */
function markerOf(text: string): { label: string; minutes: number | null } | null {
  const m = /^([A-Z][A-Z’' &/-]{2,40})\|\s*(?:<\s*(\d{1,3})\s*MINS?)?\s*$/.exec(text.trim());
  if (!m) return null;
  const label = m[1]!.trim().replace(/\s+/g, " ");
  return { label, minutes: m[2] ? Number(m[2]) : null };
}

/**
 * The three the owner asked for, and what they are called on the page.
 *
 * Minutes are read off the page when it says them and fall back to these,
 * which are what the studies have printed all year.
 */
const WANTED: Array<{ key: StudyPartKey; marker: string; title: string; minutes: number }> = [
  { key: "big", marker: "BIG PICTURE", title: "Big Picture", minutes: 15 },
  { key: "deeper", marker: "DEEPER MEANING", title: "Deeper Meaning", minutes: 15 },
  { key: "invitation", marker: "INVITATION", title: "Invitation", minutes: 10 },
];

/**
 * STRUCTURE ONLY: which of the three markers this study carries, and the
 * minutes each claims. No section text is read, kept or returned.
 */
export function parseStudy(html: string, title: string, url: string, sundayDate: string): BibleStudy | null {
  const body = articleBody(html);
  if (!body) return null;

  const found = new Map<string, number | null>();
  let inWord = false;
  let wordRef: string | null = null;
  for (const b of blocks(body)) {
    if (b.tag !== "p") continue;
    const line = oneLine(b.inner);
    const marker = markerOf(line);
    if (marker) { found.set(marker.label, marker.minutes); inWord = marker.label === "THE WORD"; continue; }
    // The first line under THE WORD that is only a citation: "Luke 1:26-38",
    // "1 Samuel 3:1-10", "Isaiah 40:1-11; 42:1".
    if (inWord && !wordRef && /^(?:[1-3]\s)?[A-Z][A-Za-z]+(?:\s(?:of\s)?[A-Z][a-z]+)?\.?\s+\d+:\d+[\d:,;\s–-]*[a-z]?$/.test(line)) {
      wordRef = line.replace(/–/g, "-").trim();
    }
  }
  if (found.size === 0) return null;

  const parts: StudyPart[] = WANTED
    .filter((w) => found.has(w.marker))
    .map((w) => ({
      key: w.key,
      title: w.title,
      minutes: found.get(w.marker) ?? w.minutes,
      anchor: w.marker,
    }));

  if (parts.length === 0) return null;
  return { sundayDate, title, url, parts, wordRef };
}

/**
 * The study for a Sunday. Null when there isn't one yet — the caller shows
 * nothing rather than last week's.
 */
export async function bibleStudyFor(sundayDate: string): Promise<BibleStudy | null> {
  return bibleStudyForInner(sundayDate);
}

/**
 * THE THREE MOVEMENTS' TEXT, FOR WRITING QUIZ QUESTIONS ONLY (lib/studyQuiz).
 *
 * Read from the page, handed to the model in memory, and dropped. Nothing
 * here is stored or sent to a client: the quiz is written in Phoebe's own
 * words (owner, 2026-12-10: "dont use any of their language in the quiz"),
 * and lib/studyQuiz rejects any question that repeats a run of their words.
 */
export async function bibleStudyTextsFor(sundayDate: string): Promise<
  { title: string; url: string; texts: Record<StudyPartKey, string> } | null
> {
  const found = await findStudyUrl(sundayDate);
  if (!found) return null;
  const html = await ecFetchText(found.url, 15_000);
  const body = articleBody(html);
  if (!body) return null;
  const title = found.title || oneLine(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "")
    .replace(/\s*[–-]\s*The Episcopal Church\s*$/i, "");
  const byMarker = new Map(WANTED.map((w) => [w.marker, w.key] as const));
  const texts: Record<StudyPartKey, string> = { big: "", deeper: "", invitation: "" };
  let current: StudyPartKey | null = null;
  for (const b of blocks(body)) {
    const line = oneLine(b.inner);
    const marker = b.tag === "p" ? markerOf(line) : null;
    if (marker) { current = byMarker.get(marker.label) ?? null; continue; }
    if (current && line) texts[current] += (texts[current] ? "\n\n" : "") + line;
  }
  if (!texts.big && !texts.deeper && !texts.invitation) return null;
  return { title, url: found.url, texts };
}

async function bibleStudyForInner(sundayDate: string): Promise<BibleStudy | null> {
  const hit = cache.get(sundayDate);
  if (hit) return hit;
  try {
    const found = await findStudyUrl(sundayDate);
    if (!found) return cache.stale(sundayDate);
    const html = await ecFetchText(found.url, 15_000);
    const pageTitle = found.title || oneLine(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "")
      .replace(/\s*[–-]\s*The Episcopal Church\s*$/i, "");
    const study = parseStudy(html, pageTitle, found.url, sundayDate);
    if (!study) return cache.stale(sundayDate);
    cache.set(sundayDate, study);
    return study;
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err), sundayDate }, "[bible-study] fetch failed");
    return cache.stale(sundayDate);
  }
}
