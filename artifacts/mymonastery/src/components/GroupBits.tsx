import { useMemo, type CSSProperties, type ReactNode } from "react";
import { Link } from "wouter";
import { ChevronLeft } from "lucide-react";
import { Layout } from "@/components/layout";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { FrostLayers, frostBox } from "@/components/FrostRing";

/**
 * The parts the three Groups pages share (pages/leagues, league-detail,
 * league-join): the page shell and the one set of surfaces. The look is the
 * rest of the app's — frosted green cards over a leaf, Space Grotesk, no
 * yellow — so a group reads as part of Phoebe, not a leaderboard bolted on.
 */
export const WARM = "#F0EDE6";
export const SAGE = "#8FAF96";
export const FAINT = "rgba(143,175,150,0.7)";
export const FONT = "'Space Grotesk', system-ui, sans-serif";

/**
 * NO SHIMMY (owner, 2026-12-12: "some of the group UI … is doing that weird
 * thing with the borders, the shimmy"). Blur and border on one element is the
 * card bug the home fixed (reference_card_border_no_blur): the frost layer
 * re-rasterises at a fractional offset and eats part of the stroke. So a
 * group card is FrostRing's box — the tint on a transparent 1px border, no
 * inline backdrop-filter — and every card carries <CardLayers /> as its first
 * child: the frost below (inset 2) and the 1.5px ring above.
 */
export const card: CSSProperties = {
  ...frostBox("rgba(9,26,16,0.297)"),
  borderRadius: 16,
};
export const CARD_RING = "rgba(46,107,64,0.38)";
export function CardLayers() {
  return <FrostLayers border={CARD_RING} />;
}

export const primaryButton: CSSProperties = {
  background: "rgba(46,107,64,0.85)",
  color: WARM,
  border: "1px solid rgba(46,107,64,0.6)",
  borderRadius: 14,
  padding: "14px 20px",
  fontSize: 16,
  fontWeight: 700,
  fontFamily: FONT,
  cursor: "pointer",
};

export const quietButton: CSSProperties = {
  background: "rgba(200,212,192,0.06)",
  color: WARM,
  border: "1px solid rgba(200,212,192,0.18)",
  borderRadius: 12,
  padding: "10px 16px",
  fontSize: 14,
  fontWeight: 600,
  fontFamily: FONT,
  cursor: "pointer",
};

export const dangerButton: CSSProperties = {
  ...quietButton,
  background: "rgba(120,50,50,0.3)",
  border: "1px solid rgba(180,80,80,0.4)",
};

// 16px: a smaller field makes iOS Safari zoom the page on focus.
export const inputStyle: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  background: "#091A10",
  color: WARM,
  border: "1px solid rgba(46,107,64,0.4)",
  borderRadius: 12,
  padding: "12px 14px",
  fontSize: 16,
  fontFamily: FONT,
};

export const eyebrow: CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: "0.14em",
  textTransform: "uppercase",
  color: FAINT,
  margin: 0,
};

/** The page: the app's chrome over a leaf, in a 640px column. */
export function GroupPage({ children }: { children: ReactNode }) {
  const bgPhoto = useMemo(() => (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null), []);
  return (
    <Layout bgPhoto={bgPhoto}>
      <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)" }}>
        <div style={{ maxWidth: 640, width: "100%", margin: "0 auto", color: WARM, fontFamily: FONT, paddingBottom: 48 }}>
          {children}
        </div>
      </div>
    </Layout>
  );
}

export function BackToGroups() {
  return (
    <Link href="/groups" style={{ display: "inline-flex", alignItems: "center", gap: 2, color: SAGE, fontSize: 14, fontWeight: 600, textDecoration: "none", margin: "4px 0 12px -4px" }}>
      <ChevronLeft size={18} aria-hidden /> Groups
    </Link>
  );
}
