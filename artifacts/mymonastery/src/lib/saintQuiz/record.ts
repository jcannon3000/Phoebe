/**
 * EVERY FINISHED SAINT QUIZ IS RECORDED, anonymously, for the trends (owner,
 * 2026-12-19: "also record answers and results so we can see trends and improve")
 * — the answers, the result, and a random id for this device so a retake is not
 * counted as a new person. No account id. Read at /admin/saint-quiz (api
 * routes/saint-quiz.ts).
 *
 * AND NONE IS LOST (owner, 2026-12-22: "i dont think its counting all results").
 * It used to be sent once and forgotten, so a quiz finished with no signal, or
 * while the server was restarting, was never counted; nor was one finished in an
 * app from before recording existed. Now:
 *   • a take waits in the write outbox until the server has it, and is tried again
 *     a few times while the page is still open (a web visitor may never come back);
 *   • the result kept on this device is sent once more on the next open
 *     (sendKeptTake). The server drops a take it already holds, so sending one
 *     that did arrive costs nothing.
 *
 * Kept apart from engine.ts so App.tsx can call sendKeptTake without pulling the
 * quiz's questions into the first download.
 */
import { apiRequest, ApiError } from "@/lib/queryClient";
import { enqueueWrite, dropWrite } from "@/lib/writeOutbox";
import { isNativeShell, isAndroidDevice } from "@/lib/isNativeShell";

const URL = "/api/saint-quiz/takes";
const TAKER_KEY = "phoebe:saint-quiz:taker";
/** `at` of the kept result the server has. */
const SENT_KEY = "phoebe:saint-quiz:sent";
/** engine.ts's KEY: the last result, as saveStored wrote it. */
const STORED_KEY = "phoebe:saint-quiz:v1";
/** Results kept before Dec 19, 2026 don't say which questions they answered. */
const UNKNOWN_SIG = "unknown";
const RETRY_MS = [5_000, 20_000, 60_000];

type Kept = { code: string; answers: number[]; at: number; sig?: string };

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

/** Refused for good: sending the same thing again can't help. */
const isPermanent = (err: unknown) =>
  err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 408 && err.status !== 429;

export function recordTake(take: Kept, fromFriend: boolean): void {
  const platform = isNativeShell() ? (isAndroidDevice() ? "android" : "ios") : "web";
  const body = {
    answers: take.answers, code: take.code, sig: take.sig ?? UNKNOWN_SIG, at: take.at,
    taker: takerId(), platform, fromFriend,
  };
  const id = `saint-quiz-take:${take.at}`;
  enqueueWrite(id, "POST", URL, body);
  const settle = () => {
    dropWrite(id);
    try { window.localStorage.setItem(SENT_KEY, String(take.at)); } catch { /* private mode */ }
  };
  const attempt = (n: number) => {
    void apiRequest("POST", URL, body).then(settle).catch((err) => {
      if (isPermanent(err)) { settle(); return; }
      const wait = RETRY_MS[n];
      if (wait !== undefined) window.setTimeout(() => attempt(n + 1), wait);
    });
  };
  attempt(0);
}

/** The result kept on this device, if the server was never known to get it. */
export function sendKeptTake(): void {
  try {
    const raw = window.localStorage.getItem(STORED_KEY);
    if (!raw) return;
    const kept = JSON.parse(raw) as Partial<Kept>;
    if (typeof kept.code !== "string" || !Array.isArray(kept.answers) || !kept.answers.length || typeof kept.at !== "number") return;
    if (window.localStorage.getItem(SENT_KEY) === String(kept.at)) return;
    recordTake(kept as Kept, false);
  } catch { /* unreadable: nothing to send */ }
}
