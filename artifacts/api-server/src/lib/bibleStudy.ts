/**
 * THE COMING SUNDAY'S BIBLE STUDY, in three readable parts.
 *
 * Owner, 2026-12-09, with the Advent 3 study in hand: "maybe on this sunday
 * have a reader for the three different sections. Have a section that says
 * study, and then three cards, one that displays each section in a reader."
 *
 * The Episcopal Church publishes one study a week at
 * episcopalchurch.org/bible_study — written for a parish group to work through
 * aloud, in timed movements, and offered on the page as a Word and a PDF
 * download. Its own markers are:
 *
 *   THE WORD | <10 MINS      the passage, read aloud
 *   KEY TERMS |              a word or two worth knowing
 *   CONTEXT |                where the passage sits
 *   BIG PICTURE | <15 MINS   what it is about, with questions
 *   DEEPER MEANING | <15 MINS what it turns on, with questions
 *   INVITATION | <10 MINS    what it asks of you, with questions
 *   CLOSING PRAYER | <5 MINS a collect, and a verse
 *   ABOUT THE AUTHOR |       who wrote it
 *
 * THREE CARDS, EIGHT MARKERS. The three the owner asked for are groupings of
 * the page's own sections, not a re-cut of the text: THE WORD takes the
 * passage and the two notes that serve it, THE STUDY takes the two commentary
 * movements, THE INVITATION takes what it asks and the prayer it closes with.
 * Nothing is dropped and nothing is summarised — a marker this file doesn't
 * know is appended to the part in progress, so a study that invents a section
 * still shows all of itself.
 *
 * The author's note is pulled out as attribution rather than left as a section
 * of the study, because it is about the writer and not the scripture.
 */

import { ecFetchText, articleBody, blocks, readerText, oneLine, feedItems, TtlCache } from "./ecPage";
import { logger } from "./logger";

const FEED = "https://www.episcopalchurch.org/bible_study/feed/";
const INDEX = "https://www.episcopalchurch.org/bible_study/";

export type StudySection = { label: string; minutes: number | null; text: string };
export type StudyPartKey = "word" | "study" | "invitation";
export type StudyPart = {
  key: StudyPartKey;
  /** What the card says. */
  title: string;
  /** What the card says underneath — the page's own section names. */
  blurb: string;
  minutes: number | null;
  sections: StudySection[];
};
export type BibleStudy = {
  /** The Sunday this study was found for, YYYY-MM-DD. */
  sundayDate: string;
  /** "Bible Study: Advent 3 (B) – Dec. 13, 2026" */
  title: string;
  url: string;
  /** The RCL line at the head of the study. */
  readings: string | null;
  author: string | null;
  parts: StudyPart[];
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

/** Title Case for a marker the page shouts: "DEEPER MEANING" → "Deeper Meaning". */
function titleCase(label: string): string {
  return label.toLowerCase().replace(/(^|\s|\/)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
}

const PART_OF: Record<string, StudyPartKey> = {
  "THE WORD": "word", "KEY TERMS": "word", "CONTEXT": "word",
  "BIG PICTURE": "study", "DEEPER MEANING": "study",
  "INVITATION": "invitation", "CLOSING PRAYER": "invitation",
};

const PART_TITLE: Record<StudyPartKey, string> = {
  word: "The Word",
  study: "The study",
  invitation: "The invitation",
};

export function parseStudy(html: string, title: string, url: string, sundayDate: string): BibleStudy | null {
  const body = articleBody(html);
  if (!body) return null;

  const sections: { label: string; minutes: number | null; part: StudyPartKey; chunks: string[] }[] = [];
  let author: string | null = null;
  let readings: string | null = null;
  /** Where an unrecognised marker's text goes — the part already in progress. */
  let current: StudyPartKey = "word";
  let sink: string[] | null = null;
  let intoAuthor = false;

  for (const b of blocks(body)) {
    const flat = oneLine(b.inner);
    const marker = b.tag === "p" ? markerOf(flat) : null;
    if (marker) {
      intoAuthor = /AUTHOR/.test(marker.label);
      if (intoAuthor) { sink = null; continue; }
      current = PART_OF[marker.label] ?? current;
      const section = { label: titleCase(marker.label), minutes: marker.minutes, part: current, chunks: [] as string[] };
      sections.push(section);
      sink = section.chunks;
      continue;
    }
    const text = readerText(b.inner);
    if (!text) continue;
    if (intoAuthor) { author = author ? `${author}\n\n${text}` : text; continue; }
    if (sink) { sink.push(text); continue; }
    /**
     * BEFORE THE FIRST MARKER sits the RCL line — the four appointed readings,
     * linked to the lectionary. It is the one thing on the page that is not
     * part of a section, and it belongs on the cards rather than inside one.
     * The study's own H1 repeats the page title; skip that.
     */
    if (!readings && /\d/.test(text) && text.length < 300 && !text.startsWith(title.slice(0, 12))) {
      readings = text.replace(/^\[RCL\]\s*/i, "").trim();
    }
  }

  const parts: StudyPart[] = (["word", "study", "invitation"] as StudyPartKey[])
    .map((key) => {
      const mine = sections.filter((s) => s.part === key && s.chunks.join("").trim());
      const minutes = mine.reduce((sum, s) => sum + (s.minutes ?? 0), 0);
      return {
        key,
        title: PART_TITLE[key],
        blurb: mine.map((s) => s.label).join(" · "),
        minutes: minutes > 0 ? minutes : null,
        sections: mine.map((s) => ({ label: s.label, minutes: s.minutes, text: s.chunks.join("\n\n") })),
      };
    })
    .filter((p) => p.sections.length > 0);

  if (parts.length === 0) return null;
  return { sundayDate, title, url, readings, author, parts };
}

/**
 * The study for a Sunday. Null when there isn't one yet — the caller shows
 * nothing rather than last week's.
 */
export async function bibleStudyFor(sundayDate: string): Promise<BibleStudy | null> {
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
