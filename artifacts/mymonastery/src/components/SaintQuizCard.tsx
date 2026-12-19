import { useLocation } from "wouter";
import { PhoebeCard } from "@/components/PhoebeLessonCard";
import { loadStored, parseResultCode, RESULT_PATH } from "@/lib/saintQuiz/engine";

/**
 * "WHICH SAINT ARE YOU? TAKE THE QUIZ." — the top card of Learn on the home for
 * anyone who has not signed up (owner, 2026-12-17: "if they come to the home page
 * and not signed up, have the hero card for the Learn section be, which saint are
 * you? Take the quiz"). It opens /saint-quiz, which needs no account and ends on a
 * sign-up and the App Store. ONLY UNTIL THEY'VE TAKEN IT (owner, 2026-12-17: "Once
 * they've already taken it, I don't want the result"): the homes hide it then
 * (quizTaken), and it never shows their saint.
 *
 * AS AN AD UNDER EXPLORE (owner, 2026-12-17: "Have a hero card like the hero learn
 * cards under the explore bars" · "like an add"), for members, who have no Learn
 * card for it: `ad` adds one line on what the quiz is.
 */
/** Whether this device has a quiz result kept. */
export function quizTaken(): boolean {
  return !!parseResultCode(loadStored()?.code);
}

export function SaintQuizCard({ hero = false, ad = false }: { hero?: boolean; ad?: boolean }) {
  const [, setLocation] = useLocation();
  return (
    <PhoebeCard
      eyebrow="Episcopal saints"
      title="Which saint are you?"
      // What the quiz does, not its counts (owner, 2026-12-18: "26 questions, 44. That
      // doesn't mean much to anyone \u2026 answer some questions to find out which
      // Episcopal saint or living witness you are most like").
      body={ad ? "Answer some questions to find out which Episcopal saint or living witness you are most like." : undefined}
      cta="Take the quiz"
      onOpen={() => setLocation(RESULT_PATH)}
      hero={hero}
    />
  );
}
