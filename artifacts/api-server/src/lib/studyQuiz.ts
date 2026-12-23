/**
 * THE STUDY WEEK'S QUIZZES (owner, 2026-12-10, admin-only for now).
 *
 * The coming Sunday's Bible study is walked through across the week: Big
 * Picture on Monday, Deeper Meaning on Wednesday, Invitation on Friday, each
 * read on the publisher's own page in Phoebe's reader. Tuesday, Thursday and
 * Saturday are a four-question quiz on the day before (was three; owner,
 * 2026-12-10: "lets see what happens if you do 4 questions").
 *
 * "us ai to come up with quiz questions" · "i think you should use the open ai
 * version" · "dont use any of their language in the quiz".
 *
 * So the model reads the three movements IN MEMORY (bibleStudyTextsFor) and
 * writes questions in Phoebe's own words. Only the questions are stored. As a
 * backstop to the prompt, any question that repeats five or more words in a
 * row from the study is rejected, and the whole set is asked for again once.
 * A fill-in-the-blank is a sentence the model wrote itself, never a line of
 * theirs with a word taken out.
 */

import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { askOpenAi } from "../routes/routine-interview";
import { bibleStudyFor, bibleStudyTextsFor, type StudyPartKey } from "./bibleStudy";
import { lookupLessonVerses } from "./scriptureService";
import { logger } from "./logger";
import { ensureWeeklySaintQuiz } from "./studyWeekPlan";

export type QuizQuestion =
  | { type: "choice"; prompt: string; options: string[]; answer: number; explain: string }
  | { type: "blank"; before: string; after: string; answer: string; bank: string[]; explain: string }
  | { type: "truefalse"; statement: string; answer: boolean; explain: string }
  | { type: "reflect"; prompt: string };

export type StudyQuiz = {
  sundayDate: string;
  studyUrl: string;
  studyTitle: string;
  days: Record<StudyPartKey, QuizQuestion[]>;
  createdAt: string;
};

/**
 * THE BETTER MODEL (owner, 2026-12-10: "use the better of the models"). The
 * full gpt-5.6 (sol), not the routine interview's cheaper luna: this runs once
 * a week, so the cost is a few cents a month, and the questions are read by
 * everyone who takes the quiz. askOpenAi falls back to its default model if
 * the account cannot see this one.
 */
export const STUDY_QUIZ_MODEL = process.env.STUDY_QUIZ_MODEL || "gpt-5.6-sol";

const PARTS: StudyPartKey[] = ["big", "deeper", "invitation"];
/** Questions per quiz day. */
export const QUIZ_LENGTH = 4;

const PART_NAME: Record<StudyPartKey, string> = { big: "Big Picture", deeper: "Deeper Meaning", invitation: "Invitation" };

const SYSTEM = `You write short, warm quizzes for a Christian prayer app. Each quiz follows one section of a weekly Bible study and checks that the reader understood it. The readers are thoughtful adults who just read the section, so make the questions a little demanding: ask about WHY something matters, how ideas connect, what the passage implies, or how the study interprets it, not just what a word or name was. Wrong options must be plausible to someone who skimmed. Still never trivia, never trick questions, never shaming.

THE MOST IMPORTANT RULE: write every word yourself. Never quote the study. Never copy a phrase from it, and never reuse any run of four or more consecutive words from it. Restate ideas plainly in your own simple words. Bible book names and well-known names (Mary, Gabriel, Jesus) are fine.

EACH SECTION'S QUIZ STANDS ALONE. The reader reads one section a day and takes its quiz right after, without having read the others. So a section's questions about the study must be answerable from THAT section's text alone: before writing each one, find the sentence in that section that settles it, and if it is only in another section, ask something else. Never ask about the study's background, key terms, closing prayer or author.

For each of the three sections write exactly four questions:
- every section: 1) a "choice" question, 2) a "blank" question, 3) a "truefalse" question, 4) a "choice" question about THE PASSAGE ITSELF (the Bible text given under "### passage"), not the study: what happens in it, who says what, what an image or promise in it means. Ask a different thing in each of the three sections. If no passage is given, make the fourth question a second "choice" question on a different idea in the section. Every question has one right answer; never ask an open-ended or personal question. Within a section, each question turns on a different fact or idea: never the same one twice in another shape.

Shapes:
- choice: {"type":"choice","prompt":"…?","options":["…","…","…"],"answer":<index of the correct option>,"explain":"one short sentence"}  (3 options, each under 12 words, only one clearly right)
- blank: {"type":"blank","before":"…","after":"…","answer":"oneword","bank":["oneword","…","…","…"],"explain":"one short sentence"}  (YOUR OWN sentence summing up an idea, with one key word missing between "before" and "after"; the answer is a single word; the bank holds the answer plus three plausible single words, in any order)
- truefalse: {"type":"truefalse","statement":"…","answer":true|false,"explain":"one short sentence"}

Never use the word "should" anywhere — not in a prompt, statement, sentence, option or explanation. Ask what the study or passage says, means or invites, never what a reader should do or think.

Keep every prompt and statement under 25 words. Respond with ONLY this JSON:
{"big":[q,q,q,q],"deeper":[q,q,q,q],"invitation":[q,q,q,q]}`;

// ─── validation ──────────────────────────────────────────────────────────────

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "";
}

/**
 * THE RIGHT ANSWER IS NOT ALWAYS FIRST (owner, 2026-12-12: "these questions
 * are a little too easy on the feasts, im getting them all right without
 * reading them"). The model puts the right option first and the blank's word
 * first in its bank almost every time — every stored saint question checked
 * that day had answer 0 — so tapping the top choice won without reading.
 *
 * Applied where stored quizzes are READ (storedStudyQuiz, storedSaintQuiz,
 * storedLessonQuiz), so what is served and what is graded are the same
 * order, and every quiz already written is fixed with no rewrite. Seeded by
 * the question's own words: everyone sees the same order, every time.
 */
export function settleQuestions(qs: QuizQuestion[]): QuizQuestion[] {
  return qs.map(settleQuestion);
}
function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function seededOrder(n: number, seed: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  let s = seed || 1;
  for (let i = n - 1; i > 0; i--) {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    const j = s % (i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order;
}
function settleQuestion(q: QuizQuestion): QuizQuestion {
  if (q.type === "choice") {
    const order = seededOrder(q.options.length, seedOf(q.prompt));
    return { ...q, options: order.map((i) => q.options[i]!), answer: order.indexOf(q.answer) };
  }
  if (q.type === "blank") {
    const order = seededOrder(q.bank.length, seedOf(q.before + q.after));
    return { ...q, bank: order.map((i) => q.bank[i]!) };
  }
  return q;
}

export function cleanQuestion(v: any): QuizQuestion | null {
  if (!v || typeof v !== "object") return null;
  if (v.type === "choice") {
    const options = Array.isArray(v.options) ? v.options.map((o: unknown) => str(o, 120)).filter(Boolean) : [];
    const answer = Number(v.answer);
    const prompt = str(v.prompt, 240);
    if (!prompt || options.length < 2 || options.length > 4 || !Number.isInteger(answer) || answer < 0 || answer >= options.length) return null;
    return { type: "choice", prompt, options, answer, explain: str(v.explain, 240) };
  }
  if (v.type === "blank") {
    const answer = str(v.answer, 40);
    const bank = Array.isArray(v.bank) ? v.bank.map((o: unknown) => str(o, 40)).filter(Boolean) : [];
    if (!answer || /\s/.test(answer)) return null;
    if (!bank.some((b: string) => b.toLowerCase() === answer.toLowerCase())) bank.push(answer);
    const uniq = [...new Map(bank.map((b: string) => [b.toLowerCase(), b])).values()].slice(0, 5);
    const before = str(v.before, 200);
    const after = str(v.after, 200);
    if (!before && !after) return null;
    if (uniq.length < 2) return null;
    return { type: "blank", before, after, answer, bank: uniq as string[], explain: str(v.explain, 240) };
  }
  if (v.type === "truefalse") {
    const statement = str(v.statement, 240);
    if (!statement || typeof v.answer !== "boolean") return null;
    return { type: "truefalse", statement, answer: v.answer, explain: str(v.explain, 240) };
  }
  // No "reflect" any more (owner, 2026-12-10: "dont have open ended
  // questions"): one the model writes anyway is dropped, and a set left short
  // is asked for again.
  return null;
}

/** Every word a question shows a reader, for the overlap check. */
/**
 * NO "SHOULD" (owner, 2026-12-10: "please also dont use \"should\" in
 * questions"). Asked of the model, and checked here: a question that uses it
 * anywhere — prompt, options, explanation — is dropped, which makes the set
 * short and so rejected and written again.
 */
export function usesShould(q: QuizQuestion): boolean {
  return /\bshould\b/i.test(questionText(q));
}

export function questionText(q: QuizQuestion): string {
  switch (q.type) {
    case "choice": return [q.prompt, ...q.options, q.explain].join(" ");
    case "blank": return [q.before, q.answer, q.after, q.explain].join(" ");
    case "truefalse": return [q.statement, q.explain].join(" ");
    case "reflect": return q.prompt;
  }
}

/**
 * TWO QUESTIONS ON ONE FACT (owner, 2026-12-14: "Today for John of the Cross
 * two questions were very similar" — a choice "how did John respond to his
 * confinement in Toledo? He composed much of The Spiritual Canticle" and a
 * true/false "John wrote most of The Spiritual Canticle while imprisoned").
 *
 * Each question's FACT is what it asserts once answered: a choice's prompt with
 * its right option, a blank's whole sentence, a true/false's statement. Two
 * facts repeat when they share a named thing (a run of two or more capitalised
 * words — a work, a place, a person — that isn't the subject's own name), or
 * when most of their longer words are the same. Returns what they share, or
 * null. The writers ask once more on a repeat; a second repeat is let through
 * with a warning rather than leave the day with no quiz.
 */
function factOf(q: QuizQuestion): string {
  switch (q.type) {
    case "choice": return `${q.prompt} ${q.options[q.answer] ?? ""}`;
    case "blank": return `${q.before} ${q.answer} ${q.after}`;
    case "truefalse": return q.statement;
    case "reflect": return q.prompt;
  }
}
const FACT_STOP = new Set(["about", "after", "their", "there", "which", "while", "would", "these", "those", "where", "other", "being", "through", "because", "between", "during", "before", "under", "again", "still", "every", "whose", "himself", "herself", "themselves"]);
function namedThings(s: string, ignore: Set<string>): string[] {
  const out: string[] = [];
  const re = /\b([A-Z][\w’']+(?:\s+(?:of|the|de|la|von|van|and)?\s*[A-Z][\w’']+)+)/g;
  for (const m of s.matchAll(re)) {
    const parts = words(m[1]!).filter((w) => !["of", "the", "de", "la", "von", "van", "and"].includes(w));
    if (parts.length >= 2 && !parts.every((w) => ignore.has(w))) out.push(parts.filter((w) => !ignore.has(w)).join(" ") || parts.join(" "));
  }
  return out;
}
export function repeatsItself(qs: QuizQuestion[], subject = "", opts: { names?: boolean } = {}): string | null {
  const ignore = new Set(words(subject));
  const facts = qs.map((q) => {
    const f = factOf(q);
    const long = new Set(words(f).filter((w) => w.length >= 5 && !FACT_STOP.has(w) && !ignore.has(w)));
    return { names: opts.names === false ? [] : namedThings(f, ignore), long };
  });
  for (let i = 0; i < facts.length; i++) {
    for (let j = i + 1; j < facts.length; j++) {
      const a = facts[i]!, b = facts[j]!;
      const name = a.names.find((n) => b.names.includes(n));
      if (name) return `${i + 1}&${j + 1}:${name}`;
      const shared = [...a.long].filter((w) => b.long.has(w));
      const union = new Set([...a.long, ...b.long]).size;
      if (shared.length >= 4 && shared.length / Math.max(1, union) >= 0.45) return `${i + 1}&${j + 1}:${shared.join(",")}`;
    }
  }
  return null;
}

function words(s: string): string[] {
  return s.toLowerCase().replace(/[’']/g, "").split(/[^a-z0-9]+/).filter(Boolean);
}

const RUN = 5;
export function runsOf(s: string): Set<string> {
  const w = words(s);
  const out = new Set<string>();
  for (let i = 0; i + RUN <= w.length; i++) out.add(w.slice(i, i + RUN).join(" "));
  return out;
}

/** The first run of RUN words a question shares with the study, if any. */
export function borrowedRun(question: string, source: Set<string>): string | null {
  for (const r of runsOf(question)) if (source.has(r)) return r;
  return null;
}

// ─── the table ───────────────────────────────────────────────────────────────

/**
 * migrate.ts creates study_quizzes too; this is the same idempotent CREATE,
 * run once per process, so the quizzes never depend on which of the two
 * shipped first.
 */
let tableReady: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  tableReady ??= db.execute(sql`
    CREATE TABLE IF NOT EXISTS study_quizzes (
      sunday_date TEXT PRIMARY KEY,
      study_url TEXT NOT NULL,
      study_title TEXT NOT NULL DEFAULT '',
      quiz JSONB NOT NULL,
      model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_by INTEGER REFERENCES users(id) ON DELETE SET NULL
    )`).then(() => undefined, (err) => { tableReady = null; throw err; });
  return tableReady;
}

// ─── generation ──────────────────────────────────────────────────────────────

export type GenerateResult = { ok: true; quiz: StudyQuiz } | { ok: false; error: string };

export async function generateStudyQuiz(sundayDate: string, userId: number | null): Promise<GenerateResult> {
  const study = await bibleStudyTextsFor(sundayDate).catch(() => null);
  if (!study) return { ok: false, error: "no_study" };
  const source = runsOf(PARTS.map((k) => study.texts[k]).join(" "));
  // THE PASSAGE ITSELF (owner, 2026-12-10: "could there also be a question in
  // each about the passage itself?"). Read from the local Bible, in memory —
  // a public-domain text, so it is not held to the no-borrowing rule the
  // study's own words are.
  const wordRef = (await bibleStudyFor(sundayDate).catch(() => null))?.wordRef ?? null;
  const verses = wordRef ? lookupLessonVerses(wordRef) : null;
  const passage = verses && verses.length ? verses.map((v) => v.text).join(" ") : "";
  const user = (passage ? `### passage — ${wordRef}\n${passage}\n\n` : "")
    + PARTS.map((k) => `### ${k} — ${PART_NAME[k]}\n${study.texts[k] || "(missing)"}`).join("\n\n");

  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await askOpenAi(SYSTEM, user, 4000, STUDY_QUIZ_MODEL);
    if (!r.ok) return { ok: false, error: r.error };
    const days = {} as Record<StudyPartKey, QuizQuestion[]>;
    let borrowed: string | null = null;
    let short = false;
    for (const k of PARTS) {
      const qs = (Array.isArray(r.data?.[k]) ? r.data[k] : []).map(cleanQuestion).filter((q: QuizQuestion | null): q is QuizQuestion => !!q && !usesShould(q));
      if (qs.length < QUIZ_LENGTH) short = true;
      for (const q of qs) borrowed = borrowed ?? borrowedRun(questionText(q), source);
      days[k] = qs.slice(0, QUIZ_LENGTH);
      const rep = repeatsItself(days[k], "", { names: false });
      if (rep && attempt === 0) short = true;
      if (rep) logger.warn({ sundayDate, part: k, attempt, rep }, "[study-quiz] two questions on one fact");
    }
    if (borrowed || short) {
      logger.warn({ sundayDate, attempt, borrowed, short }, "[study-quiz] rejected a generated set");
      continue;
    }
    const quiz: StudyQuiz = {
      sundayDate,
      studyUrl: study.url,
      studyTitle: study.title,
      days,
      createdAt: new Date().toISOString(),
    };
    await ensureTable();
    await db.execute(sql`
      INSERT INTO study_quizzes (sunday_date, study_url, study_title, quiz, model, created_by)
      VALUES (${sundayDate}, ${study.url}, ${study.title}, ${JSON.stringify(days)}::jsonb,
              ${STUDY_QUIZ_MODEL}, ${userId})
      ON CONFLICT (sunday_date) DO UPDATE SET
        study_url = EXCLUDED.study_url, study_title = EXCLUDED.study_title, quiz = EXCLUDED.quiz,
        model = EXCLUDED.model, created_by = EXCLUDED.created_by, created_at = NOW()`);
    return { ok: true, quiz };
  }
  return { ok: false, error: "quiz_rejected" };
}

// ─── once a week ─────────────────────────────────────────────────────────────

/**
 * ONE AI CALL A WEEK (owner, 2026-12-10: "we just want the ai api call once a
 * week to make the questions").
 *
 * Nothing a person does triggers it: there is no button. Every hour the server
 * looks at the coming Sunday (the one after, on a Sunday itself). If that
 * week's quizzes are already stored, it does nothing. If the study is
 * published and they aren't, it writes them, which happens once per Sunday.
 * A failure (study not out yet, no credits) waits six hours before the next
 * try, so a broken key cannot turn into a call every hour.
 */
const lastTry = new Map<string, number>();
const RETRY_MS = 6 * 60 * 60 * 1000;

export function comingSundayYmd(now = new Date()): string {
  const ny = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const dow = ny.getDay();
  ny.setDate(ny.getDate() + (dow === 0 ? 7 : 7 - dow));
  const p = (n: number) => String(n).padStart(2, "0");
  return `${ny.getFullYear()}-${p(ny.getMonth() + 1)}-${p(ny.getDate())}`;
}

export async function ensureWeeklyStudyQuiz(): Promise<void> {
  const date = comingSundayYmd();
  try {
    const have = await storedStudyQuiz(date);
    // A set written before open-ended questions were taken out is written
    // again, once — the one exception to one call a week.
    const hasOpen = !!have && Object.values(have.days).some((qs) => qs.some((q) => q.type === "reflect"));
    // Likewise a set from before quizzes grew to four questions. A new set is
    // only ever stored with QUIZ_LENGTH a day, so this can't repeat.
    const tooShort = !!have && Object.values(have.days).some((qs) => qs.length < QUIZ_LENGTH);
    // And a set written before "should" was ruled out (owner, 2026-12-10).
    const saysShould = !!have && Object.values(have.days).some((qs) => qs.some(usesShould));
    if (have && !hasOpen && !tooShort && !saysShould) return;
    const last = lastTry.get(date) ?? 0;
    if (Date.now() - last < RETRY_MS) return;
    lastTry.set(date, Date.now());
    const r = await generateStudyQuiz(date, null);
    if (r.ok) logger.info({ date }, "[study-quiz] wrote this week's quizzes");
    else logger.warn({ date, error: r.error }, "[study-quiz] could not write this week's quizzes");
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err), date }, "[study-quiz] weekly check failed");
  }
}

let started = false;
export function startStudyQuizScheduler(): void {
  if (started) return;
  started = true;
  // The week's saints ride the same clock (lib/studyWeekPlan).
  const tick = () => { void ensureWeeklyStudyQuiz(); void ensureWeeklySaintQuiz(); };
  setTimeout(tick, 2 * 60 * 1000);
  setInterval(tick, 60 * 60 * 1000);
}

export async function storedStudyQuiz(sundayDate: string): Promise<StudyQuiz | null> {
  await ensureTable();
  const r = await db.execute(sql`
    SELECT sunday_date, study_url, study_title, quiz, created_at
    FROM study_quizzes WHERE sunday_date = ${sundayDate}`);
  const row = (r.rows as Array<Record<string, unknown>>)[0];
  if (!row) return null;
  const raw = (typeof row["quiz"] === "string" ? JSON.parse(row["quiz"] as string) : row["quiz"]) as Record<StudyPartKey, QuizQuestion[]>;
  const days = Object.fromEntries(Object.entries(raw).map(([k, qs]) => [k, Array.isArray(qs) ? settleQuestions(qs) : qs])) as Record<StudyPartKey, QuizQuestion[]>;
  return {
    sundayDate: String(row["sunday_date"]),
    studyUrl: String(row["study_url"]),
    studyTitle: String(row["study_title"] ?? ""),
    days,
    createdAt: new Date(row["created_at"] as string).toISOString(),
  };
}
