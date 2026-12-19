/**
 * ADMIN → SAINT QUIZ. What people answer and who they get, from every finished
 * "Which Episcopal saint are you?" (owner, 2026-12-19: "also record answers and
 * results so we can see trends and improve"). Anonymous: the server keeps no
 * account with a take (api routes/saint-quiz.ts).
 *
 * Read for improving the quiz: a person far above an even share (1 in 44) is
 * winning too often, one far below hardly ever; an answer almost nobody picks is
 * doing no work. Answers are read against the question set they were given
 * (`sig`); older sets show by number only.
 *
 * Super admin only, on the server. A non-admin gets a line, never a blank page.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/layout";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { QUESTIONS, SAINTS, TRAITS, TRAIT_WORD, type TraitKey } from "@/lib/saintQuiz/data";
import { QUIZ_SIG } from "@/lib/saintQuiz/engine";
import { PAST_SETS } from "@/lib/saintQuiz/pastSets";
import { drawQuizMightBe } from "@/lib/saintQuiz/card";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";
const BAR = "#7FC48A";
const TRACK = "rgba(240,237,230,0.08)";

interface Stats {
  sig: string;
  sets: { sig: string; n: number; last: string }[];
  totals: {
    takes: number; takers: number; no_taker: number; last7: number; last30: number;
    signed_in: number; from_friend: number; ios: number; android: number; web: number;
  } | null;
  byDay: { day: string; n: number }[];
  bySaint: { id: string; n: number }[];
  byTrait: { k: string; n: number }[];
  answers: { q: number; a: number; n: number }[];
  setTakes: number;
  /** Who the plain quiz link's preview names (one or two); null = the quiz picture. */
  preview: { ids: string[]; v: string } | null;
}

const selectStyle: React.CSSProperties = {
  width: "100%", maxWidth: 420, fontSize: 16, fontFamily: FONT, color: WARM, background: "rgba(9,26,16,0.9)",
  border: "1.5px solid rgba(46,107,64,0.6)", borderRadius: 12, padding: "10px 12px",
};
const fieldLabel: React.CSSProperties = { display: "block", fontSize: 13.5, color: SAGE, fontWeight: 600, margin: "0 0 6px" };

/**
 * THE PLAIN LINK'S PREVIEW (owner, 2026-12-19: "for admins allow them to pick one to
 * be the default when they send it" · "don't have it say I was that … Just have it
 * say, which Episcopal saint are you? Take the quiz to find out. You may be
 * Catherine, you might be X saint"). withphoebe.app/saint-quiz, sent on its own,
 * previews with the quiz picture, or with an invitation naming one or two people
 * picked here — never a person's own "I am" card. The picture is drawn here
 * (drawQuizMightBe) and sent with the pick; saved the moment it changes. Messages
 * may keep an old preview on a phone that has already shown the link.
 */
function PreviewPick({ preview }: { preview: Stats["preview"] }) {
  const qc = useQueryClient();
  const [ids, setIds] = useState<string[]>(preview?.ids ?? []);
  const [pic, setPic] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const people = useMemo(() => [...SAINTS].sort((a, b) => a.name.localeCompare(b.name)), []);
  const key = ids.join(",");
  // The picture for what is picked, drawn the same way the saved one was.
  useEffect(() => {
    if (!key) { setPic(null); return; }
    let dead = false;
    const c = document.createElement("canvas");
    drawQuizMightBe(c, key.split(","))
      .then(() => { if (!dead) setPic(c.toDataURL("image/jpeg", 0.86)); })
      .catch(() => { if (!dead) setPic(null); });
    return () => { dead = true; };
  }, [key]);
  const save = async (next: string[]) => {
    const before = ids;
    setIds(next); setStatus("saving");
    try {
      let image: string | undefined;
      if (next.length) {
        const c = document.createElement("canvas");
        await drawQuizMightBe(c, next);
        image = c.toDataURL("image/jpeg", 0.86);
      }
      const r = await apiRequest<{ preview: Stats["preview"] }>("PUT", "/api/admin/saint-quiz/preview", { ids: next, image });
      setIds(r.preview?.ids ?? []);
      setStatus("saved");
      void qc.invalidateQueries({ queryKey: ["/api/admin/saint-quiz"] });
    } catch {
      setIds(before); setStatus("failed");
    }
  };
  const first = ids[0] ?? "";
  const second = ids[1] ?? "";
  const saving = status === "saving";
  return (
    <section style={section} aria-label="Preview of the quiz link">
      <p style={eyebrow}>When someone sends the quiz</p>
      <p style={note}>
        The picture and title under withphoebe.app/saint-quiz in Messages and on social media. Pick someone and it reads:
        &ldquo;Which Episcopal saint are you? Take the quiz to find out. You might be &hellip;&rdquo;
      </p>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 10 }}>
        <div>
          <label htmlFor="saint-quiz-preview-1" style={fieldLabel}>You might be</label>
          <select id="saint-quiz-preview-1" value={first} disabled={saving} style={selectStyle}
            onChange={(e) => { const v = e.target.value; void save(v ? [v, ...(second && second !== v ? [second] : [])] : []); }}>
            <option value="">No one: show the quiz picture</option>
            {people.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="saint-quiz-preview-2" style={fieldLabel}>And you might be (optional)</label>
          <select id="saint-quiz-preview-2" value={second} disabled={saving || !first} style={{ ...selectStyle, opacity: first ? 1 : 0.5 }}
            onChange={(e) => { const v = e.target.value; void save(v ? [first, v] : [first]); }}>
            <option value="">No one else</option>
            {people.filter((s) => s.id !== first).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>
      <p style={{ ...note, margin: "0 0 12px", minHeight: 20 }}>
        {saving ? "Saving…" : status === "failed" ? "Couldn’t save that. Try again." : status === "saved" ? "Saved. Links sent from now on show this." : ""}
      </p>
      <img src={pic ?? "/og/saint/quiz.jpg"}
        alt={ids.length ? `Which Episcopal saint are you? ${ids.map((id) => `You might be ${people.find((s) => s.id === id)?.name ?? ""}.`).join(" ")}` : "The quiz picture"}
        style={{ display: "block", width: "100%", maxWidth: 420, aspectRatio: "1200 / 630", borderRadius: 12, border: "1.5px solid rgba(46,107,64,0.45)" }} />
    </section>
  );
}

const pct = (n: number, of: number) => (of > 0 ? (n / of) * 100 : 0);
const pctText = (n: number, of: number) => `${pct(n, of).toFixed(pct(n, of) < 10 ? 1 : 0)}%`;

const section: React.CSSProperties = {
  background: "rgba(46,107,64,0.12)", border: "1.5px solid rgba(46,107,64,0.45)", borderRadius: 18, padding: 16,
};
const eyebrow: React.CSSProperties = {
  margin: "0 0 12px", fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", color: SAGE, fontWeight: 700,
};
const note: React.CSSProperties = { margin: "0 0 12px", fontSize: 14, lineHeight: 1.45, color: "rgba(240,237,230,0.7)" };

/**
 * One row: label, a bar for the share, and the count and share in text. `full` is
 * the share that fills the bar — the list's largest — so a list of small shares
 * still reads; the written share is always the real one.
 */
function BarRow({ label, n, of, full = 100, mark, muted }: { label: React.ReactNode; n: number; of: number; full?: number; mark?: number; muted?: boolean }) {
  const w = Math.min(100, (pct(n, of) / (full || 100)) * 100);
  return (
    <div title={`${typeof label === "string" ? label : ""} — ${n} (${pctText(n, of)})`}
      style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(90px, 34%) 92px", alignItems: "center", gap: 10, padding: "5px 0" }}>
      <span style={{ fontSize: 14.5, lineHeight: 1.35, color: muted ? "rgba(240,237,230,0.55)" : WARM, minWidth: 0 }}>{label}</span>
      <span style={{ position: "relative", height: 10, borderRadius: 4, background: TRACK }}>
        <span style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${Math.max(n > 0 ? 1.5 : 0, w)}%`, borderRadius: 4, background: BAR, opacity: muted ? 0.55 : 1 }} />
        {mark !== undefined && (
          <span aria-hidden style={{ position: "absolute", left: `${Math.min(100, (mark / (full || 100)) * 100)}%`, top: -3, bottom: -3, width: 2, background: "rgba(240,237,230,0.7)", borderRadius: 1 }} />
        )}
      </span>
      <span style={{ fontSize: 13.5, color: SAGE, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{n} · {pctText(n, of)}</span>
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div style={{ ...section, padding: "12px 14px" }}>
      <p style={{ margin: 0, fontSize: 12.5, color: SAGE, fontWeight: 600 }}>{label}</p>
      <p style={{ margin: "4px 0 0", fontSize: 26, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{value}</p>
      {sub && <p style={{ margin: "2px 0 0", fontSize: 12.5, color: "rgba(240,237,230,0.6)" }}>{sub}</p>}
    </div>
  );
}

/** The last 30 days as columns, today on the right; a day with none is an empty column. */
function Days({ byDay }: { byDay: Stats["byDay"] }) {
  const days = useMemo(() => {
    const have = new Map(byDay.map((d) => [d.day, d.n]));
    const out: { day: string; n: number }[] = [];
    const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });
    for (let i = 29; i >= 0; i--) {
      const day = fmt.format(new Date(Date.now() - i * 86400000));
      out.push({ day, n: have.get(day) ?? 0 });
    }
    return out;
  }, [byDay]);
  const max = Math.max(1, ...days.map((d) => d.n));
  const short = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return (
    <div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 110 }}>
        {days.map((d) => (
          <div key={d.day} title={`${short(d.day)}: ${d.n}`} style={{ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" }}>
            <div style={{ width: "100%", height: `${(d.n / max) * 100}%`, minHeight: d.n ? 3 : 0, background: BAR, borderRadius: "4px 4px 0 0" }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontSize: 12, color: SAGE }}>
        <span>{short(days[0]!.day)}</span><span>Most in a day: {max}</span><span>Today</span>
      </div>
    </div>
  );
}

export default function AdminSaintQuizPage() {
  const { user } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;
  const [sig, setSig] = useState<string>("");
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/admin/saint-quiz", sig],
    queryFn: () => apiRequest<Stats>("GET", `/api/admin/saint-quiz${sig ? `?sig=${encodeURIComponent(sig)}` : ""}`),
    enabled: isAdmin,
  });

  const t = data?.totals ?? null;
  const takes = t?.takes ?? 0;
  const current = !!data && data.sig === QUIZ_SIG;
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of data?.answers ?? []) m.set(`${r.q}:${r.a}`, r.n);
    return m;
  }, [data]);
  const saints = useMemo(() => {
    const have = new Map((data?.bySaint ?? []).map((r) => [r.id, r.n]));
    return SAINTS.map((s) => ({ id: s.id, name: s.name, n: have.get(s.id) ?? 0 })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  }, [data]);
  const even = 100 / SAINTS.length;
  // Each list fills its bars to its own largest share; the people list at least to twice an even share.
  const saintFull = Math.max(even * 2, ...saints.map((x) => pct(x.n, takes)));
  const traitFull = Math.max(1, ...(data?.byTrait ?? []).map((r) => pct(r.n, takes)));
  const answerFull = (qi: number, count: number) =>
    Math.max(1, ...Array.from({ length: count }, (_, ai) => pct(counts.get(`${qi}:${ai}`) ?? 0, data?.setTakes ?? 0)));

  return (
    <Layout>
      <div style={{ maxWidth: 760, width: "100%", margin: "0 auto", padding: "8px 0 40px", color: WARM, fontFamily: FONT, display: "flex", flexDirection: "column", gap: 18 }}>
        <div>
          <p style={{ ...eyebrow, marginBottom: 6 }}>Admin</p>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em" }}>Saint quiz</h1>
          <p style={{ ...note, margin: "8px 0 0" }}>Every finished quiz, kept without a name or account. Who people get, and how each question is answered.</p>
          {/* When counting began (c6387363 went live 13:13 UTC), so a result someone shared
              earlier isn't read as a missing take (owner, 2026-12-19: "i have seen two cicely
              sanders and it only is showing one"). */}
          <p style={{ ...note, margin: "8px 0 0" }}>
            Counting began December 19, 2026 at 8:13 AM Eastern. Quizzes finished before then aren&rsquo;t here,
            and neither are quizzes taken in an iPhone or Android app version built before then.
          </p>
        </div>

        {!isAdmin ? (
          <p style={note}>This page is for Phoebe&rsquo;s admins.</p>
        ) : isLoading ? (
          <p style={note}>Loading&hellip;</p>
        ) : error || !data ? (
          <p style={note}>Couldn&rsquo;t load the quiz numbers. Try again in a moment.</p>
        ) : takes === 0 ? (
          <>
            <PreviewPick preview={data.preview ?? null} />
            <p style={note}>No one has finished the quiz since recording began.</p>
          </>
        ) : (
          <>
            <PreviewPick preview={data.preview ?? null} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))", gap: 10 }}>
              <Tile label="Finished quizzes" value={String(takes)} sub={`${t!.last7} in 7 days · ${t!.last30} in 30`} />
              <Tile label="Different phones and browsers" value={String(t!.takers)} sub={takes - t!.no_taker > t!.takers ? `${takes - t!.no_taker - t!.takers} were retakes` : undefined} />
              <Tile label="Came by a friend’s link" value={pctText(t!.from_friend, takes)} sub={`${t!.from_friend} quizzes`} />
              <Tile label="Signed in to Phoebe" value={pctText(t!.signed_in, takes)} sub={`${t!.signed_in} quizzes`} />
              <Tile label="Where" value={`${t!.ios} · ${t!.android} · ${t!.web}`} sub="iPhone app · Android app · web" />
            </div>

            <section style={section} aria-label="Finished quizzes by day">
              <p style={eyebrow}>The last 30 days</p>
              <Days byDay={data.byDay} />
            </section>

            <section style={section} aria-label="Who people got">
              <p style={eyebrow}>Who people got</p>
              <p style={note}>The line on each bar is an even share ({even.toFixed(1)}%). Far past it, a person wins too often; far short, hardly ever.</p>
              {saints.map((s) => <BarRow key={s.id} label={s.name} n={s.n} of={takes} full={saintFull} mark={even} muted={s.n === 0} />)}
            </section>

            <section style={section} aria-label="Biggest trait">
              <p style={eyebrow}>Their biggest trait</p>
              {TRAITS.map((k) => ({ k, n: data.byTrait.find((r) => r.k === k)?.n ?? 0 }))
                .sort((a, b) => b.n - a.n)
                .map((r) => <BarRow key={r.k} label={TRAIT_WORD[r.k as TraitKey]} n={r.n} of={takes} full={traitFull} />)}
            </section>

            <section style={section} aria-label="Answers to each question">
              <p style={eyebrow}>Answers to each question</p>
              {data.sets.length > 1 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                  {data.sets.map((s, i) => (
                    <button key={s.sig} type="button" onClick={() => setSig(s.sig)}
                      style={{ padding: "6px 12px", borderRadius: 999, fontFamily: FONT, fontSize: 13.5, cursor: "pointer", color: WARM,
                        background: s.sig === data.sig ? "rgba(46,107,64,0.6)" : "transparent", border: "1.5px solid rgba(46,107,64,0.6)" }}>
                      {s.sig === QUIZ_SIG ? "Today’s questions" : `Older questions ${data.sets.length - i}`} · {s.n}
                    </button>
                  ))}
                </div>
              )}
              <p style={note}>
                {data.setTakes} quizzes with {current ? "today’s questions" : PAST_SETS[data.sig] ? "an older set of questions, as they were asked" : "an older set of questions, shown by number"}. An answer almost no one picks is doing no work.
              </p>
              {current
                ? QUESTIONS.map((q, qi) => (
                  <div key={qi} style={{ padding: "12px 0", borderTop: qi ? "1px solid rgba(240,237,230,0.08)" : "none" }}>
                    <p style={{ margin: "0 0 6px", fontSize: 15.5, fontWeight: 700, lineHeight: 1.35 }}>{qi + 1}. {q.q}</p>
                    {q.a.map((a, ai) => {
                      const n = counts.get(`${qi}:${ai}`) ?? 0;
                      return <BarRow key={ai} label={a.text} n={n} of={data.setTakes} full={answerFull(qi, q.a.length)} muted={pct(n, data.setTakes) < 3} />;
                    })}
                  </div>
                ))
                : PAST_SETS[data.sig]
                  // An older set whose wording was kept (lib/saintQuiz/pastSets.ts): read as it was asked.
                  ? PAST_SETS[data.sig]!.map((q, qi) => (
                    <div key={qi} style={{ padding: "12px 0", borderTop: qi ? "1px solid rgba(240,237,230,0.08)" : "none" }}>
                      <p style={{ margin: "0 0 6px", fontSize: 15.5, fontWeight: 700, lineHeight: 1.35 }}>{qi + 1}. {q.q}</p>
                      {q.a.map((text, ai) => {
                        const n = counts.get(`${qi}:${ai}`) ?? 0;
                        return <BarRow key={ai} label={text} n={n} of={data.setTakes} full={answerFull(qi, q.a.length)} muted={pct(n, data.setTakes) < 3} />;
                      })}
                    </div>
                  ))
                  : Array.from(new Set(data.answers.map((r) => r.q))).map((qi) => (
                    <div key={qi} style={{ padding: "12px 0", borderTop: qi ? "1px solid rgba(240,237,230,0.08)" : "none" }}>
                      <p style={{ margin: "0 0 6px", fontSize: 15.5, fontWeight: 700 }}>Question {qi + 1}</p>
                      {data.answers.filter((r) => r.q === qi).map((r) => (
                        <BarRow key={r.a} label={`Answer ${r.a + 1}`} n={r.n} of={data.setTakes} />
                      ))}
                    </div>
                  ))}
            </section>
          </>
        )}
      </div>
    </Layout>
  );
}
