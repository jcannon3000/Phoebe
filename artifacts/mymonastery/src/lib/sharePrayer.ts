import { isNativeShell } from "./isNativeShell";

/**
 * SHARE A PRAYER.
 *
 * Owner, 2026-12-10: "Lets have a way people could share prayers from the
 * intercession list."
 *
 * Praying for someone and telling them you are praying for them are nearly the
 * same act, and a prayer is one of the few things in this app that is meant to
 * be passed on. This is the one place that decides HOW, because the answer is
 * not the same for every shelf.
 *
 * WHAT GETS SENT, AND WHY IT DIFFERS
 *
 *   The Book of Common Prayer, and its collects — the WORDS. The 1979 book is
 *   the Church's own, published freely, and Phoebe already ships every line of
 *   it; a prayer you can read on a plane is a prayer you can send to someone
 *   without asking them to open a website.
 *
 *   The week's intercessions, and the lesser feasts' collects — the LINK, and
 *   never the words. Those belong to The Episcopal Church's Office of
 *   Government Relations and to Forward Movement. Phoebe reads them on the
 *   publisher's own page for exactly this reason, and a share that quietly
 *   lifted the text out would undo that in one tap
 *   ([[reference_feast_prayers_index]]). The recipient gets what we get: the
 *   publisher's page, with the publisher's name on it.
 *
 * THE LADDER is lib/sharePrayerRequest's, proven on the prayer requests: the
 * native sheet first, the Web Share API second, the clipboard last. Inside the
 * Capacitor shell the origin is capacitor://localhost, so any link we send has
 * to be the public domain spelled out — a share that posts an app-internal URL
 * is worse than no share at all.
 */

const PUBLIC_BASE = "https://withphoebe.app";

export type SharePrayerInput = {
  title: string;
  /** Present only for the shelves Phoebe holds the words of. */
  text?: string;
  /** Who it belongs to — the line at the foot of the slide. */
  provenance?: string;
  /** Present for the ones read on a publisher's page. Wins over `text`. */
  url?: string;
};

/** What a share actually carries, kept separate so it can be read in a test. */
export function sharePrayerPayload(p: SharePrayerInput): { title: string; text: string; url?: string } {
  if (p.url) {
    // A LINK, no words. See above: these are not ours to retype.
    return {
      title: p.title,
      text: `${p.title}\n\nA prayer on Phoebe:`,
      url: p.url,
    };
  }
  const foot = [p.provenance, `Shared from Phoebe · ${PUBLIC_BASE}`].filter(Boolean).join("\n");
  // No `url` on this one on purpose: given both, several apps drop the text
  // and send the link alone, which would turn a prayer into an advert.
  return {
    title: p.title,
    text: `${p.title}\n\n${(p.text ?? "").trim()}\n\n${foot}`,
  };
}

/**
 * Returns `{ copied: true }` only on the clipboard path, so a caller can flash
 * "Copied ✓" — the native and Web Share sheets acknowledge themselves.
 */
export async function sharePrayer(p: SharePrayerInput): Promise<{ copied: boolean }> {
  const payload = sharePrayerPayload(p);

  if (isNativeShell()) {
    window.dispatchEvent(new CustomEvent("phoebe:share", { detail: payload }));
    return { copied: false };
  }

  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (typeof nav.share === "function") {
    try {
      await nav.share(payload);
      return { copied: false };
    } catch {
      // Cancelled, or refused — fall through to the clipboard.
    }
  }

  const flat = payload.url ? `${payload.title}\n${payload.url}` : payload.text;
  try {
    await navigator.clipboard.writeText(flat);
    return { copied: true };
  } catch {
    // LAST DITCH, AND IT CAN ITSELF FAIL. An embedded web view may refuse
    // prompt() outright and throw — caught here because a share that cannot
    // share should come to nothing quietly, never take the prayer off the
    // screen with an unhandled error.
    try { window.prompt("Copy this prayer", flat); } catch { /* nothing left to try */ }
    return { copied: false };
  }
}
