import { CREATION_PRAYER_ENABLED } from "@/lib/creationFlag";
import { READING_PLANS_ENABLED } from "@/lib/readingPlanFlag";
import { useGuestMode } from "@/hooks/useGuestMode";

// ── The practices, as one list ───────────────────────────────────────────────
//
// What the Practices page lists, in its order, behind its gates, read by that
// page's cards (pages/menu-practices). It was lifted out of the page for the
// home's Practices ticker (2026-09-16), since taken out by the owner ("Take
// out the practice ticker"); a surface that needs the practice list again
// reads it from here rather than keeping a copy that could disagree
// (reference_second_renderer_drift).

export interface PracticeEntry {
  /**
   * This practice's key in lib/offline's registry, when the registry carries
   * it. Offline, the Practices page sorts on THIS, never the label — see
   * MenuHubItem.offlineKey for why titles can't be the contract.
   */
  offlineKey?: string;
  /** Its key in GET /api/me/practice-recent, which the Practices page sorts on. */
  recentKey?: string;
  emoji: string;
  label: string;
  sub: string;
  href: string;
  /** What the Practices search also matches: what's inside, not just the name. */
  keywords?: string;
}

/**
 * WHAT EACH PRACTICE IS, FOR SEARCH (owner, 2026-12-13: "have a search bar,
 * and each one of them, consider like not just the name, but what's in there,
 * or like for pray as you go, like guided scripture reflection"). Keyed by
 * href, never the label (labels are copy the owner edits by feel).
 */
const SEARCH_WORDS: Record<string, string> = {
  "/bcp/daily-office": "office morning prayer evening prayer midday noonday compline night prayer psalms canticles collects book of common prayer bcp liturgy hours",
  "/bcp/daily-office?mode=scripture": "bible lectionary readings lessons psalm gospel epistle old testament daily office readings scripture",
  "/prayers": "prayer library collects intercessions prayers for others petitions prayer book bcp search occasions",
  "/study-week": "quiz bible study sunday lectionary saints feasts learn questions points leaderboard streak",
  "/contemplation?begin=1": "silence silent prayer centering prayer meditation sit timer stillness quiet",
  "/lectio?read=1": "lectio divina sacred reading slow reading scripture meditation listen word",
  "/reading-plans": "reading plan bible plan days devotional",
  "/guided-prayer": "guided prayer pact praise ask confess thanks thanksgiving confession simple",
  "/examen": "examen ignatian review of the day consolation desolation evening reflection gratitude",
  "/reflect/payg": "pray as you go jesuit audio podcast guided scripture reflection listen daily meditation music",
  "/cobreathe": "breathing breath breath prayer creation nature together earth calm",
  "/creation-prayers": "climate creation earth environment season of creation care for creation",
  "/listening": "audio divina music song listening worship hymn spiritual listen",
  "/rosary": "rosary anglican rosary beads mysteries hail mary decade",
};

export function usePracticeDirectory(): PracticeEntry[] {
  // PUBLIC no-login version: a few rows still wait for an account, and
  // Breathing Together stays behind its own flag. See memory
  // "project_public_no_login". Audio Divina is NOT one of them any more
  // (owner, 2026-09-28) — see its entry below.
  const { isGuest } = useGuestMode();
  return [
    // Daily Offices leads the list.
    { offlineKey: "office", emoji: "📖", recentKey: "office", label: "Daily Offices", sub: "Morning, Midday and Evening Prayer, Compline", href: "/bcp/daily-office" },
    // Quick link straight to Forward Movement's daily-readings page (the
    // day's appointed psalm + lessons) — NOT Forward Day by Day (owner
    // correction: this was wired to FDD_TODAY_URL at first, but Daily
    // Scripture Reading means the daily-readings page). A plain external
    // open, no read-tracking (that's the side-anchor Daily Scripture
    // Readings card's job, not this quick link's).
    // Owner: a slideshow rather than a link out — the psalms said in
    // full first, then the three lessons, each opening in the reader.
    // (It was a plain external open of Forward Movement's readings page;
    // that page is still what the lessons themselves open into.)
    { offlineKey: "scripture", emoji: "📰", recentKey: "scripture", label: "Daily Scripture Reading", sub: "Today's appointed psalm & lessons", href: "/bcp/daily-office?mode=scripture" },
    // INTERCESSIONS (owner, 2026-12-10: "put the prayer card on that menu into
    // practices, and maybe call it intercessions"). The searchable prayer
    // library that was the BCP menu's "Prayers" card. No offlineKey: it
    // fetches the library from the server. Sits under Daily Scripture
    // Reading (owner: "put it under daily scripture readings").
    // ONE LINE. "— searchable" wrapped the sub onto a second line in the
    // Practices list, where every other row sits on one and the card grew to
    // match (owner, 2026-12-10, with a screenshot: "take out searchable so
    // that there isnt a second line of intercessions"). The search box is the
    // first thing on the page anyway; it did not need announcing.
    { emoji: "🕊️", label: "Intercessions", sub: "Every prayer, collect and intercession", href: "/prayers" },
    // The study week, open to everyone (owner, 2026-12-10).
    // ONE LINE (owner, 2026-12-12: "take out then four questions on the second
    // line so that it can be one line").
    { recentKey: "study", emoji: "📖", label: "Daily Quizzes", sub: "This Sunday's scripture and the week's saints", href: "/study-week" },
    // Owner: put Lectio Divina under Scripture Reading — same
    // lectionary source (today's Old Testament / New Testament /
    // Gospel), a different, slower way to sit with one of them.
    // Contemplation leads the rest of the list.
    // ?begin=1 — the SIT, not its statistics (owner, 2026-09-18: "when you hit
    // contemplation from the practice page, go to that into page where the
    // routine card would take you, not the stats page"). Bare /contemplation
    // opens the history, goal and tabs; ?begin=1 is the focused slide the
    // rhythm card, the widget and the goal notification all open — length,
    // Start, and the Breathing Together pill. No ?sit here: from Practices
    // there is no side to take a length from, so their own default stands.
    { offlineKey: "contemplation", emoji: "🕯️", recentKey: "contemplation", label: "Contemplation", sub: "Loving God in silence", href: "/contemplation?begin=1" },
    /**
     * ?read=1 — THE MENU ALWAYS OPENS THE PAGE, never the audio (owner,
     * 2026-10-04: "the lectio practice on the practice menu goes straight to
     * the audio instead of first going to the intro page with the scriptures
     * selections").
     *
     * /lectio hands straight off to the guided audio when the person's RULE
     * keeps lectio that way (pages/lectio's one-door redirect). That is right
     * for their own rhythm card — it is the practice they chose — but this is
     * the catalogue, where someone is coming to pick a reading. The page it
     * lands on carries the 🎧 Guided Lectio Divina pill, so the audio is one
     * tap away rather than unreachable.
     */
    { offlineKey: "lectio", emoji: "📜", recentKey: "lectio", label: "Lectio Divina", sub: "Meditate on today's readings", href: "/lectio?read=1" },
    // Novenas hidden for all users — see lib/novenaFlag.ts. The row that
    // stood here on 2026-09-23 came out again the same day ("take out
    // novenas"); it opened /novena-library.
    // Reading plans — behind READING_PLANS_ENABLED, which stays off until a
    // plan has been written and published in /admin/plans. The library is
    // empty by design on day one, and a row that opens onto nothing is worse
    // than no row. Opens the LIBRARY, not a plan: from the catalogue someone
    // is coming to choose one.
    ...(READING_PLANS_ENABLED ? [
      { offlineKey: "reading-plan", emoji: "📖", label: "Reading plans", sub: "A few days of reading, one day at a time", href: "/reading-plans" },
    ] : []),
    // PACT — Praise · Ask · Confess · Thanks. Side-less from here (no
    // ?side=), so it logs as a standalone practice rather than closing
    // out a morning/evening anchor.
    { offlineKey: "guided-prayer", emoji: "🙏🏽", label: "Simple Guided Prayer", sub: "Praise, ask, confess, give thanks", href: "/guided-prayer" },
    { offlineKey: "examen", emoji: "🌗", recentKey: "examen", label: "The Examen", sub: "Review the day with God", href: "/examen" },
    /**
     * PRAY AS YOU GO DAILY (owner, 2026-09-18: "Have pray as you ago availible
     * in practices as well", then "no we want it higher then the icons, like
     * after examen"). The Jesuits' daily session — music, a reading and
     * a few questions — played in Phoebe's own audio player, the same way its
     * reflection card opens it (pages/reflect-payg, [[project_payg_daily]]).
     *
     * NO offlineKey: it streams their audio, so with no connection it belongs
     * under "Not available" rather than being offered and failing. Open to
     * everyone, as the route itself is — their feed is public.
     */
    { emoji: "🙇🏽", recentKey: "payg", label: "Pray As You Go Daily", sub: "Guided prayer and reflection on scripture", href: "/reflect/payg" },
    // Guided courses now live in their own "Learn" menu tab.
    { offlineKey: "cobreathe", emoji: "🌍", recentKey: "cobreathe", label: "Breathing Together", sub: "Breathing together with God's creation", href: "/cobreathe" },
    // Prayers for the Climate sits at the bottom (behind CREATION_PRAYER_ENABLED).
    // The standalone "Breathing Together" devotion was removed per owner.
    ...(CREATION_PRAYER_ENABLED && !isGuest ? [
      { emoji: "🌍", label: "Prayers for the Climate", sub: "Collects, prayers & words on creation", href: "/creation-prayers" },
    ] : []),
    /**
     * VISIO DIVINA LIVES UNDER THIS SUNDAY NOW (owner, 2026-09-30: "Lets also
     * take out visio divina out of practice in both the menu and customizer,
     * we'll just have that under sunday").
     *
     * It was always a WEEKLY picture (project_visio_act_catalogue) sitting in
     * a list of daily practices. The This Sunday page already carries it —
     * "Meditate on an image for this Sunday", pages/this-sunday — and /visio
     * is unchanged for anyone who opens it directly.
     */
    /**
     * NO GATE AT ALL (owner, 2026-09-28: "we want audio divina to be open to
     * all users even if they are not logged in, just don't have the log").
     *
     * It has been gated twice over: `!isGuest` hid it from every ordinary
     * account, then `signedIn` hid it from the no-login version. Nothing in
     * the listening needs an account — the catalogues, the player and the
     * search are all public, and /listening itself was never gated — so what
     * was left was a row that named a practice anyone could do and then
     * refused to show it. The deck now simply leaves the LOG beat out for a
     * device-local guest (pages/listening), which is the one part that wanted
     * somewhere to write.
     *
     * ABOVE THE ROSARY (owner, 2026-09-18: "Move audio Divina above the
     * rosary"). It sat at the bottom of Practices before that.
     */
    { offlineKey: "listening", emoji: "🎧", recentKey: "listening", label: "Audio Divina", sub: "Music as a way of prayer", href: "/listening" },
    // BELOW VISIO (owner, 2026-09-18: "move the rosay bellow visio on the
    // practice page and option pages").
    // The Rosary — a guided walk through a set of mysteries, on Simple
    // Guided Prayer's own recipe. Open to everyone (owner). Sits beside
    // PACT because it is the same kind of thing: a shaped prayer you are
    // walked through rather than a reading.
    //
    // Its offline key was missing: lib/offline's registry has carried the
    // Rosary as bundled since aeb89d8c (2026-09-07), a day after this list
    // learned to split offline, so the Practices page filed it under "Not
    // available" while /offline listed it as kept.
    { offlineKey: "rosary", emoji: "📿", recentKey: "rosary", label: "The Rosary", sub: "Pray the mysteries, a decade at a time", href: "/rosary" },
    /**
     * PRAYING WITH ICONS IS NOT LISTED HERE (owner, 2026-10-01: "I told you to
     * take out Praying with Icons and Haigriphies from the practices menu").
     * The practice itself is untouched: /icon-prayer works, and the customizer
     * still offers it as an addable practice, so a person who chose it keeps
     * it. Only the menu row goes - it is not a rhythm card by default and the
     * list was the wrong front door for it.
     */
    /**
     * Sacred Image Doom Scroll — owner, 2026-09-18: "also have Sacred Image
     * Doom Scroll be a listed practice". It already had a ticker pill, whose
     * note said the Practices page had not been asked about; now it has.
     * Same door either way (/icon-prayer?gallery=1), so the two can't drift.
     * The name is the owner's, and it is the joke the practice is built on.
     */
    // Renamed Sacred Image Browser (owner, 2026-09-18: "Call the sacred image
    // scroll Sacred Image Browser"). The done screen still says "instead of doom
    // scrolling": that is what the practice is set against, not its name.
    // OFF THE PRACTICES PAGE (owner, 2026-09-18: "Take out sacred image
    // browser from the practice page"). The gallery itself still opens from
    // Praying with Icons (/icon-prayer?gallery=1).
    // NO SPIRITUALS ROW (owner, 2026-09-05: "take out reading and
    // spirituals from the practices ... both on the main practice page
    // and in the customizer"). The practice itself and /spirituals still
    // exist — see lib/spiritualsFlag.ts — but nothing links to it here.
    /**
     * HAGIOGRAPHIES IS NOT IN THIS MENU - BUT IS IN THE CUSTOMIZER (owner,
     * 2026-10-01: "I told you to take out ... Haigriphies from the practices
     * menu, though haigriophies could be selected in the customizer").
     *
     * His two asks that evening were one split decision and the first reversal
     * over-restored it: "make haigriohpies a reflection practice again, and in
     * customizer" put the practice back where it is CHOSEN, and the menu row
     * came back with it by mistake. So: the customizer's Learn-step switch,
     * the default seed, and useRhythmState's hagiographyShown gate (only on
     * days the calendar keeps a commemoration) all stay; this list does not
     * carry it. The feast line under the date and /saints still open a life.
     * See [[reference_hagiography_today_only]].
     */
    /**
     * TAIZÉ SATURDAY PRAYER IS NO LONGER LISTED (owner, 2026-09-30: "Take out
     * Taize Saturday out of practices"). It was the last row here from
     * 2026-09-19 — the community's own sung evening prayer, streamed live.
     *
     * The page at /taize-prayer stays and still works; it simply is not
     * offered from this list any more. Of Taizé's four things, what Phoebe
     * still names is Brother Matthew's written daily prayer (a reflection
     * source, and the Pray card's fourth row) and the Taizé Songs in Audio
     * Divina — see memory "project_taize_four_things".
     */
  ].map((p) => ({ ...p, keywords: SEARCH_WORDS[p.href] }));
}
