/**
 * A LINK PREVIEW, DRAWN AT FULL SIZE — /og-card/:kind (1200x630).
 *
 * The same arrangement the saint quiz uses (pages/saint-quiz-card.tsx): a
 * headless browser opens this page and screenshots the canvas
 * (scripts/og-cards.mjs), so the picture a link shows is made by the app's
 * own drawing code rather than a second copy of the design that drifts.
 * Nothing links here, and it needs no session.
 */
import { useEffect, useRef, useState } from "react";
import { useRoute, useSearch } from "wouter";
import { drawGroupInvite, OG_W, OG_H, type Ground } from "@/lib/saintQuiz/card";

export default function OgCardPage() {
  const [, params] = useRoute<{ kind: string }>("/og-card/:kind");
  const qs = new URLSearchParams(useSearch());
  const gq = qs.get("ground");
  const ground: Ground = gq === "cathedral" || gq === "green" ? gq : "leaf";
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const kind = params?.kind ?? "";
  useEffect(() => {
    document.body.style.margin = "0";
    document.body.style.background = "#1B4A31";
    if (kind !== "group" || !ref.current) return;
    let dead = false;
    void drawGroupInvite(ref.current, { ground }).then(() => { if (!dead) setReady(true); });
    return () => { dead = true; };
  }, [kind, ground]);
  if (kind !== "group") {
    return <p style={{ color: "#F0EDE6", fontFamily: "sans-serif", padding: 24 }}>No such card.</p>;
  }
  return (
    <canvas
      ref={ref}
      data-ready={ready ? "1" : "0"}
      width={OG_W}
      height={OG_H}
      style={{ display: "block", width: OG_W, height: OG_H }}
    />
  );
}
