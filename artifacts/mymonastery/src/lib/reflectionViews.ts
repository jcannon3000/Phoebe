// How often each reflection is opened, so the Reflections page can put the
// ones a person actually reads at the top (owner, 2026-12-09: "display in order
// of how often the user views each").
//
// Counted in DAYS, not taps: opening one three times this morning is one day.
// This is the on-device half, which is all a signed-out reader has; signed in,
// the page also asks the server (/api/me/reflection-counts), which remembers
// reads from before this existed and from other devices.

import { apiRequest } from "@/lib/queryClient";

const KEY = "phoebe:reflection-views";
// 14 days (was 90; owner, 2026-12-10: "have the order based on consumption in
// the last 14 days"). The server query takes the same window (`since`).
export const REFLECTION_VIEW_WINDOW_DAYS = 14;

/**
 * THE ACCOUNT'S COUNTS, KEPT FOR NEXT TIME (owner, 2026-12-10: "When you go to
 * reflections, it shows the default order, then it just flash changes to the
 * ranked order … dont change the order, have the order … preloaded").
 *
 * The page used to sort by this device's record, then re-sort when the
 * server's counts arrived. Now the server's answer is saved here and only
 * used on the NEXT visit; the order a visit opens with is the order it keeps.
 */
const SERVER_KEY = "phoebe:reflection-rank";

export function cachedServerReflectionCounts(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(SERVER_KEY) ?? "{}");
    return v && typeof v === "object" && v.counts && typeof v.counts === "object" ? v.counts : {};
  } catch { return {}; }
}

export function cacheServerReflectionCounts(counts: Record<string, number>): void {
  try { localStorage.setItem(SERVER_KEY, JSON.stringify({ at: Date.now(), counts })); } catch { /* quota */ }
}

/**
 * PRELOAD, once per launch: ask for the account's counts in the background so
 * Reflections opens already ranked, even on the first visit after a launch.
 * Signed-in accounts only — the endpoint needs one.
 */
let preloaded = false;
export function preloadReflectionCounts(): void {
  if (preloaded) return;
  preloaded = true;
  void apiRequest<{ counts?: Record<string, number> }>("GET", `/api/me/reflection-counts?since=${reflectionViewsSince()}`)
    .then((j) => { if (j && j.counts && typeof j.counts === "object") cacheServerReflectionCounts(j.counts); })
    .catch(() => { /* offline: last visit's counts stand */ });
}

/** The ranking a visit opens with, and keeps: this device's record and the account's last-known counts. */
export function reflectionRankSnapshot(): Record<string, number> {
  const local = localReflectionViewCounts();
  const server = cachedServerReflectionCounts();
  const out: Record<string, number> = { ...server };
  for (const [k, n] of Object.entries(local)) out[k] = Math.max(out[k] ?? 0, n);
  return out;
}

function ymdOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** The first day that still counts. */
export function reflectionViewsSince(): string {
  const d = new Date();
  d.setDate(d.getDate() - REFLECTION_VIEW_WINDOW_DAYS);
  return ymdOf(d);
}

function read(): Record<string, string[]> {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return v && typeof v === "object" ? v : {};
  } catch { return {}; }
}

export function noteReflectionView(key: string): void {
  try {
    const all = read();
    const today = ymdOf(new Date());
    const since = reflectionViewsSince();
    const days = Array.isArray(all[key]) ? all[key]!.filter((d) => d >= since) : [];
    if (!days.includes(today)) days.push(today);
    all[key] = days;
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* private mode / quota */ }
}

/** { source: days opened on this device, inside the window } */
export function localReflectionViewCounts(): Record<string, number> {
  const since = reflectionViewsSince();
  const out: Record<string, number> = {};
  for (const [k, days] of Object.entries(read())) {
    if (Array.isArray(days)) out[k] = days.filter((d) => d >= since).length;
  }
  return out;
}
