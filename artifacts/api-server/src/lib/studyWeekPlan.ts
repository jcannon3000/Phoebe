/**
 * THE STUDY WEEK'S PLAN — saints and the Bible study across Monday to Saturday
 * (owner, 2026-12-10: "each week we had three from the existing and three from
 * feast days … you do the quizzes on the feast days and then you fill in, but
 * you only do three feast days max a week, and then you fill in the others
 * with the Bible studies" · "have one for this week").
 *
 * THE RULE
 *   • A saint keeps its own date. Up to MAX_SAINTS of the week's lesser feasts
 *     are taken — all of them when there are three or fewer, otherwise the
 *     three most spread out (most weeks have four or five).
 *   • The Bible study is movable, so it fills the days left, in order: Big
 *     Picture, Deeper Meaning, Invitation, each day the passage and that part
 *     of the study, then its quiz, in one sitting.
 *   • NO REST DAYS (owner, 2026-12-22: "We shouldn't have rest days. Try to
 *     even out the calendar … that there's a quiz every single day" · "look at
 *     the major feasts too" · "adjust the whole calendar"). Three feasts and
 *     three study days make six, so every week has three feasts:
 *       1. The feasts of our Lord and the other event days count, not only
 *          people: Christmas, Holy Name, the Epiphany… (they were left out,
 *          which is how Christmas week came to have a day of nothing).
 *       2. When a week has more than three, the MAJOR ones are kept first —
 *          the calendar's own rank (3 = the Prayer Book's Holy Days, 5 = the
 *          feasts of our Lord and Principal Feasts) — and the rest of the
 *          places go to the most spread out.
 *       3. When it has fewer, the week borrows (weekSaints): the feast that
 *          fell on the Sunday it follows, as the Prayer Book moves one to the
 *          next open day, then someone from the week before who had no quiz.
 *   • A saint day is the same shape: their life on Forward Movement's page in
 *     the reader, then four questions on it.
 *
 * WHERE THE SAINTS COME FROM. Forward Movement's calendar file
 * (/data/kalendar.json) — the same calendar the feast-day card opens — carries
 * each commemoration's date, page and life (`bio`). The life is read IN MEMORY
 * to write the questions, exactly as the study is (lib/studyQuiz.ts), and
 * never stored: only the questions are.
 *
 * STABLE FOR THE WEEK. The saints chosen are stored with their quizzes, so the
 * plan a reader starts the week with is the one they finish it with.
 */
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { ecFetchText, TtlCache } from "./ecPage";
import { SAINTS_BY_DAY } from "./saintsByDay.generated";
import { askOpenAi } from "../routes/routine-interview";
import {
  cleanQuestion, settleQuestions, usesShould, questionText, runsOf, borrowedRun, comingSundayYmd, repeatsItself,
  QUIZ_LENGTH, STUDY_QUIZ_MODEL, type QuizQuestion,
} from "./studyQuiz";
import type { StudyPartKey } from "./bibleStudy";
import { logger } from "./logger";

export const FM_ROOT = "https://prayer.forwardmovement.org";
const KALENDAR = `${FM_ROOT}/data/kalendar.json`;
export const MAX_SAINTS = 3;
const PARTS: StudyPartKey[] = ["big", "deeper", "invitation"];

export type WeekSaint = {
  before: number;
  /** The feast's own date, which a borrowed one isn't on. */
  md: string;
  name: string;
  url: string;
  /** A feast of the church year, not one person's life: the app's words differ. */
  feast?: true;
  /** Borrowed from the week before, so this day isn't their feast. */
  borrowed?: true;
};
export type PlanDay =
  | { before: number; key: string; kind: "saint"; saint: WeekSaint }
  | { before: number; key: string; kind: "read" | "quiz" | "both"; part: StudyPartKey };
export type StudyPlan = { sundayDate: string; days: PlanDay[] };

// ─── Forward Movement's calendar ─────────────────────────────────────────────

export type Kal = { slug?: string; name?: string; mmdd?: string; kalendar?: string; bio?: unknown; type?: { rank?: number } | null };
const kalCache = new TtlCache<Kal[]>(12 * 60 * 60 * 1000);

export async function kalendar(): Promise<Kal[]> {
  const hit = kalCache.get("all");
  if (hit) return hit;
  try {
    const parsed = JSON.parse(await ecFetchText(KALENDAR, 25_000)) as Record<string, Kal[]>;
    const all = Object.values(parsed).flat().filter((e) => e && typeof e === "object");
    kalCache.set("all", all);
    return all;
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err) }, "[study-plan] calendar read failed");
    return kalCache.stale("all") ?? [];
  }
}

/** The life itself: the paragraphs before the page turns to the collect. */
export function bioText(e: Kal): string {
  if (!Array.isArray(e.bio)) return "";
  const out: string[] = [];
  for (const p of e.bio) {
    if (typeof p !== "string") continue;
    const t = p.replace(/\s+/g, " ").trim();
    if (!t) continue;
    if (/^\[/.test(t) || /^I{1,2}\s/.test(t) || /^Lessons and Psalm/i.test(t) || /^Preface of/i.test(t)) break;
    out.push(t);
  }
  return out.join("\n\n");
}

function dayOf(sundayDate: string, before: number): { m: number; d: number } {
  const [y, m, d] = sundayDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! - before, 12));
  return { m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

/** "AMBROSE OF MILAN, Bishop and Theologian, 397" → "Ambrose Of Milan" — only when the generated table has no name. */
function fallbackName(raw: string | undefined): string {
  const first = String(raw ?? "").split(",")[0]!.trim().toLowerCase();
  return first.replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\b(Of|The|And|De|Du|Of)\b/g, (w) => w.toLowerCase());
}

type Candidate = WeekSaint & { life: string; rank: number };

/** The calendar's rank from which a feast is major: the Prayer Book's Holy Days and up. */
export const MAJOR_RANK = 3;

/** Names that read wrong after "Feast of" as the generated table has them. */
const FEAST_NAMES: Record<string, string> = {
  "12-25": "Christmas", "9-14": "the Holy Cross", "11-1": "All Saints", "11-2": "All Souls",
  "9-29": "Saint Michael and All Angels", "6-29": "Saints Peter and Paul", "10-28": "Saints Simon and Jude",
};
/** Days about an event or the whole church rather than one life, which the table calls "person": the Conversion of Saint Paul, All Souls. */
const isEvent = (md: string, title: string | undefined): boolean => md === "11-2" || /^(the )?(confession|conversion|nativity|beheading|consecration|first book) /i.test(title ?? "");
/** Not a feast of the Church: left out here as it is from the Saints course. */
const LEFT_OUT = new Set(["independence-day"]);

/** The feast on one day of the week, when Forward Movement publishes something to read for it. */
function candidateOn(all: Kal[], sundayDate: string, before: number): Candidate | null {
  const { m, d } = dayOf(sundayDate, before);
  const md = `${m}-${d}`;
  const known = SAINTS_BY_DAY[md];
  const onDay = all.filter((e) => e.mmdd === `${m}/${d}` && e.slug && !LEFT_OUT.has(e.slug) && bioText(e).length > 300);
  const e = onDay.find((x) => x.kalendar === "lff2022") ?? onDay[0];
  if (!e) return null;
  return {
    before, md,
    name: FEAST_NAMES[md] ?? known?.title ?? fallbackName(e.name),
    url: `${FM_ROOT}/calendar/${e.slug}`,
    ...(known?.kind === "feast" || isEvent(md, known?.title) ? { feast: true as const } : {}),
    life: bioText(e),
    rank: e.type?.rank ?? 0,
  };
}

/** Every feast Monday to Saturday that Forward Movement has a reading for: people and the feasts of the year. */
export async function weekCandidates(sundayDate: string): Promise<{ loaded: boolean; saints: Candidate[] }> {
  const all = await kalendar();
  if (!all.length) return { loaded: false, saints: [] };
  return { loaded: true, saints: [6, 5, 4, 3, 2, 1].map((before) => candidateOn(all, sundayDate, before)).filter((c): c is Candidate => !!c) };
}

/** Every way to choose k of a list, in order. */
function choose<T>(list: T[], k: number): T[][] {
  if (k <= 0) return [[]];
  return list.flatMap((x, i) => choose(list.slice(i + 1), k - 1).map((rest) => [x, ...rest]));
}

/** How spread out some days are: widest smallest gap, then widest span, then earliest. */
function spreadOf(befores: number[]): number[] {
  const d = [...befores].sort((a, b) => b - a);
  if (d.length < 2) return [0, 0, d[0] ?? 0];
  return [Math.min(...d.slice(1).map((x, i) => d[i]! - x)), d[0]! - d[d.length - 1]!, d[0]!];
}
const beats = (a: number[], b: number[]): boolean => {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
  return false;
};

/**
 * Up to MAX_SAINTS of a week's feasts: the major ones first (the highest ranks
 * when there are more than three, as when Christmas is a Monday), then the
 * most spread out.
 */
export function pickSaints<T extends { before: number; rank?: number }>(cands: T[]): T[] {
  if (cands.length <= MAX_SAINTS) return cands;
  const major = (c: T) => ((c.rank ?? 0) >= MAJOR_RANK ? c.rank! : 0);
  let best: T[] = [];
  let bestScore: number[] = [];
  for (const set of choose([...cands].sort((x, y) => y.before - x.before), MAX_SAINTS)) {
    const score = [set.filter((c) => major(c) > 0).length, set.reduce((n, c) => n + major(c), 0), ...spreadOf(set.map((c) => c.before))];
    if (!best.length || beats(score, bestScore)) { best = set; bestScore = score; }
  }
  return best;
}

/** A YYYY-MM-DD moved by whole days. */
function moveYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d! + days, 12)).toISOString().slice(0, 10);
}

/**
 * Who a short week can borrow, in order: the feast that fell on the Sunday it
 * follows (no quiz day of its own, and moved to the next open day, as the
 * Prayer Book moves one), then those of the week before who had no quiz, the
 * major ones and then the latest first, then the same from the weeks before
 * that (July 2028 needs to look back two).
 */
const LOOK_BACK_WEEKS = 3;
async function toBorrow(sundayDate: string, depth = 0): Promise<Candidate[]> {
  const all = await kalendar();
  const onSunday = candidateOn(all, sundayDate, 7);
  const out: Candidate[] = onSunday ? [onSunday] : [];
  const had = new Set<string>();
  const major = (c: Candidate) => (c.rank >= MAJOR_RANK ? 1 : 0);
  for (let back = 1; back <= LOOK_BACK_WEEKS; back++) {
    const week = moveYmd(sundayDate, -7 * back);
    // Their own quizzes, a borrowed one's included, so nobody is asked about twice.
    for (const s of (await weekSaints(week, depth + 1)).saints) had.add(s.md);
    out.push(...(await weekCandidates(week)).saints
      .filter((s) => !had.has(s.md))
      .sort((a, b) => major(b) - major(a) || a.before - b.before)
      .map((s) => ({ ...s, borrowed: true as const })));
  }
  return out;
}

/** Borrowed feasts placed on the open days that leave the week's feasts most spread out. */
export function placeBorrowed<T extends { before: number }>(own: T[], extra: T[], open: number[]): T[] {
  const take = extra.slice(0, Math.max(0, Math.min(MAX_SAINTS - own.length, open.length)));
  if (!take.length) return own;
  let best: number[] = [];
  let bestScore: number[] = [];
  for (const days of choose([...open].sort((a, b) => b - a), take.length)) {
    const score = spreadOf([...own.map((s) => s.before), ...days]);
    if (!best.length || beats(score, bestScore)) { best = days; bestScore = score; }
  }
  return [...own, ...take.map((s, i) => ({ ...s, before: best[i]! }))].sort((a, b) => b.before - a.before);
}

/** The three feasts of a week: its own, then borrowed ones for any place left. */
export async function weekSaints(sundayDate: string, depth = 0): Promise<{ loaded: boolean; saints: Candidate[] }> {
  const { loaded, saints } = await weekCandidates(sundayDate);
  if (!loaded) return { loaded, saints: [] };
  const own = pickSaints(saints);
  // A full week needs nobody; and a look back from a look back goes one deep.
  if (own.length >= MAX_SAINTS || depth > 1) return { loaded, saints: own };
  const taken = new Set(own.map((s) => s.before));
  return { loaded, saints: placeBorrowed(own, await toBorrow(sundayDate, depth), [6, 5, 4, 3, 2, 1].filter((b) => !taken.has(b))) };
}

/** The lives behind a plan's feasts, borrowed ones too, for the week's review to be written from. */
export async function planLives(plan: StudyPlan): Promise<Array<{ name: string; life: string }>> {
  const all = await kalendar();
  return plan.days.flatMap((d) => {
    if (d.kind !== "saint") return [];
    const slug = (d.saint.url.split("/calendar/")[1] ?? "").replace(/[/?#].*$/, "");
    const e = all.find((x) => x.slug === slug && x.kalendar === "lff2022") ?? all.find((x) => x.slug === slug && bioText(x));
    return e ? [{ name: d.saint.name, life: bioText(e) }] : [];
  });
}

/** What is stored and sent of a feast: never its life. */
const kept = ({ before, md, name, url, feast, borrowed }: Candidate): WeekSaint =>
  ({ before, md, name, url, ...(feast ? { feast } : {}), ...(borrowed ? { borrowed } : {}) });

/**
 * The week laid out: the saints on their days, the study on three of the rest.
 * Every study day is the whole of one part — passage, study, then its quiz, in
 * one sitting (owner, 2026-12-10: "combine the scripture/study and quiz into
 * one day"). With three feasts, which every week now has (weekSaints), that is
 * all six days. A week stored with fewer still lays out: the study's three
 * days spread out over what is free, and what is left over has nothing set.
 */
export function layOut(sundayDate: string, saints: WeekSaint[]): StudyPlan {
  const taken = new Map(saints.map((s) => [s.before, s] as const));
  const free = [6, 5, 4, 3, 2, 1].filter((b) => !taken.has(b)).map((before) => ({ before }));
  const studyDays = new Set(pickSaints(free).map((f) => f.before));
  const days: PlanDay[] = [];
  let pi = 0;
  for (const before of [6, 5, 4, 3, 2, 1]) {
    const saint = taken.get(before);
    if (saint) { days.push({ before, key: `saint-${saint.md}`, kind: "saint", saint }); continue; }
    if (!studyDays.has(before)) continue;
    const part = PARTS[pi++];
    if (!part) continue;
    // Keyed by its quiz, as the old six-day week's quiz days were, so a week
    // begun on that plan keeps what it already did.
    days.push({ before, key: `${part}-quiz`, kind: "both", part });
  }
  return { sundayDate, days };
}

// ─── the saints' quizzes ─────────────────────────────────────────────────────

let tableReady: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  tableReady ??= db.execute(sql`
    CREATE TABLE IF NOT EXISTS study_saint_quizzes (
      sunday_date TEXT PRIMARY KEY,
      saints JSONB NOT NULL,
      quiz JSONB NOT NULL,
      model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(() => undefined).catch((err) => { tableReady = null; throw err; });
  return tableReady;
}

export type StoredSaints = { saints: WeekSaint[]; days: Record<string, QuizQuestion[]>; createdAt: string };

export async function storedSaintQuiz(sundayDate: string): Promise<StoredSaints | null> {
  await ensureTable();
  const r = await db.execute(sql`SELECT saints, quiz, created_at FROM study_saint_quizzes WHERE sunday_date = ${sundayDate}`);
  const row = (r.rows as Array<Record<string, unknown>>)[0];
  if (!row) return null;
  const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
  return {
    saints: (parse(row["saints"]) ?? []) as WeekSaint[],
    days: Object.fromEntries(Object.entries((parse(row["quiz"]) ?? {}) as Record<string, QuizQuestion[]>)
      .map(([k, qs]) => [k, Array.isArray(qs) ? settleQuestions(qs) : qs])),
    createdAt: new Date(row["created_at"] as string).toISOString(),
  };
}

const SAINT_SYSTEM = `You write short, warm quizzes for a Christian prayer app. Each quiz follows the life of one saint the Episcopal Church remembers that day, and checks that the reader understood what they just read. The readers are thoughtful adults, so make the questions a little demanding: ask WHY something they did mattered, how one part of their life led to another, or what their witness shows about faith — not only a date or a place. Wrong options must be plausible to someone who skimmed. Never trivia, never trick questions, never shaming.

ANSWERABLE ONLY BY READING. Someone who knows Christianity in general but has not read this text must NOT be able to pick the answer. So:
- Ask about what is particular to THIS life or feast: a decision, a turning point, a person, a place, a work, a cause and its effect, as this text tells it.
- Every option must sound equally good. Never make the right one the only devout, generous or faith-filled option while the wrong ones are selfish, worldly or cynical: all three are admirable, true-sounding things a saint might have done or believed, and only the text tells them apart (use what someone else in the church's history did, or a different part of this life put in the wrong place).
- Options alike in length, tone and grammar, so none stands out.
- In the blank, the missing word is a specific detail from the text (a name, place, office, work or number), and the other three bank words are the same kind of thing.
- True/false: about half are false, made false by changing one specific detail (who, where, which, what came first), never by turning a virtue into a vice.

THE MOST IMPORTANT RULE: write every word yourself. Never quote the text. Never copy a phrase from it, and never reuse any run of four or more consecutive words from it. Restate ideas plainly in your own words. Names, places, titles of books and well-known terms are fine.

FOUR DIFFERENT THINGS. Each question turns on a different fact, event or idea. Never ask the same fact twice in another shape (a choice and then a true/false about the same work, place or deed).

Never use the word "should" anywhere — not in a prompt, statement, sentence, option or explanation.

For each saint write exactly four questions: 1) a "choice" question, 2) a "blank" question, 3) a "truefalse" question, 4) a second "choice" question on a different part of their life. Every question has one right answer; never ask an open-ended or personal question.

Shapes:
- choice: {"type":"choice","prompt":"…?","options":["…","…","…"],"answer":<index of the correct option>,"explain":"one short sentence"}  (3 options, each under 12 words, only one clearly right)
- blank: {"type":"blank","before":"…","after":"…","answer":"oneword","bank":["oneword","…","…","…"],"explain":"one short sentence"}  (YOUR OWN sentence with one key word missing between "before" and "after"; the answer is a single word; the bank holds the answer plus three plausible single words)
- truefalse: {"type":"truefalse","statement":"…","answer":true|false,"explain":"one short sentence"}

Keep every prompt and statement under 25 words. Respond with ONLY a JSON object whose keys are the ids given (like "12-7"), each holding its four questions.`;

/** Four questions for each of these feasts, by `saint-<md>`; null when they couldn't all be had. */
async function setsFor(sundayDate: string, saints: Candidate[]): Promise<Record<string, QuizQuestion[]> | null> {
  // ONE SET PER SAINT (owner, 2026-12-15) — saintsCourse slugOfSaintUrl. A
  // saint whose course lesson already has questions keeps them: no call.
  // Imported when needed: saintsCourse imports this file.
  const course = await import("./saintsCourse");
  const reused: Record<string, QuizQuestion[]> = {};
  for (const s of saints) {
    const have = await course.rawCurrentLessonQuiz(course.slugOfSaintUrl(s.url)).catch(() => null);
    if (have) reused[`saint-${s.md}`] = have.slice(0, QUIZ_LENGTH);
  }
  const toWrite = saints.filter((s) => !reused[`saint-${s.md}`]);
  if (!toWrite.length) return reused;
  const source = runsOf(toWrite.map((s) => s.life).join(" "));
  const user = toWrite.map((s) => `### ${s.md} — ${s.name}\n${s.life}`).join("\n\n");
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await askOpenAi(SAINT_SYSTEM, user, 1500 + 1500 * toWrite.length, STUDY_QUIZ_MODEL);
    if (!r.ok) { logger.warn({ sundayDate, error: r.error }, "[study-plan] saint quiz call failed"); return null; }
    const days: Record<string, QuizQuestion[]> = { ...reused };
    let bad: string | null = null;
    for (const s of toWrite) {
      const raw = Array.isArray(r.data?.[s.md]) ? r.data[s.md] : [];
      const qs = (raw.map(cleanQuestion).filter(Boolean) as QuizQuestion[])
        .filter((q) => q.type !== "reflect" && !usesShould(q));
      if (qs.length < QUIZ_LENGTH) { bad = `short:${s.md}`; break; }
      const rep = repeatsItself(qs.slice(0, QUIZ_LENGTH), s.name);
      if (rep) { logger.warn({ sundayDate, md: s.md, attempt, rep }, "[study-plan] two questions on one fact"); if (attempt === 0) { bad = `repeat:${s.md}`; break; } }
      for (const q of qs) { const b = borrowedRun(questionText(q), source); if (b) { bad = `borrowed:${b}`; break; } }
      if (bad) break;
      days[`saint-${s.md}`] = qs.slice(0, QUIZ_LENGTH);
    }
    if (bad) { logger.warn({ sundayDate, attempt, bad }, "[study-plan] rejected a saint quiz set"); continue; }
    // Each newly written saint's set becomes their lesson's, so the course
    // never asks for them again.
    for (const s of toWrite) {
      const qs = days[`saint-${s.md}`];
      if (qs) await course.saveLessonQuiz(course.slugOfSaintUrl(s.url), qs).catch(() => undefined);
    }
    return days;
  }
  return null;
}

async function writeSaintQuiz(sundayDate: string, saints: Candidate[]): Promise<boolean> {
  await ensureTable();
  if (!saints.length) {
    await db.execute(sql`
      INSERT INTO study_saint_quizzes (sunday_date, saints, quiz, model)
      VALUES (${sundayDate}, ${"[]"}::jsonb, ${"{}"}::jsonb, ${null})
      ON CONFLICT (sunday_date) DO NOTHING`);
    return true;
  }
  const days = await setsFor(sundayDate, saints);
  if (!days) return false;
  await db.execute(sql`
    INSERT INTO study_saint_quizzes (sunday_date, saints, quiz, model)
    VALUES (${sundayDate}, ${JSON.stringify(saints.map(kept))}::jsonb, ${JSON.stringify(days)}::jsonb, ${STUDY_QUIZ_MODEL})
    ON CONFLICT (sunday_date) DO UPDATE SET saints = EXCLUDED.saints, quiz = EXCLUDED.quiz,
      model = EXCLUDED.model, created_at = NOW()`);
  return true;
}

/** Days from today (New York) to a Sunday: 6 on its Monday, 1 on its Saturday. */
function daysUntil(sundayDate: string, now = new Date()): number {
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  return Math.round((Date.parse(`${sundayDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
}

/**
 * A FEAST ADDED TO A WEEK ALREADY UNDER WAY. This week was stored with two
 * feasts before Christmas could be one, so it had a day of nothing (owner,
 * 2026-12-22). A stored week with fewer than three is filled here, on days
 * still AHEAD only, and only when every day up to and including today stays
 * exactly as it was: what people have done, and the quiz they may be in the
 * middle of, never move. Its own feasts first, then borrowed ones.
 */
export function fillStored<T extends WeekSaint & { rank?: number }>(sundayDate: string, stored: WeekSaint[], own: T[], extra: T[], today: number): T[] {
  const soFar = (saints: WeekSaint[]) => JSON.stringify(layOut(sundayDate, saints).days.filter((d) => d.before >= today).map((d) => d.key));
  const was = soFar(stored);
  let saints: WeekSaint[] = stored;
  const added: T[] = [];
  const add = (s: T) => { const next = [...saints, s]; if (soFar(next) !== was) return false; saints = next; added.push(s); return true; };
  const has = (s: { md: string }) => saints.some((x) => x.md === s.md);
  const free = (before: number) => before < today && !saints.some((x) => x.before === before);
  for (const s of [...own].sort((a, b) => (b.rank ?? 0) - (a.rank ?? 0) || b.before - a.before)) {
    if (saints.length < MAX_SAINTS && !has(s) && free(s.before)) add(s);
  }
  for (const s of extra) {
    if (saints.length >= MAX_SAINTS || has(s)) continue;
    // Any open day ahead that leaves the days so far alone, the latest first.
    for (let before = 1; before < today; before++) if (free(before) && add({ ...s, before })) break;
  }
  return added;
}

async function fillStoredWeek(date: string, stored: StoredSaints): Promise<void> {
  const { loaded, saints } = await weekCandidates(date);
  if (!loaded) return;
  const added = fillStored(date, stored.saints, saints, await toBorrow(date), daysUntil(date));
  if (!added.length) return;
  const days = await setsFor(date, added);
  if (!days) return;
  const all = [...stored.saints, ...added.map(kept)].sort((a, b) => b.before - a.before);
  // The sets already there are left as they are: people have answered them.
  await db.execute(sql`
    UPDATE study_saint_quizzes SET saints = ${JSON.stringify(all)}::jsonb, quiz = ${JSON.stringify(days)}::jsonb || quiz
     WHERE sunday_date = ${date}`);
  logger.info({ date, added: added.map((s) => `${s.md}@${s.before}`) }, "[study-plan] filled a week that had a day of nothing");
}

const lastTry = new Map<string, number>();
const RETRY_MS = 6 * 60 * 60 * 1000;

/** Once a week, with the study's own check: choose the saints and write their quizzes. */
export async function ensureWeeklySaintQuiz(date = comingSundayYmd()): Promise<void> {
  try {
    const stored = await storedSaintQuiz(date);
    if (stored) {
      // ONE REWRITE for a set written before the repeat check (owner,
      // 2026-12-14: John of the Cross's quiz asked about The Spiritual
      // Canticle twice). Sets written since are checked as they're written,
      // so this can't loop.
      const before = stored.createdAt < "2026-12-14T00:00:00.000Z";
      const repeats = before && stored.saints.some((x) => !!repeatsItself(stored.days[`saint-${x.md}`] ?? [], x.name));
      if (!repeats) {
        if (stored.saints.length >= MAX_SAINTS || Date.now() - (lastTry.get(date) ?? 0) < RETRY_MS) return;
        lastTry.set(date, Date.now());
        await fillStoredWeek(date, stored);
        return;
      }
      logger.info({ date }, "[study-plan] rewriting a saint set with a repeated question");
    }
    if (Date.now() - (lastTry.get(date) ?? 0) < RETRY_MS) return;
    lastTry.set(date, Date.now());
    const { loaded, saints } = await weekSaints(date);
    if (!loaded) return; // never freeze a saintless week because a fetch failed
    const ok = await writeSaintQuiz(date, saints);
    logger.info({ date, ok, saints: saints.map((s) => s.md) }, "[study-plan] saints for the week");
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err), date }, "[study-plan] weekly check failed");
  }
}

/** The plan to show: the stored saints when there are any, else today's pick (no quizzes yet). */
export async function planFor(sundayDate: string): Promise<{ plan: StudyPlan; saintDays: Record<string, QuizQuestion[]> }> {
  const stored = await storedSaintQuiz(sundayDate).catch(() => null);
  if (stored) return { plan: layOut(sundayDate, stored.saints), saintDays: stored.days };
  const { saints } = await weekSaints(sundayDate);
  return { plan: layOut(sundayDate, saints.map(kept)), saintDays: {} };
}
