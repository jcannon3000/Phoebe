import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

/**
 * THE LESSER FEASTS' COLLECTS — FOUND HERE, READ ON THEIR PAGE.
 *
 * Owner, 2026-12-10: "What we want to do is also catalouge the lesser feast
 * prayers. Though we cant display them in phoebe but show them in the reader
 * view, we could have them saved in the backend so when someone searches they
 * would come up."
 *
 * So this is the one part of the prayer library that searches on the SERVER.
 * Every other shelf is matched in the browser because Phoebe holds the words;
 * these the server holds and Phoebe does not, deliberately — the collects are
 * Forward Movement's to publish, under permission from the Domestic and
 * Foreign Missionary Society. The query goes up, a name and a date and a link
 * come back, and the prayer itself is read where it is published.
 *
 * There is no endpoint that would return the text, so this is not a rule the
 * client has to keep: it is a shape it cannot break.
 */

export type FeastPrayerHit = {
  slug: string;
  /** "ABSALOM JONES, Priest, 1818" — Forward Movement's own title. */
  name: string;
  /** "February 13", or null for the few their calendar leaves undated. */
  when: string | null;
  url: string;
};

/**
 * Their page, cut to the collect.
 *
 * The same page carries the saint's life, and the saints index opens it for
 * exactly that. Reached from the PRAYERS it is a prayer that was wanted, so
 * the fragment says so and readerJS keeps the collect and the publisher's
 * permission notice (owner: "limit the reader just to collect").
 */
export function feastCollectUrl(hit: { url: string }): string {
  return `${hit.url}#phoebe-collect=1`;
}

export function useFeastPrayerSearch(query: string) {
  const q = query.trim();
  return useQuery<{ hits: FeastPrayerHit[] }>({
    queryKey: ["/api/feast-prayers/search", q],
    // Below three characters the server answers empty anyway; not asking at
    // all keeps the first keystrokes of every search off the network.
    enabled: q.length >= 3,
    staleTime: 24 * 60 * 60_000,
    queryFn: async () =>
      ((await apiRequest("GET", `/api/feast-prayers/search?q=${encodeURIComponent(q)}`)) as { hits: FeastPrayerHit[] } | null)
      ?? { hits: [] },
    retry: 1,
  });
}
