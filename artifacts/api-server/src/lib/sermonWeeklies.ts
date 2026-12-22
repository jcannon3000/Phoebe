import { SHOWS, loadFeed } from "../routes/podcast";
import type { WeeklyPost } from "./weeklyFeed";

/**
 * SUNDAY'S SERMON AS A WEEKLY PUBLICATION.
 *
 * Owner, 2026-12-18: "Under reflections on the customizer, let's have put the
 * 3 different sermons in there and have them come in like a commentary into
 * someone's routine once a week."
 *
 * A commentary in this app is a `weekly_sources` row: the customizer's
 * reflections step lists every enabled source, following one writes a
 * subscription row, and the home shows a card while that source's newest post
 * is unread — then goes quiet until the next one. Everything a weekly needs
 * already exists; a sermon only has to answer the one question a source is
 * asked, "what is your newest post". So these are sources of a third KIND
 * rather than a parallel feature: nothing else in weeklies.ts, the home, the
 * Newsletters page or the push has to learn what a sermon is.
 *
 * The post's url is a PATH, not a link out — openWeeklyIssue sends a path to
 * Phoebe's own router, so the card opens the show page with the episode
 * cued, where it plays. Sermons are audio; there is nothing to read.
 */
export const SERMON_WEEKLIES = [
  {
    slug: "national-cathedral-sermons",
    title: "Washington National Cathedral",
    subtitle: "Sunday's homily",
    description: "The homily preached at Washington National Cathedral on Sunday.",
  },
  {
    slug: "st-john-divine",
    title: "Cathedral of St. John the Divine",
    subtitle: "Sunday's homily",
    description: "The homily preached at the Cathedral of St. John the Divine on Sunday.",
  },
  {
    slug: "ssje-sermons",
    title: "SSJE Monks",
    subtitle: "Sunday's homily",
    description: "The Sunday homily from the Brothers of the Society of Saint John the Evangelist.",
  },
] as const;

/**
 * "HOMILY FROM …" (owner, 2026-12-22: "when the sermons show up in the home
 * routine … Let's call it homilies everywhere now. Homily from blank"). Said on
 * the way out, not in the stored rows, which Admin Tools edits: so the home, the
 * customizer, the widget and the notification all say it, in the apps already
 * installed too.
 */
const HOMILY_FROM: Record<string, string> = {
  "national-cathedral-sermons": "National Cathedral", // whole on a phone's one-line card
  "st-john-divine": "St. John the Divine",
  "ssje-sermons": "the SSJE Monks",
};
export function asHomily<T extends { slug: string; title: string; subtitle: string; description: string }>(s: T): T {
  const plain = (t: string) => t.replace(/\bsermon(s?)\b/gi, (w, many) => {
    const h = many ? "homilies" : "homily";
    return w[0] === "S" ? h[0]!.toUpperCase() + h.slice(1) : h;
  });
  return { ...s, title: `Homily from ${HOMILY_FROM[s.slug] ?? s.title}`, subtitle: plain(s.subtitle), description: plain(s.description) };
}

const SERMON_SLUGS = new Set<string>(SERMON_WEEKLIES.map((s) => s.slug));
export const isSermonWeekly = (slug: string): boolean => SERMON_SLUGS.has(slug);

/** YYYY-MM-DD from a feed's own date string, which may be RFC 822 or ISO. */
function ymd(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function isSunday(raw: string | null | undefined): boolean {
  if (!raw) return false;
  const d = new Date(raw);
  return !Number.isNaN(d.getTime()) && d.getUTCDay() === 0;
}

/**
 * The sermons of a show, newest first — but SUNDAY'S first.
 *
 * Two of these churches post only once a week, so the newest sermon IS the
 * Sunday sermon, whatever day it was uploaded: the Cathedral stamps Sunday's
 * preaching with the Monday it posts it. The SSJE Brothers preach EVERY day,
 * so left alone their source would put a new card on the home each morning —
 * a daily reflection, not the weekly one that was asked for.
 *
 * So: the newest sermon leads, UNLESS a sermon stamped with a Sunday sits in
 * the week behind it, in which case that one does. Both halves matter. The
 * first time this ran, "the newest Sunday-stamped sermon" alone put the
 * Cathedral's 22 November sermon at the top in the middle of Advent, because
 * every sermon since had been posted on a Monday and November's was the last
 * one that happened to carry a Sunday date.
 *
 * `sermon: false` is the feed parser's own mark for an item from a sermon
 * show that isn't preaching — a two-minute prayer, a vigil, a panel.
 */
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** The feed's date furniture off, so the card reads as a sermon, not a log. */
function sermonTitle(raw: string | null | undefined, preacher: string | null | undefined, fallback: string): string {
  let t = (raw ?? "").trim();
  // "December 13, 2026 Sunday Sermon: …" → the part after the date.
  t = t.replace(/^[A-Z][a-z]+ \d{1,2},? \d{4}\s*/, "").trim();
  // "… Sunday Sermon: The Rev. Spencer Brown" → the name or the sermon.
  const after = /sermon\s*[:\u2013\u2014-]\s*(.+)$/i.exec(t);
  if (after?.[1]) t = after[1]!.trim();
  // "Sunday Holy Eucharist Service — 13 December 2026" → drop the tail date,
  // in either order of day and month.
  t = t.replace(/\s*[|\u2013\u2014-]\s*(?:\d{1,2} [A-Z][a-z]+ \d{4}|[A-Z][a-z]+ \d{1,2},? \d{4})\s*$/, "").trim();
  return t || (preacher ?? "").trim() || fallback;
}

export async function sermonPosts(slug: string): Promise<WeeklyPost[]> {
  const show = SHOWS[slug];
  if (!show) return [];
  const feed = await loadFeed(show, 16);
  const sermons = feed.episodes.filter((e) => e.sermon !== false);
  const newest = sermons[0];
  const newestAt = newest?.publishedAt ? new Date(newest.publishedAt).getTime() : NaN;
  const sunday = Number.isNaN(newestAt)
    ? undefined
    : sermons.find((e) => {
      if (!isSunday(e.publishedAt)) return false;
      const at = new Date(e.publishedAt!).getTime();
      return !Number.isNaN(at) && newestAt - at < WEEK_MS;
    });
  const ordered = sunday && sunday.id !== newest?.id
    ? [sunday, ...sermons.filter((e) => e.id !== sunday.id)]
    : sermons;
  return ordered.slice(0, 10).map((e) => ({
    id: e.id,
    title: sermonTitle(e.title, e.preacher, show.title),
    url: `/podcasts/show/${slug}?ep=${encodeURIComponent(e.id)}`,
    published: ymd(e.publishedAt),
  }));
}
