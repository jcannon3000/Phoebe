import { useQuery } from "@tanstack/react-query";
import { ApiError, apiRequest } from "@/lib/queryClient";
import { isNativeShell } from "@/lib/isNativeShell";

/**
 * GROUPS THAT KEEP SCORE (owner, 2026-12-12) — the app side of
 * api-server/src/lib/leagues.ts, which says what a point is and why these are
 * not the (switched-off) communities. Called "leagues" in the code and
 * "Groups" on the screen.
 */
/** "quiz" groups score the Daily Quizzes and are the ones their leaderboard shows (owner, 2026-12-12). */
export type LeagueKind = "practice" | "quiz";
export type LeagueSummary = { id: number; name: string; kind?: LeagueKind; role: "admin" | "member"; memberCount: number };
export type LeagueList = { canCreate: boolean; leagues: LeagueSummary[] };

export type Standing = {
  rank: number;
  name: string;
  points: number;
  role: "admin" | "member";
  isMe: boolean;
  /** Only for a group's admins: the id a removal is sent by. */
  userId?: number;
};
/** A finished week. `total` is everyone's points together; missing from an answer saved before 2026-12-22. */
export type PastWeek = { weekStart: string; total?: number; top: number; winners: string[]; myRank: number | null };
/**
 * Everyone's points together (owner, 2026-12-22) — api-server lib/leagues
 * groupScoreFor. `best` is the best FINISHED week, so this week passing it
 * shows as a new best.
 */
export type GroupScore = {
  total: number;
  lastWeek: number | null;
  best: { points: number; weekStart: string } | null;
  /** The weeks before aren't known here (scoreOf): say nothing about them. */
  totalOnly?: true;
};
export type LeagueDetail = {
  league: {
    id: number;
    name: string;
    kind?: LeagueKind;
    role: "admin" | "member" | null;
    canManage: boolean;
    /** Only for a group's admins. */
    inviteToken?: string;
    myName: string | null;
    memberCount: number;
    full: boolean;
  };
  week: { start: string; end: string };
  score?: GroupScore;
  standings: Standing[];
  history: PastWeek[];
};
export type InviteInfo = { name: string; kind?: LeagueKind; memberCount: number; full: boolean };

export const leaguesKey = ["/api/leagues"] as const;
export const leagueKey = (id: number | string) => [`/api/leagues/${id}`] as const;

export function useLeagues(enabled = true) {
  return useQuery<LeagueList>({
    queryKey: leaguesKey,
    queryFn: () => apiRequest("GET", "/api/leagues") as Promise<LeagueList>,
    enabled,
    staleTime: 60_000,
  });
}

const PUBLIC_BASE = "https://withphoebe.app";
/** The private link. It opens /g/:token, which is public so a friend with no account can join. */
export const leagueInviteUrl = (token: string): string => `${PUBLIC_BASE}/g/${token}`;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function parts(ymd: string): { y: number; m: number; d: number } {
  const [y, m, d] = ymd.split("-").map((n) => parseInt(n, 10));
  return { y: y!, m: m!, d: d! };
}

/** "Dec 7 – 13", or "Dec 28 – Jan 3" across a month. */
export function weekLabel(start: string, end: string): string {
  const a = parts(start), b = parts(end);
  const from = `${MONTHS[a.m - 1]} ${a.d}`;
  return a.m === b.m ? `${from} – ${b.d}` : `${from} – ${MONTHS[b.m - 1]} ${b.d}`;
}

/** The last day of the week that starts on `start` (Monday → Sunday). */
export function weekEndOf(start: string): string {
  const { y, m, d } = parts(start);
  return new Date(Date.UTC(y, m - 1, d + 6)).toISOString().slice(0, 10);
}

/** 1 → "1st", 2 → "2nd", 11 → "11th". */
export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

/** "Ann", "Ann and Bob", "Ann, Bob and Cy". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** "a point" / "3 points". */
export const pointsLabel = (n: number): string => `${n} ${n === 1 ? "point" : "points"}`;

/**
 * The score a board was sent with, or this week's total alone from its rows:
 * an answer saved on the phone before the group score existed has none.
 */
export function scoreOf(score: GroupScore | undefined, rows: Array<{ points: number }>): GroupScore {
  return score ?? { total: rows.reduce((n, r) => n + r.points, 0), lastWeek: null, best: null, totalOnly: true };
}

/**
 * The next thing for the group to beat, in words: last week first, then the
 * best week. "More to beat" is one past the number, since matching it isn't
 * beating it.
 */
export function scoreLine({ total, lastWeek, best, totalOnly }: GroupScore): string | null {
  if (totalOnly) return null;
  const top = best?.points ?? 0;
  const last = lastWeek ?? 0;
  const more = (n: number) => `${n} more ${n === 1 ? "point" : "points"}`;
  if (top <= 0) return total > 0 ? "The first score for your group to beat." : "No points yet. Today's Daily Quiz gets your group started.";
  if (total > top) return "🎉 Your best week yet!";
  if (last > 0 && total <= last) return `${more(last - total + 1)} to beat last week${last === top ? ", your best so far" : ""}.`;
  const toBest = `${more(top - total + 1)} for a new best week.`;
  return last > 0 ? `You've beaten last week! ${toBest}` : toBest;
}

/** When the best week was: "Dec 7 – 13". */
export const bestLabel = (weekStart: string): string => weekLabel(weekStart, weekEndOf(weekStart));

/** "Jeremy Cannon" → "Jeremy C." — the name offered at the join, to be changed. */
export function suggestedName(full: string | null | undefined): string {
  const bits = String(full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!bits.length) return "";
  return bits.length > 1 ? `${bits[0]} ${bits[bits.length - 1]![0]!.toUpperCase()}.` : bits[0]!;
}

/**
 * Hand the private link to the best surface the runtime offers — the same
 * three tiers as lib/shareInvite: the native Share sheet, the Web Share API,
 * then the clipboard.
 */
export async function shareLeagueInvite(groupName: string, url: string, kind?: LeagueKind): Promise<{ copied: boolean }> {
  // Every group is a quiz group (owner, 2026-12-13).
  void kind;
  const text = `Join ${groupName} on Phoebe: a Daily Quiz each day, Monday to Saturday, and a group score for us to beat together each week.`;
  const detail = { title: groupName, text, url };
  if (isNativeShell()) {
    window.dispatchEvent(new CustomEvent("phoebe:share", { detail }));
    return { copied: false };
  }
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (typeof nav.share === "function") {
    try { await nav.share(detail); return { copied: false }; } catch { /* cancelled, or refused — copy instead */ }
  }
  return copyLink(url);
}

export async function copyLink(url: string): Promise<{ copied: boolean }> {
  try {
    await navigator.clipboard.writeText(url);
    return { copied: true };
  } catch {
    window.prompt("Copy this link", url);
    return { copied: false };
  }
}

const ERROR_WORDS: Record<string, string> = {
  not_authenticated: "Open Phoebe on this phone first, then try again.",
  forbidden: "Only a group's admin can do that.",
  not_found: "This group or link isn't here any more.",
  name_required: "Add a name first.",
  full: "This group is full.",
  cannot_remove_admin: "A group's admin can't be removed.",
  admin_cannot_leave: "The person who runs the group can't leave it. Delete the group instead.",
};

/** The server answers with a short code; this is what a person reads. */
export function leagueErrorMessage(err: unknown): string {
  if (err instanceof ApiError && ERROR_WORDS[err.message]) return ERROR_WORDS[err.message]!;
  if (err instanceof ApiError && err.status >= 500) return "Something went wrong on our side. Try again in a moment.";
  if (err instanceof ApiError || err instanceof Error) {
    const w = ERROR_WORDS[err.message];
    if (w) return w;
  }
  return "That didn't work. Check your connection and try again.";
}
