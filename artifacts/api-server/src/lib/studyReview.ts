/**
 * THE SUNDAY REVIEW'S OWN QUESTIONS (owner, 2026-12-13).
 *
 * The review began as one question lifted from each day's quiz (2026-12-12).
 * Out of their day those questions lost their context: "I got a question that
 * was like the household was devoted to prayer, fill in the blank, but I
 * hadn't just done that reading, so I don't know the context. Or Francis,
 * just first name, it could be Saint Francis of Assisi or Francis de Sales.
 * ... also maybe make it a little more thematic."
 *
 * So the review is written for itself, once a week, from the same texts the
 * week's quizzes were written from (the study's three movements, Sunday's
 * passage, the week's saints' lives), read in memory as before. Every
 * question stands on its own: it names the reading it comes from and names
 * each person in full. Some tie two readings of the week together. Copying
 * is held to the same no-borrowing rule.
 *
 * Written the first time the week's quizzes are asked for on its Saturday or
 * Sunday (one call a week, like the rest); until then, and if the call fails,
 * the review falls back to one question from each day (lib/studyScores).
 */
import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { askOpenAi } from "../routes/routine-interview";
import { bibleStudyFor, bibleStudyTextsFor } from "./bibleStudy";
import { lookupLessonVerses } from "./scriptureService";
import { logger } from "./logger";
import { cleanQuestion, usesShould, runsOf, borrowedRun, questionText, settleQuestions, repeatsItself, STUDY_QUIZ_MODEL, type QuizQuestion } from "./studyQuiz";
import { planFor, weekCandidates } from "./studyWeekPlan";

export const REVIEW_LENGTH = 6;
const MODEL = STUDY_QUIZ_MODEL;

let tableReady: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  tableReady ??= db.execute(sql`
    CREATE TABLE IF NOT EXISTS study_review_quizzes (
      sunday_date TEXT PRIMARY KEY,
      quiz JSONB NOT NULL,
      model TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`).then(() => undefined).catch((err) => { tableReady = null; throw err; });
  return tableReady;
}

export async function storedReviewQuiz(sundayDate: string): Promise<QuizQuestion[] | null> {
  await ensureTable();
  const r = await db.execute(sql`SELECT quiz FROM study_review_quizzes WHERE sunday_date = ${sundayDate}`);
  const row = (r.rows as Array<Record<string, unknown>>)[0];
  if (!row) return null;
  const v = typeof row["quiz"] === "string" ? JSON.parse(row["quiz"] as string) : row["quiz"];
  return Array.isArray(v) && v.length ? settleQuestions(v as QuizQuestion[]) : null;
}

const SYSTEM = `You write the Sunday review quiz for a Christian prayer app. Through the week the reader studied this Sunday's Bible passage in three movements (Big Picture, Deeper Meaning, Invitation) and read the lives of a few saints the Episcopal Church remembers. Today is Sunday: this quiz looks back over the whole week.

EVERY QUESTION STANDS ON ITS OWN. The reader may have done these readings days ago, so:
- Name the reading each question comes from, in the question itself: "In this week's Gospel, ...", "The study's Deeper Meaning ...", "In the life of Francis de Sales, ...".
- Name every person in full the first time, with who they were when it helps: "Francis de Sales, bishop of Geneva", never "Francis". Never "he", "she", "they" or "the household" without saying whose.
- A fill-in-the-blank sentence carries its own context: who, which reading, what situation.

MAKE IT THEMATIC. Find the thread that runs through this week (what Sunday's passage is about, and how the saints' lives echo or embody it). Write ${REVIEW_LENGTH} questions:
- at least two on Sunday's passage and the study of it,
- at least one on each saint given,
- at least two that connect two readings: a saint's life and the passage, or two saints, around that thread.
Mix the shapes: about half "choice", the rest "blank" and "truefalse".

Still answerable only by having read: about what is particular to these texts, never what any Christian could guess. Every option equally admirable and alike in length and tone; true/false made false by changing one specific detail.

THE MOST IMPORTANT RULE: write every word yourself. Never quote the texts. Never reuse any run of four or more consecutive words from the study or the saints' lives. Names, places and Bible book names are fine.

Each question turns on a different fact; never the same fact twice in another shape.

Never use the word "should" anywhere.

Shapes:
- choice: {"type":"choice","prompt":"…?","options":["…","…","…"],"answer":<index of the correct option>,"explain":"one short sentence"}  (3 options, each under 14 words)
- blank: {"type":"blank","before":"…","after":"…","answer":"oneword","bank":["oneword","…","…","…"],"explain":"one short sentence"}
- truefalse: {"type":"truefalse","statement":"…","answer":true|false,"explain":"one short sentence"}

Keep every prompt and statement under 32 words. Respond with ONLY this JSON: {"theme":"a few words","questions":[q,q,q,q,q,q]}`;

async function writeReviewQuiz(sundayDate: string): Promise<boolean> {
  await ensureTable();
  const study = await bibleStudyTextsFor(sundayDate).catch(() => null);
  if (!study) return false;
  const wordRef = (await bibleStudyFor(sundayDate).catch(() => null))?.wordRef ?? null;
  const verses = wordRef ? lookupLessonVerses(wordRef) : null;
  const passage = verses && verses.length ? verses.map((v) => v.text).join(" ") : "";
  const { plan } = await planFor(sundayDate);
  const planMds = new Set(plan.days.flatMap((d) => (d.kind === "saint" && d.saint ? [d.saint.md] : [])));
  const { saints: cands } = await weekCandidates(sundayDate);
  const saints = cands.filter((c) => planMds.has(c.md));
  const studyText = (["big", "deeper", "invitation"] as const).map((k) => study.texts[k] ?? "").join(" ");
  const source = runsOf(studyText + " " + saints.map((s) => s.life).join(" "));
  const user = (passage ? `### Sunday's passage — ${wordRef}\n${passage}\n\n` : "")
    + `### The study — Big Picture\n${study.texts.big || "(missing)"}\n\n`
    + `### The study — Deeper Meaning\n${study.texts.deeper || "(missing)"}\n\n`
    + `### The study — Invitation\n${study.texts.invitation || "(missing)"}\n\n`
    + saints.map((s) => `### Saint — ${s.name}\n${s.life}`).join("\n\n");

  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await askOpenAi(SYSTEM, user, 4000, MODEL);
    if (!r.ok) { logger.warn({ sundayDate, error: r.error }, "[study-review] call failed"); return false; }
    const raw = Array.isArray(r.data?.questions) ? r.data.questions : [];
    const qs = (raw.map(cleanQuestion).filter(Boolean) as QuizQuestion[]).filter((q) => q.type !== "reflect" && !usesShould(q));
    let bad: string | null = qs.length < REVIEW_LENGTH ? "short" : null;
    for (const q of qs) { const b = borrowedRun(questionText(q), source); if (b) { bad = `borrowed:${b}`; break; } }
    const rep = bad ? null : repeatsItself(qs.slice(0, REVIEW_LENGTH), "", { names: false });
    if (rep) { logger.warn({ sundayDate, attempt, rep }, "[study-review] two questions on one fact"); if (attempt === 0) bad = `repeat:${rep}`; }
    if (bad) { logger.warn({ sundayDate, attempt, bad }, "[study-review] rejected a set"); continue; }
    await db.execute(sql`
      INSERT INTO study_review_quizzes (sunday_date, quiz, model)
      VALUES (${sundayDate}, ${JSON.stringify(qs.slice(0, REVIEW_LENGTH))}::jsonb, ${MODEL})
      ON CONFLICT (sunday_date) DO NOTHING`);
    logger.info({ sundayDate, theme: r.data?.theme }, "[study-review] wrote the week's review");
    return true;
  }
  return false;
}

const lastTry = new Map<string, number>();
const inFlight = new Map<string, Promise<void>>();
const RETRY_MS = 3 * 60 * 60 * 1000;

/** Write the week's review once, if it isn't written. Never throws. */
export function ensureReviewQuiz(sundayDate: string): Promise<void> {
  const running = inFlight.get(sundayDate);
  if (running) return running;
  const p = (async () => {
    try {
      if (await storedReviewQuiz(sundayDate)) return;
      if (Date.now() - (lastTry.get(sundayDate) ?? 0) < RETRY_MS) return;
      lastTry.set(sundayDate, Date.now());
      await writeReviewQuiz(sundayDate);
    } catch (err) {
      logger.warn({ err: err instanceof Error ? err.message : String(err), sundayDate }, "[study-review] failed");
    }
  })().finally(() => inFlight.delete(sundayDate));
  inFlight.set(sundayDate, p);
  return p;
}
