/**
 * WHICH EPISCOPAL SAINT ARE YOU? — the scoring, with no AI and no server.
 *
 * Each question's answers are in lib/saintQuiz/data.ts (seven to ten each). An
 * answer adds a few points to some of nine traits (public voice, justice, care,
 * mind, prayer, courage, builder, beauty, bridge-builder) and a nudge to the
 * people it most sounds like. A saint is scored by how closely the person's trait profile —
 * measured from the average taker, so the common traits don't swamp the rare
 * ones — points the same way as the saint's, plus the nudges, plus a small
 * per-saint balancing offset found by simulation (lib/saintQuiz/data.ts), so no
 * one saint wins far more often than another.
 *
 * The result is a code (the closest eight, the five biggest traits, and the share
 * of each that was on offer), not the answers, so a shared link keeps meaning
 * the same thing if the questions are later tuned.
 */
import { SAINTS, QUESTIONS, EXTRA_QUESTIONS, TRAITS, UMEAN, type Saint, type TraitKey } from "./data";

/**
 * The quiz, then the questions that went further. They are no longer asked (owner,
 * 2026-12-18: "just leave them out and take the 12 more button out"; one of the twelve,
 * "When the news is bad", moved into the quiz on 2026-12-19); they stay here
 * only so a result someone kept with them (38 answers) still scores the same.
 * An answer's place in a list of answers is its place here.
 */
export const ALL_QUESTIONS = [...QUESTIONS, ...EXTRA_QUESTIONS];

/**
 * Which question set some answers were made with. Answers are kept by index, so a
 * half-finished run saved before the questions changed is dropped, and the recorded
 * takes (/admin/saint-quiz) are read against the set they answered.
 */
export const QUIZ_SIG = (() => {
  let h = 0;
  for (const q of QUESTIONS) for (const ch of `${q.q}|${q.a.length}`) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return h.toString(36);
})();

const BONUS_W = 0.6;
/** How many people a result keeps: the closest and seven runners-up. */
const TOP_N = 8;

const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * (b[i] ?? 0), 0);
const norm = (a: number[]) => Math.sqrt(dot(a, a)) || 1;

const vecOf = (t: Partial<Record<TraitKey, number>>) => TRAITS.map((k) => t[k] ?? 0);
const SV = SAINTS.map((s) => vecOf(s.t));
const SMEAN = TRAITS.map((_, i) => SV.reduce((a, v) => a + (v[i] ?? 0), 0) / SV.length);
const SCEN = SV.map((v) => v.map((x, i) => x - (SMEAN[i] ?? 0)));
/** The most a person could take on each trait: the best answer to every question. */
const MAX_TRAIT: Record<TraitKey, number> = Object.fromEntries(
  TRAITS.map((k) => [k, QUESTIONS.reduce((s, q) => s + Math.max(...q.a.map((a) => a.t[k] ?? 0)), 0)]),
) as Record<TraitKey, number>;

export const saintById = (id: string): Saint | undefined => SAINTS.find((s) => s.id === id);

export interface QuizResult {
  /**
   * The closest, then seven runners-up (owner, 2026-12-17: "Cna the other close to
   * on the page show like 7 others"). The card shows two of them and the share text
   * three. Links made earlier carry two or three runners-up, and still open.
   */
  top: string[];
  /** The person's five biggest traits, biggest first — the bars on the card and the page. */
  traits: TraitKey[];
  /** For each of those, the share of what the questions offered that they took, 0–100. */
  pct: number[];
}

/** Every trait the person took, as a share of what was on offer (0–1). */
export function traitShares(answers: number[], max: Record<TraitKey, number> = MAX_TRAIT): Record<TraitKey, number> {
  const u = Object.fromEntries(TRAITS.map((k) => [k, 0])) as Record<TraitKey, number>;
  answers.forEach((ai, qi) => {
    const a = ALL_QUESTIONS[qi]?.a[ai];
    if (!a) return;
    for (const k of TRAITS) u[k] += a.t[k] ?? 0;
  });
  return Object.fromEntries(TRAITS.map((k) => [k, max[k] ? u[k] / max[k] : 0])) as Record<TraitKey, number>;
}

export function scoreAnswers(answers: number[]): QuizResult {
  // A kept result that went further: measured against the average over all the questions answered.
  if (answers.length > QUESTIONS.length) return scoreSoFar(answers);
  return score(answers, TRAITS.map((k) => UMEAN[k] ?? 0), MAX_TRAIT);
}

/**
 * A reading partway through, for the check-ins every few questions (owner,
 * 2026-12-17: "after every like 7 it shows you those bars and the top three so
 * far"). Measured against the average taker over ONLY the questions answered so
 * far, and the bars against only what those questions offered: against the whole
 * quiz's average, seven answers would read as below average on every trait.
 */
export function scoreSoFar(answers: number[]): QuizResult {
  const mean = TRAITS.map(() => 0);
  const max = Object.fromEntries(TRAITS.map((k) => [k, 0])) as Record<TraitKey, number>;
  answers.forEach((ai, qi) => {
    const q = ALL_QUESTIONS[qi];
    if (!q || !q.a[ai]) return;
    TRAITS.forEach((k, i) => {
      mean[i] = (mean[i] ?? 0) + q.a.reduce((s, a) => s + (a.t[k] ?? 0), 0) / q.a.length;
      max[k] += Math.max(...q.a.map((a) => a.t[k] ?? 0));
    });
  });
  return score(answers, mean, max);
}

function score(answers: number[], mean: number[], max: Record<TraitKey, number>): QuizResult {
  const u = TRAITS.map(() => 0);
  const bonus: Record<string, number> = {};
  answers.forEach((ai, qi) => {
    const a = ALL_QUESTIONS[qi]?.a[ai];
    if (!a) return;
    TRAITS.forEach((k, i) => { u[i] = (u[i] ?? 0) + (a.t[k] ?? 0); });
    for (const id of Object.keys(a.b)) bonus[id] = (bonus[id] ?? 0) + (a.b[id] ?? 0);
  });
  const uc = u.map((x, i) => x - (mean[i] ?? 0));
  const ranked = SAINTS.map((s, si) => ({
    id: s.id,
    score: 10 * (dot(uc, SCEN[si]!) / (norm(uc) * norm(SCEN[si]!))) + BONUS_W * (bonus[s.id] ?? 0) + s.bias,
  })).sort((a, b) => b.score - a.score);
  const top = ranked.slice(0, TOP_N).map((r) => r.id);
  // Their five biggest traits, as bars (owner, 2026-12-17: "take the triangle out
  // and just have the traits with like loading bars like on the page … top 5").
  const shares = traitShares(answers, max);
  const five = TRAITS.map((k, i) => ({ k, v: shares[k], i })).sort((x, y) => y.v - x.v || x.i - y.i).slice(0, 5);
  return { top, traits: five.map((x) => x.k), pct: five.map((x) => Math.round(x.v * 100)) };
}

/** Each question's mean answer, the parts UMEAN is the sum of. */
const QMEAN = ALL_QUESTIONS.map((q) => TRAITS.map((k) => q.a.reduce((s, a) => s + (a.t[k] ?? 0), 0) / q.a.length));

/**
 * The person's own answers that pulled toward one saint, strongest first (owner,
 * 2026-12-17: "another line for each about how their answers lead to this"). The
 * cosine's numerator splits exactly into one term per answer, so an answer's pull
 * is its share of that plus its bonus for this saint. "None" answers are left out.
 */
export function answersPointingTo(answers: number[], id: string): string[] {
  const si = SAINTS.findIndex((s) => s.id === id);
  if (si < 0) return [];
  // Measured from the average over the questions they answered, as their result was.
  const u = TRAITS.map(() => 0);
  const mean = TRAITS.map(() => 0);
  answers.forEach((ai, qi) => {
    const a = ALL_QUESTIONS[qi]?.a[ai];
    if (!a) return;
    TRAITS.forEach((k, i) => { u[i] = (u[i] ?? 0) + (a.t[k] ?? 0); mean[i] = (mean[i] ?? 0) + (QMEAN[qi]?.[i] ?? 0); });
  });
  const uc = u.map((x, i) => x - (mean[i] ?? 0));
  const scale = 10 / (norm(uc) * norm(SCEN[si]!));
  const pulls: { text: string; pull: number }[] = [];
  answers.forEach((ai, qi) => {
    const a = ALL_QUESTIONS[qi]?.a[ai];
    if (!a || Object.keys(a.t).length === 0) return;
    const c = vecOf(a.t).map((x, i) => x - (QMEAN[qi]?.[i] ?? 0));
    const pull = scale * dot(c, SCEN[si]!) + BONUS_W * (a.b[id] ?? 0);
    if (pull > 0) pulls.push({ text: a.text, pull });
  });
  return pulls.sort((x, y) => y.pull - x.pull).map((x) => x.text);
}

/** perkins.murray.marshall.cooper.PJBRK.69.48.35.32.29 — a result, as a link segment. */
export function resultCode(r: QuizResult): string {
  return `${r.top.join(".")}.${r.traits.join("")}.${r.pct.map((x) => Math.max(0, Math.min(100, Math.round(x)))).join(".")}`;
}

export function parseResultCode(code: string | undefined | null): QuizResult | null {
  if (!code) return null;
  const p = code.split(".");
  const n = p.length - 6;  // people, then the five traits and five shares
  if (n < 3 || n > TOP_N) return null;  // three or four people in an older link
  const ids = p.slice(0, n);
  if (!ids.every((id) => saintById(id)) || new Set(ids).size !== n) return null;
  const tr = p[n]!.split("");
  if (tr.length !== 5 || !tr.every((t) => (TRAITS as string[]).includes(t)) || new Set(tr).size !== 5) return null;
  const pct = p.slice(n + 1).map((x) => Number(x));
  if (!pct.every((x) => Number.isInteger(x) && x >= 0 && x <= 100)) return null;
  return { top: ids, traits: tr as TraitKey[], pct };
}

export const RESULT_PATH = "/saint-quiz";
export const SITE = "https://withphoebe.app";
export const resultPath = (r: QuizResult) => `${RESULT_PATH}/r/${resultCode(r)}`;
export const resultUrl = (r: QuizResult) => `${SITE}${resultPath(r)}`;

/**
 * The words that go with the link in Messages and a post: a person telling a friend
 * what they just did, and asking them to do it too (owner, 2026-12-19: "I just took
 * the what Episcopal Saint quiz are you, and this is the result I get. You can take
 * the quiz too to find out who you are"). The name is in it, so the message still
 * says who they got where no preview shows. The link's own preview (api-server
 * app.ts) keeps its "I am X. Which Episcopal saint are you? Take the quiz."
 */
export function shareText(r: QuizResult): string {
  const s = saintById(r.top[0])!;
  return `I just took the “Which Episcopal saint are you?” quiz, and this is who I got: ${s.name}. You can take the quiz too to find out who you are.`;
}

// ── Storage: the last result stays on the device, so reopening shows it ──────
const KEY = "phoebe:saint-quiz:v1";
export interface Stored {
  code: string; answers: number[]; at: number;
  /** The question set the answers were given to. Answers are kept by position, so they mean
   *  nothing against another set. Missing on results kept before Dec 19, 2026. */
  sig?: string;
}
export function loadStored(): Stored | null {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    if (!raw) return null;
    const v = JSON.parse(raw) as Stored;
    return v && typeof v.code === "string" && Array.isArray(v.answers) ? v : null;
  } catch { return null; }
}
export function saveStored(v: Stored): void {
  try { window.localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private mode: the link still works */ }
}
export function clearStored(): void {
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}
