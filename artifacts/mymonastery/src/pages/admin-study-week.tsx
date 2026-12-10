import { useEffect } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { PracticeCard, rhythmGradientRgb } from "@/components/DailyProgressBody";
import { useAuth } from "@/hooks/useAuth";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { useBibleStudy, hasStudy } from "@/lib/bibleStudy";
import { toast } from "@/hooks/use-toast";
import {
  STUDY_STEPS, stepDateLabel, todaysStepKey, useStudyQuiz, useStudyStepsDone, type StudyQuiz,
} from "@/lib/studyWeek";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";

/**
 * THE STUDY WEEK, IN THE ADMIN PORTAL (owner, 2026-12-10: "on the admin view
 * lets have a card for each day of this week" · "no we want them to be able to
 * see every day in their admin portal"). Every day opens, whatever today is;
 * today's card says so. See lib/studyWeek.
 */
export default function AdminStudyWeekPage() {
  const [, setLocation] = useLocation();
  const { user, isLoading } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;
  useEffect(() => {
    if (!isLoading && !isAdmin) setLocation("/");
  }, [isLoading, isAdmin, setLocation]);

  const sundayDate = nextSundayYmdNY();
  const { data: study } = useBibleStudy(sundayDate);
  const quizQ = useStudyQuiz(isAdmin ? sundayDate : null);
  const quiz: StudyQuiz | null = quizQ.data?.quiz ?? null;
  const done = useStudyStepsDone(sundayDate);
  const today = todaysStepKey(sundayDate);

  if (!isAdmin) return <Layout><div /></Layout>;
  const haveStudy = hasStudy(study);

  return (
    <Layout>
      <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)" }}>
        <div style={{ maxWidth: 640, width: "100%", margin: "0 auto", color: WARM, fontFamily: FONT, paddingBottom: 48 }}>
          <button
            type="button"
            onClick={() => setLocation("/admin/tools")}
            style={{ background: "none", border: "none", color: SAGE, fontFamily: FONT, fontSize: 13, lineHeight: "20px", cursor: "pointer", padding: 0, marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}
          >
            ← Admin Tools
          </button>
          <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>Study week 📖</h1>
          <p style={{ fontSize: 14, color: SAGE, margin: "0 0 6px", lineHeight: 1.5 }}>
            {haveStudy && study ? study.title : "This Sunday's Bible study, a day at a time."}
          </p>
          <p style={{ fontSize: 13, color: SAGE, margin: "0 0 18px", lineHeight: 1.5, opacity: 0.8 }}>
            Read on Monday, Wednesday and Friday; a short quiz the day after each. Admins only.
          </p>

          {!haveStudy ? (
            <p style={{ fontSize: 14, color: SAGE }}>The Episcopal Church hasn't published this Sunday's study yet.</p>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
                {STUDY_STEPS.map((s, i) => {
                  const isToday = s.key === today;
                  const quizReady = !!quiz?.days?.[s.part]?.length;
                  const detail = s.kind === "read"
                    ? (study?.wordRef ? `${study.wordRef}, then the study` : "Read the study")
                    : (quizReady ? "Three questions" : "Not written yet");
                  // The DAY leads each card ("a card for each day of this week").
                  return (
                    <PracticeCard
                      key={s.key}
                      emoji={s.emoji}
                      title={`${s.day}${isToday ? " · Today" : ""}`}
                      blurb={`${stepDateLabel(sundayDate, s.before).replace(/^\w+, /, "")} · ${s.title} · ${detail}`}
                      cta={s.kind === "read" ? "Read" : "Start"}
                      doneCta={s.kind === "read" ? "Read again" : "Retake"}
                      done={done.has(s.key)}
                      rgb={rhythmGradientRgb(i, STUDY_STEPS.length)}
                      pulseOnLoad={false}
                      onClick={() => {
                        if (s.kind === "quiz" && !quizReady) {
                          toast({ title: "No quiz yet", description: "This week's quizzes haven't been written yet." });
                          return;
                        }
                        setLocation(`/study-${s.kind === "read" ? "read" : "quiz"}?date=${sundayDate}&part=${s.part}`);
                      }}
                    />
                  );
                })}
              </div>

              {/* NO BUTTON (owner, 2026-12-10: "we just want the ai api call
                  once a week to make the questions"). The server writes them
                  itself, once per study — lib/studyQuiz's weekly job. */}
              <p style={{ fontSize: 12.5, color: SAGE, margin: "18px 4px 0", lineHeight: 1.5, opacity: 0.8 }}>
                {quiz
                  ? `Quizzes written ${new Date(quiz.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}. `
                  : "The quizzes are written automatically once the study is published, usually by the Sunday before. "}
                Once a week, AI reads the study and writes the questions in Phoebe's own words; none of the study's wording is used.
              </p>
            </>
          )}
        </div>
      </div>
    </Layout>
  );
}
