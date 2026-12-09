import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

/**
 * The Public Policy and Witness weekly prayers (api-server lib/publicWitness).
 *
 * Owner, 2026-12-09: "then look through all these prayers and consider where
 * we could display them … you might have to do a similar thing of having
 * reader views display portions of the page, like taize".
 *
 * Three or four intercessions a week from The Episcopal Church's Office of
 * Government Relations, each named, each about something happening now. They
 * are read one at a time — the Book of Common Prayer reader's shape, because
 * it is the same act.
 */
export type WitnessPrayer = { id: string; title: string; text: string };
export type WitnessWeek = {
  title: string;
  url: string;
  published: string | null;
  about: string | null;
  /** Empty for a week that is only LISTED — fetch it by url to read it. */
  prayers: WitnessPrayer[];
};
export type WitnessPayload = { hub: string; weeks: WitnessWeek[] };

export const PUBLIC_WITNESS_KEY = ["/api/public-witness"] as const;

export function usePublicWitness(enabled = true) {
  return useQuery<WitnessPayload | null>({
    queryKey: PUBLIC_WITNESS_KEY,
    enabled,
    staleTime: 30 * 60_000,
    queryFn: async () => ((await apiRequest("GET", "/api/public-witness")) as WitnessPayload | null) ?? null,
  });
}

/** An earlier week, fetched when it is opened — the list only carries its name. */
export function useWitnessWeek(url: string | null) {
  return useQuery<WitnessWeek | null>({
    queryKey: ["/api/public-witness/week", url],
    enabled: !!url,
    staleTime: 30 * 60_000,
    queryFn: async () =>
      ((await apiRequest("GET", `/api/public-witness/week?url=${encodeURIComponent(url!)}`)) as WitnessWeek | null) ?? null,
  });
}

/** "Public Witness Weekly Prayers – December 4" → "December 4". */
export function weekLabel(title: string): string {
  const m = /[–-]\s*(.+)$/.exec(title.trim());
  return (m?.[1] ?? title).trim();
}

/** The opening words of a prayer, for the row under its name. */
export function openingWords(text: string, max = 92): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${(at > 40 ? cut.slice(0, at) : cut).trim()}…`;
}
