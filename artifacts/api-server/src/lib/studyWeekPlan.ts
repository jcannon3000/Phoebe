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
 *     Picture, Deeper Meaning, Invitation. Three free days → each is "both":
 *     the passage and that part of the study, then its quiz, in one sitting.
 *     More free days (a week with fewer saints) → the first parts split back
 *     into a reading day and a quiz day, which with no saints at all is the
 *     original six-day week.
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

export type WeekSaint = { before: number; md: string; name: string; url: string };
export type PlanDay =
  | { before: number; key: string; kind: "saint"; saint: WeekSaint }
  | { before: number; key: string; kind: "read" | "quiz" | "both"; part: StudyPartKey };
export type StudyPlan = { sundayDate: string; days: PlanDay[] };

// ─── Forward Movement's calendar ─────────────────────────────────────────────

export type Kal = { slug?: string; name?: string; mmdd?: string; kalendar?: string; bio?: unknown };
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

type Candidate = WeekSaint & { life: string };

/** Every saint Monday to Saturday whose life Forward Movement publishes. */
export async function weekCandidates(sundayDate: string): Promise<{ loaded: boolean; saints: Candidate[] }> {
  const all = await kalendar();
  if (!all.length) return { loaded: false, saints: [] };
  const saints: Candidate[] = [];
  for (let before = 6; before >= 1; before--) {
    const { m, d } = dayOf(sundayDate, before);
    const md = `${m}-${d}`;
    const known = SAINTS_BY_DAY[md];
    if (known && known.kind !== "person") continue; // an event (Epiphany), not a life
    const onDay = all.filter((e) => e.mmdd === `${m}/${d}` && e.slug && bioText(e).length > 300);
    const e = onDay.find((x) => x.kalendar === "lff2022") ?? onDay[0];
    if (!e) continue;
    saints.push({
      before, md,
      name: known?.title ?? fallbackName(e.name),
      url: `${FM_ROOT}/calendar/${e.slug}`,
      life: bioText(e),
    });
  }
  return { loaded: true, saints };
}

/** Up to MAX_SAINTS, the most spread out: widest smallest gap, then widest span, then earliest. */
export function pickSaints<T extends { before: number }>(cands: T[]): T[] {
  if (cands.length <= MAX_SAINTS) return cands;
  let best: T[] = cands.slice(0, MAX_SAINTS);
  let bestScore = [-1, -1, -1];
  const n = cands.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) {
    const set = [cands[a]!, cands[b]!, cands[c]!].sort((x, y) => y.before - x.before);
    const gaps = [set[0]!.before - set[1]!.before, set[1]!.before - set[2]!.before];
    const score = [Math.min(...gaps), set[0]!.before - set[2]!.before, set[0]!.before];
    if (score[0]! > bestScore[0]! || (score[0] === bestScore[0] && (score[1]! > bestScore[1]! || (score[1] === bestScore[1] && score[2]! > bestScore[2]!)))) {
      best = set; bestScore = score;
    }
  }
  return best;
}

/**
 * The week laid out: the saints on their days, the study on three of the rest.
 * Every study day is the whole of one part — passage, study, then its quiz, in
 * one sitting (owner, 2026-12-10: "combine the scripture/study and quiz into
 * one day"). A week with fewer than three saints spreads the study's three
 * days out (no saints: Monday, Wednesday, Friday); the days left over have
 * nothing set.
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

async function writeSaintQuiz(sundayDate: string, saints: Candidate[]): Promise<boolean> {
  await ensureTable();
  const keep = saints.map(({ before, md, name, url }) => ({ before, md, name, url }));
  if (!saints.length) {
    await db.execute(sql`
      INSERT INTO study_saint_quizzes (sunday_date, saints, quiz, model)
      VALUES (${sundayDate}, ${"[]"}::jsonb, ${"{}"}::jsonb, ${null})
      ON CONFLICT (sunday_date) DO NOTHING`);
    return true;
  }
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
  const saveAll = async (days: Record<string, QuizQuestion[]>) => {
    await db.execute(sql`
      INSERT INTO study_saint_quizzes (sunday_date, saints, quiz, model)
      VALUES (${sundayDate}, ${JSON.stringify(keep)}::jsonb, ${JSON.stringify(days)}::jsonb, ${STUDY_QUIZ_MODEL})
      ON CONFLICT (sunday_date) DO UPDATE SET saints = EXCLUDED.saints, quiz = EXCLUDED.quiz,
        model = EXCLUDED.model, created_at = NOW()`);
    // …and each newly written saint's set becomes their lesson's, so the
    // course never asks for them again.
    for (const s of toWrite) {
      const qs = days[`saint-${s.md}`];
      if (qs) await course.saveLessonQuiz(course.slugOfSaintUrl(s.url), qs).catch(() => undefined);
    }
  };
  if (!toWrite.length) { await saveAll(reused); return true; }
  const source = runsOf(toWrite.map((s) => s.life).join(" "));
  const user = toWrite.map((s) => `### ${s.md} — ${s.name}\n${s.life}`).join("\n\n");
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await askOpenAi(SAINT_SYSTEM, user, 1500 + 1500 * toWrite.length, STUDY_QUIZ_MODEL);
    if (!r.ok) { logger.warn({ sundayDate, error: r.error }, "[study-plan] saint quiz call failed"); return false; }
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
    await saveAll(days);
    return true;
  }
  return false;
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
      if (!repeats) return;
      logger.info({ date }, "[study-plan] rewriting a saint set with a repeated question");
    }
    if (Date.now() - (lastTry.get(date) ?? 0) < RETRY_MS) return;
    lastTry.set(date, Date.now());
    const { loaded, saints } = await weekCandidates(date);
    if (!loaded) return; // never freeze a saintless week because a fetch failed
    const ok = await writeSaintQuiz(date, pickSaints(saints));
    logger.info({ date, ok, saints: pickSaints(saints).map((s) => s.md) }, "[study-plan] saints for the week");
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : String(err), date }, "[study-plan] weekly check failed");
  }
}

/** The plan to show: the stored saints when there are any, else today's pick (no quizzes yet). */
export async function planFor(sundayDate: string): Promise<{ plan: StudyPlan; saintDays: Record<string, QuizQuestion[]> }> {
  const stored = await storedSaintQuiz(sundayDate).catch(() => null);
  if (stored) return { plan: layOut(sundayDate, stored.saints), saintDays: stored.days };
  const { saints } = await weekCandidates(sundayDate);
  return { plan: layOut(sundayDate, pickSaints(saints).map(({ before, md, name, url }) => ({ before, md, name, url }))), saintDays: {} };
}
