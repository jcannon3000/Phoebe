// First-open seed for the PUBLIC no-login version — writes the precoded rule
// of life into the same device-local officePrefs the customizer uses, ONCE, so
// a brand-new person lands on a home that's already going:
//
//   Morning Simple Guided Prayer (PACT) · Evening Daily Scripture Readings ·
//   Forward Day by Day · a 5-minute silence daily goal (its own single goal
//   card with a progress bar — NOT the per-side contemplation cards).
//
// Matches the same morning-guided-prayer/evening-readings new-user default
// getSideLevel()'s own fallback uses (owner, 2026-08-20) — this seed
// previously wrote "psalms"/"examen", which pre-dated that decision and
// silently overrode it for every guest (setSideLevel writes an EXPLICIT
// level, so getSideLevel's fallback never even got consulted for a seeded
// device).
//
// Adjustable afterward in Daily progress → Customize, exactly like any rule.
// (The after-noon "morning belongs to tomorrow" rule lives in
// DailyProgressBody now — for guests it applies EVERY day, not just the seed
// day.) See memory "project_public_no_login".

import { ROUTINE_KEYS } from "@/lib/routineSync";
import { setSideLevel, setSideEntry, setReflectionSource, setSideReflection, getExplicitSideLevel, getExplicitReflectionSource, getExplicitSideEntry, setSideContemplation, setSideContemplationKind, getSideContemplationExplicit, setSidePsalmQuiz, OFFICE_PREFS_EVENT } from "@/lib/officePrefs";
import { clearSpuriousGuestHomeLayout, readCachedHomeLayout, cacheHomeLayoutLocalOnly, addHomeCard, removeHomeCard } from "@/lib/homeLayoutCache";
import { setPracticeSlot, setRelationalPractices, activeRelationalPractices } from "@/lib/customAnchors";
import { clearRoutineSyncClock } from "@/lib/routineSync";
import { getStoredDefaultSeed, defaultSeedWithdrawn, type DefaultSeed } from "@/lib/rulePresetsStore";
import { isInboxReadStateKey } from "@/lib/taizeInbox";
import { isDailyReadStateKey } from "@/lib/cacReadState";

const SEED_KEY = "phoebe:guest-seeded-ymd"; // local YMD of the first-open seed

// ── Stale-seed migration ─────────────────────────────────────────────────────
// Owner: "I thought the signed out default was simple in the morning and
// scripture reading in the evening" — reported against a signed-out browser
// showing Morning Psalms / Evening Psalms.
//
// It was, for NEW devices. But seedGuestRule() returns early whenever SEED_KEY
// is present, so a device seeded by an older bundle keeps that bundle's default
// forever — and this seed has changed three times (psalms/psalms →
// guided-prayer/examen → psalms/… → today's guided-prayer/readings). Anyone
// who opened Phoebe signed-out before the change is still praying the old
// default, and nothing would ever move them.
//
// So: version the seed and migrate, but ONLY a device whose levels still match
// a known historical seed exactly. That's the safe signal that the person never
// touched it — anything else means they customized, and their rule is theirs.
/**
 * Exported because the SAME cleanup runs in a second place.
 *
 * `clearSpuriousGuestHomeLayout` decides a layout is spurious by asking
 * whether `order` contains "office" — and the current default (Visio, no
 * office) looks spurious by that test. The gate below is what stops it
 * eating the default, and a copy of the call in customize.tsx had no gate at
 * all. Anyone calling that cleanup must ask this question first.
 */
export const SEED_VERSION_KEY = "phoebe:guest-seed-version";

/** True when this device predates the seed version stamp — the only devices
 *  the spurious-layout cleanup was ever written for. */
export function predatesSeedStamp(): boolean {
  try { return !localStorage.getItem(SEED_VERSION_KEY); } catch { return false; }
}
// v8 (owner, 2026-09-05): "Morning: Simple · Newsletter: Forward · Share
// Gratitude · Visio Divina · Evening: Examen".
//
// v10 (2026-09-08) likewise changes nothing about WHAT the default is — it
// exists so devices stamped "9" re-run the migration and pick up the office
// ENTRY ("read", the slideshow) that the seed now writes.
//
// v9 (2026-09-08) changed NOTHING about what the default IS — it existed purely
// to re-run migrateStaleSeed on devices already stamped "8", because those are
// the ones carrying two newsletters (see the note in the migration). A version
// bump is the only way to reach a device that already thinks it is current.
// v11 (owner, 2026-09-14): "Morning: Simple · Evening: Examen · Visio · Feast
// Day Hagiographies · Forward Day by Day". Adds the hagiography card, and takes
// Lectio back off the devices the old admin override put it on (migrateStaleSeed).
// v12 (owner, 2026-09-30): "Simple Guided · Breathing Together · Henri Nouwen
// · Examen". Forward Day by Day gives the day's word to the Nouwen devotion,
// and Breathing Together joins. Visio Divina and the feast-day hagiographies
// are no longer SEEDED — see the migration, which stops adding them but takes
// neither away from a device that already has one.
//
// v13 (owner, 2026-10-01): "Morning: Simple Guided Prayer · Newsletter: Nouwen
// · Contemplation (…not quota but just one session…) · Evening: Examen". The
// breath gives its place to CONTEMPLATION — and specifically not to the silence
// GOAL card, which is the minutes quota with a progress bar. One session a day,
// kept by sitting, is a per-side contemplation card with no goal behind it:
// `seedContemplation` below, and silenceMin stays 0.
//
// v14 (owner, 2026-10-01): the feast-day hagiographies come back, "only on
// days when there was one" — which is useRhythmState's gate, not a condition
// the seed can carry. The card is seeded all year and draws on the ~277 days
// the calendar keeps a commemoration.
//
// v15 (owner, 2026-10-02): "Replace Contemplation with Breathing Together in
// the default". The breath comes back to the place v13 gave to Contemplation —
// a layout card on its own morning slot, as in v12 — and Contemplation goes
// back to being something a person adds. A device whose rhythm is still the
// untouched seed is moved: it gains the breath, and loses the morning sit ONLY
// if that sit arrived with v13 or v14 (see migrateStaleSeed). A device older
// than v13 never had it to lose.
//
// v16 (owner, 2026-12-07): "Lets take Cobreathe out of the default routine."
// So the default is Simple Guided · Henri Nouwen · Examen, with the feast-day
// life on the days there is one — Breathing Together goes back to being
// something a person adds from Practices. An untouched device that is carrying
// the breath BECAUSE WE SEEDED IT loses it (see migrateStaleSeed); one that
// added it itself keeps it, as far as that can be told apart.
// v17 (owner, 2026-12-10): "have it be morning devotion, the quiz, the Henry
// Nouwen devotional, and the examine." Morning Devotion replaces Simple Guided
// in the morning, the study-week card ("study") joins, and the feast-day life
// leaves — the saint days are part of the study week's own plan now, so the
// separate card would show the same saint twice.
// v18 (owner, 2026-12-15): "switch the Henry Nouwen devotion to forward day by
// day in the default routine." Morning Devotion · study · Forward Day by Day ·
// Examen. An untouched device whose Nouwen word was OURS (stamps 12-17, which
// wrote it as an explicit choice) moves to FDD; one with no word at all does
// too; any other choice is left alone.
// v19 (owner, 2026-12-16): "a routine where it's the Psalms, the Psalm quiz,
// the other quiz, forward day by day, and then the examine … Let's actually
// make that the default routine." Praying the Psalms in the morning, ending in
// the psalm quiz (phoebe:office:psalm-quiz:morning), then the Daily Quiz
// (layout "study"), Forward Day by Day, and the Examen in the evening.
const SEED_VERSION = "19";
// Every (morning, evening) pair this seed has written historically. A device
// sitting on one of these has an untouched seed. Add to this list, never
// remove: the whole point is recognizing rules we ourselves wrote.
const STALE_SEEDS: Array<[string, string]> = [
  ["psalms", "psalms"],          // 484e3f5e
  ["guided-prayer", "examen"],   // 1640800e, and again as v6's own default
  ["psalms", "examen"],          // 54fdabbe
  ["guided-prayer", "readings"], // the v2 default, replaced by the one below
  // The v4 default itself — devices already sitting on the current pair, which
  // is what a device seeded before Express Gratitude joined looks like. Without
  // this row they match no stale seed and the migration below never runs for
  // them, so the addition would only ever reach devices installing fresh.
  ["guided-prayer", "ask"],
  // v17's own pair (Morning Devotion · Examen).
  ["devotion", "examen"],
  // v8's own pair. Already present as row 2 ("guided-prayer"/"examen"), noted
  // here because v9's migration depends on it: a device seeded fresh on v8 has
  // to match a stale row or the two-newsletter fix never reaches it.
];

// v5's own evening level ("ask") is also v6's stale-seed row above, so a
// device on v5 (guided-prayer/ask, CAC + Visio) is caught by that same row —
// migrateStaleSeed only needs to know what ELSE changed for it.

function todayYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function guestSeededYmd(): string | null {
  try { return localStorage.getItem(SEED_KEY); } catch { return null; }
}

// Forget the seed (Settings → "Reset routine to default") so the NEXT
// seedGuestRule() re-writes the precoded default from scratch. Also clears the
// device-local silence + step goals so they return to their defaults.
export function clearGuestSeed(): void {
  try {
    localStorage.removeItem(SEED_KEY);
    // Drop the version stamp too, or a reset device would re-seed the current
    // default and then still look "already migrated" to a future migration.
    localStorage.removeItem(SEED_VERSION_KEY);
    localStorage.removeItem(GUEST_GOAL_KEY);
    localStorage.removeItem(GUEST_STEP_GOAL_KEY);
  } catch { /* private mode */ }
}

/**
 * Visio Divina, as the default rule's contemplative practice.
 *
 * Owner: "the default preset [should] also include Visio Divina … have Visio
 * Divina be the contemplative practice and take out the silence. So it'd be
 * simple guided, CAC, and Visio Divina."
 *
 * Two writes, because they answer different questions and the card needs both:
 * the home LAYOUT decides the practice is on, and phoebe:slot:visio only says
 * when it rides. A slot with no layout entry is a practice nothing renders.
 */
/** The newsletter keys this seed has ever made the default's word. Widened
 *  from "cac" | "fdd" for v12's Nouwen (owner, 2026-09-30). */
type NewsletterKey = "cac" | "fdd" | "nouwen";

/**
 * CONTEMPLATION AS ONE SESSION, NOT A QUOTA (owner, 2026-10-01: "Contemplation
 * (Have it not be qouta but just one session, any of the practices on the
 * contemplation intro such as pray as you go)").
 *
 * TWO DIFFERENT CARDS WEAR THIS NAME, and the whole of the ask is which one.
 * The SILENCE GOAL card is a daily minutes total with a progress bar — that is
 * the quota, and it appears when `contemplationGoalMin > 0` with no per-side
 * card (useRhythmState's soloSilenceActive). A PER-SIDE contemplation card is a
 * session: it is kept when the sit is kept, and nothing counts up. So this
 * writes the per-side card and leaves the goal at zero.
 *
 * The morning, because the owner's four read in the order of a day and this one
 * sits in its first half. It rides ALONGSIDE the morning anchor rather than
 * replacing it — contemplation has always been an add-on to a side, which is
 * why Simple Guided Prayer is still the morning's own prayer.
 *
 * `respectExisting` is for the migration: getSideContemplation reads the raw
 * per-side key whether contemplation is currently on or off, so a device where
 * somebody deliberately turned the morning sit off must not have it written
 * back under them.
 */
// NOT CALLED since v15 (owner, 2026-10-02: Breathing Together replaces it in the
// default) — kept because the next time the default moves it is one line to
// bring back, and its note above is the explanation of what "one session, no
// quota" means.
function seedContemplation(opts?: { respectExisting?: boolean }): void {
  if (opts?.respectExisting && getSideContemplationExplicit("morning") !== null) return;
  setSideContemplation("morning", true);
  // "silent" is the sit itself. The kind decides what keeps the card
  // (useRhythmState's kindKept), and the sit is the one every practice on the
  // contemplation page can end in.
  setSideContemplationKind("morning", "silent");
}

/** BREATHING TOGETHER, as part of the default (owner, v12: "Simple Guided ·
 *  Breathing Together · Henri Nouwen · Examen"). A layout entry like Visio's;
 *  the practice's own default slot is the morning, which is where the owner's
 *  list puts it, so nothing pins it here. */
function seedCobreathe(opts?: { respectRemoval?: boolean }): void {
  const { layout, changed } = addHomeCard(readCachedHomeLayout(), "cobreathe", opts);
  if (changed) cacheHomeLayoutLocalOnly(layout);
}

function seedVisio(opts?: { respectRemoval?: boolean }): void {
  setPracticeSlot("visio", "anytime");
  const { layout, changed } = addHomeCard(readCachedHomeLayout(), "visio", opts);
  if (changed) cacheHomeLayoutLocalOnly(layout);
}

/**
 * FEAST DAY HAGIOGRAPHIES, as part of the default (owner, v11).
 *
 * A layout entry like Visio's — but it only ever RENDERS on a day the Forward
 * Movement calendar carries a commemoration (useRhythmState's hagiographyShown
 * asks both), so turning it on adds a card to feast days and nothing to the
 * rest. It is NOT a newsletter: applyDefaultSeed's one-newsletter sweep does
 * not list it and must not, or it would strip this card from every default
 * that also carries Forward Day by Day.
 */
/** THE STUDY WEEK, as part of the default (v17). A layout card like the
 *  others; it shows only today's day of the week's plan. */
function seedStudy(opts?: { respectRemoval?: boolean }): void {
  const { layout, changed } = addHomeCard(readCachedHomeLayout(), "study", opts);
  if (changed) cacheHomeLayoutLocalOnly(layout);
}

function seedHagiography(opts?: { respectRemoval?: boolean }): void {
  const { layout, changed } = addHomeCard(readCachedHomeLayout(), "hagiography", opts);
  if (changed) cacheHomeLayoutLocalOnly(layout);
}

/**
 * THE CAC CARD MUST BE IN THE LAYOUT, NOT LEFT TO THE FALLBACK.
 *
 * `useRhythmState`'s `reflectFallback` only fires when there is NO saved home
 * layout at all (`!hl`) — it exists for a guest who has never customized
 * anything, so the single reflection preference alone decides the card. The
 * moment `seedVisio()` started writing a real layout, `hl` was no longer
 * null, `fromLayout` (which reads the layout) came back empty because "cac"
 * was never actually IN it, and `chosenReflections` fell through to nothing.
 * The reflection source was set correctly; the card that reads it was not.
 * Owner: "CAC Newsletter (Its not showing up)" — this is why.
 */
/** Put one newsletter card IN THE LAYOUT (see the note above). */
function seedCard(key: NewsletterKey): void {
  const { layout, changed } = addHomeCard(readCachedHomeLayout(), key);
  if (changed) cacheHomeLayoutLocalOnly(layout);
}
/**
 * Take a PREVIOUS default's card back out when the default moves.
 *
 * `removeHomeCard` drops the key from `order` rather than adding it to
 * `hidden`, which is what we want: `hidden` means "the person deliberately
 * removed this", and nobody removed anything here — the default changed under
 * them. It also matters because a guest layout is routinely `hidden: []`, so
 * anything left in `order` is ON.
 */
function unseedCard(key: NewsletterKey): void {
  const current = readCachedHomeLayout();
  if (!current) return;
  const { layout, changed } = removeHomeCard(current, key);
  if (changed) cacheHomeLayoutLocalOnly(layout);
}

/**
 * THE DEFAULT AS DATA — a rhythm a super admin edited (routine_presets'
 * "__default__" row, cached by lib/rulePresetsStore).
 *
 * The same writes the hardcoded seed below makes, taken from the row instead:
 * the two side levels, the newsletter, the cards to turn on, the relational
 * practices, the silence goal and any practice slots. When there is no row —
 * no network yet, an untouched install, an admin who never edited it — the
 * hardcoded default stands, which is why this returns false rather than
 * writing a half-rhythm.
 */
/**
 * `mode` decides how much of the person's own rhythm this is allowed to
 * replace.
 *
 * "fresh" — a device with no rule at all. The admin's default IS the rhythm,
 * so it is written whole.
 *
 * "migrate" — a device that has been used. `untouched` upstream is decided by
 * the TWO SIDE LEVELS ALONE, and STALE_SEEDS includes the pair that ships
 * today, so someone who kept the default morning and evening but chose their
 * own relational practices, their own silence goal, or removed a card still
 * reads as untouched. Written whole, this deleted all three the first time an
 * admin ever saved a default — while /admin/presets promised the opposite:
 * "A person who has customized their own rhythm is never touched by this."
 *
 * So a migration is ADDITIVE, exactly as the hardcoded branch below already
 * is: relational practices are unioned, never removed; a silence goal the
 * person chose is left alone; and a card they deliberately took off their
 * home stays off.
 */
function applyDefaultSeed(d: DefaultSeed | null, mode: "fresh" | "migrate" = "fresh"): boolean {
  if (!d) return false;
  const migrating = mode === "migrate";
  // READ THEIR OWN CHOICE FIRST. setReflectionSource a few lines down
  // overwrites it with the default's, so asking afterwards always answers
  // "they chose whatever the default says" — which would quietly drop a
  // newsletter someone had actually picked.
  const chosenBefore = getExplicitReflectionSource();
  /**
   * A SEEDED DEVICE READS THE OFFICE ON SCREEN (owner, 2026-09-08: "for the
   * offices logged out we want it defaulting to the digital slide show").
   *
   * getDefaultOfficeEntry()'s global fallback is "venite" — an old instruction,
   * and still right for someone signed in who has never chosen. But it is a
   * FALLBACK, so it caught every logged-out device that had never opened the
   * customizer, and handed a first-time visitor to another site before they
   * had seen ours.
   *
   * HERE, not beside the setSideLevel calls further down: this function
   * returns early when an admin `__default__` overlay exists, which is most
   * devices, so anything written after that call is unreachable for them. The
   * same trap the newsletter fix hit. applyDefaultSeed is the one place both
   * the fresh seed and the migration pass through.
   *
   * Not taught to officePrefs either: that module is pure localStorage and
   * knows nothing about sessions, and the one non-React signal for "signed in"
   * (hasEverAuthenticated) is module-level and resets on every cold boot — it
   * would flip a signed-in person to "read" for the first second of a launch.
   * Logout clears this with the rest of the phoebe:office: prefix.
   *
   * An explicit choice is never overwritten.
   */
  for (const side of ["morning", "evening"] as const) {
    if (!getExplicitSideEntry(side)) setSideEntry(side, "read");
  }
  setSideLevel("morning", d.morning as Parameters<typeof setSideLevel>[1]);
  setSideLevel("evening", d.evening as Parameters<typeof setSideLevel>[1]);
  /**
   * AN EXPLICIT CHOICE OUTRANKS A DEFAULT — on migrate.
   *
   * This overwrote the person's daily word with the admin's whenever the
   * default moved, which contradicts the sibling path a few lines down in
   * migrateStaleSeed ("the REFLECTION SOURCE is deliberately not migrated — a
   * device can sit on untouched levels and still have chosen its own daily
   * word"). It also made "one newsletter" impossible to state coherently:
   * their card said SSJE, the source said the default's, and both cards
   * showed. A FRESH apply has no choice to outrank, so it still takes the
   * default's outright.
   */
  if (d.reflection && d.reflection !== "none" && !(migrating && chosenBefore && chosenBefore !== "none")) {
    setReflectionSource(d.reflection);
    setSideReflection("morning", d.reflection);
  }
  let layout: ReturnType<typeof addHomeCard>["layout"] | null = readCachedHomeLayout();
  let changed = false;
  for (const key of d.cards ?? []) {
    const r = addHomeCard(layout, key, migrating ? { respectRemoval: true } : undefined);
    layout = r.layout; changed = changed || r.changed;
  }
  /**
   * A DEFAULT LANDS ONE NEWSLETTER, NOT AN ACCUMULATION (owner, 2026-09-08:
   * "why did the default routine have cac and forward day by day? … it should
   * just have one").
   *
   * This loop only ever ADDED. The admin's `__default__` names Forward Day by
   * Day; a device seeded before that named the CAC; nothing took the CAC back
   * off, so the default rhythm showed both — measured on the Android emulator,
   * `order: ["cac","visio","requests","office","contemplation","fdd",…]` with
   * `hidden: []`, which turns every one of them on. Every previous default's
   * newsletter is still sitting in that list on every device that has ever
   * carried one.
   *
   * What survives: any newsletter the CURRENT default names, and — when
   * migrating — the one the person explicitly chose for themselves. Everything
   * else comes out of `order` (not into `hidden`, which means "they removed
   * it"). A fresh apply has no personal choice to protect, so the default's
   * own list is the whole answer.
   */
  const NEWSLETTER_CARDS = ["cac", "fdd", "ssje", "vts", "nouwen", "sojo", "grist", "payg", "taizeprayer", "avgepis"] as const;
  const keepNewsletters = new Set<string>(
    (d.cards ?? []).filter((k) => (NEWSLETTER_CARDS as readonly string[]).includes(k)),
  );
  // Whichever source WON above is the one whose card stays. On a migrate that
  // is their own when they made one, otherwise the default's.
  const winning = migrating && chosenBefore && chosenBefore !== "none" ? chosenBefore : d.reflection;
  if (winning && winning !== "none") keepNewsletters.add(winning);
  // A default that names extra newsletters in `cards` (beyond its own
  // reflection) is asking for them deliberately — but only on a FRESH apply.
  // On a migrate, adding a second newsletter to someone who has one is the
  // accumulation this whole block exists to stop.
  if (migrating) {
    for (const k of [...keepNewsletters]) if (k !== winning) keepNewsletters.delete(k);
  }
  for (const key of NEWSLETTER_CARDS) {
    if (keepNewsletters.has(key)) continue;
    const r = removeHomeCard(layout, key);
    layout = r.layout; changed = changed || r.changed;
  }
  if (changed && layout) cacheHomeLayoutLocalOnly(layout);
  for (const [key, slot] of Object.entries(d.slots ?? {})) {
    setPracticeSlot(key as Parameters<typeof setPracticeSlot>[0], slot as Parameters<typeof setPracticeSlot>[1]);
  }
  if (migrating) {
    // Union — a curated anchor the admin's default omits is not evidence the
    // person wanted it gone, and removing it here tombstones and pushes it.
    const have = activeRelationalPractices();
    const add = (d.relational ?? []).filter((r) => !have.includes(r));
    if (add.length > 0) setRelationalPractices([...have, ...add]);
    // Only a device with no goal of its own, or still on the retired 5.
    const currentGoal = localStorage.getItem(GUEST_GOAL_KEY);
    if (currentGoal == null || currentGoal === "5") setGuestSilenceGoalMin(d.silenceMin ?? 0);
  } else {
    setRelationalPractices(d.relational ?? []);
    setGuestSilenceGoalMin(d.silenceMin ?? 0);
  }
  // What version of the admin's default this device is standing on, so a later
  // edit can reach an untouched device (SEED_VERSION does the same job for
  // changes made in code).
  try { localStorage.setItem(DEFAULT_SEED_VERSION_KEY, String(d.version ?? 1)); } catch { /* private mode */ }
  return true;
}

/** The admin default this device last applied, or 0. */
function appliedDefaultVersion(): number {
  try { return parseInt(localStorage.getItem(DEFAULT_SEED_VERSION_KEY) ?? "0", 10) || 0; } catch { return 0; }
}
export const DEFAULT_SEED_VERSION_KEY = "phoebe:guest-seed-default-version";

/** Move a device still sitting on an OLD untouched seed onto today's default.
 *  No-op once stamped, and no-op the moment the levels don't match a seed we
 *  wrote — a customized rule is never overwritten. */
function migrateStaleSeed(): void {
  try {
    const stored = getStoredDefaultSeed();
    // An admin edit reaches an untouched device even when the CODE seed hasn't
    // moved — that's what the stored version is for. Without this the overlay
    // would only ever apply to installs that had never opened the app.
    const adminMoved = !!stored && (stored.version ?? 1) > appliedDefaultVersion();
    /**
     * …AND AN ADMIN DEFAULT TAKEN BACK REACHES IT TOO (audit, 2026-09-14). A
     * device that applied the override while opening this build was stamped
     * with SEED_VERSION on the admin path, so once the owner chose "Back to the
     * built-in default" nothing here ran again: it kept the override's cards
     * (Lectio, no Visio or hagiographies) for good. Only a fetched cache that
     * says "no default" counts, never a device that hasn't fetched yet.
     */
    const adminReverted = !stored && appliedDefaultVersion() >= 1 && defaultSeedWithdrawn();
    if (localStorage.getItem(SEED_VERSION_KEY) === SEED_VERSION && !adminMoved && !adminReverted) return;
    const morning = getExplicitSideLevel("morning");
    const evening = getExplicitSideLevel("evening");
    const untouched = STALE_SEEDS.some(([m, e]) => m === morning && e === evening);
    if (untouched && applyDefaultSeed(stored, "migrate")) {
      // The admin's default replaced the code one wholesale; nothing below
      // applies (it would re-add practices their rhythm leaves out).
      try { window.dispatchEvent(new Event(OFFICE_PREFS_EVENT)); } catch { /* ignore */ }
      clearRoutineSyncClock();
      localStorage.setItem(SEED_VERSION_KEY, SEED_VERSION);
      return;
    }
    if (untouched) {
    /**
       * THE OFFICE ENTRY, ON THE CODE-SEED PATH TOO. The write inside
       * applyDefaultSeed only runs when an admin __default__ overlay is stored —
       * which is every device that has fetched the presets, and NOT a first open
       * with no network, the case this code path exists for. The repo check
       * scripts/checks/seed.mjs caught it: with no stored default, newsletters
       * were right and the entry was still "venite". Same guard as there: an
       * explicit choice is never overwritten.
       */
      for (const side of ["morning", "evening"] as const) {
        if (!getExplicitSideEntry(side)) setSideEntry(side, "read");
      }
      // v19: Praying the Psalms in the morning, ending in the psalm quiz
      // (v17-v18 had Morning Devotion). The quiz is only turned on where the
      // device has never answered that question itself.
      setSideLevel("morning", "psalms");
      if (localStorage.getItem("phoebe:office:psalm-quiz:morning") == null) setSidePsalmQuiz("morning", true);
      // THE EXAMEN IN THE EVENING (owner, v8). v7 had left the evening off
      // ("ask") with Visio riding that slot; a device on an untouched pair had
      // no evening opinion of its own to preserve.
      setSideLevel("evening", "examen");
      /**
       * ONE NEWSLETTER, AND THE CURRENT ONE (owner, 2026-09-08, seeing both
       * Forward Day by Day AND the CAC Daily Meditation on a default rhythm:
       * "it should just have one").
       *
       * This line said `seedCac()` — v7's newsletter — while the fresh seed
       * below had already moved to Forward Day by Day for v8. So a device that
       * MIGRATED got CAC and a device installed fresh got FDD, and a device
       * that had been through both ends of that carried the two of them at
       * once. It is invisible in review because both calls are correct in
       * isolation; only the pair is wrong.
       *
       * The reflection SOURCE is still not migrated — a device can sit on
       * untouched levels and still have chosen its own daily word. But when it
       * has NOT chosen (`reflection-source` unset, which is exactly the state
       * a seeded-then-migrated device is in), the default's newsletter is the
       * one that belongs on the home screen, and the previous default's card
       * is taken back off. A device that chose its own is left completely
       * alone — `chose` gates both halves.
       */
      // getExplicitReflectionSource, NOT getReflectionSource — the latter
      // defaults to "cac" when nothing was ever chosen, so every untouched
      // device would read as having picked the CAC.
      //
      // ONE NEWSLETTER, WHICHEVER ONE, ENFORCED BOTH WAYS. Branching on
      // "did they choose?" and only tidying up in the no branch was
      // ORDER-DEPENDENT and did not work: something writes the reflection
      // source during boot, so by the time the migration ran the device
      // looked like it had chosen, took the other branch, and kept both
      // cards (measured on the Android emulator — stamp advanced to 9,
      // source became "fdd", and "cac" was still in `order`). Deciding which
      // card to KEEP and then removing the other is the same statement
      // without the ordering assumption.
      const chose = getExplicitReflectionSource();
      /**
       * A CHOICE OUTSIDE {cac, fdd} IS LEFT ENTIRELY ALONE. The first cut let
       * `keep` fall through to "fdd" for someone who had chosen SSJE, VTS,
       * Nouwen, Sojourners or Grist, and then seeded the FDD card on top of
       * their pick — exactly the second newsletter this block exists to
       * remove. (Caught by the peer session's audit of a hunk that reached
       * the tree via their `git add -A`.) Only a device with NO choice, or one
       * whose choice is one of the two defaults, gets its cards touched.
       */
      /**
       * v12 MOVES THE DEFAULT'S WORD TO THE NOUWEN DEVOTION (owner,
       * 2026-09-30). A device that CHOSE its own newsletter — any of them,
       * including choosing Forward Day by Day on purpose — keeps it and keeps
       * its card. Only a device with no choice of its own follows the default,
       * and then the previous defaults' cards come back off so it is left with
       * one newsletter, which is the whole point of this block.
       */
      /**
       * v18 TAKES THE NOUWEN WORD BACK — where it was ours. From v12 to v17
       * the seed and this migration wrote "nouwen" as an EXPLICIT source, so
       * an untouched device stamped 12-17 reads as having chosen Nouwen when
       * we chose it. Those devices follow the default to Forward Day by Day.
       * A person who picked Nouwen themselves on an untouched rhythm can't be
       * told apart — the same window v16 accepted for the breath; it is one
       * tap to choose again.
       */
      const wordStamp = localStorage.getItem(SEED_VERSION_KEY);
      const oursNouwen = chose === "nouwen"
        && ["12", "13", "14", "15", "16", "17"].includes(wordStamp ?? "");
      if (chose && !oursNouwen) {
        // Their own word; nothing here is ours to change. The old defaults
        // are still tidied when none is what they chose.
        for (const old of ["cac", "fdd", "nouwen"] as const) {
          if (old !== chose) unseedCard(old);
        }
      } else {
        setReflectionSource("fdd");
        setSideReflection("morning", "fdd");
        seedCard("fdd");
        unseedCard("nouwen");
        unseedCard("cac");
      }
      /**
       * CONTEMPLATION JOINS (v13), one session and no quota — and ONLY on a
       * device that has no contemplation opinion of its own. getSideContemplation
       * reads the raw per-side key whether or not contemplation is on, so
       * writing it unconditionally would overrule somebody who had deliberately
       * turned a side's sit OFF. (This is v13's note; v15 reverses its premise —
       * Breathing Together is seeded again, just above.)
       */
      /**
       * v16: BREATHING TOGETHER GOES BACK OUT (owner, 2026-12-07: "Lets take
       * Cobreathe out of the default routine"). v15 added it here; this takes
       * it off the devices that took it from us.
       *
       * Gated on the stamp, exactly as the morning sit is just below. Stamps 12
       * and 15 are the versions whose own seed wrote the breath; 13 and 14 gave
       * its place to Contemplation but never removed it, so a device seeded on
       * v12 and migrated through them is still carrying ours. Below 12 we never
       * wrote it, so there is nothing of ours to undo — and a device stamped 16
       * is not in this function at all.
       *
       * What this cannot tell is an untouched device whose person added the
       * breath from Practices themselves: our write and theirs look the same in
       * the layout. That is the same window v15 accepted in the other
       * direction, and the card is one tap to put back.
       */
      const seedStamp = localStorage.getItem(SEED_VERSION_KEY);
      if (seedStamp === "12" || seedStamp === "13" || seedStamp === "14" || seedStamp === "15") {
        const breathed = readCachedHomeLayout();
        if (breathed) {
          // removeHomeCard, not unseedCard (that one is newsletters only) and
          // not `hidden`: dropping the key from `order` leaves the home as if
          // the card had never been seeded, where hiding it would record a
          // removal the person never made (reference_home_layout_hidden_governs).
          const r = removeHomeCard(breathed, "cobreathe");
          if (r.changed) cacheHomeLayoutLocalOnly(r.layout);
        }
      }
      /**
       * …AND THE MORNING SIT GOES, but only where WE put it. v13 and v14 wrote
       * it onto every untouched device, so a device stamped 13 or 14 whose
       * rhythm is still the untouched seed is carrying a sit nobody chose, and
       * it is taken off. A device stamped lower never received it, so there is
       * nothing to undo; and one stamped 15 is not in this function at all.
       * `stamp` is read here, BEFORE the stamp is advanced at the bottom.
       *
       * What this cannot tell is a v13/v14 device where the person ALSO turned
       * the sit on themselves — the seed's own write and theirs look the same.
       * The window is a day wide (v13 shipped 2026-10-01) and the sit is one tap
       * to turn back on, which is why this errs toward the owner's change.
       */
      const stamp = localStorage.getItem(SEED_VERSION_KEY);
      if ((stamp === "13" || stamp === "14") && getSideContemplationExplicit("morning") === true) {
        setSideContemplation("morning", false);
      }
      /**
       * THE HAGIOGRAPHIES COME BACK (v14), never forced onto a home that hid
       * the card — respectRemoval is the same promise the rest of this block
       * keeps. A device that had it before 776611ff still has the key in its
       * layout and is unaffected; one seeded in between gains it.
       */
      // v17: NOT ANY MORE. The study week carries the saint days itself, so
      // the separate feast card comes off the devices WE gave it to — stamps
      // 14-16, whose own seed or migration wrote it (same reasoning as the
      // breath above). Older stamps keep whatever they have.
      if (seedStamp === "14" || seedStamp === "15" || seedStamp === "16") {
        const cur = readCachedHomeLayout();
        if (cur) {
          const r = removeHomeCard(cur, "hagiography");
          if (r.changed) cacheHomeLayoutLocalOnly(r.layout);
        }
      }
      // v17: the study week joins, never forced onto a home that removed it.
      seedStudy({ respectRemoval: true });
      /**
       * VISIO DIVINA AND THE HAGIOGRAPHIES ARE NO LONGER SEEDED — AND NOT
       * TAKEN AWAY EITHER (v12). They were v7's and v11's, and this block used
       * to add them to any untouched device. It no longer does, so a device
       * migrating now doesn't gain a practice the default has dropped.
       *
       * Deliberately NOT removed from the devices that have them. `untouched`
       * is decided by the two side LEVELS alone, so a device that added Visio
       * itself from Practices reads as untouched here — the same trap the v11
       * Lectio removal had to guard with appliedDefaultVersion, and there is no
       * per-card record of who put a card there. Adding is recoverable in one
       * tap; deleting somebody's practice is not. If the owner wants them gone
       * from existing rhythms too, that is a deliberate second change.
       */
      /**
       * LECTIO COMES BACK OFF — but only where WE put it (v11). The code seed has
       * never carried Lectio; it reached untouched devices solely through the
       * admin `__default__` override, whose cards named it (owner: "lectio
       * should not be in the default … i even deleted the app and re-installed").
       * A device that applied that override has a nonzero applied-default
       * version. One that never did added Lectio itself, from Practices, and
       * keeps it.
       */
      if (appliedDefaultVersion() >= 1) {
        const current = readCachedHomeLayout();
        if (current) {
          const r = removeHomeCard(current, "lectio");
          if (r.changed) cacheHomeLayoutLocalOnly(r.layout);
        }
      }
      // The v6 default's 5-minute silence goal is gone — Visio replaces it as
      // the contemplative practice. Only cleared for a device still on that
      // OLD goal (or none); someone's own chosen goal is never overwritten.
      const currentGoal = localStorage.getItem(GUEST_GOAL_KEY);
      if (currentGoal == null || currentGoal === "5") setGuestSilenceGoalMin(0);
      /**
       * EXPRESS GRATITUDE IS NO LONGER ADDED (v12) — AND NOT TAKEN AWAY.
       *
       * This block used to put it on any untouched device. It no longer does,
       * so nobody migrating now gains a practice the default has dropped. It
       * does not REMOVE it either, and that is deliberate: a relational
       * practice is somebody's promise to another person, every adopt path in
       * the app spares them on purpose (the 2026-09-02 audit fix), and
       * `untouched` here is judged on the two side levels alone — a device that
       * added gratitude itself reads exactly like one we seeded it to.
       */
            try { window.dispatchEvent(new Event(OFFICE_PREFS_EVENT)); } catch { /* ignore */ }
      // Same reasoning as the seed below: a precoded default must never migrate
      // up to an account on sign-in, so zero the clock the setters just bumped.
      clearRoutineSyncClock();
    }
    // The withdrawn override is dealt with (or the rule was the person's own):
    // forget its version, so this doesn't run again and a future override
    // reaches the device as new.
    if (adminReverted) localStorage.removeItem(DEFAULT_SEED_VERSION_KEY);
    // Stamp either way — a customized device shouldn't be re-checked on every
    // boot for the rest of its life.
    localStorage.setItem(SEED_VERSION_KEY, SEED_VERSION);
  } catch { /* private mode — nothing to migrate */ }
}

/** Seed the precoded guest rule once (no-op if the device already has ANY
 *  explicit rule or has seeded before). Safe to call on every guest boot. */
export function seedGuestRule(): void {
  try {
    /**
     * Undo a stale home layout a short-lived bug wrote for the Breathing Together
     * pick, which was hiding the newsletter card (see
     * clearSpuriousGuestHomeLayout).
     *
     * ONLY FOR DEVICES THIS BUNDLE HASN'T SEEDED. That cleanup decides a layout
     * is spurious by asking whether it contains "office" — a fine proxy while
     * the only legitimate guest layout came from the full customizer, and wrong
     * the moment the seed itself started writing one. The default now includes
     * Visio Divina, whose layout has no "office" in it, so running this
     * unconditionally would delete the Visio card on the next boot and every
     * boot after. Gating on the version stamp keeps the cleanup pointed at the
     * old bundles it was written for.
     */
    /* GATED ON NEVER-STAMPED, NOT ON VERSION-MISMATCH. The cleanup below
       decides a layout is spurious by asking whether it contains "office",
       and the current default (Visio, no office) looks spurious by that test.
       While this read `!== SEED_VERSION` it re-armed itself every time the
       seed version was bumped — bumping to "5" for Express Gratitude would
       have deleted the Visio card from every device stamped "4", which is
       the very failure the note above describes. The old bundles this was
       written for carry no stamp at all, so that is what to test. */
    if (!localStorage.getItem(SEED_VERSION_KEY)
        && clearSpuriousGuestHomeLayout()) {
      try { window.dispatchEvent(new Event(OFFICE_PREFS_EVENT)); } catch { /* ignore */ }
    }
    if (localStorage.getItem(SEED_KEY)) {
      // (The old backfill that wrote a 5-minute goal here is gone with the
      // silence itself — it would have put the Silence card back on every boot.)
      migrateStaleSeed();
      return; // already seeded
    }
    // Respect an existing rule (e.g. a device that used the app signed-in).
    if (getExplicitSideLevel("morning") || getExplicitSideLevel("evening")) return;
    /**
     * THE DEFAULT ROUTINE (owner): Simple Guided Prayer in the morning, the
     * CAC's Daily Meditation as the day's reading, and Visio Divina as the
     * contemplative practice — and NO EVENING. The evening is written as
     * "ask", which is a side's off state, so a new person gets three cards
     * rather than a fourth they never asked for.
     *
     * It seeded five minutes of silence until the owner replaced it with Visio
     * ("take out the silence … so it'd be simple guided, CAC, and Visio
     * Divina"). Three practices either way; the third is now something you
     * look at rather than a timer.
     */
    /**
     * THE DEFAULT ROUTINE, current version (owner): Simple Guided in the
     * morning, an Evening Devotion, the CAC's Daily Meditation, Express
     * Gratitude, and Breathing Together.
     *
     * Every card here except the two office sides is a LAYOUT entry, not a
     * side level — CAC and Breathing Together are both read from the home
     * layout by `useRhythmState`, and a guest who has never saved one gets
     * only the single-reflection fallback (which is what silently dropped
     * CAC the moment Visio's layout write made the fallback stop firing).
     */
    // THE ADMIN'S DEFAULT, when there is one (routine_presets "__default__").
    // The block below is what ships in the app, and it is what a device with
    // no cached overlay gets — a first open with no network still lands on a
    // real rhythm rather than waiting for one.
    if (applyDefaultSeed(getStoredDefaultSeed())) {
      localStorage.setItem(SEED_KEY, todayYmd());
      localStorage.setItem(SEED_VERSION_KEY, SEED_VERSION);
      clearRoutineSyncClock();
      return;
    }
    /**
     * THE OFFICE ENTRY, ON THE CODE-SEED PATH TOO. The write inside
     * applyDefaultSeed only runs when an admin __default__ overlay is stored —
     * which is every device that has fetched the presets, and NOT a first open
     * with no network, the case this code path exists for. The repo check
     * scripts/checks/seed.mjs caught it: with no stored default, newsletters
     * were right and the entry was still "venite". Same guard as there: an
     * explicit choice is never overwritten.
     */
    for (const side of ["morning", "evening"] as const) {
      if (!getExplicitSideEntry(side)) setSideEntry(side, "read");
    }
    // v17 (owner, 2026-12-10): Morning Devotion · the study quiz · Nouwen ·
    // the Examen.
    // v19: Praying the Psalms, ending in the psalm quiz.
    setSideLevel("morning", "psalms");
    setSidePsalmQuiz("morning", true);
    // THE DEFAULT, v12 (owner, 2026-09-30): "Simple Guided · Breathing Together
    // · Henri Nouwen · Examen". The Examen holds the evening anchor and the
    // Nouwen devotion is the day's word — shown in the routine as "Daily
    // Devotion" (the PUBLICATION_NAME tables).
    setSideLevel("evening", "examen");
    // v18 (owner, 2026-12-15): Forward Day by Day is the day's word again.
    setReflectionSource("fdd");
    setSideReflection("morning", "fdd");
    // NO EXPRESS GRATITUDE (owner, 2026-09-30, asked and answered: "Take out
    // gratitude"). It had been in every default since v4, which is why it was
    // worth asking about rather than assuming; the v12 default is the owner's
    // four and nothing else.
    setRelationalPractices([]);
    seedCard("fdd");
    // v16: NOT seedCobreathe. Breathing Together was the default's from v12 and
    // again from v15; the owner took it out on 2026-12-07. It is still a
    // practice people can add — it is simply not seeded.
    // v17: the study week (read, then quiz). NOT seedHagiography any more —
    // the study week's plan already carries the saint days.
    seedStudy();
    // NOT seedContemplation / seedVisio / seedCobreathe: none is in the default.
    localStorage.setItem(SEED_KEY, todayYmd());
    // Freshly seeded devices are already current — stamp so migrateStaleSeed
    // never has anything to do for them.
    localStorage.setItem(SEED_VERSION_KEY, SEED_VERSION);
    // The precoded seed is NOT a user-authored routine, so it must never migrate
    // up to an account on sign-in. The setters above bumped the routine sync
    // clock (via OFFICE_PREFS_EVENT → pushRoutineConfig); zero it back out — and
    // cancel that queued (session-less, doomed) guest push — so a pure seed has
    // localAt === 0. The owner-switch guard in routineSync then skips migrating
    // it, and a genuine later customization re-bumps the clock and migrates
    // normally. (Without this, reinstall → psalms seed → sign in → the seed
    // clobbered an office account whose method lived only in office-prefs, and
    // the morning reminder went out worded for psalms.)
    clearRoutineSyncClock();
  } catch { /* private mode — the starter defaults still apply */ }
}

// The guest silence daily goal (minutes) — device-local stand-in for the
// server's contemplationGoalMinutes. The customizer's silence step and the
// home goal card both read/write this when in guest mode.
export const GUEST_GOAL_KEY = "phoebe:guest-silence-goal-min";
export function getGuestSilenceGoalMin(): number {
  try {
    const v = parseInt(localStorage.getItem(GUEST_GOAL_KEY) ?? "", 10);
    return Number.isFinite(v) && v >= 0 && v <= 180 ? v : 0;
  } catch { return 0; }
}
/** The stored goal itself, or null when the device has never written one —
 *  lets the customizer tell "a chosen value (even 0 = no goal)" apart from
 *  "nothing yet" (which falls back to the 5-minute default). */
export function getGuestSilenceGoalMinRaw(): number | null {
  try {
    const s = localStorage.getItem(GUEST_GOAL_KEY);
    if (s == null) return null;
    const v = parseInt(s, 10);
    return Number.isFinite(v) && v >= 0 && v <= 180 ? v : null;
  } catch { return null; }
}
export function setGuestSilenceGoalMin(min: number): void {
  try {
    localStorage.setItem(GUEST_GOAL_KEY, String(Math.max(0, Math.min(180, Math.round(min)))));
    // Same live-update signal the officePrefs setters fire, so the home cards
    // and the simple rule editor re-read the goal without a reload.
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* ignore */ }
}

// The guest DAILY STEP goal (steps) — device-local stand-in for the server's
// dailyStepGoal (which guests, being login-free, don't reach). The Daily steps
// page + the home step card read/write this when in guest mode. 0 = off.
export const GUEST_STEP_GOAL_KEY = "phoebe:guest-step-goal";
export function getGuestStepGoal(): number {
  try {
    const v = parseInt(localStorage.getItem(GUEST_STEP_GOAL_KEY) ?? "", 10);
    return Number.isFinite(v) && v >= 0 && v <= 200000 ? v : 0;
  } catch { return 0; }
}
export function setGuestStepGoal(steps: number): void {
  try {
    localStorage.setItem(GUEST_STEP_GOAL_KEY, String(Math.max(0, Math.min(200000, Math.round(steps)))));
    window.dispatchEvent(new Event(OFFICE_PREFS_EVENT));
  } catch { /* ignore */ }
}

// Reset ALL device-local rule / preference state on LOGOUT, so the next person
// on this device (a guest) starts from the STANDARD seeded rule — not the
// signed-out user's customizations. The authoritative rule data lives on the
// server (rule_config, office-prefs, home layout, custom anchors, Way of Love)
// and is restored on the next sign-in, so clearing the DEVICE copy is safe. It
// also fixes re-login on the SAME device: a blank device + a zeroed routine
// sync clock makes routineSync ADOPT the server config in full, instead of a
// stale local copy winning last-write-wins. Clearing the guest-seeded marker
// makes seedGuestRule() re-run fresh on the next guest boot → the standard rule.
export function resetDeviceRuleForLogout(): void {
  try {
    const PREFIXES = [
      "phoebe:office:",           // per-side levels/entries/reflections/minutes/etc.
      "phoebe:office-completed:", // today's office done flags
      // The UNDO tombstones, which MASK a server-kept office for the rest of
      // the day — "phoebe:office-undone:<side>" and "-mode:<mode>". Another
      // hyphen near-miss: "phoebe:office:" does not catch them, so the next
      // person's office read as un-prayed on this device until midnight.
      "phoebe:office-undone",
      // …and the prefetch's "this day is complete" stamp. Logout empties the
      // offline office cache, so keeping the stamp meant the walk skipped the
      // rest of the day and the new person had no offline content until
      // tomorrow (audit, 2026-09-17).
      "phoebe:office-prefetch:",
      "phoebe:practice-done:",    // today's optional-practice done flags
      // "NOT TODAY" — the other half of the pair above, and the half that was
      // missing. 8e7829b1 made the skip stamp load-bearing for Reading, so the
      // next person to sign in on a shared device inherited A's skipped card:
      // gone from the home, the pill dot and the widget until midnight (audit,
      // 2026-09-16). The near-miss note below says it exactly — the prefix list
      // held "practice-done:" and nothing caught that "practice-skip:" wasn't
      // beside it.
      "phoebe:practice-skip:",
      // THE BOOK ITSELF, not just its stamps (audit, 2026-09-17). ea787b95's
      // message said this was added; its diff only added the skip prefix. The
      // key is a hyphen where the rest of the family is a colon — the exact
      // near-miss the note below warns about — so no prefix caught it, and the
      // next person on a shared device opened A's book at A's page and their
      // first "Log it" advanced A's record.
      "phoebe:reading-book",
      "phoebe:contemplation",     // per-side sit done flags + style
      "phoebe:slot:",             // practice time-of-day slots
      "phoebe:guest-",            // guest silence/step goals, seed marker, welcome, migrated
      "phoebe:home-layout",       // cached home card order/visibility
      "phoebe:routine",           // routine sync clock (UPDATED_AT) + owner
      "phoebe:health-",           // Apple Health connect/step flags
      "phoebe:course:",           // course progress (rides rule_config; flushed
                                  // on logout, restored from the server on re-login)
      "phoebe:spotify",           // Spotify OAuth token/verifier/state (audit #19:
                                  // otherwise user B inherits user A's Spotify tokens
                                  // on a shared device)
      /**
       * Everything below is a genuine content-history gap, not tidiness: on a
       * shared device, the next person to sign in inherited the previous
       * person's Audio Divina listening history, podcast position, Sacred
       * Library selections, newsletter subscriptions, and per-source
       * devotional read-state — none of it in any prior list. Grouped by
       * feature, one prefix each.
       */
      "phoebe:reflection-views",  // which reflections this person opens most
      "phoebe:study-week",        // which study-week days this person finished
      "phoebe:reflection-rank",   // the account's reflection counts, for the next visit's order
      "phoebe:practice-recent",   // the account's practice counts, for the Practices menu's order
      "phoebe:listening-",        // Audio Divina: goal, log, songs, artists, history
      "phoebe:podcast:pos:",      // per-episode playback position
      "phoebe:podcast-home-shows",// followed podcast shows
      "phoebe:sacred-library",    // curated music library selections
      "phoebe:news",              // newsletter subscriptions + read-state
      "phoebe:icon-",             // Praying with Icons: history, physical log, week pick
      "phoebe:visio-",            // Visio Divina: history, week pick
      "phoebe:weekly-",           // Way of Love weekly log (done/day, distinct from the
                                   // synced phoebe:weekly-practices, already covered below)
      // Per-source devotional read-state — "did I open today's word", and each
      // side's Psalms, Simple Guided Prayer or readings kept today — is asked
      // of isDailyReadStateKey, below. The prefixes listed here were the
      // trackers' event names ("phoebe:cac-read"), not their keys
      // ("phoebe:cac:last-read-day"), and matched none of them. Taizé, Andrew's
      // Version and the publications keep inbox read-state instead —
      // isInboxReadStateKey.
    ];
    /**
     * DERIVED from ROUTINE_KEYS, not hand-listed beside it.
     *
     * The hand-written set missed five of them — phoebe:practice-days,
     * phoebe:cobreathe-length, phoebe:weekly-practices, phoebe:rest-window and
     * phoebe:hide-turn-learn-pray — so the next guest on a shared device
     * inherited the previous user's weekday scoping (cards vanishing on days
     * they never chose), their sabbath window, their breath count and their
     * weekly-card visibility. Worse, that guest's rule then carried a genuinely
     * edited local clock and could migrate those values UP into a fresh
     * account. The near-miss says it best: the prefix list has
     * "phoebe:practice-done:" and the exact list wanted "phoebe:practice-days"
     * — one character apart, and nothing to catch it.
     *
     * This function's own promise is "reset ALL device-local rule state", so
     * ROUTINE_KEYS is exactly the right definition of "all".
     */
    const EXACT = new Set([
      ...ROUTINE_KEYS,
      "phoebe:scripture-scope", "phoebe:commitment-start", "phoebe:dp-pulse",
      // Decides whether the Prayer List satisfies morningDone/eveningDone —
      // completion-signal structure, not a device preference, and it was in no
      // list at all (it doesn't sync either; see routineSync).
      "phoebe:prayer-list-slot",
    ]);
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (EXACT.has(k) || PREFIXES.some((p) => k.startsWith(p)) || isInboxReadStateKey(k) || isDailyReadStateKey(k)) toRemove.push(k);
    }
    for (const k of toRemove) localStorage.removeItem(k);
  } catch { /* private mode — nothing to reset */ }
}
