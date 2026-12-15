import { useMemo, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { PhoebeSays } from "@/components/PhoebeSays";
import { useWolPlayback } from "@/components/useWolPlayback";
import { useCourseProgress } from "@/lib/courseProgress";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { studyHaptic } from "@/lib/studyWeek";
import { wolQuizFor, WOL_COURSE_PATH } from "@/lib/wayOfLoveQuiz";
import { WAY_OF_LOVE, WOL_LESSONS, formatDuration } from "@/lib/wayOfLoveCourse";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";

/**
 * ONE TALK OF THE WAY OF LOVE, WORKED THROUGH (owner, 2026-12-15: "why
 * doesn't it have the next and then done mechanism too? So we can work
 * through that. And also that page doesn't have leaves in the background").
 *
 * The Daily Quiz's reading deck (pages/study-read), for a talk: Phoebe says
 * what is coming; the talk (played in Phoebe's podcast player); Next opens
 * the quiz, or Done where a talk has none. The same Back / Next pill, over a
 * leaf. Width is capped so it sits as a column on iPad.
 */
export default function WayOfLoveLessonPage() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const key = useMemo(() => new URLSearchParams(search).get("k") || "intro", [search]);
  const index = Math.max(0, WOL_LESSONS.findIndex((l) => l.key === key));
  const lesson = WOL_LESSONS[index]!;
  const quiz = wolQuizFor(lesson.key);
  const { epMap, isLoading, isPlaying, playLesson } = useWolPlayback();
  const { isComplete } = useCourseProgress(WAY_OF_LOVE.id);
  const ep = epMap[lesson.key];
  const playing = isPlaying(lesson.key);
  const heard = isComplete(lesson.key);
  const leaf = useMemo(() => (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null), []);

  const [i, setI] = useState(0);
  const total = 2;
  const name = lesson.key === "intro" ? "The Way of Love" : lesson.practice;
  const minutes = ep?.durationSeconds ? Math.round(ep.durationSeconds / 60) : null;
  const goTo = (n: number) => { studyHaptic("light"); setI(Math.max(0, Math.min(total - 1, n))); };
  const close = () => { studyHaptic("light"); setLocation(WOL_COURSE_PATH); };
  const finish = () => {
    studyHaptic("light");
    // Straight into the questions: this deck already said what they are.
    setLocation(quiz ? `/study-quiz?wol=${lesson.key}&go=1` : WOL_COURSE_PATH);
  };

  const say = lesson.key === "intro"
    ? `First you'll hear Bishop Mariann Budde introduce the Way of Love${minutes ? `, about ${minutes} minutes` : ""}.${quiz ? ` Then ${quiz.questions.length} questions to help you remember it.` : ""}`
    : `This talk is on the practice "${lesson.practice}": ${lesson.blurb.replace(/\.$/, "")}. First you'll hear Bishop Mariann Budde${minutes ? `, about ${minutes} minutes` : ""}.${quiz ? ` Then ${quiz.questions.length} questions to help you remember it.` : ""}`;

  const label = (n: number) => `${n + 1} of ${total}`;
  const last = i === total - 1;

  return (
    <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)", background: "#091A10", color: WARM, fontFamily: FONT, display: "flex", flexDirection: "column" }}>
      {leaf && (
        <>
          <img src={leaf} alt="" aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: 0.4, zIndex: -1 }} />
          <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: -1, background: "linear-gradient(180deg, rgba(8,22,15,0.45) 0%, rgba(8,22,15,0.62) 38%, rgba(8,22,15,0.80) 100%)" }} />
        </>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", padding: "calc(var(--safe-top, env(safe-area-inset-top)) + 14px) 18px 0" }}>
        <button
          type="button"
          aria-label="Close"
          onClick={close}
          style={{ width: 40, height: 40, borderRadius: 999, border: "1px solid rgba(46,107,64,0.5)", background: "rgba(9,26,16,0.3)", color: WARM, fontSize: 18, cursor: "pointer" }}
        >
          ✕
        </button>
      </div>
      <style>{"@keyframes phoebe-wol-slide{from{opacity:0}to{opacity:1}}"}</style>
      <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 28px", animation: "phoebe-wol-slide 380ms ease both" }}>
        <p style={{ fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", color: SAGE, margin: "0 0 12px", fontWeight: 600 }}>
          {i === 0 ? `The Way of Love · ${index + 1} of ${WOL_LESSONS.length}` : "The talk"}
        </p>
        <h1 style={{ fontSize: 30, fontWeight: 700, margin: "0 0 14px", lineHeight: 1.2 }}>{lesson.emoji} {name}</h1>
        {i === 0 ? (
          <div style={{ width: "100%", maxWidth: 440, textAlign: "left", margin: "4px 0 10px" }}>
            <PhoebeSays size="large">{say}</PhoebeSays>
          </div>
        ) : (
          <>
            <p style={{ fontSize: 17, lineHeight: 1.6, color: "rgba(240,237,230,0.85)", margin: "0 0 26px", maxWidth: 420 }}>
              {ep?.durationSeconds ? `${formatDuration(ep.durationSeconds)} · ` : ""}Bishop Mariann Budde
              {heard ? " · Heard" : ""}
            </p>
            <button
              type="button"
              disabled={!ep?.audioUrl}
              onClick={() => { studyHaptic("light"); playLesson(lesson); }}
              className="rounded-full"
              style={{ background: "rgba(46,107,64,0.55)", border: "1px solid rgba(168,197,160,0.5)", color: WARM, fontFamily: FONT, fontSize: 16, fontWeight: 600, padding: "13px 26px", cursor: ep?.audioUrl ? "pointer" : "default", opacity: ep?.audioUrl ? 1 : 0.5 }}
            >
              {!ep?.audioUrl ? (isLoading ? "Loading the talk…" : "The talk isn't available just now") : playing ? "Pause the talk" : heard ? "Play it again" : "Play the talk"}
            </button>
            {quiz && (
              <p style={{ fontSize: 14, lineHeight: 1.5, color: SAGE, margin: "16px 0 0", maxWidth: 360 }}>
                When it ends, the quiz opens on its own.
              </p>
            )}
          </>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "center", padding: "0 0 calc(env(safe-area-inset-bottom) + 22px)" }}>
        <div className="rounded-full" style={{ display: "flex", alignItems: "center", gap: 14, padding: "8px 10px", background: "rgba(9,26,16,0.55)", border: "1px solid rgba(46,107,64,0.45)" }}>
          <button type="button" onClick={() => goTo(i - 1)} disabled={i === 0}
            className="rounded-full" style={{ padding: "9px 18px", background: "transparent", border: "1px solid rgba(46,107,64,0.5)", color: WARM, fontFamily: FONT, fontWeight: 600, opacity: i === 0 ? 0.4 : 1, cursor: "pointer" }}>
            Back
          </button>
          <span style={{ fontSize: 11.5, letterSpacing: "0.16em", color: SAGE, textTransform: "uppercase" }}>{label(i)}</span>
          <button type="button" onClick={() => (last ? finish() : goTo(i + 1))}
            className="rounded-full" style={{ padding: "9px 18px", background: "rgba(46,107,64,0.75)", border: "none", color: WARM, fontFamily: FONT, fontWeight: 600, cursor: "pointer" }}>
            {last ? (quiz ? "Quiz" : "Done") : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
