import { useState } from "react";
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
  const [aboutOpen, setAboutOpen] = useState(false);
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
          {/* HOW IT WORKS, behind a link (owner, 2026-12-10: "take the how it
              works off being a card and have it be link and about button that
              pulls up something"). */}
          <button
            type="button"
            onClick={() => { studyHaptic("light"); setAboutOpen(true); }}
            style={{ background: "none", border: "none", padding: 0, margin: "0 0 18px", color: SAGE, fontFamily: FONT, fontSize: 14, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}
          >
            ⓘ About the study week
          </button>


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
                    : (quizReady ? `${quiz!.days[s.part].length} questions` : "Not ready yet");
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
      {aboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="About the study week"
          onClick={() => setAboutOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(4,12,7,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", animation: "phoebe-about-fade 220ms ease both" }}
        >
          <style>{"@keyframes phoebe-about-fade{from{opacity:0}to{opacity:1}}@keyframes phoebe-about-up{from{transform:translateY(24px)}to{transform:none}}"}</style>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 560, background: "#0F2918", border: "1px solid rgba(46,107,64,0.5)", borderBottom: "none", borderRadius: "22px 22px 0 0", padding: "22px 22px calc(env(safe-area-inset-bottom) + 22px)", color: WARM, fontFamily: FONT, animation: "phoebe-about-up 260ms ease both" }}
          >
            <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: "0 0 10px" }}>About the study week</p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 12px" }}>
              Each week walks through the Episcopal Church's Bible study for the coming Sunday, a little each day.
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 12px" }}>
              <strong>Monday, Wednesday and Friday</strong> you read the passage, then one part of the study.{" "}
              <strong>Tuesday, Thursday and Saturday</strong> are four quick questions: three on what you read, one on the passage itself.
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 20px", color: "rgba(240,237,230,0.85)" }}>
              Fell behind? Past days stay open to catch up. A quiz opens on its own day.
              You can add the study to your routine under Additional practices.
            </p>
            <button
              type="button"
              onClick={() => { studyHaptic("light"); setAboutOpen(false); }}
              className="rounded-full"
              style={{ width: "100%", padding: "13px 0", background: "rgba(46,107,64,0.75)", border: "none", color: WARM, fontFamily: FONT, fontSize: 16, fontWeight: 700, cursor: "pointer" }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </Layout>
  );
}
