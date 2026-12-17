import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { hasPrayerSurface } from "@/lib/prayerSurface";
import { Settings2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { cachedDayGet } from "@/lib/dayContentCache";
import { RouteFallback } from "@/components/RouteFallback";
import { PhoebeSays } from "@/components/PhoebeSays";
import { getPsalmCycle, setPsalmCycle, getSideLevel, getSidePsalmQuiz, psalmQuizHref, type PsalmCycle } from "@/lib/officePrefs";
import { markPsalmsPrayed } from "@/lib/cacReadState";
import { LEAF_PHOTOS, PLANET_PHOTOS, WATER_PHOTOS } from "@/lib/earthPhotos";
import { OfficeDisplaySheet, useOfficeDisplay, fontScaleWrapStyle } from "@/components/OfficeDisplaySheet";
import { officeThemeStyle, themeColorForBackdrop } from "@/lib/officeDisplay";
import { PracticeIntro } from "@/components/PracticeIntro";
import { PracticeSwitcher } from "@/components/PracticeSwitcher";
import { hasSeenIntro, markIntroSeen } from "@/lib/practiceIntros";
import { PointedLine } from "@/components/PointedLine";
import DeckNavPill from "@/components/DeckNavPill";
import { useActivePrayerIntentions } from "@/hooks/usePrayerIntentions";
import { usePrayerListEnabled } from "@/hooks/usePrayerRequests";
import { CtaArrow } from "@/components/CtaArrow";

// ── /psalms — Praying the Psalms, rendered like the daily office ─────────────
//
// Opens with a "before you begin" chooser (lectionary + format, the same pill
// UI the office intro uses), then renders today's appointed psalms in the SAME
// immersive dark style as Morning/Evening Prayer — a leaf backdrop, a big
// "Psalm N · From the Daily Office Lectionary" title slide, then the pointed
// verses with a verse-number gutter, the BCP page on every slide. "Physical
// BCP" shows a page-number guide instead. Self-contained (it does NOT reuse the
// office viewer), so finishing marks only the day's Praying-the-Psalms practice.

const FONT = "var(--office-font, 'Space Grotesk', system-ui, sans-serif)";
const SERIF = "Georgia, 'Times New Roman', serif";
const WARM = "var(--oh-ink, #F0EDE6)";
const FAINT_GREEN = "rgba(var(--ot-sage, 143,175,150),0.55)";
const SOFT_GREEN = "rgba(var(--ot-mist, 200,212,192),0.75)";
const PAGE_REF = "rgba(var(--ot-fern, 168,197,160),0.7)";
const BG = "var(--oh-bg, #0C1F12)";
// The EXACT background prayer-mode.tsx's closing phase starts at
// (phaseBg for phase==="closing"/"blessing"). Finishing here fades a solid
// overlay of THIS color in (not just this screen's own opacity to 0) so the
// route swap lands on an already-matching frame — the destination's own
// backdrop photo then fades in over it with no perceptible cut, instead of
// the screen dimming to ITS OWN background (a different shade) and still
// hard-cutting to the closing slide's flat starting color.
const CLOSING_BG = "var(--oh-closing, #11291C)";

const GLORIA_PATRI =
  "Glory to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and will be for ever. Amen.";


type Psalm = {
  number: number;
  title: string;
  bcpRef: string;
  content: string;
  range: [number, number] | null;
  raw: string;
};

// A rendered slide: the big psalm title, a chunk of verses, the doxology, or
// (tacked on at the end, mirroring how the community intercessions fold into
// the BCP office) the reader's own private prayer list.
type PsalmSlide =
  | { kind: "title"; headline: string; bcpRef: string }
  | { kind: "verses"; eyebrow: string; verses: Verse[]; bcpRef: string }
  | { kind: "gloria"; eyebrow: string }
  | { kind: "prayer-list"; items: Array<{ headline: string; subline: string }> };

// A parsed verse: its number + the half-lines (BCP pointing keeps the second
// half on its own indented line — `indented` drives that visual offset, same
// as the office's parsePsalmContent in bcp-daily-office.tsx).
type PsalmVerseLine = { text: string; indented: boolean };
type Verse = { num: string; lines: PsalmVerseLine[] };

// Split the pointed BCP text into verses (a line beginning "N " starts one;
// continuation/hemistich lines belong to the verse above — a LEADING space in
// the source marks the second hemistich, mirrored here as `indented`), then
// group into chunks of 4 (like the office).
function parseVerses(content: string): Verse[] {
  const verses: Verse[] = [];
  let cur: Verse | null = null;
  for (const rawLine of content.split("\n")) {
    const line = rawLine.replace(/\s+$/, "");
    if (line.length === 0) continue;
    const m = line.match(/^(\d+)\s+(.*)$/);
    if (m) {
      if (cur) verses.push(cur);
      cur = { num: m[1], lines: [{ text: m[2], indented: false }] };
    } else if (cur) {
      const indented = /^\s/.test(rawLine);
      cur.lines.push({ text: line.trim(), indented });
    } else {
      cur = { num: "", lines: [{ text: line.trim(), indented: false }] };
    }
  }
  if (cur) verses.push(cur);
  return verses;
}

function refLabel(p: Psalm): string {
  return p.range ? `${p.number}:${p.range[0]}-${p.range[1]}` : `${p.number}`;
}

// Psalm NUMBERS in a citation ("Psalm 107:33-43, 108" → [107, 108]) — used to
// match today's appointed psalm(s) to the Scripture Day by Day psalm segment.
// The podcast reads specific verses, so we match on number, not verse.
function psalmNumbersFromCitation(s: string): number[] {
  return s.replace(/.*?psalms?\s*/i, "").split(/[,&]/).map((p) => {
    const m = p.trim().match(/^(\d+)/);
    return m ? parseInt(m[1], 10) : NaN;
  }).filter((n) => Number.isFinite(n) && n >= 1 && n <= 150);
}

// Build the office-shaped slide list: ONE combined title slide, then 4-verse
// chunks across every appointed psalm (eyebrow per psalm), then a Gloria.
function buildSlides(psalms: Psalm[]): PsalmSlide[] {
  if (psalms.length === 0) return [];
  const slides: PsalmSlide[] = [];
  const titleHeadline = psalms.length === 1
    ? `Psalm ${refLabel(psalms[0])}`
    : `Psalms ${psalms.map((p) => p.number).join(" & ")}`;
  slides.push({ kind: "title", headline: titleHeadline, bcpRef: psalms[0].bcpRef || "" });

  for (const p of psalms) {
    const all = parseVerses(p.content);
    for (let i = 0; i < all.length; i += 4) {
      slides.push({
        kind: "verses",
        eyebrow: `Psalm ${refLabel(p)}`,
        verses: all.slice(i, i + 4),
        bcpRef: p.bcpRef || "",
      });
    }
  }

  slides.push({ kind: "gloria", eyebrow: psalms.length === 1 ? `Psalm ${refLabel(psalms[0])}` : "Psalms" });
  return slides;
}

/**
 * THE PSALMS SPLASH (owner, 2026-12-16: put the Bonhoeffer and Dorothy Day
 * quotes "on the splash screen" · "there's a little flash before this splash
 * screen comes up"). The flash was three screens in a row: the route's leaf
 * splash, then a flat loading screen with a quote (often for a few frames, as
 * the psalms are cached), then the page. Now one screen: the leaf splash with
 * the day's quote holds a moment over the page, then fades to it.
 */
const SPLASH_HOLD_MS = 1800;
const SPLASH_FADE_MS = 500;
export default function PsalmsPage() {
  const [phase, setPhase] = useState<"hold" | "fade" | "gone">("hold");
  useEffect(() => {
    const a = window.setTimeout(() => setPhase("fade"), SPLASH_HOLD_MS);
    const b = window.setTimeout(() => setPhase("gone"), SPLASH_HOLD_MS + SPLASH_FADE_MS);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
  }, []);
  return (
    <>
      <PsalmsPageInner />
      {phase !== "gone" && (
        <div aria-hidden style={{ position: "fixed", inset: 0, zIndex: 9000, opacity: phase === "fade" ? 0 : 1, transition: `opacity ${SPLASH_FADE_MS}ms ease`, pointerEvents: phase === "fade" ? "none" : "auto" }}>
          <RouteFallback />
        </div>
      )}
    </>
  );
}

function PsalmsPageInner() {
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const params = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
  const office: "morning" | "evening" = params.get("office") === "evening" ? "evening" : "morning";
  // When Praying the Psalms IS this side's prayer, finishing hands off to the
  // office's closing flow (the reflection / newsletter "next thing").
  const isDailyPrayer = getSideLevel(office) === "psalms";
  const today = new Date().toLocaleDateString("en-CA");
  const sideLabel = office === "evening" ? "Evening Psalms" : "Morning Psalms";

  // Chooser state — the lectionary + format, seeded from URL / saved pref.
  const [cycle, setCycle] = useState<PsalmCycle>(() => {
    const c = params.get("cycle");
    return c === "office" || c === "monthly" ? c : getPsalmCycle();
  });
  const [format, setFormat] = useState<"screen" | "book" | "listen">(() => (params.get("book") === "1" ? "book" : "screen"));
  // Coming from the Daily Prayer chooser (?begin=1) the user already picked their
  // lectionary + format there, so skip the "before you begin" intro and drop
  // straight into the reading (or the physical-book guide). Only the home Psalms
  // card / a bare /psalms link still opens on the chooser.
  const skipIntro = params.get("begin") === "1";
  /**
   * SENT HERE BY THE PSALM QUIZ (owner, 2026-12-17: "If someone hasn't read
   * the Psalms yet for today and they do the Psalm quiz, it should be showing
   * the Psalms in a slideshow like it's morning Psalms").
   *
   * The quiz used to show its own plain scrolling page of the psalms. There is
   * no reason for a second renderer of the appointed psalms — this page IS the
   * morning Psalms slideshow — so the quiz hands the reading over here and
   * takes it back at the end. `?quiz=1` is only that round trip: it forces the
   * hand-back even for someone who has the psalm quiz switched off on this
   * side, because they are literally in the middle of the quiz.
   */
  const fromQuiz = params.get("quiz") === "1";
  // intro = the "before you begin" chooser; read = the verse slideshow; guide =
  // the physical-book page-number list.
  // The Phoebe welcome first; Configure opens the chooser (owner, 2026-12-16).
  const [configuring, setConfiguring] = useState(false);
  const [step, setStep] = useState<"intro" | "read" | "guide" | "circle">(
    skipIntro ? (params.get("book") === "1" ? "guide" : "read") : "intro",
  );

  const { data, isLoading } = useQuery<{ psalms: Psalm[] }>({
    queryKey: ["/api/psalms/today", cycle, office, today],
    // Saved as it is read, and served from the device when there is no
    // connection (lib/dayContentCache) — the psalter is a practice the
    // offline list promises.
    queryFn: async () => (await cachedDayGet<{ psalms: Psalm[] }>(`/api/psalms/today?cycle=${cycle}&office=${office}&date=${today}`)) ?? { psalms: [] },
    staleTime: 30 * 60_000,
  });

  // The psalm-audio "Listen" affordance was retired with the Listen-to-Scripture
  // feature (and its transcription automation), so the psalms page is read-only.

  // Own private prayer list, tacked on as the final slide — the same seat
  // the community intercessions would fold into the office. No examen-style
  // exclusion needed here: Psalms never doubles as another practice.
  const prayerListEnabled = usePrayerListEnabled();
  const activeIntentions = useActivePrayerIntentions();
  const slides = useMemo(() => {
    const base = buildSlides(data?.psalms ?? []);
    if (!prayerListEnabled || base.length === 0 || activeIntentions.length === 0) return base;
    return [...base, { kind: "prayer-list" as const, items: activeIntentions }];
  }, [data, activeIntentions, prayerListEnabled]);
  const total = slides.length;
  const [index, setIndex] = useState(0);
  // Finishing hands off to a DIFFERENT page (/prayer-mode's closing slide, or
  // /dashboard) — an instant route swap cuts from this screen's bright leaf
  // photo straight to the destination's flat starting background (its own
  // photo fades in separately), which read as a flash. Fade this screen OUT
  // first so the transition settles to a shared dark tone before the swap.
  const [leaving, setLeaving] = useState(false);
  // First-ever visit gets a one-card intro to what the Psalms ARE (what it is /
  // where it comes from / what to do), so a beginner isn't dropped into a
  // lectionary chooser unguided.
  const [introDismissed, setIntroDismissed] = useState(false);

  // Display prefs (text size + backdrop) — the same device-local officeDisplay
  // prefs as the office deck, changed live from the ⚙ sheet.
  const display = useOfficeDisplay();
  const [displayOpen, setDisplayOpen] = useState(false);
  // Match the browser toolbar / status bar to the backdrop (blue for Water, cream
  // for Paper) while the psalm deck is open; restore the app green on exit.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const prev = meta?.getAttribute("content") ?? "#102816";
    meta?.setAttribute("content", themeColorForBackdrop(display.backdrop));
    return () => { meta?.setAttribute("content", prev); };
  }, [display.backdrop]);

  // A still backdrop, picked once per backdrop choice — Leaves (default),
  // Planet (landscapes minus the animals), or none for Plain (solid green).
  const bgPhotoSet = (display.backdrop === "plain" || display.backdrop === "paper") ? [] : display.backdrop === "water" ? WATER_PHOTOS : display.backdrop === "planet" ? PLANET_PHOTOS : LEAF_PHOTOS;
  const leaf = useMemo(
    () => (bgPhotoSet.length > 0 ? bgPhotoSet[Math.floor(Math.random() * bgPhotoSet.length)]! : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [display.backdrop],
  );

  /**
   * WHO ELSE PRAYED THE PSALMS TODAY — fetched only once the deck is finished.
   *
   * `enabled` on the closing step, so nobody's community roster is queried
   * because they opened a psalm and changed their mind. The day sent is the
   * READER'S own local midnight to midnight, as UTC instants: everyone's clock
   * differs, and "today" on a slide someone is looking at right now can only
   * sensibly mean their today.
   *
   * Failure is silent by contract — the endpoint answers an empty circle
   * rather than an error, and the slide reads perfectly well with nobody in
   * it. A closing prayer is the last place to show an error toast.
   */
  const dayBounds = useMemo(() => {
    const from = new Date(); from.setHours(0, 0, 0, 0);
    const to = new Date(from); to.setDate(to.getDate() + 1);
    return { from: from.toISOString(), to: to.toISOString() };
  }, [today]);
  const { data: circle } = useQuery<{ people: Array<{ name: string; avatarUrl: string | null }>; count: number }>({
    queryKey: ["/api/me/psalms-circle", dayBounds.from],
    queryFn: () => apiRequest("GET", `/api/me/psalms-circle?from=${encodeURIComponent(dayBounds.from)}&to=${encodeURIComponent(dayBounds.to)}`),
    enabled: step === "circle",
    staleTime: 60_000,
  });

  // ── Resume — a phone call at Psalm 78 shouldn't restart the deck. ─────────
  // Same per-day progress-key pattern as the office slideshow: restore once
  // the slides exist, persist on every advance, clear on finish. Keyed by
  // side + day + lectionary so yesterday's place (or the other office's)
  // never bleeds in; stale keys from previous days are pruned on mount.
  const progressKey = `phoebe:psalms-progress:${office}:${today}:${cycle}`;
  const restoredRef = useRef(false);
  useEffect(() => {
    try {
      const stale: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("phoebe:psalms-progress:") && !k.includes(`:${today}:`)) stale.push(k);
      }
      for (const k of stale) localStorage.removeItem(k);
    } catch { /* private mode */ }
  }, [today]);
  useEffect(() => {
    if (restoredRef.current || step !== "read" || slides.length === 0) return;
    restoredRef.current = true;
    try {
      const n = parseInt(localStorage.getItem(progressKey) ?? "", 10);
      if (Number.isFinite(n) && n > 0 && n < slides.length) setIndex(n);
    } catch { /* private mode */ }
  }, [step, slides.length, progressKey]);
  useEffect(() => {
    if (step !== "read" || index <= 0) return;
    try { localStorage.setItem(progressKey, String(index)); } catch { /* private mode */ }
  }, [index, step, progressKey]);

  // Swipe left → next, right → prev — same thresholds as the office deck
  // (horizontal must dominate vertical so long-psalm scrolling isn't hijacked).
  const swipeXRef = useRef<number | null>(null);
  const swipeYRef = useRef<number | null>(null);
  const handleSwipeTouchStart = (e: React.TouchEvent) => {
    swipeXRef.current = e.touches[0].clientX;
    swipeYRef.current = e.touches[0].clientY;
  };
  const makeSwipeTouchEnd = (onNext: () => void, onPrev: () => void) => (e: React.TouchEvent) => {
    if (swipeXRef.current === null || swipeYRef.current === null) return;
    const dx = e.changedTouches[0].clientX - swipeXRef.current;
    const dy = e.changedTouches[0].clientY - swipeYRef.current;
    swipeXRef.current = null;
    swipeYRef.current = null;
    if (Math.abs(dy) > Math.abs(dx)) return; // primarily vertical — let scroll handle it
    if (Math.abs(dx) < 50) return;            // too small — ignore
    if (dx < 0) onNext();
    else onPrev();
  };

  const goHome = () => setLocation("/dashboard");
  // Finishing the psalms = the day's Praying-the-Psalms is kept (side-scoped).
  // Fade out FIRST, then swap routes — the destination's own fade-in picks up
  // from the same dark tone this settles to, so the handoff reads as one
  // continuous dim-then-lighten instead of a hard, flashing cut.
  /** Leave the psalms — the practice is already kept by then (see finish). */
  const depart = () => {
    setLeaving(true);
    window.setTimeout(() => {
      // /prayer-mode is gated (PrayerGate) — for everyone outside the pilot
      // this was a bounce to the dashboard, so go there directly.
      if (isDailyPrayer && hasPrayerSurface(user)) setLocation(`/prayer-mode?closingOnly=1&side=${office}`);
      else goHome();
    }, 240);
  };
  /**
   * The psalms are finished — keep the day, then show WHO ELSE PRAYED THEM.
   *
   * Owner: "it's like a glue — it's a dispersed monastic community, and we're
   * holding … we're spiritual guardians together, coming together to pray for
   * our community." So the practice doesn't end by vanishing to the home
   * screen; it ends on the others who prayed the same psalms today.
   *
   * The day is marked FIRST and unconditionally, before anything about the
   * circle is fetched or rendered — a closing slide must never be able to cost
   * someone their completion.
   */
  const finish = () => {
    markPsalmsPrayed(office);
    try { localStorage.removeItem(progressKey); } catch { /* private mode */ }
    // Back where the QUIZ sent them from, with the reading done. `read=1`,
    // not `from=practice`: the quiz's ✕ should still return to wherever it
    // was opened from, which was not the routine.
    if (fromQuiz) {
      setLeaving(true);
      window.setTimeout(() => setLocation(`/psalms-game?office=${office}&cycle=${cycle}&read=1`), 240);
      return;
    }
    // ENDS IN THE PSALM QUIZ when this side is set to (owner, 2026-12-16:
    // "shows the psalm for the morning and then does the quiz"). The day is
    // already kept above; the quiz is what comes next.
    if (getSidePsalmQuiz(office)) {
      setLeaving(true);
      window.setTimeout(() => setLocation(psalmQuizHref(office)), 240);
      return;
    }
    setStep("circle");
  };
  const beginFromIntro = () => {
    setPsalmCycle(cycle); // remember the chosen lectionary
    if (format === "book") setStep("guide");
    else { setIndex(0); setStep("read"); }
  };
  const advance = () => {
    if (index >= slides.length - 1) { finish(); return; }
    setIndex((i) => i + 1);
  };
  // Back from the first slide / the guide: normally returns to the chooser, but
  // when we skipped it (came from Daily Prayer) there's no chooser to return to,
  // so leave the way they came in.
  const backToChooser = () => {
    // Backing out of a quiz round trip returns to the quiz, not the home —
    // they never left it. No `read=1`, so it opens where it was.
    if (fromQuiz) { setLocation(`/psalms-game?office=${office}&cycle=${cycle}`); return; }
    if (skipIntro) goHome(); else setStep("intro");
  };
  const back = () => {
    if (index > 0) { setIndex((i) => i - 1); return; }
    backToChooser(); // at the first slide → back to the chooser (or out)
  };

  // Desktop: page the psalm slideshow with the left/right arrow keys (only while
  // reading — not on the intro/chooser/guide), skipped when the ⚙ sheet is open.
  useEffect(() => {
    if (step !== "read") return undefined;
    function onKey(e: KeyboardEvent) {
      if (displayOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = document.activeElement as HTMLElement | null;
      if (el && el.matches("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "ArrowRight") { e.preventDefault(); advance(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, index, slides, displayOpen]);

  const eyebrowLabel = office === "evening" ? "The Psalm Appointed For This Evening" : "The Psalm Appointed For This Morning";
  const sourceLabel = cycle === "monthly" ? "From the Monthly Psalter" : "From the Daily Office Lectionary";

  // ── First-run intro — teach the practice before the chooser. ─────────────
  if (!introDismissed && !hasSeenIntro("psalms")) {
    const dismiss = () => { markIntroSeen("psalms"); setIntroDismissed(true); };
    return <PracticeIntro intro="psalms" onBegin={dismiss} onSkip={dismiss} />;
  }

  // ── Loading / empty ──────────────────────────────────────────────────────
  // Loading looks exactly like the splash above it (the leaf + the day's
  // quote), so nothing changes on screen until the splash fades away.
  if (isLoading) return <RouteFallback />;
  if (slides.length === 0) {
    return (
      <div style={{ position: "fixed", inset: 0, background: BG, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 32, textAlign: "center" }}>
        <p style={{ color: WARM, fontFamily: FONT, fontSize: 16 }}>No psalms found for today. Try again shortly.</p>
        <button onClick={goHome} style={{ color: FAINT_GREEN, fontFamily: FONT, fontSize: 15, background: "none", border: "none", cursor: "pointer" }}>← Home</button>
      </div>
    );
  }

  // Shared chrome — landscape backdrop + header (Back · side label · close).
  // Leaf backdrop, matching the office — a little brighter than before (owner).
  const Backdrop = leaf ? (
    <>
      {/* THE OFFICE'S OWN WEIGHT, number for number (owner: "the backgrounds
          are not as dark", of the psalms beside Morning Prayer). This carried
          the picture at 0.8 with a 3px blur under a lighter wash, so the same
          leaf read pale here and deep there. The office shows it at 0.3, sharp,
          under a heavier gradient (bcp-daily-office: officeBgOpacity + the
          dark wash beneath the slides) — copied exactly, so a reader moving
          between the two sees one room. */}
      <img src={leaf} alt="" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: "calc(0.3 * var(--bg-photo, 1))", zIndex: -2 }} />
      <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, background: "linear-gradient(180deg, rgba(var(--ot-wash, 8,22,15),calc(0.62 * var(--bg-wash, 1))) 0%, rgba(var(--ot-wash, 8,22,15),calc(0.80 * var(--bg-wash, 1))) 52%, rgba(var(--ot-wash, 8,22,15),calc(0.90 * var(--bg-wash, 1))) 100%)" }} />
    </>
  ) : null;
  const header = (onBack: () => void) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "max(0.75rem, var(--safe-top)) 20px 4px", flexShrink: 0 }}>
      <button onClick={onBack} style={{ background: "none", border: "none", color: FAINT_GREEN, fontFamily: FONT, fontSize: 15, cursor: "pointer", padding: 6 }}>← Back</button>
      <span style={{ borderRadius: 999, border: "1px solid rgba(var(--ot-fern, 168,197,160),0.3)", color: SOFT_GREEN, fontFamily: FONT, fontSize: 14, fontWeight: 600, padding: "6px 16px" }}>{sideLabel}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button onClick={() => setDisplayOpen(true)} aria-label="Display settings" style={{ width: 34, height: 34, borderRadius: 999, border: "1px solid rgba(var(--ot-fern, 168,197,160),0.3)", background: "none", color: FAINT_GREEN, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><Settings2 size={15} /></button>
        <button onClick={goHome} aria-label="Close" style={{ width: 34, height: 34, borderRadius: 999, border: "1px solid rgba(var(--ot-fern, 168,197,160),0.3)", background: "none", color: FAINT_GREEN, fontSize: 17, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
      </span>
    </div>
  );

  // ── Intro chooser — same pill UI as the office "before you begin" ─────────
  if (step === "intro" && !configuring) {
    /**
     * PHOEBE SAYS WHAT IS AHEAD (owner, 2026-12-16: "Morning Psalms also gets
     * that Phoebe figure first … and then if they want to hit configure, go to
     * that traditional start"). The office's welcome slide, for the psalms:
     * Continue begins with the saved lectionary and format; Configure opens
     * the old chooser below.
     */
    const names = (data?.psalms ?? []).map((p) => `Psalm ${refLabel(p)}`);
    const list = names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    const how = format === "book" ? ", in your own prayer book" : ", one slide at a time";
    const quiz = getSidePsalmQuiz(office) ? ", then the psalm quiz" : "";
    const line = `You'll be guided through today's psalms${how}${quiz}.${list ? ` Today's ${names.length === 1 ? "psalm is" : "psalms are"} ${list}.` : ""}`;
    const pill = (primary: boolean): React.CSSProperties => ({
      flex: 1,
      background: primary ? "rgba(var(--ot-green, 46,107,64),0.78)" : "rgba(var(--ot-deep, 9,26,16), 0.297)",
      backdropFilter: "blur(11.34px)", WebkitBackdropFilter: "blur(11.34px)",
      border: primary ? "1px solid rgba(110,180,130,0.55)" : "1px solid rgba(var(--ot-fern, 168,197,160),0.45)",
      borderRadius: 999, color: WARM, fontFamily: FONT, fontSize: 15, fontWeight: 700, cursor: "pointer", padding: "14px 20px",
    });
    return (
      <div style={{ ...officeThemeStyle(display.backdrop, display.font), position: "fixed", inset: 0, background: BG, overflow: "hidden", isolation: "isolate", display: "flex", flexDirection: "column" }}>
        {Backdrop}
        <OfficeDisplaySheet open={displayOpen} onClose={() => setDisplayOpen(false)} />
        {header(goHome)}
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "8px 24px", gap: 18 }}>
          <h1 className="title-glow-breathe" style={{ fontFamily: FONT, fontSize: "clamp(40px, 8vw, 72px)", fontWeight: 700, letterSpacing: "-0.02em", color: WARM, margin: 0, lineHeight: 1.05, textAlign: "center" }}>{sideLabel}</h1>
          <div style={{ width: "100%", maxWidth: 480, textAlign: "left" }}>
            <PhoebeSays size="large">{line}</PhoebeSays>
          </div>
        </div>
        <div style={{ flexShrink: 0, padding: "10px 16px max(1rem, env(safe-area-inset-bottom))", display: "flex", justifyContent: "center" }}>
          <div style={{ width: "100%", maxWidth: 480, display: "flex", gap: 10 }}>
            <button type="button" onClick={() => setConfiguring(true)} style={pill(false)}>Configure</button>
            <button type="button" onClick={beginFromIntro} style={pill(true)}>Continue</button>
          </div>
        </div>
      </div>
    );
  }
  if (step === "intro") {
    const pill = (label: string, value: string, opts: Array<{ value: string; label: string }>, onChange: (v: string) => void) => (
      <div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", borderRadius: 14, padding: "15px 18px", background: "rgba(var(--ot-card2, 24,46,34),0.4)", backdropFilter: "blur(16px)", WebkitBackdropFilter: "blur(16px)", border: "1px solid rgba(var(--ot-fern, 168,197,160),0.3)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.06)" }}>
        <span style={{ color: WARM, fontFamily: FONT, fontSize: 15.5, fontWeight: 600 }}>{label}</span>
        <span style={{ color: SOFT_GREEN, fontFamily: FONT, fontSize: 14.5, display: "inline-flex", alignItems: "center", gap: 6 }}>
          {opts.find((o) => o.value === value)?.label}<span aria-hidden style={{ opacity: 0.7 }}>▾</span>
        </span>
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, appearance: "none", WebkitAppearance: "none", MozAppearance: "none", border: "none", outline: "none", cursor: "pointer", background: "transparent", color: WARM }}>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    );
    return (
      <div style={{ ...officeThemeStyle(display.backdrop, display.font), position: "fixed", inset: 0, background: BG, overflow: "hidden", isolation: "isolate", display: "flex", flexDirection: "column" }}>
        {Backdrop}
        <OfficeDisplaySheet open={displayOpen} onClose={() => setDisplayOpen(false)} />
        {header(goHome)}
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", padding: "8px 28px", gap: 16 }}>
          <p style={{ color: FAINT_GREEN, fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0, fontWeight: 600 }}>Before you begin</p>
          <h1 className="title-glow-breathe" style={{ fontFamily: FONT, fontSize: "clamp(40px, 8vw, 72px)", fontWeight: 700, letterSpacing: "-0.02em", color: WARM, margin: 0, lineHeight: 1.05 }}>{sideLabel}</h1>
          <p style={{ fontSize: 16, lineHeight: 1.6, fontFamily: FONT, color: "rgba(var(--ot-mist, 200,212,192),0.85)", margin: "0 0 8px" }}>The psalms appointed for today, from the Book of Common Prayer.</p>
          <div style={{ width: "100%", maxWidth: 380, display: "flex", flexDirection: "column", gap: 10 }}>
            {pill("Lectionary", cycle, [
              { value: "office", label: "Daily Office Lectionary" },
              { value: "monthly", label: "Monthly Psalter" },
            ], (v) => setCycle(v as PsalmCycle))}
            {pill("Format", format, [
              { value: "screen", label: "Digital" },
              { value: "book", label: "Physical" },
            ], (v) => setFormat(v as "screen" | "book" | "listen"))}
          </div>
        </div>
        {/* THE FOOT OF THE INTRO, built like the office's own "Before you
            begin" page (owner, 2026-09-14: "the first slide of praying the
            psalms is inconsistent with other UI, especially the bottom bar").
            This was a ROW: Begin and the practice switcher side by side, the
            switcher wrapping to three lines. The office stacks them — one
            full-width frosted Begin (its exact style), the switcher centred
            beneath as a quiet pill, the way the office's chooser places it. */}
        <div style={{ flexShrink: 0, padding: "10px 28px max(1.25rem, env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
          <button
            onClick={beginFromIntro}
            style={{
              width: "100%", maxWidth: 380,
              background: "rgba(var(--ot-deep, 9,26,16), 0.297)", backdropFilter: "blur(11.34px)", WebkitBackdropFilter: "blur(11.34px)",
              border: "1px solid rgba(var(--ot-fern, 168,197,160),0.45)",
              borderRadius: 999, color: WARM, fontFamily: FONT, fontSize: 15, fontWeight: 600, letterSpacing: "0.02em",
              cursor: "pointer", padding: "14px 24px",
            }}
          >
            Begin
          </button>
          {/* A different practice, just for today (owner) — swaps this side's
              anchor for the day and walks into the chosen one. */}
          <PracticeSwitcher side={office} current="psalms" />
        </div>
      </div>
    );
  }

  // ── Physical-BCP guide — one card per psalm with its page number ─────────
  /**
   * THE CIRCLE — the others who prayed the psalms today.
   *
   * Owner: "for a group that is doing psalms as the two anchors … show the
   * pictures of the others in their group who prayed the psalms … it's like a
   * glue — a dispersed monastic community … spiritual guardians together."
   *
   * "Any level of that is praying the psalms" (owner) — so the server counts
   * any completed office or devotion, not only this practice. Someone who
   * prayed Morning Prayer in full has prayed the appointed psalms; they belong
   * in this circle and would be a strange person to leave out of it.
   *
   * SELF-EFFACING. Nobody praying alone should be shown an empty room and told
   * it was empty: with no one else yet, it says the psalms are being kept and
   * says nothing about company. The request failing lands in the same place,
   * which is why the endpoint answers an empty circle rather than an error.
   */
  if (step === "circle") {
    const others = circle?.people ?? [];
    return (
      <div style={{ ...officeThemeStyle(display.backdrop, display.font), position: "fixed", inset: 0, background: BG, overflow: "hidden", isolation: "isolate", display: "flex", flexDirection: "column" }}>
        <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: 999, background: CLOSING_BG, opacity: leaving ? 1 : 0, transition: "opacity 240ms ease", pointerEvents: "none" }} />
        {Backdrop}
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "20px 24px max(1.5rem, env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <p style={{ color: FAINT_GREEN, fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", margin: "0 0 10px", fontWeight: 600 }}>
            {others.length > 0 ? "Prayed with you today" : "The psalms are kept"}
          </p>
          <h1 style={{ fontFamily: FONT, fontSize: "clamp(26px, 6vw, 36px)", fontWeight: 700, letterSpacing: "-0.02em", color: WARM, margin: "0 0 14px", textAlign: "center", maxWidth: 460, lineHeight: 1.2 }}>
            {others.length > 0
              ? "You are not praying these alone"
              : "You have prayed today's psalms"}
          </h1>

          {others.length > 0 && (
            <>
              {/* The faces. A wrapped row rather than a list — this is a
                  company standing together, not a leaderboard, so nothing is
                  ranked, numbered, or timestamped. */}
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 14, maxWidth: 420, margin: "8px 0 18px" }}>
                {others.map((p, i) => (
                  <div key={`${p.name}-${i}`} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, width: 72 }}>
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        style={{ width: 52, height: 52, borderRadius: 999, objectFit: "cover", border: "1px solid rgba(var(--ot-fern, 168,197,160),0.45)" }}
                      />
                    ) : (
                      <span
                        aria-hidden
                        style={{ width: 52, height: 52, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(var(--ot-green, 46,107,64),0.35)", border: "1px solid rgba(var(--ot-fern, 168,197,160),0.35)", color: WARM, fontFamily: FONT, fontSize: 19, fontWeight: 700 }}
                      >
                        {(p.name || "\u00b7").slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span style={{ color: SOFT_GREEN, fontFamily: FONT, fontSize: 11.5, textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>
                      {p.name}
                    </span>
                  </div>
                ))}
              </div>
              <p style={{ color: SOFT_GREEN, fontFamily: SERIF, fontStyle: "italic", fontSize: 16, lineHeight: 1.6, textAlign: "center", maxWidth: 420, margin: 0 }}>
                {others.length === 1
                  ? "One of your community prayed the psalms today. A dispersed house, keeping one office."
                  : `${others.length} of your community prayed the psalms today. A dispersed house, keeping one office.`}
              </p>
            </>
          )}

          {others.length === 0 && (
            /* Praying alone is not a lesser thing and is never reported as
               one: no empty room, no "nobody else yet", nothing about who
               didn't. Just the psalms, kept. */
            <p style={{ color: SOFT_GREEN, fontFamily: SERIF, fontStyle: "italic", fontSize: 16, lineHeight: 1.6, textAlign: "center", maxWidth: 420, margin: 0 }}>
              Prayed in company with the whole Church, whoever else is keeping them now.
            </p>
          )}

          <button
            onClick={depart}
            style={{ marginTop: 28, background: "rgba(var(--ot-green, 46,107,64),0.6)", border: "1px solid rgba(var(--ot-fern, 168,197,160),0.4)", color: WARM, borderRadius: 999, padding: "12px 34px", fontSize: 15, fontWeight: 600, fontFamily: FONT, cursor: "pointer" }}
          >
            Amen
          </button>
        </div>
      </div>
    );
  }

  if (step === "guide") {
    const psalms = data?.psalms ?? [];
    return (
      <div style={{ ...officeThemeStyle(display.backdrop, display.font), position: "fixed", inset: 0, background: BG, overflow: "hidden", isolation: "isolate", display: "flex", flexDirection: "column" }}>
        <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: 999, background: CLOSING_BG, opacity: leaving ? 1 : 0, transition: "opacity 240ms ease", pointerEvents: "none" }} />
        {Backdrop}
        <OfficeDisplaySheet open={displayOpen} onClose={() => setDisplayOpen(false)} />
        {header(backToChooser)}
        <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "20px 24px max(1.5rem, env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", alignItems: "center" }}>
          <p style={{ color: FAINT_GREEN, fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", margin: "8px 0 4px", fontWeight: 600 }}>{eyebrowLabel}</p>
          <h1 style={{ fontFamily: FONT, fontSize: "clamp(30px, 7vw, 44px)", fontWeight: 700, letterSpacing: "-0.02em", color: WARM, margin: "0 0 6px", textAlign: "center" }}>{sideLabel}</h1>
          <p style={{ fontSize: 14.5, fontFamily: FONT, color: SOFT_GREEN, margin: "0 0 22px", textAlign: "center" }}>Find them in your Book of Common Prayer.</p>
          <div style={{ width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 12 }}>
            {psalms.map((p) => (
              <div key={p.number + "-" + p.raw} style={{ display: "flex", alignItems: "center", gap: 14, borderRadius: 16, padding: "16px 18px", background: "rgba(var(--ot-card, 22,46,32),0.45)", backdropFilter: "blur(11px)", WebkitBackdropFilter: "blur(11px)", border: "1px solid rgba(var(--ot-fern, 168,197,160),0.22)" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, color: WARM, fontFamily: FONT, fontSize: 18, fontWeight: 700 }}>Psalm {refLabel(p)}</p>
                  {p.title && <p style={{ margin: "2px 0 0", color: "rgba(var(--ot-mist, 200,212,192),0.6)", fontFamily: SERIF, fontStyle: "italic", fontSize: 14 }}>{p.title}</p>}
                </div>
                <span style={{ flexShrink: 0, color: PAGE_REF, fontFamily: FONT, fontSize: 13, fontWeight: 600, letterSpacing: "0.04em" }}>{p.bcpRef || ""}</span>
              </div>
            ))}
          </div>
          <button onClick={finish} style={{ marginTop: 26, background: "rgba(var(--ot-green, 46,107,64),0.6)", border: "1px solid rgba(var(--ot-fern, 168,197,160),0.4)", color: WARM, borderRadius: 999, padding: "12px 30px", fontSize: 15, fontWeight: 600, fontFamily: FONT, cursor: "pointer" }}>
            I've prayed them<CtaArrow />
          </button>
        </div>
      </div>
    );
  }

  // ── Read — the verse slideshow ───────────────────────────────────────────
  const slide = slides[index];
  const atEnd = index >= slides.length - 1;
  return (
    <div style={{ ...officeThemeStyle(display.backdrop, display.font), position: "fixed", inset: 0, background: BG, overflow: "hidden", isolation: "isolate", display: "flex", flexDirection: "column", userSelect: "none", WebkitUserSelect: "none" }}>
      <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: 999, background: CLOSING_BG, opacity: leaving ? 1 : 0, transition: "opacity 240ms ease", pointerEvents: "none" }} />
      {Backdrop}
      <OfficeDisplaySheet open={displayOpen} onClose={() => setDisplayOpen(false)} />
      {header(back)}

      {/* Slide body — tap the right half to advance, left half to go back.
          Horizontal padding (20px) matches the office's own slide column
          (`px-5`) so the two surfaces read at the same width. */}
      <div
        onClick={(e) => { const w = (e.currentTarget as HTMLElement).clientWidth; if (e.clientX > w / 2) advance(); else back(); }}
        onTouchStart={handleSwipeTouchStart}
        onTouchEnd={makeSwipeTouchEnd(advance, back)}
        style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", padding: "8px 20px 0", cursor: "pointer", WebkitOverflowScrolling: "touch" }}
      >
        {/* Text size (A− / A+): zoom + width compensation on the slide content
            only — the tap container above stays unzoomed so its left/right
            halves keep measuring correctly. */}
        <div style={{ width: "100%", margin: "0 auto", flex: 1, display: "flex", flexDirection: "column", ...fontScaleWrapStyle(display.fontScale, 600) }}>
        {slide?.kind === "title" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 16 }}>
            <p style={{ color: FAINT_GREEN, fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0, fontWeight: 600 }}>{eyebrowLabel}</p>
            <h1 style={{ fontFamily: FONT, fontSize: "clamp(48px, 9vw, 88px)", fontWeight: 700, letterSpacing: "-0.02em", color: WARM, margin: 0, lineHeight: 1.0 }}>{slide.headline}</h1>
            <p style={{ fontSize: 19, fontFamily: FONT, color: SOFT_GREEN, margin: 0 }}>{sourceLabel}</p>
            {slide.bcpRef && <p style={{ marginTop: 18, fontSize: 12.5, letterSpacing: "0.12em", textTransform: "uppercase", color: PAGE_REF, fontFamily: FONT }}>{slide.bcpRef}</p>}
          </div>
        )}

        {slide?.kind === "verses" && (
          // Width, gutter, and typography match the office's own psalm-verse
          // slide (bcp-daily-office.tsx) exactly — same maxWidth, verse-number
          // gutter, and PointedLine hemistich treatment (the second half of a
          // pointed verse indents, and a trailing " *" never orphans).
          <div style={{ maxWidth: 600, width: "100%", margin: "0 auto", paddingTop: 18 }}>
            <p style={{ color: FAINT_GREEN, fontSize: 10.5, letterSpacing: "0.18em", textTransform: "uppercase", margin: "0 0 22px", fontWeight: 600 }}>
              {slide.eyebrow.replace(/^PSALM\b/i, "PSALM")}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {slide.verses.map((v, i) => (
                <div key={i} style={{ display: "flex", gap: 7 }}>
                  <span style={{ flex: "0 0 auto", minWidth: 16, textAlign: "left", color: "rgba(var(--ot-sage, 143,175,150),0.45)", fontFamily: FONT, fontSize: 13, lineHeight: 1.6, paddingTop: 2 }}>{v.num}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {v.lines.map((ln, j) => (
                      <PointedLine
                        key={j}
                        text={ln.text}
                        style={{ margin: 0, color: WARM, fontFamily: FONT, fontSize: 19, lineHeight: 1.6, paddingLeft: ln.indented ? 16 : 0, whiteSpace: "pre-wrap" }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {slide.bcpRef && <p style={{ marginTop: 14, fontSize: 11.5, letterSpacing: "0.12em", textTransform: "uppercase", color: PAGE_REF, fontFamily: FONT }}>{slide.bcpRef}</p>}
          </div>
        )}

        {slide?.kind === "gloria" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 18, maxWidth: 560, margin: "0 auto" }}>
            <p style={{ color: FAINT_GREEN, fontSize: 10.5, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0, fontWeight: 600 }}>Doxology</p>
            <p style={{ color: WARM, fontFamily: SERIF, fontStyle: "italic", fontSize: 22, lineHeight: 1.6, margin: 0 }}>{GLORIA_PATRI}</p>
          </div>
        )}

        {slide?.kind === "prayer-list" && (
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", gap: 18, maxWidth: 480, margin: "0 auto" }}>
            <p style={{ color: FAINT_GREEN, fontSize: 10.5, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0, fontWeight: 600 }}>Your Prayer List</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxHeight: "44dvh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
              {slide.items.map((it, i) => (
                <div key={i} style={{ padding: "14px 18px", borderRadius: 16, border: "1px solid rgba(var(--ot-fern, 168,197,160),0.22)", background: "rgba(var(--ot-card, 22,46,32),0.35)", textAlign: "left" }}>
                  <p style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 17, lineHeight: 1.4, color: WARM, margin: 0 }}>{it.headline}</p>
                  {it.subline && <p style={{ fontFamily: FONT, fontSize: 12.5, color: FAINT_GREEN, margin: "4px 0 0" }}>{it.subline}</p>}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setLocation("/intentions"); }}
              style={{ background: "none", border: "none", color: FAINT_GREEN, fontFamily: FONT, fontSize: 13, cursor: "pointer", padding: 0 }}
            >
              Add to your list
            </button>
          </div>
        )}
        </div>
        {/* Clearance for the floating pill — a SPACER, never padding-bottom:
            iOS drops a flex-column scroller's bottom padding once a child
            overflows, and the last verses would sit behind the pill. */}
        <div aria-hidden style={{ flexShrink: 0, height: "calc(env(safe-area-inset-bottom) + 96px)" }} />
      </div>

      {/* THE DECK'S OWN PILL (owner: "the bottom bar is different… it should
          be the same"). This was a footer of its own making — in the flow, its
          own colours, "PSALM 1 / 2" where every other deck says "N of M ·
          SECTION". DeckNavPill is the shared chrome the office, Lectio and
          Visio all wear: floating, blurred, Back · counter · Next. */}
      <DeckNavPill
        label={`${index + 1} of ${total} · Psalms`}
        intro={false}
        back={{ onClick: back }}
        primary={{ label: atEnd ? "Done" : "Next", onClick: advance }}
      />
    </div>
  );
}
