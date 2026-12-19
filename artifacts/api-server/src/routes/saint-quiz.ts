import { Router, type IRouter, type Request, type Response } from "express";
import { pool } from "@workspace/db";
import { rateLimit } from "../lib/rate-limit";
import { isSuperAdminUser } from "../lib/superAdmin";
import { SAINT_QUIZ_OG } from "../lib/saintQuizOg.generated";
import { logger } from "../lib/logger";

/**
 * WHICH EPISCOPAL SAINT ARE YOU? — every finished quiz, kept so its answers and
 * results can be read for trends (owner, 2026-12-19: "also record answers and
 * results so we can see trends and improve").
 *
 * ANONYMOUS. No account id, no email, no IP address is kept: only the answers, the
 * result, a random id the page makes for the device (so a retake can be told from a
 * new person), what kind of device, whether they were signed in, and whether they
 * came by someone's link. The table is saint_quiz_takes (lib/migrate.ts); raw SQL,
 * no pgTable.
 *
 * Scoring stays on the device (mymonastery lib/saintQuiz). The server checks the
 * shape of what it is sent and that the result names real people, nothing more.
 *
 *   POST /api/saint-quiz/takes  — anyone, no sign-in; rate-limited per address
 *   GET  /api/admin/saint-quiz  — super admin: the trends, for one question set
 */

const router: IRouter = Router();

const RESULT_RE = /^([a-z]+)(?:\.[a-z]+){2,7}\.([A-Z]{5})(?:\.\d{1,3}){5}$/;
const SIG_RE = /^-?[a-z0-9]{1,16}$/;
const TAKER_RE = /^[A-Za-z0-9_-]{8,64}$/;
const PLATFORMS = new Set(["ios", "android", "web"]);

function uid(req: Request): number | null {
  const u = req.user as { id?: number } | undefined;
  return typeof u?.id === "number" ? u.id : null;
}

router.post(
  "/saint-quiz/takes",
  // A person finishes it in about six minutes; this is for a script, not a person.
  rateLimit({ name: "saint-quiz-takes", max: 30, windowMs: 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const b = (req.body ?? {}) as Record<string, unknown>;
    const answers = b["answers"];
    const code = typeof b["code"] === "string" ? b["code"] : "";
    const sig = typeof b["sig"] === "string" ? b["sig"] : "";
    const m = RESULT_RE.exec(code);
    const ok = Array.isArray(answers)
      && answers.length >= 1 && answers.length <= 60
      && answers.every((a) => Number.isInteger(a) && (a as number) >= 0 && (a as number) <= 20)
      && !!m && !!SAINT_QUIZ_OG[m[1]!]
      && code.split(".").slice(0, -6).every((id) => !!SAINT_QUIZ_OG[id])
      && SIG_RE.test(sig);
    if (!ok) { res.status(400).json({ error: "bad_take" }); return; }
    const taker = typeof b["taker"] === "string" && TAKER_RE.test(b["taker"]) ? b["taker"] : null;
    const platform = typeof b["platform"] === "string" && PLATFORMS.has(b["platform"]) ? b["platform"] : "web";
    const fromFriend = b["fromFriend"] === true;
    const u = req.user as { id?: number; isAnonymous?: boolean } | undefined;
    const signedIn = uid(req) !== null && !u?.isAnonymous;
    try {
      await pool.query(
        `INSERT INTO saint_quiz_takes (taker, sig, answers, code, top_id, traits, platform, signed_in, from_friend)
         VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8, $9)`,
        [taker, sig, JSON.stringify(answers), code, m![1], m![2], platform, signedIn, fromFriend],
      );
      res.status(204).end();
    } catch (err) {
      logger.error({ err }, "saint quiz take not recorded");
      res.status(500).json({ error: "not_recorded" });
    }
  },
);

router.get("/admin/saint-quiz", async (req: Request, res: Response): Promise<void> => {
  const me = uid(req);
  if (me === null) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!(await isSuperAdminUser(me))) { res.status(403).json({ error: "Admin access required" }); return; }
  try {
    // The question set: the one asked for, else the one most recently answered.
    const sets = (await pool.query(
      `SELECT sig, COUNT(*)::int AS n, MAX(created_at) AS last
         FROM saint_quiz_takes GROUP BY sig ORDER BY MAX(created_at) DESC`,
    )).rows as { sig: string; n: number; last: string }[];
    const asked = typeof req.query["sig"] === "string" ? req.query["sig"] : "";
    const sig = sets.some((s) => s.sig === asked) ? asked : (sets[0]?.sig ?? "");

    const totals = (await pool.query(
      `SELECT COUNT(*)::int AS takes,
              COUNT(DISTINCT taker)::int AS takers,
              COUNT(*) FILTER (WHERE taker IS NULL)::int AS no_taker,
              COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '7 days')::int AS last7,
              COUNT(*) FILTER (WHERE created_at > NOW() - INTERVAL '30 days')::int AS last30,
              COUNT(*) FILTER (WHERE signed_in)::int AS signed_in,
              COUNT(*) FILTER (WHERE from_friend)::int AS from_friend,
              COUNT(*) FILTER (WHERE platform = 'ios')::int AS ios,
              COUNT(*) FILTER (WHERE platform = 'android')::int AS android,
              COUNT(*) FILTER (WHERE platform = 'web')::int AS web
         FROM saint_quiz_takes`,
    )).rows[0];
    // Days in Eastern time, the app's day everywhere else.
    const byDay = (await pool.query(
      `SELECT to_char((created_at AT TIME ZONE 'America/New_York')::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS n
         FROM saint_quiz_takes
        WHERE created_at > NOW() - INTERVAL '30 days'
        GROUP BY 1 ORDER BY 1`,
    )).rows;
    const bySaint = (await pool.query(
      `SELECT top_id AS id, COUNT(*)::int AS n FROM saint_quiz_takes GROUP BY 1 ORDER BY 2 DESC`,
    )).rows;
    const byTrait = (await pool.query(
      `SELECT substr(traits, 1, 1) AS k, COUNT(*)::int AS n FROM saint_quiz_takes GROUP BY 1 ORDER BY 2 DESC`,
    )).rows;
    // Every answer to every question, for this question set.
    const answers = sig ? (await pool.query(
      `SELECT (e.ord - 1)::int AS q, e.a::int AS a, COUNT(*)::int AS n
         FROM saint_quiz_takes t, jsonb_array_elements_text(t.answers) WITH ORDINALITY AS e(a, ord)
        WHERE t.sig = $1
        GROUP BY 1, 2 ORDER BY 1, 2`,
      [sig],
    )).rows : [];
    const setTakes = sets.find((s) => s.sig === sig)?.n ?? 0;
    res.json({ sig, sets, totals, byDay, bySaint, byTrait, answers, setTakes });
  } catch (err) {
    logger.error({ err }, "saint quiz stats failed");
    res.status(500).json({ error: "stats_failed" });
  }
});

export default router;
