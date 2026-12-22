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
 *   PUT  /api/admin/saint-quiz/preview  — super admin: who the plain link's preview names
 *   GET  /api/saint-quiz/preview/<v>.jpg — that preview's picture (public)
 */

const router: IRouter = Router();

/**
 * THE PLAIN QUIZ LINK'S PREVIEW (owner, 2026-12-19: "for admins allow them to pick
 * one to be the default when they send it"). withphoebe.app/saint-quiz, sent with no
 * result in it, previews with the quiz picture (og/saint/quiz.jpg) — or, when an
 * admin has picked one or two people, with an INVITATION naming them: "Which
 * Episcopal saint are you? Take the quiz to find out. You might be …". Never a
 * person's own card: that says "I am X", and the sender isn't (owner, the same day:
 * "don't have it say I was that … You may be Catherine, you might be X saint").
 *
 * The picture is drawn by the admin's browser with the app's card code
 * (lib/saintQuiz/card.ts drawQuizMightBe) when they pick, and kept here — one row of
 * saint_quiz_preview (lib/migrate.ts) — served at /api/saint-quiz/preview/<v>.jpg,
 * where v changes with every pick so no cache keeps an old one. app.ts reads the
 * pick for every /saint-quiz page, so it is held a minute, and dropped on a change.
 * A name that is no longer one of the quiz's people is left out; none left = no pick.
 */
export interface SaintQuizPreview { ids: string[]; v: string }
let previewCache: { at: number; value: SaintQuizPreview | null } | null = null;
let imageCache: { v: string; jpeg: Buffer } | null = null;
/** Where the pick lived first (app_settings, d68d49ea); cleared on every save. */
const OLD_PREVIEW_KEY = "saintQuizPreview";
const PREVIEW_ROW = `SELECT ids, jpeg, (EXTRACT(EPOCH FROM updated_at) * 1000)::bigint::text AS v FROM saint_quiz_preview WHERE id = 1`;

export async function readSaintQuizPreview(): Promise<SaintQuizPreview | null> {
  if (previewCache && Date.now() - previewCache.at < 60_000) return previewCache.value;
  let value: SaintQuizPreview | null = null;
  try {
    const row = (await pool.query(PREVIEW_ROW)).rows[0] as { ids?: unknown; jpeg?: Buffer; v?: string } | undefined;
    const ids = Array.isArray(row?.ids) ? (row!.ids as unknown[]).filter((id): id is string => typeof id === "string" && !!SAINT_QUIZ_OG[id]) : [];
    if (row && ids.length) value = { ids, v: String(row.v) };
    if (row?.jpeg) imageCache = { v: String(row.v), jpeg: row.jpeg };
  } catch (err) {
    logger.warn({ err }, "saint quiz preview pick not read; using the quiz picture");
  }
  previewCache = { at: Date.now(), value };
  return value;
}

// GET /api/saint-quiz/preview/<v>.jpg — the picked preview's picture. Public: Messages,
// Slack and the rest fetch it with no session.
const PREVIEW_FILE_RE = /^(\d{1,16})\.jpg$/;
router.get("/saint-quiz/preview/:file", async (req: Request, res: Response): Promise<void> => {
  const m = PREVIEW_FILE_RE.exec(String(req.params.file ?? ""));
  if (!m) { res.status(404).end(); return; }
  try {
    if (!imageCache) { previewCache = null; await readSaintQuizPreview(); }
    if (!imageCache) { res.status(404).end(); return; }
    res.type("image/jpeg");
    // An address never changes what it shows; an old address gets today's picture, briefly.
    res.setHeader("Cache-Control", m[1] === imageCache.v ? "public, max-age=31536000, immutable" : "public, max-age=300");
    res.send(imageCache.jpeg);
  } catch (err) {
    logger.error({ err }, "saint quiz preview picture not served");
    res.status(500).end();
  }
});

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
  // A person finishes it in about six minutes; these are for a script, not a person.
  // Per DEVICE first, and generous per address: a parish or a campus on one wifi is
  // one address, and 30 an hour there dropped the takes after the thirtieth
  // (owner, 2026-12-22: "i dont think its counting all results").
  rateLimit({ name: "saint-quiz-takes", max: 600, windowMs: 60 * 60 * 1000 }),
  rateLimit({
    name: "saint-quiz-takes-device", max: 30, windowMs: 60 * 60 * 1000,
    keyFn: (req) => { const t = (req.body as { taker?: unknown } | undefined)?.taker; return typeof t === "string" && TAKER_RE.test(t) ? t : null; },
  }),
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
    // When it was finished: a take that waited on the device keeps its own day.
    // Only a sensible time is believed; anything else is now.
    const at = typeof b["at"] === "number" && Number.isFinite(b["at"]) && b["at"] <= Date.now() && b["at"] > Date.now() - 60 * 86_400_000
      ? new Date(b["at"]) : new Date();
    try {
      // THE SAME TAKE IS KEPT ONCE. The device sends until it hears back, and sends a
      // result it isn't sure about again (mymonastery lib/saintQuiz/record), so the same
      // device with the same answers is the same take.
      await pool.query(
        `INSERT INTO saint_quiz_takes (created_at, taker, sig, answers, code, top_id, traits, platform, signed_in, from_friend)
         SELECT $1::timestamptz, $2::text, $3::text, $4::jsonb, $5::text, $6::text, $7::text, $8::text, $9::boolean, $10::boolean
          WHERE NOT EXISTS (
            SELECT 1 FROM saint_quiz_takes WHERE $2::text IS NOT NULL AND taker = $2 AND code = $5 AND answers = $4::jsonb
          )`,
        [at, taker, sig, JSON.stringify(answers), code, m![1], m![2], platform, signedIn, fromFriend],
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
    previewCache = null;
    const preview = await readSaintQuizPreview();
    res.json({ sig, sets, totals, byDay, bySaint, byTrait, answers, setTakes, preview });
  } catch (err) {
    logger.error({ err }, "saint quiz stats failed");
    res.status(500).json({ error: "stats_failed" });
  }
});

// PUT /api/admin/saint-quiz/preview { ids: ["<person id>", …], image: "<base64 JPEG>" }
// — one or two people and the invitation drawn for them; { ids: [] } = the quiz picture.
const JPEG_DATA_PREFIX = /^data:image\/jpeg;base64,/;
router.put("/admin/saint-quiz/preview", async (req: Request, res: Response): Promise<void> => {
  const me = uid(req);
  if (me === null) { res.status(401).json({ error: "Unauthorized" }); return; }
  if (!(await isSuperAdminUser(me))) { res.status(403).json({ error: "Admin access required" }); return; }
  const b = (req.body ?? {}) as { ids?: unknown; image?: unknown };
  const ids = b.ids;
  if (!Array.isArray(ids) || ids.length > 2 || new Set(ids).size !== ids.length
    || !ids.every((id) => typeof id === "string" && !!SAINT_QUIZ_OG[id])) {
    res.status(400).json({ error: "Pick one or two of the quiz's people, or none." });
    return;
  }
  let jpeg: Buffer | null = null;
  if (ids.length) {
    jpeg = Buffer.from(typeof b.image === "string" ? b.image.replace(JPEG_DATA_PREFIX, "") : "", "base64");
    if (jpeg.length < 5_000 || jpeg.length > 3_000_000 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8 || jpeg[2] !== 0xff) {
      res.status(400).json({ error: "The preview picture didn't come through. Try again." });
      return;
    }
  }
  try {
    if (!jpeg) {
      await pool.query(`DELETE FROM saint_quiz_preview WHERE id = 1`);
    } else {
      await pool.query(
        `INSERT INTO saint_quiz_preview (id, ids, jpeg, updated_by) VALUES (1, $1::jsonb, $2, $3)
         ON CONFLICT (id) DO UPDATE SET ids = EXCLUDED.ids, jpeg = EXCLUDED.jpeg, updated_at = NOW(), updated_by = EXCLUDED.updated_by`,
        [JSON.stringify(ids), jpeg, me],
      );
    }
    await pool.query(`DELETE FROM app_settings WHERE key = $1`, [OLD_PREVIEW_KEY]);
    previewCache = null;
    imageCache = null;
    res.setHeader("Cache-Control", "no-store");
    res.json({ preview: await readSaintQuizPreview() });
  } catch (err) {
    logger.error({ err }, "saint quiz preview pick not saved");
    res.status(500).json({ error: "not_saved" });
  }
});

export default router;
