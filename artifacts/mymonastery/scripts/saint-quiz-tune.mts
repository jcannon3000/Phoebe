/**
 * SAINT QUIZ BALANCE — finds each person's balancing offset (`bias` in
 * src/lib/saintQuiz/data.ts) so that no one wins far more often than anyone else, and
 * refreshes UMEAN (the average taker every score is measured from).
 *
 *   npx tsx scripts/saint-quiz-tune.mts           report only
 *   npx tsx scripts/saint-quiz-tune.mts --write   and write the offsets into data.ts
 *
 * The simulated takers are 30% random (every answer equally likely) and 70% like the
 * people who have actually taken it (70% since 2026-12-19, when the owner saw "a
 * disproportionate amount going to SSJE": the real ones lean to prayer, and an even
 * split with random takers left SSJE first for them far too often) (owner, 2026-12-19: the first 28 leaned hard toward
 * prayer, and 27 of the 44 people never came up). The second half picks each answer as
 * often as real takers did (scripts/saint-quiz-observed.json, matched by wording, plus one
 * so nothing is impossible); an answer with no record yet gets its question's average.
 *
 * The scoring here is engine.ts's, copied: keep them the same.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { QUESTIONS, SAINTS, TRAITS, type Question } from "../src/lib/saintQuiz/data.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, "../src/lib/saintQuiz/data.ts");
const OBSERVED = JSON.parse(readFileSync(join(HERE, "saint-quiz-observed.json"), "utf8")) as { takes: number; questions: Record<string, Record<string, number>> };
const WRITE = process.argv.includes("--write");

const BONUS_W = 0.6;          // engine.ts
const N_TAKERS = 20000;       // per half
const REAL_SHARE = 0.7;

let seed = 1219;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * (b[i] ?? 0), 0);
const norm = (a: number[]) => Math.sqrt(dot(a, a)) || 1;

const SV = SAINTS.map((s) => TRAITS.map((k) => s.t[k] ?? 0));
const SMEAN = TRAITS.map((_, i) => SV.reduce((a, v) => a + v[i]!, 0) / SV.length);
const SCEN = SV.map((v) => v.map((x, i) => x - SMEAN[i]!));
const UMEAN = TRAITS.map((k) => QUESTIONS.reduce((s, q) => s + q.a.reduce((t, a) => t + (a.t[k] ?? 0), 0) / q.a.length, 0));

/** How likely each answer is for a taker like the real ones. */
function realWeights(q: Question): number[] {
  const seen = OBSERVED.questions[q.q];
  if (!seen) return q.a.map(() => 1);
  const known = q.a.map((a) => seen[a.text]);
  const have = known.filter((n): n is number => typeof n === "number");
  const avg = have.length ? have.reduce((s, n) => s + n, 0) / have.length : OBSERVED.takes / q.a.length;
  return known.map((n) => (typeof n === "number" ? n : avg) + 1);
}
const pick = (w: number[]) => { let r = rnd() * w.reduce((s, x) => s + x, 0); for (let i = 0; i < w.length; i++) { r -= w[i]!; if (r <= 0) return i; } return w.length - 1; };

/** Each saint's score before its offset, for one set of answers. */
function baseScores(answers: number[]): number[] {
  const u = TRAITS.map(() => 0);
  const bonus: Record<string, number> = {};
  answers.forEach((ai, qi) => {
    const a = QUESTIONS[qi]!.a[ai]!;
    TRAITS.forEach((k, i) => { u[i]! += a.t[k] ?? 0; });
    for (const id of Object.keys(a.b)) bonus[id] = (bonus[id] ?? 0) + a.b[id]!;
  });
  const uc = u.map((x, i) => x - UMEAN[i]!);
  return SAINTS.map((s, si) => 10 * (dot(uc, SCEN[si]!) / (norm(uc) * norm(SCEN[si]!))) + BONUS_W * (bonus[s.id] ?? 0));
}

const W = QUESTIONS.map(realWeights);
const RANDOM = Array.from({ length: N_TAKERS }, () => baseScores(QUESTIONS.map((q) => Math.floor(rnd() * q.a.length))));
const REAL = Array.from({ length: N_TAKERS }, () => baseScores(QUESTIONS.map((_, qi) => pick(W[qi]!))));

function shares(rows: number[][], bias: number[]): { first: number[]; top3: number[] } {
  const first = SAINTS.map(() => 0), top3 = SAINTS.map(() => 0);
  for (const row of rows) {
    const v = row.map((x, i) => x + bias[i]!);
    const order = v.map((x, i) => [x, i] as const).sort((a, b) => b[0] - a[0]);
    first[order[0]![1]]!++;
    for (const [, i] of order.slice(0, 3)) top3[i]!++;
  }
  return { first: first.map((n) => n / rows.length), top3: top3.map((n) => n / rows.length) };
}
const mixed = (bias: number[]) => {
  const r = shares(RANDOM, bias).first, q = shares(REAL, bias).first;
  return r.map((x, i) => (1 - REAL_SHARE) * x + REAL_SHARE * q[i]!);
};

const before = SAINTS.map((s) => s.bias);
const bias = [...before];
const target = 1 / SAINTS.length;
for (let it = 0; it < 160; it++) {
  const sh = mixed(bias);
  const step = it < 80 ? 4 : it < 130 ? 2 : 1;
  sh.forEach((p, i) => { bias[i]! += step * (target - p); });
}
const round = bias.map((b) => Math.round(b * 100) / 100);

const pct = (x: number) => `${(x * 100).toFixed(1)}%`.padStart(6);
const oldR = shares(RANDOM, before), oldQ = shares(REAL, before);
const newR = shares(RANDOM, round), newQ = shares(REAL, round);
console.log("Who comes first — before | after (random takers, takers like the real ones), even share", pct(target));
SAINTS.map((s, i) => ({ s, i })).sort((a, b) => newQ.first[b.i]! - newQ.first[a.i]!).forEach(({ s, i }) =>
  console.log(`${s.name.padEnd(30)} ${pct(oldR.first[i]!)} ${pct(oldQ.first[i]!)}  | ${pct(newR.first[i]!)} ${pct(newQ.first[i]!)}   top3 ${pct(newQ.top3[i]!)}   bias ${before[i]!.toFixed(2).padStart(5)} → ${round[i]!.toFixed(2).padStart(5)}`));
const spread = (a: number[]) => `${pct(Math.min(...a))} to ${pct(Math.max(...a))}`;
console.log(`\nRange, random takers:   before ${spread(oldR.first)}   after ${spread(newR.first)}`);
console.log(`Range, like real takers: before ${spread(oldQ.first)}   after ${spread(newQ.first)}`);
console.log("UMEAN", JSON.stringify(Object.fromEntries(TRAITS.map((k, i) => [k, +UMEAN[i]!.toFixed(3)]))));

if (WRITE) {
  let src = readFileSync(DATA, "utf8");
  SAINTS.forEach((s, i) => {
    const re = new RegExp(`(\\{ id: "${s.id}",[\\s\\S]*?bias: )-?[\\d.]+( \\})`);
    if (!re.test(src)) throw new Error(`no bias for ${s.id}`);
    src = src.replace(re, `$1${round[i]}$2`);
  });
  src = src.replace(/export const UMEAN: Record<TraitKey, number> = \{[^}]*\};/,
    `export const UMEAN: Record<TraitKey, number> = ${JSON.stringify(Object.fromEntries(TRAITS.map((k, i) => [k, +UMEAN[i]!.toFixed(3)])))};`);
  writeFileSync(DATA, src);
  console.log("\nWrote the offsets and UMEAN into data.ts.");
}
