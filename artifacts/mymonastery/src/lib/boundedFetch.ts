import { noteNetworkFailure, noteNetworkSuccess } from "@/lib/offline";

/**
 * fetch with a bound that actually holds on the phone.
 *
 * `CapacitorHttp` is enabled for this app (capacitor.config.ts), and its
 * bridge REPLACES window.fetch with `async (resource, options)` that never
 * reads `options.signal` — there is not one mention of it in the whole
 * native-bridge bundle. So on device an AbortController times nothing out:
 * the promise stays pending until URLSession gives up, up to a minute.
 *
 * That is what made the owner's Airplane Mode office a blank screen rather
 * than a saved one (2026-09-06): every fallback in the offline layer lives
 * after a `catch` that had not happened yet. Racing a timer is the only bound
 * that works here. The request is left running — it cannot be cancelled
 * natively, and nothing depends on it once we have rejected.
 *
 * Use this anywhere a failure should fall back to something saved.
 */
export const FETCH_BOUND_MS = 8000;

export function boundedFetch(input: string, init?: RequestInit, ms: number = FETCH_BOUND_MS): Promise<Response> {
  return Promise.race([
    fetch(input, init),
    new Promise<Response>((_, reject) =>
      setTimeout(() => reject(new Error(`Timed out: ${input}`)), ms)),
  ]).then(
    /**
     * …AND IT REPORTS WHAT IT LEARNED — but only about OUR OWN SERVER.
     *
     * The whole offline layer fetches through here — the walk, the pages, the
     * pictures, the day-lists — and none of it fed lib/offline's record of
     * whether this app can actually reach anything. Only apiRequest did. So
     * dozens of failures in Airplane Mode taught the app nothing, and
     * isOnline()'s 20-second memory could lapse mid-practice and go back to
     * believing navigator.onLine, which lies.
     *
     * The first version of that reported EVERY request, and a cross-origin
     * one proves nothing about the connection. cacheImage fetches paintings
     * straight from the publishers' hosts with `mode: "cors"`, and a host
     * that sends no CORS header, or a picture a content blocker eats, rejects
     * exactly like a dead network. So one unreachable painting during the
     * launch prefetch told the app it was offline, and the home — on a desk,
     * on wifi — split its cards into "Not available" for the next twenty
     * seconds (owner, 2026-12-16, with the screenshot: "this doesnt make any
     * sense"). Only a request to our own origin can answer "can this app
     * reach anything"; see reportsConnection below.
     */
    (res) => { if (reportsConnection(input)) noteNetworkSuccess(); return res; },
    (err) => { if (reportsConnection(input) && !isAbort(err)) noteNetworkFailure(); throw err; },
  );
}

/**
 * Does this request's outcome say anything about the CONNECTION?
 *
 * Only if it went to our own origin. A relative URL always does. A
 * cross-origin one can fail for a dozen reasons that have nothing to do with
 * this device's network — CORS, a content blocker, a publisher's host being
 * down — and none of them should make the app tell someone their practices
 * are unavailable.
 */
function reportsConnection(input: string): boolean {
  if (!/^[a-z][a-z0-9+.-]*:/i.test(input)) return true; // relative — our own server
  try { return new URL(input, location.href).origin === location.origin; } catch { return false; }
}

/**
 * AN ABORT IS NOT A DEAD NETWORK. A page that unmounts mid-request cancels
 * it, and counting that as evidence of being offline is how a bit of ordinary
 * navigation turned the home grey.
 */
function isAbort(err: unknown): boolean {
  return !!err && typeof err === "object" && (err as { name?: string }).name === "AbortError";
}
