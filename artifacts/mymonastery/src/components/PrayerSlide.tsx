/**
 * ONE PRAYER, AS A SLIDE.
 *
 * Owner, 2026-12-09: "when you click on any of the prayers it should come up
 * like a slide or like the taize reader" — and, plainly: "not a card on a
 * page with a title".
 *
 * So this is deliberately NOT components/BcpTextReader, which sets a prayer
 * inside a frosted card under a 30px page heading with a Back row above it.
 * That is a page about a prayer. This is the prayer: the office deck's own
 * chrome — the dark ground, the drifting backdrop, serif text centred in the
 * viewport, and nothing else on screen but the way out and the ⚙ that sizes
 * it.
 *
 * SAME DISPLAY SETTINGS AS THE OFFICE. The ⚙ opens OfficeDisplaySheet, the
 * sheet the Daily Office and the prayer slideshow use, so text size, backdrop
 * and font are one choice across the app rather than a control invented here
 * ([[reference_reader_display_controls]]). Scaling goes through
 * fontScaleWrapStyle, which knows iOS must use -webkit-text-size-adjust and
 * never CSS zoom ([[reference_ios_text_scaling]]).
 *
 * WHERE IT COMES FROM, at the foot (owner: "make sure on the bottom of the
 * reader it says where it is coming from"). Every caller passes it; it is
 * built once in lib/prayerLibrary so a prayer found by searching and the same
 * prayer found by browsing are attributed identically.
 */
import { useState } from "react";
import { Settings, Share2, Check } from "lucide-react";
import { AnimatedBackground } from "@/components/AnimatedBackground";
import { OfficeDisplaySheet, useOfficeDisplay, fontScaleWrapStyle } from "@/components/OfficeDisplaySheet";

const SERIF = "Georgia, 'Times New Roman', serif";
const FONT = "'Space Grotesk', system-ui, sans-serif";

export function PrayerSlide({
  title, eyebrow, text, provenance, onBack, backLabel, onShare,
}: {
  title: string;
  /** The category or season, in small caps over the title. */
  eyebrow?: string;
  text: string;
  /** The line at the foot — who this prayer belongs to. */
  provenance?: string;
  onBack: () => void;
  backLabel?: string;
  /**
   * SHARING, beside the ⚙ (owner, 2026-12-10: "Lets have a way people could
   * share prayers from the intercession list"). Optional, so a caller that has
   * nothing to send — or nothing it may send — simply does not pass it and the
   * chrome is unchanged. Resolves true when the prayer went to the clipboard
   * instead of a share sheet, which is the only case needing an answer on
   * screen.
   */
  onShare?: () => Promise<boolean> | void;
}) {
  const display = useOfficeDisplay();
  const [displayOpen, setDisplayOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <div
      style={{
        minHeight: "var(--app-dvh)",
        background: "var(--oh-bg, #0C1F12)",
        position: "relative",
        isolation: "isolate",
      }}
    >
      {/* The office's own ground, and its own exceptions: Plain and Paper are
          a still colour, everything else drifts. */}
      {display.backdrop === "plain" || display.backdrop === "paper" ? (
        <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, background: "var(--oh-bg, #0C1F12)" }} />
      ) : (
        <AnimatedBackground base="var(--oh-bg, #0C1F12)" variant="subtle" fadeTop />
      )}

      {/* OUT, top left — a word rather than an ✕, because this came from a
          list and goes back to it, which is not the same as closing an office. */}
      <button
        type="button"
        onClick={onBack}
        style={{
          position: "absolute", left: 18, top: "calc(var(--safe-top, env(safe-area-inset-top)) + 12px)",
          zIndex: 10, background: "rgba(var(--ot-mist, 200,212,192),0.06)",
          border: "none", borderRadius: 999, padding: "9px 15px", cursor: "pointer",
          color: "rgba(var(--ot-mist, 200,212,192),0.72)", fontFamily: FONT, fontSize: 13, lineHeight: "18px",
        }}
      >
        ← {backLabel ?? "Back"}
      </button>

      <button
        type="button"
        onClick={() => setDisplayOpen(true)}
        aria-label="Display settings"
        style={{
          position: "absolute", right: 18, top: "calc(var(--safe-top, env(safe-area-inset-top)) + 8px)",
          zIndex: 10, width: 42, height: 42, borderRadius: 999, border: "none", cursor: "pointer",
          display: "flex", alignItems: "center", justifyContent: "center",
          color: "rgba(var(--ot-mist, 200,212,192),0.5)", background: "rgba(var(--ot-mist, 200,212,192),0.06)",
        }}
      >
        <Settings size={18} />
      </button>
      <OfficeDisplaySheet open={displayOpen} onClose={() => setDisplayOpen(false)} />

      <div
        style={{
          // Width compensation as the deck does it: bigger text wraps to a
          // narrower measure instead of running off the side.
          ...fontScaleWrapStyle(display.fontScale, 560),
          margin: "0 auto",
          minHeight: "var(--app-dvh)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
          // Clear of the two controls at the top whatever the safe area does.
          padding: "clamp(92px, 14dvh, 132px) 26px calc(env(safe-area-inset-bottom, 0px) + 56px)",
        }}
      >
        {eyebrow && (
          <p style={{
            fontFamily: FONT, fontSize: 10.5, fontWeight: 700, letterSpacing: "0.16em",
            textTransform: "uppercase", color: "rgba(var(--ot-mist, 200,212,192),0.5)", margin: "0 0 14px",
          }}>
            {eyebrow}
          </p>
        )}
        <h1 style={{
          fontFamily: SERIF, fontSize: 21, fontWeight: 400, fontStyle: "italic", lineHeight: 1.35,
          color: "var(--oh-ink, #F0EDE6)", margin: "0 0 22px", maxWidth: "20em",
        }}>
          {title}
        </h1>
        <p style={{
          fontFamily: SERIF, fontSize: 19, lineHeight: 1.72, color: "var(--oh-ink2, #E8E4D8)",
          margin: 0, whiteSpace: "pre-line", textAlign: "left", maxWidth: "34em",
        }}>
          {text}
        </p>
        {provenance && (
          <p style={{
            fontFamily: FONT, fontSize: 11.5, lineHeight: 1.6, margin: "34px 0 0",
            color: "rgba(var(--ot-mist, 200,212,192),0.42)", maxWidth: "30em",
          }}>
            {provenance}
          </p>
        )}

        {/* SHARING, AT THE FOOT (owner, 2026-12-10: "i dont want the share
            buttons on in the list, but actually on the slide, maybe on the
            bottom"). Below the prayer and its attribution, which is the order
            of the act: you read it, you see whose it is, and then you send it
            on. It was a circle beside the ⚙ for an afternoon — two icons over
            a prayer, one of which sized the text and one of which did
            something quite different, and nothing said which. */}
        {onShare && (
          <button
            type="button"
            onClick={async () => {
              const didCopy = await onShare();
              if (!didCopy) return;
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-2 transition-opacity hover:opacity-90"
            style={{
              marginTop: provenance ? 26 : 38,
              background: "rgba(var(--ot-mist, 200,212,192),0.07)",
              border: "none", borderRadius: 999, padding: "10px 20px", cursor: "pointer",
              color: "rgba(var(--ot-mist, 200,212,192),0.66)",
              fontFamily: FONT, fontSize: 13.5, lineHeight: "20px", fontWeight: 600,
            }}
          >
            {copied ? <Check size={16} /> : <Share2 size={15} />}
            <span>{copied ? "Copied" : "Share this prayer"}</span>
          </button>
        )}
      </div>
    </div>
  );
}
