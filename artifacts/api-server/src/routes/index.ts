import { Router, type IRouter, type RequestHandler } from "express";
import healthRouter from "./health";
import emailRouter from "./email";
import statsRouter from "./stats";
import usersRouter from "./users";
import ritualsRouter from "./rituals";
import authRouter from "./auth";
import peopleRouter from "./people";
import contactsRouter from "./contacts";
import prayerRouter from "./prayer";
import momentsRouter from "./moments";
import officeRouter from "./office";
import gatheringsRouter from "./gatherings";
import groupsRouter from "./groups";
import weeklyPlanContentRouter from "./weekly-plan-content";
import bellRouter from "./bell";
import prayerIntentionsRouter from "./prayer-intentions";
import prayerFeedsRouter from "./prayer-feeds";
import prayerStreakRouter from "./prayer-streak";
import pushRouter from "./push";
import reportsRouter from "./reports";
import mutesRouter from "./mutes";
import climateRouter from "./climate";
import prayerSessionsRouter from "./prayer-sessions";
import newsletterRouter from "./newsletter";
import adminMetricsRouter from "./admin-metrics";
import actOverridesRouter from "./act-overrides";
import ministriesRouter from "./ministries";
import cacRouter from "./cac";
import vtsRouter from "./vts";
import nouwenRouter from "./nouwen";
import avgEpisRouter from "./avgepis";
import gristRouter from "./grist";
import sojoRouter from "./sojo";
import vcsRouter from "./vcs";
import bibleStudyRouter from "./bible-study";
import studyQuizRouter from "./study-quiz";
import practiceRecentRouter from "./practice-recent";
import saintsCourseRouter from "./saints-course";
import saintQuizRouter from "./saint-quiz";
import publicWitnessRouter from "./public-witness";
import feastPrayersRouter from "./feast-prayers";
import cacLibraryRouter from "./cac-library";
import taizeRouter from "./taize";
import groupReflectionsRouter from "./group-reflections";
import inboundEmailRouter from "./inbound-email";
import groupPrayerListRouter from "./group-prayer-list";
import weeklyReadingsRouter from "./weeklyReadings";
import lectionaryRouter from "./lectionary";
import scriptureRouter from "./scripture";
import ncmpRouter from "./ncmp";
import taizePrayerRouter from "./taize-prayer";
import courseRelayRouter from "./course-relay";
import podcastRouter from "./podcast";
import podcastSocialRouter from "./podcast-social";
import newsRouter from "./news";
import gatherRouter from "./gather";
import officeAlignmentRouter from "./office-alignment";
import practiceCompletionRouter from "./practice-completion";
import novenasRouter from "./novenas";
import plansRouter from "./plans";
import adminPlansRouter from "./admin-plans";
import breathRouter from "./breath";
import listeningRouter from "./listening";
import appleMusicRouter from "./apple-music";
import spotifyCatalogRouter from "./spotify-catalog";
import curatedAudioRouter from "./curated-audio";
import lectioRouter from "./lectio";
import practiceLogRouter from "./practice-log";
import reflectionsRouter from "./reflections";
import ruleOfLifeRouter from "./ruleOfLife";
import buildfaithRouter from "./buildfaith";
import prescribedRoutinesRouter from "./prescribed-routines";
import leaderProfilesRouter from "./leader-profiles";
import routineInterviewRouter from "./routine-interview";
import routinePresetsRouter from "./routine-presets";
import andrewsRouter from "./andrews";
import livingChurchRouter from "./living-church";
import saltRouter from "./salt";
import weekliesRouter from "./weeklies";
import appSettingsRouter from "./app-settings";
import announcementsRouter from "./announcements";
import leaguesRouter from "./leagues";
import readerPageRouter from "./reader-page";
import routineAuditRouter from "./routine-audit";
import routineSnapshotsRouter from "./routine-snapshots";

const router: IRouter = Router();

// ─── Offices-only account gate ───────────────────────────────────────────────
// Accounts created from the public /pray page (users.offices_only = true,
// accessTier "offices-only") are limited to the Daily Office / Daily
// Devotion, public prayer feeds, AND Letters. Letters is the other
// "monk-like" rhythm Phoebe offers — slow, 1:1, contemplative — so it
// composes naturally with the offices experience without dragging in
// the social / community surfaces those accounts opted out of. The
// menu already surfaces Letters to every signed-in user; this gate
// just makes sure the API doesn't 403 them.
//
// This middleware is the server-side enforcement of the limit: it
// rejects every remaining community surface for these accounts, so
// the limit holds even against a hand-crafted API call. Anything NOT
// listed (auth, office, devotion, parish, users, me, prayer-sessions,
// push, bell, health, feedback, letters, and prayer-feeds — which
// enforces public/private access itself) stays reachable.
const OFFICES_ONLY_BLOCKED_PREFIXES = [
  "/groups",
  "/prayer-requests",
  "/gatherings",
  // "/moments" (the social practices dashboard) is blocked, but the
  // singular "/moment/:token/*" routes are NOT — an offices-only member
  // logs an Amen on a public-feed intercession via /moment/:token/amen,
  // and those routes are already scoped to moments the caller holds a
  // token for.
  "/moments",
  // "/letters" and "/letter" intentionally OMITTED — Letters is open to
  // offices-only accounts. (Earlier versions of this list blocked them;
  // we opened the gate when Letters became a first-class entry point.)
  "/rituals",
  "/people",
  "/contacts",
  "/invite",
  "/mutes",
  "/reports",
  "/climate",
];

// Paths that LOOK blocked (their prefix is in the list above) but
// are intentionally reachable for offices-only viewers. Public
// share-link endpoints land here — an offices-only user tapping a
// /p/:token link should be able to amen + auto-Fellow with the
// requester, which is the whole point of the share feature.
// Check is "startsWith" so subroutes inherit the carve-out.
const OFFICES_ONLY_CARVE_OUTS = [
  "/prayer-requests/share",
];

const blockOfficesOnly: RequestHandler = (req, res, next) => {
  const user = req.user as { officesOnly?: boolean } | undefined;
  if (user?.officesOnly) {
    const p = req.path;
    const carved = OFFICES_ONLY_CARVE_OUTS.some(
      (prefix) => p === prefix || p.startsWith(prefix + "/"),
    );
    if (carved) { next(); return; }
    const blocked = OFFICES_ONLY_BLOCKED_PREFIXES.some(
      (prefix) => p === prefix || p.startsWith(prefix + "/"),
    );
    if (blocked) {
      res.status(403).json({ error: "This account is limited to the daily offices." });
      return;
    }
  }
  next();
};

router.use(blockOfficesOnly);

router.use(authRouter);
router.use(healthRouter);
router.use(emailRouter);
router.use(statsRouter);
router.use(usersRouter);
router.use(ritualsRouter);
router.use(peopleRouter);
router.use(contactsRouter);
router.use(prayerRouter);
router.use(momentsRouter);
router.use(officeRouter);
router.use(gatheringsRouter);
router.use(groupsRouter);
router.use(weeklyPlanContentRouter);
router.use(bellRouter);
router.use(prayerIntentionsRouter);
router.use(prayerFeedsRouter);
router.use(prayerStreakRouter);
router.use(pushRouter);
router.use(reportsRouter);
router.use(mutesRouter);
router.use(climateRouter);
router.use(prayerSessionsRouter);
router.use(newsletterRouter);
router.use(adminMetricsRouter);
router.use(actOverridesRouter);
router.use(ministriesRouter);
router.use(cacRouter);
router.use(vtsRouter);
router.use(nouwenRouter);
router.use(gristRouter);
router.use(avgEpisRouter);
router.use(sojoRouter);
router.use(vcsRouter);
router.use(bibleStudyRouter);
router.use(studyQuizRouter);
router.use(practiceRecentRouter);
router.use(saintsCourseRouter);
router.use(saintQuizRouter);
router.use(publicWitnessRouter);
router.use(feastPrayersRouter);
router.use(cacLibraryRouter);
router.use(taizeRouter);
router.use(groupReflectionsRouter);
router.use(inboundEmailRouter);
router.use(groupPrayerListRouter);
router.use(weeklyReadingsRouter);
router.use(lectionaryRouter);
router.use(scriptureRouter);
router.use(ncmpRouter);
router.use(taizePrayerRouter);
router.use(courseRelayRouter);
router.use(podcastRouter);
router.use(podcastSocialRouter);
router.use(newsRouter);
router.use(gatherRouter);
router.use(officeAlignmentRouter);
router.use(practiceCompletionRouter);
router.use(novenasRouter);
// Plans — the generalised, kind-aware successor to the novena routes above.
// Both are mounted: iOS ships a frozen bundle, so an un-rebuilt phone is
// still calling /api/me/novena and would lose novenas if it went away.
router.use(plansRouter);
router.use(adminPlansRouter);
router.use(breathRouter);
router.use(listeningRouter);
router.use(appleMusicRouter);
router.use(spotifyCatalogRouter);
router.use(curatedAudioRouter);
router.use(lectioRouter);
router.use(practiceLogRouter);
router.use(reflectionsRouter);
router.use(buildfaithRouter);
router.use("/rule-of-life", ruleOfLifeRouter);
router.use(prescribedRoutinesRouter);
router.use(leaderProfilesRouter);
// The editable starter rhythms + the default one (super-admin writes, public reads).
router.use(routinePresetsRouter);
// "Andrew's Version" — the weekly inbox practice; who sees it is the
// "andrewsPublic" switch in app-settings (Admin Tools).
router.use(andrewsRouter);
// The Living Church's "Sunday's Readings" on This Sunday — titles and links
// from its feed; who sees the card is the "livingChurchPublic" switch.
router.use(livingChurchRouter);
// SALT Project's weekly lectionary commentary, titles and links. For everyone.
router.use(saltRouter);
router.use(appSettingsRouter);
// A note from the owner on everyone's home, optionally pushed once.
router.use(announcementsRouter);
// Groups that keep score (lib/leagues): a private link, names, a weekly board.
router.use(leaguesRouter);
// The passage text the readers open on oremus, for the device to keep offline.
// The reading PAGE itself, for the device to keep and the reader to open.
router.use(readerPageRouter);
router.use(weekliesRouter);
router.use(routineInterviewRouter);
router.use(routineAuditRouter);
router.use(routineSnapshotsRouter);

export default router;
