/**
 * TWO DEVICES' COPIES OF ONE COURSE, PUT TOGETHER (owner, 2026-12-22: "For some
 * reason, my progress on all my courses just got reset").
 *
 * Course progress rides the routine (rule_config), and the routine is last
 * write wins: a browser that knew three lessons, saving some unrelated setting,
 * replaced the eight finished on the phone. Lessons are now ADDED UP. The one
 * way a lesson comes off is being un-ticked, which the copy says for itself
 * (`undone`), and only the newer copy is believed about that.
 *
 * TWIN FILES: mymonastery/src/lib/courseMerge.ts and
 * api-server/src/lib/courseMerge.ts must stay the same
 * (courseMerge.test.ts compares them).
 */
type Blob = { completed?: unknown; undone?: unknown; lastId?: unknown; started?: unknown; updatedAt?: unknown };

const COURSE_KEY = /^phoebe:course:[a-z-]+:v1$/;
export const isCourseProgressKey = (k: string): boolean => COURSE_KEY.test(k);

function parse(raw: string | null | undefined): Blob | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Blob) : null;
  } catch { return null; }
}
const ids = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const when = (b: Blob): number => (typeof b.updatedAt === "number" ? b.updatedAt : 0);

/** One spelling for one state, so two devices never keep "correcting" each other. */
function write(completed: string[], b: { undone: string[]; lastId: unknown; started: unknown; at: number }): string {
  return JSON.stringify({
    completed: [...new Set(completed)].sort(),
    ...(b.undone.length ? { undone: [...new Set(b.undone)].sort() } : {}),
    ...(typeof b.lastId === "string" ? { lastId: b.lastId } : {}),
    ...(b.started === true ? { started: true } : {}),
    updatedAt: b.at,
  });
}

/** The two copies as one, or the only one there is; null with neither. */
export function mergeCourse(a: string | null | undefined, b: string | null | undefined): string | null {
  const x = parse(a) ?? parse(b), y = parse(b) ?? parse(a);
  if (!x || !y) return null;
  const [older, newer] = when(x) > when(y) ? [y, x] : [x, y];
  const undone = ids(newer.undone);
  return write([...ids(older.completed), ...ids(newer.completed)].filter((id) => !undone.includes(id)), {
    undone, lastId: newer.lastId ?? older.lastId, started: newer.started, at: when(newer),
  });
}
