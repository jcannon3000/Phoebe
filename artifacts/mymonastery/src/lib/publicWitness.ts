import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

/**
 * The Public Policy and Witness prayers, READ FROM OUR OWN TABLE.
 *
 * Owner, 2026-12-09: "we want not replicating the page on the episcopal
 * website, but to put these prayers in the database". The server ingests the
 * publisher on a daily walk (api-server lib/publicWitness) and serves what it
 * holds, so these are prayers in Phoebe's library — searchable beside the
 * Book of Common Prayer's, and still here long after the week they were
 * written for.
 */

export type WitnessPrayer = {
  id: number;
  title: string;
  text: string;
  /** The week it was published for — "December 4". */
  week: string;
  weekUrl: string;
  published: string | null;
};

export type WitnessPrayers = { hub: string; prayers: WitnessPrayer[] };

export function useWitnessPrayers() {
  return useQuery<WitnessPrayers>({
    queryKey: ["/api/public-witness/prayers"],
    // A week's prayers change once a week; the table is the source, not the
    // publisher, so there is nothing to be fresh about within a session.
    staleTime: 6 * 60 * 60_000,
    queryFn: async () =>
      ((await apiRequest("GET", "/api/public-witness/prayers")) as WitnessPrayers | null)
      ?? { hub: "", prayers: [] },
    retry: 1,
  });
}
