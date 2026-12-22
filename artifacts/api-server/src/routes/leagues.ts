/**
 * GROUPS THAT KEEP SCORE — see lib/leagues for what they are and why they are
 * not the communities.
 *
 *   GET    /api/leagues/invite/:token      public — a link's group name, before joining
 *   POST   /api/leagues/join               { token, name } — join by the private link
 *   GET    /api/leagues                    my groups (+ whether I can start one)
 *   POST   /api/leagues                    { name, myName? } — START ONE: super admins only
 *   GET    /api/leagues/:id                the group's score and board for this week, past weeks, members
 *   PATCH  /api/leagues/:id                { name }            — group admin
 *   DELETE /api/leagues/:id                                    — group admin
 *   POST   /api/leagues/:id/rotate-invite                      — group admin
 *   DELETE /api/leagues/:id/members/:userId                    — group admin: remove someone
 *   PATCH  /api/leagues/:id/me             { name }            — rename myself
 *   POST   /api/leagues/:id/leave                              — leave (a group admin deletes instead)
 *
 * ADMINS ONLY, as far as the owner has asked: starting a group is for app super
 * admins (beta_users.is_admin). Joining is not — the point of the private link
 * is that a friend opens it and is in, with or without an account — and what
 * the group's own admins can do (invite, remove, rename, delete) is theirs.
 * The invite token is shown to a group's admins and to nobody else.
 */
import { Router, type IRouter, type Request, type Response } from "express";
import { pool } from "@workspace/db";
import { perUserRateLimit, rateLimit } from "../lib/rate-limit";
import { isSuperAdminUser } from "../lib/superAdmin";
import {
  INVITE_TOKEN_RE, MAX_LEAGUE_MEMBERS, cleanName, ensureLeagueTables, idsOfPerson, leagueMembers,
  membershipOf, newInviteToken, personOf, standingsFor, type Member, type WeekResult,
  asLeagueKind, leagueKind, addDailyQuizToRoutine, groupScoreFor, totalOf,
} from "../lib/leagues";
import { currentWeek } from "../lib/leagueWeek";

const router: IRouter = Router();

type LeagueRow = { id: number; name: string; invite_token: string; created_by: number | null; created_at: Date };

function uid(req: Request): number | null {
  const u = req.user as { id?: number } | undefined;
  return typeof u?.id === "number" ? u.id : null;
}

function leagueId(req: Request): number | null {
  const raw = String(req.params["id"] ?? "");
  return /^\d{1,9}$/.test(raw) ? parseInt(raw, 10) : null;
}

async function loadLeague(id: number): Promise<LeagueRow | null> {
  const r = await pool.query(`SELECT id, name, invite_token, created_by, created_at FROM leagues WHERE id = $1`, [id]);
  return (r.rows[0] as LeagueRow | undefined) ?? null;
}

/** "Jeremy Cannon" → "Jeremy C." — a name to show the others when nobody has been asked for one. */
function shortName(full: string | null | undefined): string | null {
  const parts = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return null;
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.` : parts[0]!;
}

async function accountName(userId: number): Promise<string | null> {
  const r = await pool.query(`SELECT name, is_anonymous FROM users WHERE id = $1`, [userId]);
  const row = r.rows[0] as { name: string | null; is_anonymous: boolean } | undefined;
  return row && !row.is_anonymous ? shortName(row.name) : null;
}

type Access = { league: LeagueRow; me: Member | null; canManage: boolean; superAdmin: boolean };

/** The group, if the viewer is in it (or is a super admin looking in). Sends the refusal itself. */
async function accessTo(req: Request, res: Response, opts: { manage?: boolean } = {}): Promise<Access | null> {
  const userId = uid(req);
  if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return null; }
  const id = leagueId(req);
  if (id === null) { res.status(400).json({ error: "bad_id" }); return null; }
  await ensureLeagueTables();
  const league = await loadLeague(id);
  if (!league) { res.status(404).json({ error: "not_found" }); return null; }
  const me = await membershipOf(id, userId);
  const superAdmin = await isSuperAdminUser(userId);
  if (!me && !superAdmin) { res.status(404).json({ error: "not_found" }); return null; }
  const canManage = me?.role === "admin" || superAdmin;
  if (opts.manage && !canManage) { res.status(403).json({ error: "forbidden" }); return null; }
  return { league, me, canManage, superAdmin };
}

// ── The private link ─────────────────────────────────────────────────────────

// GET /api/leagues/invite/:token — public. Only the name and the head count: enough to
// know whose invitation it is, nothing about who is in it.
router.get(
  "/leagues/invite/:token",
  rateLimit({ name: "league-invite-lookup", max: 60, windowMs: 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const token = String(req.params["token"] ?? "");
    if (!INVITE_TOKEN_RE.test(token)) { res.status(404).json({ error: "not_found" }); return; }
    try {
      await ensureLeagueTables();
      const r = await pool.query(
        `SELECT l.id, l.name, l.kind, (SELECT COUNT(*) FROM league_members m WHERE m.league_id = l.id)::int AS members
           FROM leagues l WHERE l.invite_token = $1`,
        [token],
      );
      const row = r.rows[0] as { id: number; name: string; kind: string; members: number } | undefined;
      if (!row) { res.status(404).json({ error: "not_found" }); return; }
      res.setHeader("Cache-Control", "no-store");
      res.json({ name: row.name, kind: asLeagueKind(row.kind), memberCount: row.members, full: row.members >= MAX_LEAGUE_MEMBERS });
    } catch (err) {
      console.warn("[leagues] invite lookup failed:", err);
      res.status(500).json({ error: "read_failed" });
    }
  },
);

// POST /api/leagues/join { token, name }
router.post(
  "/leagues/join",
  perUserRateLimit("league-join", { max: 20, windowMs: 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const userId = uid(req);
    if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }
    const token = String(req.body?.token ?? "");
    if (!INVITE_TOKEN_RE.test(token)) { res.status(404).json({ error: "not_found" }); return; }
    const name = cleanName(req.body?.name);
    if (!name) { res.status(400).json({ error: "name_required" }); return; }
    try {
      await ensureLeagueTables();
      const r = await pool.query(`SELECT id FROM leagues WHERE invite_token = $1`, [token]);
      const row = r.rows[0] as { id: number } | undefined;
      if (!row) { res.status(404).json({ error: "not_found" }); return; }
      // Already in — through this phone or the account it signed in to.
      if (await membershipOf(row.id, userId)) { res.json({ id: row.id, alreadyMember: true }); return; }
      const count = await pool.query(`SELECT COUNT(*)::int AS n FROM league_members WHERE league_id = $1`, [row.id]);
      if (Number(count.rows[0]?.n ?? 0) >= MAX_LEAGUE_MEMBERS) { res.status(409).json({ error: "full" }); return; }
      await pool.query(
        `INSERT INTO league_members (league_id, user_id, role, display_name) VALUES ($1, $2, 'member', $3)
           ON CONFLICT (league_id, user_id) DO NOTHING`,
        [row.id, userId, name],
      );
      // The group IS the Daily Quizzes — joining one puts the practice in
      // their routine (owner, 2026-12-19). Only on a fresh membership, so a
      // later removal stays removed. See addDailyQuizToRoutine.
      await addDailyQuizToRoutine(userId);
      res.json({ id: row.id });
    } catch (err) {
      console.warn("[leagues] join failed:", err);
      res.status(500).json({ error: "join_failed" });
    }
  },
);

// ── Mine, and starting one ───────────────────────────────────────────────────

// GET /api/leagues
router.get("/leagues", async (req: Request, res: Response): Promise<void> => {
  const userId = uid(req);
  if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }
  try {
    await ensureLeagueTables();
    const ids = await idsOfPerson(await personOf(userId));
    const r = await pool.query(
      `SELECT l.id, l.name, l.kind, MIN(CASE WHEN m.role = 'admin' THEN 0 ELSE 1 END) AS admin_rank,
              (SELECT COUNT(*) FROM league_members c WHERE c.league_id = l.id)::int AS members
         FROM leagues l JOIN league_members m ON m.league_id = l.id
        WHERE m.user_id = ANY($1::int[])
        GROUP BY l.id, l.name, l.kind
        ORDER BY l.created_at DESC`,
      [ids],
    );
    res.setHeader("Cache-Control", "no-store");
    res.json({
      canCreate: await isSuperAdminUser(userId),
      leagues: (r.rows as Array<{ id: number; name: string; kind: string; admin_rank: number; members: number }>).map((l) => ({
        id: l.id,
        name: l.name,
        kind: asLeagueKind(l.kind),
        role: Number(l.admin_rank) === 0 ? "admin" : "member",
        memberCount: l.members,
      })),
    });
  } catch (err) {
    console.warn("[leagues] list failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
});

// POST /api/leagues { name, myName? } — super admins only.
router.post(
  "/leagues",
  perUserRateLimit("league-create", { max: 20, windowMs: 24 * 60 * 60 * 1000 }),
  async (req: Request, res: Response): Promise<void> => {
    const userId = uid(req);
    if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }
    if (!(await isSuperAdminUser(userId))) { res.status(403).json({ error: "forbidden" }); return; }
    const name = cleanName(req.body?.name, 40);
    if (!name || name.length < 2) { res.status(400).json({ error: "name_required" }); return; }
    try {
      await ensureLeagueTables();
      const myName = cleanName(req.body?.myName) ?? (await accountName(userId)) ?? "Me";
      const made = await pool.query(
        `INSERT INTO leagues (name, invite_token, created_by, kind) VALUES ($1, $2, $3, $4) RETURNING id`,
        [name, newInviteToken(), userId, asLeagueKind(req.body?.kind)],
      );
      const id = Number(made.rows[0]!.id);
      await pool.query(
        `INSERT INTO league_members (league_id, user_id, role, display_name) VALUES ($1, $2, 'admin', $3)`,
        [id, userId, myName],
      );
      res.status(201).json({ id });
    } catch (err) {
      console.warn("[leagues] create failed:", err);
      res.status(500).json({ error: "create_failed" });
    }
  },
);

// ── One group ────────────────────────────────────────────────────────────────

// GET /api/leagues/:id
router.get("/leagues/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res);
    if (!a) return;
    const week = currentWeek();
    const standings = await standingsFor(a.league.id, week);
    const history = await pool.query(
      `SELECT week_start, result FROM league_weeks WHERE league_id = $1 ORDER BY week_start DESC LIMIT 8`,
      [a.league.id],
    );
    const myPerson = a.me?.person ?? null;
    res.setHeader("Cache-Control", "no-store");
    res.json({
      league: {
        id: a.league.id,
        name: a.league.name,
        kind: await leagueKind(a.league.id),
        role: a.me?.role ?? null,
        canManage: a.canManage,
        // The private link goes to the people who may hand it out, and to no one else.
        inviteToken: a.canManage ? a.league.invite_token : undefined,
        myName: a.me?.name ?? null,
        memberCount: standings.length,
        full: standings.length >= MAX_LEAGUE_MEMBERS,
      },
      week,
      // Everyone's points together, last week's and the best week (owner,
      // 2026-12-22): shown above the board. lib/leagues groupScoreFor.
      score: await groupScoreFor(a.league.id, week, standings),
      standings: standings.map((s) => ({
        rank: s.rank,
        name: s.name,
        points: s.points,
        role: s.role,
        isMe: s.person === myPerson,
        // The id a group admin removes someone by; nobody else needs it.
        userId: a.canManage ? s.userId : undefined,
      })),
      history: (history.rows as Array<{ week_start: string; result: WeekResult }>).map((h) => ({
        weekStart: h.week_start,
        total: totalOf(h.result.rows),
        top: h.result.top,
        winners: h.result.winners.map((w) => w.name),
        myRank: myPerson === null ? null : (h.result.rows.find((r) => r.person === myPerson)?.rank ?? null),
      })),
    });
  } catch (err) {
    console.warn("[leagues] read failed:", err);
    res.status(500).json({ error: "read_failed" });
  }
});

// PATCH /api/leagues/:id { name }
router.patch("/leagues/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res, { manage: true });
    if (!a) return;
    const name = cleanName(req.body?.name, 40);
    if (!name || name.length < 2) { res.status(400).json({ error: "name_required" }); return; }
    await pool.query(`UPDATE leagues SET name = $2 WHERE id = $1`, [a.league.id, name]);
    res.json({ ok: true });
  } catch (err) {
    console.warn("[leagues] rename failed:", err);
    res.status(500).json({ error: "save_failed" });
  }
});

// DELETE /api/leagues/:id
router.delete("/leagues/:id", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res, { manage: true });
    if (!a) return;
    await pool.query(`DELETE FROM leagues WHERE id = $1`, [a.league.id]);
    res.json({ ok: true });
  } catch (err) {
    console.warn("[leagues] delete failed:", err);
    res.status(500).json({ error: "delete_failed" });
  }
});

// PATCH /api/leagues/:id/kind { kind } — what the group is scored on (owner,
// 2026-12-12: "the points are not working in the leaderboard"). A group started
// before quiz groups existed was saved as "practice", so the Daily Quizzes'
// board never listed it; its admin can turn it into a quiz group here.
router.patch("/leagues/:id/kind", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res, { manage: true });
    if (!a) return;
    const kind = asLeagueKind(req.body?.kind);
    await pool.query(`UPDATE leagues SET kind = $2 WHERE id = $1`, [a.league.id, kind]);
    res.json({ ok: true, kind });
  } catch (err) {
    console.warn("[leagues] kind failed:", err);
    res.status(500).json({ error: "save_failed" });
  }
});

// POST /api/leagues/:id/rotate-invite — a new private link; the old one stops working.
router.post("/leagues/:id/rotate-invite", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res, { manage: true });
    if (!a) return;
    const token = newInviteToken();
    await pool.query(`UPDATE leagues SET invite_token = $2 WHERE id = $1`, [a.league.id, token]);
    res.json({ inviteToken: token });
  } catch (err) {
    console.warn("[leagues] rotate failed:", err);
    res.status(500).json({ error: "save_failed" });
  }
});

// DELETE /api/leagues/:id/members/:userId — remove someone. A group admin can't be removed
// (delete the group instead), so nobody is ever left running a group they can't reach.
router.delete("/leagues/:id/members/:userId", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res, { manage: true });
    if (!a) return;
    const raw = String(req.params["userId"] ?? "");
    if (!/^\d{1,9}$/.test(raw)) { res.status(400).json({ error: "bad_id" }); return; }
    const target = (await leagueMembers(a.league.id)).find((m) => m.userId === parseInt(raw, 10));
    if (!target) { res.status(404).json({ error: "not_found" }); return; }
    if (target.role === "admin") { res.status(400).json({ error: "cannot_remove_admin" }); return; }
    // Everyone of that person who is in the group — a device and its account both.
    await pool.query(
      `DELETE FROM league_members WHERE league_id = $1
         AND user_id IN (SELECT id FROM users WHERE COALESCE(merged_into_user_id, id) = $2)`,
      [a.league.id, target.person],
    );
    res.json({ ok: true });
  } catch (err) {
    console.warn("[leagues] remove failed:", err);
    res.status(500).json({ error: "remove_failed" });
  }
});

// PATCH /api/leagues/:id/me { name }
router.patch("/leagues/:id/me", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res);
    if (!a) return;
    if (!a.me) { res.status(404).json({ error: "not_found" }); return; }
    const name = cleanName(req.body?.name);
    if (!name) { res.status(400).json({ error: "name_required" }); return; }
    await pool.query(`UPDATE league_members SET display_name = $3 WHERE league_id = $1 AND user_id = $2`, [a.league.id, a.me.userId, name]);
    res.json({ ok: true });
  } catch (err) {
    console.warn("[leagues] rename-me failed:", err);
    res.status(500).json({ error: "save_failed" });
  }
});

// POST /api/leagues/:id/leave
router.post("/leagues/:id/leave", async (req: Request, res: Response): Promise<void> => {
  try {
    const a = await accessTo(req, res);
    if (!a) return;
    if (!a.me) { res.status(404).json({ error: "not_found" }); return; }
    if (a.me.role === "admin") { res.status(400).json({ error: "admin_cannot_leave" }); return; }
    await pool.query(
      `DELETE FROM league_members WHERE league_id = $1
         AND user_id IN (SELECT id FROM users WHERE COALESCE(merged_into_user_id, id) = $2)`,
      [a.league.id, a.me.person],
    );
    res.json({ ok: true });
  } catch (err) {
    console.warn("[leagues] leave failed:", err);
    res.status(500).json({ error: "leave_failed" });
  }
});

export default router;
