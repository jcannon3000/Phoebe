/**
 * THE RESULT CARD ON ITS OWN, at full size — /saint-quiz/card/:code (1500x900)
 * and /saint-quiz/card/:code?og=1 (1200x630, the link preview).
 *
 * It exists so the link-preview pictures (public/og/saint/<id>.jpg) are made by
 * the SAME drawing code the page shows, not a second copy that drifts: a headless
 * browser opens this page and takes a screenshot (scripts/saint-quiz-og.mjs).
 * Nothing links here; it is open like the quiz so the script needs no session.
 */
import { useEffect, useRef, useState } from "react";
import { useRoute, useSearch } from "wouter";
import { drawSaintCard, drawQuizPromo, CARD_W, CARD_H, OG_W, OG_H, type Ground } from "@/lib/saintQuiz/card";
import { parseResultCode } from "@/lib/saintQuiz/engine";

export default function SaintQuizCardPage() {
  const [, params] = useRoute<{ code: string }>("/saint-quiz/card/:code");  // code "promo" is ignored when ?promo=1
  const qs = new URLSearchParams(useSearch());
  const og = qs.get("og") === "1" || qs.get("promo") === "1";
  const promo = qs.get("promo") === "1";
  const gq = qs.get("ground");
  const ground: Ground = gq === "cathedral" || gq === "green" ? gq : "leaf";
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const r = parseResultCode(params?.code);
  useEffect(() => {
    document.body.style.margin = "0";
    document.body.style.background = "#1B4A31";
    if ((!r && !promo) || !ref.current) return;
    let dead = false;
    (promo ? drawQuizPromo(ref.current, { ground }) : drawSaintCard(ref.current, r!, { og, ground })).then(() => { if (!dead) setReady(true); });
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params?.code, og, promo, ground]);
  if (!r && !promo) return <p style={{ color: "#F0EDE6", fontFamily: "sans-serif", padding: 24 }}>No such result.</p>;
  return (
    <canvas
      ref={ref}
      data-ready={ready ? "1" : "0"}
      width={og ? OG_W : CARD_W}
      height={og ? OG_H : CARD_H}
      style={{ display: "block", width: og ? OG_W : CARD_W, height: og ? OG_H : CARD_H }}
    />
  );
}
