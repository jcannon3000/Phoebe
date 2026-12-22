import { useLocation } from "wouter";
import { useQueries } from "@tanstack/react-query";
import { MenuHub, MenuRow, type MenuHubGroup } from "@/components/MenuHub";
import { apiRequest } from "@/lib/queryClient";
import { useOnline } from "@/lib/offline";
import { useShowCourses, courseCompletion } from "@/lib/cacCourses";

// ── /menu/podcasts — the sermons, and the shows ─────────────────────────────
//
// Owner, 2026-12-22: "a podcast page, then you click it, and there's one
// section that's sermon, the last 3 from each, just as it used to show up on
// Sunday. And then also do the National Cathedral podcast on there as well. As
// well as show the Way of Love … instead of on courses."
//
// So: Sermons, one section, each church's name typed once with its last three
// under it (owner, later that day: "just have the last 3 sermons from each, and
// then just have it Washington National Cathedral. Like just type the names";
// it had been the name on every one of nine cards); then the shows, a row each.
// It was the Sermons page for a few hours, and /menu/sermons still opens it.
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
  return at.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: named ? "UTC" : "America/New_York" });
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

export default function MenuPodcastsPage() {
  const [, setLocation] = useLocation();
  const online = useOnline();
  // Twelve deep, from the same server cache the show pages fill: a feed carries
  // other things between sermons, and three are wanted once those are out.
  const feeds = useQueries({
    queries: CHURCHES.map((c) => ({
      queryKey: [`/api/podcasts/show/${c.slug}`, "last-three"],
      queryFn: () => apiRequest("GET", `/api/podcasts/show/${c.slug}?limit=12`) as Promise<ShowResponse>,
      staleTime: 15 * 60_000,
    })),
  });

  // All three first, so a slow church never slips in above a row already read.
  const waiting = feeds.some((q) => q.isPending);
  const churches = CHURCHES.map((c, i) => ({
    ...c,
    sermons: (feeds[i]!.data?.episodes ?? []).filter((e) => e.sermon !== false && !!e.audioUrl).slice(0, PER_CHURCH),
  }));
  const heardFrom = churches.filter((c) => c.sermons.length > 0);
  // Said plainly: a church left out because its feed didn't answer would read
  // as one that hasn't preached.
  const missing = waiting ? [] : churches.filter((c) => c.sermons.length === 0).map((c) => c.name);
  const note = waiting ? "Finding the latest sermons…" : missing.length ? `We couldn't reach ${missing.join(" or ")} just now.` : null;

  // Bishop Curry's Way of Love opens its seasons, which carry their own
  // progress; the row says how much of it has been heard.
  const { data: curry } = useShowCourses("way-of-love-curry");
  const seasons = curry?.courses ?? [];
  const heard = seasons.reduce((n, c) => n + courseCompletion(c).completedCount, 0);
  const episodes = seasons.reduce((n, c) => n + courseCompletion(c).total, 0);

  const groups: MenuHubGroup[] = [
    {
      header: "Sermons",
      items: [],
      content: (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {!waiting && heardFrom.map((c) => (
            <div key={c.slug}>
              <h3 style={{ fontSize: 15, lineHeight: "20px", fontWeight: 600, color: "#C8D4C0", margin: "0 0 8px" }}>{c.name}</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
                {c.sermons.map((ep) => {
                  const { label, by } = sermonWords(ep);
                  return (
                    <MenuRow
                      key={ep.id}
                      emoji="🎙️"
                      label={label}
                      sub={[by, sermonDay(ep)].filter(Boolean).join(" · ")}
                      muted={!online}
                      onClick={() => setLocation(`/podcasts/show/${c.slug}?ep=${encodeURIComponent(ep.id)}`)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
          {note && <p style={{ fontSize: 14, lineHeight: "20px", color: "#8FAF96", margin: 0 }}>{note}</p>}
        </div>
      ),
    },
    {
      header: "Podcasts",
      items: [
        {
          emoji: "⛪",
          label: "Crossroads with Dean Randy Hollerith",
          sub: "Washington National Cathedral",
          muted: !online,
          onClick: () => setLocation("/podcasts/show/nc-crossroads"),
        },
        {
          emoji: "\u{1F49A}", // 💚, its own from the Learn page
          label: "The Way of Love",
          sub: ["Bishop Michael Curry", heard > 0 ? `${heard} of ${episodes} episodes heard` : seasons.length ? `${seasons.length} seasons` : ""].filter(Boolean).join(" · "),
          muted: !online,
          onClick: () => setLocation("/cac-show/way-of-love-curry"),
        },
      ],
    },
  ];

  return (
    <MenuHub
      title="Podcasts"
      emoji="🎧"
      subtitle="Sermons from three churches, and two shows to follow."
      groups={groups}
      ruledHeaders
    />
  );
}
