import { COMMUNITY_FEATURES_ENABLED, COMMUNITY_ROUTE_PREFIXES } from "@/lib/communityFlag";
import { firstRunPending } from "@/lib/finderEntry";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { LEADER_PAGES_ENABLED } from "@/lib/leaderFlag";
import { RouteFallback } from "@/components/RouteFallback";
import { hasPrayerSurface } from "@/lib/prayerSurface";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider, removeOldestQuery } from "@tanstack/react-query-persist-client";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { resetDeviceRuleForLogout } from "@/lib/guestSeed";
import { hydrateIdbCache, attachIdbPersistence } from "@/lib/idbCache";
import { retryPendingReflectionReads } from "@/lib/cacReadState";
import { installSessionOutboxFlush } from "@/lib/sessionOutbox";
import { ApiError, apiRequest, registerQueryClient } from "@/lib/queryClient";
import { reportClientError } from "@/lib/reportClientError";
import { getGuestStepGoal } from "@/lib/guestSeed";
// Side-effect import: warms the server-clock offset on app load (re-syncs on
// foreground / every 5 min) so the Cobreathe communal breath is already aligned
// the instant a session opens — every device shares one schedule.
import "@/lib/serverClock";
import { toast } from "@/hooks/use-toast";
import { PRACTICE_SYNC_FAILED_EVENT } from "@/lib/practiceCompletion";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { NetworkBanner } from "@/components/NetworkBanner";
import { ServerDownScreen } from "@/components/ServerDownScreen";
import { GlobalButtonHaptics } from "@/components/GlobalButtonHaptics";
import { LocaleSync } from "@/components/LocaleSync";
import { PushPermissionPrompt } from "@/components/PushPermissionPrompt";
import { NoRoutineReminders } from "@/components/NoRoutineReminders";
import { WebPushPermissionPrompt } from "@/components/WebPushPermissionPrompt";
import { DesktopAppPrompt } from "@/components/DesktopAppPrompt";
import { AndroidPwaInstallPrompt } from "@/components/AndroidPwaInstallPrompt";
import { BottomPromptStack } from "@/components/BottomPromptStack";
import { CreateAccountNudge } from "@/components/CreateAccountNudge";
import { NotificationsNudge } from "@/components/NotificationsNudge";
import { isInReaderWatch } from "@/lib/videoEmbed";
import { isNativeShell } from "@/lib/isNativeShell";
import { ReflectionReturnRedirect } from "@/components/ReflectionReturnRedirect";
import { AfterReaderRedirect } from "@/components/AfterReaderRedirect";
import { ReflectionPreheater } from "@/components/ReflectionPreheater";
import { OfficeAudioPreloader } from "@/components/OfficeAudioPreloader";
import { AppOpenTracker } from "@/components/AppOpenTracker";
import { NouwenLinkLauncher } from "@/components/NouwenLinkLauncher";
import { AnonymousDeviceProvisioner } from "@/components/AnonymousDeviceProvisioner";
import { ForegroundPushToast } from "@/components/ForegroundPushToast";
import { PullToRefresh } from "@/components/PullToRefresh";
import { PageFadeOverlay } from "@/components/PageFadeOverlay";
import { WidgetSync } from "@/lib/widgetSync";
import { OfficeOfflinePrefetch } from "@/lib/officePrefetch";
import { installWriteOutboxFlush } from "@/lib/writeOutbox";
import { installCourseSync, setCoursePerson } from "@/lib/courseSync";
import { sendKeptTake } from "@/lib/saintQuiz/record";
import { PodcastPlayerProvider } from "@/components/PodcastPlayer";
import { Component, useEffect, useRef, lazy, Suspense, type ReactNode, type ErrorInfo } from "react";
import { syncCustomDoneFromServer, syncCustomAnchorsFromServer, type CustomAnchorSnapshot } from "@/lib/customAnchors";
import { syncRoutineFromServer, pushRoutineConfig, type RoutineConfig } from "@/lib/routineSync";
import { flushHomeLayout } from "@/lib/homeLayoutCache";
import { OFFICE_PREFS_EVENT } from "@/lib/officePrefs";
import { migrateRetiredReflections } from "@/lib/retiredReflections";
import { ROUTINE_SYNCED_EVENT } from "@/lib/routineSync";
import { isChunkLoadError, recoverFromStaleChunk } from "@/lib/staleChunk";

// Scroll the window to (0, 0) on every route change. Without this,
// navigating from a form-heavy page (login, prayer-request edit, letter
// composer) on iOS leaves the WebView scrolled up to where it had
// pushed the focused input above the keyboard — so the destination
// page renders with its top bar clipped above the visible area until
// the user scrolls. The Capacitor Keyboard plugin runs in
// `resize: None` mode (capacitor.config.ts), which keeps the WebView
// height fixed but does not snap the scroll back when focus moves.
function ScrollToTopOnNavigate() {
  const [location] = useLocation();
  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    window.scrollTo(0, 0);
  }, [location]);
  return null;
}

// A prescribed-routine / preset-rule link (/routine/:token): a logged-out
// visitor who opened it stashes the token before "Sign in to add this rhythm",
// then once authenticated we send them back to /routine/:token to finish.
// (Fellows removed 2026-07-23 — the sibling fellow-invite redirect is gone.)
function PendingRoutineInviteRedirect() {
  const { user, isLoading } = useAuthForGate();
  const [location, setLocation] = useLocation();
  useEffect(() => {
    if (isLoading || !user) return;
    if (location.startsWith("/routine/")) return;
    let routine: string | null = null;
    try { routine = sessionStorage.getItem("phoebe:routine-token"); } catch { /* ignore */ }
    if (routine && /^[a-f0-9]{32}$/i.test(routine)) {
      try { sessionStorage.removeItem("phoebe:routine-token"); } catch { /* ignore */ }
      setLocation(`/routine/${routine}`);
    }
  }, [user, isLoading, location, setLocation]);
  return null;
}

// Sync the user's custom rituals from the server once they're logged in, so a
// ritual created on one device shows on every device (the "I see it on the
// phone but not the web" gap). localStorage stays the instant cache; this pulls
// the authoritative snapshot down (or migrates existing local rituals up the
// first time). Runs once per signed-in user.
/**
 * FORWARD DAY BY DAY AND SSJE ARE RETIRED (owner, 2026-09-30): a routine that
 * holds one moves to Henri Nouwen / Taizé Daily Prayer — see
 * lib/retiredReflections. Runs at boot, after a routine arrives from the
 * server, and after any routine setting changes (which covers the guest seed
 * and any picker), so an old copy can never bring one back. Idempotent: once
 * nothing is retired, every run is a few reads.
 */
function RetiredReflectionsMigration() {
  useEffect(() => {
    const run = () => { try { migrateRetiredReflections(); } catch { /* non-fatal */ } };
    run();
    window.addEventListener(ROUTINE_SYNCED_EVENT, run);
    window.addEventListener(OFFICE_PREFS_EVENT, run);
    return () => {
      window.removeEventListener(ROUTINE_SYNCED_EVENT, run);
      window.removeEventListener(OFFICE_PREFS_EVENT, run);
    };
  }, []);
  return null;
}

function CustomAnchorServerSync() {
  const { user, isLoading } = useAuthForGate();
  const qc = useQueryClient();
  const lastSyncedRef = useRef<string | null>(null);
  // On load (and when the app returns to the foreground), pull a FRESH /auth/me
  // so a ritual created on another device shows up here — the cached user can be
  // up to staleTime old, which is why the web "still" looked empty after a phone
  // edit.
  useEffect(() => {
    qc.invalidateQueries({ queryKey: ["/api/auth/me"] });
    // Re-pull the user (it carries ruleConfig + customAnchors) whenever the app
    // returns to the foreground, so a routine/ritual edited on ANOTHER device is
    // adopted here. Native fires `phoebe:appactive`; the web/PWA has no such
    // event and refetchOnWindowFocus is off — so we ALSO listen for tab
    // visibility + window focus. Without this, an already-open web tab keeps a
    // stale ruleConfig all day and never picks up a routine changed on iOS.
    // Throttled to 8s: it's only the small auth query, but a quick app-switch
    // shouldn't refetch on every focus tick.
    let lastAt = 0;
    const refresh = () => {
      if (document.visibilityState === "hidden") return;
      const now = Date.now();
      if (now - lastAt < 8000) return;
      lastAt = now;
      // Returning to the foreground — re-send a home layout whose save never
      // reached the server (dropped to an iOS WebView suspension). No-op unless
      // something is pending (lib/homeLayoutCache).
      flushHomeLayout(() => qc.invalidateQueries({ queryKey: ["/api/auth/me"] }));
      qc.invalidateQueries({ queryKey: ["/api/auth/me"] });
    };
    window.addEventListener("phoebe:appactive", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("phoebe:appactive", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [qc]);
  // Course progress follows the person, not the device (lib/courseSync).
  useEffect(() => {
    if (!isLoading) setCoursePerson(user?.id ?? null, !!user && !(user as { isAnonymous?: boolean }).isAnonymous);
  }, [isLoading, user?.id, (user as { isAnonymous?: boolean } | null | undefined)?.isAnonymous]);
  // Re-sync whenever the server snapshot's CONTENT changes (not just once per
  // user.id) — so a ritual pushed from another device is imported, not ignored.
  useEffect(() => {
    if (isLoading || !user) return;
    const snap = user.customAnchors ?? null;
    const rc = (user as { ruleConfig?: RoutineConfig | null }).ruleConfig ?? null;
    const key = `${user.id}:${JSON.stringify(snap)}:${JSON.stringify(rc)}`;
    if (lastSyncedRef.current === key) return;
    lastSyncedRef.current = key;
    syncCustomAnchorsFromServer(snap as unknown as CustomAnchorSnapshot | null);
    // …and the DAYS those practices were kept. The definitions have always
    // synced; the completions were device-local only, so a cleared cache or a
    // second device lost the history silently. Best-effort and additive — a
    // day kept here that hasn't reached the server yet survives the merge.
    void syncCustomDoneFromServer();
    // Routine settings (office levels, slots, etc.) — same migrate-up-or-adopt
    // sync, so the rhythm matches phone ↔ web (lib/routineSync). Pass the user id
    // so a user SWITCH (logout→login / guest→account) adopts this account's saved
    // routine instead of letting a locally-bumped clock overwrite it.
    syncRoutineFromServer(rc, user.id);
    // One-time: carry a guest's device-local DAILY STEP goal up to the real
    // account on conversion. The anon→account upgrade preserves server data, but
    // the step goal lived in localStorage (phoebe:guest-step-goal) and would be
    // unread once the card switches to reading office-prefs.dailyStepGoal (0 for
    // a fresh account). Runs once, only for a REAL account (not the anon guest);
    // the flag is set only after the PUT lands (or when there's nothing to move)
    // so a failure retries next load.
    if (!(user as { isAnonymous?: boolean }).isAnonymous && localStorage.getItem("phoebe:guest-step-migrated") !== "1") {
      const g = (() => { try { return getGuestStepGoal(); } catch { return 0; } })();
      if (g > 0) {
        void apiRequest("PUT", "/api/me/office-prefs", { dailyStepGoal: g })
          .then(() => { try { localStorage.setItem("phoebe:guest-step-migrated", "1"); } catch { /* ignore */ } qc.invalidateQueries({ queryKey: ["/api/me/office-prefs"] }); })
          .catch(() => { /* leave flag unset → retry next load */ });
      } else {
        try { localStorage.setItem("phoebe:guest-step-migrated", "1"); } catch { /* ignore */ }
      }
    }
    // Home layout — if a save was dropped (iOS suspended the WebView mid-PUT),
    // re-send it on load so the routine the user set actually lands.
    flushHomeLayout(() => qc.invalidateQueries({ queryKey: ["/api/auth/me"] }));
  }, [user, isLoading]);
  // Any routine-setting change (office method, reflection source, fdd mode,
  // psalm cycle, etc. all fire OFFICE_PREFS_EVENT) pushes the updated routine up
  // so it syncs across devices. Slot setters push themselves. Debounced in
  // routineSync; the server→local apply uses a different event so there's no loop.
  useEffect(() => {
    if (isLoading || !user) return;
    const push = () => pushRoutineConfig();
    window.addEventListener(OFFICE_PREFS_EVENT, push);
    return () => window.removeEventListener(OFFICE_PREFS_EVENT, push);
  }, [user, isLoading]);
  return null;
}

class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null; recovering: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null, recovering: false };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // A failed dynamic import (lazy route) after a deploy isn't a real
    // crash — the running page is referencing chunk hashes the new
    // deploy removed. Reload (network-first nav fetches the fresh index
    // + chunks) instead of showing the scary fallback. Guarded against
    // reload loops; if recovery is suppressed we fall through to the
    // normal fallback so the user isn't stuck on a blank "Updating…".
    if (isChunkLoadError(error)) {
      if (recoverFromStaleChunk("error-boundary")) {
        this.setState({ recovering: true });
        return;
      }
    }
    // Keep it in the device console / Safari Web Inspector for local
    // debugging, AND forward it so white-screen crashes on real phones
    // become visible to the team (relayed through our server to Sentry —
    // see lib/reportClientError + routes/health.ts).
    console.error("React render error:", error, info);
    reportClientError({
      name: error.name,
      message: error.message,
      stack: error.stack,
      componentStack: info.componentStack ?? undefined,
    });
  }
  render() {
    if (this.state.recovering) {
      // A stale-chunk reload is in flight — show a calm placeholder
      // (not the alarming fallback) for the moment before the refresh.
      return (
        <div
          style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            textAlign: "center", padding: 32, gap: 16,
            background: "#091A10", minHeight: "var(--app-dvh)",
            fontFamily: "'Space Grotesk', system-ui, sans-serif",
          }}
        >
          <div style={{ fontSize: 40 }}>🕯️</div>
          <p style={{ color: "#8FAF96", fontSize: 15, margin: 0 }}>Updating…</p>
        </div>
      );
    }
    if (this.state.error) {
      // Friendly fallback (frontend audit). We deliberately do NOT show
      // the raw message/stack to the user — it's jarring in a
      // contemplative app and leaks internals. The stack still goes to
      // the console (componentDidCatch above) for debugging.
      return (
        <div
          style={{
            display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
            textAlign: "center", padding: 32, gap: 16,
            background: "#091A10", minHeight: "var(--app-dvh)",
            fontFamily: "'Space Grotesk', system-ui, sans-serif",
          }}
        >
          <div style={{ fontSize: 40 }}>🕯️</div>
          <h2 style={{ color: "#F0EDE6", fontSize: 22, fontWeight: 700, margin: 0 }}>
            Something interrupted us
          </h2>
          <p style={{ color: "#8FAF96", fontSize: 15, lineHeight: 1.5, maxWidth: 320, margin: 0 }}>
            A quiet hiccup on our end. Your prayers and letters are safe —
            let's get you back.
          </p>
          <button
            onClick={() => { this.setState({ error: null, recovering: false }); window.location.href = "/dashboard"; }}
            style={{
              marginTop: 8, padding: "12px 28px", background: "#2D5E3F", color: "#F0EDE6",
              border: "none", borderRadius: 12, cursor: "pointer", fontSize: 15, fontWeight: 600,
              fontFamily: "'Space Grotesk', system-ui, sans-serif",
            }}
          >
            Back to dashboard
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

import NotFound from "@/pages/not-found";
import Onboarding from "./pages/onboarding";
// Dashboard is the signed-in landing screen — where the large majority of app
// opens go. Keep it STATIC (in the entry bundle), NOT lazy. As a separate chunk
// the primary screen paid an extra round trip on first paint AND a full
// stale-chunk recovery reload after every deploy: the lazy import() fails
// against the now-removed old chunk hash, which forces window.location.reload()
// (see lib/staleChunk.ts). That surfaced as "the home takes a long time to load
// sometimes." The logged-out landing (welcome-public, below) is static for the
// same reason — the dashboard deserves the same treatment. Everything else here
// stays lazy. (dashboard.tsx's named exports were already pulled in by other
// lazy routes; the default being static just keeps the whole module in entry.)
import Dashboard from "./pages/dashboard";
const EventsPage = lazy(() => import("./pages/events"));
const RitualDetail = lazy(() => import("./pages/ritual-detail"));
const PsalmsPage = lazy(() => import("./pages/psalms"));
const WeeklyRoutinesPage = lazy(() => import("./pages/weekly"));
const VisioPage = lazy(() => import("./pages/visio"));
const GroupReflectionPage = lazy(() => import("./pages/group-reflection"));
// Praying with Icons — choose a work by name and sit with it (the person-chosen
// inversion of Visio's day-chosen image).
const IconsPage = lazy(() => import("./pages/icons"));
const ContemplationSetupPage = lazy(() => import("./pages/contemplation-setup"));
const ReportUserPage = lazy(() => import("./pages/report-user"));
const ReportsAdminPage = lazy(() => import("./pages/reports-admin"));
const TraditionNew = lazy(() => import("./pages/tradition-new"));
const ForgotPassword = lazy(() => import("./pages/forgot-password"));
const ResetPassword = lazy(() => import("./pages/reset-password"));
const PrayerChooserPage = lazy(() => import("./pages/prayer-chooser"));
const NcmpWatchPage = lazy(() => import("./pages/ncmp-watch"));
const VideoWatchPage = lazy(() => import("./pages/video-watch"));
const DevotionWatchPage = lazy(() => import("./pages/devotion-watch"));
const OfficePodcastPage = lazy(() => import("./pages/office-podcast"));
const OfficePrayAlongPage = lazy(() => import("./pages/office-pray-along"));
const MenuPage = lazy(() => import("./pages/menu"));
const MenuBcpPage = lazy(() => import("./pages/menu-bcp"));
const MenuPracticesPage = lazy(() => import("./pages/menu-practices"));
const MenuLearnPage = lazy(() => import("./pages/menu-learn"));
const MenuNewslettersPage = lazy(() => import("./pages/menu-newsletters"));
const PublicationIssuePage = lazy(() => import("./pages/publication"));
const PrayersPage = lazy(() => import("./pages/prayers"));
const ReflectionReadPage = lazy(() => import("./pages/reflection-read"));
const MenuResourcesPage = lazy(() => import("./pages/menu-resources"));
const MenuPodcastsPage = lazy(() => import("./pages/menu-podcasts"));
// (No HomeBetaPage lazy import — /home-beta redirects to /dashboard and no
// route ever rendered it, so the lazy() only bought the bundle an extra chunk
// entry. The module itself is still imported for its named exports by
// home-beta-section, way-of-love-week and weekly-review.)
const HomeBetaSectionPage = lazy(() => import("./pages/home-beta-section"));
const WayOfLoveWeekPage = lazy(() => import("./pages/way-of-love-week"));
const WeeklyReviewPage = lazy(() => import("./pages/weekly-review"));
const VideosPage = lazy(() => import("./pages/videos"));
const WayOfLoveJourneyPage = lazy(() => import("./pages/way-of-love-journey"));
const OfficeFmPage = lazy(() => import("./pages/office-fm"));
const BuildingFaithPage = lazy(() => import("./pages/building-faith"));
const NewsPage = lazy(() => import("./pages/news"));
const PodcastPublisherPage = lazy(() => import("./pages/podcast-publisher"));
const PodcastShowPage = lazy(() => import("./pages/podcast-show"));
const FddSitPage = lazy(() => import("./pages/fdd-sit"));
const ReflectCacPage = lazy(() => import("./pages/reflect-cac"));
const ReflectPaygPage = lazy(() => import("./pages/reflect-payg"));
const ReflectLectioPage = lazy(() => import("./pages/reflect-lectio"));
const GatheringsPage = lazy(() => import("./pages/gatherings"));
const MomentNew = lazy(() => import("./pages/moment-new"));
const MomentDetail = lazy(() => import("./pages/moment-detail"));
const MomentPostPage = lazy(() => import("./pages/moment-post"));
const MorningPrayerPage = lazy(() => import("./pages/morning-prayer"));
const MomentsDashboard = lazy(() => import("./pages/moments-dashboard"));
const MomentRedirect = lazy(() => import("./pages/moment-redirect"));
const PrayerListPage = lazy(() => import("./pages/prayer-list"));
const IntentionsPage = lazy(() => import("./pages/intentions"));
const PrayerModePage = lazy(() => import("./pages/prayer-mode"));
const DailyPracticePage = lazy(() => import("./pages/daily-practice"));
const DailyProgressPage = lazy(() => import("./pages/daily-progress"));
const RoutinePrintPage = lazy(() => import("./pages/routine-print"));
const RuleOfLifePage = lazy(() => import("./pages/rule-of-life"));
const RuleOfLifeViewPage = lazy(() => import("./pages/rule-of-life-view"));
const PracticeInvitePage = lazy(() => import("./pages/practice-invite"));
const BeginPrayerPage = lazy(() => import("./pages/begin-prayer"));
const PrayerStartPage = lazy(() => import("./pages/prayer-start"));
const PrayerRequestDetailPage = lazy(() => import("./pages/prayer-request-detail"));
const PrayerRequestNew = lazy(() => import("./pages/prayer-request-new"));
const MyPrayerRequestsPage = lazy(() => import("./pages/my-prayer-requests"));
const SettingsPage = lazy(() => import("./pages/settings"));
const AboutPage = lazy(() => import("./pages/about"));
const FlyerPage = lazy(() => import("./pages/flyer"));
const PrivacyPage = lazy(() => import("./pages/privacy"));
const TermsPage = lazy(() => import("./pages/terms"));
const InvitationsPage = lazy(() => import("./pages/invitations"));
const BcpPage = lazy(() => import("./pages/bcp"));
const ExamenPage = lazy(() => import("./pages/examen"));
const VtsReadingPage = lazy(() => import("./pages/vts-reading"));
const GuidedPrayerPage = lazy(() => import("./pages/guided-prayer"));
const RosaryPage = lazy(() => import("./pages/rosary"));
const NovenaPage = lazy(() => import("./pages/novena"));
const NovenaDetailPage = lazy(() => import("./pages/novena-detail"));
const NovenaLibraryPage = lazy(() => import("./pages/novena-library"));
const ReadingPlanPage = lazy(() => import("./pages/reading-plan"));
const ReadingPlanDetailPage = lazy(() => import("./pages/reading-plan-detail"));
const ReadingPlansPage = lazy(() => import("./pages/reading-plans"));
const AddWidgetPage = lazy(() => import("./pages/add-widget"));
const ContemplationPage = lazy(() => import("./pages/contemplation"));
const ContemplationLogPage = lazy(() => import("./pages/contemplation-log"));
const CobreathePage = lazy(() => import("./pages/cobreathe"));
const CobreatheAboutPage = lazy(() => import("./pages/cobreathe-about"));
const PrayBreathPage = lazy(() => import("./pages/pray-breath"));
const CustomizeHomePage = lazy(() => import("./pages/customize-home"));
const CustomizeHomeAddPage = lazy(() =>
  import("./pages/customize-home").then((m) => ({ default: m.CustomizeHomeAddPage })),
);
const ListeningPage = lazy(() => import("./pages/listening"));
const HymnsPage = lazy(() => import("./pages/hymns"));
const HildegardPage = lazy(() => import("./pages/hildegard"));
const MaryLousMassPage = lazy(() => import("./pages/mary-lous-mass"));
const TaizeSongsPage = lazy(() => import("./pages/taize-songs"));
const SpiritualsAlbumPage = lazy(() => import("./pages/spirituals-album"));
const SaintsPage = lazy(() => import("./pages/saints"));
const LectioPage = lazy(() => import("./pages/lectio"));
const ReadingLogPage = lazy(() => import("./pages/reading-log"));
const PodcastLogPage = lazy(() => import("./pages/podcast-log"));
const WalkLogPage = lazy(() => import("./pages/walk-log"));
const FindYourRhythmPage = lazy(() => import("./pages/find-your-rhythm"));
const RoutineInterviewPage = lazy(() => import("./pages/routine-interview"));
const RoutineAuditPage = lazy(() => import("./pages/routine-audit"));
const RoutineHistoryPage = lazy(() => import("./pages/routine-history"));
const SpotifyCallbackPage = lazy(() => import("./pages/spotify-callback"));
const BcpDailyOfficePage = lazy(() => import("./pages/bcp-daily-office"));
/**
 * THE OFFICE DECK'S CHUNK IS WARMED WHILE NOBODY IS WAITING.
 *
 * It is the biggest route in the app and the one people open every day, and
 * its code was only fetched and parsed on the tap — a gap between the home
 * unmounting and the deck's veil mounting, with nothing but the app's own
 * ground on screen. Owner, 2026-09-12, filming Airplane Mode: "THERE SHOULD BE
 * NO GREEN SCREEN LIKE THAT." Warming it at idle means the route swap is
 * already in memory when the tap lands, so the veil is the next frame.
 * Best-effort and fire-and-forget: a failure here just restores the old
 * behaviour of loading it on demand.
 */
function warmOfficeChunk(): void {
  const run = () => { void import("./pages/bcp-daily-office").catch(() => { /* loaded on demand instead */ }); };
  const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  if (ric) ric(run, { timeout: 4000 });
  else setTimeout(run, 1200);
}
const BcpDailyDevotionPage = lazy(() => import("./pages/bcp-daily-devotion"));
const CreationDevotionPage = lazy(() => import("./pages/creation-devotion"));
const CreationPrayersPage = lazy(() => import("./pages/creation-prayers"));
const OfficeSettingsPage = lazy(() => import("./pages/office-settings"));
const BcpPsalterPage = lazy(() => import("./pages/bcp-psalter"));
const BcpCollectsPage = lazy(() => import("./pages/bcp-collects"));
const PublicPrayerPage = lazy(() => import("./pages/public-prayer"));
const PublicPrayerRequestPage = lazy(() => import("./pages/public-prayer-request"));
const PublicFeedPage = lazy(() => import("./pages/public-feed"));
const CommunitiesPage = lazy(() => import("./pages/communities"));
const CommunitiesBrowsePage = lazy(() => import("./pages/communities-browse"));
const CommunityRequestsPage = lazy(() => import("./pages/community-requests"));
import WelcomePublicPage from "./pages/welcome-public";
import InvitePage from "./pages/invite";
import InviteSharePage from "./pages/invite-share";
const CommunityNewPage = lazy(() => import("./pages/community-new"));
const CommunityDetailPage = lazy(() => import("./pages/community-detail"));
const CommunityAskPage = lazy(() => import("./pages/community-ask"));
const CommunityWeeklyPlanPage = lazy(() => import("./pages/community-weekly-plan"));
const CommunityWeeklyPlanEditPage = lazy(() => import("./pages/community-weekly-plan-edit"));
const CommunityWeeklyPlanReadPage = lazy(() => import("./pages/community-weekly-plan-read"));
const CommunityWeeklyPlanDeckPage = lazy(() => import("./pages/community-weekly-plan-deck"));
const PrescribeRoutinePage = lazy(() => import("./pages/prescribe-routine"));
const CommunityRuleSetPage = lazy(() => import("./pages/community-rule-set"));
const RoutineInvitePage = lazy(() => import("./pages/routine-invite"));
const SignPage = lazy(() => import("./pages/sign"));
const SharePrayerPage = lazy(() => import("./pages/share-prayer"));
const CommunitySettingsPage = lazy(() => import("./pages/community-settings"));
const CommunityPostsPage = lazy(() => import("./pages/community-posts"));
const CommunityPrayerListPage = lazy(() => import("./pages/community-prayer-list"));
const CommunityJoinPage = lazy(() => import("./pages/community-join"));
const BetaAdminPage = lazy(() => import("./pages/beta-admin"));
const BetaClaimPage = lazy(() => import("./pages/beta-claim"));
const AdminToolsPage = lazy(() => import("./pages/admin-tools"));
// The study week (admin only for now): day cards, reading decks, quizzes.
const AdminStudyWeekPage = lazy(() => import("./pages/admin-study-week"));
const StudyReadPage = lazy(() => import("./pages/study-read"));
const StudyQuizPage = lazy(() => import("./pages/study-quiz"));
const SaintQuizPage = lazy(() => import("./pages/saint-quiz"));
const SaintQuizCardPage = lazy(() => import("./pages/saint-quiz-card"));
const OgCardPage = lazy(() => import("./pages/og-card"));
const SaintsCoursePage = lazy(() => import("./pages/saints-course"));
const PresenceCoursePage = lazy(() => import("./pages/presence-course"));
const AdminArtLibraryPage = lazy(() => import("./pages/admin-art-library"));
const AdminVisioCalendarPage = lazy(() => import("./pages/admin-visio-calendar"));
const AdminAudioLibraryPage = lazy(() => import("./pages/admin-audio-library"));
const AdminSpiritualsPage = lazy(() => import("./pages/admin-spirituals"));
const SpiritualsPage = lazy(() => import("./pages/spirituals"));
const PilotHomePage = lazy(() => import("./pages/pilot-home"));
const PilotBuildPage = lazy(() => import("./pages/pilot-build"));
const CustomizePage = lazy(() => import("./pages/customize"));
const AdminMinistriesPage = lazy(() => import("./pages/admin-ministries"));
const AdminBreathPlacesPage = lazy(() => import("./pages/admin-breath-places"));
const AdminPresetsPage = lazy(() => import("@/pages/admin-presets"));
const AdminPlansPage = lazy(() => import("@/pages/admin-plans"));
const AdminSaintQuizPage = lazy(() => import("@/pages/admin-saint-quiz"));
const AdminLeadersPage = lazy(() => import("@/pages/admin-leaders"));
const AdminLeaderIntakePage = lazy(() => import("@/pages/admin-leader-intake"));
const LeaderPage = lazy(() => import("@/pages/leader-page"));
const LeaderPagesHidden = () => <RedirectTo to="/dashboard" />;
const AdminWeekliesPage = lazy(() => import("@/pages/admin-weeklies"));
const AdminCacLibraryPage = lazy(() => import("@/pages/admin-cac-library"));
const ThisSundayPage = lazy(() => import("@/pages/this-sunday"));
// GROUPS THAT KEEP SCORE (owner, 2026-12-12) — /groups, /groups/:id and the
// private invite link /g/:token. See lib/leagues.ts.
const LeaguesPage = lazy(() => import("@/pages/leagues"));
const LeagueDetailPage = lazy(() => import("@/pages/league-detail"));
const LeagueJoinPage = lazy(() => import("@/pages/league-join"));
const OfflinePracticesPage = lazy(() => import("@/pages/offline-practices"));

function RoutinePresetRefresh(): null {
  useEffect(() => { void refreshRoutinePresets(); }, []);
  return null;
}
import { refreshRoutinePresets } from "@/lib/rulePresetsStore";
const AdminUserMetricsPage = lazy(() => import("./pages/admin-user-metrics"));
const MenuPrayPage = lazy(() => import("./pages/menu-pray"));
const MyPrayerFeedsPage = lazy(() => import("./pages/my-prayer-feeds"));
const AdminNewsletterPage = lazy(() => import("./pages/admin-newsletter"));
const AdminAnnouncementsPage = lazy(() => import("./pages/admin-announcements"));
const LearnPage = lazy(() => import("./pages/learn"));
const SpiritualJourneyPage = lazy(() => import("./pages/spiritual-journey"));
const CenteringPrayerCoursePage = lazy(() => import("./pages/centering-prayer"));
const BcpVideosPage = lazy(() => import("./pages/bcp-videos"));
const TaizePrayerStreamPage = lazy(() => import("./pages/taize-prayer-stream"));
const WayOfLoveCoursePage = lazy(() => import("./pages/way-of-love-course"));
const WayOfLoveLessonPage = lazy(() => import("./pages/way-of-love-lesson"));
const CacCoursesPage = lazy(() => import("./pages/cac-courses"));
const CacShowPage = lazy(() => import("./pages/cac-show"));
const CacCoursePage = lazy(() => import("./pages/cac-course"));
const CacHomePage = lazy(() => import("./pages/cac-home"));
const ChurchDeck = lazy(() => import("./pages/church-deck"));
const VisionDeck = lazy(() => import("./pages/vision-deck"));
const FormationDeck = lazy(() => import("./pages/formation-deck"));
const FeaturesDeck = lazy(() => import("./pages/features-deck"));
const AboutDeck = lazy(() => import("./pages/about-deck"));
const OverviewDeck = lazy(() => import("./pages/overview-deck"));
const UserOnboarding = lazy(() => import("./pages/user-onboarding"));
const PrayerFeedManagePage = lazy(() => import("./pages/prayer-feed-manage"));
const PrayerFeedsBrowsePage = lazy(() => import("./pages/prayer-feeds-browse"));
const PrayerFeedDetailPage = lazy(() => import("./pages/prayer-feed-detail"));
import { useAuth as useAuthForGate, hasEverAuthenticated } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";
import { usePilotMode } from "@/hooks/usePilotMode";
import { useGuestMode } from "@/hooks/useGuestMode";

// Climate is now just a prayer feed (slug: phoebe-climate). The old
// /climate*, /climate/admin, /climate/parish routes redirect to the
// generic prayer-feed surfaces so existing bookmarks and links keep
// working.
function RedirectTo({ to }: { to: string }) {
  const [, setLocation] = useLocation();
  /**
   * REPLACE, don't push. A redirect that pushes leaves the gated route in the
   * history, so Android's Back returns to it and it redirects again — Back is
   * dead on that screen. Invisible on iOS, which has no system Back.
   */
  useEffect(() => { setLocation(to, { replace: true }); }, [to, setLocation]);
  return null;
}

// Renders its child page only when the prayer-request feature is available to
// this account (pilot-group-only, 2026-07-22); otherwise sends the user home.
// Guards deep links + back-button navigation to /prayer-* for accounts that
// have no prayer surface. Waits for /auth/me before deciding so a pilot-group
// member's deep link isn't bounced during the auth round-trip.
function PrayerGate({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuthForGate();
  const enabled = hasPrayerSurface(user);
  // A bare `return null` here reads as a dead app if /auth/me is slow to
  // settle — which is exactly what a notification tap hits when iOS wakes the
  // WebView with the network still coming back. Show the same quiet loading
  // shell the rest of the app uses, so a slow open looks like loading rather
  // than a blank screen. (fetchMe is also timeout-bounded now — see useAuth.)
  if (isLoading) return <RouteFallback />;
  if (!enabled) return <RedirectTo to="/dashboard" />;
  return <>{children}</>;
}

// Renders its child page only for a real signed-up account (not a guest /
// anonymous device session) — used for account-scoped personal data (the
// private prayer list) that has nothing to do with the pilot-group gate
// above. Any signed-up account qualifies, pilot group or not.
function AccountRequiredGate({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuthForGate();
  const signedUp = !!user && !user.isAnonymous;
  if (isLoading) return <RouteFallback />;
  if (!signedUp) return <RedirectTo to="/onboarding" />;
  return <>{children}</>;
}

// Retry policy tuned for flaky / captive-portal Wi-Fi (libraries, hotels,
// coffee shops): a single TLS reset or TCP RST on the first fetch after
// waking shouldn't dump the user onto a blank screen. We retry network
// errors with jittered exponential backoff but stay hands-off on 4xx
// responses — those are real answers from the server, not transport
// hiccups, so retrying just wastes time and risks double-submits.
// Contextual "you're offline" notice — no persistent banner. We only speak up
// when the user actually hits a wall: a query they're looking at failed on the
// network (not an HTTP error from a reachable server) AND we have nothing cached
// to show them. Then a single throttled toast tells them it'll load once
// they're back online. Queries that fall back to cached data stay silent.
const queryClient = new QueryClient({
  /**
   * NO TOAST WHEN A QUERY FAILS (owner, 2026-09-06: "just get rid of that
   * banner … we don't need it").
   *
   * It was down to one voice already — network-level failures only, never
   * server errors — and it still met the owner on a home screen that had
   * loaded perfectly, because ONE secondary request failing is enough. There
   * is nothing for them to do about it and the app retries by itself. The
   * places where something is genuinely missing say so where it is missing
   * ("This reading isn't saved yet"), which is the right place to say it.
   */
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // 4xx → definitive failure, don't loop. Read the STATUS: ApiError's
        // message is the response BODY, so routes answering `not_authenticated`
        // matched none of the old patterns and a signed-out guest retried every
        // doomed request three times with backoff.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        const msg = String((error as { message?: unknown } | null)?.message ?? "");
        if (/\b4\d\d\b/.test(msg)) return false;
        if (/Unauthorized|Forbidden|Not authenticated|not_authenticated/i.test(msg)) return false;
        return failureCount < 3;
      },
      retryDelay: (attempt) =>
        Math.min(1000 * 2 ** attempt + Math.floor(Math.random() * 400), 10_000),
      refetchOnWindowFocus: false,
      // Don't give up just because navigator.onLine lies — captive
      // portals often keep `onLine=true` while silently dropping TLS.
      networkMode: "always",
      // Default freshness window. Without this, staleTime defaults to 0, so
      // every query refetched on each component mount — navigating between
      // pages (or returning to the dashboard, which fires ~28 queries) re-ran
      // them all. 30s suppresses those redundant passive refetches; mutations
      // still invalidate the keys they touch, so user-edited data refreshes
      // immediately, and call sites that need real-time data set their own
      // shorter staleTime / refetchInterval (those override this default).
      staleTime: 30_000,
      // Keep cached data around for a day so the persisted "daily progress"
      // queries below can be restored on a cold boot (gcTime must outlive the
      // persist maxAge or the restored entries get evicted immediately).
      gcTime: 24 * 60 * 60 * 1000,
    },
    mutations: {
      // Don't auto-retry mutations — they can be non-idempotent. The
      // user can re-tap Save. We still benefit from the network-mode
      // change above so a queued mutation fires as soon as the user
      // reconnects instead of being rejected outright.
      retry: false,
      networkMode: "always",
    },
  },
});
// Register the client for plain libs (practiceCompletion / cacReadState's
// cache-forgetting unlogs) — MUST be a top-level statement: an earlier
// version sat inside a QueryCache onError callback here, so it only ran
// if an offline toast ever fired, and every unlog's cache purge silently
// no-opped (the "unlogged on web but the phone card didn't move" report).
registerQueryClient(queryClient);


// Persist a SMALL set of "daily progress" queries to localStorage so the home
// renders the user's rhythm INSTANTLY on a cold boot (from the last session)
// instead of a blank/loading state, then refreshes in the background. Scoped to
// these light keys so we never bloat localStorage with large payloads (bible
// text, feeds, etc.).
const PERSISTED_QUERY_KEYS = [
  // Auth — persisting the signed-in user is the biggest cold-boot win: the
  // home renders from the last session instead of blocking on the
  // /api/auth/me round-trip, then revalidates in the background (and logs out
  // if the session is gone). Logout clears the persisted blob (see useLogout),
  // so a previous account's data never leaks to the next.
  "/api/auth/me",
  // Daily rhythm
  "/api/me/office-history-week",
  "/api/me/prayer-days",
  "/api/me/contemplation-stats",
  "/api/me/reflections-read",
  "/api/me/office-prefs",
  // The per-anchor "kept today" completions + today's Co-Breathe state. Without
  // these the rhythm hook's `ready` gate never resolves OFFLINE for anyone with
  // extra practices, so the whole routine failed to paint with no connection.
  "/api/practice-completion",
  "/api/breath/today",
  "/api/prayer-streak",
  "/api/me/garden-week",
  "/api/cac/today-meta",
  // The app-open splash's "prayed for you this month" — persisted so the splash
  // renders INSTANTLY from the last session (cached, no lag/flash) and
  // refreshes in the background. (/api/me/practice-week was persisted beside it
  // for the weekly grid; that grid is retired and nothing fetches the route.)
  "/api/prayer-streak/prayed-for-me-month",
  // Home content — so the WHOLE home (not just the rhythm) paints from cache
  // on a slow/cold launch: prayer requests, community intercessions, your
  // gatherings, worship times, prayers-for, circle intentions, action items.
  // Still scoped to lightweight keys — feeds/bible text stay out on purpose
  // (they can be large and would risk the localStorage quota).
  "/api/prayer-requests",
  "/api/moments",
  "/api/rituals",
  "/api/me/service-schedules",
  "/api/groups/me/circle-intentions",
  // The personal prayer list. The Available Offline page promises it "from
  // the last copy on your phone", and without this the counts and the
  // pray-through were empty with no connection.
  "/api/prayer-intentions",
  /**
   * THE THREE THE HOME ACTUALLY WAITS ON.
   *
   * useRhythmState's first-paint gate holds the skeleton until taizeLatest,
   * andrewsLatest and weeklyLatest have resolved, so any of them outside the
   * persister makes the "instant home" wait on a live round-trip on every cold
   * open. The offline escape in that gate doesn't fire on flaky-but-connected
   * cellular, where a GET has twelve seconds to answer. This is the whole
   * point of the persister.
   *
   * The Publications (lib/weeklies) need BOTH their keys. The gate waits on
   * /api/weeklies/latest only when /api/weeklies says something is followed,
   * so with neither persisted a cold open painted without the card, the list
   * came back, and the gate shut on the latest until it answered too. With the
   * latest alone the card still arrives after the paint. The one prefix below
   * covers both, and the reader's per-Publication "Previous" lists with them;
   * all are titles and links, a few hundred bytes per Publication. The list
   * carries THIS account's `subscribed` flags, so, like /api/auth/me, it is
   * only safe because logout drops the whole blob — useLogout, and the
   * wipe-on-boot check below.
   *
   * (/api/me/group-reflection/latest sat here before, but it isn't in the gate.
   * weeklyLatest had been mistaken for the group's weekly reflection.)
   */
  "/api/taize/latest",
  "/api/andrews/latest",
  "/api/weeklies",
  // Read by the home's own cards on the same paint.
  "/api/me/group-reflection/latest",
  "/api/me/contemplation-sides-today",
  "/api/me/novena",
  "/api/me/plans",
  "/api/vts/today-meta",
];
/**
 * A STORAGE HANDLE THAT CANNOT THROW ON THE WAY IN.
 *
 * With Safari's "Block All Cookies" (Settings → Safari → Advanced), merely
 * READING the `window.localStorage` property throws SecurityError — not just
 * get/set. This line is top-level in the app's entry module, so it runs before
 * createRoot().render() and before the ErrorBoundary exists: the throw was a
 * blank white page with nothing on it and no way to report itself. Every other
 * storage access in the app is already inside a function and a try/catch; this
 * was the one exception, and it happened to be the earliest.
 *
 * Falling back to an in-memory store means the day-scoped query cache simply
 * doesn't persist for that reader — the app runs.
 */
function safeLocalStorage(): Storage {
  try {
    const ls = window.localStorage;
    ls.getItem("phoebe:probe");
    return ls;
  } catch {
    const mem = new Map<string, string>();
    return {
      get length() { return mem.size; },
      clear: () => mem.clear(),
      getItem: (k: string) => mem.get(k) ?? null,
      key: (i: number) => [...mem.keys()][i] ?? null,
      removeItem: (k: string) => { mem.delete(k); },
      setItem: (k: string, v: string) => { mem.set(k, String(v)); },
    } as Storage;
  }
}
/**
 * HONOUR A PENDING LOGOUT WIPE BEFORE ANYTHING CAN REHYDRATE.
 *
 * useLogout wipes the device rule and the persisted query blob, then reloads —
 * but the persister is throttled, and a dehydrate scheduled by clear() can
 * land AFTER the wipe and before the reload. Here, at module load and before
 * rqPersister exists, nothing can write behind us: drop the blob, re-run the
 * device-rule reset, and the next seed writes the plain default. Idempotent —
 * the flag is cleared, and a boot with no flag does nothing.
 */
try {
  if (localStorage.getItem("phoebe:wipe-on-boot") === "1") {
    localStorage.removeItem("phoebe:rq-daily");
    resetDeviceRuleForLogout();
    localStorage.removeItem("phoebe:wipe-on-boot");
  }
} catch { /* private mode — nothing to wipe */ }
const rqPersister = createSyncStoragePersister({
  storage: safeLocalStorage(),
  key: "phoebe:rq-daily",
  throttleTime: 1000,
});
// The persisted cache is scoped to the LOCAL CALENDAR DAY it was written on.
//
// Most of the keys above are day-scoped ("did I pray today", this week's grid,
// today's reflection) but their query keys carry only a timezone, never a date
// — so a blob written at 9pm Monday rehydrated under the identical key at 7am
// Tuesday, still inside the 24h maxAge. The home then painted "kept today ✓"
// and served Monday's reflection as Tuesday's; on a slow or offline morning
// that is what the user acts on, and it tells them they have already prayed.
// DayBoundaryRefresh can't save it either — it initialises its "last day" at
// mount, so a cold boot never observes the crossing. (2026-07-21 data audit.)
//
// Passing the local day as the persister's `buster` discards the whole blob on
// the first open of a new day, which is exactly when stale data is dangerous,
// while keeping the cold-boot paint within a day. It also covers every
// day-scoped key automatically, including ones added later.
const localDayBuster = (() => {
  try { return new Date().toLocaleDateString("en-CA"); } catch { return "day"; }
})();
const rqPersistOptions = {
  persister: rqPersister,
  buster: localDayBuster,
  maxAge: 24 * 60 * 60 * 1000,
  // Quota guard: if the dehydrated blob ever exceeds the ~5MB localStorage cap,
  // drop the oldest query and retry instead of silently failing to persist (so
  // the home would cold-boot blank). The big content already lives in the
  // IndexedDB layer, so this should rarely trigger — it's belt-and-suspenders.
  retry: removeOldestQuery,
  dehydrateOptions: {
    shouldDehydrateQuery: (q: { state: { status: string }; queryKey: readonly unknown[] }) =>
      q.state.status === "success" &&
      PERSISTED_QUERY_KEYS.some((k) => String(q.queryKey?.[0] ?? "").startsWith(k)),
  },
};

// Second, LARGER offline layer (IndexedDB) for heavy content the ~5MB
// localStorage persister above can't hold — prayer feeds + the daily-office
// scripture/BCP text. Additive and async: the localStorage persister keeps the
// home's instant cold-boot paint untouched, while this restores + persists the
// big keys in the background. Both calls are best-effort and no-op if IndexedDB
// is unavailable (private mode, old webview). attachIdbPersistence subscribes
// for the app's whole life, so we don't keep its unsubscribe handle.
attachIdbPersistence(queryClient);
void hydrateIdbCache(queryClient);

// Retry any prayer-session write that failed while offline. Flushes now, and
// again whenever the device reconnects or the app comes back to the foreground.
installSessionOutboxFlush();
// …and the practice writes that could not be sent (lib/writeOutbox).
installWriteOutboxFlush();
installCourseSync();
// …and a finished saint quiz the server never got (lib/saintQuiz/record).
window.setTimeout(sendKeptTake, 6000);
// A reflection read that never reached the server is the same class of loss
// the outbox exists for — retry it on the same signals (start, reconnect,
// app-active). The streak is computed from those rows server-side.
retryPendingReflectionReads();
try {
  window.addEventListener("online", retryPendingReflectionReads);
  window.addEventListener("phoebe:appactive", retryPendingReflectionReads);
} catch { /* non-fatal */ }

// Invalidate every React Query cache when the user taps an iOS push
// notification. The native shell fires `phoebe:notification-tap` from
// inside its `pushNotificationActionPerformed` handler, BEFORE pushing
// the new history state — so by the time the destination route mounts
// and reads its query, the refetch is already in flight. The result is
// that landing on the dashboard (or any feed page) after a tap shows
// fresh data on first paint instead of the stale snapshot we had cached.
//
// Doing this at the App-level rather than per-page lets us treat the
// whole client cache as cold whenever there's evidence the server state
// changed under us. Cheap operation (queries the user is currently
// looking at refetch; off-screen ones are just marked stale and refetch
// on next mount).
function NotificationTapPrewarm() {
  useEffect(() => {
    const handler = () => {
      try { queryClient.invalidateQueries(); } catch { /* non-fatal */ }
    };
    window.addEventListener("phoebe:notification-tap", handler);
    return () => window.removeEventListener("phoebe:notification-tap", handler);
  }, []);
  return null;
}

/**
 * The in-app browser's Options menu, routed.
 *
 * Praying the office on venite.app was a one-way trip: the only way to change
 * how you pray it, or to switch to the audio, was to back all the way out and
 * start again. The native browser now offers those in a menu and fires an
 * event; the routing lives here, because the browser has no business knowing
 * app routes.
 *
 * The SIDE comes from sessionStorage, stamped when the hand-off opened. The
 * browser can be entered from the office deck or straight from the home card,
 * and neither passes it through iOS — remembering it at the door is simpler
 * than threading it out and back.
 */
function OfficeBrowserOptions() {
  const [, setLocation] = useLocation();
  useEffect(() => {
    const side = () => {
      try { return sessionStorage.getItem("phoebe:venite-side") === "evening" ? "evening" : "morning"; }
      catch { return "morning"; }
    };
    // The office deck's own intro slide is the format chooser — land on it
    // rather than rebuilding the same list of ways to pray somewhere else.
    const onChangeFormat = () => setLocation(`/bcp/daily-office?mode=${side()}`);
    const onListen = () => setLocation(`/podcast/${side()}-office`);
    window.addEventListener("phoebe:office-change-format", onChangeFormat);
    window.addEventListener("phoebe:office-listen", onListen);
    return () => {
      window.removeEventListener("phoebe:office-change-format", onChangeFormat);
      window.removeEventListener("phoebe:office-listen", onListen);
    };
  }, [setLocation]);
  return null;
}

// PilotGate — the simplified public "pilot" shell. Modeled on ParishGate.
// When a session is in pilot mode (see usePilotMode: pilot is the default for
// everyone EXCEPT community admins + beta testers, gated by PHOEBE_PILOT_ENABLED
// / the phoebe:pilot-preview override), we keep them within a small allowlist
// of surfaces and bounce everything else (community, events, people, letters,
// messages) to the pilot home. No-op entirely when pilot isn't active.
const PILOT_ALLOWED_EXACT = new Set<string>([
  "/", "/pilot/home", "/pilot/build",
  "/prayer-list", "/pray-request/new", "/intentions",
  "/menu", "/menu/practices", "/menu/pray", "/menu/reflections", "/menu/newsletters", "/menu/bcp",
  "/contemplation", "/contemplation-log", "/cobreathe", "/offices", "/vts-reading",
  "/prayer-chooser", "/settings", "/signin", "/login", "/onboarding",
  "/pray",
  "/creation-devotion", "/creation-prayers",
  "/about", "/about-deck", "/overview-deck", "/privacy", "/terms", "/invite", "/invite/share", "/flyer",
]);
// Podcasts is an intended pilot feature — allow its show/publisher/episode
// subpaths, not just the index. Same for /cobreathe (intro → breath).
// "/podcast" (singular) covers the office read-aloud routes — /podcast/morning-office
// and /podcast/evening-office — which "/podcasts" does NOT prefix-match. The
// guest allowlist already lists them; the pilot one never did, so the office
// browser's "Listen to the office" bounced pilot users to the pilot home.
const PILOT_ALLOWED_PREFIX = ["/bcp", "/prayer-mode", "/p/", "/settings/", "/podcast", "/cobreathe"];

function PilotGate({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { isPilot, isLoading } = usePilotMode();

  useEffect(() => {
    if (isLoading || !isPilot) return;
    // The full dashboard is never shown to pilot users — send them to the
    // calm pilot home instead.
    if (location === "/dashboard") { setLocation("/pilot/home"); return; }
    const allowed =
      PILOT_ALLOWED_EXACT.has(location) ||
      PILOT_ALLOWED_PREFIX.some((p) => location.startsWith(p));
    if (!allowed) setLocation("/pilot/home");
  }, [location, isPilot, isLoading, setLocation]);

  return <>{children}</>;
}

// GuestGate — the PUBLIC no-login version's route allowlist (PilotGate's
// pattern; see memory "project_public_no_login"). While a session is in guest
// mode (useGuestMode: flag on + signed out, or signed in without beta/
// community-admin), only the personal prayer surfaces are reachable — home,
// Daily progress, the customizer, the BCP offices (+ prayer-mode for the
// office's closing slides; the intercession handoff is dead in guest mode),
// Psalms, Contemplation, Co-Breathe, Listen to Scripture, the reflections
// reader, menu/settings/legal, and the quiet /signin. Everything else
// (communities, people/fellows, events, feeds, letters, messages, prayer
// lists, moments, listening) bounces to the guest home. "/" stays allowed so
// welcome-public can seed + forward; "/onboarding" stays allowed because the
// dashboard bounces not-yet-onboarded signed-in users there (blocking it
// would loop). No-op entirely when guest mode isn't active.
const GUEST_ALLOWED_EXACT = new Set<string>([
  "/", "/dashboard", "/daily-progress",
  "/menu", "/menu/bcp", "/menu/practices", "/menu/learn", "/menu/reflections", "/menu/newsletters", "/menu/resources", "/menu/podcasts", "/menu/sermons",
  // The newcomer's "Pray" card opens this, and a newcomer is a guest by
  // definition — the first version of this line went into the PILOT list by
  // mistake and the card bounced straight back to the home.
  "/menu/pray",
  "/this-sunday",
  /**
   * GROUPS THAT KEEP SCORE — /groups and /groups/:id (the prefix below). A
   * friend who joined through a private link has only a device user, and the
   * board they were just sent to must open. Each page checks the SERVER for
   * membership, so opening the route admits nobody who isn't in the group.
   */
  "/groups",
  "/offline",
  // Practices that need no account to pray — the Examen and the Simple Guided
  // Prayer (PACT) sit alongside /contemplation and /cobreathe here. Signing in
  // only adds the server-side session log.
  // /visio belongs here too: it needs no account (the artwork and the passage
  // are public, and completion is a local flag plus an optional session log),
  // and this gate is not guests-only — useGuestMode is true for any signed-in
  // non-beta account, so leaving it out bounced the practice to the dashboard
  // for nearly everyone who could see the card.
  // /spirituals is the same case as /visio: the song and its text are public,
  // the day's appointment is a local lookup, and completion is a local record —
  // so it needs no account, and leaving it out of this set would bounce the
  // practice to the dashboard for every signed-in non-beta account.
  "/psalms", "/contemplation", "/contemplation-log", "/examen", "/guided-prayer", "/rosary", "/visio", "/icon-prayer", "/spirituals", "/reflect/fdd", "/customize",
  // The Morning/Evening Prayer + Compline picker — reached from the new
  // "Daily Offices" row in Practices (a guest-visible menu), so the target
  // must be guest-allowed too or the tap just bounces back to the dashboard.
  "/offices",
  // Every one of these is reachable from a home card or menu row the light
  // tier already SEES, so bouncing the tap to the dashboard was a dead end.
  // (This gate is not guests-only: useGuestMode is true for any signed-in
  // non-beta, non-community-admin account, so the bounce hit ordinary users.)
  // All personal practices — a reflection reader, a listening session, and
  // three tap-to-log surfaces — with no social surface between them.
  "/reflect/cac", "/reflect/payg", "/reflect/lectio", "/listening", "/hymns", "/hildegard", "/mary-lous-mass", "/taize-songs", "/spirituals-album", "/saints", "/lectio", "/walk-log", "/reading-log", "/podcast-log",
  /**
   * THE DEAN'S COMMENTARY'S OWN READER. Owner: "THE VTS NEWSLETTER IS STILL
   * ADMIN GATED … EVEN THOUGH IT SHOWS UP IN THE ROUTINE, it cant be viewed
   * once its opened."
   *
   * That is this list, and the reason it read as an ADMIN gate is the note
   * above: `useGuestMode` is true for any signed-in account that is not beta
   * or a community admin. So the card appeared in the rhythm for everyone —
   * the entitlement was opened up deliberately — and tapping it bounced every
   * ordinary reader straight back to the dashboard. Only an admin could
   * actually read it, which is exactly what he saw.
   *
   * /novena is here for the same reason: its card is on the home and its
   * route was never allow-listed either.
   */
  "/vts-reading", "/novena",
  // The widget how-to: the menu offers it to a phone with none placed, and a
  // guest (every device user) is who that is.
  "/add-widget",
  // The branching questionnaire that ENDS in a rule — reached from inside the
  // already-allowlisted /rule-of-life flow, so excluding it broke that flow
  // partway through.
  "/find-your-rhythm", "/routine-interview", "/routine-audit", "/routine-history",
  "/journey", "/centering-prayer", "/bcp-videos", "/taize-prayer", "/way-of-love-course", "/way-of-love-lesson", "/learn",
  "/begin-prayer", "/prayer-chooser",
  // Media the guest's OWN office routes to: the listen-medium office podcasts
  // (begin-prayer's flow=daily hand-off) and the watch-medium pages (the
  // office + devotion viewers hand off to these) — audio/video INSIDE the
  // offices, which the public spec keeps.
  "/podcast/morning-office", "/podcast/evening-office", "/podcast/compline",
  "/devotion/watch", "/ncmp/watch",
  // A hymn (or any link) played through YouTube inside Phoebe — /hymns is
  // open to guests, so the page it plays on must be too.
  "/video",
  // Reference content the guest Resources menu links to.
  "/building-faith",
  "/signin", "/login", "/onboarding",
  // Password recovery is BY DEFINITION a signed-out act. These were missing,
  // so a person who had signed out and tapped "Forgot password" was bounced
  // to the dashboard before the page could render (found 2026-09-09).
  "/forgot-password", "/reset-password",
  "/about", "/about-deck", "/overview-deck", "/privacy", "/terms",
  // The invite landing page — a first-time visitor tapping a shared link has
  // no session yet, which useGuestMode treats as a guest; without this the
  // gate bounced them to /dashboard before they ever saw the invite.
  "/invite", "/invite/share",
  // The parish flyer (pages/flyer): a leader who hasn't signed in can make one.
  "/flyer",
  /**
   * DOORS THAT WERE OPEN WHILE THE ROUTE WAS SHUT (swept 2026-09-19, after
   * the Way of Love turned out to be bouncing everyone).
   *
   * Two families. The first is pages an ORDINARY person is offered and could
   * not reach: Daily Progress' own "Print a weekly version", which every
   * visitor sees, and Pray the Breath, listed as available offline and
   * tappable from that page. The second is the rows a BETA TESTER or a
   * community admin is shown BECAUSE they are one — and this gate's older
   * comments claim it exempts them, which has not been true since guest mode
   * became `!inPilotGroup && !isSuperAdmin`: they are guests like everyone
   * else, so every one of those rows bounced them.
   *
   * Each page keeps its own gate — /home-beta and /news check isBeta for
   * themselves, and Admin Tools shows its admin-only sections on rawIsAdmin —
   * so opening the route admits nobody the page would not.
   */
  "/routine-print", "/pray-breath",
  "/admin/tools", "/daily-practice", "/home-beta", "/way-of-love", "/news",
]);
const GUEST_ALLOWED_PREFIX = [
  // A group's private invite link (/g/:token) and its board (/groups/:id). The
  // join page is public by design and gives a phone with no session a device
  // user of its own; an invite someone was HANDED must always open.
  "/g/", "/groups/",
  "/bcp", "/prayer-mode", "/cobreathe",
  /**
   * READING PLANS — a PREFIX, so one entry covers the day (/reading-plan),
   * the library (/reading-plans) and a plan's about page (/reading-plan/:id).
   * All three have to be reachable together: the card on the home opens the
   * day, and the day's "no plan in progress" state sends them to the library.
   * "/novena" above is an EXACT entry and so covers only the day — which is
   * the shape that made every library tap bounce, and is the bug this avoids
   * repeating (see project_page_level_signin_gates).
   */
  "/reading-plan",
  "/rule-of-life", "/settings", "/menu/reflections/", "/menu/newsletters/",
  /**
   * A MAILED PUBLICATION'S ISSUE. Its text is served without a session (the
   * parish gave it to us to put in front of Phoebe's readers, and this app has
   * readers with no account at all), so the page must not bounce them. Only
   * FOLLOWING one needs an account — that writes a row.
   */
  "/publication/",
  /**
   * Both are public pages of The Episcopal Church read inside Phoebe, and the
   * endpoints behind them answer without a session — so a guest who reaches
   * This Sunday or the Pray menu must not be bounced out of them.
   */
  "/prayers", "/public-witness",
  /**
   * THE STUDY WEEK (owner, 2026-12-10: "let typical users see the full week").
   * Its quizzes answer without a session and its progress is on the device.
   */
  "/study-week", "/study-read", "/study-quiz", "/saints-course",
  // …and the Brother Lawrence course (2026-12-19), the same kind: its
  // questions ship with the app and its progress is on the device.
  "/presence-course",
  /**
   * WHICH EPISCOPAL SAINT ARE YOU? (owner, 2026-12-17: "have it be something
   * where people can take without signing up if they just go to that page").
   * The quiz, and a shared result (/saint-quiz/r/:code, which this prefix also
   * covers) — a link someone was HANDED must open for anyone.
   */
  "/saint-quiz",
  /**
   * The link-preview pictures (pages/og-card): a headless browser opens these
   * with no session at all, and a guest bounce would screenshot the home.
   */
  "/og-card",
  /**
   * CAC'S COURSE PAGES (ship audit, 2026-09-14: "CAC grant holders outside
   * pilot groups get bounced").
   *
   * useGuestMode is true for any signed-in account that isn't beta or a
   * community admin, and the CAC library is granted to GROUPS — so an
   * ordinary member of a granted group saw the show rows on Courses and the
   * season cards on their home, and every tap bounced to the dashboard. The
   * pages gate themselves on that grant (useCacLibrary fails closed), so
   * opening the route admits nobody the page would not. CAC's own slugs only:
   * Round Table on Race stays off, as the owner took it off (2026-09-11).
   */
  "/cac-show/cac-", "/cac-course/cac-",
  /**
   * BISHOP CURRY'S WAY OF LOVE, whose seasons are courses of the same shape
   * but the Episcopal Church's, not CAC's — so the cac- prefixes above did not
   * cover it and every door (the Menu's Courses row, both season rows on
   * /menu/learn, the home's Continue card) bounced to the dashboard for
   * everyone who is not a pilot or a super admin (2026-09-19). The pages gate
   * CAC content on their own grant, and this show is not CAC, so the route
   * admits nobody the page would not.
   */
  "/cac-show/way-of-love-curry", "/cac-course/way-of-love-curry-",
  // The Interior Castle, read aloud — same reasoning as Curry's show above:
  // not CAC, so the page gates nobody, and it is offered on the Learn tab to
  // everyone. Without these two prefixes a guest tapping the row lands back
  // on the dashboard.
  "/cac-show/interior-castle", "/cac-course/interior-castle-",
  // Saints index + detail pages (guest Resources → Saints).
  "/saints",
  /**
   * A SHOW'S OWN PAGE — reached from the Menu's Sermons list (2026-09-19),
   * which every visitor can open. The page already declares itself public
   * ("No sign-in bounce: the show route is public") and gates its account
   * parts — the listen list and the listened marks — on a user of their own,
   * so opening the route admits nobody the page would not. Without this a
   * guest tapping a church was bounced to the dashboard.
   */
  "/podcasts/show/",
  // Prescribed-routine / preset-rule invite links (/routine/:token) — "join a
  // rule via link" must work for the public no-login app too. The anonymous
  // device user has a real session, so accepting applies server-side like any
  // account; a truly session-less visitor still sees the landing and the
  // accept simply asks them to try again after the app provisions one.
  "/routine/",
  // A leader's page (/with/:slug) — the five-question routine form, open to anyone.
  "/with/",
  // Single-practice invite links (/practice/:key) — shareable the same way.
  "/practice/",
  // Printable parish/community invite SIGN (/sign/:token) — a leader prints the
  // QR poster; it shows the community name + the routine QR, all public info.
  "/sign/",
  // Community invite links (/communities/join/:slug/:token) — the page has its
  // own signup/sign-in flow for signed-out visitors, which the guest gate was
  // bouncing to the dashboard before it could render. An invite link someone
  // was HANDED must always open.
  "/communities/join/",
];

// The customizer routes (rule of life / pilot build / the questionnaire) that
// CREATE or CHANGE a person's rule. On the web these require an account —
// browser storage is ephemeral, so a rule built by a logged-out visitor can't
// be made durable. iOS is exempt (its anonymous device user is server-backed,
// and the register in-place upgrade preserves the rule if they later sign up).
const WEB_CUSTOMIZER_ROUTES = new Set<string>([
  "/rule-of-life", "/pilot/build", "/find-your-rhythm", "/routine-interview", "/routine-history",
  // The office "Customize" pill (/bcp/daily-office/settings) also shapes the
  // rule — which office form, medium, reflection, minutes — so it's gated too.
  "/bcp/daily-office/settings",
]);

/**
 * COMMUNITY OFF (owner, 2026-09-11: "turn off community features including
 * prayer list for all users"). While lib/communityFlag says so, every
 * community route — prayer list, prayer requests, communities, events,
 * gatherings, feeds, group reflections, people — goes home. The menu, the
 * drawer and the home card already hide their doors; this closes the ones a
 * bookmark, a push or an old link could still open.
 */
function CommunityGate({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const blocked = !COMMUNITY_FEATURES_ENABLED
    && COMMUNITY_ROUTE_PREFIXES.some((p) => location === p || location.startsWith(p.endsWith("/") ? p : p + "/") || location.startsWith(p + "?"));
  useEffect(() => {
    // Straight to the home, REPLACING this entry. "/" pushes /dashboard for a
    // signed-in person, so Back returned to "/" and bounced forever (audit,
    // 2026-09-14).
    if (blocked) setLocation("/dashboard", { replace: true });
  }, [blocked, location, setLocation]);
  // …and never mount the community page on the way out. Rendered, an invite
  // link opened a second time joined the community in its own effect before
  // this redirect ran (audit, 2026-09-14).
  return blocked ? null : <>{children}</>;
}

function GuestGate({ children }: { children: ReactNode }) {
  const [location, setLocation] = useLocation();
  const { isGuest, isLoading } = useGuestMode();
  const { user, isLoading: authLoading, settled: authSettled } = useAuthForGate();

  useEffect(() => {
    if (isLoading || !isGuest) return;
    // A NULL user reads as "guest", and fetchMe returns null for a transient
    // failure as readily as for a real logout — so without this a blip in
    // /auth/me bounced a signed-in person out of wherever they were going
    // ("sometimes when we go to the menu and click something it goes just to
    // the home screen and then i go again it goes through"). Once we have seen
    // this person signed in, a later absence is a blip, not an answer.
    if (!user && hasEverAuthenticated()) return;
    // …and never redirect off a PERSISTED answer: on a cold boot the cached
    // /auth/me hydrates as settled, so this would fire before the network had
    // said anything at all.
    if (!authSettled) return;
    const allowed =
      GUEST_ALLOWED_EXACT.has(location) ||
      GUEST_ALLOWED_PREFIX.some((p) => location.startsWith(p));
    if (!allowed) setLocation("/dashboard");
  }, [location, isGuest, isLoading, user, authSettled, setLocation]);

  // A logged-out / anonymous visitor who opens the FULL customizer (Shape your
  // rhythm / pilot build / questionnaire / office settings) gets the SIMPLE
  // 4-dropdown customizer FIRST (owner, 2026-07-08) — not a login wall. From
  // /customize, its own "Customize more fully" link is what leads to sign-in
  // (it points at /signin?redirect=/pilot/build directly, so this gate can't
  // loop it back here). Gate on isDeviceLocalGuest (logged-out OR the
  // anonymous device user) — NOT useGuestMode — so a signed-in "light" user,
  // who has a real durable account, reaches the full customizer directly.
  useEffect(() => {
    if (authLoading) return;
    // Same blip, same rule — see the gate above. This one sent a signed-in
    // person to the simple customizer instead of the builder they asked for.
    if (!user && hasEverAuthenticated()) return;
    if (!authSettled) return;
    if (!isDeviceLocalGuest(user)) return;
    // The FIRST-OPEN questions are the one customizer route a device with no
    // rhythm may open: the standard routine they would otherwise be handed is
    // device-local too, so nothing about this is less durable than that.
    if (location === "/find-your-rhythm" && firstRunPending()) return;
    if (WEB_CUSTOMIZER_ROUTES.has(location)) {
      setLocation("/customize", { replace: true });
    }
  }, [location, authLoading, user, authSettled, setLocation]);

  return <>{children}</>;
}

// Quiet full-screen fallback shown while a lazy-loaded route chunk is
// fetched. On iOS the chunks are bundled (capacitor://localhost), so
// this flashes only for a frame or two; on web it covers the network
// fetch of the split chunk. Matches the app's dark background so it
// reads as "still loading" rather than a white flash.
/**
 * WHAT YOU LOOK AT WHILE A ROUTE'S CHUNK LOADS.
 *
 * This was a bare dark rectangle with nothing in it — no photo, no spinner,
 * `aria-hidden`, empty. Owner, going into Evening Prayer offline: "it showed a
 * blank screen for 5 seconds before showing the splash then the first slide …
 * even if it shows the splash for 5 seconds the splash needs to come up
 * immediately … to let people know its loading."
 *
 * The office's own held-breath veil has carried a spinner and a versicle all
 * along; the gap was in FRONT of it, before the lazy chunk had even arrived to
 * render anything. So this now shows the same forest photo the app-open splash
 * uses and the same spinner the veil places, in the same position — which means
 * the handoff from this to the office's veil is a photo staying put and a
 * spinner staying put, not a second flash of something new.
 *
 * It stands in for EVERY lazy route, so it stays cheap: one bundled image
 * (already in the app-open path, so it is warm), no data, no query.
 */
function Router() {
  return (
    // Suspense boundary for the lazy-loaded route chunks (code-splitting,
    // frontend audit). Eager routes render immediately; lazy ones (the
    // heavy non-landing pages — prayer-mode, community-detail,
    // the decks, BCP readers, etc.) suspend to RouteFallback while their
    // chunk loads, keeping them out of the initial bundle.
    <Suspense fallback={<RouteFallback />}>
    <Switch>
      {/* Public first-open chooser: morning/evening office, climate
          prayer, or sign in. Onboarding (the email/password form) is
          mounted at /signin now — /onboarding kept as an alias so any
          older deep links still resolve. */}
      <Route path="/" component={WelcomePublicPage} />
      <Route path="/signin" component={Onboarding} />
      {/* /onboarding is the post-signup UserOnboarding slideshow,
          mounted below. Don't claim it here for the signin form —
          Wouter <Switch> is first-match-wins and a duplicate route
          here would shadow the real slideshow. */}
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/prayer-chooser">{() => <PrayerGate><PrayerChooserPage /></PrayerGate>}</Route>
      <Route path="/ncmp/watch" component={NcmpWatchPage} />
      <Route path="/video" component={VideoWatchPage} />
      <Route path="/devotion/watch" component={DevotionWatchPage} />
      <Route path="/podcast/morning-office" component={OfficePodcastPage} />
      <Route path="/podcast/evening-office" component={OfficePodcastPage} />
      <Route path="/podcast/compline" component={OfficePodcastPage} />
      {/* Beta: the follow-along office (glowing liturgy-part title + podcast bar) */}
      <Route path="/office/:side/pray-along" component={OfficePrayAlongPage} />
      <Route path="/menu" component={MenuPage} />
      <Route path="/menu/bcp" component={MenuBcpPage} />
      {/* The newcomer's "Pray" card (owner, 2026-09-28) — four ways to pray
          right now, rather than the whole directory. */}
      <Route path="/menu/pray" component={MenuPrayPage} />
      <Route path="/menu/practices" component={MenuPracticesPage} />
      <Route path="/menu/learn" component={MenuLearnPage} />
      {/* Newsletters — Daily/Weekly hub, then Subscriptions and All as home cards. /menu/reflections
          is the old name; it keeps routing here so nothing that linked to it
          404s. The per-source read page below is unchanged. */}
      <Route path="/this-sunday" component={ThisSundayPage} />
      <Route path="/groups" component={LeaguesPage} />
      <Route path="/groups/:id" component={LeagueDetailPage} />
      <Route path="/g/:token" component={LeagueJoinPage} />
      <Route path="/offline" component={OfflinePracticesPage} />
      {/* One issue of a publication that arrives by mail — the only reader
          Phoebe owns for a newsletter, because an emailed issue has no page
          anywhere else. The server builds this path itself (see
          lib/publicationIssues), so the shape is a contract between the two. */}
      <Route path="/publication/:slug/:id" component={PublicationIssuePage} />
      {/* The coming Sunday's Bible study, one part at a time (?part=word|study|
          invitation), and the week's prayers for the world — both are readers
          over The Episcopal Church's own pages, fetched and parsed server-side. */}
      <Route path="/prayers" component={PrayersPage} />
      <Route path="/public-witness" component={PrayersPage} />
      <Route path="/menu/newsletters" component={MenuNewslettersPage} />
      <Route path="/menu/newsletters/:group" component={MenuNewslettersPage} />
      <Route path="/menu/newsletters/:group/manage" component={MenuNewslettersPage} />
      <Route path="/menu/reflections" component={MenuNewslettersPage} />
      <Route path="/menu/reflections/:source" component={ReflectionReadPage} />
      <Route path="/menu/resources" component={MenuResourcesPage} />
      <Route path="/menu/podcasts" component={MenuPodcastsPage} />
      {/* Its name for a few hours on 2026-12-22, and before 2026-09-19. */}
      <Route path="/menu/sermons" component={MenuPodcastsPage} />
      <Route path="/office/forward" component={OfficeFmPage} />
      {/* The standalone Podcasts browse hub is removed — podcasts stay
          integrated where they belong (the office "Listen" audio, the Forward
          Day by Day card, the Scripture readings, the Jardín Morning Prayer
          podcast). The show/publisher routes below remain for those direct
          links; /show/:slug precedes /:publisher so "show" isn't captured as a
          publisher slug. */}
      <Route path="/reflect/fdd" component={FddSitPage} />
      <Route path="/reflect/cac" component={ReflectCacPage} />
      {/* Pray As You Go Daily — hands the day's session to the audio player. */}
      <Route path="/reflect/payg" component={ReflectPaygPage} />
      <Route path="/reflect/lectio" component={ReflectLectioPage} />
      <Route path="/podcasts/show/:slug" component={PodcastShowPage} />
      <Route path="/news" component={NewsPage} />
      <Route path="/building-faith" component={BuildingFaithPage} />
      <Route path="/podcasts/:publisher" component={PodcastPublisherPage} />
      <Route path="/dashboard"><Dashboard /></Route>
      <Route path="/pilot/home" component={PilotHomePage} />
      <Route path="/pilot/build" component={PilotBuildPage} />
      {/* Basic 4-dropdown customizer for logged-out / device-local sessions —
          deliberately NOT in WEB_CUSTOMIZER_ROUTES below (it writes device-
          local prefs directly, no account needed); "Customize more fully"
          hands off to /pilot/build, which IS gated to require signing in. */}
      <Route path="/customize" component={CustomizePage} />
      <Route path="/events" component={EventsPage} />
      {/* BETA: Way of Love. The DAILY half folded back into /dashboard (Turn
          streak + the existing office / Contemplation / reflection cards); the
          WEEKLY half lives on /this-week. The combined /home-beta home is
          retired (redirects to /dashboard), but its detail sub-screens
          (/home-beta/turn, /home-beta/:section) stay — the streak + weekly
          page link into them. /:section first so the param route isn't
          shadowed. */}
      <Route path="/this-week/review" component={WeeklyReviewPage} />
      <Route path="/this-week" component={WayOfLoveWeekPage} />
      <Route path="/way-of-love" component={WayOfLoveJourneyPage} />
      <Route path="/visio" component={VisioPage} />
      {/* An admin's weekly reflection, read in the app — see the page's own note
          on why this one does not link out like the other inbox sources. */}
      <Route path="/group-reflection/:id" component={GroupReflectionPage} />
      {/* /icon-prayer, NOT /icons: dist/public/icons/ is the PWA icon
          directory, and the static server 301s /icons → /icons/ before the
          router ever sees it. */}
      <Route path="/icon-prayer" component={IconsPage} />
      <Route path="/videos" component={VideosPage} />
      <Route path="/home-beta/:section" component={HomeBetaSectionPage} />
      <Route path="/home-beta">{() => <RedirectTo to="/dashboard" />}</Route>
      <Route path="/gatherings" component={GatheringsPage} />
      <Route path="/tradition/new" component={TraditionNew} />
      <Route path="/moment/new">{() => <PrayerGate><MomentNew /></PrayerGate>}</Route>
      <Route path="/m/:userToken" component={MomentRedirect} />
      <Route path="/moment/:momentToken/:userToken"><PrayerGate><MomentPostPage /></PrayerGate></Route>
      <Route path="/moments/:id" component={MomentDetail} />
      <Route path="/practices" component={MomentsDashboard} />
      {/* Meditating on Negro Spirituals — the day appoints a song, and
          "Choose another" opens the whole collection. */}
      <Route path="/spirituals" component={SpiritualsPage} />
      <Route path="/morning-prayer/:momentId/:token" component={MorningPrayerPage} />
      <Route path="/ritual/:id" component={RitualDetail} />
      <Route path="/routine/:token" component={RoutineInvitePage} />
      <Route path="/sign/:token" component={SignPage} />
      {/* "Start a season" is REMOVED entirely (owner) — the /season/:token
          page, its route, and CommunitySeasonCard are gone. */}
      {/* Letters & Messages removed (owner) — the correspondence/letter-writing
          and 1:1 messaging features are no longer part of the experience. */}
      <Route path="/weekly" component={WeeklyRoutinesPage} />
      <Route path="/contemplation-setup" component={ContemplationSetupPage} />
      <Route path="/people/:email/report" component={ReportUserPage} />
      <Route path="/admin/reports" component={ReportsAdminPage} />
      <Route path="/admin/tools" component={AdminToolsPage} />
      <Route path="/admin/study-week" component={AdminStudyWeekPage} />
      <Route path="/study-week" component={AdminStudyWeekPage} />
      <Route path="/study-read" component={StudyReadPage} />
      <Route path="/study-quiz" component={StudyQuizPage} />
      <Route path="/saint-quiz" component={SaintQuizPage} />
      <Route path="/saint-quiz/r/:code" component={SaintQuizPage} />
      <Route path="/saint-quiz/card/:code" component={SaintQuizCardPage} />
      {/* Link-preview pictures, drawn by the app itself — see pages/og-card. */}
      <Route path="/og-card/:kind" component={OgCardPage} />
      <Route path="/saints-course" component={SaintsCoursePage} />
      <Route path="/presence-course" component={PresenceCoursePage} />
      <Route path="/admin/art-library" component={AdminArtLibraryPage} />
      <Route path="/admin/audio-library" component={AdminAudioLibraryPage} />
      {/* The Visio year, one row per week — super-admin only, gated in the page. */}
      <Route path="/admin/visio-calendar" component={AdminVisioCalendarPage} />
      {/* Slave Songs of the United States (1867) — super-admin only, gated in the page. */}
      <Route path="/admin/spirituals" component={AdminSpiritualsPage} />
      <Route path="/admin/ministries" component={AdminMinistriesPage} />
      <Route path="/admin/breath-places" component={AdminBreathPlacesPage} />
      {/* The starter rhythms + the default one, as data (owner). */}
      <Route path="/admin/presets" component={AdminPresetsPage} />
      {/* Where a reading plan is actually written. NOT behind
          READING_PLANS_ENABLED: a plan has to be writable before the feature
          is visible, the same way /admin/visio-calendar works ahead of the
          schedule it fills. Super-admin gated on the SERVER. */}
      <Route path="/admin/plans" component={AdminPlansPage} />
      <Route path="/admin/saint-quiz" component={AdminSaintQuizPage} />
      {/* Leader pages are hidden for now - see lib/leaderFlag. */}
      <Route path="/admin/leaders/:id" component={LEADER_PAGES_ENABLED ? AdminLeaderIntakePage : LeaderPagesHidden} />
      <Route path="/admin/leaders" component={LEADER_PAGES_ENABLED ? AdminLeadersPage : LeaderPagesHidden} />
      <Route path="/with/:slug" component={LEADER_PAGES_ENABLED ? LeaderPage : LeaderPagesHidden} />
      <Route path="/admin/weeklies" component={AdminWeekliesPage} />
      <Route path="/admin/cac-library" component={AdminCacLibraryPage} />
      {/* App Metrics is web-only (owner, 2026-09-26: "make it so that I
          cannot see the admin stats on my ios … and its only on web"). The
          Admin Tools row is hidden in the app; this is the other half, so a
          bookmark, a pasted link or a stale history entry can't reach it
          there either. It sends you back to the tools rather than the
          dashboard: you were somewhere deliberate, and that is the nearest
          place you meant to be. */}
      <Route path="/admin/users">
        {() => (isNativeShell() ? <RedirectTo to="/admin/tools" /> : <AdminUserMetricsPage />)}
      </Route>
      <Route path="/my-prayer-feeds" component={MyPrayerFeedsPage} />
      <Route path="/admin/newsletter" component={AdminNewsletterPage} />
      <Route path="/admin/announcements" component={AdminAnnouncementsPage} />
      <Route path="/prayer-list">{() => <PrayerGate><PrayerListPage /></PrayerGate>}</Route>
      <Route path="/my-prayer-requests" component={MyPrayerRequestsPage} />
      <Route path="/prayer-mode">{() => <PrayerGate><PrayerModePage /></PrayerGate>}</Route>
      <Route path="/begin-prayer" component={BeginPrayerPage} />
      <Route path="/prayer-start">{() => <PrayerGate><PrayerStartPage /></PrayerGate>}</Route>
      <Route path="/prayer-requests/:id"><PrayerGate><PrayerRequestDetailPage /></PrayerGate></Route>
      <Route path="/pray-request/new">{() => <PrayerGate><PrayerRequestNew /></PrayerGate>}</Route>
      <Route path="/settings" component={SettingsPage} />
      <Route path="/daily-practice" component={DailyPracticePage} />
      <Route path="/daily-progress" component={DailyProgressPage} />
      <Route path="/routine-print" component={RoutinePrintPage} />
      {/* /rule-of-life/:id must sit above /rule-of-life so the id param isn't lost */}
      <Route path="/practice/:key" component={PracticeInvitePage} />
      <Route path="/rule-of-life/:id" component={RuleOfLifeViewPage} />
      <Route path="/rule-of-life" component={RuleOfLifePage} />
      {/* /customize-home/add must sit above /customize-home so it matches first */}
      <Route path="/customize-home/add" component={CustomizeHomeAddPage} />
      <Route path="/customize-home" component={CustomizeHomePage} />
      {/* /invite/share (sender side) must sit above /invite (recipient side). */}
      <Route path="/invite/share" component={InviteSharePage} />
      <Route path="/invite" component={InvitePage} />
      <Route path="/flyer" component={FlyerPage} />
      <Route path="/about" component={AboutPage} />
      <Route path="/privacy" component={PrivacyPage} />
      <Route path="/terms" component={TermsPage} />
      <Route path="/invitations" component={InvitationsPage} />
      {/* Owner: the Daily Prayer chooser (the /bcp/daily-office landing, with
          Time of day · Practice · How) "should be the only page where you
          would choose the daily prayer — not the one with the list."
          /offices was a second, parallel picker of the same thing: four cards,
          one per office. Two surfaces answering one question drift, and this
          one had no way to express "the full office OR the short devotion"
          without doubling its card count again. Redirected rather than
          deleted, so an existing bookmark or a link in an old push still
          arrives somewhere correct. */}
      <Route path="/offices">{() => <RedirectTo to="/bcp/daily-office" />}</Route>
      <Route path="/examen" component={ExamenPage} />
      <Route path="/vts-reading" component={VtsReadingPage} />
      <Route path="/guided-prayer" component={GuidedPrayerPage} />
      {/* Admin-only for now — the page gates itself as well, so typing the
          route lands on the dashboard rather than the deck. */}
      <Route path="/rosary" component={RosaryPage} />
      <Route path="/novena" component={NovenaPage} />
      <Route path="/novena/:id" component={NovenaDetailPage} />
      <Route path="/novena-library" component={NovenaLibraryPage} />
      {/* Reading plans — the same advance-on-completion machinery as novenas
          (one set of server tables, see routes/plans.ts), rendered as an
          Imprint-style deck instead of one page. Off behind
          READING_PLANS_ENABLED until a plan is written and published; each
          page bounces to the dashboard while it is off. */}
      <Route path="/reading-plan" component={ReadingPlanPage} />
      <Route path="/reading-plan/:id" component={ReadingPlanDetailPage} />
      <Route path="/reading-plans" component={ReadingPlansPage} />
      <Route path="/add-widget" component={AddWidgetPage} />
      <Route path="/contemplation" component={ContemplationPage} />
      <Route path="/contemplation-log" component={ContemplationLogPage} />
      <Route path="/psalms" component={PsalmsPage} />
      <Route path="/cobreathe/about" component={CobreatheAboutPage} />
      <Route path="/cobreathe" component={CobreathePage} />
      {/* BETA "Pray the breath" — Co-Breathe with the user's prayer requests as
          the rotating text in the top half, instead of photos. */}
      <Route path="/pray-breath" component={PrayBreathPage} />
      {/* THE OLD SAINTS BROWSER IS RETIRED (owner, 2026-09-18: "That Saint
          browser is out of date. I don't want anything to do with that
          anymore... It should be opening the practice of the life of the
          hagiography, not that Saint browser that has just AI generated
          information").

          It used to hold /saints, ahead of the Hagiographies PRACTICE
          (pages/saints) further down — so the first match won and every door
          to the practice (the Practices row, the home's saints ticker at
          /saints?d=M-D, the newsletters hub) opened the browser instead. A fix
          moving it to /saints/all was written but never committed; only the
          Resources link to /saints/all reached origin, pointing at a route that
          did not exist there.

          Now the browser has no route at all. /saints is the practice, and
          /saints/all is kept only as a redirect to it, so an old bookmark or a
          stale bundle's Resources link lands on the new flow rather than on
          nothing. pages/Saints/SaintsIndex.tsx stays on disk, unreachable, so it
          can be restored from history if that is ever wanted. */}
      <Route path="/saints/all">{() => <RedirectTo to="/saints" />}</Route>
      <Route path="/intentions">{() => <AccountRequiredGate><IntentionsPage /></AccountRequiredGate>}</Route>
      <Route path="/listening" component={ListeningPage} />
      <Route path="/hymns" component={HymnsPage} />
      <Route path="/hildegard" component={HildegardPage} />
      <Route path="/mary-lous-mass" component={MaryLousMassPage} />
      <Route path="/taize-songs" component={TaizeSongsPage} />
      <Route path="/spirituals-album" component={SpiritualsAlbumPage} />
      <Route path="/saints" component={SaintsPage} />
      <Route path="/lectio" component={LectioPage} />
      <Route path="/reading-log" component={ReadingLogPage} />
      <Route path="/podcast-log" component={PodcastLogPage} />
      <Route path="/walk-log" component={WalkLogPage} />
      <Route path="/find-your-rhythm" component={FindYourRhythmPage} />
      <Route path="/routine-interview" component={RoutineInterviewPage} />
      <Route path="/routine-audit" component={RoutineAuditPage} />
      <Route path="/routine-history" component={RoutineHistoryPage} />
      <Route path="/spotify-callback" component={SpotifyCallbackPage} />
      <Route path="/bcp" component={BcpPage} />
      <Route path="/bcp/intercessions" component={PrayersPage} />
      {/* Office-only Settings — focused subset of /settings that
          only carries the office-relevant prefs (daily reminder,
          Confession of Sin, closing pills, Gratitude slide).
          Reached from the Settings pill on the Daily Offices chooser.
          MUST come BEFORE /bcp/daily-office so wouter's first-match
          Switch doesn't swallow it as the picker route. */}
      <Route path="/bcp/daily-office/settings" component={OfficeSettingsPage} />
      <Route path="/bcp/daily-office" component={BcpDailyOfficePage} />
      <Route path="/bcp/daily-devotions" component={BcpDailyDevotionPage} />
      <Route path="/creation-devotion" component={CreationDevotionPage} />
      <Route path="/creation-prayers" component={CreationPrayersPage} />
      <Route path="/bcp/psalter" component={BcpPsalterPage} />
      <Route path="/bcp/collects" component={BcpCollectsPage} />
      {/* /pray — public, no login. Choose the Daily Office or Daily
          Devotion, pray the time-appropriate liturgy, then a sign-up
          invitation. The office/devotion APIs are already public. */}
      <Route path="/pray" component={PublicPrayerPage} />
      {/* Public Prayer Request share — /p/:token. Anyone with the
          link can read the request + tap Amen; the page shepherds
          them through sign-up afterwards so they become Fellows
          with the owner. Lives outside any tier gate (no auth
          required to render). */}
      <Route path="/p/:token" component={PublicPrayerRequestPage} />
      {/* /feed/:slug — public, no-login landing for a single prayer feed.
          Logged-in users are redirected by the page to /prayer-feeds/:slug. */}
      <Route path="/feed/:slug" component={PublicFeedPage} />
      <Route path="/communities" component={CommunitiesPage} />
      <Route path="/communities/browse" component={CommunitiesBrowsePage} />
      <Route path="/communities/new" component={CommunityNewPage} />
      <Route path="/communities/join/:slug/:token" component={CommunityJoinPage} />
      {/* The old post-signup "Find a community" picker is retired — a fresh
          signup (from the home screen or after praying the office) lands on the
          home, not a community-finder. The page is kept out of the flow by
          redirecting any residual link to /welcome straight to the dashboard. */}
      <Route path="/welcome">{() => <RedirectTo to="/dashboard" />}</Route>
      <Route path="/communities/:slug/requests" component={CommunityRequestsPage} />
      {/* Where a leader writes the weekly reflection, posts a link, and finds
          the group's inbound newsletter address. */}
      <Route path="/communities/:slug/posts" component={CommunityPostsPage} />
      {/* The parish prayer list — submitted by anyone, published by a leader. */}
      <Route path="/communities/:slug/prayer-list" component={CommunityPrayerListPage} />
      {/* Leaders set the community's shared RULE OF LIFE (adoptable in one tap). */}
      <Route path="/communities/:slug/rule-of-life/set" component={CommunityRuleSetPage} />
      {/* NOT YET PUBLIC (WEEKLY_PLAN_ENABLED) — both pages redirect away while
          the flag is off; no menu/UI exposes these routes yet. */}
      <Route path="/communities/:slug/weekly-plan" component={CommunityWeeklyPlanPage} />
      <Route path="/communities/:slug/weekly-plan/edit" component={CommunityWeeklyPlanEditPage} />
      <Route path="/communities/:slug/weekly-plan/read/:itemId" component={CommunityWeeklyPlanReadPage} />
      <Route path="/communities/:slug/weekly-plan/deck/:itemId" component={CommunityWeeklyPlanDeckPage} />
      <Route path="/communities/:slug/prescribe" component={PrescribeRoutinePage} />
      {/* App-wide PRESET rule (no community) — the create POST requires a
          super admin, so the page is safe to route for anyone. */}
      <Route path="/prescribe" component={PrescribeRoutinePage} />
      <Route path="/communities/:slug/settings" component={CommunitySettingsPage} />
      <Route path="/communities/:slug/share-prayer" component={SharePrayerPage} />
      <Route path="/communities/:slug/ask" component={CommunityAskPage} />
      <Route path="/communities/:slug" component={CommunityDetailPage} />
      <Route path="/beta" component={BetaAdminPage} />
      <Route path="/beta/claim" component={BetaClaimPage} />
      <Route path="/learn" component={LearnPage} />
      <Route path="/journey" component={SpiritualJourneyPage} />
      <Route path="/centering-prayer" component={CenteringPrayerCoursePage} />
      <Route path="/bcp-videos" component={BcpVideosPage} />
      <Route path="/taize-prayer" component={TaizePrayerStreamPage} />
      <Route path="/way-of-love-course" component={WayOfLoveCoursePage} />
      <Route path="/way-of-love-lesson" component={WayOfLoveLessonPage} />
      {/* The psalm quiz was withdrawn 2026-12-17; an old link or an installed
          app that still points here lands on the home. */}
      <Route path="/psalms-game">{() => <RedirectTo to="/dashboard" />}</Route>
      <Route path="/cac-home" component={CacHomePage} />
      <Route path="/cac-courses" component={CacCoursesPage} />
      <Route path="/cac-show/:slug" component={CacShowPage} />
      <Route path="/cac-course/:id" component={CacCoursePage} />
      <Route path="/onboarding" component={UserOnboarding} />
      <Route path="/church-deck" component={ChurchDeck} />
      <Route path="/vision-deck" component={VisionDeck} />
      <Route path="/formation-deck" component={FormationDeck} />
      <Route path="/learn/features" component={FeaturesDeck} />
      <Route path="/about-deck" component={AboutDeck} />
      <Route path="/overview-deck" component={OverviewDeck} />
      <Route path="/prayer-feeds/:slug/manage" component={PrayerFeedManagePage} />
      <Route path="/prayer-feeds" component={PrayerFeedsBrowsePage} />
      <Route path="/prayer-feeds/:slug" component={PrayerFeedDetailPage} />
      {/* Climate-as-feed redirects. The dedicated Climate routes are
          gone; admins manage daily intentions via the generic prayer-
          feed manage page, subscribers visit the generic feed detail
          page, and the parish-detection surface (only ever shown to
          climate-only signups) lands on settings. */}
      <Route path="/climate/admin">{() => <RedirectTo to="/prayer-feeds/phoebe-climate/manage" />}</Route>
      <Route path="/climate/parish">{() => <RedirectTo to="/settings" />}</Route>
      <Route path="/climate">{() => <RedirectTo to="/prayer-feeds/phoebe-climate" />}</Route>
      <Route component={NotFound} />
    </Switch>
    </Suspense>
  );
}

// On iOS the WebView keeps yesterday's React state when the user re-opens
// the app the next morning — react-query has no `refetchOnWindowFocus`
// (we disabled it for Wi-Fi flakiness) and Capacitor doesn't auto-reload.
// Result: the dashboard renders stale data — e.g. the prayer-list card
// still says "Pray again" from yesterday's completion. Tracking the
// calendar day on visibility change lets us invalidate everything once
// per day boundary while leaving same-day re-entries alone.
function DayBoundaryRefresh() {
  useEffect(() => {
    let lastDay = new Date().toDateString();
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const today = new Date().toDateString();
      if (today !== lastDay) {
        lastDay = today;
        queryClient.invalidateQueries();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);
  return null;
}

// Surfaces markPracticeDoneToday's sync failures (lib/practiceCompletion.ts)
// as a toast. That write is the ENTIRE cross-device mechanism for practices
// like Contemplative Walk / Audio Divina — logging it on one device flips a
// LOCAL flag instantly regardless of whether the server write succeeds, so
// a dropped network call was previously invisible: the logging device still
// showed "done," and only another device checking later would ever reveal
// anything was wrong, with no way to connect that back to a specific failed
// action. A toast right when it happens is the only way this becomes
// something the user can act on (retry) rather than a confusing mismatch
// discovered on a different screen, possibly minutes or devices away.
function PracticeSyncFailedToast() {
  useEffect(() => {
    const onFailed = () => {
      toast({
        title: "Couldn't save that",
        description: "This didn't sync — check your connection and try again.",
        variant: "destructive",
      });
    };
    window.addEventListener(PRACTICE_SYNC_FAILED_EVENT, onFailed);
    return () => window.removeEventListener(PRACTICE_SYNC_FAILED_EVENT, onFailed);
  }, []);
  return null;
}

// Refresh react-query caches every time the iOS app returns to the
// foreground — the native shell dispatches `phoebe:appactive` from
// Capacitor's appStateChange. Without this, an app that sat in the
// background overnight (or for a few minutes during a conversation)
// re-paints its last frame with stale data: yesterday's "you've
// already prayed" state, an unreceived comment, a closed letter that
// still shows as open. Throttled to once every 5s so a quick app-
// switch dance doesn't fire a refetch storm.
function ForegroundRefresh() {
  useEffect(() => {
    let lastInvalidate = 0;
    // Time the WebView last went hidden (app backgrounded, or the in-app
    // browser/SFSafari covered it). We only refresh after a meaningful gap.
    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
    };
    const onActive = () => {
      const now = Date.now();
      const awayMs = hiddenAt ? now - hiddenAt : 0;
      hiddenAt = 0;
      // ALWAYS refetch practice-completion, regardless of how long the app
      // was away — this is the one query that has to be fresh on EVERY
      // resume, because it's the entire mechanism for "I logged something
      // on another device, does this one see it yet." Cheap: one small
      // query, not the big fan-out below. Without this, doing exactly what
      // anyone would naturally do to check cross-device sync — log
      // something on web, switch to the phone within under a minute — hit
      // the 60s gate below and got stale cached data back regardless of
      // whether the write succeeded; staleTime alone doesn't self-trigger a
      // refetch; it only affects whether an already-occurring trigger is
      // honored, so under the gate nothing ever re-asked the server.
      void queryClient.invalidateQueries({ queryKey: ["/api/practice-completion"] });
      // Only re-fire the (large) dashboard fan-out after a real time away —
      // a quick app-switch or returning from the in-app browser shouldn't
      // invalidate the whole cache. The 30s query staleTime already covers
      // short gaps for everything ELSE; we only force-invalidate the rest
      // after ~60s backgrounded.
      if (awayMs < 60_000) return;
      if (now - lastInvalidate < 5000) return;
      lastInvalidate = now;
      queryClient.invalidateQueries();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("phoebe:appactive", onActive);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("phoebe:appactive", onActive);
    };
  }, []);
  return null;
}

// Android hardware Back button. Without a handler the first Back press exits the
// app from anywhere. Route Back through the WebView history so it navigates
// within Phoebe; from a root screen, minimise (background) rather than kill the
// app so timers/audio/state survive — like the iOS home gesture. No-op on iOS
// (no hardware Back) and on plain web (no Capacitor runtime). Registered via the
// window.Capacitor.Plugins shim to match the app's other native access points.
function AndroidBackButton() {
  useEffect(() => {
    type BackEv = { canGoBack?: boolean };
    type AppPlugin = {
      addListener?: (
        event: "backButton",
        cb: (ev: BackEv) => void,
      ) => Promise<{ remove: () => void }> | { remove: () => void };
      minimizeApp?: () => void;
    };
    const appPlugin = (window as unknown as {
      Capacitor?: { Plugins?: { App?: AppPlugin } };
    }).Capacitor?.Plugins?.App;
    if (!appPlugin?.addListener) return; // not Android native — nothing to wire

    let handle: { remove: () => void } | null = null;
    const onBack = (ev: BackEv) => {
      /*
       * FULL SCREEN FIRST. A video playing full screen (the cathedral offices,
       * a course lesson — see components/YouTubePlayer) covers the whole app,
       * so Back there means "give me the page back", not "leave the page".
       * Without this the person would be navigated out from under the video
       * and land somewhere else with it still going.
       */
      if (document.fullscreenElement) {
        void document.exitFullscreen?.();
        return;
      }
      // Trust Capacitor's own canGoBack (computed from the WebView history);
      // fall back to history length if it's ever absent.
      const canGoBack = typeof ev?.canGoBack === "boolean"
        ? ev.canGoBack
        : window.history.length > 1;
      if (canGoBack) window.history.back();
      else appPlugin.minimizeApp?.();
    };
    Promise.resolve(appPlugin.addListener("backButton", onBack))
      .then((h) => { handle = h; })
      .catch(() => { /* listener unavailable — no-op */ });
    return () => { try { handle?.remove(); } catch { /* ignore */ } };
  }, []);
  return null;
}


function App() {
  // Warm the office deck's chunk once, at idle, so opening Morning Prayer is a
  // veil on the next frame rather than a wait on a parse. See warmOfficeChunk.
  useEffect(() => { warmOfficeChunk(); }, []);
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={rqPersistOptions}
      onSuccess={() => {
        // The instant the persisted cache is restored — before the dashboard
        // mounts and while the opening splash still covers the screen — kick the
        // heaviest home queries so their network round-trips run in the
        // background and the content is ready (or close) by the time the splash
        // is dismissed. Same keys/queryFn the dashboard uses, so they dedupe.
        // Only when a session is cached, so an unauthenticated open doesn't 401.
        if (!queryClient.getQueryData(["/api/auth/me"])) return;
        const warm = (key: string) =>
          void queryClient.prefetchQuery({ queryKey: [key], queryFn: () => apiRequest("GET", key) });
        warm("/api/moments");
        warm("/api/prayer-requests");
        warm("/api/prayer-streak");
        warm("/api/me/garden-week");
        warm("/api/me/prayer-days");
      }}
    >
      <TooltipProvider>
        <ErrorBoundary>
          <GlobalButtonHaptics />
          <LocaleSync />
          <AppOpenTracker />
          <NouwenLinkLauncher />
          <AnonymousDeviceProvisioner />
          <WidgetSync />
          {/* The admin's preset overlay, refreshed in the background — never
              blocking: everything reads the cache, and an empty cache is the
              presets that ship in the app. */}
          <RoutinePresetRefresh />
          <OfficeOfflinePrefetch />
          <PushPermissionPrompt />
          <NoRoutineReminders />
          <WebPushPermissionPrompt />
          <ForegroundPushToast />
          <NetworkBanner />
          <ServerDownScreen />
          <DayBoundaryRefresh />
          <ForegroundRefresh />
          <PracticeSyncFailedToast />
          <AndroidBackButton />
          <NotificationTapPrewarm />
      <OfficeBrowserOptions />
          <PullToRefresh />
          <PageFadeOverlay />
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <ScrollToTopOnNavigate />
            <PendingRoutineInviteRedirect />
            <CustomAnchorServerSync />
            <RetiredReflectionsMigration />
            <ReflectionReturnRedirect />
            <AfterReaderRedirect />
            <ReflectionPreheater />
            <OfficeAudioPreloader />
            {/* Bottom-anchored prompt cards (live broadcast banner + App
                Store download), stacked so they never overlap. Inside the
                router so the live banner's "Watch →" can SPA-navigate to
                /ncmp/watch. */}
            {/* NOT INSIDE OUR OWN READER. When the iOS shell opens one of
                these pages in the in-app browser so a video can play (the
                origin there is real — see lib/videoEmbed), the page is a view
                of one thing, not the app: a standing "add Phoebe to your home
                screen" card pinned under a cathedral service is both wrong and
                impossible to act on. Seen in the reader on the emulator,
                2026-09-18. One guard at the mount site covers all three. */}
            {/* NOTHING OVER A CARD BEING PHOTOGRAPHED (/og-card, the link
                previews): a headless browser opens that route and screenshots
                the window, so a nudge pinned to the bottom would be baked
                into the picture a shared link shows. One guard here rather
                than a quiet-prefix in each prompt. Read off window, not the
                router: this sits outside the Switch, nothing in the app
                navigates TO this route, and the browser that photographs it
                opens the address directly. */}
            {!isInReaderWatch() && !window.location.pathname.startsWith("/og-card") && (
              <>
                <BottomPromptStack />
                <CreateAccountNudge />
                <NotificationsNudge />
                {/* Desktop install banner — inside the router so it can react
                    to navigation (e.g. stay hidden during the customize
                    flow). */}
                <DesktopAppPrompt />
                <AndroidPwaInstallPrompt />
              </>
            )}
            {/* Global podcast player — mounted above the route Switch so
                audio keeps playing as you navigate. Renders its own
                persistent <audio> + mini-player bar. */}
            <PodcastPlayerProvider>
              <CommunityGate>
              <GuestGate>
                <PilotGate>
                  <Router />
                </PilotGate>
              </GuestGate>
              </CommunityGate>
            </PodcastPlayerProvider>
          </WouterRouter>
          <Toaster />
        </ErrorBoundary>
      </TooltipProvider>
    </PersistQueryClientProvider>
  );
}

export default App;
