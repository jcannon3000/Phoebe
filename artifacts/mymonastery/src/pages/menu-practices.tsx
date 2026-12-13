import { useState } from "react";
import { useLocation } from "wouter";
import { MenuHub, type MenuHubGroup } from "@/components/MenuHub";
import { OFFLINE_PRACTICES, useOnline } from "@/lib/offline";
import { usePracticeDirectory } from "@/lib/practiceDirectory";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";

// The core contemplative practices. (Gratitude is still reachable via its own
// surface; it's just not listed here.) The list itself — its order, its gates
// and why each row is there — lives in lib/practiceDirectory.
export default function MenuPracticesPage() {
  const [, setLocation] = useLocation();
  const all = usePracticeDirectory();
  /**
   * ?contemplative=1 IS GONE (owner, 2026-09-29). It made this page a second
   * thing — the same list with the offices and the daily reading dropped —
   * for the newcomer's "Practice contemplation" card, which now opens
   * /contemplation itself. Nothing linked here with it any more, and an
   * unreachable variant of a page is the kind that quietly goes wrong
   * (reference_second_renderer_drift). One page, one list.
   */
  /**
   * MOST-KEPT FIRST (owner, 2026-12-12: "with practices, order it based on
   * what they've done in the past 14 days"). Days kept in the last 14, from
   * routes/practice-recent. A stable sort: ties, and everything not kept,
   * stay in the directory's own order. No answer yet (or a guest) = that order.
   */
  const { user } = useAuth();
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  /**
   * THE ORDER FIRST, THEN THE ROWS (owner, 2026-12-13: "it first shows the
   * default order then flashes ... it should first just show the order. ...
   * and then have it cascade too"). The last answer is kept on the device and
   * used at once, so a return visit is already in order; a first visit waits
   * for the answer before any row shows (the default order on a failure).
   * Then the rows cascade in (MenuHub `cascade`).
   */
  const CACHE = "phoebe:practice-recent";
  const cached = (() => { try { const v = JSON.parse(localStorage.getItem(CACHE) || "null"); return v && typeof v === "object" && v.days ? v as { days: Record<string, number> } : undefined; } catch { return undefined; } })();
  const recent = useQuery<{ days: Record<string, number> }>({
    queryKey: ["/api/me/practice-recent", tz],
    queryFn: async () => {
      const r = await apiRequest<{ days: Record<string, number> }>("GET", `/api/me/practice-recent?tz=${encodeURIComponent(tz)}`);
      try { localStorage.setItem(CACHE, JSON.stringify(r)); } catch { /* private mode */ }
      return r;
    },
    enabled: !!user,
    staleTime: 5 * 60_000,
    // The device's copy is used as it stands, without re-sorting under them
    // when the fresh answer lands: the order a visit opens on stays put.
    initialData: cached,
    initialDataUpdatedAt: 0,
  });
  const [openingOrder] = useState(() => cached?.days ?? null);
  const waiting = !!user && !openingOrder && !recent.data && !recent.isError;
  const kept = openingOrder ?? recent.data?.days ?? {};
  const practices = all
    .map((p, i) => ({ p, i, n: (p.recentKey && kept[p.recentKey]) || 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.p);
  const go = (p: string) => setLocation(p);
  /**
   * OFFLINE, THE LIST SPLITS IN TWO (owner, 2026-09-06: "on the practices page
   * let's do two sections when it's offline, for available and not available").
   *
   * Which is which comes from lib/offline's registry — the same list the home's
   * "Not available" section and /offline read — so the three surfaces cannot
   * drift apart. A row whose practice the registry doesn't carry needs the
   * network: the climate prayers and the icon catalogue are both fetched.
   *
   * Matched on the registry KEY each row carries, never on its title: titles
   * are copy the owner edits by feel, and a rename would silently empty this
   * list with nothing failing anywhere.
   */
  const online = useOnline();
  const savedKeys = new Set(OFFLINE_PRACTICES.map((p) => p.key));
  const splitForOffline = (groups: MenuHubGroup[]): MenuHubGroup[] => {
    const all = groups.flatMap((g) => g.items);
    const saved = (i: { offlineKey?: string }) => !!i.offlineKey && savedKeys.has(i.offlineKey);
    const available = all.filter(saved);
    const missing = all.filter((i) => !saved(i));
    return [
      ...(available.length ? [{ header: "Available", items: available }] : []),
      ...(missing.length ? [{ header: "Not available", items: missing }] : []),
    ];
  };
  /**
   * ONE EVENLY SPACED LIST (owner, 2026-09-06: "on the practices page make
   * sure everything is spaced properly … don't have gaps").
   *
   * This was two groups — "Daily Office" over the first two rows, then an
   * UNLABELLED group holding everything else — and MenuHub puts 22px between
   * groups against 10px between rows, so the page had a wide, unexplained gap
   * in the middle under a header that named only part of what followed. The
   * rows read as one list now. The only headings on this page are the ones
   * that mean something: Available / Not available, when offline.
   */
  /**
   * SEARCH (owner, 2026-12-13: "have a search bar, and each one of them,
   * consider like not just the name, but what's in there, or like for pray as
   * you go, like guided scripture reflection"). Every word typed has to be
   * found in the name, the line under it, or what the practice holds
   * (lib/practiceDirectory SEARCH_WORDS).
   */
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = words.length
    ? practices.filter((p) => { const hay = `${p.label} ${p.sub} ${p.keywords ?? ""}`.toLowerCase(); return words.every((w) => hay.includes(w)); })
    : practices;
  const hubGroups: MenuHubGroup[] = waiting ? [] : [{
    items: shown.map((p) => ({ offlineKey: p.offlineKey, emoji: p.emoji, label: p.label, sub: p.sub, onClick: () => go(p.href) })),
  }];
  const search = (
    <div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search practices"
        aria-label="Search practices"
        enterKeyHint="search"
        autoCorrect="off"
        style={{
          width: "100%", boxSizing: "border-box", padding: "12px 16px", borderRadius: 14,
          // 16px or larger: Mobile Safari zooms into a smaller field.
          fontSize: 16, lineHeight: "22px", fontFamily: "inherit", color: "#F0EDE6",
          background: "rgba(9,26,16,0.45)", border: "1.5px solid rgba(200,212,192,0.22)", outline: "none",
        }}
      />
      {words.length > 0 && !shown.length && (
        <p style={{ fontSize: 14, color: "#8FAF96", margin: "14px 4px 0" }}>No practice matches “{q.trim()}”.</p>
      )}
    </div>
  );
  return (
    <MenuHub
      title="Practices"
      emoji="🕯️"
      subtitle="Contemplative practices to weave through your day."
      headerSlot={search}
      cascade
      groups={online ? hubGroups : splitForOffline(hubGroups)}
    />
  );
}
