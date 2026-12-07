import { useEffect, useMemo, type CSSProperties } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useRhythmState } from "@/hooks/useRhythmState";
import { AnimatedBackground, lightenable } from "@/components/AnimatedBackground";
import { pickWideBackground } from "@/lib/wideBackgrounds";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { triggerSubmitFeedback } from "@/lib/amenFeedback";
import { enqueueWrite } from "@/lib/writeOutbox";
import { WeeklyPlanDeck } from "@/components/WeeklyPlanDeck";
import { PlanPsalmBlock, parsePlanBody } from "@/components/PlanPsalm";
import { READING_PLANS_ENABLED } from "@/lib/readingPlanFlag";
import { planByline, planDayLabel, planLocalDay } from "@/lib/plans";

// ── Reading plan — TODAY's day ──────────────────────────────────────────────
//
// One day of an authored daily reading plan. Which day is NOT the date: it is
// however far this person has got, and it moves on only when they mark the
// day complete (see the server's routes/plans.ts). Somebody who starts a
// 14-day plan and reads it nine times over three weeks is on day 10.
//
// Two presentations, chosen per plan:
//
//   deck — the default for a reading plan. The day's typed slides play as a
//          full-screen Imprint-style slideshow in the office's own chrome
//          (WeeklyPlanDeck: tap/swipe/keyboard, "X of Y", the ⚙ display
//          prefs, and an Amen on the last slide that SEALS the day). The
//          player is the one the leader-authored weekly decks use, so a
//          slide reads the same wherever it appears.
//   page — the novena's one-scroll reflection, for a plan whose day is prose
//          rather than slides. Same shape as pages/novena.tsx.
//
// ENTRANCE FADES IN PLACE — no rise (reference_page_rise_end_snap).

const FONT = "'Space Grotesk', sans-serif";
const BG = "#0C1F12";
const WARM = "#F0EDE6";
const WARM_TEXT = "rgba(240,237,230,0.92)";
const FAINT_GREEN = "rgba(143,175,150,0.65)";
const ACCENT = "rgba(143,175,150,0.5)";
const EYEBROW = "rgba(143,175,150,0.75)";
const PILL: CSSProperties = {
  background: "rgba(9,26,16,0.42)",
  backdropFilter: "blur(11px)",
  WebkitBackdropFilter: "blur(11px)",
  border: `1px solid ${ACCENT}`,
  color: WARM,
  fontFamily: FONT,
  fontSize: 16,
  fontWeight: 700,
  cursor: "pointer",
};

export default function ReadingPlanPage() {
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const { readingPlan, readingPlanDone } = useRhythmState();
  const backdropPhoto = useMemo(
    () => pickWideBackground() ?? (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null),
    [],
  );

  // Off behind the flag: bounce rather than render a half-wired page. In an
  // effect, not as an early return before the hooks above — returning early
  // past a hook is how the blank-screen class of bug starts
  // (reference_blank_screen_bug_class).
  useEffect(() => {
    if (!READING_PLANS_ENABLED) setLocation("/dashboard");
  }, [setLocation]);

  const planId = readingPlan?.planId ?? null;

  const complete = useMutation({
    mutationFn: () => apiRequest("POST", `/api/me/plans/${planId}/complete`, { localDate: planLocalDay() }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/me/plans"] });
      try { triggerSubmitFeedback(); } catch { /* non-fatal */ }
      setLocation("/dashboard");
    },
    // A COMPLETED DAY IS NEVER DROPPED ON THE FLOOR.
    //
    // This is the one write in the app whose position cannot be recomputed:
    // the plan's day advances on completion and nothing else, so a POST that
    // fails is a day of reading that silently never happened. It waits in the
    // write outbox instead and goes out with the connection, deduped on the
    // plan and the date so a second tap queues nothing new. Same contract as
    // every other activity write (reference_offline_sync_outboxes); the novena
    // path it was copied from never had it, and never shipped on.
    onError: () => {
      const day = planLocalDay();
      enqueueWrite(`plan:${planId}:${day}`, "POST", `/api/me/plans/${planId}/complete`, { localDate: day });
      try { triggerSubmitFeedback(); } catch { /* non-fatal */ }
      setLocation("/dashboard");
    },
  });

  const stop = useMutation({
    mutationFn: () => apiRequest("POST", `/api/me/plans/${planId}/stop`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/me/plans"] });
      setLocation("/reading-plans");
    },
  });

  const blocks = useMemo(() => parsePlanBody(readingPlan?.day?.body ?? ""), [readingPlan?.day?.body]);

  if (!READING_PLANS_ENABLED) return null;

  if (!readingPlan) {
    return (
      <div style={{ minHeight: "var(--app-dvh)", background: lightenable(BG), color: WARM, fontFamily: FONT }} className="flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p style={{ color: EYEBROW }}>No reading plan in progress.</p>
        <button
          onClick={() => setLocation("/reading-plans")}
          className="px-5 py-2.5 rounded-full text-sm font-semibold"
          style={{ background: "#2D5E3F", color: WARM }}
        >
          Browse reading plans
        </button>
      </div>
    );
  }

  const day = readingPlan.day;
  const dayLabel = planDayLabel(readingPlan.displayDayNumber, readingPlan.dayCount);
  const dayTitle = day?.title ?? `Day ${readingPlan.displayDayNumber}`;

  // THE DECK. The plan's title is the eyebrow and the day's title is the
  // headline, which is the right way round: the deck's title slide should say
  // which plan this is and where you are in it, not repeat the day's heading.
  //
  // A deck day with no slides falls through to the page below rather than
  // playing an empty deck — the admin route refuses to publish a deck plan
  // with an empty day, but a plan whose presentation was switched to "deck"
  // after it was written could still arrive here with prose and nothing else.
  if (readingPlan.presentation === "deck" && day?.slides && day.slides.length > 0) {
    return (
      <WeeklyPlanDeck
        title={dayTitle}
        groupName={`${readingPlan.title} · ${dayLabel}`}
        slides={day.slides}
        // The last slide's pill. Already prayed today? Then the Amen has
        // nothing to seal — it just closes, so a re-read can't double-log
        // (the server is idempotent per local day too, but a pill that
        // claims to mark something already marked is its own small lie).
        amenLabel={readingPlanDone ? "Done" : "Amen"}
        onAmen={() => { if (readingPlanDone) setLocation("/dashboard"); else complete.mutate(); }}
        onClose={() => setLocation("/dashboard")}
      />
    );
  }

  const byline = planByline(readingPlan);

  return (
    <div className="relative" style={{ minHeight: "var(--app-dvh)", background: lightenable(BG), color: WARM, fontFamily: FONT, isolation: "isolate" }}>
      {backdropPhoto ? (
        <>
          <motion.img
            src={backdropPhoto}
            alt=""
            aria-hidden
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.22 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            style={{ position: "absolute", inset: 0, width: "100%", height: "100%", filter: "brightness(var(--bg-photo, 1))", objectFit: "cover", zIndex: -1 }}
          />
          <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, background: "linear-gradient(180deg, rgba(8,22,15,calc(0.62 * var(--bg-wash, 1))) 0%, rgba(8,22,15,calc(0.80 * var(--bg-wash, 1))) 52%, rgba(8,22,15,calc(0.90 * var(--bg-wash, 1))) 100%)" }} />
        </>
      ) : (
        <AnimatedBackground base={BG} variant="subtle" />
      )}

      <div
        style={{
          position: "relative", zIndex: 1, maxWidth: 600, margin: "0 auto", boxSizing: "border-box",
          padding: "max(1.25rem, calc(var(--safe-top) + 0.5rem)) 22px calc(env(safe-area-inset-bottom, 0px) + 40px)",
        }}
      >
        <header className="flex items-center justify-between" style={{ marginBottom: 22 }}>
          <button
            type="button"
            onClick={() => setLocation("/dashboard")}
            style={{ color: EYEBROW, background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: FONT, fontSize: 13 }}
          >
            Back
          </button>
        </header>

        <motion.main initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.45, ease: "easeOut" }}>
          <p style={{ color: EYEBROW, fontFamily: FONT, fontSize: 12, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase", margin: "0 0 6px", lineHeight: 1.5 }}>
            {readingPlan.title}{byline ? ` — ${byline}` : ""}
          </p>
          <p style={{ color: EYEBROW, fontFamily: FONT, fontSize: 12, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase", margin: "0 0 14px" }}>
            {dayLabel}
          </p>
          <h1 style={{ color: WARM, fontFamily: FONT, fontWeight: 700, fontSize: "clamp(22px, 5.6vw, 30px)", lineHeight: 1.2, letterSpacing: "-0.01em", margin: "0 0 26px" }}>
            {dayTitle}
          </h1>

          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            {blocks.map((b, i) => (
              b.kind === "psalm" ? (
                <PlanPsalmBlock key={i} psalmNumber={b.number} content={b.content} eyebrowColor={FAINT_GREEN} textColor={WARM_TEXT} />
              ) : (
                <p key={i} style={{ color: WARM_TEXT, margin: 0, fontFamily: FONT, fontSize: "clamp(16px, 4.4vw, 18px)", lineHeight: 1.65, whiteSpace: "pre-line" }}>
                  {b.text}
                </p>
              )
            ))}
          </div>

          {/* The end of the page IS the closing — the day is marked kept here
              rather than on a slide of its own. */}
          <div className="flex flex-col items-center" style={{ marginTop: 38, gap: 16 }}>
            {readingPlanDone ? (
              <>
                <p style={{ color: FAINT_GREEN, fontFamily: FONT, fontSize: 13.5, textAlign: "center", margin: 0, lineHeight: 1.55 }}>
                  {dayLabel} is read. Come back tomorrow for the next one.
                </p>
                <button type="button" onClick={() => setLocation("/dashboard")} className="rounded-full py-3 px-12 transition-opacity hover:opacity-90 active:scale-[0.99]" style={PILL}>
                  Done
                </button>
              </>
            ) : (
              <button type="button" onClick={() => complete.mutate()} disabled={complete.isPending} className="rounded-full py-3 px-10 transition-opacity hover:opacity-90 active:scale-[0.99] disabled:opacity-60" style={PILL}>
                {complete.isPending ? "Marking…" : "Amen — mark today complete"}
              </button>
            )}
            <button
              type="button"
              onClick={() => stop.mutate()}
              style={{ color: EYEBROW, background: "none", border: "none", padding: 4, cursor: "pointer", fontFamily: FONT, fontSize: 12, opacity: 0.75 }}
            >
              Stop this plan
            </button>
          </div>
        </motion.main>
      </div>
    </div>
  );
}
