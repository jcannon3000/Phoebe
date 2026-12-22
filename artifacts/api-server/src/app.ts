import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { allowedOrigins as sharedAllowedOrigins } from "./lib/origins";
import cors from "cors";
import pinoHttp from "pino-http";
import passport from "passport";
import { sessionMiddleware } from "./lib/session";
import router from "./routes";
import { bustUserCache } from "./routes/auth";
import { logger } from "./lib/logger";
import { SAINT_QUIZ_OG, SAINT_QUIZ_QUESTION_COUNT } from "./lib/saintQuizOg.generated";
import { readSaintQuizPreview } from "./routes/saint-quiz";
import { initSentry, captureError } from "./lib/sentry";
import { buildCsrfMiddleware } from "./lib/csrf";
import { perUserRateLimit } from "./lib/rate-limit";

// Initialize Sentry before any Express middleware so errors in cold-
// start code (DB connect, session store wiring, route registration)
// get reported. No-op when SENTRY_DSN is unset, so dev / preview
// deploys aren't affected. See lib/sentry.ts.
initSentry();
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import { db, pool, groupsTable, prayerRequestsTable, usersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { simulatorMarkMiddleware } from "./lib/simulatorMarks";
import { UNIVERSAL_LINK_PATHS } from "./lib/universalLinks";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

if (process.env["NODE_ENV"] === "production" && !process.env["SESSION_SECRET"]) {
  throw new Error("SESSION_SECRET must be set in production");
}

const app: Express = express();
app.set("trust proxy", 1);

// ─── www → apex 301 redirect ───────────────────────────────────────────────
// Some users (especially on desktop) type or autocomplete
// `www.withphoebe.app/...`; without this redirect the request lands on
// the same Railway app but on a hostname that breaks Universal Links,
// trips CORS, and serves the SPA from the wrong canonical URL — which
// shows up as "the link doesn't open on desktop". 301 to the apex on
// every request from the www host so anything written on the apex
// (Universal Links, share links, OAuth redirects) keeps working.
//
// This only catches the case where DNS for `www.withphoebe.app` is
// already pointed at this server. If `www.` has no DNS entry at all
// the request never hits us — that needs a DNS CNAME/ALIAS at your
// registrar pointing www → withphoebe.app (or to the Railway domain).
app.use((req: Request, res: Response, next: NextFunction) => {
  const host = req.hostname?.toLowerCase();
  // Force HTTPS in production. `trust proxy` is set, so x-forwarded-proto is
  // the reliable scheme behind Railway's edge. Don't redirect non-GET (would
  // turn a POST into a GET) — HSTS handles those after the first GET.
  if (
    process.env["NODE_ENV"] === "production" &&
    req.headers["x-forwarded-proto"] === "http" &&
    (req.method === "GET" || req.method === "HEAD")
  ) {
    res.redirect(301, `https://${host ?? "withphoebe.app"}${req.originalUrl}`);
    return;
  }
  if (host === "www.withphoebe.app") {
    res.redirect(301, `https://withphoebe.app${req.originalUrl}`);
    return;
  }
  next();
});

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// CORS: credentialed requests are allowed only from known origins.
// Previously `origin: true` reflected ANY origin with credentials, which
// (paired with sameSite:"none" cookies) let any website make
// authenticated requests to the API and read the responses. The web app
// is served same-origin (no CORS needed); the cross-origin clients are
// the native app webviews — iOS `capacitor://localhost`, Android
// `https://localhost` (androidScheme) — plus the production web origins.
// (On iOS the app routes fetch through the native HTTP stack via
// CapacitorHttp, which bypasses CORS entirely, so this is mainly the
// guard against malicious third-party sites.) Extra origins can be added
const allowedOrigins = sharedAllowedOrigins;
app.use(cors({
  origin(origin, cb) {
    // No Origin header → not a cross-site browser request. Allow.
    if (!origin) { cb(null, true); return; }
    cb(null, allowedOrigins.has(origin));
  },
  credentials: true,
}));

// CSRF guard: rejects state-changing requests whose Origin (or
// Referer fallback) isn't in the allowlist. Sits alongside CORS — CORS
// covers fetch/XHR, this covers cross-origin <form action="…"
// method="POST"> which CORS waves through as a "simple request."
// Method-gated to POST/PUT/PATCH/DELETE; GET/HEAD/OPTIONS pass
// untouched. Same allowedOrigins set as CORS so the two stay in sync.
app.use(buildCsrfMiddleware(allowedOrigins));

// Baseline security headers (defense-in-depth). No Content-Security-
// Policy here — the SPA leans on inline styles, and a default CSP would
// break it; that's a larger, separate effort.
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  if (process.env["NODE_ENV"] === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  }
  next();
});
// 10MB JSON cap: covers base64-encoded profile photos (the avatar
// endpoint already rejects anything past ~7MB) and the occasional
// large prayer-feed payload. Express's default 100KB was being
// silently exceeded by /auth/me/profile uploads, which then surfaced
// as a generic "Something went wrong" via the error middleware.
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// The session middleware now lives in ./lib/session so the WebSocket upgrade
// (lib/ws.ts) can authenticate against the SAME session cookie. See the
// SESSION_COOKIE_DOMAIN note there.
app.use(sessionMiddleware);

app.use(passport.initialize());
app.use(passport.session());

// Bust the deserializeUser cache for a user after any mutating request, so the
// very next read reflects the write instead of a cached pre-write row. Reads
// (GET/HEAD) hit the cache; mutations (the rare case) drop the entry on
// response finish. See the deserializeUser note in routes/auth.ts.
app.use((req, _res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD" && req.user) {
    const uid = (req.user as { id?: number }).id;
    if (typeof uid === "number") _res.on("finish", () => bustUserCache(uid));
  }
  next();
});

// A request from the iOS Simulator or the Android emulator says so
// (X-Phoebe-Simulator); the day is recorded so App Metrics can leave test
// runs out. After passport.session so req.user is known.
app.use(simulatorMarkMiddleware);

// Scheduler ownership. This deploy runs ONLY the web process (index.mjs) —
// there is no separate worker service (see nixpacks.toml). So the schedulers
// (the 15-min bell tick that sends office reminders, contemplation nudges,
// etc.) MUST run here, in the web process, or they never run at all — which
// is exactly the bug behind "I never get my morning reminder" (real-time
// pushes worked; nothing cron-based did).
//
// Default: run in the web process. Opt out only when:
//   • DISABLE_BELL_SCHEDULER=true — global kill switch, or
//   • RUN_SCHEDULERS_IN_WORKER=true — a dedicated worker service has been
//     added and owns the schedulers, so the web copy must stand down to avoid
//     double-sending.
// (RUN_SCHEDULERS_IN_WEB is still honored as a force-on for parity with dev,
// but it's no longer REQUIRED — relying on it left the env unset in prod and
// the scheduler silent.)
const runInWeb =
  process.env["DISABLE_BELL_SCHEDULER"] !== "true" &&
  process.env["RUN_SCHEDULERS_IN_WORKER"] !== "true";
if (runInWeb) {
  logger.warn(
    "[bell-scheduler] running in the web process (default — no dedicated worker). Set RUN_SCHEDULERS_IN_WORKER=true if you add a worker service."
  );
  // Lazy imports so importing app.ts in tests doesn't start the
  // scheduler.
  import("./lib/bellSender").then(({ startBellScheduler }) => startBellScheduler()).catch((err) => {
    logger.error({ err }, "[bell-scheduler] failed to boot");
  });
  // The forward lection checker — 3 AM ET daily + a boot run, diffing our
  // appointed readings against Forward Movement's published lectionary.
  import("./lib/lectionaryCheck").then(({ startLectionaryChecker }) => startLectionaryChecker()).catch((err) => {
    logger.error({ err }, "[lectionary-check] failed to boot");
  });
}

// ─── Shared server clock ───────────────────────────────────────────────────
// Lets time-sensitive features — the Cobreathe global breath above all — anchor
// every device to ONE clock instead of each phone's own (possibly skewed) one,
// so two people's breaths start at the same instant. Tiny + unauthenticated;
// registered BEFORE the /api router so it skips session auth, and no-store so a
// proxy never serves a stale time. The client (lib/serverClock) corrects for
// round-trip latency.
app.get("/api/time", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ now: Date.now() });
});

// Conservative GLOBAL backstop rate limit. The per-route limiters handle the
// abuse-prone endpoints precisely; this is a fail-open ceiling so a runaway
// script — or a new endpoint that forgot its own limit — can't hammer the API
// unbounded. Keyed per USER (falls back to IP for the unauthenticated), so
// members on a shared network never share a bucket, and set far above any real
// session's request rate: it only trips on scripted abuse. Registered AFTER
// passport.session so req.user is populated, and after /api/time so the tiny
// clock endpoint is never throttled. Fails open on any internal error.
app.use("/api", perUserRateLimit("global_api", { max: 1000, windowMs: 60_000 }));

app.use("/api", router);

// ─── Universal Link association file ───────────────────────────────────────
// Apple fetches https://withphoebe.app/.well-known/apple-app-site-association
// when the Phoebe iOS app is installed and the user taps a Phoebe link
// anywhere in the system. Must be served with no redirect, no auth,
// Content-Type: application/json. Set APPLE_TEAM_ID env so the live file
// doesn't contain a placeholder; if unset we still serve a 200 so the
// route responds (Apple will just fail to associate until configured).
app.get("/.well-known/apple-app-site-association", (_req, res) => {
  const teamId = process.env["APPLE_TEAM_ID"] ?? "TEAM_ID";
  const bundleId = process.env["APPLE_BUNDLE_ID"] ?? "app.withphoebe.mobile";
  const appId = `${teamId}.${bundleId}`;
  res
    .setHeader("Content-Type", "application/json")
    .setHeader("Cache-Control", "public, max-age=3600")
    .json({
      applinks: {
        apps: [],
        details: [
          {
            appIDs: [appId],
            // The paths that open the app rather than Safari live in
            // lib/universalLinks.ts, with the rules for how Apple matches them.
            components: UNIVERSAL_LINK_PATHS.map((p) => ({ "/": p })),
          },
        ],
      },
      webcredentials: { apps: [appId] },
    });
});

// ─── Android App Links association file ────────────────────────────────────
// Android's counterpart to the apple-app-site-association route above.
// Verified at install time against the Android app's AndroidManifest.xml
// autoVerify intent-filter (host withphoebe.app). ANDROID_SHA256_CERT_FINGERPRINTS
// is a comma-separated list of the app's signing-certificate SHA-256
// fingerprints (uppercase, colon-separated hex, e.g. from `keytool -list -v
// -keystore <release>.keystore` or the Play Console's App Signing page) —
// unset until a real release keystore exists, at which point set the env var
// and this starts working with no code change. Debug and release keystores
// have different fingerprints, so both should be listed once known (a debug
// build won't App-Link without its own fingerprint present here too).
app.get("/.well-known/assetlinks.json", (_req, res) => {
  const bundleId = process.env["APPLE_BUNDLE_ID"] ?? "app.withphoebe.mobile";
  const fingerprints = (process.env["ANDROID_SHA256_CERT_FINGERPRINTS"] ?? "")
    .split(",").map((s) => s.trim()).filter(Boolean);
  res
    .setHeader("Content-Type", "application/json")
    .setHeader("Cache-Control", "public, max-age=3600")
    .json([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: bundleId,
          sha256_cert_fingerprints: fingerprints,
        },
      },
    ]);
});

// (The standalone letters-app formerly served at /mail was removed with the
// Letters feature.)

// Serve main app static files (catch-all — must come last)
const frontendDist = path.resolve(__dirname, "../../mymonastery/dist/public");
if (fs.existsSync(frontendDist)) {
  // Hashed assets get long cache; everything else (index.html) must revalidate
  app.use("/assets", express.static(path.join(frontendDist, "assets"), { maxAge: "1y", immutable: true }));
  // A hashed asset that isn't on disk MUST 404 — without this, the request
  // falls through to the SPA catch-all and returns index.html with HTTP 200.
  // Browsers (and the service worker's stale-while-revalidate cache.put)
  // then store HTML under a .js URL: the page breaks with a module-parse
  // error, or worse, the SW serves the poisoned entry forever. This happens
  // in practice right after a deploy, when a client's cached index.html
  // references the PREVIOUS build's chunks, which the fresh container no
  // longer has.
  app.use("/assets", (_req, res) => {
    res.status(404).type("text").send("Not found");
  });
  /**
   * /reader — the two assets Phoebe's reader view injects into a THIRD-PARTY
   * page (bible.oremus.org), so they need CORS or the browser refuses them.
   *
   * Images aren't CORS-restricted, but @font-face IS: without
   * Access-Control-Allow-Origin the woff2 is fetched and then silently
   * discarded, and the reading falls back to the system sans with no error
   * anywhere. Long-cached and immutable — these two files are stable by
   * definition (a new look means a new filename, not a new body).
   *
   * See BibleWebViewController.readerJS for what consumes them.
   */
  app.use("/reader", express.static(path.join(frontendDist, "reader"), {
    maxAge: "1y",
    immutable: true,
    setHeaders: (res) => { res.setHeader("Access-Control-Allow-Origin", "*"); },
  }));

  app.use(express.static(frontendDist, {
    maxAge: 0,
    // `maxAge: 0` emits `Cache-Control: public, max-age=0`, which Railway's
    // edge still caches — so a directory request for "/" (served as
    // index.html here, before the SPA catch-all below) kept serving the
    // PREVIOUS build's shell for minutes after a deploy, pinning users to
    // stale hashed chunks. Force the shell HTML and the service worker to
    // revalidate every time so a new build is picked up immediately. (Deep
    // links like /dashboard already get this via the catch-all's header.)
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".html") || filePath.endsWith("service-worker.js")) {
        res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      }
    },
  }));

  // Route-specific OG meta for link previews (iMessage, Slack, etc.).
  // Preview crawlers don't run JS, so they only see whatever HTML we ship
  // on the first response — dynamic content has to be baked into the
  // initial index.html before the SPA boots.
  const ogStaticOverrides: Record<string, { title: string; description: string }> = {
    "/church-deck": {
      title: "How Phoebe Builds a Daily Habit of Prayer",
      description: "A daily rhythm of prayer you build and keep. One day at a time.",
    },
    "/cobreathe": {
      title: "Breathing Together — a prayer with all creation",
      description: "Twelve breaths, prayed together for the earth. Breathe with others around the world, wherever you are — on Phoebe.",
    },
  };

  // Minimal HTML escape for values we inject into <meta content="..."> and
  // <title>…</title>. Community names/descriptions are user-editable so we
  // can't trust them raw.
  const escapeMeta = (s: string) =>
    s.replace(/&/g, "&amp;")
     .replace(/</g, "&lt;")
     .replace(/>/g, "&gt;")
     .replace(/"/g, "&quot;");

  function renderIndexWithOg(
    title: string,
    description: string,
    // A page's own picture and address for the preview (the saint quiz). Both
    // are ours, built from a fixed table — never from what a visitor typed.
    extra?: { image?: string; imageAlt?: string; url?: string },
  ): string {
    const indexPath = path.join(frontendDist, "index.html");
    const html = fs.readFileSync(indexPath, "utf-8");
    const t = escapeMeta(title);
    const d = escapeMeta(description);
    const img = extra?.image ? escapeMeta(extra.image) : null;
    const alt = extra?.imageAlt ? escapeMeta(extra.imageAlt) : null;
    const url = extra?.url ? escapeMeta(extra.url) : null;
    // REPLACER FUNCTIONS, not replacement strings. `t`/`d` come from a
    // community's user-editable name and description: escapeMeta neutralises
    // the angle brackets and quotes, but `String.replace` ALSO expands `$&`,
    // "$`", "$'" and `$1` inside the replacement text — so a community named
    // with a `$&` in it used to splice the matched `content="` back into its
    // own attribute, quote included, and break out of it. A function
    // replacement inserts the value verbatim.
    return html
      .replace(/<title>[^<]*<\/title>/, () => `<title>${t}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*"/, (_m, p1: string) => `${p1}${t}"`)
      .replace(/(<meta property="og:description" content=")[^"]*"/, (_m, p1: string) => `${p1}${d}"`)
      .replace(/(<meta name="twitter:title" content=")[^"]*"/, (_m, p1: string) => `${p1}${t}"`)
      .replace(/(<meta name="twitter:description" content=")[^"]*"/, (_m, p1: string) => `${p1}${d}"`)
      .replace(/(<meta property="og:image" content=")[^"]*"/, (m, p1: string) => (img ? `${p1}${img}"` : m))
      .replace(/(<meta name="twitter:image" content=")[^"]*"/, (m, p1: string) => (img ? `${p1}${img}"` : m))
      .replace(/(<meta property="og:image:alt" content=")[^"]*"/, (m, p1: string) => (alt ? `${p1}${alt}"` : m))
      .replace(/(<meta property="og:url" content=")[^"]*"/, (m, p1: string) => (url ? `${p1}${url}"` : m))
      // The page's own address as canonical too: index.html's says the home page,
      // and a preview that follows canonical would show the home page's card.
      .replace(/(<link rel="canonical" href=")[^"]*"/, (m, p1: string) => (url ? `${p1}${url}"` : m));
  }

  // Community invite links — render "Pray Daily with <community>"
  // so an iMessage/Slack preview names the specific community rather than
  // the generic landing-page copy. Matches both:
  //   /communities/join/:slug/:token
  //   /communities/join/:slug  (legacy / bare-slug forms)
  const invitePathRe = /^\/communities\/join\/([a-z0-9][a-z0-9-]*)\b/i;

  // Public prayer-request share links — /p/:token. The owner taps
  // "Share" and sends this URL via iMessage; the recipient's phone
  // fetches this very route before the user clicks through, so the
  // preview card has to be baked into the initial HTML response.
  // Tokens are 12-byte hex (24 chars) — see prayer.ts:680.
  const prayerSharePathRe = /^\/p\/([a-f0-9]{16,})\b/i;

  // 1:1 prayer-dialogue invite link — /prayer-dialogue/join/:token. Token is
  // 16-byte hex (32 chars) on the inviter's user row (prayer_partner_invite_token).
  const prayerDialoguePathRe = /^\/prayer-dialogue\/join\/([a-f0-9]{32})\b/i;

  // Group invite link — /g/:token (a "league", lib/leagues.ts). Token shape
  // matches INVITE_TOKEN_RE.
  const groupInvitePathRe = /^\/g\/([A-Za-z0-9_-]{16,64})\/?$/;

  // WHICH EPISCOPAL SAINT ARE YOU? — the quiz, and a shared result
  // /saint-quiz/r/<id>…<id>.<5 traits>.<5 numbers> — the closest and seven runners-up
  // (two or three in a link made earlier on 2026-12-17). Only the first saint matters
  // to the preview; its picture is a fixed file per saint
  // (mymonastery/public/og/saint, made by scripts/saint-quiz-og.mjs).
  const saintQuizResultRe = /^\/saint-quiz\/r\/([a-z]+)(?:\.[a-z]+){2,7}\.[A-Z]{5}(?:\.\d{1,3}){5}\/?$/;
  const SITE = "https://withphoebe.app";

  app.get("/{*path}", async (req, res) => {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

    // 0) The saint quiz: a fixed table, and one admin pick (held a minute).
    if (req.path === "/saint-quiz" || req.path === "/saint-quiz/") {
      // "Compare with a friend" sends /saint-quiz?with=<their result>: preview it with
      // the friend's own card, so the person it is sent to sees who is asking.
      const withCode = typeof req.query.with === "string" ? req.query.with : "";
      const friendMatch = saintQuizResultRe.exec(`/saint-quiz/r/${withCode}`);
      const friendSaint = friendMatch ? SAINT_QUIZ_OG[friendMatch[1]!] : undefined;
      if (friendMatch && friendSaint) {
        res.type("html").send(renderIndexWithOg(
          `I am ${friendSaint.name}. Which Episcopal saint are you? Take the quiz.`,
          `${friendSaint.desc} Take the quiz and see how close we are. ${SAINT_QUIZ_QUESTION_COUNT} questions, free, and no sign-up.`,
          { image: `${SITE}/og/saint/${friendMatch[1]}.jpg`, imageAlt: `I am ${friendSaint.name}`, url: `${SITE}/saint-quiz?with=${withCode}` },
        ));
        return;
      }
      // The plain link: the quiz picture, or — when an admin has picked one or two people
      // at /admin/saint-quiz — an invitation naming them (owner, 2026-12-19: "pick one to
      // be the default when they send it" · "don't have it say I was that … Just have it
      // say, which Episcopal saint are you? Take the quiz to find out. You may be
      // Catherine, you might be X saint"). Never "I am": the sender isn't.
      const pick = await readSaintQuizPreview();
      const mightBe = pick ? pick.ids.map((id) => `You might be ${SAINT_QUIZ_OG[id]!.name}.`).join(" ") : "";
      if (pick && mightBe) {
        res.type("html").send(renderIndexWithOg(
          "Which Episcopal saint are you? Take the quiz to find out.",
          `${mightBe} ${SAINT_QUIZ_QUESTION_COUNT} questions, free, and no sign-up.`,
          { image: `${SITE}/api/saint-quiz/preview/${pick.v}.jpg`, imageAlt: `Which Episcopal saint are you? ${mightBe}`, url: `${SITE}/saint-quiz` },
        ));
        return;
      }
      res.type("html").send(renderIndexWithOg(
        "Which Episcopal saint are you?",
        `${SAINT_QUIZ_QUESTION_COUNT} questions, ${Object.keys(SAINT_QUIZ_OG).length} Anglican saints, witnesses and famous Episcopalians. Free, and no sign-up.`,
        { image: `${SITE}/og/saint/quiz.jpg`, imageAlt: "Which Episcopal saint are you? A quiz from Phoebe Daily Prayer", url: `${SITE}/saint-quiz` },
      ));
      return;
    }
    const quizMatch = saintQuizResultRe.exec(req.path);
    const quizSaint = quizMatch ? SAINT_QUIZ_OG[quizMatch[1]!] : undefined;
    if (quizMatch && quizSaint) {
      res.type("html").send(renderIndexWithOg(
        // Owner, 2026-12-18: "have it say .I am.....Which Episcopal Saint are you? Take the quiz"
        `I am ${quizSaint.name}. Which Episcopal saint are you? Take the quiz.`,
        `${quizSaint.desc} ${SAINT_QUIZ_QUESTION_COUNT} questions, free, and no sign-up.`,
        { image: `${SITE}/og/saint/${quizMatch[1]}.jpg`, imageAlt: `I am ${quizSaint.name}`, url: `${SITE}${req.path}` },
      ));
      return;
    }

    // 1) Static per-path overrides (church-deck, etc.)
    const staticOverride = ogStaticOverrides[req.path];
    if (staticOverride) {
      res.type("html").send(renderIndexWithOg(staticOverride.title, staticOverride.description));
      return;
    }

    // 2) Community invite → look up the group by slug so the preview names
    // the actual community. We don't validate the token here — link preview
    // crawlers just need the metadata, and if the token is stale the SPA
    // will show the correct error once the user clicks through.
    const inviteMatch = invitePathRe.exec(req.path);
    if (inviteMatch) {
      const slug = inviteMatch[1]!.toLowerCase();
      try {
        const [group] = await db
          .select({ name: groupsTable.name, description: groupsTable.description })
          .from(groupsTable)
          .where(eq(groupsTable.slug, slug));
        if (group) {
          const title = `Pray Daily with ${group.name}`;
          const description = group.description && group.description.trim().length > 0
            ? group.description
            : "A daily rhythm of prayer you build and keep. One day at a time.";
          res.type("html").send(renderIndexWithOg(title, description));
          return;
        }
      } catch (err) {
        // Fail open — fall through to the default index.html rather than
        // break the whole invite flow because Postgres hiccuped on a
        // metadata lookup.
        logger.warn({ err, slug }, "[og] invite preview lookup failed");
      }
    }

    // 3) Public prayer-request share → render the request body as the
    // preview title (iMessage shows og:title prominently above the
    // hostname) with "<Name> is asking for prayer" as the description.
    // Earlier we hid the body to keep prayer details off a recipient's
    // lock screen, but the SENDER chose to share — letting them choose
    // whether the body shows beats deciding for them. The body is
    // collapsed to its first non-empty line and truncated so iMessage
    // doesn't elide it mid-word.
    const prayerMatch = prayerSharePathRe.exec(req.path);
    if (prayerMatch) {
      const token = prayerMatch[1]!.toLowerCase();
      try {
        const [row] = await db
          .select({
            isAnonymous: prayerRequestsTable.isAnonymous,
            createdByName: prayerRequestsTable.createdByName,
            ownerId: prayerRequestsTable.ownerId,
            closedAt: prayerRequestsTable.closedAt,
            isAnswered: prayerRequestsTable.isAnswered,
            body: prayerRequestsTable.body,
            expiresAt: prayerRequestsTable.expiresAt,
            directOnly: prayerRequestsTable.directOnly,
            parishFeedId: prayerRequestsTable.parishFeedId,
          })
          .from(prayerRequestsTable)
          .where(eq(prayerRequestsTable.shareToken, token));
        /**
         * The JSON route this preview mirrors (GET /prayer-requests/share/:token)
         * refuses closed, answered, EXPIRED, directOnly and parish-scoped
         * requests. This select fetched none of the last three fields and
         * checked neither — a directed ("to a fellow") request, a private
         * parish pastoral concern, or a request that had simply expired
         * all rendered their real body into an unauthenticated OG preview,
         * fetched by any link-preview crawler before a human ever clicks
         * through. Same gate, both routes, now.
         */
        if (
          row && !row.closedAt && !row.isAnswered && !row.directOnly && row.parishFeedId == null
          && !(row.expiresAt && row.expiresAt.getTime() < Date.now())
        ) {
          let displayName: string | null = null;
          if (!row.isAnonymous) {
            const stored = row.createdByName?.trim();
            if (stored) {
              displayName = stored;
            } else {
              const [owner] = await db
                .select({ name: usersTable.name })
                .from(usersTable)
                .where(eq(usersTable.id, row.ownerId));
              displayName = owner?.name?.trim() || null;
            }
          }
          // First non-empty line of the body, collapsed-whitespace and
          // truncated to ~140 chars. iMessage / Slack typically only
          // render the first ~80 of og:title, but Twitter / Facebook
          // show more — 140 hits both targets without breaking either.
          const firstLine = row.body
            .split(/\r?\n/)
            .map((s) => s.trim())
            .find((s) => s.length > 0) ?? row.body.trim();
          const collapsed = firstLine.replace(/\s+/g, " ");
          const MAX = 140;
          const bodyPreview = collapsed.length > MAX
            ? `${collapsed.slice(0, MAX - 1).trimEnd()}…`
            : collapsed;
          // The body leads the preview; the "is asking for prayer"
          // framing moves to the description line, which also serves
          // as fallback copy for any previewer that ignores og:title.
          const title = bodyPreview;
          const description = displayName
            ? `${displayName} is asking for prayer on Phoebe.`
            : "Someone is asking for prayer on Phoebe.";
          res.type("html").send(renderIndexWithOg(title, description));
          return;
        }
      } catch (err) {
        logger.warn({ err, tokenPrefix: token.slice(0, 6) }, "[og] prayer-share preview lookup failed");
      }
    }

    // 3b) 1:1 prayer-dialogue invite → name the inviter so the iMessage card
    // reads as a personal invitation to pray together, not a generic app link.
    const dialogueMatch = prayerDialoguePathRe.exec(req.path);
    if (dialogueMatch) {
      const token = dialogueMatch[1]!.toLowerCase();
      try {
        const [owner] = await db
          .select({ name: usersTable.name })
          .from(usersTable)
          .where(eq(usersTable.prayerPartnerInviteToken, token));
        if (owner) {
          const first = (owner.name || "").trim().split(/\s+/)[0] || "A friend";
          const title = `${first} invited you to pray together`;
          const description = "Walk through something together — a daily back-and-forth of prayer on Phoebe.";
          res.type("html").send(renderIndexWithOg(title, description));
          return;
        }
      } catch (err) {
        logger.warn({ err, tokenPrefix: token.slice(0, 6) }, "[og] prayer-dialogue preview lookup failed");
      }
    }

    // 3c) Group invite → an iMessage card that says what the group is for
    // (owner, 2026-12-16: "It just says pray with Phoebe, but there needs to
    // be do daily scripture and church history quizzes with me"). Names the
    // group's admin, as they named themselves in it. The tables are made
    // lazily (ensureLeagueTables), so a missing table just falls through.
    const groupMatch = groupInvitePathRe.exec(req.path);
    if (groupMatch) {
      const token = groupMatch[1]!;
      try {
        const r = await pool.query(
          `SELECT l.name,
                  (SELECT lm.display_name FROM league_members lm
                    WHERE lm.league_id = l.id AND lm.role = 'admin'
                    ORDER BY lm.joined_at LIMIT 1) AS admin_name
             FROM leagues l WHERE l.invite_token = $1`,
          [token],
        );
        const row = r.rows[0] as { name: string; admin_name: string | null } | undefined;
        if (row) {
          const who = (row.admin_name || "").trim().split(/\s+/)[0];
          const title = who
            ? `Do the daily Scripture and church history quizzes with ${who}`
            : `Do the daily Scripture and church history quizzes with ${row.name}`;
          const description = `Join ${row.name} on Phoebe: a few questions a day on the readings and the saints, and a group score to beat together each week.`;
          /**
           * ITS OWN PICTURE (owner, 2026-12-19: "Make a custom social and
           * imessage thumbnail for this, maybe make it look more like the
           * hero cards for learning"). public/og/group.jpg is a Learn hero
           * card drawn by the app itself — mymonastery/src/lib/saintQuiz/card
           * drawGroupInvite, photographed by scripts/og-cards.mjs. One
           * picture for every group: the title and description above already
           * name this one, and a picture per group would have to be drawn
           * and cached per token.
           */
          res.type("html").send(renderIndexWithOg(title, description, {
            image: `${SITE}/og/group.jpg`,
            imageAlt: "Daily Quizzes on Phoebe — learn together: a short read, then four questions",
            url: `${SITE}/g/${token}`,
          }));
          return;
        }
      } catch (err) {
        logger.warn({ err, tokenPrefix: token.slice(0, 6) }, "[og] group invite preview lookup failed");
      }
    }

    // (Fellows removed 2026-07-23 — the "become a fellow" /fellow/:token OG
    // preview handler is gone with the rest of the fellow-invite surface.)

    // 4) Default: just ship the SPA shell unchanged.
    res.sendFile(path.join(frontendDist, "index.html"));
  });
}

// ─── JSON error handler ────────────────────────────────────────────────────
// Last middleware in the stack: catches any synchronous throw from a
// handler (or anything passed to next(err)) and returns a JSON 500
// instead of Express's default HTML error page. Paired with the
// process-level unhandledRejection guard in index.ts — together they
// make sure a surprise error on launch day returns a clean response
// the client can render, rather than either crashing the process or
// showing a "Cannot GET /api/…" HTML dump. The 4-arg signature is how
// Express recognises error middleware.
app.use((err: unknown, req: Request, res: Response, _next: NextFunction): void => {
  // body-parser throws PayloadTooLargeError with a .type discriminator;
  // surface that distinctly so the client can show "image too large"
  // copy rather than a generic 500. Not Sentry-worthy — it's an
  // expected client problem, not a server bug.
  const typed = err as { type?: string; status?: number };
  if (typed?.type === "entity.too.large") {
    logger.warn({ path: req.path, method: req.method }, "[api] payload too large");
    if (!res.headersSent) {
      res.status(413).json({ error: "That file is too big. Try a smaller image." });
    }
    return;
  }
  // Real 500 — log locally AND forward to Sentry (no-op if DSN unset).
  // captureError attaches the request route + method as tags so the
  // Sentry issue lands grouped by surface, not as a generic catch-all.
  const userId = (req.user as { id?: number } | undefined)?.id;
  captureError(err, {
    path: req.path,
    method: req.method,
    userId: userId ?? null,
  });
  if (res.headersSent) return;
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

export default app;
