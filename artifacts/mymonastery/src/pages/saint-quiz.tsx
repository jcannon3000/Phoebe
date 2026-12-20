/**
 * WHICH EPISCOPAL SAINT ARE YOU? (owner, 2026-12-16/17) — a multiple-choice quiz
 * modelled on the Anglican Spectrum Test that is going around. Saints of the feast
 * calendar, living witnesses and famous Episcopalians (lib/saintQuiz/data.ts); you
 * get the closest one and seven runners-up, a card to post, and a link that previews
 * as that card.
 *
 * While taking it: each question fades in (never rises), its answers in a fresh
 * random order per run (people pick the first option they read more often than
 * the rest), and once, halfway, a break shows the bars and the top three so far
 * (owner, 2026-12-17: "it shows you those bars and the top three so far" · "just
 * one break").
 *
 * OPEN TO ANYONE, NO SIGN-UP (owner: "have it be something where people can
 * take without signing up if they just go to that page"). So this page has no
 * `!user` bounce and never returns null while anything loads; it is on the
 * guest allow-lists in App.tsx. The results page is where Phoebe asks them to
 * sign up and to get the app. No AI: static tables and arithmetic — lib/saintQuiz.
 *
 * IN THE APP'S OWN TOP BAR (owner, 2026-12-17: "the top bar is not the same"): every
 * view sits in Layout. NO LEAVES (owner, 2026-12-18: "lets go back to the non leaf ui
 * for the quiz"): the plain dark green, like the Daily Quizzes, and no frost — a blur
 * over a flat colour shows nothing and costs the phone.
 *
 * 26 QUESTIONS, NOTHING AFTER. The twelve "go further" questions and their button
 * were taken out (owner, 2026-12-18: "Actually just leave them out and take the 12
 * more button out"). A result someone kept with the twelve (38 answers) still opens
 * and still rescores: lib/saintQuiz/engine.ts keeps the twelve for that alone.
 *
 * Two routes, one component: /saint-quiz (take it, or see your last result)
 * and /saint-quiz/r/:code (someone's shared result; the server fills in the link
 * preview from the same code — api-server app.ts).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import { Link, useLocation, useRoute, useSearch } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";
import { isAndroidDevice, isNativeShell } from "@/lib/isNativeShell";
import { apiRequest } from "@/lib/queryClient";
import { SaintsCourseInviteCard } from "@/components/PhoebeLessonCard";
import { Layout } from "@/components/layout";
import { allCommemorations, type Commemoration } from "@/lib/commemorations";
import { openLife } from "@/lib/openLife";
import { CtaArrow } from "@/components/CtaArrow";
import { PhoebeSays } from "@/components/PhoebeSays";
import { QUESTIONS, SAINTS, TRAIT_WORD, type Question, type TraitKey } from "@/lib/saintQuiz/data";
import {
  ALL_QUESTIONS, QUIZ_SIG, answersPointingTo, loadStored, parseResultCode, resultCode, resultUrl, saintById, saveStored, scoreAnswers,
  scoreSoFar, shareText, type QuizResult, type Stored, RESULT_PATH, SITE,
} from "@/lib/saintQuiz/engine";
import { CARD_H, CARD_W, drawSaintCard, TRAIT_GLYPH } from "@/lib/saintQuiz/card";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";
const GOOD = "#7FC48A";
const APP_STORE_URL = "https://apps.apple.com/us/app/phoebe-prayer-together/id6763552921";
const DRAFT_KEY = "phoebe:saint-quiz:draft:v1";

const N = QUESTIONS.length;
/** A result kept from when the twelve "go further" questions were offered (2026-12-17/18). */
const N_FURTHER = ALL_QUESTIONS.length;

type View = "intro" | "quiz" | "checkpoint" | "calc" | "reveal" | "result";

/**
 * EVERY FINISHED QUIZ IS RECORDED, anonymously, for the trends (owner, 2026-12-19:
 * "also record answers and results so we can see trends and improve") — the
 * answers, the result, and a random id for this device so a retake is not counted
 * as a new person. No account id. Read at /admin/saint-quiz (api routes/saint-quiz.ts).
 * Fire and forget: a take that can't be sent is not worth bothering anyone about.
 */
const TAKER_KEY = "phoebe:saint-quiz:taker";
function takerId(): string | null {
  try {
    let id = window.localStorage.getItem(TAKER_KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      window.localStorage.setItem(TAKER_KEY, id);
    }
    return id;
  } catch { return null; }
}
function recordTake(answers: number[], code: string, fromFriend: boolean): void {
  const platform = isNativeShell() ? (isAndroidDevice() ? "android" : "ios") : "web";
  void apiRequest("POST", "/api/saint-quiz/takes", { answers, code, sig: QUIZ_SIG, taker: takerId(), platform, fromFriend })
    .catch(() => { /* not recorded; the quiz is unaffected */ });
}

/** The one break, halfway: after question 13 of 26. Scoring is instant, so it is ready the moment they answer. */
const isCheckpoint = (answered: number) => answered === Math.floor(N / 2);

/** A "none" answer ("honestly, I don't have one") counts toward no trait. */
const isNone = (a: (typeof QUESTIONS)[number]["a"][number]) => Object.keys(a.t).length === 0;

/**
 * Each question's answers in a random order, made once per run; a "none" always
 * last (owner, 2026-12-17: "the honest i dont have one should be last"). Answers
 * are kept by their real index, so the order shown never changes the scoring.
 */
function shuffledOrders(qs: Question[] = QUESTIONS): number[][] {
  return qs.map((q) => {
    const idx = q.a.map((_, i) => i);
    const none = (i: number) => isNone(q.a[i]!);
    // A "late" answer is never first (owner: "Fasting should not be the first option").
    const late = (i: number) => !none(i) && !!q.a[i]!.late;
    const o = idx.filter((i) => !none(i) && !late(i));
    for (let i = o.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [o[i], o[j]] = [o[j]!, o[i]!];
    }
    return [...o, ...idx.filter(late), ...idx.filter(none)];
  });
}

/** Fade in place, one after another — opacity only, never a rise (the app's page-motion rule). */
const FADE_CSS = "@keyframes sq-fade{from{opacity:0}to{opacity:1}}.sq-in{animation:sq-fade 320ms ease-out both}@media (prefers-reduced-motion: reduce){.sq-in{animation:none!important}}";
const fadeAt = (ms: number): React.CSSProperties => ({ animationDelay: `${ms}ms` });

// ── small pieces ─────────────────────────────────────────────────────────────
const primaryBtn: React.CSSProperties = {
  width: "100%", padding: "16px", borderRadius: 16, border: "none", background: GOOD, color: "#0B2414", fontFamily: FONT,
  fontSize: 17, fontWeight: 700, cursor: "pointer", boxShadow: "0 4px 0 #4E8F5A", textAlign: "center", textDecoration: "none", display: "block",
};
const ghostBtn: React.CSSProperties = {
  width: "100%", padding: "14px", borderRadius: 16, background: "transparent", border: "2px solid rgba(240,237,230,0.18)", color: WARM,
  fontFamily: FONT, fontSize: 16, fontWeight: 600, cursor: "pointer", textAlign: "center", textDecoration: "none", display: "block",
};
const chip: React.CSSProperties = {
  padding: "10px 16px", borderRadius: 999, background: "rgba(46,107,64,0.18)", border: "1.5px solid rgba(46,107,64,0.6)", color: WARM,
  fontFamily: FONT, fontSize: 14.5, fontWeight: 600, cursor: "pointer", textDecoration: "none", display: "inline-block",
};
/** One share button: equal-width, equal-height, centred — it sits in a grid. */
const cell: React.CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "center", minHeight: 46, padding: "0 6px", borderRadius: 14,
  background: "rgba(46,107,64,0.18)", border: "1.5px solid rgba(46,107,64,0.6)", color: WARM, fontFamily: FONT,
  fontSize: 14.5, fontWeight: 600, cursor: "pointer", textDecoration: "none", whiteSpace: "nowrap", textAlign: "center",
};
/** A panel on the plain dark green. */
const panel: React.CSSProperties = {
  background: "rgba(46,107,64,0.12)", border: "1.5px solid rgba(46,107,64,0.5)", borderRadius: 18, padding: "16px",
};
const eyebrow: React.CSSProperties = {
  margin: "0 0 10px", fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 700,
};

function Tile({ children, selected, onClick, keyHint }: { children: React.ReactNode; selected: boolean; onClick: () => void; keyHint: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      style={{
        width: "100%", textAlign: "left", padding: "14px 16px", borderRadius: 16, fontFamily: FONT, fontSize: 17, lineHeight: 1.35,
        color: WARM, cursor: "pointer", display: "flex", gap: 14, alignItems: "flex-start",
        background: selected ? "rgba(46,107,64,0.55)" : "rgba(46,107,64,0.12)",
        // Longhands only: a `border` shorthand beside borderBottomWidth makes React warn on every pick.
        borderStyle: "solid", borderWidth: "2px 2px 4px",
        borderColor: selected ? "rgba(168,197,160,0.9)" : "rgba(46,107,64,0.5)",
      }}
    >
      <span aria-hidden style={{ flexShrink: 0, width: 24, height: 24, borderRadius: 8, border: "1.5px solid rgba(168,197,160,0.5)", color: SAGE, fontSize: 13, fontWeight: 700, display: "grid", placeItems: "center", marginTop: 1 }}>{keyHint}</span>
      <span style={{ flex: 1 }}>{children}</span>
    </button>
  );
}

function Glyph({ k, size = 20, color = WARM }: { k: TraitKey; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={TRAIT_GLYPH[k]} />
    </svg>
  );
}

/** The card, drawn once per result and shown as a plain image — what is seen is what is saved. */
function useCardImage(r: QuizResult | null): { url: string; blob: Blob } | "failed" | null {
  const [img, setImg] = useState<{ url: string; blob: Blob } | "failed" | null>(null);
  const key = r ? resultCode(r) : "";
  useEffect(() => {
    if (!r) { setImg(null); return; }
    let dead = false;
    let made: string | null = null;
    setImg(null);
    const c = document.createElement("canvas");
    drawSaintCard(c, r)
      .then(() => c.toBlob((b) => {
        if (dead) return;
        if (!b) { setImg("failed"); return; }
        made = URL.createObjectURL(b);
        setImg({ url: made, blob: b });
      }, "image/png"))
      .catch(() => { if (!dead) setImg("failed"); });
    return () => { dead = true; if (made) URL.revokeObjectURL(made); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return img;
}

/** The card's file name: "I am Cicely Saunders.png", never a code or an id. */
const cardFileName = (r: QuizResult): string => `I am ${saintById(r.top[0])!.name.replace(/[\\/:*?"<>|]/g, "")}.png`;

const MENU_CSS = ".sq-menu-item{display:block;width:100%;text-align:left;font:inherit;font-size:15px;font-weight:600;color:#F0EDE6;background:transparent;border:0;border-radius:8px;padding:9px 12px;cursor:pointer}.sq-menu-item:hover,.sq-menu-item:focus-visible{background:rgba(46,107,64,0.55);outline:none}";

/**
 * THE CARD, with its own right-click menu on a computer (owner, 2026-12-19: "When I
 * try to right-click on web and save to downloads on the picture, it downloads as an
 * unknown"). The card is drawn on the page, so its address is a blob: with no name,
 * and Safari's own Save Image to Downloads saves that as "Unknown" with no .png.
 * Right-click on the card here offers Save image to Downloads (named, through
 * a[download]) and Copy image instead. Phones keep their long-press (it saves to
 * Photos, where a name doesn't matter), and so does the app.
 */
function CardImg({ img, name, ...rest }: { img: { url: string; blob: Blob }; name: string } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src" | "onContextMenu">) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  const canCopy = typeof ClipboardItem !== "undefined" && typeof navigator.clipboard?.write === "function";
  useEffect(() => {
    if (!menu) return;
    first.current?.focus();
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("blur", close);
    };
  }, [menu]);
  const onContextMenu = (e: React.MouseEvent<HTMLImageElement>) => {
    if (isNativeShell() || !window.matchMedia?.("(pointer: fine)").matches) return;
    e.preventDefault();
    setDone(null);
    setMenu({ x: Math.max(8, Math.min(e.clientX, window.innerWidth - 248)), y: Math.max(8, Math.min(e.clientY, window.innerHeight - 112)) });
  };
  const finish = (s: string) => { setDone(s); window.setTimeout(() => setMenu(null), 1400); };
  const save = () => {
    const a = document.createElement("a");
    a.href = img.url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    finish("Saved to Downloads");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": img.blob })]);
      finish("Copied");
    } catch {
      finish("Couldn’t copy it. Try Save image.");
    }
  };
  return (
    <>
      <img src={img.url} {...rest} onContextMenu={onContextMenu} />
      {menu && createPortal(
        <div role="menu" aria-label="The card" onPointerDown={(e) => e.stopPropagation()}
          style={{ position: "fixed", left: menu.x, top: menu.y, zIndex: 80, minWidth: 232, boxSizing: "border-box", padding: 6, borderRadius: 12,
            background: "rgba(9,26,16,0.97)", border: "1.5px solid rgba(46,107,64,0.6)", boxShadow: "0 12px 30px rgba(0,0,0,0.45)" }}>
          <style>{MENU_CSS}</style>
          {done ? (
            <p role="status" style={{ margin: 0, padding: "9px 12px", fontSize: 15, fontWeight: 600, color: "#A8C5A0" }}>{done}</p>
          ) : (
            <>
              <button type="button" role="menuitem" ref={first} className="sq-menu-item" onClick={save}>Save image to Downloads</button>
              {canCopy && <button type="button" role="menuitem" className="sq-menu-item" onClick={() => void copy()}>Copy image</button>}
            </>
          )}
        </div>,
        document.body,
      )}
    </>
  );
}

function useFlash(): [string | null, (s: string) => void] {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<number | null>(null);
  const flash = useCallback((s: string) => {
    setMsg(s);
    if (t.current) window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setMsg(null), 1800);
  }, []);
  useEffect(() => () => { if (t.current) window.clearTimeout(t.current); }, []);
  return [msg, flash];
}

async function copyText(s: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(s); return true; } catch { /* fall through */ }
  try {
    const ta = document.createElement("textarea");
    ta.value = s; ta.style.position = "fixed"; ta.style.opacity = "0"; ta.style.fontSize = "16px";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch { return false; }
}

// ── the calculating screen: a triangle and a dot that settles ───────────────
function Calculating({ onDone }: { onDone: () => void }) {
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const lines = ["Checking the calendar of saints…", "Weighing what you chose…", "Finding who you\u2019re closest to…"];
  const [i, setI] = useState(0);
  useEffect(() => {
    const total = reduce ? 500 : 2600;
    const a = window.setInterval(() => setI((x) => Math.min(x + 1, lines.length - 1)), total / lines.length);
    const b = window.setTimeout(onDone, total);
    return () => { window.clearInterval(a); window.clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 28, textAlign: "center" }}>
      <style>{"@keyframes sq-drift{0%{transform:translate(0,0)}25%{transform:translate(46px,70px)}50%{transform:translate(-40px,52px)}75%{transform:translate(-8px,10px)}100%{transform:translate(0,38px)}}@media (prefers-reduced-motion: reduce){.sq-dot{animation:none!important}}"}</style>
      <svg width={240} height={210} viewBox="0 0 240 210" role="img" aria-label="Finding your saint">
        <polygon points="120,14 22,186 218,186" fill="rgba(168,197,160,0.12)" stroke="rgba(168,197,160,0.75)" strokeWidth={2.5} strokeLinejoin="round" />
        <g className="sq-dot" style={{ animation: "sq-drift 2.6s ease-in-out both" }}>
          <circle cx={120} cy={92} r={11} fill={WARM} stroke="#091A10" strokeWidth={4} />
        </g>
      </svg>
      <p style={{ margin: 0, fontSize: 19, fontWeight: 600, color: WARM, minHeight: 28 }}>{lines[i]}</p>
      <button type="button" onClick={onDone} style={{ ...chip, background: "transparent" }}>Skip</button>
    </div>
  );
}

// ── the check-in every few questions ────────────────────────────────────────
function Checkpoint({ answered, r, onContinue }: { answered: number; r: QuizResult; onContinue: () => void }) {
  const line = "Halfway there. Here\u2019s where you\u2019re leaning so far, and plenty can still change.";
  const left = N - answered;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
      <div className="sq-in">
        <p style={eyebrow}>So far &middot; {answered} of {N}</p>
        <PhoebeSays>{line} {left === 1 ? "One question to go." : `${left} questions to go.`}</PhoebeSays>
      </div>
      <section aria-label="Closest so far" className="sq-in" style={fadeAt(120)}>
        <p style={eyebrow}>Closest so far</p>
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {r.top.slice(0, 3).map((id, i) => {
            const s = saintById(id)!;
            return (
              <li key={id} style={{
                display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "12px 14px", borderRadius: 14,
                background: i === 0 ? "rgba(46,107,64,0.5)" : "rgba(46,107,64,0.12)",
                border: `1.5px solid ${i === 0 ? "rgba(168,197,160,0.9)" : "rgba(46,107,64,0.45)"}`,
              }}>
                <span style={{ fontSize: i === 0 ? 19 : 17, fontWeight: 700, minWidth: 0 }}>{s.name}</span>
                <span style={{ flexShrink: 0, fontSize: 13, fontWeight: 600, color: SAGE, whiteSpace: "nowrap" }}>{s.leaf.kind === "famous" ? s.leaf.who : s.when}</span>
              </li>
            );
          })}
        </ol>
      </section>
      <div className="sq-in" style={fadeAt(240)}><TraitBars r={r} title="Your traits so far" /></div>
      <div className="sq-in" style={fadeAt(360)}>
        <button type="button" style={primaryBtn} onClick={onContinue}>Keep going<CtaArrow /></button>
      </div>
    </div>
  );
}

// ── the result ───────────────────────────────────────────────────────────────
/** An answer as quoted back: in curly quotes, unless it is already a quotation. */
const quoted = (t: string) => (t.startsWith("\u201C") ? t : `\u201C${t}\u201D`);
const joinAnd = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

/**
 * For each person in the result, the taker's own answers that led there; one
 * answer is quoted again only when nothing else pointed that way. Only for the
 * person who took it: a shared link carries no answers.
 */
function whyLines(answers: number[] | null, ids: string[]): Record<string, string> {
  if (!answers) return {};
  const used = new Set<string>();
  const out: Record<string, string> = {};
  ids.forEach((id, i) => {
    const ranked = answersPointingTo(answers, id);
    const want = i === 0 ? 3 : 2;
    const fresh = ranked.filter((t) => !used.has(t)).slice(0, want);
    const pick = fresh.length ? fresh : ranked.slice(0, want);
    pick.forEach((t) => used.add(t));
    if (pick.length) out[id] = joinAnd(pick.map(quoted));
  });
  return out;
}

function WhyLine({ text, size = 14.5 }: { text: string | undefined; size?: number }) {
  if (!text) return null;
  return (
    <p style={{ margin: "8px 0 0", fontSize: size, lineHeight: 1.45, color: "rgba(240,237,230,0.85)" }}>
      <span style={{ color: SAGE, fontWeight: 600 }}>Your answers that led here: </span>{text}
    </p>
  );
}

/**
 * Their life on the feast calendar, where they have one (owner, 2026-12-17: "if
 * there's a life, have it say read, learn more"): Forward Movement's page for their
 * day, opened in the reader the way the saints row on Home opens it.
 */
const OWN_LIFE_PAGE: Record<string, { name: string; url: string }> = {
  // They share July 29 with Mary and Martha of Bethany, whose page the date opens.
  eleven: { name: "The Philadelphia Eleven", url: "https://prayer.forwardmovement.org/calendar/philadelphia-eleven" },
};
function lifeOf(id: string): Commemoration | null {
  const s = saintById(id);
  if (!s || s.leaf.kind !== "feast") return null;
  const { month, day } = s.leaf;
  const c = allCommemorations().find((x) => x.month === month && x.day === day);
  if (!c?.url) return null;
  const own = OWN_LIFE_PAGE[id];
  return own ? { ...c, ...own } : c;
}

function ReadLife({ id }: { id: string }) {
  const c = lifeOf(id);
  if (!c) return null;
  return (
    <button type="button" onClick={() => openLife(c)} style={{ ...chip, marginTop: 12, padding: "8px 14px", fontSize: 14 }}>
      Read and learn more<CtaArrow />
    </button>
  );
}

function SaintLine({ id, you, why }: { id: string; you?: boolean; why?: string }) {
  const s = saintById(id)!;
  return (
    <div style={{ ...panel, padding: "14px 16px" }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: WARM, minWidth: 0 }}>{s.name}{you && <span style={{ marginLeft: 8, fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: "#0B2414", background: GOOD, borderRadius: 999, padding: "2px 8px", verticalAlign: "middle" }}>You</span>}</p>
        <span style={{ flexShrink: 0, fontSize: 13, fontWeight: 600, color: SAGE, whiteSpace: "nowrap" }}>{s.when}</span>
      </div>
      <p style={{ margin: "4px 0 0", fontSize: 14.5, lineHeight: 1.45, color: "rgba(240,237,230,0.8)" }}>{s.desc}</p>
      <WhyLine text={why} />
      <ReadLife id={id} />
    </div>
  );
}

/**
 * Share your result: the LINK, never the picture. Messages, WhatsApp and the rest
 * build their preview card (this person's card, from the server) from a link sent as
 * a link (owner, 2026-12-18: "we need a social preview and imessage preview when
 * people share the quiz"). A picture with the link inside its text arrives as a photo
 * and a line of text, with no preview. The picture itself is Save image.
 */
async function shareResultLink(r: QuizResult, flash: (s: string) => void): Promise<void> {
  const url = resultUrl(r);
  const text = shareText(r);
  const detail = { title: "Which Episcopal saint are you?", text, url };
  if (isNativeShell()) { window.dispatchEvent(new CustomEvent("phoebe:share", { detail })); return; }
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
  try {
    if (nav.share) { await nav.share(detail); return; }
  } catch { return; /* cancelled */ }
  flash((await copyText(`${text}\n${url}`)) ? "Copied to post" : "Copy failed");
}

/**
 * SAVE THE PICTURE: the share sheet with the card in it, where Save Image is (owner,
 * 2026-12-18: "it should bring up the ui that lets you save an image not download").
 * In the app, native-shell hands it to PhoebeImageShare; on the web, navigator.share
 * with the file. Only a browser with no share sheet for files (most desktops)
 * downloads it. Both result screens use this one function: the reveal's Save picture
 * button and the full result's Save image are the same act on the same picture.
 */
async function saveCardImage(r: QuizResult, img: { url: string; blob: Blob }): Promise<void> {
  const name = cardFileName(r);
  if (isNativeShell()) {
    const data = await new Promise<string>((resolve) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).replace(/^data:[^,]*,/, ""));
      fr.onerror = () => resolve("");
      fr.readAsDataURL(img.blob);
    });
    if (data) window.dispatchEvent(new CustomEvent("phoebe:share-image", { detail: { data } }));
    return;
  }
  const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void>; canShare?: (d: ShareData) => boolean };
  const file = new File([img.blob], name, { type: "image/png" });
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file] }); } catch { /* cancelled */ }
    return;
  }
  const a = document.createElement("a");
  a.href = img.url;
  a.download = name;
  a.click();
}

function ShareBar({ r, img, flash }: { r: QuizResult; img: ReturnType<typeof useCardImage>; flash: (s: string) => void }) {
  const native = isNativeShell();
  const url = resultUrl(r);
  const text = shareText(r);
  const q = encodeURIComponent;
  const canSave = !!img && img !== "failed";
  const share = () => shareResultLink(r, flash);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <button type="button" onClick={() => void share()} style={primaryBtn}>Share your result<CtaArrow /></button>
      {/* Equal cells on a grid, so the rows line up (owner, 2026-12-17: "the share
          buttons are randomly aligned"). */}
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${canSave ? 3 : 2}, minmax(0, 1fr))`, gap: 8 }}>
        <button type="button" style={cell} onClick={async () => flash((await copyText(`${text}\n${url}`)) ? "Copied to post" : "Copy failed")}>Copy to post</button>
        <button type="button" style={cell} onClick={async () => flash((await copyText(url)) ? "Link copied" : "Copy failed")}>Copy link</button>
        {img && img !== "failed" && <button type="button" style={cell} onClick={() => void saveCardImage(r, img)}>Save image</button>}
      </div>
      {!native && (
        <div>
          <p style={{ ...eyebrow, margin: "4px 0 8px" }}>Post to</p>
          {/* Two by two on a phone (four across crowds "WhatsApp" at 375px), four across from 420px. */}
          <style>{".sq-social{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}@media (min-width:420px){.sq-social{grid-template-columns:repeat(4,minmax(0,1fr))}}"}</style>
          <div className="sq-social">
            <a style={cell} target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?text=${q(text)}&url=${q(url)}`}>X</a>
            <a style={cell} target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${q(url)}`}>Facebook</a>
            <a style={cell} target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${q(`${text}\n${url}`)}`}>WhatsApp</a>
            <a style={cell} target="_blank" rel="noopener noreferrer" href={`https://www.threads.net/intent/post?text=${q(`${text}\n${url}`)}`}>Threads</a>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Where Phoebe asks for the sign-up and the app: the end of the quiz. Shown to
 * everyone, signed in or not (owner, 2026-12-18: "If I am signed in I should see
 * the message on the saint quiz inviting people to use Phoebe"); someone signed
 * in gets "Back to Phoebe" where a guest gets the sign-up.
 */
function JoinPhoebe() {
  const { user, isLoading } = useAuth();
  const native = isNativeShell();
  const guest = isDeviceLocalGuest(user);
  if (isLoading) return <div style={{ minHeight: 8 }} />;
  return (
    <section aria-labelledby="sq-join" style={{ ...panel, borderRadius: 22, padding: "22px 20px", background: "rgba(12,36,23,0.55)", border: "1.5px solid rgba(110,180,130,0.4)" }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 14 }}>
        <img src="/brand/phoebe-character-420.png" alt="" aria-hidden width={74} style={{ width: 74, height: "auto", flexShrink: 0 }} />
        <div style={{ minWidth: 0, paddingBottom: 4 }}>
          <p style={{ ...eyebrow, margin: 0 }}>Phoebe Daily Prayer</p>
          <h2 id="sq-join" style={{ margin: "4px 0 0", fontSize: 22, fontWeight: 700, letterSpacing: "-0.015em", lineHeight: 1.2 }}>Pray with Phoebe</h2>
        </div>
      </div>
      <p style={{ margin: "14px 0 18px", fontSize: 16, lineHeight: 1.5, color: "rgba(240,237,230,0.85)" }}>
        Phoebe is a daily prayer app for Episcopalians: Morning and Evening Prayer, Compline, the day&rsquo;s readings, and a short quiz each day.{guest && " Sign up to keep your place on every device."}
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {guest
          ? <Link href="/signin" style={primaryBtn}>Sign up to use Phoebe<CtaArrow /></Link>
          : <Link href="/dashboard" style={primaryBtn}>Back to Phoebe<CtaArrow /></Link>}
        {!native && (
          <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" style={ghostBtn}>Get the Phoebe app<CtaArrow /></a>
        )}
      </div>
    </section>
  );
}

function TraitBars({ r, title = "Your traits" }: { r: QuizResult; title?: string }) {
  return (
    <section aria-label={title} style={panel}>
      <p style={eyebrow}>{title}</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {r.traits.map((k, i) => {
          const v = r.pct[i] ?? 0;
          return (
            <div key={k} style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ width: 32, height: 32, borderRadius: "50%", background: "rgba(240,237,230,0.1)", display: "grid", placeItems: "center", flexShrink: 0 }}><Glyph k={k} size={18} /></span>
              <span style={{ width: 118, fontSize: 15, fontWeight: 600, flexShrink: 0 }}>{TRAIT_WORD[k]}</span>
              <span style={{ flex: 1, height: 12, borderRadius: 999, background: "rgba(240,237,230,0.12)", overflow: "hidden" }}>
                <span style={{ display: "block", height: "100%", width: `${Math.max(6, v)}%`, borderRadius: 999, background: GOOD }} />
              </span>
              <span style={{ width: 40, textAlign: "right", fontSize: 14, color: SAGE, fontVariantNumeric: "tabular-nums" }}>{v}%</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Compare({ r, friend, flash, invite: withInvite = true }: { r: QuizResult; friend: QuizResult | null; flash: (s: string) => void; invite?: boolean }) {
  const invite = `${SITE}${RESULT_PATH}?with=${resultCode(r)}`;
  const me = saintById(r.top[0])!;
  let side: React.ReactNode = null;
  if (friend) {
    const them = saintById(friend.top[0])!;
    // Their three biggest each: with all five, nearly everyone would overlap.
    const shared = r.traits.slice(0, 3).filter((t) => friend.traits.slice(0, 3).includes(t));
    const overlap = r.top.filter((id) => friend.top.includes(id));
    side = (
      <div style={{ ...panel, margin: "0 0 16px", padding: "14px 16px", borderRadius: 16, background: "rgba(46,107,64,0.32)", border: "1.5px solid rgba(110,180,130,0.4)" }}>
        <p style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>You, {me.short}. Them, {them.short}.</p>
        <p style={{ margin: "6px 0 0", fontSize: 15, lineHeight: 1.5, color: "rgba(240,237,230,0.85)" }}>
          {shared.length
            ? `You both lean on ${shared.map((t) => TRAIT_WORD[t]).join(" and ")}.`
            : "Your three biggest traits don't overlap, which makes for a good conversation."}
          {overlap.length ? ` ${saintById(overlap[0]!)!.short} is on both your lists.` : ""}
        </p>
      </div>
    );
  }
  return (
    <section aria-label="Compare" style={panel}>
      <p style={eyebrow}>Compare</p>
      {side}
      {withInvite && (
        <>
          <p style={{ margin: "0 0 12px", fontSize: 16, lineHeight: 1.5, color: "rgba(240,237,230,0.85)" }}>
            Invite someone from your parish. When they finish, they&rsquo;ll see how close your saints are.
          </p>
          <button type="button" style={ghostBtn} onClick={async () => flash((await copyText(invite)) ? "Invite link copied" : "Copy failed")}>Copy my invite link</button>
        </>
      )}
    </section>
  );
}

// Grouped by what kind of person they are (owner, 2026-12-17: the pool grew past the
// feast calendar to famous Episcopalians, so the grid says which is which).
const SAINT_GROUPS: { title: string; test: (s: (typeof SAINTS)[number]) => boolean }[] = [
  { title: "Saints of the feast calendar", test: (s) => s.leaf.kind === "feast" },
  { title: "Remembered", test: (s) => s.leaf.kind === "remembered" },
  { title: "Living witnesses", test: (s) => s.leaf.kind === "living" },
  { title: "Famous Episcopalians and Anglicans", test: (s) => s.leaf.kind === "famous" },
];

function AllSaints({ mine, theirs = null }: { mine: string | null; theirs?: string | null }) {
  return (
    <section aria-label={`All ${SAINTS.length} people in the quiz`}>
      <p style={eyebrow}>Everyone in this quiz</p>
      {SAINT_GROUPS.map((g) => {
        const people = SAINTS.filter(g.test);
        if (people.length === 0) return null;
        return (
          <div key={g.title} style={{ marginTop: 14 }}>
            <p style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 600, color: "rgba(240,237,230,0.8)" }}>{g.title} · {people.length}</p>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
              {people.map((s) => (
                <li key={s.id} style={{
                  padding: "12px 14px", borderRadius: 14,
                  background: s.id === mine ? "rgba(46,107,64,0.6)" : s.id === theirs ? "rgba(46,107,64,0.36)" : "rgba(46,107,64,0.12)",
                  border: `1.5px solid ${s.id === mine || s.id === theirs ? "rgba(168,197,160,0.9)" : "rgba(46,107,64,0.45)"}`,
                }}>
                  <p style={{ margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>{s.short}</p>
                  <p style={{ margin: "3px 0 0", fontSize: 12.5, color: SAGE }}>{s.id === mine ? "You · " : s.id === theirs ? "Them · " : ""}{s.leaf.kind === "famous" ? s.leaf.who : s.when}</p>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <p style={{ margin: "14px 0 0", fontSize: 14.5, lineHeight: 1.5, color: "rgba(240,237,230,0.7)" }}>
        Many of the feast-day saints&rsquo; lives are in the <Link href="/saints-course" style={{ color: WARM, fontWeight: 600 }}>Saints of the Church</Link> course.
      </p>
    </section>
  );
}

/**
 * YOUR RESULT, AS THE PICTURE (owner, 2026-12-19: "I've already had 2 people, instead
 * of sending me the picture or their link, send me this screenshot. What if there's a
 * preliminary page, it does the loading, and then it kind of rises this, fades this
 * up, your result, and the background … a lighter green than the current background
 * … 2 buttons under: share your result or see full details" — and, of a first try
 * that set the result out as text: "No, I need the picture on that first result
 * screen. So it's like more clear that it's the picture to share … I just show the
 * picture, not any of this text. Like, here's your result. Like, it fades up, ta-da").
 *
 * After the calculating screen: a lighter-green band under the app's top bar,
 * "Here's your result", and the card — the same picture Save image keeps — rising
 * into it once it is drawn, then the buttons: share, save the picture, see the full
 * details. No other text: the card carries the
 * name, the traits, the address and the QR code, so a screenshot of this screen is
 * the picture. Everything else is behind "See full details". Your own result only;
 * someone else's link opens on the full page, as theirs.
 *
 * FULL SCREEN, NO TOP BAR (owner, 2026-12-19: "just don't show the top Phoebe bar or
 * something, and then make sure this background goes to full screen"): the page uses
 * Layout's chromeless mode while this shows — the app's bar gives way to one ✕, which
 * opens the full details — and the green is a layer of LAYOUT'S ROOT, not of this
 * section: nothing between them is positioned, so `position:absolute; inset:0`
 * resolves to that root (the whole page, under the status bar too) and `z-index:-1`
 * paints it inside the root's isolation, over its #091A10 and under everything else.
 * Don't give .sq-reveal or the page's wrappers a position, transform or isolation,
 * or the green shrinks back to a band. Never position:fixed (iOS WebView). The
 * section is the screen less the ✕ row and the page's paddings, so it doesn't scroll.
 */
/** A box the card's shape, as padding on its own width (60%: 900 over 1500). */
const CARD_BOX_PAD = `${(CARD_H / CARD_W) * 100}%`;

const REVEAL_CSS = [
  "@keyframes sq-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}",
  "@keyframes sq-wash{from{opacity:0}to{opacity:1}}",
  "@keyframes sq-tada{0%{opacity:0;transform:translateY(28px) scale(.9)}65%{opacity:1;transform:translateY(-4px) scale(1.02)}100%{opacity:1;transform:none}}",
  ".sq-reveal{padding:0 18px;min-height:calc(var(--app-dvh, 100dvh) - var(--top-chrome, 0px) - 128px);display:flex;flex-direction:column;justify-content:center;gap:22px}",
  ".sq-reveal-wash{position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,#35784C 0%,#2B6440 50%,#22523A 100%);animation:sq-wash 700ms ease-out both}",
  ".sq-up{animation:sq-rise 600ms cubic-bezier(.2,.7,.2,1) both}",
  ".sq-tada{animation:sq-tada 900ms cubic-bezier(.2,.75,.25,1) both}",
  "@media (prefers-reduced-motion: reduce){.sq-up,.sq-tada,.sq-reveal-wash{animation:none!important}}",
].join("");
const riseAt = (ms: number): React.CSSProperties => ({ animationDelay: `${ms}ms` });

function Reveal({ r, onDetails }: { r: QuizResult; onDetails: () => void }) {
  const img = useCardImage(r);
  const [msg, flash] = useFlash();
  // The picture rises once it has been drawn and decoded, not before (an empty frame
  // rising would be the ta-da with nothing in it). The buttons follow it.
  const [ready, setReady] = useState(false);
  const s = saintById(r.top[0])!;
  const shown = ready || img === "failed";
  return (
    <section className="sq-reveal" aria-label={`Your result: ${s.name}`}>
      <style>{REVEAL_CSS}</style>
      <div className="sq-reveal-wash" aria-hidden />
      <h1 className="sq-up" style={{ ...riseAt(150), margin: 0, textAlign: "center", fontSize: 32, fontWeight: 700, letterSpacing: "-0.02em" }}>
        Here&rsquo;s your result
      </h1>
      {/* The card's 5:3 box takes its height from its WIDTH (padding-top 60%), and every
          child is pinned inside it. Not aspect-ratio: Safari sized that box from its height
          in this flex column and ran the card wider than the buttons, off to the right
          (owner, 2026-12-19, desktop Safari: "Something happened where its off kilter"). */}
      <div style={{ position: "relative", width: "100%", height: 0, paddingTop: CARD_BOX_PAD, flexShrink: 0 }}>
        {!shown && (
          <p className="sq-up" style={{ ...riseAt(400), position: "absolute", inset: 0, margin: 0, display: "grid", placeItems: "center", fontSize: 15, color: "rgba(240,237,230,0.75)" }}>
            Drawing your card&hellip;
          </p>
        )}
        {img && img !== "failed" && (
          <CardImg img={img} name={cardFileName(r)} alt={`I am ${s.name}. ${s.desc}`} onLoad={() => setReady(true)}
            className={ready ? "sq-tada" : undefined}
            style={{ position: "absolute", inset: 0, display: "block", width: "100%", height: "100%", borderRadius: 14, opacity: ready ? undefined : 0,
              boxShadow: "0 18px 40px rgba(4,14,8,0.45), 0 2px 6px rgba(4,14,8,0.3)" }} />
        )}
        {img === "failed" && (
          // The card couldn't be drawn here: the same answer, in words, on a card.
          <div className="sq-tada" style={{ position: "absolute", inset: 0, boxSizing: "border-box", padding: 24, borderRadius: 14, background: "#16402A", display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <p style={{ margin: 0, fontSize: 15, color: "rgba(240,237,230,0.8)" }}>I am</p>
            <p style={{ margin: "4px 0 8px", fontSize: 30, fontWeight: 700, lineHeight: 1.1 }}>{s.name}</p>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.45, color: "rgba(240,237,230,0.9)" }}>{s.desc}</p>
          </div>
        )}
      </div>
      <div className={shown ? "sq-up" : undefined} style={{ ...riseAt(650), opacity: shown ? undefined : 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <button type="button" disabled={!shown} onClick={() => void shareResultLink(r, flash)} style={primaryBtn}>Share your result<CtaArrow /></button>
        {/* SAVE PICTURE, in between (owner, 2026-12-19: "Do a third button in between
            that says save picture, and then it brings up the save picture UI"). It
            opens the platform's save-an-image sheet on the picture above, the same
            act as the full result's Save image. It is only here once the card has
            been drawn: there is nothing to save before that, and the card can fail
            to draw, in which case the two buttons stand as they did. */}
        {img && img !== "failed" && (
          <button type="button" disabled={!shown} onClick={() => void saveCardImage(r, img)} style={{ ...ghostBtn, border: "2px solid rgba(240,237,230,0.4)" }}>Save picture</button>
        )}
        <button type="button" disabled={!shown} onClick={onDetails} style={{ ...ghostBtn, border: "2px solid rgba(240,237,230,0.4)" }}>See full details</button>
        <p aria-live="polite" style={{ margin: 0, minHeight: 20, fontSize: 14, fontWeight: 600, textAlign: "center" }}>{msg ?? ""}</p>
      </div>
    </section>
  );
}

/**
 * A result. SOMEONE ELSE'S, when it came in a link (owner, 2026-12-19: "have the page
 * … not display the result like it was their own result but the result of the other
 * person" · "there should be no share buttons until they take the quiz"): said as
 * theirs, with no share, Save image or invite, and the way in is to take the quiz.
 * Someone who has a result of their own sees the two compared and a way back to theirs.
 */
function Result({ r, answers, friend, shared, mine = null, onRetake, onSeeMine }: { r: QuizResult; answers: number[] | null; friend: QuizResult | null; shared: boolean; mine?: QuizResult | null; onRetake: () => void; onSeeMine?: () => void }) {
  const img = useCardImage(r);
  const [msg, flash] = useFlash();
  const s = saintById(r.top[0])!;
  const why = useMemo(() => whyLines(answers, r.top), [answers, r]);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
      <div>
        {shared && (
          <div style={{ marginBottom: 18 }}>
            <p style={{ ...eyebrow, marginBottom: 6 }}>Someone shared their saint with you</p>
            {mine && onSeeMine
              ? <button type="button" onClick={onSeeMine} style={primaryBtn}>See your own result<CtaArrow /></button>
              // Not taken it yet (owner, 2026-12-19: "it shouldn't be see your own result. It
              // should be find out who you are").
              : <button type="button" onClick={onRetake} style={primaryBtn}>Find out who you are<CtaArrow /></button>}
          </div>
        )}
        {/* The card is a picture made to post; on a phone its words are small, so the same
            answer is here as real text first. */}
        <div style={{ marginBottom: 18 }}>
          <p style={{ ...eyebrow, marginBottom: 6 }}>{shared ? "Their saint" : "You are"}</p>
          <h1 style={{ margin: 0, fontSize: 36, lineHeight: 1.1, fontWeight: 700, letterSpacing: "-0.02em", textWrap: "balance" as React.CSSProperties["textWrap"] }}>{s.name}</h1>
          <p style={{ margin: "10px 0 0", fontSize: 17, lineHeight: 1.5, color: "rgba(240,237,230,0.85)" }}>{s.desc}</p>
          <WhyLine text={why[s.id]} size={16} />
          <ReadLife id={s.id} />
        </div>
        {/* Height from width, children pinned: see Reveal's card box for why not aspect-ratio. */}
        <div style={{ position: "relative", width: "100%", height: 0, paddingTop: CARD_BOX_PAD, flexShrink: 0, borderRadius: 14, overflow: "hidden", background: "#1B4A31", border: "1px solid rgba(168,197,160,0.25)", boxSizing: "border-box" }}>
          {img && img !== "failed" ? (
            <CardImg img={img} name={cardFileName(r)} alt={`I am ${s.name}. ${s.desc}`} style={{ position: "absolute", inset: 0, display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
          ) : img === "failed" ? (
            <div style={{ position: "absolute", inset: 0, padding: 24 }}>
              <p style={{ margin: 0, fontSize: 14, color: SAGE }}>I am</p>
              <p style={{ margin: "4px 0 8px", fontSize: 30, fontWeight: 700 }}>{s.name}</p>
              <p style={{ margin: 0, fontSize: 16, color: "#CFE0CB" }}>{s.desc}</p>
            </div>
          ) : (
            <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: SAGE, fontSize: 15 }}>{shared ? "Drawing their card" : "Drawing your card"}&hellip;</div>
          )}
        </div>
        {/* Sharing is for your own result only. */}
        {!shared && (
          <>
            <div style={{ marginTop: 18 }}><ShareBar r={r} img={img} flash={flash} /></div>
            <p aria-live="polite" style={{ margin: "10px 0 0", minHeight: 20, fontSize: 14, color: GOOD, fontWeight: 600 }}>{msg ?? ""}</p>
          </>
        )}
      </div>

      {/* Theirs beside yours, when you have one. */}
      {shared && mine && <Compare r={mine} friend={r} flash={flash} invite={false} />}

      <TraitBars r={r} title={shared ? "Their traits" : "Your traits"} />

      <section aria-label="Also close to">
        <p style={eyebrow}>Also close to</p>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {r.top.slice(1).map((id) => <SaintLine key={id} id={id} why={why[id]} />)}
        </div>
      </section>

      <JoinPhoebe />

      {!shared && <Compare r={r} friend={friend} flash={flash} />}

      <AllSaints mine={shared ? (mine?.top[0] ?? null) : r.top[0]} theirs={shared ? r.top[0] : null} />
      {/* THE SAINTS COURSE, as Learn offers it on the home (owner, 2026-12-17: "on the
          Saint quiz page, there should be at the bottom or somewhere a hero like it
          shows up on the home screen of Learn About the Saints"). */}
      <SaintsCourseInviteCard />

      {!shared ? (
        <button type="button" onClick={onRetake} style={ghostBtn}>Take the quiz again</button>
      ) : mine && onSeeMine ? (
        <button type="button" onClick={onSeeMine} style={ghostBtn}>See your own result</button>
      ) : (
        <button type="button" onClick={onRetake} style={primaryBtn}>Find out who you are<CtaArrow /></button>
      )}
    </div>
  );
}

// ── the page ─────────────────────────────────────────────────────────────────
/**
 * "DOWNLOAD PHOEBE FOR IPHONE", once the quiz is done (owner, 2026-12-20: "when
 * someone's done the saint quiz on the website, do a pop-up at the bottom that says
 * download Phoebe for iPhone" · "We want that to lead better to downloads of the
 * app"). ON THE FULL DETAILS PAGE, never the picture (owner, same day: "No put it on
 * the next page with the details") — the picture keeps its Share / Save picture /
 * See full details to itself. On the website only: never in the app, an installed
 * web app, or on Android (there's no iPhone app to give them). It rises from the
 * bottom a moment after the details open. On an iPhone, "Get" opens the App Store;
 * on a computer the App Store can't install an iPhone app, so it shows a QR code to
 * scan with the phone instead.
 *
 * "Not now" (or Get) puts it away for THIS result; finishing the quiz again brings it
 * back. While it can show, the page ends in a spacer as tall as the prompt
 * (`appPromptRoom`), so the last of the details can always be scrolled clear of it;
 * the spacer stays after "Not now" so the page doesn't jump. /saint-quiz is in
 * lib/immersiveRoutes, so none of the app's other bottom banners show here.
 */
const APP_PROMPT_KEY = "phoebe:saint-quiz:app-prompt";
const APP_PROMPT_DELAY_MS = 1500;
/** The screen the prompt takes, with its margin: the iPhone row, and the computer's taller QR row. */
const appPromptRoom = (kind: AppPromptKind) => (kind === "computer" ? 146 : 104);

type AppPromptKind = "iphone" | "computer";
function appPromptKind(): AppPromptKind | null {
  if (typeof window === "undefined" || typeof navigator === "undefined") return null;
  if (isNativeShell() || isAndroidDevice()) return null;
  try {
    if (window.matchMedia?.("(display-mode: standalone)")?.matches || (navigator as Navigator & { standalone?: boolean }).standalone) return null;
  } catch { /* not installed */ }
  const ua = navigator.userAgent;
  const ios = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return ios ? "iphone" : "computer";
}

function AppPrompt({ kind, onDismiss }: { kind: AppPromptKind; onDismiss: () => void }) {
  const text: React.CSSProperties = { margin: 0, fontFamily: FONT };
  return (
    <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50, padding: "0 14px max(14px, env(safe-area-inset-bottom))", display: "flex", justifyContent: "center", pointerEvents: "none" }}>
      <style>{"@keyframes sq-app-up{from{opacity:0;transform:translateY(40px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion: reduce){.sq-app{animation:none!important}}"}</style>
      <section className="sq-app" aria-label="Download Phoebe for iPhone"
        style={{ pointerEvents: "auto", width: "100%", maxWidth: 460, boxSizing: "border-box", display: "flex", alignItems: "center", gap: 11, padding: "11px 10px 11px 12px",
          borderRadius: 20, background: "#0F2818", border: "1.5px solid rgba(110,180,130,0.45)", boxShadow: "0 14px 36px rgba(0,0,0,0.55), 0 2px 8px rgba(0,0,0,0.35)",
          color: WARM, animation: "sq-app-up 380ms cubic-bezier(.2,.7,.2,1) both" }}>
        {kind === "computer"
          ? <div style={{ flexShrink: 0, padding: 8, borderRadius: 10, background: "#F0EDE6", lineHeight: 0 }}>
              {/* Big enough to scan off a monitor, with a quiet edge round it. */}
              <QRCodeSVG value={APP_STORE_URL} size={92} level="M" bgColor="#F0EDE6" fgColor="#0B2414" title="QR code for Phoebe on the App Store" />
            </div>
          : <img src="/favicon.png" alt="" aria-hidden width={46} height={46} style={{ width: 46, height: 46, borderRadius: 11, flexShrink: 0, border: "1px solid rgba(46,107,64,0.35)" }} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ ...text, fontSize: 15, fontWeight: 700, lineHeight: 1.25 }}>Download Phoebe for iPhone</p>
          <p style={{ ...text, marginTop: 2, fontSize: 13, lineHeight: 1.35, color: SAGE }}>
            {kind === "computer"
              ? "Scan this with your iPhone’s camera to get the app."
              : "Daily prayer, the readings, and a quiz each day."}
          </p>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {kind === "iphone" && (
            <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" onClick={onDismiss} aria-label="Get Phoebe on the App Store"
              style={{ ...text, padding: "7px 18px", borderRadius: 999, background: GOOD, color: "#0B2414", fontSize: 15, fontWeight: 700, textDecoration: "none", whiteSpace: "nowrap" }}>
              Get
            </a>
          )}
          <button type="button" onClick={onDismiss}
            style={{ ...text, padding: "3px 4px", background: "none", border: "none", cursor: "pointer", fontSize: 10.5, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", color: "rgba(143,175,150,0.7)", whiteSpace: "nowrap" }}>
            Not now
          </button>
        </div>
      </section>
    </div>
  );
}

export default function SaintQuizPage() {
  const [, setLocation] = useLocation();
  const [, params] = useRoute<{ code: string }>(`${RESULT_PATH}/r/:code`);
  const search = useSearch();
  // Your own link, opened on your own phone, is your result — not someone else's.
  const ownCodeAtOpen = useMemo(() => loadStored()?.code ?? null, []);
  const sharedResult = useMemo(
    () => (params?.code && params.code !== ownCodeAtOpen ? parseResultCode(params.code) : null),
    [params?.code, ownCodeAtOpen],
  );
  const friendCode = useMemo(() => new URLSearchParams(search).get("with"), [search]);
  const [friend, setFriend] = useState<QuizResult | null>(() => parseResultCode(friendCode));

  const [own, setOwn] = useState<Stored | null>(() => loadStored());
  // Their kept answers, scored again: used only while they still lead to the people
  // kept with them (answers kept from before the questions changed no longer fit).
  // Their own answers are read again only against the questions they answered: after the
  // questions change (Dec 19, 2026), a kept result shows as it was saved, without the
  // "answers that led here" lines, which would otherwise quote answers they never gave.
  const ownRescored = useMemo(() => {
    if (!own || own.sig !== QUIZ_SIG || (own.answers.length !== N && own.answers.length !== N_FURTHER)) return null;
    const was = parseResultCode(own.code);
    const now = scoreAnswers(own.answers);
    return was && was.top.every((id, i) => now.top[i] === id) ? now : null;
  }, [own]);
  const ownResult = useMemo(() => ownRescored ?? parseResultCode(own?.code), [own, ownRescored]);
  // The answers behind their own result, for the "answers that led here" lines.
  const ownAnswers = ownRescored ? own!.answers : null;
  // Your own link opens on your result as made to share; someone else's, on the full page.
  const [view, setView] = useState<View>(() => (params?.code ? (sharedResult ? "result" : "reveal") : "intro"));
  const [answers, setAnswers] = useState<number[]>([]);
  const [draft, setDraft] = useState<number[] | null>(null);

  // A half-finished run is kept on the device for half a day.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as { answers: number[]; at: number; sig?: string };
      const fits = d.sig === QUIZ_SIG && Array.isArray(d.answers)
        && d.answers.every((a, i) => Number.isInteger(a) && a >= 0 && a < (QUESTIONS[i]?.a.length ?? 0));
      if (fits && d.answers.length > 0 && d.answers.length < N && Date.now() - d.at < 12 * 3600 * 1000) setDraft(d.answers);
      else window.localStorage.removeItem(DRAFT_KEY);
    } catch { /* no draft */ }
  }, []);

  useEffect(() => {
    const prev = document.title;
    const shown = view === "reveal" ? ownResult : view === "result" ? (sharedResult ?? ownResult) : null;
    document.title = !shown ? "Which Episcopal saint are you? · Phoebe"
      : sharedResult ? `${saintById(shown.top[0])!.name} · Which Episcopal saint are you? · Phoebe`
      : `I'm ${saintById(shown.top[0])!.name} · Phoebe`;
    return () => { document.title = prev; };
  }, [view, sharedResult, ownResult]);

  const shown: QuizResult | null = view === "result" ? (sharedResult ?? ownResult) : null;
  // The result route lost its result (back button to /saint-quiz with nothing stored): start over, not blank.
  useEffect(() => {
    if ((view === "result" && !shown) || (view === "reveal" && !ownResult)) setView("intro");
  }, [view, shown, ownResult]);

  const [pos, setPos] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [order, setOrder] = useState<number[][]>(() => shuffledOrders());
  const qs = QUESTIONS;
  const total = N;
  const posRef = useRef(0);
  posRef.current = pos;

  const start = (from?: number[]) => {
    setOrder(shuffledOrders());
    setAnswers(from ?? []);
    setPos(Math.min(from?.length ?? 0, N - 1));
    setSelected(null);
    setView("quiz");
    // Taking it from someone's shared result: theirs is compared with yours at the end.
    if (params?.code) {
      if (sharedResult) setFriend(sharedResult);
      setLocation(sharedResult ? `${RESULT_PATH}?with=${resultCode(sharedResult)}` : RESULT_PATH, { replace: true });
    }
    window.scrollTo?.(0, 0);
  };

  /** From someone's shared result to your own. */
  const seeMine = () => {
    if (sharedResult) setFriend(sharedResult);
    setLocation(RESULT_PATH, { replace: true });
    setView("reveal");
    window.scrollTo?.(0, 0);
  };

  // Answer the question in front of them; a beat later, on to the next. Back keeps what they chose.
  const answer = useCallback((ai: number) => {
    const qi = pos;
    setSelected(ai);
    setAnswers((prev) => {
      const next = prev.slice();
      next[qi] = ai;
      try { window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ answers: next, at: Date.now(), sig: QUIZ_SIG })); } catch { /* ignore */ }
      return next;
    });
    window.setTimeout(() => {
      setSelected(null);
      if (posRef.current !== qi) return;  // they went back in the meantime
      if (qi + 1 >= total) { setView("calc"); return; }
      setPos(qi + 1);
      if (isCheckpoint(qi + 1)) setView("checkpoint");
    }, 220);
  }, [pos, total]);

  const back = useCallback(() => {
    setSelected(null);
    // From a check-in, back is the question just answered.
    if (view === "checkpoint") { setPos(Math.max(0, pos - 1)); setView("quiz"); return; }
    if (pos > 0) { setPos(pos - 1); return; }
    setView("intro");
  }, [pos, view]);

  const keepGoing = useCallback(() => { setView("quiz"); window.scrollTo?.(0, 0); }, []);

  // Keys 1–4 answer (in the order shown), the left arrow goes back; at a check-in, Enter or the right arrow goes on.
  useEffect(() => {
    if (view !== "quiz" && view !== "checkpoint") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft") { back(); return; }
      if (view === "checkpoint") {
        if (e.key === "ArrowRight" || (e.key === "Enter" && !(e.target instanceof HTMLButtonElement))) keepGoing();
        return;
      }
      const shown = order[pos] ?? [];
      if (!/^[0-9]$/.test(e.key)) return;
      // 1–9 pick the answer with that number; 0 picks the tenth, where there is one.
      const n = e.key === "0" ? 10 : Number(e.key);
      if (n <= shown.length) answer(shown[n - 1]!);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, answer, back, keepGoing, order, pos]);

  const soFar = useMemo(() => (view === "checkpoint" ? scoreSoFar(answers.slice(0, pos)) : null), [view, answers, pos]);

  const finish = useCallback(() => {
    const full = answers.length >= N && answers.slice(0, N).every((x) => typeof x === "number") ? answers.slice(0, N) : null;
    if (!full) { setView("intro"); return; }
    const r = scoreAnswers(full);
    const stored: Stored = { code: resultCode(r), answers: full, at: Date.now(), sig: QUIZ_SIG };
    saveStored(stored);
    recordTake(full, stored.code, !!friend);
    try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    setOwn(stored);
    setDraft(null);
    setView("reveal");
    window.scrollTo?.(0, 0);
  }, [answers, friend]);

  // "Download Phoebe for iPhone" once the quiz is done (see AppPrompt).
  const appKind = useMemo(() => appPromptKind(), []);
  const [appPutAway, setAppPutAway] = useState<string | null>(() => {
    try { return window.localStorage.getItem(APP_PROMPT_KEY); } catch { return null; }
  });
  const [appPutAwayHere, setAppPutAwayHere] = useState<string | null>(null);
  const resultKey = own ? String(own.at) : null;
  const onOwnResult = !!appKind && !!resultKey && !!ownResult && view === "result";
  const appDue = onOwnResult && appPutAway !== resultKey;
  // The room stays once given, so putting the prompt away doesn't move the page.
  const appRoom = appKind && onOwnResult && (appDue || appPutAwayHere === resultKey) ? appPromptRoom(appKind) : 0;
  const [appShown, setAppShown] = useState(false);
  useEffect(() => {
    if (!appDue) { setAppShown(false); return; }
    const t = window.setTimeout(() => setAppShown(true), APP_PROMPT_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [appDue, resultKey]);
  const putAppAway = () => {
    if (!resultKey) return;
    try { window.localStorage.setItem(APP_PROMPT_KEY, resultKey); } catch { /* private mode: this visit only */ }
    setAppPutAway(resultKey);
    setAppPutAwayHere(resultKey);
  };

  const wide = view === "result";
  const asking = view === "quiz" || view === "checkpoint";
  // The result as a picture has the screen to itself (see Reveal): no top bar, a ✕ to the full details.
  const toDetails = () => { setView("result"); window.scrollTo?.(0, 0); };
  return (
    <Layout chromeless={view === "reveal"} onClose={view === "reveal" ? toDetails : undefined}>
      <style>{FADE_CSS}</style>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", color: WARM, fontFamily: FONT, maxWidth: wide ? 720 : 560, width: "100%", margin: "0 auto" }}>
        {/* Under the app's own header: back, how far along, and the count. */}
        {asking && (
          <div style={{ display: "flex", alignItems: "center", gap: 12, paddingTop: 6 }}>
            <button type="button" aria-label={pos > 0 || view === "checkpoint" ? "Back to the previous question" : "Back"}
              onClick={back}
              style={{ width: 38, height: 38, flexShrink: 0, borderRadius: 999, background: "rgba(46,107,64,0.18)", border: "1px solid rgba(200,212,192,0.2)", color: WARM, fontSize: 18, cursor: "pointer", lineHeight: 1 }}>&#8592;</button>
            <div style={{ flex: 1, height: 12, borderRadius: 999, background: "rgba(240,237,230,0.16)", overflow: "hidden" }}>
              <div style={{ height: "100%", borderRadius: 999, background: GOOD, width: `${(pos / total) * 100}%`, transition: "width 300ms ease" }} />
            </div>
            <span style={{ fontSize: 14, color: WARM, fontWeight: 600, fontVariantNumeric: "tabular-nums", minWidth: 44, textAlign: "right" }}>{view === "checkpoint" ? pos : pos + 1} / {total}</span>
          </div>
        )}

      <div style={{
        flex: 1, display: "flex", flexDirection: "column", padding: asking ? "22px 0 28px" : "8px 0 28px",
      }}>
        {view === "intro" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {friend && (
              <p style={{ margin: 0, padding: "12px 14px", borderRadius: 14, background: "rgba(46,107,64,0.28)", border: "1.5px solid rgba(110,180,130,0.4)", fontSize: 15.5, lineHeight: 1.45 }}>
                A friend is {saintById(friend.top[0])!.name}. Take the quiz to see how close you are.
              </p>
            )}
            <div>
              <p style={eyebrow}>Saints of the feast calendar and witnesses of our time</p>
              <h1 style={{ margin: 0, fontSize: 38, lineHeight: 1.08, fontWeight: 700, letterSpacing: "-0.02em", textWrap: "balance" as React.CSSProperties["textWrap"] }}>Which Episcopal saint are you?</h1>
            </div>
            <PhoebeSays size="large">Answer {N} questions about how you&rsquo;re wired, and I&rsquo;ll find which of {SAINTS.length} Anglican saints, witnesses and famous Episcopalians is closest to you. You&rsquo;ll get your closest and seven close behind. Tell me how you actually are, not how you think you ought to be.</PhoebeSays>
            <p style={{ margin: 0, fontSize: 14.5, color: SAGE }}>About six minutes. Free, and no sign-up.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {draft && (
                <button type="button" style={primaryBtn} onClick={() => start(draft)}>Continue where you left off ({draft.length} / {N})<CtaArrow /></button>
              )}
              <button type="button" style={draft ? ghostBtn : primaryBtn} onClick={() => { try { window.localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ } start(); }}>
                {draft ? "Start over" : "Take the quiz"}{!draft && <CtaArrow />}
              </button>
              {ownResult && (
                <button type="button" style={ghostBtn} onClick={() => { setView("reveal"); window.scrollTo?.(0, 0); }}>
                  Your last result: {saintById(ownResult.top[0])!.short}
                </button>
              )}
            </div>
            <AllSaints mine={ownResult?.top[0] ?? null} />
            <SaintsCourseInviteCard />
            <JoinPhoebe />
          </div>
        )}

        {view === "quiz" && (
          <div key={pos}>
            <div className="sq-in">
              <p style={eyebrow}>{`Question ${pos + 1} of ${total}`}</p>
              <PhoebeSays>{qs[pos]!.q}</PhoebeSays>
            </div>
            <div role="group" aria-label="Answers" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {(order[pos] ?? qs[pos]!.a.map((_, i) => i)).map((ai, di) => (
                <div key={ai} className="sq-in" style={fadeAt(120 + di * 50)}>
                  <Tile keyHint={di + 1} selected={selected === ai || (selected === null && answers[pos] === ai)} onClick={() => answer(ai)}>{qs[pos]!.a[ai]!.text}</Tile>
                </div>
              ))}
            </div>
          </div>
        )}

        {view === "checkpoint" && soFar && <Checkpoint answered={pos} r={soFar} onContinue={keepGoing} />}

        {view === "calc" && <Calculating onDone={finish} />}

        {view === "reveal" && ownResult && (
          <Reveal r={ownResult} onDetails={toDetails} />
        )}

        {view === "result" && shown && (
          <Result
            r={shown}
            answers={sharedResult ? null : ownAnswers}
            friend={friend}
            shared={!!sharedResult}
            mine={sharedResult ? ownResult : null}
            onSeeMine={seeMine}
            onRetake={() => start()}
          />
        )}
        {appRoom > 0 && <div aria-hidden style={{ height: appRoom, flexShrink: 0 }} />}
      </div>
      </div>
      {appShown && appKind && createPortal(<AppPrompt kind={appKind} onDismiss={putAppAway} />, document.body)}
    </Layout>
  );
}
