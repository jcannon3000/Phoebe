import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { PracticeCard, rhythmGradientRgb } from "@/components/DailyProgressBody";
import { useAuth } from "@/hooks/useAuth";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { useBibleStudy, hasStudy } from "@/lib/bibleStudy";
import { toast } from "@/hooks/use-toast";
import { readPsalmsGameResults } from "@/lib/psalmsGame";
import {
  REVIEW_KEY, REVIEW_TITLE, reviewQuestions,
  dayInfo, stepDateLabel, todaysPlanDay, daysToSunday, isStepPast, isQuizLocked, studyHaptic,
  useStudyWeek, useStudyStepsDone, questionsFor, useStudyLeaderboard, FEATURE_NAME, PART_SHORT, type GroupBoard,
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
 * its day is locked, admins included. See lib/studyWeek.
 */
export default function StudyWeekPage() {
  const [location, setLocation] = useLocation();
  const [aboutOpen, setAboutOpen] = useState(false);
  const { user } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;
  const fromAdmin = location.startsWith("/admin");

  const sundayDate = nextSundayYmdNY();
  const { data: study } = useBibleStudy(sundayDate);
  const week = useStudyWeek(sundayDate);
  const plan = week.plan!;
  const done = useStudyStepsDone(sundayDate);
  const today = todaysPlanDay(plan)?.key ?? null;
  const haveStudy = hasStudy(study);
  const doneCount = plan.days.filter((d) => done.has(d.key)).length;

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
          <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>{FEATURE_NAME} 📖</h1>
          <p style={{ fontSize: 14, color: SAGE, margin: "0 0 16px", lineHeight: 1.5 }}>
            {haveStudy && study ? `This Sunday: ${study.title.replace(/^Bible Study:\s*/i, "")}` : "This Sunday's scripture and the week's saints, a day at a time."}
            {doneCount > 0 ? ` · ${doneCount} of ${plan.days.length} done` : ""}
          </p>
          {/* HOW IT WORKS, behind a link (owner, 2026-12-10: "take the how it
              works off being a card and have it be link and about button that
              pulls up something"). */}
          <button
            type="button"
            onClick={() => { studyHaptic("light"); setAboutOpen(true); }}
            style={{ background: "none", border: "none", padding: 0, margin: "0 0 18px", color: SAGE, fontFamily: FONT, fontSize: 14, fontWeight: 600, textDecoration: "underline", textUnderlineOffset: 3, cursor: "pointer" }}
          >
            ⓘ About {FEATURE_NAME}
          </button>

          {/* THE SCHEDULE AT A GLANCE (owner, 2026-12-10: "then show the
              schedule on the weekly"): Monday to Saturday, what each day is,
              ticked once its quiz is done. A day with nothing set says Rest.
              A tap opens that day, just as its card below does. */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6, margin: "0 0 18px" }}>
            {[6, 5, 4, 3, 2, 1].map((before) => {
              const d = plan.days.find((x) => x.before === before) ?? null;
              const info = d ? dayInfo(sundayDate, d) : null;
              const isToday = !!d && d.key === today || (!d && before === daysToSunday(sundayDate));
              const isDone = !!d && done.has(d.key);
              const short = !d ? "Rest" : d.kind === "saint" ? (d.saint?.name ?? "").split(/\s+(of|and|&|de)\s+|,/)[0]!.split(" ").slice(-1)[0]! : PART_SHORT[d.part ?? "big"];
              return (
                <button
                  key={before}
                  type="button"
                  disabled={!d}
                  onClick={() => {
                    if (!d) return;
                    document.getElementById(`study-day-${d.key}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
                    studyHaptic("light");
                  }}
                  style={{
                    display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "8px 2px",
                    borderRadius: 12, fontFamily: FONT, cursor: d ? "pointer" : "default", minWidth: 0,
                    background: isToday ? "rgba(46,107,64,0.32)" : "rgba(9,26,16,0.35)",
                    border: `1px solid ${isToday ? "rgba(143,175,150,0.7)" : "rgba(46,107,64,0.45)"}`,
                    color: WARM,
                  }}
                >
                  <span style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: SAGE, fontWeight: 700 }}>
                    {stepDateLabel(sundayDate, before).slice(0, 3)}
                  </span>
                  <span style={{ fontSize: 18, lineHeight: "22px" }}>{isDone ? "✓" : info?.emoji ?? "·"}</span>
                  <span style={{ fontSize: 11, lineHeight: "14px", color: d ? WARM : SAGE, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {short}
                  </span>
                </button>
              );
            })}
          </div>

          {/* THE WEEK, FROM ITS PLAN (owner, 2026-12-10): up to three saints on
              their own days, the study in the rest — lib/studyWeek. A study
              day before the study is published says so; a saint's day stands
              on its own. */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
            {/* TODAY'S PSALM QUIZ (owner, 2026-12-16: "Adjust the daily quiz
                page that also shows the daily psalm quiz"). Every day, on the
                day's appointed psalms; its points join the week's. */}
            {(() => {
              const ymd = new Date().toLocaleDateString("en-CA");
              const res = readPsalmsGameResults()[ymd];
              return (
                <div id="study-day-psalms">
                  <PracticeCard
                    emoji="📜"
                    title="Today's Psalm Quiz"
                    blurb={res ? `${res.right} of ${res.total} right the first time` : "Seven quick questions on today's psalms, then a verse to learn by heart"}
                    cta="Play"
                    doneCta="Again"
                    done={!!res}
                    rgb={rhythmGradientRgb(0, plan.days.length + 1)}
                    pulseOnLoad={false}
                    onClick={() => { studyHaptic("light"); setLocation("/psalms-game"); }}
                  />
                </div>
              );
            })()}
            {plan.days.map((d, i) => {
              const info = dayInfo(sundayDate, d);
              const isToday = d.key === today;
              const isDone = done.has(d.key);
              const past = isStepPast(sundayDate, d);
              // EVERY FUTURE QUIZ IS LOCKED (owner, 2026-12-14: "It is currently
              // only locking Sundays quiz, but it should lock all future
              // quizzes"). A day with a quiz — a saint's, a study day, a
              // quiz-only day — waits for its day outright, admins too; it
              // used to open its reading early, so every day of a week made
              // of saints and study days showed "Read" and only Sunday locked.
              const quizWaits = d.kind !== "read" && isQuizLocked(sundayDate, d, isAdmin);
              const locked = quizWaits;
              const studyDay = d.kind !== "saint";
              const waiting = studyDay && !haveStudy;
              const nq = questionsFor(week, d).length;
              const detail = waiting
                ? "This Sunday's reflection isn't published yet"
                : locked
                  ? `Opens ${info.day}`
                  : quizWaits
                    ? `Read now · quiz opens ${info.day}`
                  : d.kind === "saint"
                    ? "Their life, then four questions"
                    : d.kind === "quiz"
                      ? (nq ? `${nq} questions` : "Not ready yet")
                      : `${study?.wordRef ? `${study.wordRef}, then a reflection` : "The scripture, then a reflection"}${d.kind === "both" ? ", then four questions" : ""}`;
              const tag = isToday ? " · Today" : past && !isDone ? " · Catch up" : "";
              return (
                <div key={d.key} id={`study-day-${d.key}`}>
                <PracticeCard
                  emoji={locked ? "🔒" : info.emoji}
                  title={`${info.day}${tag}`}
                  blurb={`${stepDateLabel(sundayDate, d.before).replace(/^\w+, /, "")} · ${info.title} · ${detail}`}
                  cta={locked ? `Opens ${info.day.slice(0, 3)}` : quizWaits ? "Read" : "Start"}
                  doneCta={d.kind === "quiz" ? "Retake" : "Again"}
                  done={isDone}
                  rgb={rhythmGradientRgb(i, plan.days.length)}
                  pulseOnLoad={false}
                  onClick={() => {
                    if (waiting) {
                      studyHaptic("warning");
                      toast({ title: "Not published yet", description: "The Episcopal Church hasn't put out this Sunday's reflection yet." });
                      return;
                    }
                    if (locked) {
                      studyHaptic("warning");
                      toast({ title: `This quiz opens ${info.day}`, description: "Each day's reading and quiz open on their day." });
                      return;
                    }
                    if (d.kind === "quiz" && !nq) {
                      studyHaptic("warning");
                      toast({ title: "Not ready yet", description: "This week's questions are still being written." });
                      return;
                    }
                    studyHaptic("light");
                    setLocation(info.href);
                  }}
                />
                </div>
              );
            })}
            {/* THE SUNDAY REVIEW — the week's last card, one question from each
                quiz day. Locked until that Sunday, for everyone. */}
            {(() => {
              const rq = reviewQuestions(week).length;
              if (!rq) return null;
              const waits = daysToSunday(sundayDate) > 0;
              return (
                <div id="study-day-sunday-review">
                  <PracticeCard
                    emoji={waits ? "🔒" : "🏁"}
                    title={`Sunday${daysToSunday(sundayDate) === 0 ? " · Today" : ""}`}
                    blurb={`${stepDateLabel(sundayDate, 0).replace(/^\w+, /, "")} · ${REVIEW_TITLE} · ${waits ? "Opens Sunday" : `${rq} questions, one from each day`}`}
                    cta={waits ? "Opens Sun" : "Start"}
                    doneCta="Retake"
                    done={done.has(REVIEW_KEY)}
                    rgb={rhythmGradientRgb(plan.days.length, plan.days.length + 1)}
                    pulseOnLoad={false}
                    onClick={() => {
                      if (waits) {
                        studyHaptic("warning");
                        toast({ title: "The review opens Sunday", description: "One question from each day of the week." });
                        return;
                      }
                      studyHaptic("light");
                      setLocation(`/study-quiz?date=${sundayDate}&review=1`);
                    }}
                  />
                </div>
              );
            })()}
          </div>

          {/* Everyone signed in sees their own points; the boards come only
              with a group, and the server sends none while groups are off. */}
          {user && <Leaderboard sundayDate={sundayDate} />}
        </div>
      </div>
      {aboutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`About ${FEATURE_NAME}`}
          onClick={() => setAboutOpen(false)}
          style={{ position: "fixed", inset: 0, zIndex: 60, background: "rgba(4,12,7,0.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", animation: "phoebe-about-fade 220ms ease both" }}
        >
          <style>{"@keyframes phoebe-about-fade{from{opacity:0}to{opacity:1}}@keyframes phoebe-about-up{from{transform:translateY(24px)}to{transform:none}}"}</style>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 560, background: "#0F2918", border: "1px solid rgba(46,107,64,0.5)", borderBottom: "none", borderRadius: "22px 22px 0 0", padding: "22px 22px calc(env(safe-area-inset-bottom) + 22px)", color: WARM, fontFamily: FONT, animation: "phoebe-about-up 260ms ease both" }}
          >
            <p style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: "0 0 10px" }}>About {FEATURE_NAME}</p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 12px" }}>
              Monday to Saturday, one short read and four questions to help you learn it.
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 12px" }}>
              On <strong>feast days</strong> (up to three a week) you read the life of a saint the Church remembers, answer four questions, then pray their collect.{" "}
              On the <strong>lectionary days</strong> you read this Sunday's scripture, then a reflection on it from The Episcopal Church, one part a day (Big Picture, Deeper Meaning, Invitation). Four questions follow, one of them on the scripture itself, and then a few questions to sit with in prayer.
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 20px", color: "rgba(240,237,230,0.85)" }}>
              <strong>Points:</strong> 2 for each answer right the first time, 1 for one you get on a second try. Whoever in your group has the most by Saturday night is at the top.
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 20px", color: "rgba(240,237,230,0.85)" }}>
              Fell behind? Past days stay open to catch up. A quiz opens on its own day.
              Add Daily Quizzes to your routine under Additional practices, and keep your 🔥 streak going.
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

/**
 * THE GROUP LEADERBOARD (owner, 2026-12-10: "a group leaderboard where …
 * people score points … whoever's by the end of the week is at the top").
 * One board for each group the reader belongs to: its members who have scored
 * this week, and the reader.
 *
 * NO BOARD WITHOUT A GROUP (owner, 2026-12-15: "make sure that group features
 * of leaderboards … are not being shown for people who are not in groups").
 * Someone in no group sees only their own week's points.
 */
function Leaderboard({ sundayDate }: { sundayDate: string }) {
  const { data } = useStudyLeaderboard(sundayDate, true);
  useEffect(() => {
    if (data && window.location.hash === "#leaderboard") {
      document.getElementById("leaderboard")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [data]);
  if (!data) return null;
  // No group: just their own week (owner, 2026-12-15: "If they're not in a
  // group, just show them how many points they've gained … this week").
  if (data.groups.length === 0) {
    return (
      <section style={{ marginTop: 28, display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
        <h2 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: 0 }}>Your points this week</h2>
        <span style={{ fontSize: 22, color: WARM, fontWeight: 800 }}>{data.myPoints}</span>
      </section>
    );
  }
  return (
    <section id="leaderboard" style={{ marginTop: 28, scrollMarginTop: 80 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", margin: "0 0 10px" }}>
        <h2 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: 0 }}>🏆 Leaderboard</h2>
        <span style={{ fontSize: 14, color: WARM, fontWeight: 700 }}>You: {data.myPoints} {data.myPoints === 1 ? "point" : "points"}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {data.groups.map((g) => <Board key={g.slug} g={g} />)}
      </div>
      {/* Starting a quiz group and inviting people (owner, 2026-12-12:
          "create the functions for adding people") is the Groups page's:
          an admin starts one there and sends its private link. */}
      <a href="/groups" onClick={(e) => { e.preventDefault(); window.history.pushState({}, "", "/groups"); window.dispatchEvent(new PopStateEvent("popstate")); }}
        style={{ display: "inline-block", marginTop: 12, fontSize: 14, color: SAGE, textDecoration: "underline" }}>
        Your groups and their invite links
      </a>
    </section>
  );
}

export function Board({ g }: { g: GroupBoard }) {
  const medal = (rank: number, points: number) => (points > 0 && rank <= 3 ? ["🥇", "🥈", "🥉"][rank - 1] : String(rank));
  // THE BOARD OPENS ITS GROUP (owner, 2026-12-12: "When I click on the group
  // of a leaderboard card, it should open the group"). slug = the group's id.
  const open = () => { window.history.pushState({}, "", `/groups/${g.slug}`); window.dispatchEvent(new PopStateEvent("popstate")); };
  return (
    <div
      role="link"
      tabIndex={0}
      aria-label={`Open ${g.name}`}
      onClick={open}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } }}
      style={{ borderRadius: 18, border: "1.5px solid rgba(46,107,64,0.5)", background: "rgba(9,26,16,0.4)", padding: "12px 14px", cursor: "pointer" }}
    >
      <p style={{ display: "flex", alignItems: "center", fontSize: 15, fontWeight: 700, color: WARM, margin: "0 0 8px" }}>
        <span style={{ flex: 1, minWidth: 0 }}>{g.emoji ? `${g.emoji} ` : ""}{g.name}</span>
        <span aria-hidden style={{ color: SAGE, fontSize: 18, fontWeight: 600 }}>›</span>
      </p>
      {g.rows.length <= 1 && (g.rows[0]?.points ?? 0) === 0 && (
        <p style={{ fontSize: 13, color: SAGE, margin: "0 0 6px" }}>No one has scored yet this week.</p>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {g.rows.map((r, n) => (
          <div key={n} style={{
            display: "flex", alignItems: "center", gap: 10, padding: "7px 8px", borderRadius: 12,
            background: r.isMe ? "rgba(46,107,64,0.32)" : "transparent",
          }}>
            <span style={{ width: 26, textAlign: "center", fontSize: r.points > 0 && r.rank <= 3 ? 18 : 14, color: SAGE, fontWeight: 700 }}>{medal(r.rank, r.points)}</span>
            {r.avatarUrl
              ? <img src={r.avatarUrl} alt="" style={{ width: 28, height: 28, borderRadius: 999, objectFit: "cover" }} />
              : <span aria-hidden style={{ width: 28, height: 28, borderRadius: 999, background: "rgba(143,175,150,0.25)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: WARM }}>{r.name[0]}</span>}
            <span style={{ flex: 1, fontSize: 15, color: WARM, fontWeight: r.isMe ? 700 : 500 }}>{r.isMe ? `${r.name} (you)` : r.name}</span>
            <span style={{ fontSize: 15, fontWeight: 700, color: WARM }}>{r.points}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
