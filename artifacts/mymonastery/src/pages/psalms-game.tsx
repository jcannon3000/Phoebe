import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { PhoebeSays } from "@/components/PhoebeSays";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { cachedDayGet } from "@/lib/dayContentCache";
import { getPsalmCycle, getSideLevel } from "@/lib/officePrefs";
import { hasPrayedPsalmsToday } from "@/lib/cacReadState";
import { isOfficeLoggedToday } from "@/lib/officeManualLog";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { studyHaptic } from "@/lib/studyWeek";
import {
  buildPsalmsGame,
  recordPsalmsGame,
  readPsalmsGameResults,
  type PsalmText,
  type PsalmQuestion,
} from "@/lib/psalmsGame";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";
const GOOD = "#7FC48A";
const GOOD_BG = "rgba(46,107,64,0.92)";
const MISS = "#E8A6A0";
const MISS_BG = "rgba(92,38,38,0.94)";

/**
 * THE PSALMS GAME (owner, 2026-12-16: "the Psalms appointed for the day …
 * fill in the blank or some other game … build your recommendation").
 *
 * Today's appointed psalms, in the Prayer Book's own words (the 1979
 * Psalter is in the public domain; nothing is generated). Five "finish the
 * verse" questions, split at the Psalter's own asterisk; two "fill in the
 * word"; the misses come back once at the end; then one verse to learn by
 * heart, its words falling away a step at a time. Same tiles, Check sheet
 * and Phoebe as the Daily Quiz, over a leaf.
 */
export default function PsalmsGamePage() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  // POINTS (owner, 2026-12-16): the psalm quiz joins the week's board — 2 for
  // right first time, 1 on the later try, 4 more for a perfect game. Graded
  // here (the game is built on the device); the server bounds and keeps it.
  const [points, setPoints] = useState<{ earned: number; weekPoints: number; perfectBonus?: number } | null>(null);
  const today = useMemo(() => new Date().toLocaleDateString("en-CA"), []);
  // ?office= when a practice handed off (the side it belongs to); else the clock.
  const search = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const fromPractice = search?.get("from") === "practice";
  const office: "morning" | "evening" = useMemo(() => {
    const o = search?.get("office");
    if (o === "morning" || o === "evening") return o;
    return new Date().getHours() >= 15 ? "evening" : "morning";
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // The office prays the office's psalms whatever the Psalter setting, so it
  // says so (?cycle=office); otherwise the person's own cycle.
  const cycle = useMemo(() => (search?.get("cycle") === "office" ? "office" : getPsalmCycle()), []); // eslint-disable-line react-hooks/exhaustive-deps
  const leaf = useMemo(() => (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null), []);

  /**
   * HAVE THEY READ TODAY'S PSALMS YET?
   *
   * Owner, 2026-12-17: "If someone hasn't read the Psalms yet for today and
   * they do the Psalm quiz, it should be showing the Psalms in a slideshow
   * like it's morning Psalms."
   *
   * Four ways to have read them:
   *  - `from=practice` — the psalms practice just handed off to the quiz;
   *  - `read=1` — /psalms handed back after the read-through below;
   *  - the day's Praying-the-Psalms is kept for this side;
   *  - this side's prayer IS the office or the psalms and it is done today,
   *    which means the appointed psalms were prayed inside it. Any other
   *    level (a devotion, a reflection, Examen) does not contain them, so a
   *    finished office flag there proves nothing about the psalms.
   */
  const alreadyRead = useMemo(() => {
    if (fromPractice || search?.get("read") === "1") return true;
    if (hasPrayedPsalmsToday(office)) return true;
    const level = getSideLevel(office);
    return (level === "office" || level === "psalms") && isOfficeLoggedToday(office);
  }, [fromPractice, office]); // eslint-disable-line react-hooks/exhaustive-deps

  const { data, isLoading } = useQuery<{ psalms: PsalmText[] }>({
    queryKey: ["/api/psalms/today", cycle, office, today],
    queryFn: async () => (await cachedDayGet<{ psalms: PsalmText[] }>(`/api/psalms/today?cycle=${cycle}&office=${office}&date=${today}`)) ?? { psalms: [] },
    staleTime: 30 * 60_000,
  });
  const game = useMemo(() => buildPsalmsGame(data?.psalms ?? [], `${today}:${office}`), [data, today, office]);

  type Stage = "intro" | "q" | "retryIntro" | "heart" | "result";
  const [stage, setStage] = useState<Stage>("intro");
  const [queue, setQueue] = useState<number[]>([]);
  const [pos, setPos] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  /** Per question: 2 right first time, 1 right on the second try, 0 missed. */
  const [marks, setMarks] = useState<number[]>([]);
  const [heartStep, setHeartStep] = useState(0);
  /** Per blank, the chip index placed there, or -1 while it is empty. */
  const [heartPlaced, setHeartPlaced] = useState<number[]>([]);
  /** A chip being dragged: where it came from (a blank, or -1 the bank),
   *  where the finger is, and the blank it would land in. */
  const [drag, setDrag] = useState<{ chip: number; from: number; x: number; y: number; over: { slot: number; after: boolean } | "bank" | null } | null>(null);
  const dragStart = useRef<{ chip: number; from: number; sx: number; sy: number; moved: boolean } | null>(null);
  // Today's game, if already played (owner, 2026-12-16: "if they've already
  // done it, somehow indicate that they've done it").
  const doneToday = useMemo(() => readPsalmsGameResults()[today], [today]);
  const [heartChecked, setHeartChecked] = useState(false);

  // From a practice, the routine is where you came from; from the menu, Learn.
  const close = () => { studyHaptic("light"); setLocation(fromPractice ? "/dashboard" : "/menu/learn"); };

  const shell = (body: React.ReactNode, foot?: React.ReactNode) => (
    <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)", background: "#091A10", color: WARM, fontFamily: FONT, display: "flex", flexDirection: "column" }}>
      {leaf && (
        <>
          <img src={leaf} alt="" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.4, zIndex: -1 }} />
          <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, background: "linear-gradient(180deg, rgba(8,22,15,0.45) 0%, rgba(8,22,15,0.62) 38%, rgba(8,22,15,0.80) 100%)" }} />
        </>
      )}
      <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "calc(var(--safe-top, env(safe-area-inset-top)) + 14px) 18px 0" }}>
        <button type="button" aria-label="Close" onClick={close}
          style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 999, border: "1px solid rgba(46,107,64,0.5)", background: "rgba(9,26,16,0.3)", color: WARM, fontSize: 18, cursor: "pointer" }}>
          ✕
        </button>
        {stage === "q" && game && (
          <div style={{ flex: 1, height: 12, borderRadius: 999, background: "rgba(240,237,230,0.12)", overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${Math.round((pos / queue.length) * 100)}%`, background: GOOD, borderRadius: 999, transition: "width 300ms ease" }} />
          </div>
        )}
      </div>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "20px 22px", width: "100%", maxWidth: 560, margin: "0 auto", boxSizing: "border-box" }}>
        {body}
      </div>
      {foot}
    </div>
  );

  const bigButton = (label: string, onClick: () => void, enabled = true, tone: "good" | "miss" = "good") => (
    <button type="button" onClick={onClick} disabled={!enabled}
      style={{
        width: "100%", padding: "16px", borderRadius: 16, border: "none", fontFamily: FONT, fontSize: 17, fontWeight: 700,
        cursor: enabled ? "pointer" : "default",
        background: enabled ? (tone === "good" ? GOOD : MISS) : "rgba(240,237,230,0.12)",
        color: enabled ? "#0B2414" : "rgba(240,237,230,0.4)",
        boxShadow: enabled ? `0 4px 0 ${tone === "good" ? "#4E8F5A" : "#B9716B"}` : "none",
      }}>
      {label}
    </button>
  );
  const footWrap = (children: React.ReactNode, bg = "transparent") => (
    <div style={{ padding: "18px 22px calc(env(safe-area-inset-bottom) + 24px)", background: bg, transition: "background 160ms" }}>
      <div style={{ maxWidth: 560, margin: "0 auto" }}>{children}</div>
    </div>
  );

  if (isLoading && !data) {
    return shell(<p style={{ textAlign: "center", color: SAGE }}>Opening today's psalms…</p>);
  }
  if (!game) {
    return shell(
      <PhoebeSays size="large">Today's psalms are too short for a game. Pray them instead, and come back tomorrow.</PhoebeSays>,
      footWrap(bigButton("Close", close)),
    );
  }

  const names = game.psalmNames;
  const nameList = names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

  if (stage === "intro") {
    return shell(
      <>
        <p style={{ fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", color: SAGE, margin: "0 0 12px", fontWeight: 600, textAlign: "center" }}>
          The Psalms · {office === "evening" ? "Evening" : "Morning"}
        </p>
        <h1 style={{ fontSize: 30, fontWeight: 700, margin: "0 0 18px", lineHeight: 1.2, textAlign: "center" }}>Today's psalms</h1>
        {doneToday && (
          <p style={{ margin: "0 0 16px", padding: "10px 14px", borderRadius: 12, background: "rgba(140,200,150,0.14)", border: "1px solid rgba(140,200,150,0.4)", color: "#CFEFD3", fontSize: 14, fontWeight: 600, lineHeight: 1.4, textAlign: "center" }}>
            ✓ Done today · {doneToday.right} of {doneToday.total} right the first time. Play again for practice; your points from the first time stand.
          </p>
        )}
        {/**
          * NO COUNT AFTER THE PSALM'S NAME (owner, 2026-12-17: "Why does it
          * say 50: 7" — it was "…you just prayed, Psalm 50: 7 in the Prayer
          * Book's own words", where the colon was the sentence's own and the
          * 7 was the number of questions. It read as a verse citation, and
          * the psalm quiz is the one place in the app where "50:7" means
          * something else entirely). A number must never follow a psalm's
          * name here. The owner also struck "in the Prayer Book's own words"
          * ("I also dont like"; "that wording is just weird, have it be more
          * like a few questions to review the psalms you just prayed").
          */}
        <PhoebeSays size="large">{alreadyRead
          ? `Now a few questions to review the ${names.length === 1 ? "psalm" : "psalms"} you just prayed, ${nameList} — then one verse to learn by heart.`
          : `First we'll pray today's ${names.length === 1 ? "psalm" : "psalms"}, ${nameList}, a few verses at a time. Then a few questions to review ${names.length === 1 ? "it" : "them"}, and one verse to learn by heart.`}</PhoebeSays>
      </>,
      footWrap(<>
        {bigButton(alreadyRead ? "Start" : "Pray the psalms first", () => {
          studyHaptic("light");
          /**
           * THE READING IS /psalms, NOT A PAGE OF OUR OWN.
           *
           * This used to be a plain scrolling wall of the day's psalms with
           * an "I've read it" button under it — a second, poorer renderer of
           * the very thing /psalms already does properly (owner, 2026-12-17:
           * "it should be showing the Psalms in a slideshow like it's morning
           * Psalms"). So hand the reading to that page and take it back at
           * the end: `begin=1` opens straight on the slides rather than the
           * lectionary chooser, `cycle` keeps it on the SAME psalms this
           * game was built from, and `quiz=1` brings them back here.
           *
           * Reading them there keeps the day's Praying-the-Psalms, because
           * they did pray them; /psalms' own guards mean that only credits a
           * side whose prayer actually is the psalms.
           */
          if (!alreadyRead) { setLocation(`/psalms?office=${office}&cycle=${cycle}&begin=1&quiz=1`); return; }
          setQueue(game.questions.map((_, n) => n));
          setMarks(game.questions.map(() => 0));
          setPos(0); setAnswer(null); setChecked(false);
          setStage("q");
        })}
        {/* SKIP (owner, 2026-12-16: "when they … get to the quiz, allow them
            to skip it"). The psalms are already kept; skipping just goes on. */}
        {fromPractice && <button type="button" onClick={close} style={{ display: "block", margin: "14px auto 0", background: "none", border: "none", color: SAGE, fontFamily: "inherit", fontSize: 15, cursor: "pointer", padding: 8 }}>
          Skip the quiz
        </button>}
      </>),
    );
  }

  if (stage === "retryIntro") {
    return shell(
      <PhoebeSays size="large">Let's go back to the ones you missed.</PhoebeSays>,
      footWrap(bigButton("Continue", () => { studyHaptic("light"); setStage("q"); })),
    );
  }

  if (stage === "q") {
    const qi = queue[pos]!;
    const q: PsalmQuestion = game.questions[qi]!;
    const firstPass = pos < game.questions.length;
    const ok = checked && answer === q.answer;
    const reveal = checked && !ok && !firstPass;
    const check = () => {
      if (answer === null) return;
      const right = answer === q.answer;
      studyHaptic(right ? "success" : "warning");
      setChecked(true);
      if (right) setMarks((m) => m.map((v, n) => (n === qi ? (firstPass ? 2 : 1) : v)));
    };
    const next = () => {
      studyHaptic("light");
      let nextQueue = queue;
      // A first-pass miss joins the end once.
      if (firstPass && answer !== q.answer) nextQueue = [...queue, qi];
      setQueue(nextQueue);
      const np = pos + 1;
      setAnswer(null); setChecked(false);
      if (np >= nextQueue.length) {
        const right = marks.filter((m) => m === 2).length; // check() already marked this one
        recordPsalmsGame(today, right, game.questions.length);
        if (user) {
          apiRequest<{ ok: boolean; earned: number; weekPoints: number; perfectBonus?: number }>("POST", "/api/psalms-game/points", { date: today, office, marks })
            .then((r) => { if (r?.ok) setPoints({ earned: r.earned, weekPoints: r.weekPoints, perfectBonus: r.perfectBonus }); })
            .catch(() => { /* points are a bonus; the game is kept on the device either way */ });
        }
        setStage("heart"); setHeartStep(0); setHeartPlaced([]); setHeartChecked(false);
        return;
      }
      setPos(np);
      if (np === game.questions.length && nextQueue.length > game.questions.length) setStage("retryIntro");
    };
    return shell(
      <>
        <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "0 0 12px" }}>
          {firstPass ? "" : "Second try · "}{q.kind === "finish" ? "Finish the verse" : "Fill in the word"} · {q.psalmName}
        </p>
        {q.kind === "finish" ? (
          <>
            <PhoebeSays>{`${q.verseText} …`}</PhoebeSays>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {q.options.map((o) => (
                <Tile key={o} selected={answer === o} disabled={checked} onClick={() => setAnswer(o)}>{o}</Tile>
              ))}
            </div>
          </>
        ) : (
          <>
            <PhoebeSays>Finish the verse with one word.</PhoebeSays>
            <p style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.7, margin: "0 0 28px" }}>
              {q.before}{" "}
              <button type="button" disabled={checked || answer === null} onClick={() => setAnswer(null)}
                style={{
                  display: "inline-block", minWidth: 96, padding: "2px 12px", margin: "0 2px", borderRadius: 12, fontFamily: FONT, fontSize: 20, fontWeight: 600,
                  color: WARM, cursor: "pointer", verticalAlign: "baseline",
                  background: answer ? "rgba(46,107,64,0.5)" : "transparent",
                  border: answer ? "2px solid rgba(168,197,160,0.9)" : "none",
                  borderBottom: answer ? "2px solid rgba(168,197,160,0.9)" : "3px solid rgba(240,237,230,0.5)",
                }}>
                {answer ?? " "}
              </button>{/^[.,;:!?]/.test(q.after) ? "" : " "}
              {q.after}
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
              {q.options.map((w) => {
                const used = answer === w;
                return (
                  <button key={w} type="button" disabled={checked || used} onClick={() => setAnswer(w)}
                    style={{
                      padding: "11px 18px", borderRadius: 14, fontFamily: FONT, fontSize: 17, fontWeight: 600, cursor: "pointer",
                      color: used ? "transparent" : WARM, background: used ? "rgba(240,237,230,0.06)" : "rgba(9,26,16,0.5)",
                      border: "2px solid rgba(46,107,64,0.55)", borderBottomWidth: 4,
                    }}>
                    {w}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </>,
      footWrap(
        <>
          {checked && (
            <div style={{ marginBottom: 14 }}>
              <p style={{ fontSize: 20, fontWeight: 700, margin: "0 0 4px", color: ok ? "#CFEFD3" : "#F6D2CE" }}>
                {ok ? (firstPass ? "Nicely done!" : "Got it!") : "Not quite"}
              </p>
              {!ok && firstPass && <p style={{ fontSize: 15, margin: "0 0 4px", color: WARM }}>It comes back at the end for another try.</p>}
              {(ok || reveal) && <p style={{ fontSize: 15, lineHeight: 1.45, margin: 0, color: "rgba(240,237,230,0.9)" }}>{q.full}</p>}
            </div>
          )}
          {bigButton(checked ? "Continue" : "Check", checked ? next : check, checked || answer !== null, checked && !ok ? "miss" : "good")}
        </>,
        checked ? (ok ? GOOD_BG : MISS_BG) : "transparent",
      ),
    );
  }

  if (stage === "heart") {
    /**
     * LEARN IT BY HEART, DUOLINGO-STYLE (owner, 2026-12-16: "i dont like the
     * ones where is just blank but not interactive to fill it in" · "i want
     * it all duolingo style"). Read it whole; then fill every other word from
     * a bank; then build the whole verse from the bank. Tap a chip to place
     * it in the next blank, tap a placed word to send it back, Check gives
     * the same green or red sheet as the questions.
     */
    const h = game.heart;
    const words = h.text.split(/\s+/);
    const core = (w: string) => w.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "");
    const key = (w: string) => core(w).toLowerCase();
    const hidden = heartStep === 0 ? [] : words.map((_, n) => n).filter((n) => core(words[n]!) && (heartStep === 2 || n % 2 === 1));
    const chips = heartChips(hidden.map((n) => core(words[n]!)), `${h.text}:${heartStep}`);
    // Sparse: a blank stays where it is until something lands in it.
    const slots = hidden.map((_, k) => (heartPlaced[k] ?? -1));
    const full = hidden.length > 0 && slots.every((c) => c >= 0);
    const right = full && slots.every((c, k) => chips[c]!.toLowerCase() === key(words[hidden[k]!]!));
    const firstEmpty = slots.indexOf(-1);
    const placeChip = (c: number) => {
      if (heartChecked || slots.includes(c) || full) return;
      studyHaptic("light");
      const next = slots.slice(); next[firstEmpty] = c;
      setHeartPlaced(next);
    };
    const unplace = (k: number) => {
      if (heartChecked) return;
      studyHaptic("light");
      const next = slots.slice(); next[k] = -1;
      setHeartPlaced(next);
    };
    /**
     * DRAG TO REORDER (owner, 2026-12-16: "you should be able to drag and
     * reorder … if I drag one in between words, it should be able to go in
     * between, not just happening as the last one"). Drag a word from the
     * bank or from a blank onto any blank: an empty one takes it; a filled
     * one makes room, the words sliding toward the nearest empty blank, on
     * the side of the word the finger is on. Dropped on the bank, it goes
     * back. A tap still places or returns a word.
     */
    const dropAt = (c: number, from: number, over: { slot: number; after: boolean } | "bank" | null) => {
      if (over === null) return;
      const next = slots.slice();
      if (from >= 0) next[from] = -1;
      if (over === "bank") { setHeartPlaced(next); studyHaptic("light"); return; }
      const t = over.slot;
      if (next[t]! < 0) next[t] = c;
      else {
        const pos = over.after ? t + 1 : t;
        let e = -1;
        for (let i = pos; i < next.length; i++) if (next[i]! < 0) { e = i; break; }
        if (e >= 0) { for (let i = e; i > pos; i--) next[i] = next[i - 1]!; next[pos] = c; }
        else {
          let l = -1;
          for (let i = Math.min(pos, next.length) - 1; i >= 0; i--) if (next[i]! < 0) { l = i; break; }
          if (l >= 0) { for (let i = l; i < pos - 1; i++) next[i] = next[i + 1]!; next[pos - 1] = c; }
          else next[Math.min(t, next.length - 1)] = c; // all full from the bank: swap in
        }
      }
      studyHaptic("light");
      setHeartPlaced(next);
    };
    /** The blank nearest the finger on its line, and which side of it. */
    const targetAt = (x: number, y: number): { slot: number; after: boolean } | "bank" | null => {
      const bank = document.querySelector("[data-heart-bank]")?.getBoundingClientRect();
      if (bank && y >= bank.top - 10 && y <= bank.bottom + 10) return "bank";
      let best: { slot: number; after: boolean; d: number } | null = null;
      document.querySelectorAll<HTMLElement>("[data-heart-slot]").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (y < r.top - 14 || y > r.bottom + 14) return;
        const cx = r.left + r.width / 2;
        const d = Math.abs(x - cx);
        if (!best || d < best.d) best = { slot: Number(el.dataset.heartSlot), after: x > cx, d };
      });
      return best ? { slot: (best as { slot: number }).slot, after: (best as { after: boolean }).after } : null;
    };
    const grab = (c: number, from: number) => ({
      onPointerDown: (e: React.PointerEvent) => {
        if (heartChecked) return;
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* no live pointer */ }
        dragStart.current = { chip: c, from, sx: e.clientX, sy: e.clientY, moved: false };
      },
      onPointerMove: (e: React.PointerEvent) => {
        const st = dragStart.current;
        if (!st) return;
        if (!st.moved && Math.hypot(e.clientX - st.sx, e.clientY - st.sy) < 6) return;
        st.moved = true;
        setDrag({ chip: st.chip, from: st.from, x: e.clientX, y: e.clientY, over: targetAt(e.clientX, e.clientY) });
      },
      onPointerUp: (e: React.PointerEvent) => {
        const st = dragStart.current;
        dragStart.current = null;
        if (!st) return;
        if (st.moved) dropAt(st.chip, st.from, targetAt(e.clientX, e.clientY));
        else if (st.from >= 0) unplace(st.from);
        else placeChip(st.chip);
        setDrag(null);
      },
      onPointerCancel: () => { dragStart.current = null; setDrag(null); },
      // Keyboard: Enter/Space still place or return (detail 0 = not a pointer).
      onClick: (e: React.MouseEvent) => { if (e.detail === 0) { if (from >= 0) unplace(from); else placeChip(c); } },
    });
    const advance = () => {
      studyHaptic(heartStep < 2 ? "light" : "success");
      setHeartPlaced([]); setHeartChecked(false);
      if (heartStep < 2) setHeartStep(heartStep + 1);
      else setStage("result");
    };
    const say = heartStep === 0 ? "One verse to carry with you today. Read it slowly, out loud if you can."
      : heartStep === 1 ? "Now fill in the missing words."
      : "Now build the whole verse.";
    const blankStyle = (current: boolean): React.CSSProperties => ({
      display: "inline-block", minWidth: 56, height: "1.25em", verticalAlign: "-0.2em", margin: "0 2px",
      borderBottom: `3px solid ${current ? "rgba(168,197,160,0.95)" : "rgba(240,237,230,0.35)"}`,
    });
    let k = -1;
    return shell(
      <>
        <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "0 0 12px" }}>
          Learn it by heart · {h.psalmName}
        </p>
        <PhoebeSays>{say}</PhoebeSays>
        <p style={{ fontSize: 21, fontWeight: 600, lineHeight: 2, margin: "4px 0 0" }}>
          {words.map((w, n) => {
            if (!hidden.includes(n)) return <span key={n}>{w} </span>;
            k += 1;
            const kk = k;
            const c = slots[kk]! >= 0 ? slots[kk] : undefined;
            const over = drag && drag.over !== "bank" && drag.over?.slot === kk ? drag.over : null;
            const caret = over ? (over.after ? "4px 0 0 #CFEFD3" : "-4px 0 0 #CFEFD3") : "none";
            const m = /^([^A-Za-z]*)([A-Za-z'\u2019-]+)(.*)$/.exec(w);
            const pre = m?.[1] ?? "", post = m?.[3] ?? "";
            return (
              <span key={n}>
                {pre}
                {c === undefined ? (
                  <span data-heart-slot={kk} style={{ ...blankStyle(kk === firstEmpty || !!over), background: over ? "rgba(168,197,160,0.18)" : undefined }} />
                ) : (
                  <button type="button" data-heart-slot={kk} disabled={heartChecked} {...grab(c, kk)}
                    style={{ padding: "2px 10px", margin: "0 2px", borderRadius: 10, fontFamily: FONT, fontSize: 19, fontWeight: 600, color: WARM, cursor: "grab",
                      background: "rgba(46,107,64,0.5)", border: "2px solid rgba(168,197,160,0.9)", boxShadow: caret,
                      touchAction: "none", userSelect: "none", WebkitUserSelect: "none",
                      opacity: drag && drag.from === kk ? 0.35 : 1 }}>
                    {chips[c]}
                  </button>
                )}
                {post}{" "}
              </span>
            );
          })}
        </p>
        {heartStep > 0 && (
          <div data-heart-bank style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center", marginTop: 26, padding: 6, borderRadius: 16,
            background: drag && drag.from >= 0 && drag.over === "bank" ? "rgba(168,197,160,0.12)" : "transparent" }}>
            {chips.map((w, c) => {
              const used = slots.includes(c);
              return (
                <button key={c} type="button" disabled={used || heartChecked} {...grab(c, -1)}
                  style={{
                    touchAction: "none", userSelect: "none", WebkitUserSelect: "none",
                    opacity: drag && drag.from === -1 && drag.chip === c ? 0.35 : 1,
                    padding: "10px 16px", borderRadius: 14, fontFamily: FONT, fontSize: 17, fontWeight: 600, cursor: "grab",
                    color: used ? "transparent" : WARM, background: used ? "rgba(240,237,230,0.06)" : "rgba(9,26,16,0.5)",
                    border: "2px solid rgba(46,107,64,0.55)", borderBottomWidth: 4,
                  }}>
                  {w}
                </button>
              );
            })}
          </div>
        )}
        {drag && (
          <div aria-hidden style={{ position: "fixed", left: drag.x, top: drag.y, transform: "translate(-50%, -60%) scale(1.06)", zIndex: 100, pointerEvents: "none",
            padding: "10px 16px", borderRadius: 14, fontFamily: FONT, fontSize: 17, fontWeight: 700, color: WARM,
            background: "rgba(46,107,64,0.92)", border: "2px solid rgba(168,197,160,0.95)", boxShadow: "0 10px 24px rgba(0,0,0,0.45)" }}>
            {chips[drag.chip]}
          </div>
        )}
      </>,
      footWrap(
        heartStep === 0 ? bigButton("Continue", advance) : (
          <>
            {heartChecked && (
              <div style={{ marginBottom: 14 }}>
                <p style={{ fontSize: 20, fontWeight: 700, margin: "0 0 4px", color: right ? "#CFEFD3" : "#F6D2CE" }}>
                  {right ? "Nicely done!" : "Not quite"}
                </p>
                {!right && <p style={{ fontSize: 15, lineHeight: 1.45, margin: 0, color: "rgba(240,237,230,0.9)" }}>{h.text}</p>}
              </div>
            )}
            {heartChecked
              ? (right
                ? bigButton("Continue", advance)
                : bigButton("Try again", () => { studyHaptic("light"); setHeartPlaced([]); setHeartChecked(false); }, true, "miss"))
              : bigButton("Check", () => { studyHaptic(right ? "success" : "warning"); setHeartChecked(true); }, full)}
          </>
        ),
        heartChecked ? (right ? GOOD_BG : MISS_BG) : "transparent",
      ),
    );
  }

  // result
  const graded = game.questions.length;
  const right = marks.filter((m) => m === 2).length;
  return shell(
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 10 }}>
      <img src="/brand/phoebe-character-420.png" alt="" aria-hidden style={{ width: 132, height: "auto", filter: "drop-shadow(0 10px 22px rgba(0,0,0,0.4))" }} />
      <p style={{ fontSize: 13, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 600, margin: "10px 0 0" }}>
        The Psalms · Complete
      </p>
      <div style={{ fontSize: 64, fontWeight: 800, lineHeight: 1.05, color: GOOD, margin: "14px 0 0", letterSpacing: "-0.02em" }}>
        {right}<span style={{ color: SAGE, fontWeight: 600, fontSize: 30 }}> of {graded}</span>
      </div>
      <p style={{ fontSize: 19, fontWeight: 600, margin: "4px 0 0" }}>
        {right === graded ? "Every one right the first time" : `${right} of ${graded} right the first time`}
      </p>
      <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap", justifyContent: "center" }}>
        {marks.map((m, n) => (
          <div key={n} aria-label={m === 2 ? "Right first time" : m === 1 ? "Right on the second try" : "Missed"} style={{
            width: 40, height: 40, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 15, fontWeight: 800, color: m ? "#0B2414" : "#3A1414", background: m === 2 ? GOOD : m === 1 ? "#C9DDB0" : MISS,
          }}>{m === 2 ? "+2" : m === 1 ? "+1" : "✗"}</div>
        ))}
      </div>
      {points && points.earned > 0 && (
        <p style={{ fontSize: 17, fontWeight: 700, color: "#CFEFD3", margin: "12px 0 0" }}>
          +{points.earned} points{points.perfectBonus ? ` (⭐ +${points.perfectBonus} for a perfect quiz)` : ""} · {points.weekPoints} this week
        </p>
      )}
      <p style={{ fontSize: 15, color: SAGE, margin: "18px 0 0", maxWidth: 340, lineHeight: 1.5 }}>
        {right === graded ? "You know these psalms well."
          : marks.every((m) => m > 0) ? "You got every one in the end."
          : "Worth praying them again today."}
      </p>
    </div>,
    footWrap(bigButton("Done", close)),
  );
}

/** The bank for a step: the hidden words, shuffled the same way each time. */
function heartChips(ws: string[], seed: string): string[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const a = ws.slice();
  for (let i = a.length - 1; i > 0; i--) {
    h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h >>>= 0;
    const j = h % (i + 1);
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function Tile({ children, selected, onClick, disabled }: { children: React.ReactNode; selected: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      style={{
        width: "100%", textAlign: "left", padding: "16px 18px", borderRadius: 16, fontFamily: FONT, fontSize: 17, lineHeight: 1.4,
        color: WARM, cursor: disabled ? "default" : "pointer",
        background: selected ? "rgba(46,107,64,0.45)" : "rgba(9,26,16,0.45)",
        border: `2px solid ${selected ? "rgba(168,197,160,0.9)" : "rgba(46,107,64,0.5)"}`,
        borderBottomWidth: 4,
        transition: "background 120ms, border-color 120ms",
      }}>
      {children}
    </button>
  );
}
