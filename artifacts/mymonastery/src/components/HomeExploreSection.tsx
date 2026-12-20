// ── Home "Explore" section — both tickers, at the bottom ────────────────────
//
// Owner, 2026-09-19: "Let's leave the tickers on the home page, but at the
// bottom, call the section explore and have both tickers in the same
// section." · "add the newsletters/reflections as another row, have it be
// the second row". One heading (HomeLearnSection's recipe, as the tickers'
// own headings were), then practices, reflections and saints, each rendered
// bare so none brings its own heading.

import { motion } from "framer-motion";
import { useInViewOnce } from "@/hooks/useInViewOnce";
import { useSplashCleared } from "@/hooks/useSplashCleared";
import { HomePracticesTicker } from "@/components/HomePracticesTicker";
import { HomeSaintsTicker } from "@/components/HomeSaintsTicker";
import { HomeReflectionsTicker } from "@/components/HomeReflectionsTicker";
import { routineStarted, inheritedRoutine } from "@/lib/routineStart";
import { OPEN_MENU_EVENT } from "@/components/layout";
import { SaintQuizCard, quizTaken } from "@/components/SaintQuizCard";
import { useQuizLeadsHome } from "@/components/DailyQuizHero";
import { useAuth } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";

export function HomeExploreSection() {
  /**
   * EXPLORE ARRIVES ALL AT ONCE (owner, 2026-12-16: "Explore can cascade in
   * one, just all come in at the same time"). Learn cascades card by card
   * because its cards are each a different offer; Explore is three rows of
   * the same kind of thing, so a stagger down them reads as a stutter. One
   * fade over the whole section — heading, rows and the Menu pill together.
   *
   * Opacity only, never travel: a y that ends on a fraction re-rasterises the
   * rows' hairlines (see reference_page_rise_end_snap). Held until the section
   * is in view AND the opening splash has lifted, or it plays behind the cover
   * and is over before the home is seen.
   *
   * Hooks before the early return, and the ref is a callback ref, so a routine
   * started mid-session still gets its observer (useInViewOnce).
   */
  const [rootRef, inView] = useInViewOnce();
  const splashCleared = useSplashCleared();
  // Only until they've taken it (owner: "Once they've already taken it, I don't want
  // the result"), and not for someone without an account, who has it as Learn's
  // top card instead (HomeLearnSection).
  // …except while today's Daily Quiz leads the home: then Learn's copy stands
  // aside (one Phoebe up top) and someone without an account gets it here.
  const { user } = useAuth();
  const quizLeads = useQuizLeadsHome();
  const quizAd = !quizTaken() && (!isDeviceLocalGuest(user) || quizLeads);

  /**
   * NOT UNTIL THERE IS A ROUTINE (owner, 2026-09-28). Before one is started
   * the home is five cards and nothing else; a wall of tickers underneath
   * would be the noise those cards exist to replace.
   */
  if (!routineStarted() && !inheritedRoutine()) return null;

  // The ref sits on a PLAIN wrapper, not on the animated node: the observer
  // then watches an element whose own opacity never changes, so what it
  // measures can't depend on the animation it triggers.
  return (
    <div className="mt-6" ref={rootRef}>
    <motion.div
      initial={{ opacity: 0 }}
      animate={inView && splashCleared ? { opacity: 1 } : { opacity: 0 }}
      transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
    >
      <div className="flex items-center gap-3 mb-2">
        <h3 className="text-lg font-semibold" style={{ color: "#F0EDE6", fontFamily: "'Space Grotesk', sans-serif" }}>Explore</h3>
        <div className="flex-1 h-px" style={{ background: "rgba(200,212,192,0.15)" }} />
      </div>
      <div className="flex flex-col gap-2.5">
        <HomePracticesTicker bare />
        <HomeReflectionsTicker />
        <HomeSaintsTicker bare />
      </div>
      {/* THE SAINT QUIZ, AS AN AD under the rows (owner, 2026-12-17: "Have a hero
          card like the hero learn cards under the explore bars" · "like an add"), with
          the Menu pill below it ("Put the menu button below it though"). */}
      {quizAd && (
        <div className="mt-4">
          <SaintQuizCard ad />
        </div>
      )}
      {/* MENU, as a pill under the rows (owner, 2026-12-12: "just kind of like
          how the About is that little pill, do a menu button just in the same
          way"). The About pill's own look; opens the same side menu as the
          header's Menu pill, through Layout's OPEN_MENU_EVENT. */}
      <div className="flex justify-center mt-4">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_MENU_EVENT))}
          className="text-[12px] rounded-full px-4 py-1.5 transition-opacity active:opacity-70"
          style={{ color: "rgba(143,175,150,0.8)", background: "rgba(46,107,64,0.10)", border: "1px solid rgba(46,107,64,0.22)", fontFamily: "'Space Grotesk', sans-serif", cursor: "pointer" }}
        >
          Menu
        </button>
      </div>
    </motion.div>
    </div>
  );
}
