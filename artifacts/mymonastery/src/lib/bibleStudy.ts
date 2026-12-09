import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { nextSundayYmdNY } from "@/lib/sundayDate";

/**
 * The coming Sunday's Bible study, in three parts (api-server lib/bibleStudy).
 *
 * Owner, 2026-12-09: "maybe on this sunday have a reader for the three
 * different sections. Have a section that says study, and then three cards,
 * one that displays each section in a reader."
 *
 * ONE QUERY, shared by This Sunday's three cards and the reader each of them
 * opens — so opening a part is instant and the reader never shows a spinner
 * for text the page it came from already had.
 */
export type StudySection = { label: string; minutes: number | null; text: string };
export type StudyPartKey = "word" | "study" | "invitation";
export type StudyPart = {
  key: StudyPartKey; title: string; blurb: string;
  minutes: number | null; sections: StudySection[];
};
export type BibleStudy = {
  sundayDate: string;
  title: string;
  url: string;
  readings: string | null;
  author: string | null;
  parts: StudyPart[];
};

/**
 * The SAME Sunday the page resolved, passed to the server.
 *
 * Both sides mirror the lectionary's New York clock (lib/sundayDate explains
 * why), but only one of them can be the one that decides — otherwise the study
 * and the readings disagree for the hours either side of midnight.
 */
export function bibleStudyQuery(sundayDate?: string | null) {
  const date = sundayDate || nextSundayYmdNY();
  return {
    queryKey: ["/api/bible-study/sunday", date] as const,
    queryFn: async () =>
      ((await apiRequest("GET", `/api/bible-study/sunday?date=${date}`)) as BibleStudy | null) ?? null,
    staleTime: 60 * 60_000,
  };
}

export function useBibleStudy(sundayDate?: string | null) {
  return useQuery<BibleStudy | null>(bibleStudyQuery(sundayDate));
}

/** Has a study actually been published for that Sunday? `parts` is the tell. */
export const hasStudy = (s: BibleStudy | null | undefined): boolean => (s?.parts?.length ?? 0) > 0;
