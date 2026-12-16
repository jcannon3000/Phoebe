/**
 * THE SAINTS COURSE (owner, 2026-12-12: "Duolingo has like a course, and you
 * work through it … group saints … different modules with the different
 * saints" · "make sure major feasts are there too"). The path is
 * saintsCourse.data.ts; this is everything that serves it.
 *
 * A LESSON is one saint (or feast): their Forward Movement page in Phoebe's
 * reader, then four questions — the feast-day lesson, untied from a date.
 *
 * QUESTIONS ARE WRITTEN ONCE PER LESSON, EVER, the first time anyone opens
 * it, and stored; only the questions are kept, never the life (read in
 * memory, exactly as the week's saints are — studyWeekPlan). That is one AI
 * call per lesson for the life of the course (277 at most), not one a person.
 * In-flight calls are shared and a failed one waits before it is tried again,
 * so a busy lesson can't fan out into many calls.
 */
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { askOpenAi } from "../routes/routine-interview";
import { kalendar, bioText, FM_ROOT } from "./studyWeekPlan";
import {
  cleanQuestion, settleQuestions, usesShould, questionText, runsOf, borrowedRun, repeatsItself, QUIZ_LENGTH, STUDY_QUIZ_MODEL, type QuizQuestion,
} from "./studyQuiz";
import { SAINTS_COURSE, LESSON_NAME } from "./saintsCourse.data";
import { WRITTEN_LESSON_QUIZZES } from "./saintsCourseQuizzes.data";
import { logger } from "./logger";

export type CourseLesson = { slug: string; name: string; url: string };
export type CourseUnitOut = { key: string; title: string; emoji: string; blurb: string; lessons: CourseLesson[] };

const ALL_SLUGS = new Set(SAINTS_COURSE.flatMap((u) => u.slugs));
export const isCourseSlug = (slug: string): boolean => ALL_SLUGS.has(slug);

/** The whole path, as the app draws it. Static: no calendar read needed. */
export function courseOutline(): CourseUnitOut[] {
  return SAINTS_COURSE.map((u) => ({
    key: u.key, title: u.title, emoji: u.emoji, blurb: u.blurb,
    lessons: u.slugs.map((slug) => ({ slug, name: LESSON_NAME[slug] ?? slug, url: `${FM_ROOT}/calendar/${slug}` })),
  }));
}

let tableReady: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  tableReady ??= db.execute(sql`
    CREATE TABLE IF NOT EXISTS saint_course_quizzes (
      slug TEXT PRIMARY KEY,
      quiz JSONB NOT NULL,
      model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(() => undefined).catch((err) => { tableReady = null; throw err; });
  return tableReady;
}

/**
 * WHICH PROMPT WROTE IT. "+v2" = the read-it-to-answer-it prompt (owner,
 * 2026-12-12: "too easy … im getting them all right without reading them").
 * A lesson written before it is rewritten ONCE, the next time anyone opens
 * it, and the new set is then everyone's; if that rewrite fails the old set
 * is served rather than nothing.
 */
const PROMPT_TAG = "+v2";
const modelTag = () => `${STUDY_QUIZ_MODEL}${PROMPT_TAG}`;

/**
 * ONE SET OF QUESTIONS PER SAINT (owner, 2026-12-15: "you will have to
 * reconcile that some quizes from the saint module will be taken as a weekly
 * quiz" · "make sure you save those questions so that they wont be loaded
 * again"). A saint who is both a course lesson and one of a week's saints
 * has one set, saved here under the lesson's slug, and the week uses it too
 * (studyWeekPlan writeSaintQuiz). Whichever comes first writes it; the other
 * reads it; neither calls the model a second time.
 */
export const slugOfSaintUrl = (url: string): string => (url.split("/calendar/")[1] ?? "").replace(/[#?].*$/, "").replace(/\/$/, "");

/**
 * WRITTEN AHEAD, SHIPPED WITH THE SERVER (owner, 2026-12-16: "do all the
 * saints quiz questions … so that they're all preloaded on the server. And
 * we don't have to do it through the AI API"). saintsCourseQuizzes.data.ts
 * holds a set for each lesson, written from its life and checked against it
 * by the same rules as the model's (no five-word run borrowed, no "should",
 * four shapes). Where a lesson has one, it is THE set: course and week alike,
 * no table, no call. The model path below stays for any lesson without one.
 */
function writtenSet(slug: string): QuizQuestion[] | null {
  const qs = WRITTEN_LESSON_QUIZZES[slug];
  return Array.isArray(qs) && qs.length >= QUIZ_LENGTH ? (qs as QuizQuestion[]) : null;
}

/** A lesson's current set as written (unsettled), for the week to reuse. */
export async function rawCurrentLessonQuiz(slug: string): Promise<QuizQuestion[] | null> {
  if (!isCourseSlug(slug)) return null;
  const written = writtenSet(slug);
  if (written) return written;
  await ensureTable();
  const r = await db.execute(sql`SELECT quiz, model FROM saint_course_quizzes WHERE slug = ${slug}`);
  const row = (r.rows as Array<Record<string, unknown>>)[0];
  if (!row || !String(row["model"] ?? "").endsWith(PROMPT_TAG)) return null;
  const v = row["quiz"];
  const qs = (typeof v === "string" ? JSON.parse(v) : v) as QuizQuestion[];
  return Array.isArray(qs) && qs.length >= QUIZ_LENGTH ? qs : null;
}

/** Save a set written for the week as this lesson's own, unless it has a current one. */
export async function saveLessonQuiz(slug: string, qs: QuizQuestion[]): Promise<void> {
  if (!isCourseSlug(slug) || qs.length < QUIZ_LENGTH) return;
  await ensureTable();
  await db.execute(sql`
    INSERT INTO saint_course_quizzes (slug, quiz, model)
    VALUES (${slug}, ${JSON.stringify(qs.slice(0, QUIZ_LENGTH))}::jsonb, ${modelTag()})
    ON CONFLICT (slug) DO UPDATE SET quiz = EXCLUDED.quiz, model = EXCLUDED.model
    WHERE NOT (saint_course_quizzes.model LIKE ${"%" + PROMPT_TAG})`);
}

/** The newest week's set for this saint, as written, if any week had them. */
async function weekSetFor(slug: string): Promise<QuizQuestion[] | null> {
  try {
    const r = await db.execute(sql`
      SELECT saints, quiz FROM study_saint_quizzes
      WHERE saints::text LIKE ${"%/calendar/" + slug + "%"}
      ORDER BY sunday_date DESC LIMIT 4`);
    for (const row of r.rows as Array<Record<string, unknown>>) {
      const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
      const saints = (parse(row["saints"]) ?? []) as Array<{ md: string; url: string }>;
      const quiz = (parse(row["quiz"]) ?? {}) as Record<string, QuizQuestion[]>;
      const s = saints.find((x) => slugOfSaintUrl(x.url) === slug);
      const qs = s ? quiz[`saint-${s.md}`] : null;
      if (Array.isArray(qs) && qs.length >= QUIZ_LENGTH) return qs;
    }
  } catch { /* no weeks table yet */ }
  return null;
}

async function lessonRow(slug: string): Promise<{ qs: QuizQuestion[]; current: boolean } | null> {
  const qs = await storedLessonQuiz(slug);
  if (!qs) return null;
  const r = await db.execute(sql`SELECT model FROM saint_course_quizzes WHERE slug = ${slug}`);
  const model = String((r.rows as Array<Record<string, unknown>>)[0]?.["model"] ?? "");
  return { qs, current: model.endsWith(PROMPT_TAG) };
}

export async function storedLessonQuiz(slug: string): Promise<QuizQuestion[] | null> {
  const written = writtenSet(slug);
  if (written) return settleQuestions(written);
  await ensureTable();
  const r = await db.execute(sql`SELECT quiz FROM saint_course_quizzes WHERE slug = ${slug}`);
  const row = (r.rows as Array<Record<string, unknown>>)[0];
  if (!row) return null;
  const v = row["quiz"];
  const qs = (typeof v === "string" ? JSON.parse(v) : v) as QuizQuestion[];
  return Array.isArray(qs) ? settleQuestions(qs) : null;
}

const COURSE_SYSTEM = `You write short, warm quizzes for a Christian prayer app. Each quiz follows one entry in the Episcopal Church's calendar — usually the life of a saint, sometimes a feast of the church year (then the quiz is about the feast's story and meaning) — and checks that the reader understood what they just read. The readers are thoughtful adults, so make the questions a little demanding: ask WHY something mattered, how one part of the story led to another, or what it shows about faith — not only a date or a place. Wrong options must be plausible to someone who skimmed. Never trivia, never trick questions, never shaming.

ANSWERABLE ONLY BY READING. Someone who knows Christianity in general but has not read this text must NOT be able to pick the answer. So:
- Ask about what is particular to THIS life or feast: a decision, a turning point, a person, a place, a work, a cause and its effect, as this text tells it.
- Every option must sound equally good. Never make the right one the only devout, generous or faith-filled option while the wrong ones are selfish, worldly or cynical: all three are admirable, true-sounding things a saint might have done or believed, and only the text tells them apart (use what someone else in the church's history did, or a different part of this life put in the wrong place).
- Options alike in length, tone and grammar, so none stands out.
- In the blank, the missing word is a specific detail from the text (a name, place, office, work or number), and the other three bank words are the same kind of thing.
- True/false: about half are false, made false by changing one specific detail (who, where, which, what came first), never by turning a virtue into a vice.

THE MOST IMPORTANT RULE: write every word yourself. Never quote the text. Never copy a phrase from it, and never reuse any run of four or more consecutive words from it. Restate ideas plainly in your own words. Names, places, titles of books and well-known terms are fine.

FOUR DIFFERENT THINGS. Each question turns on a different fact, event or idea. Never ask the same fact twice in another shape (a choice and then a true/false about the same work, place or deed).

Never use the word "should" anywhere — not in a prompt, statement, sentence, option or explanation.

Write exactly four questions: 1) a "choice" question, 2) a "blank" question, 3) a "truefalse" question, 4) a second "choice" question on a different part of the text. Every question has one right answer; never ask an open-ended or personal question.

Shapes:
- choice: {"type":"choice","prompt":"…?","options":["…","…","…"],"answer":<index of the correct option>,"explain":"one short sentence"}  (3 options, each under 12 words, only one clearly right)
- blank: {"type":"blank","before":"…","after":"…","answer":"oneword","bank":["oneword","…","…","…"],"explain":"one short sentence"}  (YOUR OWN sentence with one key word missing between "before" and "after"; the answer is a single word; the bank holds the answer plus three plausible single words)
- truefalse: {"type":"truefalse","statement":"…","answer":true|false,"explain":"one short sentence"}

Keep every prompt and statement under 25 words. Respond with ONLY a JSON object: {"questions":[ …four questions… ]}.`;

async function writeLessonQuiz(slug: string): Promise<QuizQuestion[] | null> {
  const all = await kalendar();
  const e = all.find((x) => x.slug === slug && x.kalendar === "lff2022") ?? all.find((x) => x.slug === slug);
  const life = e ? bioText(e) : "";
  if (life.length < 300) { logger.warn({ slug }, "[saints-course] no life to read"); return null; }
  const source = runsOf(life);
  const user = `### ${LESSON_NAME[slug] ?? slug}\n${life}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await askOpenAi(COURSE_SYSTEM, user, 2500, STUDY_QUIZ_MODEL);
    if (!r.ok) { logger.warn({ slug, error: r.error }, "[saints-course] quiz call failed"); return null; }
    const raw = Array.isArray(r.data?.questions) ? r.data.questions : [];
    const qs = (raw.map(cleanQuestion).filter(Boolean) as QuizQuestion[])
      .filter((q) => q.type !== "reflect" && !usesShould(q));
    let bad: string | null = qs.length < QUIZ_LENGTH ? "short" : null;
    for (const q of qs) { if (bad) break; const b = borrowedRun(questionText(q), source); if (b) bad = `borrowed:${b}`; }
    const rep = bad ? null : repeatsItself(qs.slice(0, QUIZ_LENGTH), LESSON_NAME[slug] ?? slug);
    if (rep) { logger.warn({ slug, attempt, rep }, "[saints-course] two questions on one fact"); if (attempt === 0) bad = `repeat:${rep}`; }
    if (bad) { logger.warn({ slug, attempt, bad }, "[saints-course] rejected a quiz"); continue; }
    const keep = qs.slice(0, QUIZ_LENGTH);
    await ensureTable();
    await db.execute(sql`
      INSERT INTO saint_course_quizzes (slug, quiz, model)
      VALUES (${slug}, ${JSON.stringify(keep)}::jsonb, ${modelTag()})
      ON CONFLICT (slug) DO UPDATE SET quiz = EXCLUDED.quiz, model = EXCLUDED.model
      WHERE NOT (saint_course_quizzes.model LIKE ${"%" + PROMPT_TAG})`);
    return (await storedLessonQuiz(slug)) ?? keep;
  }
  return null;
}

const inFlight = new Map<string, Promise<QuizQuestion[] | null>>();
const failedAt = new Map<string, number>();
const RETRY_MS = 10 * 60 * 1000;

/** A lesson's questions: stored, or written now (once) — null if they can't be had yet. */
export async function lessonQuiz(slug: string): Promise<QuizQuestion[] | null> {
  if (!isCourseSlug(slug)) return null;
  const written = writtenSet(slug);
  if (written) return settleQuestions(written);
  const row = await lessonRow(slug);
  if (row?.current) return row.qs;
  const stored = row?.qs ?? null;
  if (Date.now() - (failedAt.get(slug) ?? 0) < RETRY_MS) return stored;
  // A week already asked about this saint: those questions, saved, no call.
  const fromWeek = await weekSetFor(slug);
  if (fromWeek) {
    await saveLessonQuiz(slug, fromWeek);
    const now = await lessonRow(slug);
    if (now?.current) return now.qs;
  }
  let p = inFlight.get(slug);
  if (!p) {
    p = writeLessonQuiz(slug)
      .catch((err) => { logger.warn({ slug, err: err instanceof Error ? err.message : String(err) }, "[saints-course] write failed"); return null; })
      .then((qs) => { if (!qs) failedAt.set(slug, Date.now()); return qs ?? stored; })
      .finally(() => inFlight.delete(slug));
    inFlight.set(slug, p);
  }
  return p;
}
