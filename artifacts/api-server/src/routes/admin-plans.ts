import { Router, type IRouter, type Request, type Response } from "express";
import { db, novenasTable, novenaDaysTable, novenaProgressTable, type PlanSlide } from "@workspace/db";
import { and, eq, asc, sql } from "drizzle-orm";
import { isSuperAdminUser } from "../lib/superAdmin";
import { sanitizeSlide, DECK_MAX_SLIDES } from "../lib/weeklyPayload";

/**
 * ADMIN → PLANS. Where a daily reading plan's content actually gets written.
 *
 * Until now the plan library was seed data: a novena existed because somebody
 * added a file under lib/seedData and redeployed. A reading plan is editorial
 * work that wants a draft, a reread and a change of mind, so it is authored
 * here instead — the same overlay-not-replacement shape /routine-presets uses.
 *
 * READ and WRITE are both super-admin only. There is no public surface on
 * this router at all: people reach plans through routes/plans.ts, which only
 * ever serves UNARCHIVED rows.
 *
 * ARCHIVED IS THE DRAFT STATE. A new plan is created archived and stays
 * invisible until it is published, and publishing REFUSES while any day
 * between 1 and dayCount is missing or empty — otherwise the first person to
 * start it walks into a blank screen on day 4, having already committed to
 * it. Archiving again is how a plan is withdrawn; rows are never deleted,
 * because novena_progress holds a foreign key to them and somebody may be
 * part-way through.
 *
 * A BODY IS UNTRUSTED EVEN FROM AN ADMIN. Slides go through the same
 * sanitizer the leader-authored weekly decks use (lib/weeklyPayload), so the
 * word caps that keep one slide on one screen — at the 1.3x text-size
 * preference, on the smallest phone — cannot be bypassed from here.
 *
 *   GET    /api/admin/plans                     — every plan, drafts included
 *   GET    /api/admin/plans/:id                 — one plan + all its days
 *   POST   /api/admin/plans                     — create (archived)
 *   PUT    /api/admin/plans/:id                 — update the plan's own fields
 *   PUT    /api/admin/plans/:id/days/:dayNumber — upsert one day
 *   DELETE /api/admin/plans/:id/days/:dayNumber — remove one day
 *   POST   /api/admin/plans/:id/publish         — unarchive, if complete
 *   POST   /api/admin/plans/:id/archive         — withdraw
 */

const router: IRouter = Router();

const KINDS = new Set(["novena", "reading_plan"]);
const PRESENTATIONS = new Set(["page", "deck"]);
const MAX_DAYS = 60;

function uid(req: Request): number | null {
  const u = req.user as { id?: number } | undefined;
  return typeof u?.id === "number" ? u.id : null;
}

/** Super-admin gate. Returns the user id, or null having already responded. */
async function gate(req: Request, res: Response): Promise<number | null> {
  const me = uid(req);
  if (me === null) { res.status(401).json({ error: "Unauthorized" }); return null; }
  if (!(await isSuperAdminUser(me))) { res.status(403).json({ error: "Admin access required" }); return null; }
  return me;
}

const str = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

const num = (v: unknown, lo: number, hi: number): number | null => {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const n = Math.round(v);
  return n >= lo && n <= hi ? n : null;
};

/** A verse range as the day editor may write it: "1-8", or the multi-range
 *  form a reference can genuinely carry, "1-4, 12-16". Anything else is
 *  dropped rather than guessed at — a half-understood range is how a day
 *  silently prays all 71 verses of Psalm 78 where four were appointed. */
function verseRange(v: unknown): string | null {
  const s = str(v, 60);
  if (!s) return null;
  return /^\d+(-\d+)?(\s*,\s*\d+(-\d+)?)*$/.test(s) ? s.replace(/\s+/g, "") : null;
}

function planFields(b: Record<string, unknown>) {
  return {
    title: str(b.title, 160),
    kind: typeof b.kind === "string" && KINDS.has(b.kind) ? b.kind : null,
    presentation: typeof b.presentation === "string" && PRESENTATIONS.has(b.presentation) ? b.presentation : null,
    saint: str(b.saint, 160),
    author: str(b.author, 160),
    summary: str(b.summary, 600),
    sourceNote: str(b.sourceNote, 600),
    history: str(b.history, 4000),
    intention: str(b.intention, 600),
    dayCount: num(b.dayCount, 1, MAX_DAYS),
    sortOrder: num(b.sortOrder, 0, 9999) ?? 0,
  };
}

/**
 * THE DAYS A PLAN IS STILL MISSING, under a GIVEN dayCount and presentation.
 *
 * This was publish's own inline check, and keeping it there was a hole: the
 * publish guard only runs at publish. Raising dayCount on a LIVE plan, or
 * flipping it to a deck, or deleting one of its days, each walked straight
 * past it and left a reader standing on a titled, bodyless day with a working
 * Amen button — a real day of their plan spent on nothing. Every route that
 * can open such a hole now asks this same question first, with the values it
 * is about to write rather than the ones already stored.
 */
async function missingDays(
  planId: number,
  dayCount: number,
  presentation: string,
): Promise<number[]> {
  const days = await db
    .select({
      dayNumber: novenaDaysTable.dayNumber,
      body: novenaDaysTable.body,
      slides: novenaDaysTable.slides,
      psalmNumber: novenaDaysTable.psalmNumber,
    })
    .from(novenaDaysTable)
    .where(eq(novenaDaysTable.novenaId, planId));

  const written = new Set(
    days
      .filter((d) => (d.body && d.body.trim()) || (d.slides && d.slides.length > 0) || d.psalmNumber !== null)
      .filter((d) => presentation !== "deck" || (d.slides && d.slides.length > 0))
      .map((d) => d.dayNumber),
  );
  const missing: number[] = [];
  for (let n = 1; n <= dayCount; n++) if (!written.has(n)) missing.push(n);
  return missing;
}

/** Progress rows pointing at a plan — live or finished. A plan with any of
 *  these has readers whose rows carry a denormalised copy of its `kind`. */
async function progressCount(planId: number): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`COUNT(*)::int` })
    .from(novenaProgressTable)
    .where(eq(novenaProgressTable.novenaId, planId));
  return row?.n ?? 0;
}

// ── GET /admin/plans ─────────────────────────────────────────────────────────
router.get("/admin/plans", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const rows = await db
    .select({
      id: novenasTable.id,
      code: novenasTable.code,
      title: novenasTable.title,
      kind: novenasTable.kind,
      presentation: novenasTable.presentation,
      author: novenasTable.author,
      saint: novenasTable.saint,
      summary: novenasTable.summary,
      dayCount: novenasTable.dayCount,
      sortOrder: novenasTable.sortOrder,
      archivedAt: novenasTable.archivedAt,
      // How many days are actually written — the difference between this and
      // dayCount is what the list shows as "3 of 14 written".
      // The DECK RULE has to be here too. Counting prose alone let the list
      // read "3 of 3 written" over a deck plan whose every day the editor
      // showed as empty — and publish then refused, with the list insisting
      // it had no reason to. Days past dayCount do not count either.
      daysWritten: sql<number>`(
        SELECT COUNT(*)::int FROM novena_days d
        WHERE d.novena_id = ${novenasTable.id}
          AND d.day_number BETWEEN 1 AND ${novenasTable.dayCount}
          AND (CASE WHEN ${novenasTable.presentation} = 'deck'
                 THEN COALESCE(jsonb_array_length(d.slides), 0) > 0
                 ELSE (COALESCE(TRIM(d.body), '') <> ''
                       OR COALESCE(jsonb_array_length(d.slides), 0) > 0
                       OR d.psalm_number IS NOT NULL)
               END)
      )`,
      // Live starts, so an admin can see before withdrawing a plan that
      // people are part-way through it.
      activeCount: sql<number>`(
        SELECT COUNT(*)::int FROM novena_progress p
        WHERE p.novena_id = ${novenasTable.id} AND p.status = 'active'
      )`,
    })
    .from(novenasTable)
    .orderBy(asc(novenasTable.kind), asc(novenasTable.sortOrder), asc(novenasTable.title));
  res.json({ plans: rows });
});

// ── GET /admin/plans/:id ─────────────────────────────────────────────────────
router.get("/admin/plans/:id", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "bad_request" }); return; }
  const [plan] = await db.select().from(novenasTable).where(eq(novenasTable.id, id)).limit(1);
  if (!plan) { res.status(404).json({ error: "not_found" }); return; }
  const days = await db
    .select()
    .from(novenaDaysTable)
    .where(eq(novenaDaysTable.novenaId, id))
    .orderBy(asc(novenaDaysTable.dayNumber));
  res.json({ plan, days });
});

// ── POST /admin/plans — create, archived (a draft) ───────────────────────────
router.post("/admin/plans", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const b = (req.body ?? {}) as Record<string, unknown>;
  const f = planFields(b);
  if (!f.title) { res.status(400).json({ error: "title_required" }); return; }
  if (f.dayCount === null) { res.status(400).json({ error: "bad_day_count" }); return; }

  // `code` is the stable key the seeder and any future migration match on —
  // the title is a display value an author will rename. Autogenerated from
  // the title when not given, and never changed afterwards.
  const codeRaw = str(b.code, 60) ?? f.title;
  const code = codeRaw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  if (!code) { res.status(400).json({ error: "bad_code" }); return; }

  const [existing] = await db.select({ id: novenasTable.id }).from(novenasTable).where(eq(novenasTable.code, code)).limit(1);
  if (existing) { res.status(409).json({ error: "code_taken", code }); return; }

  const [row] = await db.insert(novenasTable).values({
    code,
    title: f.title,
    kind: f.kind ?? "reading_plan",
    // A reading plan defaults to the deck; a novena to the one-page
    // reflection (the owner's 2026-09-23 call). Either can be overridden.
    presentation: f.presentation ?? ((f.kind ?? "reading_plan") === "novena" ? "page" : "deck"),
    saint: f.saint,
    author: f.author,
    summary: f.summary,
    sourceNote: f.sourceNote,
    history: f.history,
    intention: f.intention,
    dayCount: f.dayCount,
    sortOrder: f.sortOrder,
    // Created as a DRAFT. Nothing reaches the library until it is published.
    archivedAt: new Date(),
  }).returning();

  res.json({ ok: true, plan: row });
});

// ── PUT /admin/plans/:id ─────────────────────────────────────────────────────
router.put("/admin/plans/:id", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "bad_request" }); return; }
  const [plan] = await db.select().from(novenasTable).where(eq(novenasTable.id, id)).limit(1);
  if (!plan) { res.status(404).json({ error: "not_found" }); return; }

  const b = (req.body ?? {}) as Record<string, unknown>;
  const f = planFields(b);
  if (!f.title) { res.status(400).json({ error: "title_required" }); return; }
  if (f.dayCount === null) { res.status(400).json({ error: "bad_day_count" }); return; }

  // Shrinking dayCount past days that are already written would orphan them
  // invisibly — the day rows would stay in the table while no reader could
  // ever reach them, and growing the count back later would surface half-
  // forgotten text. Refuse and name the days, so the author deletes them on
  // purpose or keeps the count.
  const beyond = await db
    .select({ dayNumber: novenaDaysTable.dayNumber })
    .from(novenaDaysTable)
    .where(and(eq(novenaDaysTable.novenaId, id), sql`${novenaDaysTable.dayNumber} > ${f.dayCount}`))
    .orderBy(asc(novenaDaysTable.dayNumber));
  if (beyond.length > 0) {
    res.status(409).json({ error: "days_beyond_count", days: beyond.map((d) => d.dayNumber) });
    return;
  }

  const kind = f.kind ?? plan.kind;
  const presentation = f.presentation ?? plan.presentation;

  // A PLAN'S KIND IS FROZEN ONCE ANYONE HAS STARTED IT.
  //
  // novena_progress carries its own copy of `kind` — it has to, because the
  // "one active plan per kind" rule is a partial unique index and an index
  // cannot join. Change the plan's kind underneath those rows and every copy
  // is a lie: GET /me/plans dedups by the row's kind and reports the plan's,
  // and uniq_novena_progress_active_per_kind stops guarding anything, so two
  // reading plans can run at once with one of them permanently invisible.
  // Backfilling the rows instead would silently move somebody's novena into
  // their reading-plan slot, which is not a thing to do without being asked.
  if (kind !== plan.kind) {
    const readers = await progressCount(id);
    if (readers > 0) {
      res.status(409).json({ error: "kind_locked", kind: plan.kind, readers });
      return;
    }
  }

  // A LIVE plan may not be edited into an incomplete one. dayCount up, or the
  // presentation flipped to a deck whose days have no slides, would each put a
  // hole in a plan people are already walking through; publish's guard never
  // sees it because the plan is published already. Drafts are free to be
  // incomplete — that is what a draft is.
  if (plan.archivedAt === null) {
    const missing = await missingDays(id, f.dayCount, presentation);
    if (missing.length > 0) {
      res.status(409).json({ error: "incomplete", missing });
      return;
    }
  }

  // `code` is deliberately NOT updatable: it is the one identifier that never
  // changes, which is the whole reason it exists.
  const [row] = await db.update(novenasTable).set({
    title: f.title,
    kind,
    presentation,
    saint: f.saint,
    author: f.author,
    summary: f.summary,
    sourceNote: f.sourceNote,
    history: f.history,
    intention: f.intention,
    dayCount: f.dayCount,
    sortOrder: f.sortOrder,
  }).where(eq(novenasTable.id, id)).returning();

  res.json({ ok: true, plan: row });
});

// ── PUT /admin/plans/:id/days/:dayNumber — upsert one day ────────────────────
router.put("/admin/plans/:id/days/:dayNumber", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const id = Number(req.params.id);
  const dayNumber = Number(req.params.dayNumber);
  if (!Number.isInteger(id) || !Number.isInteger(dayNumber)) { res.status(400).json({ error: "bad_request" }); return; }

  const [plan] = await db.select().from(novenasTable).where(eq(novenasTable.id, id)).limit(1);
  if (!plan) { res.status(404).json({ error: "not_found" }); return; }
  if (dayNumber < 1 || dayNumber > plan.dayCount) {
    res.status(400).json({ error: "day_out_of_range", dayCount: plan.dayCount });
    return;
  }

  const b = (req.body ?? {}) as Record<string, unknown>;
  const title = str(b.title, 200);
  const body = str(b.body, 20000);
  const psalmNumber = num(b.psalmNumber, 1, 150);
  const psalmVerseRange = psalmNumber === null ? null : verseRange(b.psalmVerseRange);

  // Slides are sanitized with the SAME function the leader decks use, so the
  // caps an author sees in the editor are the caps the server enforces.
  let slides: PlanSlide[] | null = null;
  if (Array.isArray(b.slides)) {
    const clean = b.slides.map(sanitizeSlide).filter((s): s is PlanSlide => s !== null).slice(0, DECK_MAX_SLIDES);
    slides = clean.length > 0 ? clean : null;
  }

  // A day has to be reachable content in at least ONE form. Without this a
  // "saved" day is an empty screen the author has no way to notice.
  if (!body && !slides && psalmNumber === null) {
    res.status(400).json({ error: "day_empty" });
    return;
  }
  // A deck plan whose day has no slides would fall through to the page
  // renderer; say so rather than quietly changing how the day presents.
  if (plan.presentation === "deck" && !slides) {
    res.status(400).json({ error: "slides_required_for_deck" });
    return;
  }

  const [row] = await db.insert(novenaDaysTable)
    .values({ novenaId: id, dayNumber, title, body, slides, psalmNumber, psalmVerseRange })
    .onConflictDoUpdate({
      target: [novenaDaysTable.novenaId, novenaDaysTable.dayNumber],
      set: { title, body, slides, psalmNumber, psalmVerseRange },
    })
    .returning();

  res.json({ ok: true, day: row });
});

// ── DELETE /admin/plans/:id/days/:dayNumber ──────────────────────────────────
router.delete("/admin/plans/:id/days/:dayNumber", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const id = Number(req.params.id);
  const dayNumber = Number(req.params.dayNumber);
  if (!Number.isInteger(id) || !Number.isInteger(dayNumber)) { res.status(400).json({ error: "bad_request" }); return; }

  const [plan] = await db.select().from(novenasTable).where(eq(novenasTable.id, id)).limit(1);
  if (!plan) { res.status(404).json({ error: "not_found" }); return; }

  // Deleting a day INSIDE the range of a published plan is the same hole
  // raising dayCount opens, from the other side: the reader reaches the day,
  // finds nothing, and Amen spends it anyway. Withdraw the plan first — that
  // is what archive is for, and it leaves current readers able to finish.
  if (plan.archivedAt === null && dayNumber >= 1 && dayNumber <= plan.dayCount) {
    res.status(409).json({ error: "published_day_required", dayNumber });
    return;
  }

  await db.delete(novenaDaysTable)
    .where(and(eq(novenaDaysTable.novenaId, id), eq(novenaDaysTable.dayNumber, dayNumber)));
  res.json({ ok: true });
});

// ── POST /admin/plans/:id/publish ────────────────────────────────────────────
router.post("/admin/plans/:id/publish", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "bad_request" }); return; }
  const [plan] = await db.select().from(novenasTable).where(eq(novenasTable.id, id)).limit(1);
  if (!plan) { res.status(404).json({ error: "not_found" }); return; }

  // Every day from 1 to dayCount has to exist AND carry content. Someone who
  // starts a plan has committed to it; walking into a blank day 4 is not a
  // thing to find out in production.
  const missing = await missingDays(id, plan.dayCount, plan.presentation);
  if (missing.length > 0) { res.status(409).json({ error: "incomplete", missing }); return; }

  await db.update(novenasTable).set({ archivedAt: null }).where(eq(novenasTable.id, id));
  res.json({ ok: true, published: true });
});

// ── POST /admin/plans/:id/archive — withdraw ─────────────────────────────────
router.post("/admin/plans/:id/archive", async (req: Request, res: Response): Promise<void> => {
  if (await gate(req, res) === null) return;
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "bad_request" }); return; }

  // Archiving hides the plan from the library but says nothing about people
  // already part-way through it: their progress row stays active and their
  // card keeps working, which is the kinder default and matches how the
  // Creation novena was withdrawn. `abandonActive: true` is the deliberate,
  // asked-for version that also stops them — it has to be asked for.
  const abandonActive = req.body?.abandonActive === true;
  await db.update(novenasTable).set({ archivedAt: new Date() }).where(eq(novenasTable.id, id));
  if (abandonActive) {
    await db.update(novenaProgressTable)
      .set({ status: "abandoned" })
      .where(and(eq(novenaProgressTable.novenaId, id), eq(novenaProgressTable.status, "active")));
  }
  res.json({ ok: true, archived: true, abandonedActive: abandonActive });
});

export default router;
