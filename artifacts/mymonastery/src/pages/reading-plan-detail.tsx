import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useLocation, useParams } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { useRhythmState } from "@/hooks/useRhythmState";
import { AnimatedBackground, lightenable } from "@/components/AnimatedBackground";
import { pickWideBackground } from "@/lib/wideBackgrounds";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { READING_PLANS_ENABLED } from "@/lib/readingPlanFlag";
import { planByline, planDayLabel, type PlanSummary } from "@/lib/plans";

// Reading-plan detail — what the plan is, then Begin. One page, same shape as
// the novena preview (owner, 2026-09-23: "just have then be like a
// relfection"), because starting a plan is a commitment and the thing being
// committed to should be readable in one scroll first.
//
// Begin moves to the replace-vs-addition question, addition first, which stays
// a step of its own because it IS a question rather than something to read.

const FONT = "'Space Grotesk', sans-serif";
const BG = "#0C1F12";
const WARM = "#F0EDE6";
const EYEBROW = "rgba(143,175,150,0.75)";
const SAGE = "#8FAF96";
const ACCENT = "rgba(143,175,150,0.5)";
const FAINT = "rgba(143,175,150,0.6)";
const CARD_BG = "rgba(9,26,16, 0.4)";
const CARD_BORDER = "rgba(46,107,64,0.4)";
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

type Stage = "about" | "options" | "slot" | "added";

/** The server's error code for a failed start, read off ApiError.body — by
 *  CODE, never by matching the message text (reference_401_vocabulary: the
 *  status and the code are the contract, the prose is not). */
function startErrorMessage(err: unknown, planTitle: string): string {
  const code = err instanceof ApiError && err.body && typeof err.body === "object"
    ? (err.body as { error?: unknown }).error
    : null;
  switch (code) {
    case "slot_taken":
      return "Something else is already standing in for that side of the day. Add this alongside your routine instead, or stop the other one first.";
    case "no_days":
      return `${planTitle} doesn't have its days written yet.`;
    case "archived":
      return `${planTitle} isn't available anymore.`;
    case "active_exists":
      return "You're already in the middle of a reading plan.";
    default:
      return "Something went wrong adding this — try again in a moment.";
  }
}

export default function ReadingPlanDetailPage() {
  const params = useParams<{ id: string }>();
  const planId = Number(params.id);
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const { readingPlan: activePlan, morningActive, eveningActive, ready: rhythmReady } = useRhythmState();
  const backdropPhoto = useMemo(
    () => pickWideBackground() ?? (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null),
    [],
  );

  useEffect(() => {
    if (!READING_PLANS_ENABLED) setLocation("/dashboard");
  }, [setLocation]);

  const { data, isLoading } = useQuery<{ plans: PlanSummary[] }>({
    queryKey: ["/api/plans", "reading_plan"],
    queryFn: () => apiRequest("GET", "/api/plans?kind=reading_plan"),
    enabled: READING_PLANS_ENABLED,
  });
  const plan = (data?.plans ?? []).find((p) => p.id === planId) ?? null;
  const isCurrent = activePlan?.planId === planId;
  const otherActive = activePlan && !isCurrent;
  const bothSidesOn = morningActive && eveningActive;

  const [stage, setStage] = useState<Stage>("about");
  const [redirectChecked, setRedirectChecked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const start = useMutation({
    mutationFn: (replacesSlot: "morning" | "evening" | null) =>
      apiRequest("POST", `/api/plans/${planId}/start`, { confirmSwitch: true, replacesSlot }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/me/plans"] });
      qc.invalidateQueries({ queryKey: ["/api/plans"] });
      setErrorMsg(null);
      setStage("added");
    },
    onError: (err) => { setErrorMsg(startErrorMessage(err, plan?.title ?? "This plan")); },
  });

  // Opening the plan that is ALREADY in your routine goes straight to today's
  // reading — there is no point re-reading its own about page.
  //
  // MUST wait on rhythmReady. activePlan comes from useRhythmState's own
  // (slower) query, so on the first render after the library data lands it is
  // still null and isCurrent is false; latching the check at that moment is
  // the novena bug this is copied from — the redirect never re-ran once the
  // real active plan arrived, so tapping the plan you are in the middle of
  // dropped you on its intro instead of the day.
  useEffect(() => {
    if (redirectChecked || !plan || !rhythmReady) return;
    setRedirectChecked(true);
    if (isCurrent) setLocation("/reading-plan");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, isCurrent, redirectChecked, rhythmReady]);

  if (!READING_PLANS_ENABLED) return null;

  if (!plan) {
    return (
      <div style={{ minHeight: "var(--app-dvh)", background: lightenable(BG), color: WARM, fontFamily: FONT }} className="flex flex-col items-center justify-center gap-4 px-6 text-center">
        {isLoading ? (
          <p style={{ color: EYEBROW }}>Loading…</p>
        ) : (
          <>
            <p style={{ color: EYEBROW, fontSize: 13 }}>This reading plan isn't available anymore.</p>
            <button type="button" onClick={() => setLocation("/reading-plans")} style={{ color: SAGE, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontSize: 13, textDecoration: "underline" }}>
              Back to the library
            </button>
          </>
        )}
      </div>
    );
  }

  const byline = planByline(plan);

  function begin() {
    if (isCurrent) { setLocation("/reading-plan"); return; }
    setStage("options");
  }
  function chooseReplace() {
    if (bothSidesOn) { setStage("slot"); return; }
    start.mutate(morningActive ? "morning" : eveningActive ? "evening" : null);
  }

  return (
    <div className="relative" style={{ minHeight: "var(--app-dvh)", background: lightenable(BG), color: WARM, fontFamily: FONT, isolation: "isolate", overflow: "hidden" }}>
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

      <header
        className="px-5 pb-2 flex items-center justify-between"
        style={{ position: "absolute", top: 0, left: 0, right: 0, zIndex: 2, paddingTop: "max(1.25rem, calc(var(--safe-top) + 0.5rem))" }}
      >
        <button
          type="button"
          onClick={() => (stage === "about" ? setLocation("/reading-plans") : setStage(stage === "slot" ? "options" : "about"))}
          style={{ color: EYEBROW, background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: FONT, fontSize: 13 }}
        >
          Back
        </button>
      </header>

      <main
        className={stage === "about" ? "flex flex-col px-6 w-full" : "flex flex-col items-center text-center px-6 w-full"}
        style={{
          maxWidth: 560, margin: "0 auto", minHeight: "var(--app-dvh)",
          justifyContent: stage === "about" ? "flex-start" : "center",
          paddingTop: stage === "about" ? "calc(var(--safe-top) + 60px)" : "clamp(24px, 6dvh, 72px)",
          paddingBottom: stage === "about"
            ? "calc(env(safe-area-inset-bottom, 0px) + 48px)"
            : "calc(env(safe-area-inset-bottom, 0px) + 168px)",
          position: "relative", zIndex: 1,
        }}
      >
        <AnimatePresence mode="wait">
          {stage === "about" && (
            <motion.div
              key="about"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              style={{ width: "100%", textAlign: "left" }}
            >
              <p style={{ color: EYEBROW, fontFamily: FONT, fontSize: 12, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase", marginBottom: 10 }}>
                {plan.dayCount}-Day Reading Plan{byline ? ` · ${byline}` : ""}
              </p>
              <h1 style={{ color: WARM, fontFamily: FONT, fontWeight: 700, fontSize: "clamp(24px, 6.2vw, 32px)", lineHeight: 1.2, letterSpacing: "-0.01em", margin: 0 }}>
                {plan.title}
              </h1>
              {isCurrent && activePlan && (
                <p style={{ color: SAGE, fontFamily: FONT, fontSize: 13, marginTop: 12 }}>
                  {planDayLabel(activePlan.currentDay, activePlan.dayCount)} · already in your routine
                </p>
              )}
              {!isCurrent && plan.lastCompletedAt && (
                <p style={{ color: SAGE, fontFamily: FONT, fontSize: 13, marginTop: 12 }}>
                  Last completed {new Date(plan.lastCompletedAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                </p>
              )}

              {/* Only the parts this plan actually has — nothing padded out. */}
              <div style={{ display: "flex", flexDirection: "column", gap: 26, marginTop: 30 }}>
                {([
                  ["About", plan.summary],
                  ["Background", plan.history],
                  ["Source", plan.sourceNote],
                ] as const).map(([label, text]) => text ? (
                  <section key={label}>
                    <p style={{ color: EYEBROW, fontFamily: FONT, fontSize: 12, fontWeight: 600, letterSpacing: "0.22em", textTransform: "uppercase", margin: "0 0 10px" }}>
                      {label}
                    </p>
                    <p style={{ color: "rgba(240,237,230,0.9)", margin: 0, fontFamily: FONT, fontSize: "clamp(15px, 4.2vw, 17px)", lineHeight: 1.6, whiteSpace: "pre-line" }}>
                      {text}
                    </p>
                  </section>
                ) : null)}
              </div>

              <div style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}`, borderRadius: 12, padding: "14px 16px", marginTop: 30 }}>
                <p style={{ color: "rgba(240,237,230,0.88)", margin: 0, fontFamily: FONT, fontSize: 13.5, lineHeight: 1.6 }}>
                  One day rides in your daily routine at a time. It only moves on when you mark that day read — never automatically by the calendar, so missing a day costs you nothing. You can stop at any point.
                </p>
              </div>

              <div className="flex justify-center" style={{ marginTop: 30 }}>
                <button type="button" onClick={begin} className="rounded-full py-3 px-12 transition-opacity hover:opacity-90 active:scale-[0.99]" style={PILL}>
                  {isCurrent ? "Today's reading" : "Begin"}
                </button>
              </div>
            </motion.div>
          )}

          {stage === "options" && (
            <motion.div
              key="options"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              style={{ maxWidth: 480, width: "100%" }}
            >
              {otherActive && (
                <div style={{ background: CARD_BG, border: `1px solid ${CARD_BORDER}`, borderRadius: 12, padding: "10px 14px", marginBottom: 18 }}>
                  <p style={{ fontSize: 12.5, color: SAGE, margin: 0, lineHeight: 1.5 }}>
                    This will stop <strong style={{ color: WARM }}>{activePlan!.title}</strong>, currently in your routine.
                  </p>
                </div>
              )}
              <p style={{ color: WARM, fontFamily: FONT, fontWeight: 700, fontSize: "clamp(18px, 4.6vw, 22px)", lineHeight: 1.3, marginBottom: 10 }}>
                Add this as another practice in your routine for the next {plan.dayCount} days?
              </p>
              <p style={{ fontSize: 13.5, color: SAGE, marginBottom: 24, lineHeight: 1.55 }}>
                It rides alongside your routine as its own card. If you'd rather it take over morning or evening prayer instead — what you normally pray there returns once the plan ends — choose that below.
              </p>
              {errorMsg && (
                <p style={{ color: "#E8A87C", fontSize: 12.5, marginBottom: 12, lineHeight: 1.5 }}>{errorMsg}</p>
              )}
              <div className="flex flex-col gap-2.5">
                <button type="button" onClick={() => start.mutate(null)} disabled={start.isPending}
                  className="rounded-full py-3 px-6 disabled:opacity-60"
                  style={{ background: "#2D5E3F", color: WARM, fontFamily: FONT, fontSize: 14.5, fontWeight: 700, border: "none", cursor: "pointer" }}>
                  {start.isPending ? "Adding…" : "Add to my routine"}
                </button>
                <button type="button" onClick={chooseReplace} disabled={start.isPending}
                  className="rounded-full py-3 px-6 disabled:opacity-60"
                  style={{ background: "transparent", color: WARM, fontFamily: FONT, fontSize: 14.5, fontWeight: 700, border: `1px solid ${SAGE}`, cursor: "pointer" }}>
                  Replace morning or evening prayer instead
                </button>
              </div>
            </motion.div>
          )}

          {stage === "slot" && (
            <motion.div
              key="slot"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              style={{ maxWidth: 480, width: "100%" }}
            >
              <p style={{ color: WARM, fontFamily: FONT, fontWeight: 700, fontSize: "clamp(18px, 4.6vw, 22px)", marginBottom: 20 }}>
                Which prayer should it replace?
              </p>
              {errorMsg && (
                <p style={{ color: "#E8A87C", fontSize: 12.5, marginBottom: 12, lineHeight: 1.5 }}>{errorMsg}</p>
              )}
              <div className="flex flex-col gap-2.5">
                {(["morning", "evening"] as const).map((slot) => (
                  <button key={slot} type="button" onClick={() => start.mutate(slot)} disabled={start.isPending}
                    className="rounded-full py-3 px-6 disabled:opacity-60"
                    style={{ background: "#2D5E3F", color: WARM, fontFamily: FONT, fontSize: 14.5, fontWeight: 700, border: "none", cursor: "pointer" }}>
                    {slot === "morning" ? "Morning prayer" : "Evening prayer"}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {stage === "added" && (
            <motion.div
              key="added"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.5, ease: "easeOut" }}
              style={{ maxWidth: 480, textAlign: "center" }}
            >
              <p style={{ fontSize: 40, marginBottom: 16 }} aria-hidden>✓</p>
              <h2 style={{ color: WARM, fontFamily: FONT, fontWeight: 700, fontSize: "clamp(20px, 5vw, 26px)", marginBottom: 10 }}>
                Added to your routine
              </h2>
              <p style={{ color: SAGE, fontFamily: FONT, fontSize: 14, lineHeight: 1.55 }}>
                {plan.title} now shows as a card on your home screen.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <div className="absolute left-0 right-0 flex flex-col items-center" style={{ bottom: "calc(env(safe-area-inset-bottom, 0px) + 22px)", zIndex: 2 }}>
        {stage === "options" && (
          <button type="button" onClick={() => setStage("about")} style={{ color: FAINT, background: "none", border: "none", cursor: "pointer", fontFamily: FONT, fontSize: 12.5 }}>
            Cancel
          </button>
        )}
        {stage === "added" && (
          <button type="button" onClick={() => setLocation("/dashboard")} className="rounded-full py-3 px-12 transition-opacity hover:opacity-90 active:scale-[0.99]" style={PILL}>
            Go to home
          </button>
        )}
      </div>
    </div>
  );
}
