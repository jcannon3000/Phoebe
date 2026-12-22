import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { todayYmdNY } from "@/lib/sundayDate";
import { useStudyStepsDone, type QuizQuestion } from "@/lib/studyWeek";

/**
 * THE DAILY GOSPEL TRIVIA (owner, 2026-12-20) — a bonus quiz on the day's
 * Gospel: the Daily Office's on a weekday, the Sunday Eucharist's on a Sunday
 * (api-server lib/gospelTrivia). Read on oremus first, as the Daily Quiz's
 * scripture is, then four questions: two on what the passage says, a
 * fill-in, and a verse with two or three blanks from a word bank.
 *
 * WHERE IT IS (owner: "Both after they do the daily it should show up, but
 * also it can be its own, and it should show up on the learn page as its own
 * card"): offered at the end of the Daily Quiz, and its own card on Learn.
 * Its points count on the groups' boards and keep the streak, like the
 * Daily Quiz's (owner's pick); scored by the server (lib/studyScores).
 *
 * Today's only, by New York's day, the clock the Daily Quizzes keep. Done is
 * kept on the device with the Daily Quiz's own steps (markStudyStepDone),
 * under `gospel-YYYY-MM-DD` in the week that day ends.
 */
export const GOSPEL_NAME = "Gospel Trivia";
/** Most a run can earn: 2 + 2 + 2 + 3, and 2 for all four first time. */
export const GOSPEL_MAX_POINTS = 11;

export type GospelTriviaData = {
  day: string;
  reference: string | null;
  url: string | null;
  sundayDate: string;
  stepKey: string;
  questions: QuizQuestion[] | null;
};

export const gospelReadHref = (day: string) => `/study-read?gospel=${day}`;
export const gospelQuizHref = (day: string) => `/study-quiz?gospel=${day}`;

/** Points for a question right the first time: the several-blank one is worth 3. */
export const gospelFirstPoints = (q: QuizQuestion): number => (q.type === "blanks" ? 3 : 2);

export function useGospelTrivia(day: string | null) {
  return useQuery<GospelTriviaData>({
    queryKey: ["/api/gospel-trivia", day],
    queryFn: () => apiRequest<GospelTriviaData>("GET", `/api/gospel-trivia?date=${day}`),
    enabled: !!day,
    staleTime: 60_000,
    // Still being written: look again in a little while.
    refetchInterval: (q) => (q.state.data && !q.state.data.questions ? 90_000 : false),
  });
}

/** Today's trivia and whether it's done here; null until it's written. */
export function useTodaysGospelTrivia(enabled = true): { day: string; reference: string; done: boolean; href: string } | null {
  const day = todayYmdNY();
  const q = useGospelTrivia(enabled ? day : null);
  const done = useStudyStepsDone(q.data?.sundayDate ?? null);
  const d = q.data;
  if (!d || !d.reference || !d.questions?.length) return null;
  return { day, reference: d.reference, done: done.has(d.stepKey), href: gospelReadHref(day) };
}
