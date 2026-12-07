import { pgTable, serial, integer, text, timestamp, uniqueIndex, index, jsonb } from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import type { WeeklyDeckSlide } from "./group_weekly_plans";

// ── PLANS — anything prayed or read one day at a time, advancing on
//    COMPLETION rather than by the calendar ────────────────────────────────
//
// These three tables started life as the novena library and still carry its
// table names (novenas / novena_days / novena_progress). The names are NOT
// renamed on purpose: migrate.ts is append-only and every statement is
// CREATE TABLE IF NOT EXISTS, so a live `ALTER TABLE ... RENAME` would be
// undone on the next boot — the IF NOT EXISTS would quietly recreate an
// EMPTY `novenas` for the seeder to fill while the renamed table sat
// orphaned with everybody's real progress attached. The generalisation is
// therefore at the COLUMN level: `kind` says what a row is.
//
//   kind = "novena"       — nine (dayCount) days toward one intention,
//                           attributed to a saint. presentation "page".
//   kind = "reading_plan" — a daily reading plan: authored days a person
//                           works through at their own pace. presentation
//                           "deck" (an Imprint-style slideshow).
//
// WHY ONE SET OF TABLES: the advance-on-completion rule below is the hard
// part of this feature, and three renderers (DailyProgressBody's card,
// layout.tsx's dot, widgetSync's widget item) each read it. A parallel set
// of plan tables would mean a second copy of that rule and a second entry in
// each renderer — and the one that gets forgotten is the one the owner finds
// on his phone. See reference_second_renderer_drift.
export type PlanKind = "novena" | "reading_plan";

/** How a day is rendered. "page" is the novena's one-scroll reflection
 *  (pages/novena.tsx); "deck" plays the day's `slides` as a full-screen
 *  slideshow in the office's chrome (components/WeeklyPlanDeck). */
export type PlanPresentation = "page" | "deck";

/** A deck day's slides are DELIBERATELY the same shape as a leader's
 *  weekly-plan deck slide, so one authoring overlay (SlideDeckEditor), one
 *  server sanitizer (lib/weeklyPayload.sanitizeDeckSlide) and one player
 *  (WeeklyPlanDeck) serve both features instead of two of each. */
export type PlanSlide = WeeklyDeckSlide;

// A plan library entry. dayCount is stored (not hardcoded to 9) so the
// library isn't locked to the classic nine-day novena form — a reading plan
// is the same row with a different dayCount and kind.
export const novenasTable = pgTable("novenas", {
  id: serial("id").primaryKey(),
  // Stable identifier for the seeder to match on — title is a display value
  // that can be renamed at any time (e.g. "Novena of Saint Teresa" ->
  // "Novena of St. Teresa of Ávila"); matching seed rows by title meant a
  // rename never actually updated the row, it just silently seeded a
  // duplicate under the new title while the old row (with the user's real
  // progress attached) kept its stale title forever. code never changes.
  code: text("code").unique(),
  title: text("title").notNull(),
  // What this row IS — see PlanKind. Defaults to "novena" so every row that
  // existed before plans were generalised keeps its meaning untouched.
  kind: text("kind").notNull().default("novena"),
  // How a day renders — see PlanPresentation. Defaults to "page": the
  // owner's 2026-09-23 call on novenas ("We dont need a slideshow, just have
  // then be like a relfection, the daily prayer on one page") is the DEFAULT,
  // not a special case, and a reading plan opts into "deck".
  presentation: text("presentation").notNull().default("page"),
  saint: text("saint"),
  // A reading plan has an author, not a saint. Kept as its own column rather
  // than overloading `saint`, so neither reader has to guess which one a row
  // means.
  author: text("author"),
  // One or two plain sentences for the library card — what this plan is.
  // `intention` (below) is the devotional "what it is prayed for", which is
  // not the same thing and reads oddly on a reading plan.
  summary: text("summary"),
  // How the text reached us — required for anything presented as a
  // historical prayer (e.g. "Public domain English translation").
  sourceNote: text("source_note"),
  dayCount: integer("day_count").notNull().default(9),
  // Shown on the preview/detail page alongside sourceNote — history is
  // about the text/devotion itself (who wrote it, when, why); intention is
  // what it's traditionally prayed for. Both nullable: a novena can ship
  // with just sourceNote until these are written.
  history: text("history"),
  intention: text("intention"),
  // Library list order — defaults to 0 (alphabetical-by-title tiebreak);
  // set higher to push a plan further down the list regardless of title.
  sortOrder: integer("sort_order").notNull().default(0),
  // Soft-hide from the library without losing anyone's in-progress state.
  // A plan being WRITTEN in the admin tool stays archived until it is
  // published, so half-finished days are never startable.
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const novenaDaysTable = pgTable("novena_days", {
  id: serial("id").primaryKey(),
  novenaId: integer("novena_id").notNull()
    .references(() => novenasTable.id, { onDelete: "cascade" }),
  dayNumber: integer("day_number").notNull(),
  title: text("title"),
  // The day's prose, for a "page" plan. NOT notNull any more: a "deck" day
  // carries its content in `slides` instead and has no body at all. The
  // route requires one or the other rather than the column requiring prose.
  body: text("body"),
  // A "deck" day's ordered, typed slides (<=7, sanitized server-side by
  // lib/weeklyPayload.sanitizeDeckSlide). Null on a "page" day.
  slides: jsonb("slides").$type<PlanSlide[]>(),
  // When set, the route splices the actual BCP Psalter text (bcp_texts,
  // already-verified 1979 BCP translation) in ahead of `body` at render
  // time, rather than re-transcribing psalm text into seed data by hand.
  psalmNumber: integer("psalm_number"),
  // Optional "start-end" verse range (e.g. "1-8") — trims the spliced psalm
  // text to just those verses instead of the whole psalm. Null = whole psalm.
  psalmVerseRange: text("psalm_verse_range"),
}, (t) => ({
  uniqDay: uniqueIndex("uniq_novena_day").on(t.novenaId, t.dayNumber),
}));

// A user's progress through one plan — AT MOST ONE row with status='active'
// PER KIND per user (partial unique index on (user_id, kind) in migrate.ts).
// Per-kind, not per-user: only one novena can ride the routine at a time and
// only one reading plan can, but someone may reasonably be doing a novena
// AND working through a reading plan in the same season.
//
// currentDay advances ONLY when the user marks that day complete — never by
// the calendar. lastCompletedLocalDate (YYYY-MM-DD, the user's own timezone,
// same convention as practice_completion) is how "already did today's day"
// resets each morning without any date math server-side: the client just
// compares it to today's local date.
//
// This is the one thing in Phoebe whose position is NOT the date. Everything
// else — the offices, the readings, the saint, the Visio picture — is indexed
// by the day, which is why the weekly dots, the widget and the offline
// prefetch can all key on a date and agree. Two people who start the same
// plan on the same morning diverge by Thursday, and that is correct.
export const novenaProgressTable = pgTable("novena_progress", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  novenaId: integer("novena_id").notNull().references(() => novenasTable.id, { onDelete: "cascade" }),
  // Denormalised from novenas.kind at start time. It lives here because the
  // "one active per kind" rule is a PARTIAL UNIQUE INDEX, and an index
  // cannot reach across a join to read the plan's kind.
  kind: text("kind").notNull().default("novena"),
  currentDay: integer("current_day").notNull().default(1),
  lastCompletedLocalDate: text("last_completed_local_date"),
  // null (addition — rides alongside the routine as its own card) | "morning"
  // | "evening" (replace mode — takes over that side's anchor card/dot for
  // as long as this plan is active; the side's normal content resumes
  // automatically once status leaves "active", since nothing else reads
  // replacesSlot when there's no active plan). Two active plans may not
  // claim the SAME slot — the start route refuses with slot_taken.
  replacesSlot: text("replaces_slot"),
  // active | completed | abandoned
  status: text("status").notNull().default("active"),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
}, (t) => ({
  userIdx: index("idx_novena_progress_user").on(t.userId),
}));
