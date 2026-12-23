import type React from "react";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { playOpeningSwell } from "@/lib/amenFeedback";
import { FrostLayers, frostBox } from "@/components/FrostRing";
import { useSplashCleared } from "@/hooks/useSplashCleared";
import { useReadyOrWaited } from "@/hooks/useReadyOrWaited";

// ── MenuHub — the shared "list of cards" page ───────────────────────────────
//
// One visual language for the page-based navigation that replaced the drawer:
// a titled page with an optional back link and groups of tappable cards
// (emoji · title · optional subtitle · chevron). Mirrors the Daily Offices
// page style. Used by /menu and every category page under it.
//
// WHOLE PIXELS, TOP TO BOTTOM (owner, 2026-09-14: "i see the shift up even on
// the practices page"). Every line box above and inside the cards is a whole
// number of pixels (13px text on the inherited 1.5 was a 19.5px line, the
// subtitles 17.55px), each card's border adds no fraction (FrostRing), and
// each list is one compositing layer. The same three things made the home
// cards exact.

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FAINT = "rgba(143,175,150,0.55)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const CARD_BG = "rgba(9,26,16, 0.297)";
const CARD_BORDER = "rgba(46,107,64,0.38)";
// Action-pill colors — the app's existing format language, carried over from
// the offices page: gold = Forward Movement audio, purple = a broadcast,
// green = anything else.
const ACTION_PALETTE = {
  gold:   { bg: "rgba(212,160,70,0.14)", border: "rgba(212,160,70,0.38)", color: "#F0DCA8" },
  purple: { bg: "rgba(120,80,180,0.16)", border: "rgba(120,80,180,0.42)", color: "#E0D0F5" },
  green:  { bg: "rgba(46,107,64,0.18)",  border: "rgba(46,107,64,0.45)",  color: "#A8C5A0" },
} as const;

/** A small pill sitting UNDER a card — an alternate way into the same thing
 *  (listen to it, watch it) rather than a separate menu entry. Rendered
 *  outside the card's own <button> so we never nest interactive elements. */
export interface MenuHubAction {
  emoji: string;
  label: string;
  /** Matches the app's format language: gold = audio, purple = broadcast,
   *  green = everything else. */
  variant?: "gold" | "purple" | "green";
  onClick: () => void;
}
export interface MenuHubItem {
  /** Normally one emoji. A ReactNode so a hub whose rows ARE numbered can put
   *  the number in the gutter instead (the Psalter: "Psalm 119" needs the 119
   *  where every other page has its glyph) — MenuRow already took a node. */
  emoji: ReactNode;
  label: string;
  sub?: string;
  badge?: string;
  /** A small green dot to the right — "there's something new here". */
  dot?: boolean;
  /** Dims the card without disabling it — for something that isn't its
   *  time of day yet but is still tappable (the offices page's "later"
   *  offices). Purely visual. */
  muted?: boolean;
  /**
   * This row's key in lib/offline's registry, when it opens a practice that
   * registry knows. Pages that regroup themselves when the connection drops
   * (Practices) read THIS, never the label: titles are copy the owner edits by
   * feel, and a rename would quietly empty an "Available" list with nothing
   * failing anywhere. Keys are treated as a contract between the two files.
   */
  offlineKey?: string;
  actions?: MenuHubAction[];
  onClick: () => void;
}
export interface MenuHubGroup {
  header?: string;
  items: MenuHubItem[];
  /** Something other than rows under the header (Learn's leaderboards,
   *  2026-12-20), drawn after any rows. */
  content?: ReactNode;
}

/**
 * ONE MENU ROW — the tall rectangular card of every /menu/* page. Exported so
 * the practice-cards home (components/BeginHere) uses the very same card
 * rather than a copy (owner, 2026-09-30: "have the categories show like
 * practices do on the menu, the taller rectangular cards").
 */
export function MenuRow({ emoji, label, sub, badge, dot, muted, onClick }: {
  emoji: ReactNode;
  label: ReactNode;
  sub?: ReactNode;
  badge?: string;
  dot?: boolean;
  muted?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={() => { playOpeningSwell(2); onClick(); }}
      className="w-full transition-opacity hover:opacity-90"
      style={{ ...frostBox(CARD_BG), display: "flex", alignItems: "center", gap: 14, textAlign: "left", cursor: "pointer", borderRadius: 16, padding: "16px 18px", opacity: muted ? 0.62 : 1 }}
    >
      <FrostLayers border={CARD_BORDER} />
      <span style={{ fontSize: 24, lineHeight: 1, flexShrink: 0, width: 28, textAlign: "center" }} aria-hidden>{emoji}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 16, lineHeight: "24px", fontWeight: 700, color: WARM }}>{label}</span>
          {badge && (
            <span style={{ fontSize: 9.5, fontWeight: 600, color: FAINT, border: `1px solid ${CARD_BORDER}`, borderRadius: 999, padding: "1px 7px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              {badge}
            </span>
          )}
        </span>
        {sub && <span style={{ display: "block", fontSize: 13, color: SAGE, marginTop: 3, lineHeight: "18px" }}>{sub}</span>}
      </span>
      {dot && (
        <span aria-label="new" style={{ width: 9, height: 9, borderRadius: 999, background: "#6FAF85", boxShadow: "0 0 0 3px rgba(111,175,133,0.22)", flexShrink: 0 }} />
      )}
      <span aria-hidden style={{ color: "rgba(143,175,150,0.4)", fontSize: 22, lineHeight: 1, flexShrink: 0 }}>›</span>
    </button>
  );
}

export function MenuHub({
  title,
  emoji,
  subtitle,
  backLabel,
  backHref,
  onBack,
  groups,
  headerSlot,
  titleAction,
  cascade,
  cascadeReady = true,
  ruledHeaders,
}: {
  title: string;
  emoji?: string;
  subtitle?: string;
  backLabel?: string;
  backHref?: string;
  /** Back WITHOUT navigating — for a hub whose second level is a state of the
   *  same page (Collects: the season list, then that season's prayers). Takes
   *  precedence over backHref; give one or the other. */
  onBack?: () => void;
  groups: MenuHubGroup[];
  /** Optional content rendered between the subtitle and the card groups
   *  (e.g. El Jardín's "Today's reading" card). */
  headerSlot?: ReactNode;
  /** Optional control on the TITLE's right — the "Previous" affordance the
   *  newsletters and commentaries carry in the same corner (Sermons, 2026-09-19).
   *  Omitted everywhere else, so the heading is unchanged. */
  titleAction?: ReactNode;
  /** Rows fade in one after another, where they stand (opacity only, never a
   *  rise — reference_page_rise_end_snap), once, as each first mounts. The
   *  Reflections menu's cascade, for the Practices menu (owner, 2026-12-13). */
  cascade?: boolean | "page";
  /** "page" runs ONE cascade down the whole page: the hero, each header, each
   *  row (Learn and Podcasts, owner 2026-12-23), at This Sunday's pace. It waits
   *  for `cascadeReady` (rows still coming from the server), a moment at most. */
  cascadeReady?: boolean;
  /** Section headers as the home and This Sunday draw them: the name at 18px,
   *  then a thin rule to the right edge (owner, 2026-12-19, on Learn: "use the
   *  headers with lines like the others"). Off by default, so every other menu
   *  keeps its small capitals. */
  ruledHeaders?: boolean;
}) {
  const [, setLocation] = useLocation();
  const bgPhoto = useMemo(() => (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null), []);
  const splashCleared = useSplashCleared();
  const play = useReadyOrWaited(cascadeReady) && splashCleared;
  // Paused, `both` holds the first frame: in place, and not yet seen.
  const enter = (n: number): React.CSSProperties | undefined => cascade === "page"
    ? { animation: `phoebe-menu-row-in 550ms cubic-bezier(0.16, 1, 0.3, 1) ${Math.min(n, 12) * 100}ms both`, animationPlayState: play ? "running" : "paused" }
    : undefined;
  // Each group's place in that one cascade: after the hero, and every header and row above it.
  const startOf = (gi: number) => (headerSlot ? 1 : 0) + groups.slice(0, gi).reduce((n, g) => n + (g.header ? 1 : 0) + g.items.length, 0);
  return (
    <Layout bgPhoto={bgPhoto}>
      <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)" }}>
      <div style={{ maxWidth: 640, width: "100%", margin: "0 auto", color: WARM, fontFamily: FONT, paddingBottom: 48 }}>
        {(backHref || onBack) && (
          <button
            type="button"
            onClick={() => (onBack ? onBack() : setLocation(backHref!))}
            // A block-level box with a 20px line: inline, it sat in a line box
            // sized by the page's own 24px strut and its baseline.
            style={{ background: "none", border: "none", color: SAGE, fontFamily: FONT, fontSize: 13, lineHeight: "20px", cursor: "pointer", padding: 0, marginBottom: 14, display: "flex", width: "fit-content", alignItems: "center", gap: 6 }}
          >
            ← {backLabel ?? "Back"}
          </button>
        )}

        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            {title}{emoji ? ` ${emoji}` : ""}
          </h1>
          {titleAction && <div style={{ flex: "0 0 auto", paddingTop: 6 }}>{titleAction}</div>}
        </div>
        {subtitle && (
          <p style={{ fontSize: 14, color: SAGE, margin: "0 0 20px", lineHeight: 1.5 }}>{subtitle}</p>
        )}

        {headerSlot && <div style={{ marginBottom: 22, ...enter(0) }}>{headerSlot}</div>}
        {cascade && <style>{"@keyframes phoebe-menu-row-in{from{opacity:0}to{opacity:1}}"}</style>}

        <div style={{ display: "flex", flexDirection: "column", gap: 22, marginTop: subtitle ? 0 : 18 }}>
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.header && (ruledHeaders ? (
                <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "0 0 10px", ...enter(startOf(gi)) }}>
                  <h2 style={{ fontSize: 18, lineHeight: "25px", fontWeight: 600, color: WARM, margin: 0 }}>{g.header}</h2>
                  <div aria-hidden style={{ flex: 1, height: 1, background: "rgba(200,212,192,0.15)" }} />
                </div>
              ) : (
                <p style={{ fontSize: 11, lineHeight: "16px", fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: FAINT, margin: "0 0 10px", ...enter(startOf(gi)) }}>
                  {g.header}
                </p>
              ))}
              <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
                {g.items.map((it, ii) => (
                  <div key={ii} style={cascade === "page" ? enter(startOf(gi) + (g.header ? 1 : 0) + ii) : cascade ? { animation: `phoebe-menu-row-in 420ms ease ${Math.min(ii, 12) * 60}ms both` } : undefined}>
                  <MenuRow emoji={it.emoji} label={it.label} sub={it.sub} badge={it.badge} dot={it.dot} muted={it.muted} onClick={it.onClick} />
                  {/* Alternate formats of the SAME item (listen / watch),
                      outside the card button so we never nest buttons. */}
                  {it.actions && it.actions.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8, paddingLeft: 4 }}>
                      {it.actions.map((a, ai) => {
                        const p = ACTION_PALETTE[a.variant ?? "green"];
                        return (
                          <button
                            key={ai}
                            type="button"
                            onClick={a.onClick}
                            className="inline-flex items-center gap-1.5 transition-opacity hover:opacity-90"
                            style={{ background: p.bg, border: `1px solid ${p.border}`, color: p.color, borderRadius: 999, padding: "7px 14px", fontSize: 13, lineHeight: "20px", fontWeight: 600, fontFamily: FONT, cursor: "pointer" }}
                          >
                            <span aria-hidden>{a.emoji}</span>
                            <span>{a.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  </div>
                ))}
              </div>
              {cascade === "page" && g.content ? <div style={enter(startOf(gi) + 1 + g.items.length)}>{g.content}</div> : g.content}
            </div>
          ))}
        </div>
      </div>
      </div>
    </Layout>
  );
}
