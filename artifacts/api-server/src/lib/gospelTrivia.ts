/**
 * DAILY GOSPEL TRIVIA — a bonus quiz on the day's Gospel (owner, 2026-12-20:
 * "a bonus, an additional quiz that was daily gospel trivia, which takes the
 * daily gospel from the offices, and on Sundays it's the Sunday reading, and
 * you do 2 questions that are … more informational questions, not subjective
 * interpretation questions, and 2 that are fill in the blank questions … 2
 * points first time, 1 point second time, and 2 additional points for a
 * perfect score the first time … Maybe it's one of them for 3 points. One of
 * them is have the fill in the blanks 2 or 3 blanks. And there's a word
 * bank").
 *
 * THE GOSPEL. A weekday's is the Daily Office's (the 1979 lectionary the
 * offices themselves read, whichever lesson of the day is a Gospel); a
 * Sunday's is the Sunday Eucharist's (the bundled RCL table, which is what
 * This Sunday serves), falling back to the office's past the table's end.
 *
 * THE TEXT IS THE ONE THEY READ (owner's pick, 2026-12-20: "oremus NRSV"). The
 * Gospel opens on oremus, so the questions are written from that same page,
 * fetched here in memory and never stored. A fill-in-the-blank quotes the
 * Gospel, and a quote that isn't word for word in the page is thrown out: the
 * words around each blank are cut from the page itself, so the sentence on the
 * screen is exactly the one on oremus, British spellings and all ("favour").
 * Only the questions are stored, each quoting a sentence at most.
 *
 * FOUR QUESTIONS, in this order: a factual choice, a one-blank fill-in, a
 * second factual choice, and a two-or-three-blank fill-in from a word bank.
 * Scored in lib/studyScores (recordGospelTrivia): 2 / 1 each, the
 * several-blank one 3 / 1, and 2 more for all four right the first time.
 *
 * ONE AI CALL A DAY, by the server's own clock (startGospelTriviaScheduler),
 * plus a nudge when the day's is asked for and not written yet — never more
 * than a handful of tries a day, however often it's asked.
 */
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { askOpenAi } from "../routes/routine-interview";
import { cleanQuestion, usesShould, STUDY_QUIZ_MODEL, type QuizQuestion } from "./studyQuiz";
import { getOfficeDay } from "./liturgicalCalendar";
import { getLectionaryReadings, readingIsGospel } from "./lectionary";
import { RCL_SUNDAYS } from "../data/rclSundays";
import { bibleUrl } from "./bibleGatewayUrl";
import { logger } from "./logger";

/** The several-blank question: the quote in pieces, a blank between each. */
export type BlanksQuestion = { type: "blanks"; parts: string[]; answers: string[]; bank: string[]; explain: string };
export type GospelQuestion = QuizQuestion | BlanksQuestion;
export type GospelTrivia = { day: string; reference: string; url: string; questions: GospelQuestion[] };

export const GOSPEL_STEP_PREFIX = "gospel-";
export const gospelStepKey = (day: string): string => `${GOSPEL_STEP_PREFIX}${day}`;

const YMD = /^\d{4}-\d{2}-\d{2}$/;

/** Today in New York, the clock the Daily Quizzes keep. */
export function nyToday(now = new Date()): string {
  return now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}
export function addDay(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + n)).toISOString().slice(0, 10);
}

// ─── the day's Gospel ────────────────────────────────────────────────────────

/** The day's Gospel reference: Sunday's Eucharist on a Sunday, else the office's. */
export function gospelRefFor(day: string): string | null {
  if (!YMD.test(day)) return null;
  // Local noon: the calendar's getters read local fields (routes/office.ts).
  const date = new Date(`${day}T12:00:00`);
  if (date.getDay() === 0) {
    const sunday = RCL_SUNDAYS[day]?.gospel;
    if (sunday) return sunday;
  }
  const officeDay = getOfficeDay(date);
  const morning = getLectionaryReadings(officeDay, "morning");
  const evening = getLectionaryReadings(officeDay, "evening");
  for (const r of [morning.lesson3, morning.lesson2, morning.lesson1, evening.lesson3, evening.lesson2]) {
    if (r && readingIsGospel(r)) return r.trim();
  }
  return null;
}

// ─── the page they read ──────────────────────────────────────────────────────

const CP1252: Record<number, string> = { 133: "…", 145: "‘", 146: "’", 147: "“", 148: "”", 150: "–", 151: "—" };
const NAMED: Record<string, string> = { "&nbsp;": " ", "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": "\"", "&apos;": "'" };
function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n: string) => CP1252[Number(n)] ?? String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&[a-z]+;/gi, (m) => NAMED[m.toLowerCase()] ?? " ");
}

export type Verse = { n: string; text: string };

/**
 * The verses of an oremus page, in order, as read: headings and footnote marks
 * out, verse numbers kept apart from the words. A chapter's first verse is
 * marked with the chapter's number ("6" for 6:1). Null when the page has no
 * passage (an error page answers 200 too: lib/pageCache looksLikeReading).
 */
export function versesFromOremus(html: string): Verse[] | null {
  const m = /<div class="bibletext"[^>]*>([\s\S]*?)<\/div>\s*<!--\s*class="bibletext"\s*-->/i.exec(html)
    ?? /<div class="bibletext"[^>]*>([\s\S]*?)<\/div>/i.exec(html);
  if (!m) return null;
  const MARK = "\u0001";
  const body = m[1]!
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi, " ")
    .replace(/<a\b[^>]*>[\s\S]*?<\/a>/gi, "")
    .replace(/<(span|sup)\b[^>]*class="(?:vv|ww|cc)\b[^"]*"[^>]*>\s*(\d+)(?:\s|&nbsp;)*<\/\1>/gi, (_, _t: string, n: string) => ` ${MARK}${n}${MARK} `)
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  const text = decode(body);
  const out: Verse[] = [];
  const re = new RegExp(`${MARK}(\\d+)${MARK}([^${MARK}]*)`, "g");
  for (const v of text.matchAll(re)) {
    const words = v[2]!.replace(/\s+/g, " ").trim();
    if (words) out.push({ n: v[1]!, text: words });
  }
  return out.length ? out : null;
}

async function fetchVerses(url: string): Promise<Verse[] | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 20_000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { "User-Agent": "Mozilla/5.0 (compatible; Phoebe)" } });
    if (!r.ok) return null;
    return versesFromOremus(await r.text());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ─── quotes, checked against the page ────────────────────────────────────────

/**
 * Lower case, one kind of dash, quote marks dropped, runs of space as one —
 * with, for each character kept, where it came from. Quote marks go entirely
 * because the model drops or straightens them; everything else must match.
 */
function folded(s: string): { text: string; from: number[] } {
  let text = "";
  const from: number[] = [];
  let space = true;
  for (let i = 0; i < s.length; i++) {
    let c = s[i]!;
    if (/['"‘’‛“”„`´′″]/.test(c)) continue;
    if (/[–—‒―]/.test(c)) c = "-";
    if (/\s/.test(c)) { if (space) continue; c = " "; space = true; } else space = false;
    text += c.toLowerCase();
    from.push(i);
  }
  while (text.endsWith(" ")) { text = text.slice(0, -1); from.pop(); }
  return { text, from };
}

const SMALL = new Set(["a", "an", "the", "and", "or", "but", "of", "to", "in", "on", "at", "for", "with", "by", "from", "as", "is", "was", "be", "it", "he", "she", "they", "we", "you", "i", "his", "her", "him", "them", "their", "that", "this", "not", "so", "if", "my", "your", "our", "me", "us"]);
const WORD = /^[\p{L}][\p{L}’'-]*$/u;
const isLetter = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/**
 * "… the [servant] of the Lord …" → the same sentence cut from the page: the
 * pieces around each blank and the page's own spelling of each hidden word.
 * Null when the quote isn't word for word on the page, a blank isn't a whole
 * word, or a hidden word is a small one ("the", "and").
 */
export function placeQuote(passage: string, quoted: string): { parts: string[]; answers: string[]; start: number; end: number } | null {
  const holes: Array<[number, number]> = [];
  let plain = "";
  const re = /\[([^\]]*)\]/g;
  let last = 0;
  for (const m of quoted.matchAll(re)) {
    plain += quoted.slice(last, m.index);
    const start = plain.length;
    plain += m[1]!.trim();
    holes.push([start, plain.length]);
    last = m.index! + m[0].length;
  }
  plain += quoted.slice(last);
  if (!holes.length) return null;
  const page = folded(passage);
  const q = folded(plain);
  if (q.text.length < 12) return null;
  const at = page.text.indexOf(q.text);
  if (at < 0) return null;
  // Where a character of the quote lies on the page.
  const onPage = (k: number) => page.from[at + k]!;
  const start = onPage(0);
  const end = onPage(q.text.length - 1) + 1;
  const spans: Array<[number, number]> = [];
  for (const [s, e] of holes) {
    const ks: number[] = [];
    for (let k = 0; k < q.from.length; k++) if (q.from[k]! >= s && q.from[k]! < e) ks.push(k);
    if (!ks.length) return null;
    const a = onPage(ks[0]!);
    const b = onPage(ks[ks.length - 1]!) + 1;
    if (isLetter(passage[a - 1]) || isLetter(passage[b])) return null; // part of a word
    const word = passage.slice(a, b);
    if (!WORD.test(word) || SMALL.has(word.toLowerCase())) return null;
    spans.push([a, b]);
  }
  for (let n = 1; n < spans.length; n++) if (spans[n]![0] < spans[n - 1]![1]) return null;
  const parts: string[] = [];
  let from = start;
  for (const [a, b] of spans) { parts.push(passage.slice(from, a)); from = b; }
  parts.push(passage.slice(from, end));
  const tidy = (s: string) => s.replace(/\s+/g, " ");
  return { parts: parts.map(tidy), answers: spans.map(([a, b]) => passage.slice(a, b)), start, end };
}

function wordsOnly(v: unknown, max: number): string[] {
  return (Array.isArray(v) ? v : [])
    .map((x) => (typeof x === "string" ? x.trim() : ""))
    .filter((x) => x && WORD.test(x))
    .slice(0, max);
}

/** A fill-in from the model, checked and cut from the page. */
function placeFill(passage: string, v: any, holes: [number, number]): { q: GospelQuestion; span: [number, number] } | null {
  if (!v || typeof v.text !== "string") return null;
  const placed = placeQuote(passage, v.text.slice(0, 400));
  if (!placed) return null;
  const n = placed.answers.length;
  if (n < holes[0] || n > holes[1]) return null;
  const lower = placed.answers.map((a) => a.toLowerCase());
  if (new Set(lower).size !== n) return null;
  const others = [...new Map(wordsOnly(v.bank, 6).filter((w) => !lower.includes(w.toLowerCase())).map((w) => [w.toLowerCase(), w])).values()].slice(0, 3);
  if (others.length < 2) return null;
  const explain = typeof v.explain === "string" ? v.explain.trim().replace(/\s+/g, " ").slice(0, 240) : "";
  if (/\bshould\b/i.test(explain)) return null;
  const span: [number, number] = [placed.start, placed.end];
  if (n === 1) {
    return {
      q: { type: "blank", before: placed.parts[0]!.trim(), after: placed.parts[1]!.trim(), answer: placed.answers[0]!, bank: [placed.answers[0]!, ...others], explain },
      span,
    };
  }
  const parts = placed.parts.map((p, i) => (i === 0 ? p.replace(/^\s+/, "") : i === placed.parts.length - 1 ? p.replace(/\s+$/, "") : p));
  return { q: { type: "blanks", parts, answers: placed.answers, bank: [...placed.answers, ...others], explain }, span };
}

// ─── writing them ────────────────────────────────────────────────────────────

const SYSTEM = `You write a short bonus quiz for a Christian prayer app about one Gospel reading, given below in the NRSV exactly as the reader has just read it. It is trivia about the text itself: what it says, not what it means.

Write exactly four questions, in this order:
1) "choice": a factual question about what happens or is said in the passage: who, what, where, when, how many, to whom. The right answer is stated plainly in the passage. Never ask why, what something means or stands for, what it teaches, or anything a reader would have to interpret.
2) "blank": one sentence or clause QUOTED WORD FOR WORD from the passage (8 to 25 words) with one important word in [square brackets]: a noun, verb, adjective or name, never a small word like "the", "and", "of" or "he".
3) "choice": another factual question like the first, about a different moment of the passage.
4) "blanks": a different sentence or verse QUOTED WORD FOR WORD from the passage (12 to 35 words) with two or three important words in [square brackets], each a different word.

Quote exactly: the same words in the same order with the same spelling (this text uses British spellings such as "favour" and "Saviour"). Leave out the verse numbers. Only the bracketed words are hidden.

Shapes:
- choice: {"type":"choice","prompt":"…?","options":["…","…","…"],"answer":<index of the correct option>,"explain":"one short sentence saying where in the passage the answer is"}  (3 options, each under 10 words, only one right; the wrong ones are plausible to someone who skimmed)
- blank: {"type":"blank","text":"… [word] …","bank":["wrong","wrong","wrong"],"explain":"one short sentence"}  (bank: three single words that fit the sentence's grammar but are not the hidden word)
- blanks: {"type":"blanks","text":"… [word] … [word] …","bank":["wrong","wrong","wrong"],"explain":"one short sentence"}  (bank: three single words that could fit but are none of the hidden words)

Never use the word "should" in a prompt, option or explanation. No trick questions. Respond with ONLY this JSON:
{"questions":[q,q,q,q]}`;

export type WriteResult = { ok: true; trivia: GospelTrivia } | { ok: false; error: string };

export async function writeGospelTrivia(day: string): Promise<WriteResult> {
  const reference = gospelRefFor(day);
  if (!reference) return { ok: false, error: "no_gospel" };
  const url = bibleUrl(reference);
  if (!url) return { ok: false, error: "no_url" };
  const verses = await fetchVerses(url);
  if (!verses || verses.length < 2) return { ok: false, error: "no_text" };
  // The page's words in one run, as the quotes are matched against.
  const passage = verses.map((v) => v.text).join(" ");
  const user = `### ${reference} (NRSV)\n${verses.map((v) => `${v.n} ${v.text}`).join("\n")}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await askOpenAi(SYSTEM, user, 2500, STUDY_QUIZ_MODEL);
    if (!r.ok) return { ok: false, error: r.error };
    const raw: any[] = Array.isArray(r.data?.questions) ? r.data.questions : [];
    const choices = raw.filter((v) => v?.type === "choice").map(cleanQuestion)
      .filter((q): q is QuizQuestion => !!q && q.type === "choice" && !usesShould(q)).slice(0, 2);
    const one = raw.filter((v) => v?.type === "blank").map((v) => placeFill(passage, v, [1, 1])).find(Boolean) ?? null;
    const several = raw.filter((v) => v?.type === "blanks").map((v) => placeFill(passage, v, [2, 3]))
      .find((x) => !!x && (!one || x.span[1] <= one.span[0] || x.span[0] >= one.span[1])) ?? null;
    if (choices.length < 2 || !one || !several) {
      logger.warn({ day, attempt, choices: choices.length, blank: !!one, blanks: !!several }, "[gospel-trivia] rejected a generated set");
      continue;
    }
    const questions: GospelQuestion[] = [choices[0]!, one.q, choices[1]!, several.q];
    await ensureTable();
    await db.execute(sql`
      INSERT INTO gospel_trivia (day, reference, url, questions, model)
      VALUES (${day}, ${reference}, ${url}, ${JSON.stringify(questions)}::jsonb, ${STUDY_QUIZ_MODEL})
      ON CONFLICT (day) DO UPDATE SET reference = EXCLUDED.reference, url = EXCLUDED.url,
        questions = EXCLUDED.questions, model = EXCLUDED.model, created_at = NOW()`);
    return { ok: true, trivia: { day, reference, url, questions: settle(questions) } };
  }
  return { ok: false, error: "quiz_rejected" };
}

// ─── the table ───────────────────────────────────────────────────────────────

// Made here, lazily, like the study week's own tables: not in migrate.ts.
let tableReady: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  tableReady ??= db.execute(sql`
    CREATE TABLE IF NOT EXISTS gospel_trivia (
      day TEXT PRIMARY KEY,
      reference TEXT NOT NULL,
      url TEXT NOT NULL,
      questions JSONB NOT NULL,
      model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(() => undefined, (err) => { tableReady = null; throw err; });
  return tableReady;
}

/**
 * Options and word banks in a settled order, as the Daily Quiz's are
 * (studyQuiz settleQuestions): never the right one first by habit, the same
 * order for everyone, and graded by the words, not the place.
 */
function seeded(n: number, text: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  let s = (h >>> 0) || 1;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    const j = s % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}
function settle(qs: GospelQuestion[]): GospelQuestion[] {
  return qs.map((q) => {
    if (q.type === "choice") {
      const order = seeded(q.options.length, q.prompt);
      return { ...q, options: order.map((i) => q.options[i]!), answer: order.indexOf(q.answer) };
    }
    if (q.type === "blank") {
      const order = seeded(q.bank.length, q.before + q.after);
      return { ...q, bank: order.map((i) => q.bank[i]!) };
    }
    if (q.type === "blanks") {
      const order = seeded(q.bank.length, q.parts.join("_"));
      return { ...q, bank: order.map((i) => q.bank[i]!) };
    }
    return q;
  });
}

export async function storedGospelTrivia(day: string): Promise<GospelTrivia | null> {
  if (!YMD.test(day)) return null;
  await ensureTable();
  const r = await db.execute(sql`SELECT day, reference, url, questions FROM gospel_trivia WHERE day = ${day}`);
  const row = (r.rows as Array<Record<string, unknown>>)[0];
  if (!row) return null;
  const raw = (typeof row["questions"] === "string" ? JSON.parse(row["questions"] as string) : row["questions"]) as GospelQuestion[];
  return { day: String(row["day"]), reference: String(row["reference"]), url: String(row["url"]), questions: settle(Array.isArray(raw) ? raw : []) };
}

// ─── once a day ──────────────────────────────────────────────────────────────

const tries = new Map<string, { n: number; at: number }>();
const RETRY_MS = 90 * 60 * 1000;
const MAX_TRIES = 4;
const inFlight = new Map<string, Promise<void>>();

/**
 * Write a day's trivia if it isn't written (or its Gospel has changed). A
 * failure (oremus down, no credits) waits 90 minutes, and a day gets four
 * tries at most, so a broken key can't become a call an hour.
 */
export function ensureGospelTrivia(day: string): Promise<void> {
  const running = inFlight.get(day);
  if (running) return running;
  const job = (async () => {
    try {
      const have = await storedGospelTrivia(day);
      const ref = gospelRefFor(day);
      if (!ref) return;
      if (have && have.reference === ref && have.questions.length >= 4) return;
      const t = tries.get(day) ?? { n: 0, at: 0 };
      if (t.n >= MAX_TRIES || Date.now() - t.at < RETRY_MS) return;
      tries.set(day, { n: t.n + 1, at: Date.now() });
      const r = await writeGospelTrivia(day);
      if (r.ok) logger.info({ day, reference: ref }, "[gospel-trivia] wrote the day's trivia");
      else logger.warn({ day, reference: ref, error: r.error }, "[gospel-trivia] could not write the day's trivia");
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err), day }, "[gospel-trivia] check failed");
    } finally {
      inFlight.delete(day);
    }
  })();
  inFlight.set(day, job);
  return job;
}

let started = false;
/** Today's and tomorrow's, every hour: tomorrow's is ready before anyone wakes. */
export function startGospelTriviaScheduler(): void {
  if (started) return;
  started = true;
  const tick = () => { const today = nyToday(); void ensureGospelTrivia(today).then(() => ensureGospelTrivia(addDay(today, 1))); };
  setTimeout(tick, 3 * 60 * 1000);
  setInterval(tick, 60 * 60 * 1000);
}
