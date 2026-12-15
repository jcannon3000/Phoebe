import { useEffect, useState } from "react";
import { getOfficeBackdrop, officeVeilBg } from "@/lib/officeDisplay";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Layout } from "@/components/layout";
import { OfficeViewer, type LiturgyMode } from "./bcp-daily-office";
import { isOnline } from "@/lib/offline";
import { CtaArrow } from "@/components/CtaArrow";

// ── Daily Devotions picker ──────────────────────────────────────────────────
//
// The 1979 BCP Daily Devotions for Individuals and Families (pp.
// 137–140) are the abbreviated forms of the offices intended for
// personal or family use. Phoebe surfaces two of the four — In the
// Morning and In the Early Evening — and reuses the Daily Office's
// slide viewer (OfficeViewer) for the actual liturgy. The picker UI
// mirrors bcp-daily-office.tsx's layout so the surface feels familiar
// next to the full Office.

export default function BcpDailyDevotionPage() {
  const { user, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  /**
   * READ ?mode= BEFORE THE FIRST PAINT (owner, 2026-12-15: "when i clicked
   * morning devotion it went to a menu it flashed then went to the morning
   * devotion title page"). It was read in an effect, so the first frame was
   * this page's old cards menu; now the devotion is there from the start.
   */
  const initialMode = (() => {
    try {
      const m = new URLSearchParams(window.location.search).get("mode");
      return m === "morning-devotion" || m === "early-evening-devotion" ? (m as LiturgyMode) : null;
    } catch { return null; }
  })();
  const [showMode, setShowMode] = useState<LiturgyMode | null>(initialMode);
  // True when the viewer was opened by an explicit pick — either a tap
  // on one of the cards below, or a deep link that carried ?picked=1
  // (the prayer chooser sets it). The viewer uses this to drop the
  // first-slide alternate-route pills: the user already chose, so
  // re-offering "Community Intercessions / Full Office" is noise.
  // A bare ?mode= deep link (e.g. the dashboard's direct "Pray" tap)
  // leaves this false so those routes still surface.
  const [cameFromPicker, setCameFromPicker] = useState(() => {
    try { return !!initialMode && new URLSearchParams(window.location.search).get("picked") === "1"; } catch { return false; }
  });

  useEffect(() => {
    /**
     * OFFLINE IS NOT SIGNED OUT (owner, 2026-09-06: "Morning Prayer is not
     * loading offline at all — it would load before").
     *
     * /api/auth/me cannot be answered without a connection, so the query
     * resolves to null and this gate read that as "no account" and sent the
     * person home — every saved office, psalm and prayer became unreachable
     * the moment they lost signal, which is the opposite of what the offline
     * layer is for. A failed ask is not an answer: while offline, stay put and
     * let the page paint from what is saved.
     */
    /**
     * NO SIGN-IN GATE HERE. GuestGate owns route permission (App.tsx), and it
     * ALLOWS this route for guests — the whole /bcp family is in
     * GUEST_ALLOWED_PREFIX, and the endpoints behind it answer without a
     * session (verified against production with no cookies: /office/morning,
     * /office/evening and /office/scripture all 200).
     *
     * This page-level redirect disagreed with that gate and won, because it
     * runs after it: a visitor with NO session at all — not the anonymous
     * device user, which is truthy here, but a genuinely session-less one —
     * reached the deck and was thrown back to the home screen. Owner,
     * 2026-09-08, on the last iOS build across two phones: "when you click
     * daily readings ... it just glitches and goes to home", logged out, while
     * logged in it worked. Signed in, `user` is truthy and this never fired,
     * which is exactly why it survived so long.
     *
     * It had already been narrowed once — `isOnline()` was bolted on when the
     * same gate made every saved office unreachable offline — which was the
     * warning that the gate itself was wrong, not its condition. Two gates for
     * one question is the drift this codebase keeps paying for; there is one
     * now, and it is GuestGate.
     */
  }, [user, isLoading, setLocation]);

  // Auto-resume the devotion viewer when /prayer-mode hands the
  // user back here with ?mode=morning-devotion|early-evening-devotion.
  // The URL is cleaned up inside the viewer once it reads its
  // ?slide=N param, so a later X-out + re-entry doesn't re-resume.
  useEffect(() => {
    const search = new URLSearchParams(window.location.search);
    const mode = search.get("mode");
    if (mode === "morning-devotion" || mode === "early-evening-devotion") {
      setShowMode(mode);
      if (search.get("picked") === "1") setCameFromPicker(true);
    } else {
      // No specific devotion to launch → the standalone "Daily Devotions"
      // landing is replaced by the Daily Office picker (the before-you-begin
      // builder). A bare /bcp/daily-devotions now sends you there.
      setLocation("/bcp/daily-office");
    }
  }, []);

  // Tapping a card IS picking from the options, so flag it.
  const pick = (m: LiturgyMode) => {
    setCameFromPicker(true);
    setShowMode(m);
  };

  /**
   * OFFLINE STILL RENDERS (owner, 2026-09-06: "there is no reason why those
   * should not at least have the BCP content"). The prayer book is bundled
   * with the app and the day's deck is saved ahead, so a page that cannot ask
   * /auth/me must still paint — blanking it made every office, psalm and
   * collect a white screen the moment the signal dropped.
   */
  /**
   * A LOGGED-OUT VISITOR IS NOT A LOADING STATE. `!user` held this page on a
   * blank screen forever for anyone without an account: /auth/me settles with
   * a null user, isLoading goes false, and the condition never clears. Owner:
   * "logged out users cant acess the practices."
   *
   * That this is safe is proved by the line's own offline branch, which has
   * always rendered with no user at all — the prayer book is bundled and the
   * endpoints behind it are public. Only the honest wait remains.
   */
  if (isOnline() && isLoading && !showMode) return null;

  if (showMode === "morning-devotion" || showMode === "early-evening-devotion") {
    return <OfficeViewer mode={showMode} cameFromPicker={cameFromPicker} onBack={() => { setShowMode(null); setLocation("/dashboard"); }} />;
  }

  // No devotion asked for: this page is on its way to the Daily Office picker
  // (above) or home (onBack). Its old cards menu never paints in between.
  if (!showMode) return <div style={{ minHeight: "var(--app-dvh)", background: officeVeilBg(getOfficeBackdrop()) }} />;

  // Highlight the time-appropriate card. Same threshold as the Daily
  // Office picker — anything before 14:00 reads as morning, anything
  // after as evening — so the two pages feel coherent.
  const hour = new Date().getHours();
  const isMorning = hour < 14;
  const isEvening = hour >= 14;

  return (
    <Layout>
      <div className="flex flex-col w-full max-w-2xl mx-auto pb-24">
        <div className="mb-6">
          <Link href="/bcp" className="text-sm mb-3 inline-block" style={{ color: "#8FAF96" }}>
            ← Book of Common Prayer
          </Link>
          <h1 className="text-2xl font-bold mb-1" style={{ color: "#F0EDE6", fontFamily: "'Space Grotesk', sans-serif" }}>
            Daily Devotions 🌿
          </h1>
          <p className="text-sm" style={{ color: "#8FAF96" }}>
            A short prayer at the beginning and close of the day
          </p>
        </div>

        <div className="space-y-3">
          {/* In the Morning */}
          <button
            onClick={() => pick("morning-devotion")}
            className="w-full text-left p-5 rounded-2xl transition-all hover:shadow-md active:scale-[0.99]"
            style={{
              background: isMorning ? "rgba(46,107,64,0.18)" : "rgba(46,107,64,0.08)",
              border: `1px solid ${isMorning ? "rgba(46,107,64,0.35)" : "rgba(46,107,64,0.18)"}`,
            }}
          >
            <div className="flex items-center gap-4">
              <span className="text-3xl">🌅</span>
              <div className="flex-1">
                <p className="font-semibold text-base" style={{ color: "#F0EDE6", fontFamily: "'Space Grotesk', sans-serif" }}>
                  In the Morning
                </p>
                <p className="text-sm mt-0.5" style={{ color: "#8FAF96" }}>
                  A short devotion · BCP p. 137
                </p>
                {isMorning && <p className="text-xs mt-1.5 font-medium" style={{ color: "#6FAF85" }}>Available now</p>}
              </div>
              <span className="text-sm" style={{ color: "#8FAF96" }}>→</span>
            </div>
          </button>

          {/* In the Early Evening */}
          <button
            onClick={() => pick("early-evening-devotion")}
            className="w-full text-left p-5 rounded-2xl transition-all hover:shadow-md active:scale-[0.99]"
            style={{
              background: isEvening ? "rgba(46,107,64,0.18)" : "rgba(46,107,64,0.08)",
              border: `1px solid ${isEvening ? "rgba(46,107,64,0.35)" : "rgba(46,107,64,0.18)"}`,
            }}
          >
            <div className="flex items-center gap-4">
              <span className="text-3xl">🌆</span>
              <div className="flex-1">
                <p className="font-semibold text-base" style={{ color: "#F0EDE6", fontFamily: "'Space Grotesk', sans-serif" }}>
                  In the Early Evening
                </p>
                <p className="text-sm mt-0.5" style={{ color: "#8FAF96" }}>
                  A short devotion · BCP p. 139
                </p>
                {isEvening && <p className="text-xs mt-1.5 font-medium" style={{ color: "#6FAF85" }}>Available now</p>}
              </div>
              <span className="text-sm" style={{ color: "#8FAF96" }}>→</span>
            </div>
          </button>
        </div>

        <div className="mt-8 rounded-xl px-5 py-4 text-center" style={{ background: "rgba(92,122,95,0.04)", border: "1px dashed rgba(46,107,64,0.2)" }}>
          <p className="text-xs" style={{ color: "rgba(143,175,150,0.5)" }}>
            Want the full liturgy?
          </p>
          <Link href="/bcp/daily-office" className="text-xs font-semibold mt-1 inline-block" style={{ color: "#6FAF85" }}>
            Open the Daily Office<CtaArrow />
          </Link>
        </div>
      </div>
    </Layout>
  );
}
