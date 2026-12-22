import { useLocation } from "wouter";
import { useQueries } from "@tanstack/react-query";
import { MenuHub, type MenuHubGroup } from "@/components/MenuHub";
import { apiRequest } from "@/lib/queryClient";

// ── /menu/sermons — the last three sermons from each church ─────────────────
//
// Owner, 2026-12-22: "Let's just create a new tab that says sermons, and it
// shows the last 3 sermons from those sources. And take it off. Take the
// sermons off Sunday." So this page took over from the "Last Sunday" section
// at the foot of /this-sunday, and the row is back on both menus, after
// Sunday. (An earlier Sermons page, one row per church with a Previous list,
// was taken off the menu on 2026-09-19; this replaces it.)
//
// THREE FROM EACH, not three in all: the Brothers at SSJE preach most days, so
// the three newest overall would often be theirs alone.
//
// NEWEST FIRST AS PREACHED, with no preference for a Sunday. That rule belonged
// to a section headed "Last Sunday", and to the weekly home card
// (api-server lib/sermonWeeklies), which keeps it.
//
// A TAP PLAYS THAT SERMON by its id (?ep=), on the church's own show page, so
// the player, the resume position and the history are the same as everywhere.

const PER_CHURCH = 3;

/**
 * THE OWNER'S THREE, named here rather than read from the registry's `sermons`
 * group: that group holds St. Michael and All Angels, which the owner struck
 * from this list ("Take out mike angel", 2026-12-17), and not SSJE, which the
 * owner asked for the same day. Grace Church came out on 2026-12-18. The names
 * are the owner's too ("Call SSJE Monks").
 */
const CHURCHES = [
  { slug: "national-cathedral-sermons", name: "Washington National Cathedral" },
  { slug: "st-john-divine", name: "Cathedral of St. John the Divine" },
  { slug: "ssje-sermons", name: "SSJE Monks" },
] as const;

type Episode = {
  id: string;
  title: string | null;
  publishedAt: string | null;
  audioUrl: string | null;
  /** Who preached, where the server could read it; never guessed. */
  preacher?: string | null;
  /** False for something in a sermon feed that isn't one (a vigil, a two-minute prayer). */
  sermon?: boolean;
};
type ShowResponse = { episodes?: Episode[]; unavailable?: boolean };

const MONTH = "(?:January|February|March|April|May|June|July|August|September|October|November|December)";
const MONTH_FIRST = new RegExp(`\\b(${MONTH}) (\\d{1,2}),? (\\d{4})\\b`);
const DAY_FIRST = new RegExp(`\\b(\\d{1,2}) (${MONTH}),? (\\d{4})\\b`);
const TITLES = "Br\\.|Fr\\.|Sr\\.|The Rev|The Reverend|The Very|The Rt\\.|The Right|The Most|Bishop|Canon";

/**
 * THE DAY IT WAS PREACHED. Both cathedrals post on the Monday and write
 * Sunday's date in the title, so the title's date wins; SSJE writes none and
 * posts the same day, so its post date stands, read on their own clock (an
 * evening homily is already tomorrow in UTC).
 */
export function sermonDay(ep: Pick<Episode, "title" | "publishedAt">): string {
  const t = ep.title ?? "";
  const a = MONTH_FIRST.exec(t);
  const b = a ? null : DAY_FIRST.exec(t);
  const named = a ? `${a[1]} ${a[2]}, ${a[3]}` : b ? `${b[2]} ${b[1]}, ${b[3]}` : null;
  const at = named ? new Date(`${named} 12:00:00 GMT`) : ep.publishedAt ? new Date(ep.publishedAt) : null;
  if (!at || Number.isNaN(at.getTime())) return "";
  return at.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: named ? "UTC" : "America/New_York" });
}

/**
 * A SERMON'S OWN NAME where it has one, with the preacher under it; else the
 * preacher. Three feeds, three habits: "December 20, 2026 Sunday Sermon: The
 * Rev. …" (only a preacher), "Sunday Holy Eucharist Service — 20 December
 * 2026" (the service; the server reads the preacher from the description) and
 * "The Joy of Christ – Br. Jack Crowley" (both).
 */
export function sermonWords(ep: Pick<Episode, "title" | "preacher">): { label: string; by: string } {
  const raw = (ep.title ?? "").trim();
  const by = (ep.preacher ?? "").trim();
  const afterSermon = /\bsermon\s*[:\u2013\u2014-]\s*(.+)$/i.exec(raw)?.[1]?.trim();
  if (afterSermon) return { label: afterSermon, by: "" };
  const both = new RegExp(`^(.+?)\\s+[\\u2013\\u2014-]\\s+((?:${TITLES}).+)$`).exec(raw);
  if (both) return { label: both[1]!.trim(), by: both[2]!.trim() };
  // What is left once the date is off: the sermon's name, or just the service.
  const bare = raw.replace(MONTH_FIRST, "").replace(DAY_FIRST, "").replace(/^[\s|,\u2013\u2014-]+|[\s|,\u2013\u2014-]+$/g, "").trim();
  if (by && (!bare || /\b(?:Service|Eucharist|Evensong|Mass)\b/i.test(bare))) return { label: by, by: "" };
  return { label: bare || by || "Sermon", by };
}

export default function MenuSermonsPage() {
  const [, setLocation] = useLocation();
  // Twelve deep, from the same server cache the show pages fill: a feed carries
  // other things between sermons, and three are wanted once those are out.
  const feeds = useQueries({
    queries: CHURCHES.map((c) => ({
      queryKey: [`/api/podcasts/show/${c.slug}`, "last-three"],
      queryFn: () => apiRequest("GET", `/api/podcasts/show/${c.slug}?limit=12`) as Promise<ShowResponse>,
      staleTime: 15 * 60_000,
    })),
  });

  const groups: MenuHubGroup[] = CHURCHES.map((c, i) => {
    const q = feeds[i]!;
    const sermons = (q.data?.episodes ?? []).filter((e) => e.sermon !== false && !!e.audioUrl).slice(0, PER_CHURCH);
    if (sermons.length > 0) {
      return {
        header: c.name,
        items: sermons.map((ep) => {
          const { label, by } = sermonWords(ep);
          return {
            emoji: "🎙️",
            label,
            sub: [by, sermonDay(ep)].filter(Boolean).join(" · "),
            onClick: () => setLocation(`/podcasts/show/${c.slug}?ep=${encodeURIComponent(ep.id)}`),
          };
        }),
      };
    }
    // Still asking, or could not read it: said plainly, because an empty
    // section would read as a church that has never preached.
    return {
      header: c.name,
      items: [],
      content: (
        <p style={{ fontSize: 14, lineHeight: "20px", color: "#8FAF96", margin: 0 }}>
          {q.isPending ? "Finding their latest sermons…" : "We couldn't reach their sermons just now."}
        </p>
      ),
    };
  });

  return (
    <MenuHub
      title="Sermons"
      emoji="🎙️"
      subtitle="The last three from each church. Tap one to listen."
      groups={groups}
      ruledHeaders
    />
  );
}
