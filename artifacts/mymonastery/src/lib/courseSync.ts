/**
 * COURSE PROGRESS, THE SAME ON EVERY DEVICE (owner, 2026-12-22: "The learn page
 * isn't showing me my progress on all the different ones" · "my progress on all
 * my courses just got reset").
 *
 * The Saints, Brother Lawrence and the Way of Love's quiz results were kept on
 * the device they were done on and nowhere else. Now each device sends what it
 * has and takes in what the others had (api-server lib/courseProgress): on
 * opening, on coming back to the front, a moment after a lesson is finished,
 * and before signing out. Lessons are only ever ADDED, on both sides.
 *
 * (The Way of Love's lessons heard ride the routine: lib/routineSync, lib/courseMerge.)
 */
import { apiRequest } from "@/lib/queryClient";

type Finished = { lesson: string; at: number; data?: { right: number; total: number } };
type Progress = { saints: Finished[]; presence: Finished[]; "wol-quiz": Finished[] };

const LISTS = {
  saints: { key: "phoebe:saints-course", event: "phoebe:saints-course-changed" },
  presence: { key: "phoebe:presence-course", event: "phoebe:presence-course-changed" },
} as const;
const QUIZ = { key: "phoebe:course:way-of-love:quiz:v1", event: "phoebe:wol-quiz" };
const KEYS = [LISTS.saints.key, LISTS.presence.key, QUIZ.key];
/** The account this device's progress belongs to. */
const OWNER = "phoebe:course-sync-owner";
/** Progress an account left here that the server hasn't got: signed out with no
 *  connection. Waits for that account and is never shown to another. */
const stashKey = (id: string) => `phoebe:course-stash:${id}`;

function readObj(key: string): Record<string, unknown> {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}
const list = (o: Record<string, unknown>): string[] => (Array.isArray(o.done) ? o.done.filter((x): x is string => typeof x === "string") : []);

function collect(): Progress {
  const rows = (key: string): Finished[] => {
    const o = readObj(key);
    const done = list(o);
    // The list says when the course was last worked on, not each lesson: the
    // newest one carries it.
    return done.map((lesson, i) => ({ lesson, at: i === done.length - 1 && typeof o.at === "number" ? o.at : 0 }));
  };
  const quiz = Object.entries(readObj(QUIZ.key)).flatMap(([lesson, r]) => {
    const { right, total, at } = (r ?? {}) as { right?: unknown; total?: unknown; at?: unknown };
    if (typeof right !== "number" || typeof total !== "number") return [];
    return [{ lesson, at: Date.parse(String(at)) || 0, data: { right, total } }];
  });
  return { saints: rows(LISTS.saints.key), presence: rows(LISTS.presence.key), "wol-quiz": quiz };
}

let applying = false;
function apply(p: Partial<Progress>): void {
  const put = (key: string, event: string, next: unknown) => {
    const text = JSON.stringify(next);
    if (text === localStorage.getItem(key)) return;
    localStorage.setItem(key, text);
    applying = true;
    try { window.dispatchEvent(new Event(event)); } finally { applying = false; }
  };
  for (const course of ["saints", "presence"] as const) {
    const rows = p[course];
    if (!Array.isArray(rows) || rows.length === 0) continue;
    const o = readObj(LISTS[course].key);
    const mine = list(o);
    const news = rows.map((r) => r.lesson).filter((l) => !mine.includes(l));
    const at = Math.max(typeof o.at === "number" ? o.at : 0, ...rows.map((r) => r.at));
    // `at` stays out until it is known, so the course's own opening day stands in.
    put(LISTS[course].key, LISTS[course].event, { ...o, done: [...news, ...mine], ...(at > 0 ? { at } : {}) });
  }
  const quizzes = p["wol-quiz"];
  if (Array.isArray(quizzes) && quizzes.length) {
    const all = readObj(QUIZ.key) as Record<string, { at?: string }>;
    for (const r of quizzes) {
      if (!r.data || (Date.parse(String(all[r.lesson]?.at)) || 0) >= r.at) continue;
      all[r.lesson] = { ...r.data, at: new Date(r.at).toISOString() } as { at: string };
    }
    put(QUIZ.key, QUIZ.event, all);
  }
}

function stashFor(id: string): void {
  const held: Record<string, string> = {};
  for (const k of KEYS) { const v = localStorage.getItem(k); if (v) held[k] = v; }
  if (Object.keys(held).length) localStorage.setItem(stashKey(id), JSON.stringify(held));
}
function clearLive(): void { for (const k of KEYS) localStorage.removeItem(k); }

/** The account changed hands without a sign-out: set the last one's aside. */
function claim(id: string): void {
  const owner = localStorage.getItem(OWNER);
  if (owner && owner !== id) { stashFor(owner); clearLive(); }
  localStorage.setItem(OWNER, id);
  const held = readObj(stashKey(id)) as Record<string, string>;
  if (Object.keys(held).length === 0) return;
  // Read what was held as this device's own, then add back what was here since.
  const since = collect();
  clearLive();
  for (const k of KEYS) if (typeof held[k] === "string") localStorage.setItem(k, held[k]!);
  apply(since);
  localStorage.removeItem(stashKey(id));
}

let person: { id: string; account: boolean } | null = null;
let turn = 0;
let running: Promise<boolean> | null = null;
let again = false;

/** Send what is here, take in the rest. True once the server has it all. */
export function syncCourses(): Promise<boolean> {
  if (!person) return Promise.resolve(false);
  if (running) { again = true; return running; }
  const mine = ++turn;
  running = (async () => {
    try {
      do {
        again = false;
        const all = (await apiRequest("POST", "/api/me/course-progress", collect())) as Partial<Progress> | null;
        // Signed out, or someone else signed in, while it was on its way.
        if (mine !== turn) return false;
        if (all) apply(all);
      } while (again);
      return true;
    } catch { return false; /* offline: the next time the app comes forward */ }
    finally { if (mine === turn) running = null; }
  })();
  return running;
}

/** Who is using the app. An account-less phone syncs too, to its own row, which
 *  the account it later signs in to takes over. */
export function setCoursePerson(id: number | string | null, account: boolean): void {
  const next = id == null ? null : { id: String(id), account };
  if (next?.id === person?.id && next?.account === person?.account) return;
  person = next;
  turn++; running = null;
  if (!next) return;
  try {
    if (next.account) claim(next.id);
    // Someone's session ran out here: what is on the device is theirs, and must
    // not go up as the account-less phone's own.
    else if (localStorage.getItem(OWNER)) { person = null; return; }
  } catch { /* private mode */ }
  void syncCourses();
}

/** Before the session ends: send it all, then leave the device clean for the
 *  next person. What couldn't be sent is set aside for this account. */
export async function handInCourses(): Promise<void> {
  const who = person;
  const sent = await Promise.race([syncCourses(), new Promise<boolean>((r) => setTimeout(() => r(false), 6000))]);
  person = null;
  turn++; running = null;
  try {
    const owner = who?.account ? who.id : localStorage.getItem(OWNER);
    if (!sent && owner) stashFor(owner);
    if (sent || owner) clearLive();
    localStorage.removeItem(OWNER);
  } catch { /* private mode */ }
}

export function installCourseSync(): void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let last = 0;
  const soon = () => {
    if (applying) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => { timer = null; void syncCourses(); }, 800);
  };
  const front = () => {
    if (document.visibilityState === "hidden" || Date.now() - last < 30_000) return;
    last = Date.now();
    void syncCourses();
  };
  for (const e of [LISTS.saints.event, LISTS.presence.event, QUIZ.event]) window.addEventListener(e, soon);
  window.addEventListener("online", () => { void syncCourses(); });
  window.addEventListener("phoebe:appactive", front);
  document.addEventListener("visibilitychange", front);
}
