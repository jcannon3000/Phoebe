import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { PracticeCard, rhythmGradientRgb } from "@/components/DailyProgressBody";
import { useAuth } from "@/hooks/useAuth";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { useBibleStudy, hasStudy } from "@/lib/bibleStudy";
import { toast } from "@/hooks/use-toast";
import {
  STUDY_STEPS, stepDateLabel, todaysStepKey, isStepPast, isStepLocked, studyHaptic,
  useStudyQuiz, useStudyStepsDone, type StudyQuiz,
} from "@/lib/studyWeek";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";

/**
 * THE STUDY WEEK — a card for each day, Monday to Saturday (owner,
 * 2026-12-10: "a card for each day of this week").
 *
 * Built admin-only in the admin portal, then opened to everyone the same day
 * ("let typical users see the full week, they just cant do the quizes
 * ahead"). It answers at /study-week, and at /admin/study-week for the admin
 * portal's link. Readings open on any day; a day gone by can be made up ("if
 * someone is behind in the week they can make up past ones"); a quiz ahead of
 * its day is locked, except for admins. See lib/studyWeek.
 */
export default function StudyWeekPage() {
  const [location, setLocation] = useLocation();
  const { user } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;
  const fromAdmin = location.startsWith("/admin");

  const sundayDate = nextSundayYmdNY();
  const { data: study } = useBibleStudy(sundayDate);
  const quizQ = useStudyQuiz(sundayDate);
  const quiz: StudyQuiz | null = quizQ.data?.quiz ?? null;
  const done = useStudyStepsDone(sundayDate);
  const today = todaysStepKey(sundayDate);
  const haveStudy = hasStudy(study);
  const doneCount = STUDY_STEPS.filter((s) => done.has(s.key)).length;

  return (
    <Layout>
      <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)" }}>
        <div style={{ maxWidth: 640, width: "100%", margin: "0 auto", color: WARM, fontFamily: FONT, paddingBottom: 48 }}>
          {fromAdmin && (
            <button
              type="button"
              onClick={() => setLocation("/admin/tools")}
              style={{ background: "none", border: "none", color: SAGE, fontFamily: FONT, fontSize: 13, lineHeight: "20px", cursor: "pointer", padding: 0, marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}
            >
              ← Admin Tools
            </button>
          )}
          <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>Study week 📖</h1>
          <p style={{ fontSize: 14, color: SAGE, margin: "0 0 16px", lineHeight: 1.5 }}>
            {haveStudy && study ? study.title.replace(/^Bible Study:\s*/i, "") : "This Sunday's Bible study, a day at a time."}
            {haveStudy && doneCount > 0 ? ` · ${doneCount} of 6 done` : ""}
          </p>

          {/* HOW IT WORKS (owner, 2026-12-10: "there should be some intro about
              how this works"). */}
          <div style={{ background: "rgba(9,26,16,0.35)", border: "1px solid rgba(46,107,64,0.35)", borderRadius: 18, padding: "14px 16px", marginBottom: 18 }}>
            <p style={{ fontSize: 13, letterSpacing: "0.12em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: "0 0 8px" }}>How it works</p>
            <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: "0 0 8px", color: "rgba(240,237,230,0.9)" }}>
              Each week walks through the Episcopal Church's Bible study for the coming Sunday, a little each day.
            </p>
            <p style={{ fontSize: 14.5, lineHeight: 1.55, margin: 0, color: "rgba(240,237,230,0.9)" }}>
              <strong style={{ color: WARM }}>Monday, Wednesday and Friday</strong> you read the passage, then one part of the study.{" "}
              <strong style={{ color: WARM }}>Tuesday, Thursday and Saturday</strong> are four quick questions: three on what you read, one on the passage itself.
              Fell behind? Past days stay open to catch up.
            </p>
          </div>

          {!haveStudy ? (
            <p style={{ fontSize: 14, color: SAGE }}>The Episcopal Church hasn't published this Sunday's study yet.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
              {STUDY_STEPS.map((s, i) => {
                const isToday = s.key === today;
                const isDone = done.has(s.key);
                const past = isStepPast(sundayDate, s);
                const locked = isStepLocked(sundayDate, s, isAdmin);
                const quizReady = !!quiz?.days?.[s.part]?.length;
                const detail = locked
                  ? `Opens ${s.day}`
                  : s.kind === "read"
                    ? (study?.wordRef ? `${study.wordRef}, then the study` : "Read the study")
                    : (quizReady ? "Three questions" : "Not ready yet");
                const tag = isToday ? " · Today" : past && !isDone ? " · Catch up" : "";
                return (
                  <PracticeCard
                    key={s.key}
                    emoji={locked ? "🔒" : s.emoji}
                    title={`${s.day}${tag}`}
                    blurb={`${stepDateLabel(sundayDate, s.before).replace(/^\w+, /, "")} · ${s.title} · ${detail}`}
                    cta={locked ? "Locked" : s.kind === "read" ? "Read" : "Start"}
                    doneCta={s.kind === "read" ? "Read again" : "Retake"}
                    done={isDone}
                    rgb={rhythmGradientRgb(i, STUDY_STEPS.length)}
                    pulseOnLoad={false}
                    onClick={() => {
                      if (locked) {
                        studyHaptic("warning");
                        toast({ title: `This quiz opens ${s.day}`, description: `Read ${s.title.replace(/ quiz$/, "")} first; the questions come the day after.` });
                        return;
                      }
                      if (s.kind === "quiz" && !quizReady) {
                        studyHaptic("warning");
                        toast({ title: "Not ready yet", description: "This week's questions are still being written." });
                        return;
                      }
                      studyHaptic("light");
                      setLocation(`/study-${s.kind === "read" ? "read" : "quiz"}?date=${sundayDate}&part=${s.part}`);
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
