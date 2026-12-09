// How often each reflection is opened, so the Reflections page can put the
// ones a person actually reads at the top (owner, 2026-12-09: "display in order
// of how often the user views each").
//
// Counted in DAYS, not taps: opening one three times this morning is one day.
// This is the on-device half, which is all a signed-out reader has; signed in,
// the page also asks the server (/api/me/reflection-counts), which remembers
// reads from before this existed and from other devices.

const KEY = "phoebe:reflection-views";
export const REFLECTION_VIEW_WINDOW_DAYS = 90;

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
