import { useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { SlideDeckEditor } from "@/components/SlideDeckEditor";
import { emptySlide, type WeeklyDeckSlide } from "@/lib/weeklyDeck";
import type { PlanKind, PlanPresentation, PlanSlide } from "@/lib/plans";

/**
 * ADMIN → PLANS. Where a daily reading plan's content gets written.
 *
 * Until now a plan existed because somebody added a file under lib/seedData
 * and redeployed. A reading plan is editorial work that wants a draft, a
 * reread and a change of mind, so it is written here.
 *
 * THE DRAFT IS THE ARCHIVED STATE. A new plan is created archived and is
 * invisible to everyone until Publish, which REFUSES while any day between 1
 * and the day count is empty — so nobody can start a plan and walk into a
 * blank day four. The list says "3 of 14 written" for exactly that reason.
 *
 * A DECK day is authored in the same SlideDeckEditor a church leader uses for
 * a weekly deck, and plays back in the same WeeklyPlanDeck. That is not reuse
 * for tidiness: the editor's word caps are the only thing keeping one slide
 * on one screen at the 1.3x text-size preference, and a second editor would
 * drift from them. A PAGE day is prose in one box, the way a novena's day is.
 *
 * NEVER RUN THIS AGAINST A REAL DATABASE casually — see
 * project_routine_interview_guided_2026_10_02. Publish is the only action here
 * that becomes visible to other people, and it is one tap.
 */

const WARM = "#F0EDE6";
const SAGE = "rgba(143,175,150,0.85)";
const DIM = "rgba(143,175,150,0.55)";
const CARD = "rgba(200,212,192,0.05)";
const BORDER = "1px solid rgba(46,107,64,0.28)";
const FONT = "'Space Grotesk', system-ui, sans-serif";
const AMBER = "#C4A265";
const RED = "#C47A65";

// 16px fields — anything smaller makes iOS zoom the page on focus
// (reference_mobile_safari_web).
const field: React.CSSProperties = {
  width: "100%", background: "rgba(9,26,16,0.5)", border: "1px solid rgba(46,107,64,0.25)",
  borderRadius: 10, padding: "10px 12px", color: WARM, fontFamily: FONT, fontSize: 16, outline: "none",
};
const btn = (primary = false): React.CSSProperties => ({
  background: primary ? "#2D5E3F" : "rgba(46,107,64,0.18)",
  color: WARM, border: primary ? "none" : BORDER, borderRadius: 999,
  padding: "9px 18px", fontFamily: FONT, fontSize: 14, fontWeight: 600, cursor: "pointer",
});

type PlanRow = {
  id: number; code: string | null; title: string; kind: PlanKind; presentation: PlanPresentation;
  author: string | null; saint: string | null; summary: string | null; dayCount: number;
  sortOrder: number; archivedAt: string | null; daysWritten: number; activeCount: number;
};
type DayRow = {
  dayNumber: number; title: string | null; body: string | null;
  slides: PlanSlide[] | null; psalmNumber: number | null; psalmVerseRange: string | null;
};
type PlanDetail = {
  plan: PlanRow & { sourceNote: string | null; history: string | null; intention: string | null };
  days: DayRow[];
};

/** The server's error code, read off ApiError.body by CODE — never by
 *  matching the message prose (reference_401_vocabulary). */
function errCode(err: unknown): { code: string | null; body: Record<string, unknown> } {
  if (err instanceof ApiError && err.body && typeof err.body === "object") {
    const b = err.body as Record<string, unknown>;
    return { code: typeof b.error === "string" ? b.error : null, body: b };
  }
  return { code: null, body: {} };
}

function dayIsWritten(d: DayRow | undefined, presentation: PlanPresentation): boolean {
  if (!d) return false;
  if (presentation === "deck") return !!(d.slides && d.slides.length > 0);
  return !!(d.body && d.body.trim()) || d.psalmNumber !== null;
}

export default function AdminPlansPage() {
  const [, setLocation] = useLocation();
  const [plans, setPlans] = useState<PlanRow[] | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<PlanDetail | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Which day is being edited, if any. The deck editor is a full-screen
  // overlay, so this doubles as "is the overlay open".
  const [editingDay, setEditingDay] = useState<number | null>(null);

  /**
   * EVERY FIELD HERE SAVES ON BLUR, AND PUT SENDS THE WHOLE PLAN.
   *
   * So two saves in flight lose an edit: tab from title to summary quickly and
   * both handlers spread the same pre-save `detail`, and the second write
   * reverts the first. Two things fix it together — the saves run one at a
   * time through this chain, and each reads the plan from the ref below rather
   * than from the render it was created in, so the second one sees what the
   * first wrote back.
   */
  const detailRef = useRef<PlanDetail | null>(null);
  detailRef.current = detail;
  const chain = useRef<Promise<void>>(Promise.resolve());
  const serialize = (job: () => Promise<void>): Promise<void> => {
    const next = chain.current.then(job, job);
    chain.current = next.catch(() => {});
    return next;
  };

  async function loadList() {
    try {
      const r = await apiRequest<{ plans: PlanRow[] }>("GET", "/api/admin/plans");
      setPlans(r.plans);
    } catch (err) {
      // Read the STATUS, not the absence of a code: a 403 here carries
      // `{error: "Admin access required"}`, so the old `code === null` guard
      // meant this branch never fired and a non-admin was told the plans
      // failed to load (reference_401_vocabulary).
      setMsg(err instanceof ApiError && err.status === 403
        ? "Super-admin only."
        : "Couldn't load the plans.");
      setPlans([]);
    }
  }
  async function loadDetail(id: number) {
    try {
      const d = await apiRequest<PlanDetail>("GET", `/api/admin/plans/${id}`);
      // The ref is set here as well as on render, because a queued save runs
      // before React has re-rendered with the row the one before it wrote.
      detailRef.current = d;
      setDetail(d);
    } catch { setMsg("Couldn't load that plan."); }
  }

  useEffect(() => { void loadList(); }, []);
  useEffect(() => { if (openId !== null) void loadDetail(openId); else setDetail(null); }, [openId]);

  // ── New plan ───────────────────────────────────────────────────────────────
  async function createPlan() {
    const title = window.prompt("Title of the new reading plan?");
    if (!title || !title.trim()) return;
    const daysRaw = window.prompt("How many days?", "7");
    const dayCount = Number(daysRaw);
    if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 60) { setMsg("Days has to be a whole number from 1 to 60."); return; }
    setBusy(true);
    try {
      const r = await apiRequest<{ plan: PlanRow }>("POST", "/api/admin/plans", {
        title: title.trim(), kind: "reading_plan", presentation: "deck", dayCount,
      });
      setMsg(null);
      await loadList();
      setOpenId(r.plan.id);
    } catch (err) {
      const { code } = errCode(err);
      setMsg(code === "code_taken" ? "A plan with that name already exists." : "Couldn't create the plan.");
    } finally { setBusy(false); }
  }

  // ── Save the plan's own fields ─────────────────────────────────────────────
  function savePlan(patch: Partial<PlanDetail["plan"]>): Promise<void> {
    return serialize(async () => {
      const current = detailRef.current;
      if (!current) return;
      const p = { ...current.plan, ...patch };
      setBusy(true);
      try {
        await apiRequest("PUT", `/api/admin/plans/${p.id}`, {
          title: p.title, kind: p.kind, presentation: p.presentation,
          saint: p.saint, author: p.author, summary: p.summary,
          sourceNote: p.sourceNote, history: p.history, intention: p.intention,
          dayCount: p.dayCount, sortOrder: p.sortOrder,
        });
        setMsg("Saved.");
        await loadDetail(p.id);
        await loadList();
      } catch (err) {
        const { code, body } = errCode(err);
        const list = (k: string) => (body[k] as number[] | undefined)?.join(", ");
        setMsg(
          code === "days_beyond_count"
            ? `Days ${list("days")} are already written past that count — delete them first, or keep the count.`
          : code === "kind_locked"
            ? `${body.readers as number} ${(body.readers as number) === 1 ? "person has" : "people have"} started this, so its kind is fixed now. Make a new plan instead.`
          : code === "incomplete"
            ? `This plan is live, so it can't be left with a gap — day(s) ${list("missing")} would be empty. Write them first, or withdraw the plan.`
          : "Couldn't save.",
        );
      } finally { setBusy(false); }
    });
  }

  // ── Save one day ───────────────────────────────────────────────────────────
  function saveDay(dayNumber: number, patch: Partial<DayRow>): Promise<void> {
    return serialize(() => saveDayNow(dayNumber, patch));
  }
  async function saveDayNow(dayNumber: number, patch: Partial<DayRow>) {
    const detail = detailRef.current;
    if (!detail) return;
    const existing = detail.days.find((d) => d.dayNumber === dayNumber);
    const d = { ...(existing ?? { dayNumber, title: null, body: null, slides: null, psalmNumber: null, psalmVerseRange: null }), ...patch };
    setBusy(true);
    try {
      await apiRequest("PUT", `/api/admin/plans/${detail.plan.id}/days/${dayNumber}`, {
        title: d.title, body: d.body, slides: d.slides,
        psalmNumber: d.psalmNumber, psalmVerseRange: d.psalmVerseRange,
      });
      setMsg(null);
      await loadDetail(detail.plan.id);
      await loadList();
    } catch (err) {
      const { code } = errCode(err);
      setMsg(
        code === "day_empty" ? "A day needs something in it — slides, prose, or a psalm."
        : code === "slides_required_for_deck" ? "This plan plays as a slideshow, so the day needs at least one slide."
        : code === "day_out_of_range" ? "That day is past the plan's day count."
        : "Couldn't save that day.",
      );
    } finally { setBusy(false); }
  }

  async function deleteDay(dayNumber: number) {
    const detail = detailRef.current;
    if (!detail) return;
    if (!window.confirm(`Delete day ${dayNumber}? Its text is not recoverable.`)) return;
    setBusy(true);
    try {
      await apiRequest("DELETE", `/api/admin/plans/${detail.plan.id}/days/${dayNumber}`);
      await loadDetail(detail.plan.id);
      await loadList();
    } catch (err) {
      const { code } = errCode(err);
      setMsg(code === "published_day_required"
        ? "This plan is live, so deleting a day would leave a reader on an empty screen. Withdraw it first — people part-way through can still finish."
        : "Couldn't delete that day.");
    } finally { setBusy(false); }
  }

  async function publish() {
    if (!detail) return;
    setBusy(true);
    try {
      await apiRequest("POST", `/api/admin/plans/${detail.plan.id}/publish`);
      setMsg("Published — it's in the library now.");
      await loadDetail(detail.plan.id);
      await loadList();
    } catch (err) {
      const { code, body } = errCode(err);
      setMsg(code === "incomplete"
        ? `Not yet — ${(body.missing as number[] | undefined)?.length} day(s) still empty: ${(body.missing as number[] | undefined)?.join(", ")}.`
        : "Couldn't publish.");
    } finally { setBusy(false); }
  }

  async function archive() {
    if (!detail) return;
    const live = detail.plan.activeCount;
    const alsoStop = live > 0
      ? window.confirm(`${live} ${live === 1 ? "person is" : "people are"} part-way through this.\n\nOK = stop them too.\nCancel = hide it from the library but let them finish.`)
      : false;
    setBusy(true);
    try {
      await apiRequest("POST", `/api/admin/plans/${detail.plan.id}/archive`, { abandonActive: alsoStop });
      setMsg("Withdrawn from the library.");
      await loadDetail(detail.plan.id);
      await loadList();
    } catch { setMsg("Couldn't withdraw it."); } finally { setBusy(false); }
  }

  // ── The deck editor, full-screen over everything ───────────────────────────
  const editingDeckDay = editingDay !== null && detail?.plan.presentation === "deck" ? editingDay : null;
  if (editingDeckDay !== null && detail) {
    const existing = detail.days.find((d) => d.dayNumber === editingDeckDay);
    return (
      <SlideDeckEditor
        title={existing?.title ?? `Day ${editingDeckDay}`}
        groupName={detail.plan.title}
        initialSlides={(existing?.slides as WeeklyDeckSlide[] | null) ?? [emptySlide("scripture")]}
        onDone={(slides) => {
          setEditingDay(null);
          // An empty hand-back is a cancel, not "wipe the day" — the server
          // would reject it anyway (day_empty), and silently deleting
          // somebody's writing because they tapped Done on an empty editor
          // is not a thing to find out later.
          if (slides.length > 0) void saveDay(editingDeckDay, { slides: slides as PlanSlide[] });
        }}
      />
    );
  }

  // ── The LIST ───────────────────────────────────────────────────────────────
  if (openId === null || !detail) {
    return (
      <Layout>
        <div style={{ maxWidth: 720, margin: "0 auto", padding: "18px 18px 60px", display: "flex", flexDirection: "column", gap: 16 }}>
          <button type="button" onClick={() => setLocation("/admin/tools")} style={{ ...btn(), alignSelf: "flex-start" }}>← Admin tools</button>
          <div>
            <h1 style={{ color: WARM, fontFamily: FONT, fontSize: 22, fontWeight: 700, margin: 0 }}>Plans</h1>
            <p style={{ color: DIM, fontFamily: FONT, fontSize: 13, marginTop: 6, lineHeight: 1.55 }}>
              Reading plans and novenas: anything worked through one day at a time. A day advances only when the reader marks it done, never by the calendar. A new plan is a DRAFT until you publish it, and publishing is refused while any day is empty.
            </p>
          </div>

          {msg && <p style={{ color: AMBER, fontFamily: FONT, fontSize: 13, margin: 0 }}>{msg}</p>}

          <button type="button" onClick={createPlan} disabled={busy} style={{ ...btn(true), alignSelf: "flex-start" }}>
            + New reading plan
          </button>

          {plans === null ? (
            <p style={{ color: DIM, fontFamily: FONT, fontSize: 13 }}>Loading…</p>
          ) : plans.length === 0 ? (
            <p style={{ color: DIM, fontFamily: FONT, fontSize: 13 }}>Nothing written yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {plans.map((p) => {
                const complete = p.daysWritten >= p.dayCount;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => { setMsg(null); setOpenId(p.id); }}
                    style={{ background: CARD, border: BORDER, borderRadius: 14, padding: "13px 15px", textAlign: "left", cursor: "pointer", fontFamily: FONT }}
                  >
                    <p style={{ color: WARM, fontSize: 15, fontWeight: 600, margin: 0 }}>
                      {p.title}
                      {p.archivedAt && <span style={{ color: AMBER, fontSize: 11.5, fontWeight: 600, marginLeft: 8 }}>DRAFT</span>}
                    </p>
                    <p style={{ color: complete ? SAGE : AMBER, fontSize: 12, margin: "5px 0 0" }}>
                      {p.kind === "novena" ? "Novena" : "Reading plan"} · {p.presentation === "deck" ? "slideshow" : "one page"} · {p.daysWritten} of {p.dayCount} days written
                      {p.activeCount > 0 ? ` · ${p.activeCount} reading it` : ""}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Layout>
    );
  }

  // ── ONE PLAN ───────────────────────────────────────────────────────────────
  const plan = detail.plan;
  const dayByNumber = new Map(detail.days.map((d) => [d.dayNumber, d]));
  // Plain Array.from, NOT useMemo: the list and deck-editor views above
  // return early, so a hook here would run conditionally — the hook order
  // changes between renders and React throws.
  const allDays = Array.from({ length: plan.dayCount }, (_, i) => i + 1);
  const written = allDays.filter((n) => dayIsWritten(dayByNumber.get(n), plan.presentation)).length;

  return (
    <Layout>
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "18px 18px 60px", display: "flex", flexDirection: "column", gap: 18 }}>
        <button type="button" onClick={() => { setOpenId(null); setMsg(null); }} style={{ ...btn(), alignSelf: "flex-start" }}>← All plans</button>

        <div>
          <h1 style={{ color: WARM, fontFamily: FONT, fontSize: 21, fontWeight: 700, margin: 0 }}>{plan.title}</h1>
          <p style={{ color: plan.archivedAt ? AMBER : SAGE, fontFamily: FONT, fontSize: 12.5, marginTop: 5 }}>
            {plan.archivedAt ? "DRAFT — not in the library" : "Published"} · {written} of {plan.dayCount} days written
            {plan.code ? ` · code ${plan.code}` : ""}
          </p>
        </div>

        {msg && <p style={{ color: AMBER, fontFamily: FONT, fontSize: 13, margin: 0, lineHeight: 1.5 }}>{msg}</p>}

        {/* ── The plan's own fields ─────────────────────────────────────── */}
        <section style={{ background: CARD, border: BORDER, borderRadius: 14, padding: 15, display: "flex", flexDirection: "column", gap: 10 }}>
          <p style={{ color: SAGE, fontFamily: FONT, fontSize: 11.5, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0 }}>The plan</p>
          <input defaultValue={plan.title} placeholder="Title" style={field}
            onBlur={(e) => { if (e.target.value.trim() && e.target.value !== plan.title) void savePlan({ title: e.target.value.trim() }); }} />
          <input defaultValue={plan.author ?? ""} placeholder="Author (who wrote it)" style={field}
            onBlur={(e) => { if (e.target.value !== (plan.author ?? "")) void savePlan({ author: e.target.value.trim() || null }); }} />
          <textarea defaultValue={plan.summary ?? ""} placeholder="About — one or two sentences for the library card" rows={3}
            style={{ ...field, resize: "vertical", lineHeight: 1.45 }}
            onBlur={(e) => { if (e.target.value !== (plan.summary ?? "")) void savePlan({ summary: e.target.value.trim() || null }); }} />
          <textarea defaultValue={plan.history ?? ""} placeholder="Background (optional)" rows={3}
            style={{ ...field, resize: "vertical", lineHeight: 1.45 }}
            onBlur={(e) => { if (e.target.value !== (plan.history ?? "")) void savePlan({ history: e.target.value.trim() || null }); }} />
          <input defaultValue={plan.sourceNote ?? ""} placeholder="Source note — where the text came from" style={field}
            onBlur={(e) => { if (e.target.value !== (plan.sourceNote ?? "")) void savePlan({ sourceNote: e.target.value.trim() || null }); }} />

          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <label style={{ color: DIM, fontFamily: FONT, fontSize: 12.5 }}>
              Days
              <input type="number" min={1} max={60} defaultValue={plan.dayCount}
                style={{ ...field, width: 78, marginLeft: 8, display: "inline-block" }}
                onBlur={(e) => { const n = Number(e.target.value); if (Number.isInteger(n) && n !== plan.dayCount) void savePlan({ dayCount: n }); }} />
            </label>
            {/* Changing the presentation changes what a day IS (slides vs
                prose), so it is a select rather than something nudged by a
                blur — and the day rows below re-read it immediately. */}
            <label style={{ color: DIM, fontFamily: FONT, fontSize: 12.5 }}>
              Plays as
              <select value={plan.presentation} style={{ ...field, width: "auto", marginLeft: 8, display: "inline-block" }}
                onChange={(e) => void savePlan({ presentation: e.target.value as PlanPresentation })}>
                <option value="deck">a slideshow</option>
                <option value="page">one page</option>
              </select>
            </label>
          </div>
        </section>

        {/* ── The days ──────────────────────────────────────────────────── */}
        <section style={{ display: "flex", flexDirection: "column", gap: 9 }}>
          <p style={{ color: SAGE, fontFamily: FONT, fontSize: 11.5, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0 }}>The days</p>
          {allDays.map((n) => {
            const d = dayByNumber.get(n);
            const ok = dayIsWritten(d, plan.presentation);
            return (
              <div key={n} style={{ background: CARD, border: `1px solid ${ok ? "rgba(46,107,64,0.28)" : "rgba(196,162,101,0.4)"}`, borderRadius: 12, padding: "11px 13px", display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                  <p style={{ color: WARM, fontFamily: FONT, fontSize: 14, fontWeight: 600, margin: 0 }}>
                    Day {n}
                    {d?.title ? <span style={{ color: DIM, fontWeight: 400 }}> — {d.title}</span> : null}
                  </p>
                  <p style={{ color: ok ? SAGE : AMBER, fontFamily: FONT, fontSize: 11.5, margin: 0 }}>
                    {ok
                      ? (plan.presentation === "deck" ? `${d!.slides!.length} slide${d!.slides!.length === 1 ? "" : "s"}` : "written")
                      : "empty"}
                  </p>
                </div>

                <input defaultValue={d?.title ?? ""} placeholder={`Day ${n} heading`} style={field}
                  onBlur={(e) => {
                    const v = e.target.value.trim() || null;
                    if (v === (d?.title ?? null)) return;
                    // A heading alone isn't content — don't try to save a day
                    // that has nothing else in it yet, or the server rightly
                    // refuses with day_empty and the author sees an error for
                    // typing a title first.
                    if (!dayIsWritten(d, plan.presentation)) { setMsg(`Write day ${n} first — the heading saves with it.`); return; }
                    void saveDay(n, { title: v });
                  }} />

                {plan.presentation === "deck" ? (
                  <button type="button" onClick={() => { setMsg(null); setEditingDay(n); }} disabled={busy} style={{ ...btn(), alignSelf: "flex-start" }}>
                    {ok ? "Edit slides" : "Write the slides"}
                  </button>
                ) : (
                  <textarea defaultValue={d?.body ?? ""} placeholder={`Day ${n} — the whole of it, paragraphs separated by a blank line`} rows={5}
                    style={{ ...field, resize: "vertical", lineHeight: 1.5 }}
                    onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (d?.body ?? null) && v) void saveDay(n, { body: v }); }} />
                )}

                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                  {/* A psalm is spliced from the verified BCP Psalter at read
                      time rather than typed in — give the number and, if the
                      day appoints part of it, the verses. */}
                  <label style={{ color: DIM, fontFamily: FONT, fontSize: 12 }}>
                    Psalm
                    <input type="number" min={1} max={150} defaultValue={d?.psalmNumber ?? ""} placeholder="—"
                      style={{ ...field, width: 72, marginLeft: 6, display: "inline-block" }}
                      onBlur={(e) => {
                        const raw = e.target.value.trim();
                        const v = raw === "" ? null : Number(raw);
                        if (v === (d?.psalmNumber ?? null)) return;
                        if (v !== null && !(Number.isInteger(v) && v >= 1 && v <= 150)) { setMsg("A psalm is 1 to 150."); return; }
                        void saveDay(n, { psalmNumber: v, psalmVerseRange: v === null ? null : d?.psalmVerseRange ?? null });
                      }} />
                  </label>
                  <label style={{ color: DIM, fontFamily: FONT, fontSize: 12 }}>
                    verses
                    <input defaultValue={d?.psalmVerseRange ?? ""} placeholder="1-8"
                      style={{ ...field, width: 96, marginLeft: 6, display: "inline-block" }}
                      onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== (d?.psalmVerseRange ?? null)) void saveDay(n, { psalmVerseRange: v }); }} />
                  </label>
                  {d && (
                    <button type="button" onClick={() => void deleteDay(n)} disabled={busy} style={{ ...btn(), color: RED, marginLeft: "auto" }}>
                      Delete day
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* ── Publish / withdraw ────────────────────────────────────────── */}
        <section style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          {plan.archivedAt ? (
            <button type="button" onClick={publish} disabled={busy} style={btn(true)}>Publish to the library</button>
          ) : (
            <button type="button" onClick={archive} disabled={busy} style={{ ...btn(), color: AMBER }}>Withdraw from the library</button>
          )}
          <p style={{ color: DIM, fontFamily: FONT, fontSize: 12, margin: 0, maxWidth: 420, lineHeight: 1.5 }}>
            {plan.archivedAt
              ? "Nobody can see or start this until it's published."
              : "Withdrawing hides it from the library. Anyone part-way through keeps going unless you say otherwise."}
          </p>
        </section>
      </div>
    </Layout>
  );
}
