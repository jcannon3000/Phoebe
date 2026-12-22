import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { bibleUrl } from "@/lib/bibleGatewayUrl";

/**
 * The coming Sunday's Bible study — THE LINK, NOT THE TEXT.
 *
 * Owner, 2026-12-09: "dont copy the text into phoebe … do the taize prayer
 * model … where it is displaying a part of that page as a reader." So the
 * server reads STRUCTURE only (which of the three movements the week's study
 * carries, and the minutes each claims) and a card opens The Episcopal
 * Church's own page in Phoebe's reader, landed on that movement.
 */
export type StudyPartKey = "big" | "deeper" | "invitation";
export type StudyPart = {
  key: StudyPartKey;
  title: string;
  minutes: number | null;
  /** The page's own marker, for the text fragment below. */
  anchor: string;
};
export type BibleStudy = {
  sundayDate: string;
  title: string;
  url: string;
  parts: StudyPart[];
  /** "Luke 1:26-38" — the passage the study is on (absent from older servers). */
  wordRef?: string | null;
};

/**
 * THE URL THAT LANDS ON ONE MOVEMENT.
 *
 * `#:~:text=` is the web's own scroll-to-text: the browser finds the words
 * and starts there. The study's markers are unique on the page, which is why
 * they can be the anchor — there are no ids to link to. A browser without
 * text fragments opens the page at the top, which is where a plain link
 * would have opened it.
 */
/**
 * `#phoebe-part=` names the movement for the app's reader, which shows that
 * movement alone (readerJS studyPick, owner 2026-12-10: "they need a different
 * ui"). The `:~:text=` directive after it still lands an ordinary browser on
 * the marker; a browser drops the directive from location.hash, so the reader
 * reads only the part before it.
 */
/**
 * `mode` (the study week, owner 2026-12-10): "noq" opens the movement without
 * its closing questions, read before the quiz; "questions" opens those
 * questions alone, to sit with after it. The reader does the cutting
 * (BibleWebViewController studyPick); nothing is copied into Phoebe.
 */
export function studyPartUrl(
  study: BibleStudy,
  part: StudyPart,
  mode?: "noq" | "questions",
  /** This Sunday's cards only: the reader draws the passage as a row under the study's title, with a pill that opens it. */
  withPassage?: boolean,
): string {
  const word = withPassage ? study.wordRef?.trim() : "";
  const wordUrl = word ? bibleUrl(word) : null;
  // `phoebe-ref` is the words, `phoebe-passage` the oremus page the pill opens
  // (the same address the study week's scripture slide reads, so both land on
  // one saved page). Both are encoded, so neither can end the fragment early;
  // the reader stops each at `&` or at the `:~:` directive below.
  const passage = word && wordUrl
    ? `&phoebe-ref=${encodeURIComponent(word)}&phoebe-passage=${encodeURIComponent(wordUrl)}`
    : word ? `&phoebe-ref=${encodeURIComponent(word)}` : "";
  return `${study.url}#phoebe-part=${part.key}${mode ? `&phoebe-${mode}=1` : ""}${passage}:~:text=${encodeURIComponent(part.anchor)}`;
}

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
    // "v2": the answer gained `wordRef` (the passage). A copy cached before
    // then has none, and the study week's decks silently lost their scripture
    // slide (owner, 2026-12-10: "on the study the friday is not loading … the
    // scripture"). A new key leaves that copy behind.
    queryKey: ["/api/bible-study/sunday", date, "v2"] as const,
    queryFn: async () =>
      ((await apiRequest("GET", `/api/bible-study/sunday?date=${date}`)) as BibleStudy | null) ?? null,
    staleTime: 60 * 60_000,
  };
}

/**
 * AND THE LAST ONE READ, KEPT ON THE DEVICE (owner, 2026-12-18: "Some of the
 * scripture studies and the more disapeared again").
 *
 * The three "Scripture: …" cards exist only while this answer does: no study,
 * no cards, and the section quietly shrinks to one row. A failed fetch — a
 * phone on a thin connection, a deploy swapping underneath — therefore takes
 * the week's study off the page with nothing to say why. Keyed by Sunday, so
 * a stale copy can never be shown for the wrong week.
 */
const STORE_KEY = (date: string) => `phoebe:bible-study:${date}:v2`;

function storedStudy(date: string): BibleStudy | null {
  try {
    const raw = localStorage.getItem(STORE_KEY(date));
    return raw ? (JSON.parse(raw) as BibleStudy) : null;
  } catch { return null; }
}

export function useBibleStudy(sundayDate?: string | null) {
  const date = sundayDate || nextSundayYmdNY();
  const q = useQuery<BibleStudy | null>({
    ...bibleStudyQuery(date),
    queryFn: async () => {
      const got = ((await apiRequest("GET", `/api/bible-study/sunday?date=${date}`)) as BibleStudy | null) ?? null;
      // A 200 with no parts is an answer ("no study this week") and is left
      // to stand; only a real study is kept.
      if ((got?.parts?.length ?? 0) > 0) {
        try { localStorage.setItem(STORE_KEY(date), JSON.stringify(got)); } catch { /* private mode */ }
      }
      return got;
    },
    // Shown while the answer is in flight AND while it has failed — which is
    // the whole point: the cards stay put instead of blinking out.
    placeholderData: () => storedStudy(date) ?? undefined,
  });
  return q;
}

/**
 * WHERE ON THEIR PAGE THE DAY'S READING IS, IN WORDS (owner, 2026-12-22: "help
 * them understand they will look on that section of the website").
 *
 * The study opens as The Episcopal Church made it — one long page holding all
 * three movements — so Phoebe has to say which heading to read from and which
 * one to stop at. Both are the page's own markers, as the server read them.
 * The last movement runs to the closing prayer, which is not one of the parts,
 * so it is given no stopping place.
 */
export function studySection(study: BibleStudy, part: StudyPart): { heading: string; until: string | null } {
  const at = study.parts.findIndex((p) => p.key === part.key);
  return { heading: part.anchor, until: study.parts[at + 1]?.anchor ?? null };
}

/** Has a study actually been published for that Sunday? `parts` is the tell. */
export const hasStudy = (s: BibleStudy | null | undefined): boolean => (s?.parts?.length ?? 0) > 0;
