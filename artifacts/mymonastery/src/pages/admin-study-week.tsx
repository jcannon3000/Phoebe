import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Layout } from "@/components/layout";
import { MenuRow } from "@/components/MenuHub";
import { PhoebeCard } from "@/components/PhoebeLessonCard";
import { useTodaysGospelTrivia, GOSPEL_NAME, GOSPEL_MAX_POINTS } from "@/lib/gospelTrivia";
import { useAuth } from "@/hooks/useAuth";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { useBibleStudy, hasStudy } from "@/lib/bibleStudy";
import { toast } from "@/hooks/use-toast";
import { GroupScoreBlock } from "@/components/GroupScore";
import { scoreOf } from "@/lib/leagues";
import {
  REVIEW_KEY, REVIEW_TITLE, reviewQuestions,
  dayInfo, stepDateLabel, todaysPlanDay, daysToSunday, isQuizLocked, studyHaptic,
  useStudyWeek, useStudyStepsDone, questionsFor, useStudyLeaderboard, FEATURE_NAME, CARD_NAME, PART_SHORT,
  type GroupBoard, type PlanDay,
} from "@/lib/studyWeek";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";

/**
 * THE STUDY WEEK — each day, Monday to Sunday (owner,
 * 2026-12-10: "a card for each day of this week").
 *
 * Built admin-only in the admin portal, then opened to everyone the same day
 * ("let typical users see the full week, they just cant do the quizes
 * ahead"). It answers at /study-week, and at /admin/study-week for the admin
 * portal's link. "Daily Quizzes" on both menus, under Reflections, since 2026-12-22,
 * when the quizzes and the courses became a page each. Readings open on any day; a day gone by can be made up ("if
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
  const { data: study, isPending: studyPending } = useBibleStudy(sundayDate);
  const week = useStudyWeek(sundayDate);
  const plan = week.plan!;
  const done = useStudyStepsDone(sundayDate);
  const today = todaysPlanDay(plan)?.key ?? null;
  const haveStudy = hasStudy(study);
  // The six days and the Sunday Review.
  const doneCount = plan.days.filter((d) => done.has(d.key)).length + (done.has(REVIEW_KEY) ? 1 : 0);
  const todayDay = plan.days.find((d) => d.key === today) ?? null;
  const isSunday = daysToSunday(sundayDate) === 0;

  /**
   * OPENING A DAY — ONE FUNCTION, because the strip above is now the only way
   * to any day but today (owner, 2026-12-16: "if they want to go back, they
   * can click on the day of the week"). It used to scroll to that day's card;
   * the cards are gone, so it opens the day itself, with the guards the cards
   * carried: nothing published, a quiz that waits for its day, questions not
   * written yet.
   */
  const openDay = (d: PlanDay) => {
    const info = dayInfo(sundayDate, d);
    const studyDay = d.kind !== "saint";
    if (studyDay && !haveStudy) {
      studyHaptic("warning");
      toast({ title: "Not published yet", description: "The Episcopal Church hasn't put out this Sunday's reflection yet." });
      return;
    }
    if (d.kind !== "read" && isQuizLocked(sundayDate, d, isAdmin)) {
      studyHaptic("warning");
      toast({ title: `This quiz opens ${info.day}`, description: "Each day's reading and quiz open on their day." });
      return;
    }
    if (d.kind === "quiz" && !questionsFor(week, d).length) {
      studyHaptic("warning");
      toast({ title: "Not ready yet", description: "This week's questions are still being written." });
      return;
    }
    studyHaptic("light");
    setLocation(info.href);
  };

  /** Today's quiz: the day's own, or on a Sunday the week's review. */
  const reviewCount = isSunday ? reviewQuestions(week).length : 0;
  const openReview = () => {
    if (!isSunday) {
      studyHaptic("warning");
      toast({ title: `The ${REVIEW_TITLE} opens Sunday`, description: "A few questions looking back over the whole week." });
      return;
    }
    if (!reviewCount) {
      studyHaptic("warning");
      toast({ title: "Not ready yet", description: "This week's review is still being written." });
      return;
    }
    studyHaptic("light");
    setLocation(`/study-quiz?date=${sundayDate}&review=1`);
  };
  const daily = (() => {
    if (todayDay) {
      const d = todayDay;
      const info = dayInfo(sundayDate, d);
      // A day can only be its own kind of unready: the reflection isn't
      // published, or the questions aren't written. Today is never locked:
      // locking is for days that haven't come.
      const waiting = d.kind !== "saint" && !studyPending && !haveStudy;
      return {
        emoji: info.emoji, title: info.title, waiting, done: done.has(d.key),
        detail: waiting ? "This Sunday's reflection isn't published yet" : null,
        cta: "Do today's lesson", open: () => openDay(d),
      };
    }
    // THE SUNDAY REVIEW is Sunday's own card, one question from each quiz day.
    if (reviewCount) {
      return {
        emoji: "🏁", title: REVIEW_TITLE, waiting: false, done: done.has(REVIEW_KEY), detail: null,
        cta: "Take the review", open: openReview,
      };
    }
    return null;
  })();
  const trivia = useTodaysGospelTrivia();
  const openTrivia = () => { if (trivia) { studyHaptic("light"); setLocation(trivia.href); } };

  /**
   * ONE BIG CARD, FOR WHAT IS LEFT TO DO (owner, 2026-12-22: "don't have a full
   * hero … but also if the daily quiz is done and they haven't done the gospel
   * trivia, then have the gospel trivia be the hero and the daily quiz be just
   * a standard card"). The Daily Quiz leads until it is done, then the trivia;
   * the other is an ordinary row under it. With both done, both are rows.
   */
  const lead = daily && !daily.done && !daily.waiting ? "daily" : trivia && !trivia.done ? "trivia" : null;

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
            {doneCount > 0 ? ` · ${doneCount} of ${plan.days.length + 1} done` : ""}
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
              schedule on the weekly"): Monday to Sunday, what each day is,
              ticked once its quiz is done. A day with nothing set says Rest.
              A tap opens that day. SUNDAY IS THE REVIEW (owner, 2026-12-22:
              "There's no Sunday. You should be having that"); it had only
              shown on the Sunday itself, as that day's card. */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, margin: "0 0 18px" }}>
            {[6, 5, 4, 3, 2, 1, 0].map((before) => {
              const review = before === 0;
              const d = plan.days.find((x) => x.before === before) ?? null;
              const info = d ? dayInfo(sundayDate, d) : null;
              const isToday = !!d && d.key === today || (!d && before === daysToSunday(sundayDate));
              const isDone = review ? done.has(REVIEW_KEY) : !!d && done.has(d.key);
              const short = review ? "Review" : !d ? "Rest" : d.kind === "saint" ? (d.saint?.name ?? "").split(/\s+(of|and|&|de)\s+|,/)[0]!.split(" ").slice(-1)[0]! : PART_SHORT[d.part ?? "big"];
              return (
                <button
                  key={before}
                  type="button"
                  disabled={!d && !review}
                  onClick={() => { if (review) openReview(); else if (d) openDay(d); }}
                  style={{
                    display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "8px 1px",
                    borderRadius: 12, fontFamily: FONT, cursor: d || review ? "pointer" : "default", minWidth: 0,
                    background: isToday ? "rgba(46,107,64,0.32)" : "rgba(9,26,16,0.35)",
                    border: `1px solid ${isToday ? "rgba(143,175,150,0.7)" : "rgba(46,107,64,0.45)"}`,
                    color: WARM,
                  }}
                >
                  <span style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: SAGE, fontWeight: 700 }}>
                    {stepDateLabel(sundayDate, before).slice(0, 3)}
                  </span>
                  <span style={{ fontSize: 18, lineHeight: "22px" }}>{isDone ? "✓" : review ? "🏁" : info?.emoji ?? "·"}</span>
                  {/* A longer name ("Christmas") is set smaller on a phone, to fit its day whole. */}
                  <span style={{ fontSize: `clamp(${Math.min(11, Math.max(8, 72 / Math.max(1, short.length))).toFixed(1)}px, 1.5vw, 11px)`, lineHeight: "14px", color: d || review ? WARM : SAGE, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {short}
                  </span>
                </button>
              );
            })}
          </div>

          {/* TODAY, AND NOTHING ELSE (owner, 2026-12-16: "show whatever the
              scripture or saint one is, have that on top … But don't show the
              rest of them. And if they want to go back, they can click on the
              day of the week"). The psalm quiz that sat under it was withdrawn
              2026-12-17.

              The page used to list all six days as cards, which read as a
              backlog of homework. The strip above IS the week now: it shows
              what each day holds and whether it is done, and a tap opens it —
              so going back costs one tap and nothing is unreachable. */}
          <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
            {lead === "daily" && daily && (
              <PhoebeCard eyebrow={CARD_NAME} title={daily.title} cta={daily.cta} onOpen={daily.open} />
            )}
            {lead === "trivia" && trivia && (
              <PhoebeCard eyebrow={`${GOSPEL_NAME} · Bonus`} title={trivia.reference} cta="Take the trivia" onOpen={openTrivia} />
            )}
            {lead !== "daily" && daily && (
              <MenuRow
                emoji={daily.emoji}
                label={daily.title}
                sub={daily.detail ?? `${CARD_NAME} · Look again`}
                badge={daily.done ? "✓ Done" : undefined}
                onClick={daily.open}
              />
            )}
            {lead !== "trivia" && trivia && (
              <MenuRow
                emoji="📜"
                label={GOSPEL_NAME}
                sub={trivia.done ? `${trivia.reference} · Look again` : `${trivia.reference} · A bonus, up to ${GOSPEL_MAX_POINTS} points`}
                badge={trivia.done ? "✓ Done" : undefined}
                onClick={openTrivia}
              />
            )}
          </div>

          {/* A REST DAY SHOULD SAY SO, not look like a page that failed to
              load. The week is still tappable. */}
          {!todayDay && !isSunday && (
            <p style={{ fontSize: 14, color: SAGE, lineHeight: 1.5, margin: "14px 0 0" }}>
              No reading set for today — rest, or tap any day above to catch up.
            </p>
          )}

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
              Monday to Saturday, one short read and four questions to help you learn it. Then on Sunday, the {REVIEW_TITLE} looks back over the whole week.
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 12px" }}>
              On <strong>feast days</strong> (three a week) you read about a saint, or a feast like Christmas, answer four questions, then pray the collect.{" "}
              On the <strong>lectionary days</strong> you read this Sunday's scripture, then a reflection on it from The Episcopal Church, one part a day (Big Picture, Deeper Meaning, Invitation). Four questions follow, one of them on the scripture itself, and then a few questions to sit with in prayer.
            </p>
            <p style={{ fontSize: 16, lineHeight: 1.6, margin: "0 0 20px", color: "rgba(240,237,230,0.85)" }}>
              <strong>Points:</strong> 4 for each answer right the first time, 2 for one you get on a second try, and 4 more for a perfect quiz. In a group, everyone's points add up to one score: try to beat last week's, and your best week ever. The leaderboard under it shows who has the most.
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
  const { data, isPending } = useStudyLeaderboard(sundayDate, true);
  useEffect(() => {
    if (data && window.location.hash === "#leaderboard") {
      document.getElementById("leaderboard")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [data]);
  /**
   * IT TAKES A MOMENT, SO SAY SO (owner, 2026-12-16: "sometimes it takes a
   * second for the leaderboard to load"). This used to render nothing at all
   * until the fetch answered, so the foot of the page was bare ground and then
   * a board appeared out of it — the blank-screen shape again. Now the heading
   * is there from the first frame and the rows arrive underneath it, with the
   * placeholder holding about the height a small group's board takes so the
   * page doesn't jump when they land.
   */
  if (isPending) {
    return (
      <section id="leaderboard" style={{ marginTop: 28, scrollMarginTop: 80 }}>
        <style>{"@keyframes phoebe-board-wait{0%,100%{opacity:0.35}50%{opacity:0.6}}"}</style>
        <h2 style={{ fontSize: 13, letterSpacing: "0.14em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: "0 0 10px" }}>🏆 Leaderboard</h2>
        <div
          aria-hidden
          style={{
            borderRadius: 18, border: "1.5px solid rgba(46,107,64,0.5)", background: "rgba(9,26,16,0.4)",
            padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8,
            animation: "phoebe-board-wait 1.6s ease-in-out infinite",
          }}
        >
          {[0, 1, 2].map((n) => (
            <div key={n} style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ width: 26, height: 14, borderRadius: 7, background: "rgba(143,175,150,0.25)" }} />
              <span style={{ width: 28, height: 28, borderRadius: 999, background: "rgba(143,175,150,0.25)" }} />
              <span style={{ flex: 1, height: 14, borderRadius: 7, background: "rgba(143,175,150,0.2)" }} />
            </div>
          ))}
        </div>
        <span style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Loading the leaderboard</span>
      </section>
    );
  }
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

/**
 * ONE GROUP'S CARD: its score together, then who has the most points (owner,
 * 2026-12-22: "the first is that it shows how many points your group has
 * scored together. And then … a leaderboard of who has the most points").
 */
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
      <GroupScoreBlock score={scoreOf(g.score, g.rows)} />
      <p style={{ fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", color: SAGE, fontWeight: 700, margin: "16px 0 6px" }}>Most points</p>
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
