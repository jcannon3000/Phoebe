// Which withphoebe.app paths open the iOS app instead of Safari — served as the
// "components" of /.well-known/apple-app-site-association (see app.ts).
//
// HOW APPLE MATCHES: the first matching component wins, and a pattern matches
// EXACTLY. "/novena" does not cover "/novena/12" — that needs its own
// "/novena/*". A trailing "*" means "anything from here on". An earlier
// comment in app.ts said "longest prefix"; it is not, and /novena/:id,
// /routine/:token and the widget's /rosary all fell through to Safari because
// of it. Anything NOT listed drops to Safari, which is right for landing
// pages — /invite is left out on purpose, it is the App Store hand-off.
//
// universalLinks.test.ts keeps this list in step with the widget's own
// destinations (mymonastery/src/lib/widgetSync.ts), which is where it drifted.
export const UNIVERSAL_LINK_PATHS: readonly string[] = [
  // ── Auth + onboarding ────────────────────────────────
  "/dashboard",
  "/welcome",
  "/settings",
  // ── Prayer requests ──────────────────────────────────
  // Both the public share-link (/p/:token, served as
  // /prayer-requests/share/...) and the deep-link push
  // landing (/prayer-requests/:id) live under this prefix.
  "/prayer-requests/*",
  // ── Communities ──────────────────────────────────────
  "/communities/join/*",
  "/communities/*",
  // ── Heart to Hearts (1:1 prayer dialogue) ────────────
  // The shareable invite link (/prayer-dialogue/join/:token)
  // must open the app — where the recipient is signed in —
  // so accepting forms the partnership in one tap, like the
  // community join link above.
  "/prayer-dialogue/join/*",
  "/prayer-dialogue/*",
  // ── Plans (How About) ────────────────────────────────
  // /plans/:token is the shareable plan landing — opens the
  // app so a signed-in fellow can RSVP in one tap.
  "/plans/*",
  // ── Prayer feeds + public feed ───────────────────────
  "/prayer-feeds/*",
  "/feed/*",
  // ── Prayer mode (digest links, intercession walks) ──
  // The Tuesday digest + parish weekly recap email both
  // route here with ?queue=... query params.
  "/prayer-mode",
  "/prayer-mode/*",
  "/prayer-list",
  // ── BCP / Daily offices ─────────────────────────────
  "/bcp",
  "/bcp/*",
  "/offices",
  // ── Standalone deep-link surfaces ───────────────────
  "/m/*",              // short-form moment invite
  "/moments/*",        // practice detail
  "/parish",
  "/parish/*",
  "/people",
  "/people/*",
  // ── Unsigned-in welcome (so a fresh tap still routes
  //    through the app once installed) ─────────────────
  "/pray",
  /**
   * ── THE HOME-SCREEN WIDGET'S OWN DESTINATIONS ────────
   *
   * Every one of these was missing, which meant every tap
   * on the widget bounced to Safari — where the person is
   * usually not signed in. The owner's ask was explicit:
   * "if we click the cta on a card we want it to not just
   * open the app but open the practice."
   *
   * These must stay in step with widgetSync.ts's
   * STATIC_HREF / contemplationHref / cardHref. If you add
   * a practice the widget can link to, add its prefix
   * here in the same commit or the link is dead on
   * arrival — silently, because it still opens something.
   */
  "/cobreathe",
  "/cobreathe*",
  "/listening",
  "/visio",
  "/examen",
  "/novena",
  "/reading-plan",
  "/reading-plan/*",
  "/vts-reading",
  "/contemplation",
  "/contemplation*",
  "/begin-prayer",
  "/begin-prayer*",
  // The rest of widgetSync.ts's STATIC_HREF / contemplationHref
  // targets. Each of these was missing, so a tap on the
  // widget's Rosary, Lectio, Spirituals, Icons or Pray As You Go
  // card opened Safari instead of the practice.
  "/rosary",
  "/lectio",
  // The widget's Daily Quiz card. Missing since the feature shipped, which
  // this file's own test has been failing on: the one card that sends people
  // to a quiz opened Safari, signed out, every time.
  "/study-week",
  "/spirituals",
  "/icon-prayer",
  "/reflect/payg",
  /**
   * ── THE GROUP INVITE LINK ───────────────────────────
   *
   * /g/:token is the private link a group's admin sends. It was NOT here, so
   * a phone with Phoebe installed opened it in Safari — where the person is
   * usually signed out — and joining there made them a brand-new WEB device
   * user. Their app account never joined, so everything they prayed in the
   * app scored nothing (owner, 2026-12-16: "it only opened on web and not in
   * their app so they were unable to join" · "we wanted their account to be
   * added into that group").
   *
   * /groups and /groups/:id come too: the board is where joining lands, and
   * an admin pasting a board link should reach the app the same way.
   *
   * Safe for an installed app: the shipped bundle already carries the
   * league-join route, so the link renders rather than opening a blank app.
   */
  "/g/*",
  "/groups",
  "/groups/*",
  // ── Links people are SENT ───────────────────────────
  // A prescribed routine's link (/routine/:token — the one in the
  // routine email and push), a novena's page, the "moment"
  // invitation email, and the saints' pages.
  "/routine/*",
  "/novena/*",
  "/moment/*",
  "/saints",
  "/saints/*",
  /**
   * THE BARE ROOT, LAST — the widget's hero and the
   * fallback for any card with no specific destination
   * both point at "https://withphoebe.app/", and a bare
   * "/" matched no component at all, so the biggest tap
   * target on the widget was the one most certain to miss.
   *
   * Last because the first matching component wins and
   * a bare "/" matches only the root itself, so it can never
   * swallow another path; it is last for tidiness.
   */
  "/",
];

/** Would iOS open this path in the app? Only the two pattern shapes above exist. */
export function opensInApp(pathWithQuery: string): boolean {
  const path = pathWithQuery.split(/[?#]/)[0] ?? pathWithQuery;
  return UNIVERSAL_LINK_PATHS.some((p) => (p.endsWith("*") ? path.startsWith(p.slice(0, -1)) : path === p));
}
