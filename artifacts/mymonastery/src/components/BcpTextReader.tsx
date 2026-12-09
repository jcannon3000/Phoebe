/**
 * BcpTextReader — ONE prayer, collect or psalm, opened as its own page.
 *
 * Owner, 2026-12-09: "instead of just having a thing where you scroll through
 * all the things, how about you just have a list ... you click on it, then
 * that goes to a slide, like you're pulling up the Henry Nouwen devotion ...
 * and where also you could adjust the text size. And same thing with the
 * collects. And also with the Psalter."
 *
 * The three BCP pages were ported onto MenuHub on 2026-12-07 and each stopped
 * one level short: a category opened into EVERY prayer in it, stacked, so
 * finding the one you wanted meant scrolling past the ones you didn't, and
 * nothing could be read at a size you chose. This is that last level — the
 * list is a menu, and a tap lands on the text alone.
 *
 * It is a STATE of the page that opens it (MenuHub's `onBack`), never a
 * modal: a modal here animated in on translateY(40px), and nothing in this app
 * may rise ([[reference_page_rise_end_snap]]).
 *
 * THE SIZE IS THE APP'S, not this page's. It reads and writes the same
 * device-local officeDisplay scale the Daily Office, the intercessions
 * slideshow and the Psalms deck use, through fontScaleWrapStyle — which
 * already knows that iOS must scale with -webkit-text-size-adjust and never
 * CSS zoom ([[reference_ios_text_scaling]]), and that Blink must not
 * double-correct the width. So a reader who sizes the office up finds these
 * pages already sized up, and the aA here moves the office too.
 */
import type { ReactNode } from "react";
import { MenuHub, type MenuHubGroup } from "@/components/MenuHub";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { useOfficeDisplay, fontScaleWrapStyle } from "@/components/OfficeDisplaySheet";
import { OFFICE_FONT_SCALES, setOfficeFontScale } from "@/lib/officeDisplay";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FAINT = "rgba(143,175,150,0.55)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const CARD_BG = "rgba(9,26,16, 0.297)";
const CARD_BORDER = "rgba(46,107,64,0.38)";

/**
 * A− / A+ in the title's corner, on MenuHub's own `titleAction` — the same
 * corner Sermons puts "Previous" in, so nothing new is invented for it.
 *
 * Stepped through OFFICE_FONT_SCALES rather than free: four sizes is what the
 * office sheet offers, and a reader who has chosen one there must find the
 * same one here. The end of the range disables its button rather than wrapping
 * around to the smallest, which would read as a bug the first time it happened.
 */
export function TextSizeControl() {
  const { fontScale } = useOfficeDisplay();
  const scales = OFFICE_FONT_SCALES as readonly number[];
  // The nearest step to whatever is stored — the office sheet clamps to a step,
  // but a value written before the steps existed must still land somewhere.
  const i = scales.reduce(
    (best, s, idx) => (Math.abs(s - fontScale) < Math.abs(scales[best]! - fontScale) ? idx : best),
    0,
  );
  const step = (delta: number) => {
    const next = scales[Math.max(0, Math.min(scales.length - 1, i + delta))];
    if (next != null) setOfficeFontScale(next);
  };
  const btn = (label: string, size: number, delta: number, disabled: boolean) => (
    <button
      type="button"
      onClick={() => step(delta)}
      disabled={disabled}
      aria-label={delta < 0 ? "Smaller text" : "Larger text"}
      style={{
        width: 34, height: 34, borderRadius: 999, cursor: disabled ? "default" : "pointer",
        background: "rgba(9,26,16,0.55)", border: `1px solid ${CARD_BORDER}`,
        color: disabled ? FAINT : WARM, fontFamily: FONT, fontSize: size, fontWeight: 700,
        lineHeight: 1, padding: 0, opacity: disabled ? 0.45 : 1,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}
    >
      {label}
    </button>
  );
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
      {btn("A", 12, -1, i <= 0)}
      {btn("A", 17, 1, i >= scales.length - 1)}
    </div>
  );
}

export function BcpTextReader({
  title, subtitle, emoji, eyebrow, backLabel, onBack, text, footnote, children, groups,
}: {
  title: string;
  subtitle?: string;
  emoji?: string;
  /** Small caps line above the title inside the card — the category it came from. */
  eyebrow?: string;
  backLabel: string;
  onBack: () => void;
  /** The text itself. Give this OR children — the Psalter sets its verses. */
  text?: string;
  /** A reference line under the text (the collect's page, the psalm's BCP ref). */
  footnote?: string;
  children?: ReactNode;
  /**
   * Rows BELOW the text, in MenuHub's own card groups.
   *
   * The BCP pages give none — a prayer is the whole of what you came for. A
   * publication's issue gives one: the issues before it, which belong under
   * the text rather than above it ([[project_newsletters_menu]] — "previous",
   * which would list the last 7).
   */
  groups?: MenuHubGroup[];
}) {
  const { fontScale } = useOfficeDisplay();
  return (
    <MenuHub
      title={title}
      emoji={emoji}
      subtitle={subtitle}
      backLabel={backLabel}
      onBack={onBack}
      groups={groups ?? []}
      titleAction={<TextSizeControl />}
      headerSlot={
        <div style={{ ...frostBox(CARD_BG), borderRadius: 16, padding: "18px 18px 20px" }}>
          <FrostLayers border={CARD_BORDER} />
          <div style={{ position: "relative" }}>
            {eyebrow && (
              <p style={{ fontSize: 9.5, fontWeight: 700, color: FAINT, textTransform: "uppercase", letterSpacing: "0.14em", margin: "0 0 10px", fontFamily: FONT }}>
                {eyebrow}
              </p>
            )}
            {/* The scaled column. Only the TEXT scales: the chrome around it —
                the eyebrow, the reference — stays where the eye expects it. */}
            <div style={fontScaleWrapStyle(fontScale, 672)}>
              {children ?? (
                <p style={{ fontSize: 16.5, lineHeight: "29px", color: "#C8D4C0", margin: 0, whiteSpace: "pre-line" }}>
                  {text}
                </p>
              )}
            </div>
            {footnote && (
              <p style={{ fontSize: 12, color: FAINT, margin: "14px 0 0", fontFamily: FONT }}>{footnote}</p>
            )}
          </div>
        </div>
      }
    />
  );
}

export const BCP_READER_TOKENS = { WARM, SAGE, FAINT, FONT, CARD_BG, CARD_BORDER };
