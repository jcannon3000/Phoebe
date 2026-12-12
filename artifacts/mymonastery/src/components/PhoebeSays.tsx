import type { ReactNode } from "react";

/**
 * PHOEBE SAYS (owner, 2026-12-10: "have the phoebe figure appear too … like
 * duolingo"; 2026-12-12: "make sure the Phoebe icon is … showing up like the
 * Duolingo bird").
 *
 * The figure beside a speech bubble, the way Duolingo's owl puts each line:
 * she speaks, the reader answers. She settles in with a small hop and then
 * breathes gently, so she reads as a guide rather than a picture. "large" is
 * the welcome slide of a Daily Quiz, where she explains what is coming.
 */
export function PhoebeSays({ children, size = "normal" }: { children: ReactNode; size?: "normal" | "large" }) {
  const large = size === "large";
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: large ? 12 : 10, margin: "0 0 22px" }}>
      <style>{
        "@keyframes phoebe-says-hop{0%{transform:translateY(14px) scale(.9);opacity:0}60%{transform:translateY(-5px) scale(1.03);opacity:1}100%{transform:none;opacity:1}}"
        + "@keyframes phoebe-says-breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}"
        + "@media (prefers-reduced-motion: reduce){.phoebe-says-fig,.phoebe-says-fig img{animation:none!important}}"
      }</style>
      <div className="phoebe-says-fig" style={{ flexShrink: 0, animation: "phoebe-says-hop 600ms ease-out both" }}>
        <img
          src="/brand/phoebe-character-420.png"
          alt="Phoebe"
          style={{
            display: "block", width: large ? 104 : 80, height: "auto",
            filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.35))",
            animation: "phoebe-says-breathe 3.6s ease-in-out 700ms infinite",
          }}
        />
      </div>
      <div style={{
        position: "relative", flex: 1, padding: large ? "16px 18px" : "14px 16px", borderRadius: 18, marginBottom: large ? 22 : 14,
        background: "rgba(240,237,230,0.08)", border: "2px solid rgba(240,237,230,0.18)",
        fontSize: large ? 17.5 : 19, fontWeight: large ? 600 : 700, lineHeight: large ? 1.5 : 1.38, color: "#F0EDE6",
        animation: "phoebe-says-hop 520ms ease-out 160ms both",
      }}>
        {/* The bubble's tail, toward her. */}
        <span aria-hidden style={{
          position: "absolute", left: -9, bottom: 16, width: 14, height: 14, transform: "rotate(45deg)",
          background: "#13301E", borderLeft: "2px solid rgba(240,237,230,0.18)", borderBottom: "2px solid rgba(240,237,230,0.18)",
        }} />
        {children}
      </div>
    </div>
  );
}
