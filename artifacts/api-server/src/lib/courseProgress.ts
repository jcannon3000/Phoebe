/**
 * THE COURSES' PROGRESS, KEPT WITH THE ACCOUNT (owner, 2026-12-22: "The learn
 * page isn't showing me my progress on all the different ones" · "my progress
 * on all my courses just got reset").
 *
 * The Saints and Brother Lawrence kept what was finished on one device and
 * nowhere else, as did the Way of Love's quiz results: another device showed
 * none of it, and a phone that lost its storage lost the course. (The Way of
 * Love's lessons HEARD ride the routine instead; see lib/courseMerge.)
 *
 * ONE ROW A LESSON, ONLY EVER ADDED: a device sends all it has and gets back
 * everything the person has done anywhere. Nothing here can take a lesson away.
 */
import { pool } from "@workspace/db";
import { idsOfPerson, personOf } from "./leagues";

export const COURSES = ["saints", "presence", "wol-quiz"] as const;
export type CourseKey = (typeof COURSES)[number];
export type Finished = { lesson: string; at: number; data?: { right: number; total: number } };
export type Progress = Record<CourseKey, Finished[]>;

let ready: Promise<void> | null = null;
function ensureTable(): Promise<void> {
  ready ??= pool.query(`
    CREATE TABLE IF NOT EXISTS course_lessons_done (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      course TEXT NOT NULL,
      lesson TEXT NOT NULL,
      done_at BIGINT NOT NULL,
      data JSONB,
      PRIMARY KEY (user_id, course, lesson)
    )`).then(() => undefined).catch((err) => { ready = null; throw err; });
  return ready;
}

/** What a device sent, with anything that isn't a lesson left out. */
export function cleanProgress(body: unknown, now = Date.now()): (Finished & { course: CourseKey })[] {
  const out: (Finished & { course: CourseKey })[] = [];
  for (const course of COURSES) {
    const rows = (body as Record<string, unknown> | null)?.[course];
    if (!Array.isArray(rows)) continue;
    const seen = new Set<string>();
    for (const r of rows.slice(0, 500)) {
      const lesson = typeof r?.lesson === "string" ? r.lesson : "";
      if (!/^[a-z0-9-]{1,80}$/.test(lesson) || seen.has(lesson)) continue;
      seen.add(lesson);
      const at = Number.isFinite(r.at) ? Math.max(0, Math.min(Math.floor(r.at), now)) : 0;
      const { right, total } = r.data ?? {};
      const scored = Number.isInteger(right) && Number.isInteger(total) && total > 0 && total <= 50 && right >= 0 && right <= total;
      if (course === "wol-quiz" && !scored) continue;
      out.push({ course, lesson, at, ...(course === "wol-quiz" ? { data: { right, total } } : {}) });
    }
  }
  return out;
}

/** Add what this device has; answer with all of it. */
export async function syncProgress(userId: number, body: unknown): Promise<Progress> {
  await ensureTable();
  const person = await personOf(userId);
  const rows = cleanProgress(body);
  if (rows.length) {
    // A lesson keeps its latest finish; a retaken quiz, its latest score.
    await pool.query(
      `INSERT INTO course_lessons_done (user_id, course, lesson, done_at, data)
       SELECT $1, * FROM UNNEST($2::text[], $3::text[], $4::bigint[], $5::jsonb[])
       ON CONFLICT (user_id, course, lesson) DO UPDATE
         SET done_at = EXCLUDED.done_at, data = EXCLUDED.data
         WHERE EXCLUDED.done_at > course_lessons_done.done_at`,
      [person, rows.map((r) => r.course), rows.map((r) => r.lesson), rows.map((r) => r.at), rows.map((r) => (r.data ? JSON.stringify(r.data) : null))],
    );
  }
  // A phone's account-less row and the account it was signed in to are one person.
  const ids = await idsOfPerson(person);
  const r = await pool.query(
    `SELECT DISTINCT ON (course, lesson) course, lesson, done_at, data FROM course_lessons_done
      WHERE user_id = ANY($1::int[]) ORDER BY course, lesson, done_at DESC`, [ids]);
  const all: Progress = { saints: [], presence: [], "wol-quiz": [] };
  for (const x of r.rows as { course: CourseKey; lesson: string; done_at: string; data: Finished["data"] | null }[]) {
    all[x.course]?.push({ lesson: x.lesson, at: Number(x.done_at), ...(x.data ? { data: x.data } : {}) });
  }
  return all;
}
