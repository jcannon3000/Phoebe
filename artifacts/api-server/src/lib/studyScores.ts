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
import { sql } from "drizzle-orm";
import { db } from "@workspace/db";
import { storedStudyQuiz, comingSundayYmd, type QuizQuestion } from "./studyQuiz";
import { planFor } from "./studyWeekPlan";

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
    case "choice": return a === q.answer;
    case "blank": return typeof a === "string" && a.trim().toLowerCase() === q.answer.trim().toLowerCase();
    case "truefalse": return a === q.answer;
    default: return false;
  }
}

/** Days from today (New York) to a YYYY-MM-DD Sunday. */
function daysToSunday(sundayDate: string, now = new Date()): number {
  const today = now.toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [y, m, d] = sundayDate.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return Math.round((Date.UTC(y!, m! - 1, d!) - Date.UTC(ty!, tm! - 1, td!)) / 86_400_000);
}

export type Submission = { q: number; tries: unknown[] };
export type ScoreResult =
  | { ok: true; earned: number; weekPoints: number }
  | { ok: false; error: "not_this_week" | "no_such_quiz" | "not_open_yet" | "bad_answers" };

/** Grade a finished quiz and keep its points. */
export async function recordQuiz(userId: number, sundayDate: string, stepKey: string, answers: Submission[]): Promise<ScoreResult> {
  if (sundayDate !== comingSundayYmd()) return { ok: false, error: "not_this_week" };
  const { plan, saintDays } = await planFor(sundayDate);
  const day = plan.days.find((d) => d.key === stepKey);
  if (!day || day.kind === "read") return { ok: false, error: "no_such_quiz" };
  if (day.before < daysToSunday(sundayDate)) return { ok: false, error: "not_open_yet" };

  let questions: QuizQuestion[] = [];
  if (day.kind === "saint") questions = saintDays[stepKey] ?? [];
  else {
    const quiz = await storedStudyQuiz(sundayDate);
    questions = quiz?.days?.[day.part] ?? [];
  }
  // The same list the app shows: never an open-ended one.
  questions = questions.filter((q) => q.type !== "reflect");
  if (!questions.length) return { ok: false, error: "no_such_quiz" };
  if (!Array.isArray(answers) || answers.length > questions.length * 2) return { ok: false, error: "bad_answers" };

  await ensureTable();
  const seen = new Set<number>();
  for (const a of answers) {
    const qi = Number(a?.q);
    if (!Number.isInteger(qi) || qi < 0 || qi >= questions.length || seen.has(qi)) continue;
    if (!Array.isArray(a.tries) || !a.tries.length) continue;
    seen.add(qi);
    const q = questions[qi]!;
    const tries = a.tries.slice(0, 2);
    const points = isRight(q, tries[0]) ? 2 : tries.slice(1).some((t) => isRight(q, t)) ? 1 : 0;
    // A first submission keeps what it earned; a retake can only lift 0 to 1.
    await db.execute(sql`
      INSERT INTO study_quiz_points (user_id, sunday_date, step_key, q_index, points)
      VALUES (${userId}, ${sundayDate}, ${stepKey}, ${qi}, ${points})
      ON CONFLICT (user_id, sunday_date, step_key, q_index) DO UPDATE
        SET points = GREATEST(study_quiz_points.points, LEAST(EXCLUDED.points, 1)),
            updated_at = NOW()`);
  }
  const r = await db.execute(sql`
    SELECT
      COALESCE(SUM(points), 0)::int AS week,
      COALESCE(SUM(points) FILTER (WHERE step_key = ${stepKey}), 0)::int AS step
    FROM study_quiz_points WHERE user_id = ${userId} AND sunday_date = ${sundayDate}`);
  const row = (r.rows as Array<{ week: number; step: number }>)[0];
  return { ok: true, earned: Number(row?.step ?? 0), weekPoints: Number(row?.week ?? 0) };
}

/**
 * A SAINTS COURSE LESSON (lib/saintsCourse) scores into the week it is done
 * in, on the same rule, keyed "course-<slug>". Once per lesson ever: a lesson
 * first finished in an earlier week can be retaken, but earns nothing new.
 */
export async function recordCourseQuiz(userId: number, slug: string, questions: QuizQuestion[], answers: Submission[]): Promise<ScoreResult> {
  const sundayDate = comingSundayYmd();
  const stepKey = `course-${slug}`;
  questions = questions.filter((q) => q.type !== "reflect");
  if (!questions.length) return { ok: false, error: "no_such_quiz" };
  if (!Array.isArray(answers) || answers.length > questions.length * 2) return { ok: false, error: "bad_answers" };
  await ensureTable();
  const earlier = await db.execute(sql`
    SELECT 1 FROM study_quiz_points WHERE user_id = ${userId} AND step_key = ${stepKey} AND sunday_date <> ${sundayDate} LIMIT 1`);
  if (!(earlier.rows as unknown[]).length) {
    const seen = new Set<number>();
    for (const a of answers) {
      const qi = Number(a?.q);
      if (!Number.isInteger(qi) || qi < 0 || qi >= questions.length || seen.has(qi)) continue;
      if (!Array.isArray(a.tries) || !a.tries.length) continue;
      seen.add(qi);
      const q = questions[qi]!;
      const tries = a.tries.slice(0, 2);
      const points = isRight(q, tries[0]) ? 2 : tries.slice(1).some((t) => isRight(q, t)) ? 1 : 0;
      await db.execute(sql`
        INSERT INTO study_quiz_points (user_id, sunday_date, step_key, q_index, points)
        VALUES (${userId}, ${sundayDate}, ${stepKey}, ${qi}, ${points})
        ON CONFLICT (user_id, sunday_date, step_key, q_index) DO UPDATE
          SET points = GREATEST(study_quiz_points.points, LEAST(EXCLUDED.points, 1)),
              updated_at = NOW()`);
    }
  }
  const r = await db.execute(sql`
    SELECT
      COALESCE(SUM(points), 0)::int AS week,
      COALESCE(SUM(points) FILTER (WHERE step_key = ${stepKey}), 0)::int AS step
    FROM study_quiz_points WHERE user_id = ${userId} AND sunday_date = ${sundayDate}`);
  const row = (r.rows as Array<{ week: number; step: number }>)[0];
  return { ok: true, earned: Number(row?.step ?? 0), weekPoints: Number(row?.week ?? 0) };
}

export type BoardRow = { name: string; avatarUrl: string | null; points: number; rank: number; isMe: boolean };
export type GroupBoard = { slug: string; name: string; emoji: string | null; rows: BoardRow[] };

/** "Jeremy Cannon" → "Jeremy C." — enough to know each other, no more. */
function shortName(full: string | null | undefined): string {
  const parts = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Someone";
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.` : parts[0]!;
}

/** The viewer's own points this week and a board for each group they belong to. */
export async function leaderboards(userId: number, sundayDate: string): Promise<{ myPoints: number; groups: GroupBoard[] }> {
  await ensureTable();
  const mine = await db.execute(sql`
    SELECT COALESCE(SUM(points), 0)::int AS p FROM study_quiz_points
    WHERE user_id = ${userId} AND sunday_date = ${sundayDate}`);
  const myPoints = Number((mine.rows as Array<{ p: number }>)[0]?.p ?? 0);

  const groups = await db.execute(sql`
    SELECT g.id, g.slug, g.name, g.emoji FROM group_members gm
    JOIN groups g ON g.id = gm.group_id
    WHERE gm.user_id = ${userId} AND gm.joined_at IS NOT NULL
    ORDER BY g.name`);
  const out: GroupBoard[] = [];
  for (const g of groups.rows as Array<{ id: number; slug: string; name: string; emoji: string | null }>) {
    const r = await db.execute(sql`
      SELECT u.id AS user_id, u.name, u.avatar_url, COALESCE(SUM(p.points), 0)::int AS points
      FROM group_members gm
      JOIN users u ON u.id = gm.user_id
      LEFT JOIN study_quiz_points p ON p.user_id = gm.user_id AND p.sunday_date = ${sundayDate}
      WHERE gm.group_id = ${g.id} AND gm.joined_at IS NOT NULL
        AND (gm.user_id = ${userId} OR gm.role IN ('member', 'admin'))
      GROUP BY u.id, u.name, u.avatar_url
      HAVING COALESCE(SUM(p.points), 0) > 0 OR u.id = ${userId}
      ORDER BY points DESC, u.name ASC
      LIMIT 50`);
    let rank = 0; let last = -1;
    const rows: BoardRow[] = (r.rows as Array<{ user_id: number; name: string; avatar_url: string | null; points: number }>).map((x, i) => {
      const pts = Number(x.points);
      if (pts !== last) { rank = i + 1; last = pts; }
      return { name: shortName(x.name), avatarUrl: x.avatar_url, points: pts, rank, isMe: x.user_id === userId };
    });
    out.push({ slug: g.slug, name: g.name, emoji: g.emoji, rows });
  }
  return { myPoints, groups: out };
}
