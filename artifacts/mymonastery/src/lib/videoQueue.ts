import { HYMNS, hymnVideoSleeve, type Hymn } from "@/lib/hymnsCatalogue";
import {
  HILDEGARD_YOUTUBE, MARY_LOUS_MASS, TAIZE_SONGS, SPIRITUALS,
  trackLoggedAs, type YouTubeCatalogue,
} from "@/lib/youtubeCatalogues";
import { trackArtwork } from "@/lib/trackArtwork";
import { youtubeIdFrom } from "@/lib/videoEmbed";

/**
 * WHAT PLAYS NEXT — the one place that knows a catalogue's running order.
 *
 * Owner, 2026-12-07: "the youtube player only brings up one video at a time,
 * is there a way it could tell a video was done and play another video" ·
 * "like create a contiuous player of songs".
 *
 * It always COULD tell. components/YouTubePlayer has had an `onEnded` since it
 * was lifted out of CoursePage — the IFrame API is there precisely so we know
 * when a video finishes — and /video passed `onEnded={() => {}}`. What was
 * missing was not the signal but the QUEUE: the page was handed one id and a
 * sleeve in its query string and had no idea there was a catalogue behind it,
 * so the one thing it could have done when a song ended was nothing.
 *
 * So a queue is named, not listed: `?queue=/hymns&qn=6` rather than a hundred
 * ids in the URL. That matters more than it looks. On iOS the /video page is
 * opened at withphoebe.app inside the in-app reader, a SEPARATE web view with
 * its own storage (YouTube refuses capacitor://, Error 153 — see
 * reference_video_embedding), so a queue parked in sessionStorage by the app
 * would be invisible exactly where continuous play is most wanted. A handle in
 * the URL travels; the reader resolves the catalogue from its own bundle.
 *
 * THE FIVE CATALOGUES ARE TWO SHAPES. The hymnal is its own table (Hymn, with
 * a youtubeUrl to parse) and the other four are YouTubeCatalogue (a bare
 * youtubeId). This module is where that difference ends: everything above it
 * sees one list of QueueEntry, in the order the page lists them, already
 * filtered to what can actually play. A catalogue added to lib/youtubeCatalogues
 * joins here by being added to CATALOGUE_SOURCES and nowhere else.
 */

export type QueueEntry = {
  /** The track's own number within its catalogue — the `qn` in the URL, and
   *  stable across releases in a way a list index is not. */
  n: number;
  videoId: string;
  title: string;
  eyebrow: string | null;
  sub: string | null;
  /** How this track is written into the listening log. */
  logAs: string;
  art?: string;
  /** lib/hymnTexts' key, so the words show beneath a public-domain hymn. */
  hymn?: string;
};

const YOUTUBE_SOURCES: readonly YouTubeCatalogue[] = [
  HILDEGARD_YOUTUBE, MARY_LOUS_MASS, TAIZE_SONGS, SPIRITUALS,
];

/** The hymnal, in the order /hymns lists it, as queue entries. */
function hymnEntries(): QueueEntry[] {
  const out: QueueEntry[] = [];
  HYMNS.forEach((h: Hymn, i) => {
    const videoId = h.youtubeUrl ? youtubeIdFrom(h.youtubeUrl) : null;
    if (!videoId) return;
    const s = hymnVideoSleeve(h);
    // `n` is the INDEX here, not a hymn number: a hymn row can carry several
    // numbers ("165, 166") or none at all, so the hymnal has no single number
    // to key on. The index is stable for as long as the table is, which is the
    // same guarantee the page's own ordering gives.
    out.push({
      n: i,
      videoId,
      title: s.title,
      eyebrow: s.eyebrow,
      sub: s.sub,
      logAs: s.logAs,
      hymn: s.hymn,
    });
  });
  return out;
}

function catalogueEntries(cat: YouTubeCatalogue): QueueEntry[] {
  return cat.tracks
    .filter((t) => !!t.youtubeId && !t.hidden)
    .map((t) => ({
      n: t.n,
      videoId: t.youtubeId!,
      title: t.title,
      eyebrow: cat.videoEyebrow,
      sub: t.artist,
      logAs: trackLoggedAs(t),
      art: trackArtwork(cat.path, t.n),
    }));
}

/**
 * Every playable track of a catalogue, in its page's own order.
 *
 * The filtering matches what the catalogue page SHOWS — no `youtubeId`, or
 * `hidden`, and the track is not in the list — because a queue that played
 * something the page refuses to show would be playing a recording the owner
 * took out (lib/youtubeCatalogues keeps those rows on purpose; see `hidden`).
 */
export function queueFor(path: string | null | undefined): QueueEntry[] {
  if (!path) return [];
  if (path === "/hymns") return hymnEntries();
  const cat = YOUTUBE_SOURCES.find((c) => c.path === path);
  return cat ? catalogueEntries(cat) : [];
}

/** Is this a catalogue we know how to play through? */
export function isQueuePath(path: string | null | undefined): boolean {
  return !!path && (path === "/hymns" || YOUTUBE_SOURCES.some((c) => c.path === path));
}

/**
 * The `qn` for a track the caller already has in hand.
 *
 * Found by VIDEO ID rather than by asking the caller for a position, because
 * the two catalogue shapes number themselves differently — a YouTube
 * catalogue's tracks carry their own `n`, the hymnal's rows carry none usable
 * (a row can hold two hymn numbers or none) and are keyed by index. Neither
 * page should have to know which of those it is in order to start a queue.
 *
 * Null when the id is not in that catalogue, which the caller treats as "play
 * this one alone" rather than as an error.
 */
export function queueNForVideo(path: string | null | undefined, videoId: string): number | null {
  const hit = queueFor(path).find((e) => e.videoId === videoId);
  return hit ? hit.n : null;
}

/**
 * Where we are, and what follows.
 *
 * Resolved by the track's `n` and NOT by its position, so a catalogue gaining
 * a track doesn't shunt an open player onto a different song. An `n` that is
 * no longer there (a recording taken down between the tap and the end of the
 * previous song) falls back to the start rather than to nothing — the queue is
 * a running order, and losing your place in it should not end the music.
 */
export function queueAt(path: string | null | undefined, n: number | null): {
  list: QueueEntry[];
  index: number;
  current: QueueEntry | null;
  next: QueueEntry | null;
} {
  const list = queueFor(path);
  if (list.length === 0) return { list, index: -1, current: null, next: null };
  const found = n === null ? -1 : list.findIndex((e) => e.n === n);
  const index = found === -1 ? 0 : found;
  return {
    list,
    index,
    current: list[index] ?? null,
    // STOPS AT THE END. It does not wrap round to track one: a catalogue
    // played through is finished, and a loop would keep a phone singing all
    // night to someone who fell asleep to it.
    next: list[index + 1] ?? null,
  };
}
