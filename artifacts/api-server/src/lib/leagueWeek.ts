/**
 * THE GROUP WEEK — Monday through Sunday, Eastern time (owner, 2026-12-12: "if
 * each week there's a winner, and notifications are sent at the end of the
 * week to see who won"). Pure date arithmetic, no database, so it can be
 * tested on its own.
 *
 * Eastern because every server-side count in Phoebe is (App Metrics, the
 * study week): one clock for "today" means a group's board and the admin's
 * numbers agree. A week is a Monday-to-Sunday run of calendar days, so Sunday
 * night is its last moment, the same "when Sunday comes the week's board is
 * final" the study week already uses.
 */
export const LEAGUE_TZ = "America/New_York";

const ymdFmt = new Intl.DateTimeFormat("en-CA", { timeZone: LEAGUE_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
const hourFmt = new Intl.DateTimeFormat("en-US", { timeZone: LEAGUE_TZ, hour: "numeric", hourCycle: "h23" });

/** The Eastern calendar day of an instant, as YYYY-MM-DD. */
export function etYmd(at: Date): string {
  return ymdFmt.format(at);
}

/** The Eastern hour (0–23) of an instant. */
export function etHour(at: Date): number {
  return parseInt(hourFmt.format(at), 10) % 24;
}

function parts(ymd: string): [number, number, number] {
  const [y, m, d] = ymd.split("-").map((n) => parseInt(n, 10));
  return [y!, m!, d!];
}

/** A calendar day moved by whole days — plain date arithmetic, no clocks. */
export function addDays(ymd: string, days: number): string {
  const [y, m, d] = parts(ymd);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Whole days from `a` to `b` (positive when b is later). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday, for a calendar day. */
export function dayOfWeek(ymd: string): number {
  const [y, m, d] = parts(ymd);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export type GroupWeek = { start: string; end: string };

/** The Monday-to-Sunday week that holds a calendar day. */
export function weekOfDay(ymd: string): GroupWeek {
  const start = addDays(ymd, -((dayOfWeek(ymd) + 6) % 7));
  return { start, end: addDays(start, 6) };
}

/** The week in progress at an instant (Eastern). */
export function currentWeek(now: Date = new Date()): GroupWeek {
  return weekOfDay(etYmd(now));
}
