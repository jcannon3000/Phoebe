/**
 * GROUPS THAT KEEP SCORE — "leagues" in the code, "Groups" on the screen.
 *
 * Owner, 2026-12-12: "start building the group feature for admins only, and
 * they can invite through a private link people into the group. People have
 * names, people can be removed from the group, and it's just scoring who does
 * it, and a leaderboard like Duolingo, and if each week there's a winner, and
 * notifications are sent at the end of the week to see who won."
 *
 * WHY A NEW THING AND NOT THE COMMUNITIES. The communities (tables `groups` /
 * `group_members`, switched off app-wide) are parishes: a follower tier that is
 * anonymous by design and never listed to others, prayer lists, posts, a public
 * directory. A leaderboard needs the opposite — everyone named, everyone ranked
 * — so a joiner through an invite link would have landed as an unlisted
 * "follower". "League" is the internal word so nobody confuses the two.
 *
 * WHAT A POINT IS. One practice kept: one per person, per practice, per day —
 * the unit App Metrics already counts, read through the SAME query
 * (appMetricsSql.keptCtes), so the board and the admin's numbers can never
 * disagree about what counted. Just lingering on the app ("engaged") is not a
 * practice and scores nothing. Presence, not performance: no streak
 * multipliers, no bonuses — "it's just scoring who does it".
 *
 * WHO IS IN IT. Anyone with the private link, signed in or not: a phone
 * without an account is an anonymous device user with a server id and its own
 * practice records (POST /auth/anonymous). That is why every member carries a
 * NAME of their own, given at the join — a leaderboard of "Someone" rows would
 * be no leaderboard. One person, one id: a device user that later signed in is
 * pointed at its account (users.merged_into_user_id) and nothing is moved, so
 * membership, scores and pushes are all read through that pointer, as App
 * Metrics does.
 *
 * THE WEEK is Monday–Sunday, Eastern (lib/leagueWeek). The result is sealed on
 * Monday morning, once Sunday's practices have had the night to sync from
 * phones that were offline, and the push goes then.
 *
 * Tables are created here, lazily, the way the study week's points are
 * (lib/studyScores) — not in migrate.ts.
 */
import { randomBytes } from "node:crypto";
import { pool } from "@workspace/db";
import { keptCtes } from "./appMetricsSql";
import { sendPushToUser } from "./pushSender";
import { logger } from "./logger";
import { LEAGUE_TZ, addDays, currentWeek, daysBetween, etHour, etYmd, weekOfDay, type GroupWeek } from "./leagueWeek";

export const MAX_LEAGUE_MEMBERS = 50;
export const MAX_NAME_LENGTH = 30;
/** Monday, Eastern, from which a finished week's result is sealed and announced. */
export const RESULT_HOUR_ET = 8;
/** A week sealed later than this many days into the next one is kept, but not announced. */
const ANNOUNCE_WITHIN_DAYS = 2;

let tablesReady: Promise<void> | null = null;
export function ensureLeagueTables(): Promise<void> {
  tablesReady ??= (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS leagues (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        invite_token TEXT NOT NULL UNIQUE,
        created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS league_members (
        league_id INTEGER NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL DEFAULT 'member',
        display_name TEXT NOT NULL,
        joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (league_id, user_id)
      )`);
    await pool.query(`CREATE INDEX IF NOT EXISTS league_members_user_idx ON league_members (user_id)`);
    // QUIZ GROUPS (owner, 2026-12-12: "a version of group … only for the
    // quizzes … when you go to the quizzes and you see the leaderboard, you
    // only see the groups"). 'practice' scores practices kept; 'quiz' scores
    // the Daily Quizzes' points. See weekPoints.
    await pool.query(`ALTER TABLE leagues ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'practice'`);
    // LEADERBOARDS ARE ONLY FOR THE QUIZZES (owner, 2026-12-13: "There should
    // be no practice kept leaderboard, leaderboards are only for quizes").
    // Every group is a quiz group: the old ones are moved over, and
    // asLeagueKind answers "quiz" whatever is stored or sent.
    await pool.query(`ALTER TABLE leagues ALTER COLUMN kind SET DEFAULT 'quiz'`);
    await pool.query(`UPDATE leagues SET kind = 'quiz' WHERE kind <> 'quiz'`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS league_weeks (
        league_id INTEGER NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
        week_start TEXT NOT NULL,
        result JSONB NOT NULL,
        notified_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (league_id, week_start)
      )`);
  })().catch((err) => { tablesReady = null; throw err; });
  return tablesReady;
}

export function newInviteToken(): string {
  return randomBytes(18).toString("base64url");
}
export const INVITE_TOKEN_RE = /^[A-Za-z0-9_-]{16,64}$/;

/** A name as it is shown to the others: trimmed, one-spaced, no control characters. */
export function cleanName(raw: unknown, max = MAX_NAME_LENGTH): string | null {
  if (typeof raw !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const s = raw.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
  return s.length ? s : null;
}

// ── Who someone is, across a device and the account it signed in to ──────────

/** The person a user id stands for — itself, or the account it was merged into. */
export async function personOf(userId: number): Promise<number> {
  const r = await pool.query(`SELECT COALESCE(merged_into_user_id, id) AS person FROM users WHERE id = $1`, [userId]);
  return Number(r.rows[0]?.person ?? userId);
}

/** Every user id that is this person: the account and any device rows pointed at it. */
export async function idsOfPerson(person: number): Promise<number[]> {
  const r = await pool.query(`SELECT id FROM users WHERE id = $1 OR merged_into_user_id = $1`, [person]);
  const ids = (r.rows as Array<{ id: number }>).map((x) => Number(x.id));
  return ids.length ? ids : [person];
}

export type Member = {
  userId: number;
  person: number;
  name: string;
  role: "admin" | "member";
  joinedAt: string;
};

export async function leagueMembers(leagueId: number): Promise<Member[]> {
  const r = await pool.query(
    `SELECT lm.user_id, COALESCE(u.merged_into_user_id, u.id) AS person, lm.display_name, lm.role, lm.joined_at
       FROM league_members lm JOIN users u ON u.id = lm.user_id
      WHERE lm.league_id = $1
      ORDER BY lm.joined_at, lm.user_id`,
    [leagueId],
  );
  return (r.rows as Array<{ user_id: number; person: number; display_name: string; role: string; joined_at: Date }>).map((m) => ({
    userId: Number(m.user_id),
    person: Number(m.person),
    name: m.display_name,
    role: m.role === "admin" ? "admin" : "member",
    joinedAt: new Date(m.joined_at).toISOString(),
  }));
}

/** The viewer's own membership in a league, however they are signed in. */
export async function membershipOf(leagueId: number, userId: number): Promise<Member | null> {
  const ids = await idsOfPerson(await personOf(userId));
  const members = await leagueMembers(leagueId);
  return members.find((m) => ids.includes(m.userId)) ?? null;
}

/**
 * JOINING A GROUP PUTS THE DAILY QUIZ IN THEIR ROUTINE.
 *
 * Owner, 2026-12-19: "When someone joins a leader board for quizzes,
 * automatically add it to their the daily quiz to their routine, but then they
 * can take it out if they want." A group IS the Daily Quizzes kept score of,
 * so arriving on a board and then having to go find the practice in the
 * customizer was a step with no decision in it.
 *
 * Done on the SERVER, at the join, rather than in the join page: an installed
 * app runs the bundle it shipped with, so a client-side add reaches nobody
 * until they update. ([[reference_ios_web_build_drift]].)
 *
 * The rule, which is also why it can be taken out again:
 *  · `study` goes into `order` and comes out of `hidden` — the same two moves
 *    the customizer's own add makes (mymonastery lib/homeLayoutCache
 *    addHomeCard). Removing it afterwards is an ordinary edit and nothing
 *    here runs again: this fires only when a membership row is CREATED, never
 *    on a re-click of the link or on `alreadyMember`.
 *  · A person with NO saved layout is left alone. `hidden` is what governs
 *    visibility and the server backfills every unknown key into `order`
 *    ([[reference_home_layout_hidden_governs]]), so writing `{order:
 *    ["study"], hidden: []}` here would turn on every card in the app. They
 *    get the Daily Quiz from the first-open seed anyway.
 *
 * Never throws: a join must not fail over a home card.
 */
export async function addDailyQuizToRoutine(userId: number): Promise<void> {
  try {
    const r = await pool.query(`SELECT home_layout FROM users WHERE id = $1`, [userId]);
    const layout = r.rows[0]?.home_layout as { order?: string[]; hidden?: string[]; v?: number } | null | undefined;
    if (!layout || !Array.isArray(layout.order) || layout.order.length === 0) return;
    const order = [...layout.order];
    const hidden = (Array.isArray(layout.hidden) ? layout.hidden : []).filter((k) => k !== "study");
    if (!order.includes("study")) order.push("study");
    if (order.length === layout.order.length && hidden.length === (layout.hidden?.length ?? 0)) return; // already on
    await pool.query(`UPDATE users SET home_layout = $2 WHERE id = $1`, [
      userId,
      JSON.stringify({ ...layout, order, hidden }),
    ]);
  } catch (err) {
    logger.warn({ err, userId }, "[leagues] couldn't add the Daily Quiz to the routine");
  }
}

// ── Scoring ──────────────────────────────────────────────────────────────────

/**
 * Points for each person over a week: practices kept, one per practice per
 * day, read through the same `kept` set App Metrics uses and narrowed to the
 * group's people so the query reads a handful of users, not the app.
 *
 * Parameters: $1 last day · $2 first day · $3 time zone · $4 the people ·
 * $5 earliest timestamp any source needs · $6 earliest day string. (The shared
 * CTEs read $3, $5, $6; the window and the people are this query's.)
 */
const SCORES_SQL = `${keptCtes(" WHERE COALESCE(merged_into_user_id, id) = ANY($4::int[])")}
SELECT person, COUNT(*)::int AS points
  FROM kept
 WHERE day >= $2 AND day <= $1 AND practice <> 'engaged'
 GROUP BY person`;

export type LeagueKind = "practice" | "quiz";
// Always "quiz" (owner, 2026-12-13): practices kept are never scored again.
export const asLeagueKind = (_v: unknown): LeagueKind => "quiz";

export async function leagueKind(leagueId: number): Promise<LeagueKind> {
  const r = await pool.query(`SELECT kind FROM leagues WHERE id = $1`, [leagueId]);
  return asLeagueKind(r.rows[0]?.kind);
}

/**
 * A QUIZ GROUP'S POINTS: the Daily Quizzes' own (lib/studyScores), for the
 * quiz week ending on this week's Sunday — the same Monday-to-Sunday week.
 * Course lessons ("course-…") never count (owner, 2026-12-12: "If you're
 * doing it through the module, those points don't count").
 */
const QUIZ_SCORES_SQL = `
SELECT COALESCE(u.merged_into_user_id, u.id) AS person, COALESCE(SUM(p.points), 0)::int AS points
  FROM study_quiz_points p JOIN users u ON u.id = p.user_id
 WHERE p.sunday_date = $1 AND p.step_key NOT LIKE 'course-%'
   AND COALESCE(u.merged_into_user_id, u.id) = ANY($2::int[])
 GROUP BY 1`;

export async function weekPoints(people: number[], week: GroupWeek, kind: LeagueKind = "practice"): Promise<Map<number, number>> {
  const out = new Map<number, number>();
  const ids = [...new Set(people)];
  if (!ids.length) return out;
  if (kind === "quiz") {
    try {
      const q = await pool.query(QUIZ_SCORES_SQL, [week.end, ids]);
      for (const row of q.rows as Array<{ person: number; points: number }>) out.set(Number(row.person), Number(row.points));
    } catch (err) {
      // No quiz has been scored on this server yet: the table isn't there.
      if (!/study_quiz_points/.test(String((err as Error)?.message))) throw err;
    }
    return out;
  }
  const [y, m, d] = week.start.split("-").map((n) => parseInt(n, 10));
  // A day earlier than the week's first, so a late-evening Eastern session is
  // not cut off by a UTC day boundary (the same allowance App Metrics makes).
  const sinceTs = new Date(Date.UTC(y!, m! - 1, d!) - 24 * 60 * 60 * 1000).toISOString();
  const r = await pool.query(SCORES_SQL, [week.end, week.start, LEAGUE_TZ, ids, sinceTs, week.start]);
  for (const row of r.rows as Array<{ person: number; points: number }>) out.set(Number(row.person), Number(row.points));
  return out;
}

export type Standing = Member & { points: number; rank: number };

/**
 * Members ranked by points, ties sharing a rank (1, 1, 3). A person who is in
 * twice — a device that joined, then the account it signed in to — is listed
 * once, under whichever joined first.
 */
export function rankMembers(members: Member[], points: Map<number, number>): Standing[] {
  const seen = new Set<number>();
  const rows: Array<Member & { points: number }> = [];
  for (const m of members) {
    if (seen.has(m.person)) continue;
    seen.add(m.person);
    rows.push({ ...m, points: points.get(m.person) ?? 0 });
  }
  rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name) || a.userId - b.userId);
  let rank = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.points !== rows[i - 1]!.points) rank = i + 1;
    return { ...r, rank };
  });
}

export async function standingsFor(leagueId: number, week: GroupWeek): Promise<Standing[]> {
  const members = await leagueMembers(leagueId);
  return rankMembers(members, await weekPoints(members.map((m) => m.person), week, await leagueKind(leagueId)));
}

// ── A finished week ──────────────────────────────────────────────────────────

export type WeekResult = {
  top: number;
  rows: Array<{ person: number; name: string; points: number; rank: number }>;
  winners: Array<{ person: number; name: string }>;
};

/** Winners: first place, if anyone scored. A week nobody kept anything has none. */
export function resultOf(standings: Standing[]): WeekResult {
  const top = standings[0]?.points ?? 0;
  return {
    top,
    rows: standings.map((s) => ({ person: s.person, name: s.name, points: s.points, rank: s.rank })),
    winners: top > 0 ? standings.filter((s) => s.rank === 1).map((s) => ({ person: s.person, name: s.name })) : [],
  };
}

/** The result of a finished week, as it stood — who was in the group by that Sunday. */
export async function computeWeekResult(leagueId: number, week: GroupWeek): Promise<WeekResult> {
  const members = (await leagueMembers(leagueId)).filter((m) => etYmd(new Date(m.joinedAt)) <= week.end);
  const standings = rankMembers(members, await weekPoints(members.map((m) => m.person), week, await leagueKind(leagueId)));
  return resultOf(standings);
}

export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

// ── The group's points, together ─────────────────────────────────────────────

/**
 * ONE SCORE FOR THE WHOLE GROUP (owner, 2026-12-20: "instead of having people
 * compete with each other, let's have them work together to see how much points
 * they get per week … how many points everyone together gets, and they try to
 * get a high score. They'll see what their all-time high score is for a week,
 * and also what they got last week to beat that" · 2026-12-22: "Let's actually
 * have it both ways. So the first is that it shows how many points your group
 * has scored together. And then … a leaderboard of who has the most points").
 *
 * So every board carries this above its rows: this week's total, last week's,
 * and the best finished week there has been.
 *
 * A finished week is read from its SEALED result (league_weeks), not added up
 * again: someone who has since left still scored for the group that week, and
 * the score to beat must not move because of it. Last week is worked out live
 * only in the hours before Monday morning's seal.
 */
export type GroupScore = {
  /** Everyone's points this week, so far. */
  total: number;
  /** Last week's total; null when the group wasn't there yet. */
  lastWeek: number | null;
  /** The best finished week before this one; null until a week has scored. */
  best: { points: number; weekStart: string } | null;
};

export type WeekTotal = { weekStart: string; total: number };

export const totalOf = (rows: Array<{ points: number }>): number => rows.reduce((n, r) => n + r.points, 0);

/** The best of some finished weeks, the first to reach it when two tie. */
export function bestOf(weeks: WeekTotal[]): GroupScore["best"] {
  let best: GroupScore["best"] = null;
  for (const w of [...weeks].sort((a, b) => a.weekStart.localeCompare(b.weekStart))) {
    if (w.total > (best?.points ?? 0)) best = { points: w.total, weekStart: w.weekStart };
  }
  return best;
}

/** Every sealed week before a given Monday, with the group's total for it. */
async function sealedTotals(leagueId: number, beforeStart: string): Promise<WeekTotal[]> {
  const r = await pool.query(
    `SELECT week_start,
            (SELECT COALESCE(SUM((x->>'points')::int), 0) FROM jsonb_array_elements(result->'rows') x)::int AS total
       FROM league_weeks WHERE league_id = $1 AND week_start < $2`,
    [leagueId, beforeStart],
  );
  return (r.rows as Array<{ week_start: string; total: number }>).map((w) => ({ weekStart: w.week_start, total: Number(w.total) }));
}

export async function groupScoreFor(leagueId: number, week: GroupWeek, standings: Array<{ points: number }>): Promise<GroupScore> {
  const last = weekOfDay(addDays(week.start, -1));
  const finished = await sealedTotals(leagueId, week.start);
  if (!finished.some((w) => w.weekStart === last.start)) {
    const r = await pool.query(`SELECT to_char(created_at AT TIME ZONE $2, 'YYYY-MM-DD') AS day FROM leagues WHERE id = $1`, [leagueId, LEAGUE_TZ]);
    const made = (r.rows[0] as { day: string } | undefined)?.day;
    if (made && made <= last.end) finished.push({ weekStart: last.start, total: totalOf((await computeWeekResult(leagueId, last)).rows) });
  }
  return {
    total: totalOf(standings),
    lastWeek: finished.find((w) => w.weekStart === last.start)?.total ?? null,
    best: bestOf(finished),
  };
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/**
 * What each person is told on Monday morning: the group's points together and
 * how that compares, then who had the most (owner, 2026-12-22: "both ways").
 * `before` is the group's finished weeks before the one being told.
 */
export function weekPushBody(result: WeekResult, person: number, before: WeekTotal[] = [], weekStart?: string): string {
  const pts = (n: number) => `${n} ${n === 1 ? "point" : "points"}`;
  const total = totalOf(result.rows);
  const best = bestOf(before)?.points ?? 0;
  const prior = weekStart ? (before.find((w) => w.weekStart === addDays(weekStart, -7))?.total ?? 0) : 0;
  const together =
    best <= 0 ? `Together you scored ${pts(total)} last week. That's the score to beat.`
    : total > best ? `Together you scored ${pts(total)} last week, your best week yet!`
    : total === best ? `Together you scored ${pts(total)} last week, as many as your best week.`
    : prior > 0 && total > prior ? `Together you scored ${pts(total)} last week, up from ${prior}. Your best is ${best}.`
    : `Together you scored ${pts(total)} last week. Your best is ${best}.`;

  const winners = result.winners;
  const mine = result.rows.find((r) => r.person === person);
  if (winners.some((w) => w.person === person)) {
    if (winners.length === 1) return `${together} You had the most, with ${result.top}.`;
    const others = winners.filter((w) => w.person !== person).map((w) => w.name);
    return `${together} You and ${joinNames(others)} tied for the most, with ${result.top} each.`;
  }
  const lead = winners.length === 1
    ? `${winners[0]!.name} had the most, with ${result.top}.`
    : `${joinNames(winners.map((w) => w.name))} tied for the most, with ${result.top} each.`;
  return mine && mine.points > 0 ? `${together} ${lead} You were ${ordinal(mine.rank)}, with ${mine.points}.` : `${together} ${lead}`;
}

/**
 * SEAL LAST WEEK AND TELL EACH GROUP HOW IT DID. Run on the scheduler's
 * 15-minute tick.
 *
 * From Monday 8:00 Eastern: for each group with no sealed result for the week
 * that just ended, compute it, write it (the write IS the claim — the primary
 * key lets one process win a race), and push each person once. At most once,
 * by design: a missed announcement is better than two. A week sealed after
 * Wednesday (the server was down) is still kept for the history, but not
 * announced — a result three days stale is not news. A group of one, or a week
 * nobody scored in, is sealed and left quiet.
 */
export async function runLeagueWeeklySender(now: Date = new Date()): Promise<void> {
  try {
    await ensureLeagueTables();
    const today = etYmd(now);
    const thisWeek = currentWeek(now);
    if (today === thisWeek.start && etHour(now) < RESULT_HOUR_ET) return;
    const last = weekOfDay(addDays(thisWeek.start, -1));
    const announce = daysBetween(thisWeek.start, today) <= ANNOUNCE_WITHIN_DAYS;

    const due = await pool.query(
      `SELECT l.id, l.name FROM leagues l
        WHERE to_char(l.created_at AT TIME ZONE $1, 'YYYY-MM-DD') <= $2
          AND NOT EXISTS (SELECT 1 FROM league_weeks w WHERE w.league_id = l.id AND w.week_start = $3)`,
      [LEAGUE_TZ, last.end, last.start],
    );
    for (const lg of due.rows as Array<{ id: number; name: string }>) {
      try {
        const result = await computeWeekResult(lg.id, last);
        const claim = await pool.query(
          `INSERT INTO league_weeks (league_id, week_start, result) VALUES ($1, $2, $3::jsonb)
             ON CONFLICT (league_id, week_start) DO NOTHING RETURNING league_id`,
          [lg.id, last.start, JSON.stringify(result)],
        );
        if (!claim.rowCount) continue;
        if (!announce || result.rows.length < 2 || !result.winners.length) continue;
        const before = await sealedTotals(lg.id, last.start);
        for (const row of result.rows) {
          try {
            await sendPushToUser(row.person, {
              title: lg.name,
              body: weekPushBody(result, row.person, before, last.start),
              path: `/groups/${lg.id}`,
              threadId: `league-${lg.id}`,
            });
          } catch (err) {
            logger.warn({ err, leagueId: lg.id, person: row.person }, "[league-weekly] push failed");
          }
        }
        await pool.query(`UPDATE league_weeks SET notified_at = NOW() WHERE league_id = $1 AND week_start = $2`, [lg.id, last.start]);
      } catch (err) {
        logger.warn({ err, leagueId: lg.id }, "[league-weekly] week failed");
      }
    }
  } catch (err) {
    logger.error({ err }, "[league-weekly] sender failed");
  }
}
