import { Router, type IRouter, type Request, type Response } from "express";
import { db, novenasTable, novenaDaysTable, novenaProgressTable, type PlanSlide } from "@workspace/db";
import { and, eq, asc, isNull, inArray, desc } from "drizzle-orm";
import { getPsalm } from "../lib/scriptureService";
import { parsePsalmRef, slicePsalmToRef } from "../lib/psalmRange";

/**
 * PLANS — anything worked through one day at a time, where the day advances
 * on COMPLETION and never by the calendar.
 *
 * Two kinds ride the same three tables (see lib/db/src/schema/novenas.ts for
 * why the tables are still named novena*):
 *
 *   novena       — nine (dayCount) days toward one intention. Renders as one
 *                  scrolling page: the owner's call, 2026-09-23.
 *   reading_plan — an authored daily reading plan. Renders as an
 *                  Imprint-style deck of typed slides (WeeklyPlanDeck).
 *
 * THE RULE, which is the whole point of the feature: currentDay advances only
 * on POST .../complete. A missed day leaves currentDay exactly where it was —
 * so a person who starts a 14-day plan and prays it nine times over three
 * weeks is on day 10, not day 22. lastCompletedLocalDate is how "already did
 * today" resets each morning: the CLIENT supplies its own timezone's today
 * (YYYY-MM-DD), the same convention as practice_completion's localDate, and
 * the server does no date math at all.
 *
 * This is the one thing in Phoebe whose position is not the date. Everything
 * else — the offices, the readings, the saint, the Visio picture — is indexed
 * by the day, which is why the dots, the widget and the offline prefetch can
 * all key on a date and still agree with one another. Two people who start
 * the same plan on the same morning diverge by Thursday, and that is correct.
 *
 * AT MOST ONE ACTIVE PLAN PER KIND per user (partial unique index on
 * (user_id, kind)) — a novena and a reading plan may run in the same season,
 * two novenas may not. Starting a second plan of the same kind needs
 * confirmSwitch:true so the client can ask first.
 *
 *   GET  /api/plans?kind=            — the library (one kind, or all)
 *   GET  /api/me/plans?localDate=    — EVERY active plan + its current day
 *   POST /api/plans/:id/start        — { replacesSlot?, confirmSwitch? }
 *   POST /api/me/plans/:id/complete  — { localDate } advances currentDay
 *   POST /api/me/plans/:id/uncomplete— { localDate } takes today's back
 *   POST /api/me/plans/:id/stop      — abandon, no replacement
 *
 * routes/novenas.ts is left in place untouched and still serves the original
 * /api/novenas + /api/me/novena paths against these same tables. That is not
 * duplication for its own sake: iOS ships a FROZEN local bundle, so a phone
 * that has not been rebuilt is still calling the old paths, and removing them
 * would break novenas on every installed copy of the app.
 */

const router: IRouter = Router();
const YMD = /^\d{4}-\d{2}-\d{2}$/;
const KINDS = new Set(["novena", "reading_plan"]);

function uid(req: Request): number | null {
  const u = req.user as { id?: number } | undefined;
  return typeof u?.id === "number" ? u.id : null;
}

/** The day's content, with the real BCP Psalter spliced in where a day names
 *  a psalm — rather than psalm text re-transcribed by hand into content.
 *  Range slicing goes through slicePsalmToRef, never a local parser: a
 *  reference can appoint more than one range ("1-4, 12-16") and every private
 *  parser that understood a single `N-M` silently prayed the whole psalm. */
async function dayContent(day: {
  title: string | null; body: string | null; slides: PlanSlide[] | null;
  psalmNumber: number | null; psalmVerseRange: string | null;
}): Promise<{ title: string | null; body: string; slides: PlanSlide[] | null }> {
  let body = day.body ?? "";
  if (day.psalmNumber) {
    const full = await getPsalm(day.psalmNumber);
    const ref = day.psalmVerseRange
      ? parsePsalmRef(`${day.psalmNumber}:${day.psalmVerseRange}`)
      : null;
    const text = ref ? slicePsalmToRef(full, ref) : full;
    body = `Psalm ${day.psalmNumber}\n\n${text}\n\n${body}`.trimEnd();
  }
  return { title: day.title, body, slides: day.slides ?? null };
}

/** Which day to SHOW. currentDay advances the moment a day is marked
 *  complete, so re-opening the plan later that same day would otherwise jump
 *  to the next, unread day while simultaneously being flagged done. Show the
 *  day just completed until a new local day actually arrives. The finished
 *  plan is exempt: status flips to "completed" with currentDay pinned at
 *  dayCount, which is genuinely the last day, not a lookahead. */
function displayDay(progress: { currentDay: number; lastCompletedLocalDate: string | null; status: string }, localDate: string | null): number {
  const doneToday = !!localDate && progress.lastCompletedLocalDate === localDate;
  return (doneToday && progress.status === "active" && progress.currentDay > 1)
    ? progress.currentDay - 1
    : progress.currentDay;
}

// ── GET /plans — the library ─────────────────────────────────────────────────
router.get("/plans", async (req: Request, res: Response): Promise<void> => {
  const kindParam = typeof req.query.kind === "string" ? req.query.kind : null;
  if (kindParam !== null && !KINDS.has(kindParam)) { res.status(400).json({ error: "bad_kind" }); return; }

  const where = kindParam
    ? and(isNull(novenasTable.archivedAt), eq(novenasTable.kind, kindParam))
    : isNull(novenasTable.archivedAt);

  const rows = await db
    .select({
      id: novenasTable.id,
      code: novenasTable.code,
      title: novenasTable.title,
      kind: novenasTable.kind,
      presentation: novenasTable.presentation,
      saint: novenasTable.saint,
      author: novenasTable.author,
      summary: novenasTable.summary,
      sourceNote: novenasTable.sourceNote,
      history: novenasTable.history,
      intention: novenasTable.intention,
      dayCount: novenasTable.dayCount,
    })
    .from(novenasTable)
    .where(where)
    .orderBy(asc(novenasTable.sortOrder), asc(novenasTable.title));

  // For a signed-in user, fold in "is this the one I'm on" and "when did I
  // last finish it" — the library cards show their own history at a glance,
  // not just a Start button.
  const userId = uid(req);
  const activeByPlan = new Set<number>();
  const lastCompletedByPlan = new Map<number, string>();
  if (userId !== null && rows.length > 0) {
    const ids = rows.map((r) => r.id);
    const progressRows = await db
      .select({
        id: novenaProgressTable.id,
        novenaId: novenaProgressTable.novenaId,
        status: novenaProgressTable.status,
        completedAt: novenaProgressTable.completedAt,
      })
      .from(novenaProgressTable)
      .where(and(eq(novenaProgressTable.userId, userId), inArray(novenaProgressTable.novenaId, ids)))
      // completedAt is null for every active row (a tie), so without the id
      // tie-break this picks whichever row the DB happened to return last.
      // GET /me/plans orders the same way, or the two endpoints can disagree
      // about which plan is current if a duplicate active row ever exists.
      .orderBy(desc(novenaProgressTable.completedAt), desc(novenaProgressTable.id));
    for (const p of progressRows) {
      if (p.status === "active") activeByPlan.add(p.novenaId);
      if (p.status === "completed" && p.completedAt && !lastCompletedByPlan.has(p.novenaId)) {
        lastCompletedByPlan.set(p.novenaId, p.completedAt.toISOString());
      }
    }
  }

  res.json({
    plans: rows.map((r) => ({
      ...r,
      isCurrent: activeByPlan.has(r.id),
      lastCompletedAt: lastCompletedByPlan.get(r.id) ?? null,
    })),
  });
});

// ── GET /me/plans — every active plan, with its current day ──────────────────
router.get("/me/plans", async (req: Request, res: Response): Promise<void> => {
  const userId = uid(req);
  if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }
  const localDate = typeof req.query.localDate === "string" && YMD.test(req.query.localDate)
    ? req.query.localDate : null;

  const progressRows = await db
    .select()
    .from(novenaProgressTable)
    .where(and(eq(novenaProgressTable.userId, userId), eq(novenaProgressTable.status, "active")))
    // Newest-first, so if a duplicate active row of one kind ever slips past
    // the partial unique index, every endpoint picks the SAME one.
    .orderBy(desc(novenaProgressTable.id));

  if (progressRows.length === 0) { res.json({ active: [] }); return; }

  const plans = await db
    .select()
    .from(novenasTable)
    .where(inArray(novenasTable.id, progressRows.map((p) => p.novenaId)));
  const planById = new Map(plans.map((p) => [p.id, p]));

  // One row per kind. Later duplicates of a kind are dropped rather than
  // returned: two cards for the same kind on the home is a worse failure than
  // quietly preferring the newest.
  const seenKinds = new Set<string>();
  const active: unknown[] = [];

  for (const progress of progressRows) {
    const plan = planById.get(progress.novenaId);
    if (!plan) continue;
    if (seenKinds.has(progress.kind)) continue;
    seenKinds.add(progress.kind);

    const dayNumber = displayDay(progress, localDate);
    const [dayRow] = await db
      .select()
      .from(novenaDaysTable)
      .where(and(eq(novenaDaysTable.novenaId, plan.id), eq(novenaDaysTable.dayNumber, dayNumber)))
      .limit(1);

    active.push({
      planId: plan.id,
      kind: plan.kind,
      presentation: plan.presentation,
      title: plan.title,
      saint: plan.saint,
      author: plan.author,
      summary: plan.summary,
      dayCount: plan.dayCount,
      currentDay: progress.currentDay,
      displayDayNumber: dayNumber,
      lastCompletedLocalDate: progress.lastCompletedLocalDate,
      replacesSlot: progress.replacesSlot as "morning" | "evening" | null,
      day: dayRow ? await dayContent(dayRow) : null,
    });
  }

  res.json({ active });
});

// ── POST /plans/:id/start ────────────────────────────────────────────────────
router.post("/plans/:id/start", async (req: Request, res: Response): Promise<void> => {
  const userId = uid(req);
  if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }

  const planId = Number(req.params.id);
  if (!Number.isInteger(planId)) { res.status(400).json({ error: "bad_request" }); return; }

  const [plan] = await db.select().from(novenasTable).where(eq(novenasTable.id, planId)).limit(1);
  if (!plan) { res.status(404).json({ error: "not_found" }); return; }
  // An archived plan is one being written, or one withdrawn — never startable.
  // Someone already part-way through an archived plan keeps their row; this
  // only refuses NEW starts.
  if (plan.archivedAt) { res.status(409).json({ error: "archived" }); return; }
  // A plan with no days would start and then show an empty page.
  const [firstDay] = await db
    .select({ id: novenaDaysTable.id })
    .from(novenaDaysTable)
    .where(and(eq(novenaDaysTable.novenaId, plan.id), eq(novenaDaysTable.dayNumber, 1)))
    .limit(1);
  if (!firstDay) { res.status(409).json({ error: "no_days" }); return; }

  const activeRows = await db
    .select()
    .from(novenaProgressTable)
    .where(and(eq(novenaProgressTable.userId, userId), eq(novenaProgressTable.status, "active")));

  const sameKind = activeRows.find((r) => r.kind === plan.kind);
  if (sameKind && sameKind.novenaId === planId) {
    // Already on this one — no-op, just report where they are.
    res.json({ ok: true, currentDay: sameKind.currentDay, replacesSlot: sameKind.replacesSlot });
    return;
  }

  const confirmSwitch = req.body?.confirmSwitch === true;
  if (sameKind && !confirmSwitch) {
    const current = await db.select({ id: novenasTable.id, title: novenasTable.title })
      .from(novenasTable).where(eq(novenasTable.id, sameKind.novenaId)).limit(1);
    res.status(409).json({ error: "active_exists", current: current[0] ? { planId: current[0].id, title: current[0].title } : null });
    return;
  }

  const slotRaw = req.body?.replacesSlot;
  const replacesSlot = slotRaw === "morning" || slotRaw === "evening" ? slotRaw : null;

  // Two active plans may not stand in for the SAME side — the card, the dot
  // and the widget each render one item per slot, so a second claim on
  // "morning" would be a silently dropped plan rather than a visible one.
  // Refused rather than demoted to addition mode: a plan quietly appearing
  // somewhere other than where it was asked for is the harder bug to see.
  if (replacesSlot) {
    const clash = activeRows.find((r) => r.replacesSlot === replacesSlot && r.kind !== plan.kind);
    if (clash) { res.status(409).json({ error: "slot_taken", slot: replacesSlot }); return; }
  }

  // Transactional — a double-tap, or any two concurrent requests, could
  // otherwise both pass the sameKind check above and each insert an active
  // row, leaving the exact ambiguity the readers above had to be hardened
  // against. Better to make it impossible here.
  try {
    await db.transaction(async (tx) => {
      if (sameKind) {
        await tx.update(novenaProgressTable).set({ status: "abandoned" }).where(eq(novenaProgressTable.id, sameKind.id));
      }
      await tx.insert(novenaProgressTable).values({
        userId, novenaId: planId, kind: plan.kind, currentDay: 1, replacesSlot,
      });
    });
  } catch (err: unknown) {
    // The partial unique index rejecting a genuine race is the one case worth
    // a clear response rather than a bare 500 — the client can just retry.
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("uniq_novena_progress_active_per_kind")) {
      res.status(409).json({ error: "active_exists" });
      return;
    }
    throw err;
  }

  res.json({ ok: true, currentDay: 1, replacesSlot });
});

/** The caller's active progress row for a given plan id. */
async function activeFor(userId: number, planId: number) {
  const [row] = await db
    .select()
    .from(novenaProgressTable)
    .where(and(
      eq(novenaProgressTable.userId, userId),
      eq(novenaProgressTable.novenaId, planId),
      eq(novenaProgressTable.status, "active"),
    ))
    .orderBy(desc(novenaProgressTable.id))
    .limit(1);
  return row ?? null;
}

// ── POST /me/plans/:id/complete — THE advance ────────────────────────────────
router.post("/me/plans/:id/complete", async (req: Request, res: Response): Promise<void> => {
  const userId = uid(req);
  if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId)) { res.status(400).json({ error: "bad_request" }); return; }
  const localDate = String(req.body?.localDate ?? "");
  if (!YMD.test(localDate)) { res.status(400).json({ error: "bad_request" }); return; }

  const progress = await activeFor(userId, planId);
  if (!progress) { res.status(404).json({ error: "no_active_plan" }); return; }

  // Idempotent — a repeat tap the same local day doesn't advance twice.
  if (progress.lastCompletedLocalDate === localDate) {
    res.json({ ok: true, currentDay: progress.currentDay, completed: false });
    return;
  }

  const [plan] = await db.select({ dayCount: novenasTable.dayCount })
    .from(novenasTable).where(eq(novenasTable.id, planId)).limit(1);
  const dayCount = plan?.dayCount ?? 9;
  const nextDay = progress.currentDay + 1;
  const finished = nextDay > dayCount;

  await db
    .update(novenaProgressTable)
    .set({
      currentDay: finished ? progress.currentDay : nextDay,
      lastCompletedLocalDate: localDate,
      ...(finished ? { status: "completed", completedAt: new Date() } : {}),
    })
    .where(eq(novenaProgressTable.id, progress.id));

  res.json({ ok: true, currentDay: finished ? progress.currentDay : nextDay, completed: finished });
});

/** The undo half of /complete — takes back TODAY's completion only, stepping
 *  currentDay back with it, so the card's ✓ can unlog like every other card.
 *  A finished plan is NOT reopened: completing the whole thing is a bigger
 *  act than a same-day mis-tap, and this is the mis-tap's undo. */
router.post("/me/plans/:id/uncomplete", async (req: Request, res: Response): Promise<void> => {
  const userId = uid(req);
  if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId)) { res.status(400).json({ error: "bad_request" }); return; }
  const localDate = String(req.body?.localDate ?? "");
  if (!YMD.test(localDate)) { res.status(400).json({ error: "bad_request" }); return; }

  const progress = await activeFor(userId, planId);
  if (!progress) { res.status(404).json({ error: "no_active_plan" }); return; }
  if (progress.lastCompletedLocalDate !== localDate) { res.json({ ok: true, currentDay: progress.currentDay }); return; }

  const prevDay = Math.max(1, progress.currentDay - 1);
  await db
    .update(novenaProgressTable)
    .set({ currentDay: prevDay, lastCompletedLocalDate: null })
    .where(eq(novenaProgressTable.id, progress.id));
  res.json({ ok: true, currentDay: prevDay });
});

// ── POST /me/plans/:id/stop ──────────────────────────────────────────────────
router.post("/me/plans/:id/stop", async (req: Request, res: Response): Promise<void> => {
  const userId = uid(req);
  if (userId === null) { res.status(401).json({ error: "not_authenticated" }); return; }
  const planId = Number(req.params.id);
  if (!Number.isInteger(planId)) { res.status(400).json({ error: "bad_request" }); return; }

  await db
    .update(novenaProgressTable)
    .set({ status: "abandoned" })
    .where(and(
      eq(novenaProgressTable.userId, userId),
      eq(novenaProgressTable.novenaId, planId),
      eq(novenaProgressTable.status, "active"),
    ));

  res.json({ ok: true });
});

export default router;
