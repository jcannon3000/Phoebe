// ─── Where a YouTube video can actually play, and what to do where it can't ──
//
// THE RULE IS THE PAGE'S ORIGIN, not the platform. YouTube's player refuses to
// initialise unless the page hosting it has a real http(s) origin; from
// anything else it answers "Error 153 · Video player configuration error".
// That single fact explains every branch below, and it is why the cathedral
// pages used to hand their video to the browser instead of showing it.
//
//   Web            https://withphoebe.app    embeds
//   Android shell  https://localhost         embeds
//   iOS shell      capacitor://localhost     REFUSES — not an http(s) origin
//   Either shell's in-app reader             embeds (it loads real URLs)
//
// Measured on the Pixel 7 emulator (2026-09-18): inside the Android shell the
// IFrame API loads, the player reports ready with a real duration and title,
// and requestFullscreen() on the iframe succeeds from a tap — so on Android
// the video plays inline in our own page and goes full screen without leaving
// it.
//
// iOS can't do that in the app's own web view, so it opens THE SAME PAGE at
// withphoebe.app in the in-app reader, where the origin is real. The person
// gets Phoebe's framing, full screen over the app, with our own Done button —
// never YouTube's page, which is what "watch" used to mean there.
//
// One page, one set of formatting, two containers. Anything that wants to show
// a video asks canEmbedVideoHere() and, when the answer is no, hands the
// person openVideoInReader() for the route they are already on.

import { openExternal } from "@/lib/openExternal";

/** Phoebe on the web — the origin whose pages YouTube will embed from. */
export const WEB_ORIGIN = "https://withphoebe.app";

/**
 * A marker on the URL opened in the reader. The page reads it to drop its own
 * in-page chrome (a back link to a history that doesn't exist there), because
 * the reader supplies Done. Nothing else branches on it.
 */
export const NATIVE_WATCH_PARAM = "inapp";

/**
 * THE iOS SHELL NOW PLAYS VIDEO INLINE, THROUGH A RELAY (owner, 2026-12-10:
 * "i still dont see the music option in the contemplation timer starter" ·
 * "in apps we want videos to play on load").
 *
 * The table above still holds for YouTube's own iframe, so on iOS the app
 * frames public/yt-bridge.html from withphoebe.app and THAT page embeds
 * YouTube, from a real https origin. components/YouTubePlayer drives it over
 * postMessage. The server lets only the app's origins frame that one file.
 */
export const VIDEO_BRIDGE_URL = `${WEB_ORIGIN}/yt-bridge.html`;

/** Does this page reach YouTube through the relay rather than directly? */
export function usesVideoBridge(): boolean {
  if (typeof window === "undefined") return false;
  return window.location.protocol === "capacitor:";
}

/** Can a YouTube video play inline on THIS page? See the notes above. */
export function canEmbedVideoHere(): boolean {
  if (typeof window === "undefined") return false;
  const p = window.location.protocol;
  return p === "https:" || p === "http:" || usesVideoBridge();
}

/** Is this page itself the one we opened inside the reader? */
export function isInReaderWatch(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get(NATIVE_WATCH_PARAM) === "1";
  } catch {
    return false;
  }
}

/** The withphoebe.app address of an in-app route, marked for the reader. */
export function readerWatchUrl(pathAndQuery: string): string {
  const [path, query = ""] = pathAndQuery.split("?");
  const params = new URLSearchParams(query);
  params.set(NATIVE_WATCH_PARAM, "1");
  return `${WEB_ORIGIN}${path}?${params.toString()}`;
}

/**
 * Open a route of ours in the in-app reader so its video can play. Defaults to
 * the page the caller is on, which is what every current caller wants.
 */
export function openVideoInReader(pathAndQuery?: string): boolean {
  if (typeof window === "undefined") return false;
  const here = `${window.location.pathname}${window.location.search}`;
  return openExternal(readerWatchUrl(pathAndQuery ?? here));
}

/** A video's poster frame, straight from YouTube's image host. */
export function youtubePoster(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/** A bare YouTube video id: eleven characters of [A-Za-z0-9_-]. */
export const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/** The video id in any of YouTube's link shapes, or null. */
export function youtubeIdFrom(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
    else if (host === "youtube.com" || host === "music.youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v");
      if (!id) {
        const m = /^\/(?:embed|shorts|live|v)\/([^/?#]+)/.exec(u.pathname);
        id = m?.[1] ?? null;
      }
    }
    return id && YOUTUBE_ID.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** The /video page (pages/video-watch) for one video — for setLocation or
 *  openVideoInReader.
 *   - title: the name of the thing (a hymn's name), set large;
 *   - eyebrow / sub: small lines above and below it (the hymn number; who
 *     sings it);
 *   - from: where Back returns (in-app paths only);
 *   - logAs: what "Log this listening" writes, in place (lib/logListenNow);
 *   - logged: the caller already logged it (the iOS reader, which can't);
 *   - art: the record's sleeve (lib/trackArtwork), so the listening log keeps
 *     a cover rather than a headphones placeholder;
 *   - hymn: lib/hymnTexts key, for the public-domain words beneath. */
export function videoPath(
  id: string,
  opts: {
    title?: string | null; eyebrow?: string | null; sub?: string | null; from?: string | null;
    logAs?: string | null; logged?: boolean; art?: string | null; hymn?: string | null;
    /**
     * PLAY ON THROUGH THIS CATALOGUE (owner, 2026-12-07: "like create a
     * contiuous player of songs"). The catalogue's PATH, not its tracks — the
     * /video page resolves the running order from lib/videoQueue, which is
     * what lets a queue survive the trip into the iOS reader, where the app's
     * own storage is not visible. `queueN` is the track to start on.
     *
     * Omit both and the page plays exactly one video, as it always has.
     */
    queue?: string | null; queueN?: number | null;
  } = {},
): string {
  const q = new URLSearchParams({ v: id });
  if (opts.queue && opts.queue.startsWith("/")) {
    q.set("queue", opts.queue);
    if (typeof opts.queueN === "number") q.set("qn", String(opts.queueN));
  }
  if (opts.title) q.set("title", opts.title);
  if (opts.eyebrow) q.set("eyebrow", opts.eyebrow);
  if (opts.sub) q.set("sub", opts.sub);
  if (opts.from && opts.from.startsWith("/")) q.set("from", opts.from);
  if (opts.logAs) q.set("logAs", opts.logAs);
  if (opts.logged) q.set("logged", "1");
  if (opts.art && /^https:\/\//.test(opts.art)) q.set("art", opts.art);
  if (opts.hymn) q.set("hymn", opts.hymn);
  return `/video?${q.toString()}`;
}
