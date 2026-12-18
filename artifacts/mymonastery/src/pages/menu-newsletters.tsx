import { useEffect, useMemo, useState } from "react";
import { warmedHtml, warmPages } from "@/lib/warmedPages";
import { forwardMovementFeastUrl } from "@/lib/liturgical/forwardMovementCalendar";
import { getDay, readLesserFeastsPref } from "@/lib/liturgical";
import { hasReadHagiographyToday, markHagiographyRead } from "@/lib/cacReadState";
import { useOnline } from "@/lib/offline";
import { useLocation, useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Layout } from "@/components/layout";
import { ToggleRow } from "@/components/ToggleRow";
import { useQueryClient } from "@tanstack/react-query";
import { addHomeCard, applyCachedHomeLayout, readCachedHomeLayout, saveHomeLayout, cacheHomeLayoutLocalOnly, isHomeCardOn, HOME_LAYOUT_VERSION, type HomeLayout } from "@/lib/homeLayoutCache";
import { PracticeCard, PUBLICATION_NAME, REFLECTION_EMOJI, rhythmGradientRgb } from "@/components/DailyProgressBody";
import { TRACKED_REFLECTION_SOURCES, UNOFFERED_REFLECTION_SOURCES } from "@/lib/officePrefs";
import { useRhythmState } from "@/hooks/useRhythmState";
import { useAuth } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { openExternal, openExternalThenMarkRead } from "@/lib/openExternal";
import { apiRequest } from "@/lib/queryClient";
import { cacheServerReflectionCounts, noteReflectionView, reflectionRankSnapshot, reflectionViewsSince } from "@/lib/reflectionViews";
import { markInboxRead, type InboxItem, type InboxSource } from "@/lib/taizeInbox";
import { usePreviousIssues, usePreviousIssuesFor } from "@/hooks/usePreviousIssues";
import { useWeeklies, useWeeklyLatest, useSetWeeklySubscription, weeklySourceId, openWeeklyIssue } from "@/lib/weeklies";
import { useAndrewsVisible } from "@/lib/appSettings";
import {
  reflectionSourceUrl,
  reflectionInAppRoute,
  markCacRead, markFddRead, markSsjeRead, markVtsRead,
  markNouwenRead, markSojoRead, markGristRead, markPaygRead,
} from "@/lib/cacReadState";
import type { TrackedReflection } from "@/lib/cacReadState";
import { DAILY_REFLECTIONS, MARK_REFLECTION_READ, openDailyReflection } from "@/lib/dailyReflections";
import { feastQuizAction } from "@/lib/saintsCourse";

/**
 * /menu/newsletters — the newsletters: Daily or Weekly first, then, inside
 * each, Subscriptions and All as home cards.
 *
 * Owner (2026-09-04), in order: "split those into two categories … daily and
 * [weekly] … change the menu title to newsletters … you click on that, you
 * have two options" — then "break it down into two sections … subscriptions
 * and all, just like Next and Done … show our cards like they're on the home
 * screen, and … top right, manage subscriptions" — then "I wanted the split
 * between daily and weekly first" — REVERSED 2026-09-06 ("let's just combine
 * reflections into one page again"). /menu/newsletters is the whole list;
 * /menu/newsletters/daily
 * and /weekly are the lists, each with the home's Subscriptions/All sections
 * (owner: "make sure you build all this consistent with other UIs").
 *
 * The rows are the home's own PracticeCard, and "followed"/"done" come from
 * useRhythmState — the ONE computation the home cards, header dots and widget
 * share — so a newsletter can't be followed here and absent there. Which
 * sources exist comes from TRACKED_REFLECTION_SOURCES and the inbox sources;
 * names and emoji from the home card's maps. Daily sources open today's
 * issue as their cards do; weekly ones (Taizé, Andrew's Version — the inbox
 * pattern) open the newest issue and mark it read through lib/taizeInbox, so
 * card and page agree. Andrew's is super-admin-only, the card's own gate.
 */
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', system-ui, sans-serif";

type DailySource = TrackedReflection;
type Entry = {
  key: string;
  emoji: string;
  title: string;
  /** "Daily · publisher" / "Weekly · publisher" — the cadence the owner asked
   *  to be visible, carried in the sub-line rather than as a third section. */
  publisher: string;
  /** What the publication IS, when its name alone doesn't say (owner, on
   *  Andrew's Version: "the description should be about it being a
   *  lectionary commentary from Yale Divinity"). Shown in place of the
   *  publisher wherever there is room for a sentence. */
  about?: string;
  /** A pasted-in weekly follows through the subscription API, not the layout. */
  subscribe?: (on: boolean) => void;
  cadence: "daily" | "weekly";
  /** The word shown before the publisher, when the GROUP's word would be a
   *  lie. The Average Episcopalian is monthly but belongs among the daily
   *  reflections — it is a thing you keep in your rhythm — so it is grouped
   *  as daily and SAYS "Monthly". Omitted means the group's own word. */
  cadenceLabel?: string;
  followed: boolean;
  done: boolean;
  /** The newest issue's title, for the weekly rows. */
  latestTitle?: string | null;
  open: () => void;
};

/**
 * NOT a second list of sources (eleanor-e7's point): which newsletters exist
 * comes from TRACKED_REFLECTION_SOURCES, and their names and emoji from the
 * home card's own maps, so a source added to the rhythm can't be missing here
 * and a rename can't leave the two disagreeing. Only the publisher line —
 * decoration this page adds under the name — lives here.
 */
// The list, the publisher lines and the open-and-mark path now live in
// lib/dailyReflections, shared with the home's Explore row.
const DAILY = DAILY_REFLECTIONS;
const MARK_READ = MARK_REFLECTION_READ;

export default function MenuNewslettersPage() {
  const { t } = useTranslation();
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  /**
   * ONE PAGE AGAIN (owner, 2026-09-06: "let's just combine reflections into
   * one page again, daily and weekly — but still Subscribed and other
   * sections"). /menu/newsletters lists everything, daily and publications
   * together, under the same Subscriptions / All headings; each card's own
   * second line still says which it is.
   *
   * The two cadence URLs stay as deep links — the home's daily card points at
   * /menu/newsletters/daily — and narrow the same list when used. `group` is
   * the cadence to show, or null for all of them; Manage follows whatever the
   * page it was opened from is showing (/menu/newsletters/manage for all).
   */
  const [, params] = useRoute<{ group?: string }>("/menu/newsletters/:group");
  const [, manageParams] = useRoute<{ group?: string }>("/menu/newsletters/:group/manage");
  const rawGroup = manageParams?.group ?? params?.group;
  const group: "daily" | "weekly" | null = rawGroup === "daily" ? "daily" : rawGroup === "weekly" ? "weekly" : null;
  const managing = !!manageParams || rawGroup === "manage";
  const qc = useQueryClient();
  // Re-render after a layout write. saveHomeLayout caches the new layout
  // synchronously, but the page only re-rendered when the /api/auth/me refetch
  // returned a DIFFERENT user object — and while the PUT is still in flight
  // it returns the same one, so the switch showed the previous state until
  // the next tap. Bumping here re-reads the (dirty) cache at once.
  const [, bump] = useState(0);
  const online = useOnline();
  const rs = useRhythmState();
  // How often each has been opened: this device's record, and the account's.
  // ONE ORDER PER VISIT (owner, 2026-12-10: "dont change the order, have the
  // order based on consumption in the last 14 days preloaded"): taken once, as
  // the page opens, from this device's record and the account's counts as of
  // the last visit. The fresh server answer is saved for the next visit and
  // never re-sorts this one — that re-sort was the flash.
  const [rank] = useState(reflectionRankSnapshot);
  const since = reflectionViewsSince();
  const serverViews = useQuery<{ counts: Record<string, number> }>({
    queryKey: ["/api/me/reflection-counts", since],
    queryFn: () => apiRequest("GET", `/api/me/reflection-counts?since=${since}`),
    staleTime: 30 * 60_000,
    enabled: !!user && !isDeviceLocalGuest(user),
  }).data?.counts;
  useEffect(() => { if (serverViews) cacheServerReflectionCounts(serverViews); }, [serverViews]);
  const viewsOf = (key: string) => rank[key] ?? 0;
  const bgPhoto = useMemo(() => (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null), []);

  // Newest issue of each weekly source, for its card's sub-line. The home
  // already knows these for FOLLOWED sources (rs.taizeLatest / andrewsLatest);
  // the queries here cover the unfollowed ones in "All" as well.
  const latestOpts = (path: string, enabled: boolean) => ({
    queryKey: [path],
    queryFn: async () => ((await apiRequest("GET", path)) ?? null) as InboxItem | null,
    staleTime: 30 * 60_000,
    enabled,
  });
  const taizeQ = useQuery<InboxItem | null>(latestOpts("/api/taize/latest", group !== "daily"));
  const andrewsVisible = useAndrewsVisible();
  const andrewsQ = useQuery<InboxItem | null>(latestOpts("/api/andrews/latest", group !== "daily" && andrewsVisible));
  const taizeLatest = rs.taizeLatest ?? taizeQ.data ?? null;
  const andrewsLatest = rs.andrewsLatest ?? andrewsQ.data ?? null;

  // Taizé opens in the reader as its home card does; Andrew's Version opens
  // the Substack page as they built it (owner: no reader on that one), so
  // both match their cards exactly.
  // The last seven issues ride along so the reader can offer "Previous"
  // top right (owner) — where the office's Options menu used to appear on
  // Andrew's, which opened as a plain page. Both weeklies now open as
  // articles.
  const taizePrevious = usePreviousIssues("taize", group !== "daily");
  const andrewsPrevious = usePreviousIssues("andrews", group !== "daily" && andrewsVisible);
  // The pasted-in Substack weeklies (lib/weeklies.ts): the list carries
  // `subscribed`, the hook carries each card's inbox state.
  const weeklySources = useWeeklies(group !== "daily");
  // The newest post of EVERY publication, followed or not. useRhythmState only
  // carries state for the ones this person follows, so on "All" an unfollowed
  // row had no latest issue: Read opened the site's front page and could never
  // mark anything read (audit 2026-09-04).
  const weeklyLatestAll = useWeeklyLatest(group !== "daily");
  const setWeeklySubscription = useSetWeeklySubscription();
  const weeklyPrevious = usePreviousIssuesFor(weeklySources.map((w) => ({ source: weeklySourceId(w.slug), enabled: group !== "daily" })));
  const openWeekly = (source: InboxSource, item: InboxItem | null, fallbackUrl: string, reader: boolean) => () => {
    const previous = source === "taize" ? taizePrevious : andrewsPrevious;
    const opts = { ...(reader ? { reader: true } : {}), ...(previous.length ? { previous } : {}) };
    if (!item?.url) { openExternal(fallbackUrl, opts); return; }
    openExternalThenMarkRead(item.url, () => markInboxRead(source, item.id), opts);
  };

  /**
   * FOLLOWED = in the home layout (order, not hidden) — the EFFECTIVE layout,
   * local cache over the server copy while a save is in flight. Not the
   * hook's active-today flags: Taizé and the Dean's Commentary are followed
   * all week but active only on their days, and reading the active flag
   * here showed them as off with nothing to turn on. DONE still comes from
   * the hook, which is the one computation for "read today".
   */
  const layoutNow = (): HomeLayout => {
    const eff = user ? applyCachedHomeLayout(user).homeLayout : readCachedHomeLayout();
    return { order: [...(eff?.order ?? [])], hidden: [...(eff?.hidden ?? [])], v: eff?.v ?? HOME_LAYOUT_VERSION };
  };
  /** The day's commemoration, from the same calendar the home card reads. */
  const hagiographyUrl = forwardMovementFeastUrl();
  const hagiographyName = (() => {
    try {
      const d = getDay(new Date(), { observeLesserFeasts: readLesserFeastsPref() });
      return d.commemoration ?? (d.rank === "principal_feast" || d.rank === "holy_day" ? d.name : null);
    } catch { return null; }
  })();
  // Warm the saved copies so a tap reads them synchronously (lib/warmedPages).
  useEffect(() => {
    void warmPages(DAILY.map((d) => reflectionSourceUrl(d.source)));
  }, []);

  const layout = layoutNow();
  const on = (key: string) => isHomeCardOn(layout, key);

  const entries: Entry[] = [
    ...DAILY.map((d): Entry => {
      const r = rs.reflections.find((x) => x.source === d.source);
      return {
        key: d.source, emoji: d.emoji, title: d.title, publisher: d.publisher, cadence: "daily",
        cadenceLabel: d.cadence,
        followed: on(d.source), done: !!r?.done,
        // Read-gated like the home card (owner, 2026-09-04: a long piece counts
        // only once scrolled through) — it used to mark read BEFORE opening.
        open: () => openDailyReflection(d.source, setLocation),
      };
    }),
    /**
     * FEAST-DAY HAGIOGRAPHIES — two surfaces, two rules (owner, 2026-09-11:
     * "on the manage subscription where it has toggle it should always be
     * there, but on the reflection page where it is showing them for the
     * reader to read, it should only have one if there is one").
     *
     * MANAGE: a standing subscription, so the toggle is always offered and is
     * titled as the subscription. REFLECTIONS LIST: what there is to read
     * today, so the commemoration appears only when the calendar carries one —
     * the same gate the home card uses — and is titled with the feast itself.
     */
    ...(managing || hagiographyUrl ? [{
      key: "hagiography", emoji: "📜",
      title: managing ? "Feast-day hagiographies" : (hagiographyName ?? "Today's commemoration"),
      publisher: managing ? "Forward Movement · on feast days" : "Hagiography · Forward Movement",
      cadence: "daily" as const,
      ...(managing ? { about: "The life of the saint, on days the calendar keeps one · Forward Movement" } : {}),
      followed: on("hagiography"), done: !!hagiographyUrl && hasReadHagiographyToday(),
      open: () => {
        if (hagiographyUrl) openExternalThenMarkRead(hagiographyUrl, () => markHagiographyRead(), { reader: true, action: feastQuizAction(hagiographyUrl, setLocation) });
        else setLocation("/saints");
      },
    }] : []),
    /**
     * NEITHER THE WEEKLY TAIZÉ MEDITATION NOR THE YALE COMMENTARY (owner,
     * 2026-09-23: "Get ride of the weekly Taize reflection, and dont show the
     * yale comentary in reflections").
     *
     * Taizé's meditation is retired outright — its gate is held false in
     * useRhythmState, so the card and the layout pill go with this row.
     * Andrew's Version is NOT retired: it is a commentary on the coming
     * Sunday's readings rather than a daily reflection, and it keeps its
     * place on This Sunday and in the home's Explore row. It is only this
     * list it comes off.
     */
    /**
     * NO SERMONS ON THIS PAGE (owner, 2026-12-18: "take it off the
     * reflections"). The three Sunday sermons are weekly sources of kind
     * "podcast" (lib/weeklies) so that the routine customizer can offer them
     * and the home can carry one once a week — which is all that was asked
     * for. This page is where you go to READ; a sermon is listened to, and
     * the Sermons pages are its own place in the app. Followed state is a
     * subscription row on the server, so nothing is lost by not listing it:
     * the customizer still shows it ticked.
     */
    ...weeklySources.filter((w) => w.kind !== "podcast").map((w): Entry => {
      const key = weeklySourceId(w.slug);
      const state = rs.weeklies.find((x) => x.slug === w.slug);
      const latest = state?.latest ?? weeklyLatestAll?.[w.slug] ?? null;
      const previous = weeklyPrevious[key] ?? [];
      return {
        key, emoji: w.emoji || "📰", title: w.title, publisher: w.subtitle || w.title, cadence: "weekly",
        about: w.description || w.subtitle || undefined,
        followed: w.subscribed, done: !!state?.done, latestTitle: latest?.title,
        // Not a layout key: following is a subscription row on the server.
        subscribe: (on: boolean) => { void setWeeklySubscription(w.slug, on); },
        open: () => {
          /**
           * ONE DECISION FOR BOTH KINDS — lib/weeklies' openWeeklyIssue sends
           * a Substack to the publisher's page and a mailed issue to Phoebe's
           * own reader. The home card calls the same function.
           *
           * The siteUrl fallback is for a FEED with nothing in it yet; a
           * mailed publication has no site to fall back to, so with no issue
           * held there is simply nothing to open.
           */
          if (!latest?.url) {
            if (w.kind !== "email" && w.siteUrl) {
              openExternal(w.siteUrl, { reader: true, ...(previous.length ? { previous } : {}) });
            }
            return;
          }
          openWeeklyIssue({
            url: latest.url,
            previous,
            navigate: setLocation,
            onRead: () => markInboxRead(key, latest.id),
          });
        },
      };
    }),
  ];
  /**
   * PRAY AS YOU GO IS NOT A REFLECTION HERE (owner, 2026-09-30: "Lets take
   * Pray as You Go off reflections"). It is a session you listen to, and it
   * lives under Practices and as a contemplative practice. Manage keeps its
   * toggle ONLY for someone who already follows it, so the card they have can
   * still be switched off from where it was switched on.
   */
  /**
   * NOR THE DEAN'S COMMENTARY (owner, 2026-09-30: "Don't have Dean's
   * commentary on the reflections menu page, but allow it to be something that
   * you can put in your routine … not on reflections for the non-routine view
   * either"). It stays in the customizers and in Manage, which is itself a way
   * of putting a reflection into the routine; only the reading list drops it.
   */
  // NOR SOJOURNERS (owner, 2026-12-09: "take out soujourners"). As with Pray
  // As You Go, Manage keeps its switch for someone who already follows it.
  const shown = entries.filter((e) =>
    ((e.key !== "payg" && e.key !== "sojo") || (managing && e.followed))
    && (e.key !== "vts" || managing));
  const inGroup = group ? shown.filter((e) => e.cadence === group) : shown;
  /**
   * NO ROUTINE, NO SUBSCRIPTIONS (owner, 2026-09-30: "when someone does not
   * have a routine, when they click on reflections, take out the subscribed
   * and all categories"). Before a routine there is nothing to be subscribed
   * TO — following a reflection means a card on the home's rhythm — so it is
   * one plain list of every reflection, and Manage subscriptions stands down:
   * following one writes a home layout, which is exactly what reads as "has a
   * routine" (lib/routineStart), and would swap their five cards for a rhythm.
   */
  // …AND NOW FOR EVERYONE (owner, 2026-10-01: "get rid of the Subscriptions/
  // all sections and manage subscription ui on the reflection page"). One
  // plain list of what there is to read; following a reflection onto the home
  // is the customizers' job. /menu/newsletters/manage still resolves for an old
  // link, but nothing on this page leads there.
  const noRoutine = true;
  const subscribed = inGroup.filter((e) => e.followed);
  const others = inGroup.filter((e) => !e.followed);

  const cadenceWord = (c: Entry["cadence"]) =>
    c === "daily" ? t("newsletters.daily", { defaultValue: "Daily" }) : t("newsletters.publication", { defaultValue: "Publication" });
  // The GROUP's name — owner (2026-09-04): "let's call weekly newsletters
  // Publications", on the split page and everywhere else.
  const groupTitle = (c: Entry["cadence"]) =>
    c === "daily" ? t("newsletters.daily_reflections", { defaultValue: "Daily Reflections" }) : t("newsletters.publications", { defaultValue: "Publications" });
  const blurbFor = (e: Entry) => {
    const lead = e.latestTitle ? e.latestTitle : (e.about ?? e.publisher);
    return `${e.cadenceLabel ?? cadenceWord(e.cadence)} · ${lead}`;
  };

  // The home's own section heading (DailyProgressBody.sectionHeader), copied
  // rather than imported because it closes over that component's state.
  const sectionHeader = (label: string) => (
    <div className="flex items-center gap-3 mb-2">
      <h3 className="text-lg font-semibold" style={{ color: WARM, fontFamily: FONT }}>{label}</h3>
      <div className="flex-1 h-px" style={{ background: "rgba(200,212,192,0.15)" }} />
    </div>
  );
  // The home's palette, not a source colour: the home recolours every card
  // along its green→purple gradient by position (rhythmGradientRgb), and the
  // reflection cards' own blue never reaches the screen there — so it mustn't
  // here either (owner: "I never asked for blue UI, just green").
  const readVerb = (key: string) => (key === "payg"
    ? t("rhythm.listen", { defaultValue: "Listen" })
    : t("rhythm.read", { defaultValue: "Read" }));
  /**
   * THE CASCADE (owner, 2026-12-10: "have it cascade"). Each card fades in
   * where it stands, a beat after the one above — opacity only, never a rise
   * (reference_page_rise_end_snap). Once per visit: the order is fixed above,
   * so nothing re-runs it.
   */
  const card = (e: Entry, i: number, n: number) => (
    <div key={e.key} style={{ animation: `phoebe-reflections-in 420ms ease ${Math.min(i, 12) * 60}ms both` }}>
    <PracticeCard
      emoji={e.emoji}
      title={e.title}
      blurb={blurbFor(e)}
      /**
       * OFFLINE EVERY PUBLICATION IS OUT OF REACH (owner, 2026-09-06: "when
       * offline the reflections page doesn't indicate that those are not
       * available"). Each of these opens a web page — nothing here is saved to
       * the phone — so with no connection they read as the home's own "Later"
       * cards do: dimmed, labelled, and not tappable.
       */
      {...(online ? {} : { later: true, laterLabel: t("newsletters.offline", { defaultValue: "Offline" }) })}
      // "Listen" for the reflection that is heard rather than read — the one
      // that opens in the audio player (Pray As You Go).
      cta={readVerb(e.key)}
      done={e.done}
      doneCta={readVerb(e.key)}
      rgb={rhythmGradientRgb(i, n)}
      onClick={() => { noteReflectionView(e.key); e.open(); }}
      pulseOnLoad={false}
    />
    </div>
  );
  /**
   * TWO SECTIONS, DAILY AND PERIODICAL (owner, 2026-12-09: "In reflections lets
   * have two sections, Daily and Periodical"). Periodical is whatever doesn't
   * come every day: the publications, and a reflection that names its own
   * slower cadence (The Average Episcopalian, monthly). The green→purple
   * gradient runs on through both, so the colours don't restart at the second
   * heading.
   */
  const isPeriodical = (e: Entry) => e.cadence === "weekly" || !!e.cadenceLabel;
  // Most-opened first inside each section; ties keep the list's own order.
  const byViews = (a: Entry, b: Entry) => viewsOf(b.key) - viewsOf(a.key);
  const daily = inGroup.filter((e) => !isPeriodical(e)).sort(byViews);
  const periodical = inGroup.filter(isPeriodical).sort(byViews);
  const sections = [
    { label: t("newsletters.daily", { defaultValue: "Daily" }), list: daily, from: 0 },
    { label: t("newsletters.periodical", { defaultValue: "Periodical" }), list: periodical, from: daily.length },
  ].filter((s) => s.list.length > 0);
  const manage = () => setLocation(group ? `/menu/newsletters/${group}/manage` : "/menu/newsletters/manage");

  /**
   * FOLLOW / UNFOLLOW — the same writes the customizer makes, nothing new.
   * The home layout is the one source of "followed": a key in `order` and not
   * in `hidden` is a card on the home, and useRhythmState reads exactly that
   * (owner: "the manage subscription needs to have its own UI, not just go to
   * shape my routine"). Follow = addHomeCard (append if missing, un-hide);
   * unfollow = put the key in `hidden`, which is how the customizer's
   * off-keys say "deliberately off" (NOT removeHomeCard, whose dropping-from-
   * order semantics are for revoking a feed's grant). Built on the EFFECTIVE
   * layout — the local cache when a save is still in flight — the way the
   * customizer's add path is, so a second toggle a moment later can't build
   * on a stale server copy. Same save split as commit(): a guest's PUT would
   * 401 forever, so guests cache locally.
   */
  const writeLayout = (l: HomeLayout) => {
    if (user && !isDeviceLocalGuest(user)) {
      // Same shape as customize-home's saveLayout mutation. The user query is
      // patched FIRST and refetched only once the PUT has settled: refetching
      // at once raced the PUT — the GET came back with the old layout, the
      // PUT then cleared the dirty flag, and the switch snapped back to off
      // (turning Taizé back on failed twice this way on the simulator).
      void qc.cancelQueries({ queryKey: ["/api/auth/me"] });
      qc.setQueryData(["/api/auth/me"], (curr: unknown) => {
        if (!curr || typeof curr !== "object") return curr;
        return { ...(curr as Record<string, unknown>), homeLayout: { order: l.order, hidden: l.hidden, v: l.v ?? HOME_LAYOUT_VERSION } };
      });
      saveHomeLayout(l).finally(() => { qc.invalidateQueries({ queryKey: ["/api/auth/me"] }); });
    } else {
      cacheHomeLayoutLocalOnly(l);
      qc.invalidateQueries({ queryKey: ["/api/auth/me"] });
    }
    bump((n) => n + 1);
  };
  /**
   * Every layout key on THIS page that is off goes into `hidden` on each write.
   * The server backfills every known key into `order` on save, and a key that
   * is merely absent comes back ON — Andrew's Version switched itself on
   * after a Taizé toggle that way (audit, 2026-09-04). Hidden governs.
   */
  const withOffKeysHidden = (l: HomeLayout, justTurnedOn?: string): HomeLayout => {
    const hidden = new Set(l.hidden);
    for (const e of entries) {
      if (e.subscribe || e.cadence !== group || e.key === justTurnedOn) continue;
      if (!isHomeCardOn(l, e.key)) hidden.add(e.key);
    }
    return { ...l, hidden: [...hidden] };
  };
  const setFollowed = (key: string, on: boolean) => {
    const cur = layoutNow();
    if (on) {
      const { layout, changed } = addHomeCard(cur, key);
      if (changed) writeLayout(withOffKeysHidden(layout, key));
      return;
    }
    if (cur.hidden.includes(key)) return;
    writeLayout(withOffKeysHidden({ ...cur, hidden: [...cur.hidden, key] }));
  };

  if (managing) {
    const row = (e: Entry) => (
      <ToggleRow
        key={e.key}
        emoji={e.emoji}
        label={e.title}
        description={e.followed
          ? t("newsletters.following", { defaultValue: "On your home · {{who}}", who: e.publisher })
          : (e.about ?? e.publisher)}
        enabled={e.followed}
        onToggle={() => (e.subscribe ? e.subscribe(!e.followed) : setFollowed(e.key, !e.followed))}
      />
    );
    const rows = inGroup;
    const word = group ? groupTitle(group) : t("menu.newsletters", { defaultValue: "Reflections" });
    return (
      <Layout bgPhoto={bgPhoto}>
        <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)" }}>
          <div style={{ maxWidth: 640, width: "100%", margin: "0 auto", color: WARM, fontFamily: FONT, paddingBottom: 48 }}>
            <button
              type="button"
              onClick={() => setLocation(group ? `/menu/newsletters/${group}` : "/menu/newsletters")}
              style={{ background: "none", border: "none", color: SAGE, fontFamily: FONT, fontSize: 13, cursor: "pointer", padding: 0, marginBottom: 14, display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              ← {word}
            </button>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
              {t("newsletters.manage", { defaultValue: "Manage subscriptions" })}
            </h1>
            <p style={{ fontSize: 14, color: SAGE, margin: "0 0 20px", lineHeight: 1.5 }}>
              {group === "daily"
                ? t("newsletters.manage_daily_sub", { defaultValue: "Switch a daily newsletter on and it gets a card on your home; off, and it comes off." })
                : group === "weekly"
                  ? t("newsletters.manage_weekly_sub", { defaultValue: "Switch a publication on and its newest issue waits on your home until you've read it." })
                  : t("newsletters.manage_all_sub", { defaultValue: "Switch one on and it gets a card on your home — a daily reading each morning, a publication whenever its newest issue arrives." })}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>{rows.map(row)}</div>
          </div>
        </div>
      </Layout>
    );
  }

  const groupLabel = group ? groupTitle(group) : t("menu.newsletters", { defaultValue: "Reflections" });
  return (
    <Layout bgPhoto={bgPhoto}>
      <style>{"@keyframes phoebe-reflections-in{from{opacity:0}to{opacity:1}}"}</style>
      <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)" }}>
        <div style={{ maxWidth: 640, width: "100%", margin: "0 auto", color: WARM, fontFamily: FONT, paddingBottom: 48 }}>
          {/* No "← Menu" on the top level (owner, 2026-12-10: "take out the back
              to menu at the top of menu"); a group still goes back to Reflections. */}
          {group && <button
            type="button"
            onClick={() => setLocation("/menu/newsletters")}
            // A block-level box with a 20px line, so the page starts on a whole pixel.
            style={{ background: "none", border: "none", color: SAGE, fontFamily: FONT, fontSize: 13, lineHeight: "20px", cursor: "pointer", padding: 0, marginBottom: 14, display: "flex", width: "fit-content", alignItems: "center", gap: 6 }}
          >
            ← {t("menu.newsletters", { defaultValue: "Reflections" })}
          </button>}

          {/* Title row — MenuHub's h1, with the one thing this page adds: the
              Manage link at the top right (owner: "somewhere on the page, like
              the top right, manage subscriptions"). */}
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
            <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
              {groupLabel} {group === "daily" ? "☀️" : group === "weekly" ? "🗓️" : "🌅"}
            </h1>
            {!noRoutine && <button
              type="button"
              onClick={manage}
              style={{ background: "none", border: "none", color: SAGE, fontFamily: FONT, fontSize: 13, lineHeight: "20px", cursor: "pointer", padding: 0, whiteSpace: "nowrap", textDecoration: "underline", textUnderlineOffset: 3 }}
            >
              {t("newsletters.manage", { defaultValue: "Manage subscriptions" })}
            </button>}
          </div>
          <p style={{ fontSize: 14, color: SAGE, margin: "0 0 20px", lineHeight: 1.5 }}>
            {group === "daily"
              ? t("newsletters.daily_sub", { defaultValue: "A word for today, from across the church." })
              : group === "weekly"
                ? t("newsletters.weekly_sub", { defaultValue: "The newest issue waits until you've read it." })
                : t("menu.newsletters_sub_long", { defaultValue: "Daily words and publications, from across the church." })}
          </p>

          {/* Each list is one compositing layer, as on home (DailyProgressBody):
              every card's frost is its own layer, and a shared origin lands
              them on the pixel grid together. */}
          {noRoutine ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
              {sections.map((s) => (
                <div key={s.label}>
                  {sectionHeader(s.label)}
                  <div className="flex flex-col gap-2" style={{ willChange: "transform" }}>{s.list.map((e, i) => card(e, s.from + i, inGroup.length))}</div>
                </div>
              ))}
            </div>
          ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            <div>
              {sectionHeader(t("newsletters.subscriptions", { defaultValue: "Subscriptions" }))}
              {subscribed.length > 0 ? (
                <div className="flex flex-col gap-2" style={{ willChange: "transform" }}>{subscribed.map((e, i) => card(e, i, subscribed.length))}</div>
              ) : (
                <p style={{ fontSize: 14, color: SAGE, margin: "6px 0 0", lineHeight: 1.5 }}>
                  {t("newsletters.none_yet", { defaultValue: "You're not following any yet. Pick some in Manage subscriptions and they'll have a card on your home." })}
                </p>
              )}
            </div>
            {others.length > 0 && (
              <div>
                {sectionHeader(t("newsletters.all", { defaultValue: "All" }))}
                <div className="flex flex-col gap-2" style={{ willChange: "transform" }}>{others.map((e, i) => card(e, i, others.length))}</div>
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
