import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { openExternalThenMarkRead } from "@/lib/openExternal";
import type { InboxItem } from "@/lib/taizeInbox";

/**
 * Pasted-in Substack WEEKLIES (owner, 2026-09-04: "put any link in through an
 * admin tool to a substack and it would turn it into a weekly").
 *
 * Subscriptions are their own server table, not home-layout keys — the
 * layout's server allowlist strips keys it doesn't know and the customizer
 * hides them on save. Everything that shows a weekly (the home card, the
 * Newsletters page, the customizer's reflections step, the push) reads the
 * one list below, so they agree by construction.
 */
export type WeeklySource = {
  slug: string; siteUrl: string; feedUrl: string;
  title: string; subtitle: string; description: string; emoji: string;
  enabled: boolean; subscribed: boolean;
  /**
   * `feed` reads an RSS URL and opens the publisher's own page. `email` has no
   * feed at all: issues arrive at an address and are read INSIDE Phoebe.
   * `podcast` is a sermon show (owner, 2026-12-18: the three Sunday sermons
   * "come in like a commentary … once a week"); its posts are episodes and
   * its url is a path into this app, so the card opens the show page with the
   * sermon cued and it plays here.
   *
   * Nothing on the client should branch on this directly — use
   * `openWeeklyIssue`, which decides from the post's own url. It is here so a
   * surface can say WHERE something comes from without a second request.
   */
  kind: "feed" | "email" | "podcast";
};

export const WEEKLIES_KEY = ["/api/weeklies"] as const;
export const WEEKLY_LATEST_KEY = ["/api/weeklies/latest"] as const;

/** The inbox source id for a weekly — its read-state key and its card key. */
export const weeklySourceId = (slug: string) => `w:${slug}` as const;

export function useWeeklies(enabled = true): WeeklySource[] {
  const q = useQuery<WeeklySource[]>({
    queryKey: WEEKLIES_KEY,
    enabled,
    staleTime: 5 * 60_000,
    queryFn: async () => ((await apiRequest("GET", "/api/weeklies")) as WeeklySource[] | null) ?? [],
  });
  return q.data ?? [];
}

/** Newest post per slug, one request for all enabled sources. `undefined` while loading. */
export function useWeeklyLatest(enabled: boolean): Record<string, InboxItem | null> | undefined {
  const q = useQuery<Record<string, InboxItem | null>>({
    queryKey: WEEKLY_LATEST_KEY,
    enabled,
    staleTime: 15 * 60_000,
    retry: 1,
    queryFn: async () => ((await apiRequest("GET", "/api/weeklies/latest")) as Record<string, InboxItem | null> | null) ?? {},
  });
  return q.data;
}

/** Follow / unfollow — optimistic on the list, then refetched. */
export async function setWeeklySubscription(qc: QueryClient, slug: string, on: boolean): Promise<void> {
  await qc.cancelQueries({ queryKey: WEEKLIES_KEY });
  qc.setQueryData<WeeklySource[]>(WEEKLIES_KEY, (cur) => (cur ?? []).map((w) => (w.slug === slug ? { ...w, subscribed: on } : w)));
  try {
    await apiRequest("PUT", `/api/weeklies/${slug}/subscription`, { on });
  } finally {
    void qc.invalidateQueries({ queryKey: WEEKLIES_KEY });
  }
}

export function useSetWeeklySubscription(): (slug: string, on: boolean) => Promise<void> {
  const qc = useQueryClient();
  return (slug, on) => setWeeklySubscription(qc, slug, on);
}

/**
 * OPEN AN ISSUE — the one place that decides between the in-app reader and the
 * publisher's page.
 *
 * Two surfaces open a publication: the home card (DailyProgressBody) and the
 * reflections list (menu-newsletters). They have drifted apart before
 * ([[reference_second_renderer_drift]]), so the rule lives here and both call
 * it rather than each holding its own copy.
 *
 * The rule is the POST's URL, not the source's kind: a feed post is always an
 * absolute http(s) link to the publisher, and a mailed issue is always a path
 * inside this app (`/publication/<slug>/<id>`, built by the server). Reading
 * the url means a surface that forgot to fetch `kind` still does the right
 * thing, and there is no third state to get wrong.
 */
export function openWeeklyIssue(args: {
  url: string;
  /** Marks it read in the inbox. Called when the reader opens, as the external path does. */
  onRead: () => void;
  previous?: { title: string; url: string }[];
  /** wouter's setLocation — passed in so this module stays outside the router. */
  navigate: (path: string) => void;
}): void {
  const { url, onRead, previous = [], navigate } = args;
  if (!url) return;
  if (url.startsWith("/")) {
    onRead();
    navigate(url);
    return;
  }
  openExternalThenMarkRead(url, onRead, { reader: true, ...(previous.length ? { previous } : {}) });
}

export type PublicationIssue = {
  id: number;
  publication: { slug: string; title: string; subtitle: string; emoji: string };
  subject: string;
  hostedUrl: string | null;
  bodyText: string;
  received: string | null;
};

/** One mailed issue, in full, for the in-app reader. */
export function usePublicationIssue(slug: string, id: number | null) {
  return useQuery<PublicationIssue | null>({
    queryKey: ["/api/weeklies", slug, "issues", id],
    enabled: !!slug && id != null,
    staleTime: 10 * 60_000,
    queryFn: async () =>
      ((await apiRequest("GET", `/api/weeklies/${slug}/issues/${id}`)) as PublicationIssue | null) ?? null,
  });
}
