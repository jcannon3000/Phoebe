import { bestLabel, scoreLine, type GroupScore } from "@/lib/leagues";

/**
 * THE GROUP'S SCORE, TOGETHER (owner, 2026-12-20: "see how many points
 * everyone together gets, and they try to get a high score. They'll see what
 * their all-time high score is for a week, and also what they got last week to
 * beat that" · 2026-12-22: "the first is that it shows how many points your
 * group has scored together. And then … a leaderboard").
 *
 * This week's total, a bar toward the best week with last week marked on it,
 * the next thing to beat in words, and the two numbers. Drawn above the
 * leaderboard's rows wherever a board is: the group's page, the Daily Quizzes
 * page, Learn and the quiz's closing slide (Board, pages/admin-study-week).
 */
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const GOOD = "#7FC48A";

function Tile({ label, value, note }: { label: string; value: string; note?: string | null }) {
  return (
    <div style={{ flex: 1, minWidth: 0, borderRadius: 12, background: "rgba(143,175,150,0.1)", padding: "9px 12px" }}>
      <p style={{ fontSize: 12, color: SAGE, fontWeight: 600, margin: 0, lineHeight: "18px" }}>{label}</p>
      <p style={{ fontSize: 18, color: WARM, fontWeight: 700, margin: 0, lineHeight: "24px", fontVariantNumeric: "tabular-nums" }}>
        {value}{note && <span style={{ fontSize: 12, color: SAGE, fontWeight: 500 }}> {note}</span>}
      </p>
    </div>
  );
}

export function GroupScoreBlock({ score, large = false }: { score: GroupScore; large?: boolean }) {
  const { total, lastWeek, best } = score;
  const top = best?.points ?? 0;
  // The bar runs to the best week, or to this week once it has gone past it.
  const end = Math.max(top, total, 1);
  const pct = (n: number) => `${Math.min(100, Math.max(0, (n / end) * 100))}%`;
  // Marked only where it says something the bar's own end doesn't.
  const mark = lastWeek && lastWeek < end ? lastWeek : null;
  const line = scoreLine(score);
  return (
    <div style={{ textAlign: "left" }}>
      <p style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 8, margin: 0 }}>
        <span style={{ fontSize: large ? 52 : 40, fontWeight: 800, lineHeight: 1.05, letterSpacing: "-0.02em", color: GOOD, fontVariantNumeric: "tabular-nums" }}>{total}</span>
        <span style={{ fontSize: 15, color: WARM, fontWeight: 600 }}>{total === 1 ? "point" : "points"} together this week</span>
      </p>
      {top > 0 && (
        <div aria-hidden style={{ position: "relative", height: 10, borderRadius: 999, background: "rgba(143,175,150,0.2)", margin: "10px 0 0" }}>
          <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: pct(total), minWidth: total > 0 ? 10 : 0, borderRadius: 999, background: GOOD }} />
          {mark != null && <div style={{ position: "absolute", left: pct(mark), top: -3, bottom: -3, width: 2, marginLeft: -1, borderRadius: 2, background: WARM }} />}
        </div>
      )}
      {line && <p style={{ fontSize: 14, color: WARM, fontWeight: 600, lineHeight: 1.45, margin: "10px 0 0" }}>{line}</p>}
      {top > 0 && best && (
        <div style={{ display: "flex", gap: 8, margin: "10px 0 0" }}>
          <Tile label="Last week" value={lastWeek == null ? "–" : String(lastWeek)} />
          <Tile label="🏆 Best week" value={String(top)} note={bestLabel(best.weekStart)} />
        </div>
      )}
    </div>
  );
}
