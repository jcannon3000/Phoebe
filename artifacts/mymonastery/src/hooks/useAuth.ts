import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clearPersistentToken,
  ensurePersistentToken,
  getPersistentToken,
  tryExchangePersistentToken,
} from "@/lib/persistentAuth";
import { clearIdbCache } from "@/lib/idbCache";
import { clearOfficeOfflineCache } from "@/lib/officeOfflineCache";
import { clearCustomAnchorStorage } from "@/lib/customAnchors";
import { resetDeviceRuleForLogout } from "@/lib/guestSeed";
import { clearSpotifyToken } from "@/lib/spotify";
import { flushRoutineConfig } from "@/lib/routineSync";
import { flushWrites } from "@/lib/writeOutbox";
import { handInCourses } from "@/lib/courseSync";
import { flushSessions } from "@/lib/sessionOutbox";
import { applyCachedHomeLayout } from "@/lib/homeLayoutCache";

// Phoebe Parish — derived server-side from beta_users + group_members
// + users.parish_feed_id + users.offices_only. "full" sees everything
// (the historical experience), "parish-only" sees a stripped UI (BCP +
// parish dash + settings), "offices-only" is the public /pray sign-up
// tier (offices only, no parish identity), "unassigned" hasn't picked
// anything yet (gets routed to parish onboarding).
export type AccessTier = "full" | "parish-only" | "offices-only" | "unassigned";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  avatarUrl: string | null;
  // PUBLIC no-login version: an anonymous device user (silently provisioned so
  // push/reminders/prefs-sync work with no credentials). Always the light shape.
  isAnonymous?: boolean;
  // PUBLIC no-login version: member of a PILOT GROUP — the only users who keep
  // the FULL app once the guest flag flips (super admins designate pilot
  // groups from the group's settings). Server-derived on /api/auth/me.
  inPilotGroup?: boolean;
  // App super admin (beta_users.is_admin) — always keeps the full app, and
  // sees the pilot-group toggle in community settings.
  isSuperAdmin?: boolean;
  googleId: string | null;
  showPresence: boolean;
  correspondenceImprintCompleted: boolean;
  gatheringImprintCompleted: boolean;
  onboardingCompleted: boolean;
  prayerInviteLastShownDate: string | null;
  prayerInviteLastShownAt: string | null;
  climateEnrolled: boolean;
  climateOnboardingCompleted: boolean;
  climateOnly: boolean;
  parishId: number | null;
  // Server-derived: is a MEMBER of at least one community (any joined group,
  // any role). Anyone in a community + beta testers keep the FULL app (community
  // features stay); everyone else falls into the simplified pilot experience.
  isCommunityMember?: boolean;
  // Phoebe Parish — see AccessTier comment above.
  accessTier: AccessTier;
  parishFeedId: number | null;
  parishSlug: string | null;
  // Feed-first home — the feed (if any) to feature in the big primary
  // home-screen slot, and whether that layout is currently switched on.
  // Set at signup for portal sign-ups; toggled in Settings → Home screen.
  homeFeedId: number | null;
  feedFirstHome: boolean;
  // Home-screen layout (Customize page). null = not customized; the
  // dashboard derives a default. `v` is the layout-version the layout was
  // saved under — a stored layout whose `v` is below the current
  // HOME_LAYOUT_VERSION is ignored (treated as the new default), which is how
  // a global home reset rolls out without a destructive migration.
  homeLayout: { order: string[]; hidden: string[]; v?: number } | null;
  // Custom rituals + per-day state, synced across devices (lib/customAnchors).
  // An opaque blob the client owns; null = none synced yet.
  customAnchors: { defs: unknown[]; log?: Record<string, unknown>; updatedAt?: number } | null;
  // Routine settings (per-side office levels, slots, etc.), synced across devices
  // (lib/routineSync). null = none synced yet.
  ruleConfig: { values: Record<string, string>; updatedAt: number } | null;
  // "Grow my silence" ladder state (enabled + current rung). null = off.
  silenceLadder: { enabled: boolean; level: number; levelDays: number; missStreak: number; lastEvalDate: string } | null;
  // Phone-sabbath rest days (weekday numbers 0=Sun..6=Sat); [] = none.
  restDays: number[];
  // Master notifications switch (Settings → Notifications).
  pushEnabled: boolean;
  // Master switch for non-essential email (Settings → Emails / the
  // Unsubscribe link in any bulk email). Transactional mail is unaffected.
  emailEnabled: boolean;
  // BCP-47 locale code driving i18next. "en" default; "es" is beta-only.
  // Settings → Language toggle PATCHes /api/auth/me/locale; an effect in
  // App.tsx mirrors the change to localStorage + i18n.changeLanguage.
  locale: "en" | "es";
}

// Every route gate in App.tsx blocks on this query's loading state, and several
// render NOTHING while it's pending — so a request that never settles is a
// permanently blank app, not a slow one. iOS can leave a fetch issued before
// suspension in limbo when the WebView wakes (the owner's report: tapping the
// morning notification "opens the app but nothing loads"). Bound it: on timeout
// we surface "logged out", which routes to the signed-out home — recoverable,
// unlike a blank screen. React Query still retries in the background.
const AUTH_TIMEOUT_MS = 10_000;

async function fetchMe(): Promise<AuthUser | null> {
  // ONE deadline covering the WHOLE resolution, including the 401 recovery
  // branch below. An earlier version bounded only the first request, which
  // left the recovery path (token exchange + retry GET) able to hang forever
  // — and because every route gate blocks on this query's loading state, a
  // hang there blanks the entire app rather than just delaying it.
  //
  // AND THE DEADLINE IS A RACED TIMER, not the abort alone. CapacitorHttp is
  // enabled, and its bridge replaces window.fetch with an implementation that
  // never reads options.signal — so on the phone this abort fired into nothing
  // and the "bound" above was decorative: the promise sat on URLSession, up to
  // a minute, and the app stayed blank exactly as this comment warns. The
  // signal is kept for the web build, where it works and frees the socket.
  // (Found by an audit of 2026-09-06, after the same inert bound was fixed in
  // apiRequest and lib/boundedFetch.)
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), AUTH_TIMEOUT_MS) : null;
  const deadline = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("auth timed out")), AUTH_TIMEOUT_MS));
  const race = <T,>(p: Promise<T>): Promise<T> => Promise.race([p, deadline]);
  try {
    const res = await race(fetch("/api/auth/me", { credentials: "include", signal: controller?.signal }));
    // 401 → session cookie is missing or expired. Before declaring the
    // user logged-out, try the durable persistent token: on iOS upgrades
    // the WKWebView cookie jar can lose state while the localStorage
    // mirror (→ Capacitor Preferences / App Group container) survives.
    // If exchange succeeds the server has re-issued a session cookie and
    // a fresh /auth/me will land authenticated.
    if (res.status === 401) {
      if (!getPersistentToken()) return null;
      const recovered = await race(tryExchangePersistentToken(controller?.signal));
      if (!recovered) return null;
      const retry = await race(fetch("/api/auth/me", { credentials: "include", signal: controller?.signal }));
      if (retry.status === 401) return null;
      if (!retry.ok) throw new Error("Failed to fetch user");
      const user = (await retry.json()) as AuthUser;
      sawAuthedUser = true;
      return applyCachedHomeLayout(user);
    }
    return await race(finishFetchMe(res));
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
}

/**
 * HAVE WE EVER SEEN A SIGNED-IN USER on this page load?
 *
 * fetchMe returns NULL for a transient failure as readily as for a real
 * logout — a 401 the persistent-token recovery can't fix, the whole-resolution
 * timeout aborting, a network stumble. React Query then holds that null as a
 * settled answer, and every "is this a guest?" reader agrees the person is
 * logged out for as long as it lasts.
 *
 * Reported: "sometimes when we go to the menu and click something it goes just
 * to the home screen and then i go again it goes through." That is this — the
 * route gates saw a momentary null, decided the visitor was a guest, and
 * bounced them home; by the next tap auth had re-resolved.
 *
 * So the gates get to ask a second question: had we already established that
 * this person is signed in? If so, a null is a blip and must not be acted on.
 * Module-level, so it survives the gate components remounting; cleared on a
 * real logout, which is the only place "signed out" is a fact rather than an
 * absence of an answer.
 */
let sawAuthedUser = false;
export function hasEverAuthenticated(): boolean { return sawAuthedUser; }
export function clearEverAuthenticated(): void { sawAuthedUser = false; }

async function finishFetchMe(res: Response): Promise<AuthUser | null> {
  if (!res.ok) throw new Error("Failed to fetch user");
  const user = (await res.json()) as AuthUser;
  sawAuthedUser = true;
  // First-time authenticated load on this device — stash a durable token
  // so we can recover from a future cookie loss. No-op on subsequent
  // loads (helper short-circuits when a token is already stored).
  ensurePersistentToken().catch(() => {});
  // If a just-set routine hasn't reached the server yet (PUT dropped to an iOS
  // WebView suspension), the locally-cached layout is the user's true latest
  // intent — let it win until the re-push lands (lib/homeLayoutCache).
  return applyCachedHomeLayout(user);
}

export function useAuth() {
  const { data: user, isLoading, isFetchedAfterMount } = useQuery<AuthUser | null>({
    queryKey: ["/api/auth/me"],
    queryFn: fetchMe,
    retry: false,
    staleTime: 5 * 60 * 1000,
    // A routine change on one device (rule_config, home layout, etc.) only
    // reaches another device's ALREADY-OPEN tab via the visibilitychange/
    // focus/appactive listeners in App.tsx — which never fire if that tab
    // just sits open and focused the whole time (the common "web open at my
    // desk while I customize on my phone" case). A light periodic re-check
    // closes that gap; react-query dedupes this to ONE request app-wide
    // (every useAuth() call shares the same query) and — since
    // refetchIntervalInBackground defaults to false — it only ticks while
    // the tab is actually visible, so a backgrounded tab doesn't poll.
    refetchInterval: 60 * 1000,
  });

  /**
   * `settled` — has /auth/me been answered by the NETWORK on this page load?
   *
   * The signed-in user is deliberately persisted (see PERSISTED_QUERY_KEYS) so
   * the home can paint from the last session instead of blocking on a
   * round-trip. That cold-boot win has a sharp edge for anything that
   * REDIRECTS: a persisted null hydrates as a settled answer, so a gate asking
   * "is this a guest?" gets yes before the network has said anything, and
   * bounces the person somewhere else — reported as landing on the home, or on
   * the light customizer, on the first try and working on the second.
   *
   * Painting from the cache is right. Navigating on it is not, so redirects
   * wait for this.
   */
  return { user: user ?? null, isLoading, settled: isFetchedAfterMount };
}

export function useLogout() {
  const queryClient = useQueryClient();
  return async () => {
    // Durably flush any un-pushed routine/course edit to the server FIRST —
    // while the session cookie is still valid. The logout POST below destroys
    // the session, so a flush after it would 401 and lose an edit made within
    // the 800ms push debounce. Awaited so it completes before the session dies.
    try { await flushRoutineConfig(); } catch { /* best-effort */ }
    /**
     * THE TWO OUTBOXES, for the same reason and in the same breath. Both are
     * device-local queues of activity POSTs that failed, and both flush at the
     * next BOOT — under whoever is signed in then. So A prayed offline, logged
     * out, and B signed in on the same phone: A's queued sit and A's kept
     * practices posted under B's session (audit, 2026-09-16). Flushed HERE,
     * while A's cookie is still valid, they land on A's own account; anything
     * that still fails is cleared by resetDeviceRuleForLogout below rather than
     * following the next person.
     */
    try { await flushWrites(); } catch { /* best-effort */ }
    try { await flushSessions(); } catch { /* best-effort */ }
    // Finished lessons go up while the session is still theirs, then come off
    // the device (lib/courseSync).
    try { await handInCourses(); } catch { /* best-effort */ }
    // Send our device's persistent token so the server can revoke just
    // this device. Other signed-in devices keep their tokens; only this
    // one stops being able to recover its session.
    const persistentToken = getPersistentToken();
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(persistentToken ? { persistentToken } : {}),
    });
    clearPersistentToken();
    /**
     * A ONE-SHOT WIPE FLAG FOR THE NEXT BOOT (owner, 2026-09-09: "i dont want
     * things pre seeded from past log ins, if someone logs out give them just
     * the default routine").
     *
     * The persister below is THROTTLED (1000ms). queryClient.clear() schedules
     * a dehydrate write; the removeItem a few lines down runs before that
     * write lands; then window.location.href reloads. So the previous
     * account's blob — with its /api/auth/me user and homeLayout inside —
     * could be re-written up to a second after we deleted it, and rehydrated
     * on the very next boot. That is how Nouwen survived a sign-out. The flag
     * is honoured in App.tsx BEFORE the persister is created, where no late
     * write can follow it.
     */
    try { window.localStorage.setItem("phoebe:wipe-on-boot", "1"); } catch { /* ignore */ }
    queryClient.setQueryData(["/api/auth/me"], null);
    queryClient.clear();
    // Wipe the persisted React Query blob too — clear() + an immediate reload
    // can race the persister's throttle, which would otherwise leave the
    // previous account's cached home (incl. the persisted /api/auth/me user)
    // on disk for the next person to sign in on this device.
    try { window.localStorage.removeItem("phoebe:rq-daily"); } catch { /* ignore */ }
    // Splash face cache is painted synchronously on cold open before the
    // account-scoped query resolves — wipe it so the next person to sign in on
    // this device can't briefly see the previous account's "prayed for you"
    // contacts (names + avatars).
    try { window.localStorage.removeItem("phoebe:splash-faces"); } catch { /* ignore */ }
    // Prayer-list snapshot caches other people's request BODIES (sensitive) —
    // wipe it so the next person to sign in on this device can't read them.
    try { window.localStorage.removeItem("phoebe:prayer-list-snapshot"); } catch { /* ignore */ }
    // Custom-anchor cache (the user's rituals + per-day state) is local-first and
    // syncs UP — if the next person inherited it, their first change would push
    // the previous user's rituals to the new account. Wipe all of it on logout.
    try { clearCustomAnchorStorage(); } catch { /* ignore */ }
    // Reset the device-local RULE state (office prefs, practice slots, the
    // routine sync clock, guest goals + seed marker, cached home layout, Health
    // flags) so the next person sees the STANDARD seeded rule — not the
    // signed-out user's customizations. The rule is safe on the server, so the
    // SAME user re-signing-in gets it restored in full (blank device + zeroed
    // clock → routineSync adopts the server config). (The routine/course flush
    // already ran at the TOP of logout, while the session was still valid.)
    clearEverAuthenticated();
    try { resetDeviceRuleForLogout(); } catch { /* ignore */ }
    // Belt-and-suspenders: explicitly drop the Spotify OAuth token so the next
    // person on a shared device can't inherit it (audit #19). resetDeviceRuleForLogout's
    // "phoebe:spotify" prefix already covers this; this is a direct, named call too.
    try { clearSpotifyToken(); } catch { /* ignore */ }
    // Wipe the larger IndexedDB layer too (feeds + office text) so one
    // account's cached content never carries over to the next person.
    try { await clearIdbCache(); } catch { /* ignore */ }
    // Same reasoning for the 30-day offline office cache — it carries this
    // account's own community intercessions baked into each cached day.
    try { await clearOfficeOfflineCache(); } catch { /* ignore */ }
    window.location.href = "/";
  };
}
