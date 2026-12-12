// ── Home "Explore" section — both tickers, at the bottom ────────────────────
//
// Owner, 2026-09-19: "Let's leave the tickers on the home page, but at the
// bottom, call the section explore and have both tickers in the same
// section." · "add the newsletters/reflections as another row, have it be
// the second row". One heading (HomeLearnSection's recipe, as the tickers'
// own headings were), then practices, reflections and saints, each rendered
// bare so none brings its own heading.

import { HomePracticesTicker } from "@/components/HomePracticesTicker";
import { HomeSaintsTicker } from "@/components/HomeSaintsTicker";
import { HomeReflectionsTicker } from "@/components/HomeReflectionsTicker";
import { routineStarted, inheritedRoutine } from "@/lib/routineStart";
import { OPEN_MENU_EVENT } from "@/components/layout";

export function HomeExploreSection() {
  /**
   * NOT UNTIL THERE IS A ROUTINE (owner, 2026-09-28). Before one is started
   * the home is five cards and nothing else; a wall of tickers underneath
   * would be the noise those cards exist to replace.
   */
  if (!routineStarted() && !inheritedRoutine()) return null;

  return (
    <div className="mt-6">
      <div className="flex items-center gap-3 mb-2">
        <h3 className="text-lg font-semibold" style={{ color: "#F0EDE6", fontFamily: "'Space Grotesk', sans-serif" }}>Explore</h3>
        <div className="flex-1 h-px" style={{ background: "rgba(200,212,192,0.15)" }} />
      </div>
      <div className="flex flex-col gap-2.5">
        <HomePracticesTicker bare />
        <HomeReflectionsTicker />
        <HomeSaintsTicker bare />
      </div>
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
    </div>
  );
}
