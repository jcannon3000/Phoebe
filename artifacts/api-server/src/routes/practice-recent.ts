/**
 * WHAT THEY'VE BEEN DOING (owner, 2026-12-12: "with practices, order it based
 * on what they've done in the past 14 days").
 *
 *   GET /api/me/practice-recent?tz=<IANA>  →  { days: { [key]: number } }
 *
 * For each Practices-page row (lib/practiceDirectory's `recentKey`), how many
 * of the last 14 local days it was kept. The page sorts on it, most-kept
 * first; rows never kept keep the directory's own order beneath. Read from
 * the same records the weekly grid reads (routes/users.ts practice-week):
 * prayer_sessions by surface, practice_completion by section, breath_sessions,
 * and the Daily Quizzes' study_quiz_points. Simple Guided Prayer posts a
 * shared devotion surface, so it can't be told apart and isn't counted.
 *
 * Any table that isn't there yet counts as nothing: a missing count only
 * leaves a row where the directory put it.
 */
import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";

const router: IRouter = Router();

const SURFACE_KEYS: Record<string, string[]> = {
  office: ["morning-prayer", "evening-prayer", "compline", "noonday", "national-cathedral", "morning-office-podcast", "evening-office-podcast", "compline-office-podcast"],
  scripture: ["scripture", "scripture-audio"],
  contemplation: ["contemplation"],
  lectio: ["abiding-lectio-audio"],
  examen: ["examen"],
  payg: ["payg-audio"],
};
const SECTION_KEYS: Record<string, string[]> = {
  lectio: ["lectio"],
  examen: ["examen"],
  listening: ["listening"],
  rosary: ["rosary"],
  icons: ["icons"],
  spirituals: ["spirituals"],
};

router.get("/me/practice-recent", async (req, res): Promise<void> => {
  const userId = req.user ? (req.user as { id: number }).id : null;
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const raw = typeof req.query.tz === "string" ? req.query.tz : "";
  let tz = "America/New_York";
  try { if (raw) { new Intl.DateTimeFormat("en-CA", { timeZone: raw }); tz = raw; } } catch { /* keep the default */ }
  const since = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(Date.now() - 13 * 86400000));

  const sets = new Map<string, Set<string>>();
  const add = (key: string, day: string) => { let s = sets.get(key); if (!s) sets.set(key, (s = new Set())); s.add(day); };
  const surfaceToKey = new Map<string, string>();
  for (const [k, list] of Object.entries(SURFACE_KEYS)) for (const s of list) surfaceToKey.set(s, k);
  const sectionToKey = new Map<string, string>();
  for (const [k, list] of Object.entries(SECTION_KEYS)) for (const s of list) sectionToKey.set(s, k);
  const safe = async <T,>(q: Promise<{ rows: T[] }>): Promise<T[]> => { try { return (await q).rows; } catch { return []; } };

  const [sessions, sections, breaths, quizzes] = await Promise.all([
    safe<{ surface: string; day: string }>(pool.query(
      `SELECT DISTINCT surface, to_char((ended_at AT TIME ZONE $2)::date, 'YYYY-MM-DD') AS day
         FROM prayer_sessions
        WHERE user_id = $1 AND surface = ANY($3) AND ended_at >= NOW() - INTERVAL '15 days'
          AND (completed = TRUE OR surface IN ('contemplation', 'payg-audio', 'abiding-lectio-audio', 'scripture-audio') OR (surface = 'national-cathedral' AND duration_seconds >= 180))`,
      [userId, tz, [...surfaceToKey.keys()]],
    )),
    safe<{ section: string; day: string }>(pool.query(
      `SELECT DISTINCT section, local_date AS day FROM practice_completion
        WHERE user_id = $1 AND section = ANY($2) AND local_date >= $3`,
      [userId, [...sectionToKey.keys()], since],
    )),
    safe<{ day: string }>(pool.query(
      `SELECT DISTINCT day FROM breath_sessions WHERE user_id = $1 AND day >= $2`,
      [userId, since],
    )),
    safe<{ day: string }>(pool.query(
      // The Gospel trivia is a bonus beside the Daily Quiz, not the practice itself.
      `SELECT DISTINCT to_char(created_at AT TIME ZONE $2, 'YYYY-MM-DD') AS day FROM study_quiz_points
        WHERE user_id = $1 AND created_at >= NOW() - INTERVAL '15 days' AND step_key NOT LIKE 'gospel-%'`,
      [userId, tz],
    )),
  ]);
  for (const r of sessions) { const k = surfaceToKey.get(r.surface); if (k && r.day >= since) add(k, r.day); }
  for (const r of sections) { const k = sectionToKey.get(r.section); if (k) add(k, String(r.day)); }
  for (const r of breaths) add("cobreathe", String(r.day));
  for (const r of quizzes) if (r.day >= since) add("study", r.day);

  const days: Record<string, number> = {};
  for (const [k, s] of sets) days[k] = s.size;
  res.json({ days });
});

export default router;
