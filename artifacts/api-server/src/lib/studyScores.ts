/**
 * THE STUDY WEEK'S POINTS AND THE GROUP LEADERBOARD (owner, 2026-12-10:
 * "there's a group leaderboard where … people score points … 2 points for
 * getting it right the first time, and then 1 point for going back and getting
 * it after trying it once before. And it's just whoever's by the end of the
 * week is at the top").
 *
 * THE RULE, per question, once per person:
 *   • right on the very first try ever          → 2
 *   • missed first, right on a later try        → 1  (the quiz brings a missed
 *     question back at the end; a retake later in the week counts too)
 *   • never right                               → 0
 * A question's first submission fixes whether 2 was possible; later ones can
 * only lift a 0 to 1.
 *
 * GRADED HERE, not trusted from the phone: the client sends what was picked on
 * each try, and the server checks it against the stored questions. Only for
 * the week in progress, and only for a quiz whose day has come — the same lock
 * the app shows. When Sunday comes the week's board is final.
 *
 * WHO IS ON A BOARD: a group's members and admins who have scored that week,
 * plus the viewer. Followers (anonymous by design) and hidden admins are never
 * listed to others — the same people the group's own roster shows.
 */
import { storedReviewQuiz } from "./studyReview";
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { storedStudyQuiz, comingSundayYmd, type QuizQuestion } from "./studyQuiz";
import { planFor, type StudyPlan } from "./studyWeekPlan";
import { pool } from "@workspace/db";
import { ensureLeagueTables, groupScoreFor, idsOfPerson, personOf, standingsFor, type GroupScore } from "./leagues";
import { addDays } from "./leagueWeek";
import { storedGospelTrivia, gospelStepKey, nyToday, type GospelQuestion } from "./gospelTrivia";

let tableReady: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  tableReady ??= db.execute(sql`
    CREATE TABLE IF NOT EXISTS study_quiz_points (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      sunday_date TEXT NOT NULL,
      step_key TEXT NOT NULL,
      q_index INTEGER NOT NULL,
      points INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, sunday_date, step_key, q_index)
    )`).then(() => db.execute(sql`
    CREATE INDEX IF NOT EXISTS study_quiz_points_week_idx ON study_quiz_points (sunday_date, user_id)`))
    .then(() => undefined).catch((err) => { tableReady = null; throw err; });
  return tableReady;
}

function isRight(q: QuizQuestion, a: unknown): boolean {
  switch (q.type) {
    // The option's WORDS as well as its place: positions are settled on read
    // (settleQuestions), so a phone still holding a quiz cached before that
    // would send the old place. The client now sends the words.
    case "choice": return a === q.answer || (typeof a === "string" && a.trim() === (q.options[q.answer] ?? "").trim());
    case "blank": return typeof a === "string" && a.trim().toLowerCase() === q.answer.trim().toLowerCase();
    case "truefalse": return a === q.answer;
    default: return false;
  }
}

/** Days from today (New York) to a YYYY-MM-DD Sunday. */
export function daysToSunday(sundayDate: string, now = new Date()): number {
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [y, m, d] = sundayDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(ty!, tm! - 1, td!)) / 86_400_000);
}

export type Submission = { q: number; tries: unknown[] };
export type ScoreResult =
  | { ok: true; earned: number; weekPoints: number; perfectBonus: number; streakBonus: number; streak: number; retake: boolean }
  | { ok: false; error: "not_this_week" | "no_such_quiz" | "not_open_yet" | "bad_answers" };

/**
 * THE SUNDAY REVIEW (owner, 2026-12-12: "didnt i ask for a sunday quiz that
 * pulls questions from each day?"). On the Sunday that ends a week, one
 * question from each of that week's quizzes, in the week's order: the k-th
 * quiz day gives its question k (wrapping). The app picks with the same rule
 * (lib/studyWeek reviewQuestions) over the same settled questions, so the
 * places it sends are the places graded here. Scored under the week ending
 * that Sunday, so it counts in that week's groups before Monday's winner.
 */
export const REVIEW_KEY = "sunday-review";
export function reviewQuestions(plan: StudyPlan, saintDays: Record<string, QuizQuestion[]>, studyDays: Record<string, QuizQuestion[]> | undefined): QuizQuestion[] {
  const out: QuizQuestion[] = [];
  let k = 0;
  for (const d of plan.days) {
    if (d.kind === "read") continue;
    const raw = d.kind === "saint" ? saintDays[d.key] : studyDays?.[d.part];
    const qs = (raw ?? []).filter((q) => q.type !== "reflect");
    if (!qs.length) continue;
    out.push(qs[k % qs.length]!);
    k++;
  }
  return out;
}

/**
 * THE STEPS THIS PERSON HAS FINISHED in a week, whichever device they did them on
 * (owner, 2026-12-22: "it shows the daily quiz hero on web when i had already done
 * it on iphone"). A quiz is sent once, at its end, so a step with any answer kept
 * is a finished one.
 */
export async function stepsDone(userId: number, sundayDate: string): Promise<string[]> {
  await ensureTable();
  const ids = await idsOfPerson(await personOf(userId));
  const r = await pool.query(
    `SELECT DISTINCT step_key FROM study_quiz_points
      WHERE user_id = ANY($1::int[]) AND sunday_date = $2 AND q_index >= 0 AND step_key NOT LIKE 'course-%'`,
    [ids, sundayDate],
  );
  return (r.rows as Array<{ step_key: string }>).map((x) => x.step_key);
}

/** Grade a finished quiz and keep its points. */
export async function recordQuiz(userId: number, sundayDate: string, stepKey: string, answers: Submission[], reviewSet?: "own" | "days"): Promise<ScoreResult> {
  const review = stepKey === REVIEW_KEY;
  // The review belongs to the Sunday it ends: open that day only.
  if (review ? daysToSunday(sundayDate) !== 0 : sundayDate !== comingSundayYmd()) return { ok: false, error: "not_this_week" };
  const { plan, saintDays } = await planFor(sundayDate);

  let questions: QuizQuestion[] = [];
  if (review) {
    // Its own questions when written (lib/studyReview), else one from each day.
    // The set the app SHOWED (audit, 2026-12-15): the review's own questions
    // can be written while the page is open, and grading the answers to one
    // day-by-day set against the new one marked them all wrong.
    const own = reviewSet === "days" ? null : await storedReviewQuiz(sundayDate).catch(() => null);
    if (own) questions = own;
    else {
      const quiz = await storedStudyQuiz(sundayDate);
      questions = reviewQuestions(plan, saintDays, quiz?.days as Record<string, QuizQuestion[]> | undefined);
    }
  } else {
    const day = plan.days.find((d) => d.key === stepKey);
    if (!day || day.kind === "read") return { ok: false, error: "no_such_quiz" };
    if (day.before < daysToSunday(sundayDate)) return { ok: false, error: "not_open_yet" };
    if (day.kind === "saint") questions = saintDays[stepKey] ?? [];
    else {
      const quiz = await storedStudyQuiz(sundayDate);
      questions = quiz?.days?.[day.part] ?? [];
    }
  }
  // The same list the app shows: never an open-ended one.
  questions = questions.filter((q) => q.type !== "reflect");
  if (!questions.length) return { ok: false, error: "no_such_quiz" };
  if (!Array.isArray(answers) || answers.length > questions.length * 2) return { ok: false, error: "bad_answers" };

  await ensureTable();
  /**
   * WHAT THIS TIME EARNED, NOT THE QUIZ'S TOTAL (owner, 2026-12-15: "i got a
   * question wrong the first time and then went back and got it right and it
   * gave me 10 points for a perfect quiz"). A quiz taken again keeps its
   * first time's points (below), so the closing slide used to show that first
   * time's total and its stored perfect bonus. It now gets the difference
   * this submission made, and only the bonuses awarded by it.
   */
  const sumStep = async (): Promise<number> => {
    const s = await db.execute(sql`
      SELECT COALESCE(SUM(points), 0)::int AS n FROM study_quiz_points
      WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key = ${stepKey}`);
    return Number((s.rows as Array<{ n: number }>)[0]?.n ?? 0);
  };
  const beforeRows = await db.execute(sql`
    SELECT COUNT(*)::int AS n FROM study_quiz_points
    WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key = ${stepKey} AND q_index >= 0`);
  const retake = Number((beforeRows.rows as Array<{ n: number }>)[0]?.n ?? 0) > 0;
  const before = await sumStep();
  const seen = new Set<number>();
  for (const a of answers) {
    const qi = Number(a?.q);
    if (!Number.isInteger(qi) || qi < 0 || qi >= questions.length || seen.has(qi)) continue;
    if (!Array.isArray(a.tries) || !a.tries.length) continue;
    seen.add(qi);
    const q = questions[qi]!;
    const tries = a.tries.slice(0, 2);
    const points = isRight(q, tries[0]) ? QUIZ_FIRST : tries.slice(1).some((t) => isRight(q, t)) ? QUIZ_LATER : 0;
    // A first submission keeps what it earned; a retake can only lift 0 to 1.
    await db.execute(sql`
      INSERT INTO study_quiz_points (user_id, sunday_date, step_key, q_index, points)
      VALUES (${userId}, ${sundayDate}, ${stepKey}, ${qi}, ${points})
      ON CONFLICT (user_id, sunday_date, step_key, q_index) DO UPDATE
        SET points = GREATEST(study_quiz_points.points, LEAST(EXCLUDED.points, ${QUIZ_LATER})),
            updated_at = NOW()`);
  }
  const { perfectBonus, streakBonus, streak } = await awardBonuses(userId, sundayDate, stepKey, questions.length, QUIZ_FIRST);
  const r = await db.execute(sql`
    SELECT COALESCE(SUM(points), 0)::int AS week
    FROM study_quiz_points WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key NOT LIKE 'course-%'`);
  const row = (r.rows as Array<{ week: number }>)[0];
  const earned = Math.max(0, (await sumStep()) - before);
  return { ok: true, earned, weekPoints: Number(row?.week ?? 0), perfectBonus, streakBonus, streak, retake };
}

/**
 * BONUSES (owner, 2026-12-12: "What if we do 3 points if it's a streak? Or a
 * streak of 5 … or a perfect lesson, you get an extra point. Or you get an
 * extra 2 points"). Kept as rows of their own under the quiz's step, so every
 * board that sums the week counts them with no change:
 *   • PERFECT, q_index -1: every question right on the first try → +2, once.
 *   • STREAK,  q_index -2: this quiz makes five quiz days in a row or more →
 *     +3, once a day. The streak is the person's, from their scored days:
 *     back from today, a day with a quiz kept counts, a Sunday or a day the
 *     week's plan gave no quiz is passed over, any other day ends it.
 */
// THE SCALE (owner, 2026-12-16): "On the lectionary, do 3 points for getting
// it right the first time, and 2 points for getting it right at all … 4 points
// for a perfect quiz" (there was a psalm quiz on a 2/1 scale until 2026-12-17;
// its rows already earned still count) · "let's not
// give points for streaks" → then "Actually 1 point streak bonus": once a day,
// on a five-day streak or longer (STREAK_DAYS), as before.
export const QUIZ_FIRST = 4; // owner, 2026-12-16: "4 points per being right the first time" (was 3)
export const QUIZ_LATER = 2;
export const PERFECT_BONUS = 4;
export const STREAK_BONUS = 1;
export const STREAK_DAYS = 5;

async function awardBonuses(userId: number, sundayDate: string, stepKey: string, count: number, firstTry: number): Promise<{ perfectBonus: number; streakBonus: number; streak: number }> {
  let perfectNow = 0;
  const perfect = await db.execute(sql`
    SELECT COUNT(*) FILTER (WHERE points >= ${firstTry})::int AS twos FROM study_quiz_points
    WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key = ${stepKey} AND q_index >= 0`);
  if (Number((perfect.rows as Array<{ twos: number }>)[0]?.twos ?? 0) >= count) {
    const ins = await db.execute(sql`
      INSERT INTO study_quiz_points (user_id, sunday_date, step_key, q_index, points)
      VALUES (${userId}, ${sundayDate}, ${stepKey}, -1, ${PERFECT_BONUS}) ON CONFLICT DO NOTHING RETURNING 1`);
    if ((ins.rows as unknown[]).length) perfectNow = PERFECT_BONUS;
  }
  const { streakBonus: streakNow, streak } = await awardStreakBonus(userId, sundayDate, stepKey);
  // Only what THIS submission awarded: a bonus already held isn't news.
  return { perfectBonus: perfectNow, streakBonus: streakNow, streak };
}

/** The streak bonus: once a day, whichever quiz of the day earns it first. */
async function awardStreakBonus(userId: number, sundayDate: string, stepKey: string): Promise<{ streakBonus: number; streak: number }> {
  let streakNow = 0;
  const streak = await quizStreakDays(userId);
  if (STREAK_BONUS > 0 && streak >= STREAK_DAYS) {
    const today = nyYmd(new Date());
    const had = await db.execute(sql`
      SELECT 1 FROM study_quiz_points WHERE user_id = ${userId} AND q_index = -2
        AND to_char(created_at AT TIME ZONE 'America/New_York', 'YYYY-MM-DD') = ${today} LIMIT 1`);
    if (!(had.rows as unknown[]).length) {
      const ins = await db.execute(sql`
        INSERT INTO study_quiz_points (user_id, sunday_date, step_key, q_index, points)
        VALUES (${userId}, ${sundayDate}, ${stepKey}, -2, ${STREAK_BONUS}) ON CONFLICT DO NOTHING RETURNING 1`);
      if ((ins.rows as unknown[]).length) streakNow = STREAK_BONUS;
    }
  }
  return { streakBonus: streakNow, streak };
}

function nyYmd(d: Date): string {
  return d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
}

/** Quiz days in a row, ending today (see awardBonuses). */
async function quizStreakDays(userId: number): Promise<number> {
  const r = await db.execute(sql`
    SELECT DISTINCT to_char(created_at AT TIME ZONE 'America/New_York', 'YYYY-MM-DD') AS d
      FROM study_quiz_points
     WHERE user_id = ${userId} AND q_index >= 0 AND step_key NOT LIKE 'course-%'
       AND created_at > NOW() - INTERVAL '45 days'`);
  const done = new Set((r.rows as Array<{ d: string }>).map((x) => x.d));
  const today = nyYmd(new Date());
  if (!done.has(today)) return 0;
  // The days each week's plan sets a quiz on, by date.
  const quizDays = new Map<string, Set<string>>();
  const quizDaysOf = async (sunday: string): Promise<Set<string>> => {
    let set = quizDays.get(sunday);
    if (set) return set;
    set = new Set<string>();
    try {
      const { plan } = await planFor(sunday);
      for (const d of plan.days) if (d.kind !== "read") set.add(addDays(sunday, -d.before));
    } catch { /* unknown week: every weekday counts as a quiz day */ }
    quizDays.set(sunday, set);
    return set;
  };
  let n = 0;
  for (let i = 0; i < 40; i++) {
    const day = addDays(today, -i);
    if (done.has(day)) { n++; continue; }
    const [y, m, dd] = day.split("-").map(Number);
    const dow = new Date(Date.UTC(y!, m! - 1, dd!)).getUTCDay();
    if (dow === 0) continue; // Sunday: no quiz
    const sunday = addDays(day, 7 - dow);
    const set = await quizDaysOf(sunday);
    if (set.size && !set.has(day)) continue; // the plan set no quiz that day
    break;
  }
  return n;
}

export type BoardRow = { name: string; avatarUrl: string | null; points: number; rank: number; isMe: boolean };
/** `score` is everyone's points together (owner, 2026-12-22) — lib/leagues groupScoreFor. */
export type GroupBoard = { slug: string; name: string; emoji: string | null; score: GroupScore; rows: BoardRow[] };

/**
 * THE QUIZ LEADERBOARD READS QUIZ GROUPS ONLY (owner, 2026-12-12: "when you
 * go to the quizzes and you see the leaderboard, you only see the groups …
 * It doesn't just automatically go into all groups, just this one"). The
 * groups are lib/leagues' with kind 'quiz': an app admin starts one and sends
 * its private link. One board each, every member ranked by this quiz week's
 * points, under the name they joined with. Course lessons never count.
 */
export async function leaderboards(userId: number, sundayDate: string): Promise<{ myPoints: number; groups: GroupBoard[] }> {
  await ensureTable();
  const mine = await db.execute(sql`
    SELECT COALESCE(SUM(points), 0)::int AS p FROM study_quiz_points
    WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key NOT LIKE 'course-%'`);
  const myPoints = Number((mine.rows as Array<{ p: number }>)[0]?.p ?? 0);

  await ensureLeagueTables();
  const ids = await idsOfPerson(await personOf(userId));
  const myPerson = await personOf(userId);
  const r = await pool.query(
    `SELECT DISTINCT l.id, l.name, l.created_at FROM leagues l JOIN league_members m ON m.league_id = l.id
      WHERE l.kind = 'quiz' AND m.user_id = ANY($1::int[]) ORDER BY l.created_at`,
    [ids],
  );
  const week = { start: addDays(sundayDate, -6), end: sundayDate };
  const out: GroupBoard[] = [];
  for (const g of r.rows as Array<{ id: number; name: string }>) {
    const standings = await standingsFor(Number(g.id), week);
    out.push({
      slug: String(g.id), name: g.name, emoji: "🏆",
      score: await groupScoreFor(Number(g.id), week, standings),
      rows: standings.map((s) => ({ name: s.name, avatarUrl: null, points: s.points, rank: s.rank, isMe: s.person === myPerson })),
    });
  }
  return { myPoints, groups: out };
}

// ── Who in my groups has done today's ────────────────────────────────────────

/**
 * TODAY'S DAILY QUIZ, by the plan's own clock (New York, as the app reads it):
 * the Sunday Review on a Sunday, else the plan's day for today. Null on a day
 * the plan sets no quiz (a rest day).
 */
export async function todaysQuizStep(now = new Date()): Promise<{ sundayDate: string; stepKey: string } | null> {
  const today = nyYmd(now);
  const [y, m, d] = today.split("-").map(Number);
  if (new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() === 0) return { sundayDate: today, stepKey: REVIEW_KEY };
  const sundayDate = comingSundayYmd(now);
  const { plan } = await planFor(sundayDate);
  const before = daysToSunday(sundayDate, now);
  const day = plan.days.find((x) => x.before === before && x.kind !== "read");
  return day ? { sundayDate, stepKey: day.key } : null;
}

/**
 * "JOIN X IN DOING TODAY'S DAILY QUIZ" (owner, 2026-12-20: "If someone is in a
 * group and they haven't done the daily quiz for today, and someone else in
 * the group has, for their notification, say join X in doing today's daily
 * quiz"). The people in any of this person's groups who have finished TODAY'S
 * quiz — that step, so a catch-up on an earlier day doesn't count — latest
 * first, each under the name they joined with (the name the group's board
 * already shows them). Never the person themself, however they're signed in.
 * A quiz's rows are written when it's finished (POST /api/study-quiz/answers),
 * so a row is a finished quiz.
 */
export async function groupMatesWhoQuizzed(userId: number, step: { sundayDate: string; stepKey: string }): Promise<string[]> {
  await ensureLeagueTables();
  await ensureTable();
  const r = await pool.query(
    `WITH me AS (SELECT COALESCE(merged_into_user_id, id) AS person FROM users WHERE id = $1),
     mine AS (
       SELECT DISTINCT lm.league_id FROM league_members lm JOIN users u ON u.id = lm.user_id
        WHERE COALESCE(u.merged_into_user_id, u.id) = (SELECT person FROM me)),
     mates AS (
       SELECT DISTINCT ON (COALESCE(u.merged_into_user_id, u.id))
              COALESCE(u.merged_into_user_id, u.id) AS person, lm.display_name
         FROM league_members lm JOIN users u ON u.id = lm.user_id
        WHERE lm.league_id IN (SELECT league_id FROM mine)
          AND COALESCE(u.merged_into_user_id, u.id) <> (SELECT person FROM me)
        ORDER BY COALESCE(u.merged_into_user_id, u.id), lm.joined_at, lm.league_id),
     done AS (
       SELECT COALESCE(u.merged_into_user_id, u.id) AS person, MAX(p.created_at) AS at
         FROM study_quiz_points p JOIN users u ON u.id = p.user_id
        WHERE p.sunday_date = $2 AND p.step_key = $3 AND p.q_index >= 0
          AND COALESCE(u.merged_into_user_id, u.id) IN (SELECT person FROM mates)
        GROUP BY 1)
     SELECT m.display_name AS name FROM mates m JOIN done d ON d.person = m.person
      ORDER BY d.at DESC, m.person`,
    [userId, step.sundayDate, step.stepKey],
  );
  return (r.rows as Array<{ name: string }>).map((x) => x.name);
}

// ── The daily Gospel trivia (lib/gospelTrivia) ───────────────────────────────

/**
 * ITS POINTS (owner, 2026-12-20: "2 points first time, 1 point second time,
 * and 2 additional points for a perfect score the first time … Maybe it's one
 * of them for 3 points. One of them is have the fill in the blanks 2 or 3
 * blanks"; scoring confirmed as asked, at most 11). Each question 2 right the
 * first time, the several-blank one 3; 1 for any of them got on a later try;
 * 2 more when all four were right the first time.
 *
 * THEY COUNT LIKE THE DAILY QUIZ'S (owner's pick: "Boards and streak"). Kept
 * in study_quiz_points under `gospel-YYYY-MM-DD`, in the week that ends on
 * that day's Sunday (a Sunday's own), so the groups' boards and the streak
 * read them with no change, and the streak bonus can come from either quiz,
 * once a day. Not counted as the Daily Quiz itself: the noon nudge and the
 * routine's Daily Quiz dots leave `gospel-` rows out.
 *
 * Graded here as the Daily Quiz is, with the same rule for a retake (it keeps
 * its first time's points; a later one can only lift a miss to 1), and only
 * for a day of the week in progress that has come.
 */
export const GOSPEL_FIRST = 2;
export const GOSPEL_FIRST_BLANKS = 3;
export const GOSPEL_LATER = 1;
export const GOSPEL_PERFECT = 2;
export const gospelFirstPoints = (q: GospelQuestion): number => (q.type === "blanks" ? GOSPEL_FIRST_BLANKS : GOSPEL_FIRST);

/** The Sunday a day's week ends on: the day itself on a Sunday. */
export function weekSundayOf(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const dow = new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
  return dow === 0 ? day : addDays(day, 7 - dow);
}

function gospelRight(q: GospelQuestion, a: unknown): boolean {
  if (q.type === "blanks") {
    return Array.isArray(a) && a.length === q.answers.length
      && q.answers.every((w, i) => typeof a[i] === "string" && (a[i] as string).trim().toLowerCase() === w.toLowerCase());
  }
  return isRight(q, a);
}

export async function recordGospelTrivia(userId: number, day: string, answers: Submission[]): Promise<ScoreResult> {
  const today = nyToday();
  const sundayDate = weekSundayOf(day);
  if (day > today || sundayDate !== weekSundayOf(today)) return { ok: false, error: "not_this_week" };
  const trivia = await storedGospelTrivia(day);
  const questions = trivia?.questions ?? [];
  if (!questions.length) return { ok: false, error: "no_such_quiz" };
  if (!Array.isArray(answers) || answers.length > questions.length * 2) return { ok: false, error: "bad_answers" };
  const stepKey = gospelStepKey(day);

  await ensureTable();
  const sumStep = async (): Promise<number> => {
    const s = await db.execute(sql`
      SELECT COALESCE(SUM(points), 0)::int AS n FROM study_quiz_points
      WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key = ${stepKey}`);
    return Number((s.rows as Array<{ n: number }>)[0]?.n ?? 0);
  };
  const beforeRows = await db.execute(sql`
    SELECT COUNT(*)::int AS n FROM study_quiz_points
    WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key = ${stepKey} AND q_index >= 0`);
  const retake = Number((beforeRows.rows as Array<{ n: number }>)[0]?.n ?? 0) > 0;
  const before = await sumStep();
  const seen = new Set<number>();
  for (const a of answers) {
    const qi = Number(a?.q);
    if (!Number.isInteger(qi) || qi < 0 || qi >= questions.length || seen.has(qi)) continue;
    if (!Array.isArray(a.tries) || !a.tries.length) continue;
    seen.add(qi);
    const q = questions[qi]!;
    const t = a.tries.slice(0, 2);
    const points = gospelRight(q, t[0]) ? gospelFirstPoints(q) : t.slice(1).some((x) => gospelRight(q, x)) ? GOSPEL_LATER : 0;
    await db.execute(sql`
      INSERT INTO study_quiz_points (user_id, sunday_date, step_key, q_index, points)
      VALUES (${userId}, ${sundayDate}, ${stepKey}, ${qi}, ${points})
      ON CONFLICT (user_id, sunday_date, step_key, q_index) DO UPDATE
        SET points = GREATEST(study_quiz_points.points, LEAST(EXCLUDED.points, ${GOSPEL_LATER})),
            updated_at = NOW()`);
  }
  // Perfect: every question holding its first-time points.
  let perfectBonus = 0;
  const held = await db.execute(sql`
    SELECT q_index, points FROM study_quiz_points
    WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key = ${stepKey} AND q_index >= 0`);
  const byQ = new Map((held.rows as Array<{ q_index: number; points: number }>).map((x) => [Number(x.q_index), Number(x.points)]));
  if (questions.every((q, i) => byQ.get(i) === gospelFirstPoints(q))) {
    const ins = await db.execute(sql`
      INSERT INTO study_quiz_points (user_id, sunday_date, step_key, q_index, points)
      VALUES (${userId}, ${sundayDate}, ${stepKey}, -1, ${GOSPEL_PERFECT}) ON CONFLICT DO NOTHING RETURNING 1`);
    if ((ins.rows as unknown[]).length) perfectBonus = GOSPEL_PERFECT;
  }
  const { streakBonus, streak } = await awardStreakBonus(userId, sundayDate, stepKey);
  const r = await db.execute(sql`
    SELECT COALESCE(SUM(points), 0)::int AS week
    FROM study_quiz_points WHERE user_id = ${userId} AND sunday_date = ${sundayDate} AND step_key NOT LIKE 'course-%'`);
  const earned = Math.max(0, (await sumStep()) - before);
  return { ok: true, earned, weekPoints: Number((r.rows as Array<{ week: number }>)[0]?.week ?? 0), perfectBonus, streakBonus, streak, retake };
}
