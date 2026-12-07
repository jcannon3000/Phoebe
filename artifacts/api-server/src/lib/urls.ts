/**
 * Returns the frontend base URL, respecting environment overrides.
 * - APP_BASE_URL takes top priority (the canonical Phoebe domain)
 * - FRONTEND_URL is a legacy alias
 * - REPLIT_DEV_DOMAIN is used when running on Replit
 * - Falls back to localhost:23896 for local development
 *
 * Use this for things like OAuth post-login redirects where the user's
 * browser origin matters. For links embedded in emails / calendar events
 * (invitations, join links, reset-password, etc.) use `getInviteBaseUrl()`
 * instead — those must always point to the canonical production domain.
 */
export function getFrontendUrl(): string {
  if (process.env["APP_BASE_URL"]) return process.env["APP_BASE_URL"];
  if (process.env["FRONTEND_URL"]) return process.env["FRONTEND_URL"];
  if (process.env["REPLIT_DEV_DOMAIN"]) return `https://${process.env["REPLIT_DEV_DOMAIN"]}`;
  return "http://localhost:23896";
}

/**
 * Canonical production URL for every link embedded in an outbound invitation
 * (email body, calendar event description, share sheet, etc.).
 *
 * This is intentionally hardcoded: recipients of invitations must never see a
 * dev/preview/Replit URL, regardless of which environment the API server is
 * running in. If the canonical domain ever changes, update it here.
 */
export function getInviteBaseUrl(): string {
  return "https://withphoebe.app";
}

/**
 * IS THIS FEED LINK REALLY ON THE PUBLISHER'S OWN SITE?
 *
 * Every /api/<source>/today route takes a <link> out of somebody else's RSS
 * feed and hands it to res.redirect, so the host has to be pinned: without
 * it, anyone who can write that feed — or sit in front of it — turns our
 * endpoint into their open redirector.
 *
 * It is a PARSE, not a regex, because the regex version of this check was
 * wrong in two of the four routes that carried it and wrong in a way nothing
 * could see. The 2026-11-25 security audit wrote the pattern with the
 * backslashes escaped as if it were a string — `(?:www\\.)?henrinouwen\\.org`
 * inside a regex LITERAL, where `\\.` means a literal backslash — so the test
 * could not match any real URL and `firstItem` returned null every single
 * time. Both routes fell silently back to their index page: for twelve days
 * the Nouwen reader opened a client-rendered index with nothing in it, the
 * "A moment to reflect" push (which resolves through the same function) sent
 * nothing at all, and Grist opened its homepage instead of the day's piece.
 * A broken allow-list fails CLOSED, which is the safe direction and also the
 * invisible one — the endpoints kept answering 302.
 *
 * Matches the host exactly or as a `www.` subdomain, https only.
 */
export function isOnPublisherHost(link: string | undefined, host: string): link is string {
  if (!link) return false;
  let u: URL;
  try { u = new URL(link); } catch { return false; }
  if (u.protocol !== "https:") return false;
  const h = u.hostname.toLowerCase();
  return h === host || h === `www.${host}`;
}
