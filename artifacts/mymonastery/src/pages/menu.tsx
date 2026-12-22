import { COMMUNITY_FEATURES_ENABLED } from "@/lib/communityFlag";
import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useGroupFeatures } from "@/hooks/useGroupFeatures";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth, useLogout } from "@/hooks/useAuth";
import { useBetaStatus } from "@/hooks/useDemo";
import { usePilotMode } from "@/hooks/usePilotMode";
import { useGuestMode } from "@/hooks/useGuestMode";
import { usePrayerListEnabled } from "@/hooks/usePrayerRequests";
import { MenuHub, type MenuHubGroup } from "@/components/MenuHub";
import { sundayLectionaryQuery } from "@/lib/sundayLectionary";
import { useLeagues } from "@/lib/leagues";
import { shouldOfferWidget } from "@/lib/widgetPresence";
import { useTranslation } from "react-i18next";

// ── /menu — the top-level navigation page (replaces the drawer) ─────────────
//
// Lists the categories as cards. Group categories (Book of Common Prayer,
// Practices, Reflections, Audio, Resources) open their own list page; leaf
// categories go straight to their destination. Gating mirrors the old drawer
// exactly: offices-only hides community/social surfaces; beta gates Way of
// Love / Home / Messages / Parish; Letters + Admin Tools follow their roles.

export default function MenuPage() {
  const [, setLocation] = useLocation();
  const { t } = useTranslation();
  const { user } = useAuth();
  const logout = useLogout();
  const { rawIsBeta, rawIsAdmin } = useBetaStatus();
  const { isPilot } = usePilotMode();
  // PUBLIC no-login version: guests see Pray (BCP · Practices · Reflections ·
  // Daily progress) + Resources + Settings/About, with a QUIET "Sign in" in
  // place of Sign out — no community/events/feeds/letters/messages (the
  // beta-gated rows are already off since guests aren't beta).
  const { isGuest } = useGuestMode();
  const officesOnly = user?.accessTier === "offices-only";
  const signedUp = !!user && !user.isAnonymous;
  const prayerListEnabled = usePrayerListEnabled();
  const { hasEventsGroup } = useGroupFeatures();
  // Warm This Sunday's lectionary (lib/sundayLectionary), so that page has its
  // Track 1 / Track 2 row on its first frame instead of pushing its cards
  // down when the answer arrives.
  const queryClient = useQueryClient();
  useEffect(() => { void queryClient.prefetchQuery(sundayLectionaryQuery); }, [queryClient]);
  // "Widget": only on an iPhone that has none placed yet (lib/widgetPresence).
  const [offerWidget, setOfferWidget] = useState(false);
  useEffect(() => { let on = true; void shouldOfferWidget().then((v) => { if (on) setOfferWidget(v); }); return () => { on = false; }; }, []);

  const { data: groupsData } = useQuery<{ groups: Array<{ myRole: string }> }>({
    queryKey: ["/api/groups"],
    queryFn: () => apiRequest("GET", "/api/groups"),
    enabled: !!user && !officesOnly,
  });
  const { data: myFeedsData } = useQuery<{ feeds: Array<{ slug: string }> }>({
    queryKey: ["/api/prayer-feeds/mine"],
    queryFn: () => apiRequest("GET", "/api/prayer-feeds/mine"),
    enabled: !!user && !officesOnly,
  });
  // GROUPS THAT KEEP SCORE (owner, 2026-12-12) — a row for the app's admins
  // (who start them) and for anyone already in one (a friend who joined by a
  // private link, a device user included). Nobody else sees it: there is
  // nothing for them to open until someone sends them a link.
  const leaguesQ = useLeagues(!!user);
  const showGroups = !!user && (leaguesQ.data?.canCreate === true || (leaguesQ.data?.leagues.length ?? 0) > 0);
  const isCommunityAdmin = (groupsData?.groups ?? []).some(
    (g) => g.myRole === "admin" || g.myRole === "hidden_admin",
  );
  const showAdminTools = rawIsBeta || rawIsAdmin || (myFeedsData?.feeds.length ?? 0) > 0 || isCommunityAdmin;

  const go = (p: string) => setLocation(p);
  const groups: MenuHubGroup[] = [];

  // Beta entry cards — Way of Love + the day-by-day home.
  if (rawIsBeta) {
    groups.push({
      items: [
        { emoji: "🌿", label: t("menu.daily_practice"), sub: t("menu.daily_practice_sub"), onClick: () => go("/daily-practice") },
        { emoji: "🏠", label: t("menu.home_beta"), sub: t("menu.home_beta_sub"), onClick: () => go("/home-beta") },
      ],
    });
  }

  // Pray — the daily-rhythm surfaces.
  groups.push({
    header: t("menu.hdr_pray"),
    items: [
      // Daily progress — the same surface the header "Daily progress" pill opens.
      // Also here in the menu so it's reachable when the pill doesn't fit the
      // header (small phones), or when it's turned off in Settings. Hidden in
      // pilot — the full daily-progress dashboard is replaced by /pilot/home.
      ...(!isPilot ? [{ emoji: "📿", label: t("menu.daily_progress", { defaultValue: "Daily Progress" }), sub: t("menu.daily_progress_sub", { defaultValue: "Today's rhythm at a glance" }), onClick: () => go("/daily-progress") }] : []),
      // Basic 4-dropdown customizer — guests only (device-local, no account
      // needed); it has its own "Customize more fully" link into the real
      // wizard for anyone who wants to sign in and go deeper.
      ...(isGuest ? [{ emoji: "🎛️", label: t("menu.customize", { defaultValue: "Customize" }), sub: t("menu.customize_sub", { defaultValue: "Daily prayer, newsletter, silence, steps" }), onClick: () => go("/customize") }] : []),
      /**
       * THE "HOME SCREEN" ROW IS RETIRED (owner, 2026-09-02: "there is no use
       * for the customize home screen anymore").
       *
       * /customize-home offered drag-to-reorder and show/hide for every home
       * module. What a person actually keeps is now decided in the rule-of-life
       * customizer — which practices are on, and the slot each sits in — so a
       * second surface for the same decision was one more place for the two to
       * disagree. Its reorder handles were also easy to trigger by accident
       * while scrolling, which silently rewrote the saved order.
       *
       * The ROUTE and the page are left in place: they still hold the
       * feed-first-home picker and the NCMP card, which have no other home
       * yet, and a deep link should not 404. This removes the menu entry only,
       * so nothing routes people to it.
       */
      // NO BOOK OF COMMON PRAYER ROW (owner, 2026-12-10: "get rid of the book of
      // common prayer tab in the menu as its redundent"). Its Prayers card moved
      // to Practices as "Intercessions"; /menu/bcp itself still routes.
      { emoji: "🕯️", label: t("menu.practices"), sub: t("menu.practices_sub"), onClick: () => go("/menu/practices") },
      { emoji: "📴", label: t("menu.offline", { defaultValue: "Available offline" }), sub: t("menu.offline_sub", { defaultValue: "Everything you can keep with no connection" }), onClick: () => go("/offline") },
      { emoji: "🌅", label: t("menu.newsletters", { defaultValue: "Reflections" }), sub: t("menu.newsletters_sub", { defaultValue: "Daily words and publications" }), onClick: () => go("/menu/newsletters") },
      // Prayer List — a private list of who & what you're holding in prayer,
      // prayed through in a quiet slideshow; optionally shareable to a
      // community / circle. Account-scoped data, so hidden for guests.
      ...(signedUp && prayerListEnabled ? [{ emoji: "🕊️", label: t("menu.prayer_list", { defaultValue: "Prayer List" }), sub: t("menu.prayer_list_sub", { defaultValue: "Your own list of who & what you're praying for" }), onClick: () => go("/intentions") }] : []),
      // Novenas hidden for all users per owner request (2026-08-07) — see
      // useRhythmState.ts's NOVENAS_ENABLED comment for why.
    ],
  });

  // Learn — guided courses. Centering Prayer (public, no sign-in) and the deeper
  // Spiritual Journey are YouTube video courses → WEB ONLY. The two podcast
  // courses — Experiencing Jesus (Bishop Budde) and The Way of Love (Bishop
  // Curry) — ride the podcast library, so they also work on iOS.
  // Courses belong to the LIGHT experience too — their routes are in the guest
  // allowlist and the home's Learn band starts the Way of Love for a fresh
  // guest — so there's no guest gating here, only the platform rule.
  // "LEARN" (owner, 2026-09-23: "What if we change the Courses tab to Learn").
  // It was named Learn until 2026-09-04 ("rename Learn as Courses"), briefly
  // "Podcasts" on 2026-09-11 before that was reverted, and is Learn again now
  // that it holds more than courses. The route was always /menu/learn.
  const learn: MenuHubGroup = { header: "Learn", items: [] };
  // "This Sunday" — its own option right below Learn (owner, 2026-09-04:
  // "below Learn like the next option, not in it"). Its own group so it reads
  // as a sibling of Learn, not a course inside it.
  const thisSunday: MenuHubGroup = {
    items: [
      { emoji: "🗓️", label: t("menu.this_sunday", { defaultValue: "Sunday" }), sub: t("menu.this_sunday_sub", { defaultValue: "The readings, an image and a word for the coming Sunday" }), onClick: () => go("/this-sunday") },
      // Podcasts, right after Sunday, as in the slide-out (owner, 2026-12-22).
      { emoji: "🎧", label: t("menu.podcasts", { defaultValue: "Podcasts" }), sub: t("menu.podcasts_sub", { defaultValue: "Sermons, Crossroads and the Way of Love" }), onClick: () => go("/menu/podcasts") },
      // The quizzes, beside Learn's courses (owner, 2026-12-22), as in the slide-out.
      { emoji: "📖", label: t("menu.daily_quizzes", { defaultValue: "Daily Quizzes" }), sub: t("menu.daily_quizzes_sub", { defaultValue: "Today's lesson, Gospel Trivia and the leaderboard" }), onClick: () => go("/study-week") },
    ],
  };
  // NO CENTERING PRAYER, NO SPIRITUAL JOURNEY (owner, 2026-12-19: "let's take
  // out centering prayer, the spiritual journey. Let's just take them out") —
  // off this menu, the Learn page, the home and /learn alike. Their routes
  // still answer, so anyone part-way through keeps their place.
  // NO GOSPEL SIMPLICITY (owner, 2026-12-12: "Let's take out the Gospel
  // Simplicity series from the Learn") — off this menu as well as the Learn
  // page and the home, since the two menus must agree.
  // The Learn page's Courses, in its order (owner, 2026-12-19: "you have the
  // saints, you have the way of love with Bishop Buddy, and then you have this
  // one") — the two menus must agree.
  learn.items.push({ emoji: "😇", label: "Saints of the Church", sub: "A life, then four questions", onClick: () => go("/saints-course") });
  learn.items.push({ emoji: "❤️", label: "The Way of Love with Bishop Budde", sub: "Bishop Mariann Budde", onClick: () => go("/way-of-love-course") });
  learn.items.push({ emoji: "🌳", label: "The Practice of the Presence of God", sub: "Brother Lawrence, a little at a time", onClick: () => go("/presence-course") });
  // Bishop Curry's Way of Love is under Podcasts now (owner, 2026-12-22).
  groups.push(thisSunday);
  groups.push(learn);

  // Explore — community + reference content.
  const explore: MenuHubGroup = { header: t("menu.hdr_explore"), items: [] };
  // Community + Events — hidden in pilot AND guest (personal-only, no community).
  if (!officesOnly && !isPilot && !isGuest) {
    // Communities go with the community features (lib/communityFlag): the row
    // still showed for super admins and pilot members, and bounced home.
    if (COMMUNITY_FEATURES_ENABLED) explore.items.push({ emoji: "🏘️", label: t("menu.communities"), sub: t("menu.communities_sub"), onClick: () => go("/communities") });
    // Events only when a community has them switched on (owner, 2026-09-05).
    if (hasEventsGroup) explore.items.push({ emoji: "📅", label: t("menu.events", { defaultValue: "Events" }), sub: t("menu.events_sub", { defaultValue: "Services, gatherings & practices" }), onClick: () => go("/events") });
  }
  if (showGroups) explore.items.push({ emoji: "🏆", label: "Groups", sub: "Keep score together, with a winner each week", onClick: () => go("/groups") });
  explore.items.push({ emoji: "📚", label: t("menu.resources"), sub: t("menu.resources_sub"), onClick: () => go("/menu/resources") });
  // Prayer Feeds — discover + subscribe to daily intercession feeds (e.g. the
  // Diocese of New York's Calendar of Intercession). Public feeds are open to
  // every signed-in tier, including offices-only — but NOT the no-login guest
  // (subscribing needs an account; the public version carries no feeds).
  if (!isPilot && !isGuest) explore.items.push({ emoji: "🌍", label: t("menu.prayer_feeds", { defaultValue: "Prayer Feeds" }), sub: t("menu.prayer_feeds_sub", { defaultValue: "Pray for the world, one day at a time" }), onClick: () => go("/prayer-feeds") });
  groups.push(explore);
  // SAINT QUIZ, LAST BEFORE ACCOUNT (owner, 2026-12-18: "I wanted sync quiz
  // above share Phoebe and below the middle divider"). That is the slide-out's
  // footer block, which this page has no exact twin of — its own group here,
  // in the same late position, so the two menus still read alike.
  groups.push({
    items: [{ emoji: "✨", label: t("menu.saint_quiz", { defaultValue: "Saint Quiz" }), sub: "Which Episcopal saint are you?", onClick: () => go("/saint-quiz") }],
  });

  // Account.
  // Settings is for everyone — the anonymous device user and the signed-out
  // (session-less) viewer included (owner, 2026-09-09: "for logged out users they cant access
  // settings"). The page itself drops the account affordances for them and
  // keeps the rhythm, reminders and notification switches.
  const account: MenuHubGroup = {
    header: t("menu.hdr_account"),
    items: [{ emoji: "⚙️", label: t("menu.settings"), onClick: () => go("/settings") }],
  };
  if (offerWidget) account.items.push({ emoji: "🏠", label: t("menu.widget", { defaultValue: "Widget" }), sub: t("menu.widget_sub", { defaultValue: "Your rhythm on your Home Screen" }), onClick: () => go("/add-widget") });
  if (showAdminTools) account.items.push({ emoji: "🔧", label: t("menu.admin_tools"), onClick: () => go("/admin/tools") });
  // About opens the deck first; finishing the deck (exitTo) lands on /about.
  account.items.push({ emoji: "ℹ️", label: t("menu.about"), onClick: () => go("/about-deck") });
  // Signed-out guests get the QUIET "Sign in" (the public version's only auth
  // surface — beta testers' door into the full app) where Sign out normally
  // sits. Keyed on `user` too, so a widened SIGNED-IN guest keeps Sign out.
  if (isGuest && !user) {
    account.items.push({ emoji: "🚪", label: t("menu.sign_in", { defaultValue: "Sign in" }), onClick: () => go("/signin") });
  } else {
    account.items.push({ emoji: "🚪", label: t("menu.sign_out"), onClick: () => logout() });
  }
  groups.push(account);

  return (
    <MenuHub
      title={t("menu.title")}
      subtitle={user?.name ? t("menu.signed_in_as", { name: user.name }) : undefined}
      groups={groups}
    />
  );
}
