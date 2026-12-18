import { useMemo, useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Layout } from "@/components/layout";
import { PracticeCard, rhythmGradientRgb } from "@/components/DailyProgressBody";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { getDay, readLesserFeastsPref } from "@/lib/liturgical/calendar";
import { getOfficeCacheEntry } from "@/lib/officeOfflineCache";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { useSundayCommentaries } from "@/lib/sundayCommentaries";
import { sundayLectionaryQuery, type SundayLectionary as Sunday, type SundayTrack as Track } from "@/lib/sundayLectionary";
import { useBibleStudy, hasStudy, studyPartUrl } from "@/lib/bibleStudy";
import { openExternalThenMarkRead } from "@/lib/openExternal";
import { markStudyStepDone, useStudyStepsDone, useStudyWeek, questionsFor, isQuizLocked } from "@/lib/studyWeek";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest } from "@/lib/queryClient";
import { useInViewOnce } from "@/hooks/useInViewOnce";
import { useSplashCleared } from "@/hooks/useSplashCleared";

/**
 * /this-sunday — under Learn (owner, 2026-09-04): "a menu option that says
 * This Sunday. You click on it, and the first card says Sunday readings … the
 * same exact UI [as the Daily Scripture Readings practice] … for the upcoming
 * Sunday. The second one is Visio Divina … 'meditate on an image for this
 * Sunday'. The third one is scripture commentary from Yale … 'Dr. Andrew
 * McGowan's commentary on the lectionary' … only for admins right now."
 *
 * The Daily Scripture Readings practice opens Forward Movement's page in
 * Phoebe's reader; Sunday readings opens the coming Sunday's lectionarypage.net
 * page in that same reader — nothing new drawn. The cards are the home's own
 * PracticeCard on the green ramp, as the Newsletters pages use them.
 */

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', system-ui, sans-serif";

/**
 * LAST SUNDAY'S PREACHING (owner, 2026-12-17: "at the bottom last Sunday, and
 * have three podcasts. We have the National Cathedral podcast, the sermon, two
 * other ones there that they can listen to").
 *
 * NAMED HERE, not taken from the registry's `sermons` publisher group, because
 * the owner then struck one of that group's three: "Take out mike angel" — St.
 * Michael and All Angels, whose sermons that week were preached by the Rev.
 * Mike Angell. Reading the group would have put it straight back, and editing
 * the group would also change the Sermons menu page and the home's Reflections
 * ticker, which were not asked about. Grace Church in New York takes the third
 * seat so there are still three; it is already in the catalogue.
 */
const LAST_SUNDAY_SHOWS = [
  // Grace Church in New York came out on the owner's word (2026-12-18: "Take
  // out Grace Church in New YOrk"); its feed and show page are untouched.
  "national-cathedral-sermons",
  "st-john-divine",
  // Owner, 2026-12-17: "Can you include SSJE sermons in last sunday". The
  // Brothers preach EVERY day, so this feed's newest item is usually a
  // weekday homily — see lastSundaySermon, which prefers the Sunday one.
  "ssje-sermons",
] as const;

/**
 * THE CHURCH, SHORT ENOUGH FOR THE CARD. A PracticeCard title has about 195px
 * at 14.5px semibold, and the feeds' own `artist` runs past it: "Society of
 * Saint John the Evangelist" truncates mid-word. Only the names that don't fit
 * are named here; everything else keeps the feed's.
 */
const CHURCH_NAME: Record<string, string> = {
  // Owner, 2026-12-18: "Call SSJE Monks" — the Brothers by what they are,
  // not by four initials, and short enough for a card title.
  "ssje-sermons": "SSJE Monks",
};

type ShowEpisode = { id: string; title: string; publishedAt: string | null; preacher?: string | null; sermon?: boolean };
type ShowResponse = {
  show: { slug: string; title: string; artist: string };
  episodes: ShowEpisode[];
  unavailable?: boolean;
};

/**
 * ONE SHORT LINE UNDER THE CHURCH: what was preached, or who preached it.
 *
 * NOT the publish date — the Cathedral posts on the Monday, so "December 14"
 * under a sermon preached on the 13th is simply wrong, and the section header
 * already says which Sunday. And not the raw title either, because a card has
 * about 195px for this line and these feeds pad their titles with the date at
 * one end or the other: "December 13, 2026 Sunday Sermon: The Rev. Spencer
 * Brown" truncates to the date, and Grace Church writes "Special Agents of God
 * | December 13, 2026". So: the preacher where the server could parse one
 * (sermonMeta), else the title with the feed's date furniture taken off.
 */
function sermonLine(ep: ShowEpisode): string {
  if (ep.preacher) return ep.preacher;
  let title = (ep.title ?? "").trim();
  // "… Sunday Sermon: The Rev. Spencer Brown" → the name.
  const after = /sermon\s*[:\u2013\u2014-]\s*(.+)$/i.exec(title);
  if (after?.[1]) title = after[1]!.trim();
  // SSJE: "The Joy of Christ – Br. Jack Crowley" → what was preached. The
  // preacher's name is the longer half and would crowd out the title.
  title = title.replace(/\s*[\u2013\u2014-]\s*(?:Br\.|Fr\.|The Rev\.|The Very Rev\.|Bishop)\s+.+$/, "").trim();
  // "Special Agents of God | December 13, 2026" → drop the trailing date.
  title = title.replace(/\s*[|\u2013\u2014-]\s*[A-Z][a-z]+ \d{1,2},? \d{4}\s*$/, "").trim();
  return title;
}

/**
 * LAST SUNDAY'S SERMON, where the feed has one.
 *
 * Three of these churches post only on Sundays, so the newest sermon IS the
 * Sunday sermon. SSJE preaches daily, so on a Wednesday its newest item is
 * Tuesday's homily — under a header that says "Last Sunday" that is simply
 * the wrong sermon. So: the newest sermon published ON a Sunday, and only if
 * no episode in the window was, the newest sermon at all (a feed that stamps
 * its items with the Monday it posted them keeps working).
 */
function lastSundaySermon(episodes: ShowEpisode[] | undefined): ShowEpisode | undefined {
  const sermons = (episodes ?? []).filter((e) => e.sermon !== false);
  const onSunday = sermons.find((e) => {
    if (!e.publishedAt) return false;
    const d = new Date(e.publishedAt);
    return !Number.isNaN(d.getTime()) && d.getDay() === 0;
  });
  return onSunday ?? sermons[0];
}

/**
 * A SECTION THAT CASCADES IN (owner, 2026-12-17: "Cascade the sund sections"),
 * on the home's recipe — HomeLearnSection's `enterUp`, and the same two gates:
 *
 *  - `useInViewOnce` so the cascade plays when the section is reached, and so
 *    a section whose node arrives on a LATER render still gets an observer
 *    (hooks/useInViewOnce has the long note on why framer's useInView can't).
 *  - `useSplashCleared` so a deep link that lands here at launch doesn't spend
 *    the cascade behind the native splash. On the web it is already true.
 *
 * OPACITY ONLY, never travel: a y that ends on a fraction re-rasterises every
 * card's hairline border (reference: the page-rise snap, layout.tsx 2026-09-14).
 *
 * `initial: false` once shown is what keeps the Scripture Study list from
 * re-fading: that list is KEYED on where the readings came from, so it
 * remounts when they arrive, and a fresh `initial: { opacity: 0 }` would run
 * the whole cascade a second time over cards the reader is already looking at.
 */
function useCascade(amount?: number) {
  const [ref, inView] = useInViewOnce(amount);
  const splashCleared = useSplashCleared();
  const shown = inView && splashCleared;
  const enter = (i: number) => ({
    initial: shown ? (false as const) : { opacity: 0 },
    animate: { opacity: shown ? 1 : 0 },
    transition: {
      duration: 0.55,
      ease: [0.16, 1, 0.3, 1] as [number, number, number, number],
      delay: shown ? Math.min(i * 0.1, 1.2) : 0,
    },
  });
  return { ref, enter };
}

function sundayLabel(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y!, (m ?? 1) - 1, d ?? 1);
  return date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

export default function ThisSundayPage() {
  const { t } = useTranslation();
  const [, setLocation] = useLocation();
  const bgPhoto = useMemo(() => (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null), []);

  // Shared with the Menu, which warms it (lib/sundayLectionary).
  const sundayQ = useQuery<Sunday | null>(sundayLectionaryQuery);
  const sunday = sundayQ.data ?? null;

  // Track 1 / Track 2 (owner: "a Track A or B toggle on the opening page that
  // would affect what readings are in the deck"). Only offered when the RCL
  // appoints two; the deck reads ?track=.
  const [track, setTrack] = useState<1 | 2>(1);
  const chosen: Track | null = sunday ? (track === 2 && sunday.track2 ? sunday.track2 : sunday.track1) : null;
  // The liturgical day as the home would name it on that Sunday, and the
  // Proper (owner, 2026-09-04: "list the liturgical day like it would be on
  // the home screen if it was Sunday, and what Proper").
  const liturgicalLine = useMemo(() => {
    if (!sunday) return null;
    const [y, m, d] = sunday.sundayDate.split("-").map(Number);
    const day = getDay(new Date(y!, (m ?? 1) - 1, d ?? 1), { observeLesserFeasts: readLesserFeastsPref() });
    const proper = /prop(\d+)/i.exec(sunday.url ?? "")?.[1];
    return { name: day.name, proper: proper ? `Proper ${proper}` : null };
  }, [sunday]);
  /**
   * WHAT THE SAVED DECK KNOWS, when the lectionary call can't be made.
   *
   * The page always rendered its cards, so Begin worked offline and the deck
   * read its saved copy — but the blurb sat on "Finding the readings…" for
   * good, and hasTrack2 comes from this query, so a reader with BOTH tracks on
   * the phone was only ever offered Track 1. The decks carry everything needed
   * to say it: their officeDay names the Sunday and whether a second track
   * exists, and their title slides name the readings.
   */
  const [savedSunday, setSavedSunday] = useState<{ date: string; readings: string; hasTrack2: boolean } | null>(null);
  useEffect(() => {
    if (sunday) return;
    let cancelled = false;
    void (async () => {
      const date = nextSundayYmdNY();
      const read = (t: "1" | "2") => getOfficeCacheEntry({ mode: "sunday", date, confession: "", track: t }) as Promise<{
        slides?: Array<{ type?: string; title?: string }>;
        officeDay?: { sundayDate?: string | null; hasTrack2?: boolean };
      } | null>;
      const [t1, t2] = await Promise.all([read("1"), read("2")]);
      const deck = t1 ?? t2;
      if (cancelled || !deck) return;
      const readings = (deck.slides ?? [])
        .filter((sl) => typeof sl.type === "string" && sl.type.includes("title") && sl.title)
        .map((sl) => sl.title!)
        .join(" · ");
      // ONLY the deck's own flag says whether this Sunday has two tracks.
      // "A deck exists at the track-2 key" does not: /api/office/sunday serves
      // track 1's slides for ?track=2 when the Sunday has one track
      // (assembleScriptureReading, `track === 2 && tracks.track2 ? … : track1`),
      // so the offline walk saves a track-2 deck every week and `!!t2` was
      // always true — a Track 1/2 row on a one-track Sunday whose Track 2 tap
      // changed nothing (audit, 2026-09-16).
      setSavedSunday({ date: deck.officeDay?.sundayDate ?? date, readings, hasTrack2: !!deck.officeDay?.hasTrack2 });
    })();
    return () => { cancelled = true; };
  }, [sunday]);

  // The live answer decides once it is here; the saved decks only speak for
  // the Sunday while it is not. (They used to be OR'd, so a stale saved flag
  // kept the row up after the live answer said one track.)
  const hasTrack2 = sunday ? !!sunday.track2 : !!savedSunday?.hasTrack2;
  // The two commentaries — which post is THIS Sunday's, and how each opens
  // and marks read — live in lib/sundayCommentaries, shared with the home's
  // Explore row. The Sunday this page shows is the one it looks up.
  const commentaries = useSundayCommentaries(sunday?.sundayDate ?? savedSunday?.date ?? null);
  /**
   * THE WEEK'S BIBLE STUDY, in its own section below the cards (owner,
   * 2026-12-09: "have a section that says study, and then three cards, one
   * that displays each section in a reader").
   *
   * Its own section rather than three more cards on the list above: those are
   * things to DO this week, one each, and these three are one thing in three
   * movements that a group works through in order. The section stands down
   * entirely when the coming Sunday's study hasn't been published yet — the
   * server answers with no parts rather than last week's.
   */
  const studyDate = sunday?.sundayDate ?? savedSunday?.date ?? null;
  const { data: study } = useBibleStudy(studyDate);
  const studyParts = hasStudy(study) ? (study?.parts ?? []) : [];
  const studyDone = useStudyStepsDone(studyDate);
  /**
   * "TAKE QUIZ" AT THE FOOT OF THE READER (owner, 2026-12-12: "we click big
   * picture, then the reader comes up. At the bottom of the reader … a button
   * that says take quiz"). Offered when that movement's quiz is written and
   * its day has come — the same lock the Daily Quizzes keep.
   */
  const week = useStudyWeek(studyDate);
  const { user } = useAuth();
  /**
   * Last Sunday's sermons — see LAST_SUNDAY_SHOWS. The same per-show endpoint
   * (and the same server cache) the Sermons page and the show pages use,
   * asked only twelve deep: a feed carries other things between Sundays and
   * we want the newest that IS a sermon. Kept for the hour, because a sermon
   * preached on Sunday does not change.
   */
  const sermonFeeds = useQueries({
    queries: LAST_SUNDAY_SHOWS.map((slug) => ({
      queryKey: [`/api/podcasts/show/${slug}`, "last-sunday"],
      queryFn: () => apiRequest("GET", `/api/podcasts/show/${slug}?limit=12`) as Promise<ShowResponse>,
      staleTime: 60 * 60_000,
    })),
  });
  const sermons = sermonFeeds
    .map((q) => {
      const d = q.data;
      if (!d || d.unavailable) return null;
      // `sermon: false` is the server's own mark for a feed item that is not
      // a sermon (a two-minute Prayer for the Day, an hour-long vigil).
      const ep = lastSundaySermon(d.episodes);
      return ep
        ? { slug: d.show.slug, church: CHURCH_NAME[d.show.slug] ?? (d.show.artist || d.show.title), ep }
        : null;
    })
    .filter((x): x is { slug: string; church: string; ep: ShowEpisode } => !!x);
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;
  const quizFor = (part: string): { label: string; run: () => void } | undefined => {
    const step = week.plan?.days.find((d) => (d.kind === "quiz" || d.kind === "both") && d.part === part);
    if (!studyDate || !step || !questionsFor(week, step).length || isQuizLocked(studyDate, step, isAdmin)) return undefined;
    return { label: "Take quiz", run: () => setLocation(`/study-quiz?date=${studyDate}&part=${part}&back=${encodeURIComponent("/this-sunday")}`) };
  };
  // One gate per section, so each cascades as it is reached rather than all
  // three playing while only the first is on screen. A low threshold on the
  // study list: it is the tallest, and 25% of it is most of a phone screen.
  const studyCascade = useCascade(0.05);
  const moreCascade = useCascade(0.05);
  const lastCascade = useCascade(0.05);
  const readingsLine = chosen
    ? [chosen.ot, chosen.psalm, chosen.nt, chosen.gospel].filter(Boolean).join(" · ")
    : (savedSunday?.readings ?? "");
  const sundayLine = sunday
    ? [sunday.name ?? sundayLabel(sunday.sundayDate), readingsLine].filter(Boolean).join(" · ")
    : savedSunday
      ? [sundayLabel(savedSunday.date), readingsLine].filter(Boolean).join(" · ")
      : t("this_sunday.loading", { defaultValue: "Finding the readings…" });

  const cards = [
    {
      key: "readings", emoji: "📖",
      title: t("this_sunday.readings", { defaultValue: "Sunday readings" }),
      blurb: sundayLine,
      cta: t("rhythm.begin", { defaultValue: "Begin" }),
      // The Daily Scripture Reading deck (owner: "just like the Daily Scripture
      // Reading UI … bar at the bottom"), fed with this Sunday's track.
      open: () => setLocation(`/bcp/daily-office?mode=sunday&track=${track}`),
    },
    {
      // Owner (2026-09-16): Lectio Divina on any of this Sunday's readings, in
      // the daily Lectio's own deck, "above the visio divina card". Carries
      // the track so the picker offers the readings this page is showing.
      key: "lectio", emoji: "📜",
      title: t("this_sunday.lectio", { defaultValue: "Lectio Divina" }),
      blurb: t("this_sunday.lectio_sub", { defaultValue: "Meditate on this Sunday's readings" }),
      cta: t("rhythm.begin", { defaultValue: "Begin" }),
      open: () => setLocation(`/lectio?sunday=1&track=${track}`),
    },
    {
      key: "visio", emoji: "🖼️",
      title: t("this_sunday.visio", { defaultValue: "Visio Divina" }),
      blurb: t("this_sunday.visio_sub", { defaultValue: "Meditate on an image for this Sunday" }),
      cta: t("rhythm.begin", { defaultValue: "Begin" }),
      open: () => setLocation("/visio"),
    },
    ...commentaries.map((c) => ({
      key: c.key, emoji: c.emoji,
      // "this_sunday.commentary", ".living_church", ".salt"
      title: t(`this_sunday.${c.key.replace("-", "_")}`, { defaultValue: c.title }),
      blurb: t(`this_sunday.${c.key.replace("-", "_")}_sub`, { defaultValue: c.blurb }),
      cta: t("rhythm.read", { defaultValue: "Read" }),
      open: c.open,
    })),
  ];

  return (
    <Layout bgPhoto={bgPhoto}>
      <div style={{ position: "relative", isolation: "isolate", minHeight: "var(--app-dvh)" }}>
        <div style={{ maxWidth: 640, width: "100%", margin: "0 auto", color: WARM, fontFamily: FONT, paddingBottom: 48 }}>
          {/* No "← Menu" (owner, 2026-12-10: "take out the back to menu at the
              top of menu"). */}
          <h1 style={{ fontSize: 30, fontWeight: 800, margin: "0 0 4px", letterSpacing: "-0.02em" }}>
            {t("this_sunday.title", { defaultValue: "This Sunday" })} 🗓️
          </h1>
          {/* THE SUNDAY BY NAME (owner, 2026-12-12: "this Sunday, third Sunday
              of Advent"), then its date and Proper. */}
          {liturgicalLine?.name && (
            <p style={{ fontSize: 19, fontWeight: 600, color: WARM, margin: "0 0 2px", lineHeight: 1.3 }}>{liturgicalLine.name}</p>
          )}
          <p style={{ fontSize: 14, color: SAGE, margin: "0 0 20px", lineHeight: 1.5 }}>
            {sunday
              ? [sundayLabel(sunday.sundayDate), liturgicalLine?.proper].filter(Boolean).join(" · ")
              : t("this_sunday.sub_loading", { defaultValue: "The coming Sunday — its readings, an image, and a word on them." })}
          </p>
          {hasTrack2 && (
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
              {([1, 2] as const).map((n) => {
                const on = track === n;
                return (
                  <button key={n} type="button" onClick={() => setTrack(n)}
                    style={{ flex: 1, background: on ? "rgba(46,107,64,0.45)" : "rgba(200,212,192,0.06)", border: `1px solid ${on ? "rgba(168,197,160,0.6)" : "rgba(200,212,192,0.18)"}`,
                      color: WARM, fontFamily: FONT, fontSize: 14, fontWeight: on ? 700 : 500, borderRadius: 999, padding: "9px 0", cursor: "pointer" }}>
                    {t(n === 1 ? "this_sunday.track1" : "this_sunday.track2", { defaultValue: n === 1 ? "Track 1" : "Track 2" })}
                  </button>
                );
              })}
            </div>
          )}
          {/* One compositing layer for the list, as on home (DailyProgressBody):
              each card's frost is its own layer, and a shared origin lands
              them on the pixel grid together.

              REBUILT WHEN THE READINGS ARRIVE (keyed on where they came from).
              Opened before the answer, the page paints "Finding the readings…";
              the answer then adds the Track row above, moving the list, in the
              same frame the first card's blurb changes, and WebKit moves the
              cards' composited layers without repainting that text. "Finding
              the readings…" stayed on screen under the loaded subtitle
              (2026-09-15). It happens without the list's layer too, and on a
              one-track Sunday a reserved Track row would collapse and move the
              list just the same. New layers are painted whole where they land:
              measured on the Simulator, the right blurb in every frame after
              the move, card to card still 231 device px. */}
          {/* ORDER (owner, 2026-12-10: "Lets have sunday readings first, then
              have these three, then a little gap and the rest of these"):
              Sunday readings and the study's three movements together, then
              a gap, then Lectio, Visio and the commentaries. */}
          {/* TWO SECTIONS (owner, 2026-12-12: "do a header scripture study
              with a line, just like we do home screen headers, and then …
              more … divider line, and then do the 5 other ones") — the
              home's header recipe (HomeLearnSection / DailyProgressBody). */}
          <div ref={studyCascade.ref}>
            <motion.div {...studyCascade.enter(0)}>
              <SectionHeader label={t("this_sunday.section_study", { defaultValue: "Scripture Study" })} />
            </motion.div>
          <div key={sunday ? "live" : savedSunday ? "saved" : "loading"} style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
            {cards.slice(0, 1).map((c) => (
              <motion.div key={c.key} {...studyCascade.enter(1)}>
              <PracticeCard
                key={c.key}
                emoji={c.emoji}
                title={c.title}
                blurb={c.blurb}
                cta={c.cta}
                done={false}
                doneCta={c.cta}
                rgb={rhythmGradientRgb(0, 1 + studyParts.length)}
                onClick={c.open}
                pulseOnLoad={false}
              />
              </motion.div>
            ))}
                {studyParts.map((p, i) => (
                  <motion.div key={p.key} {...studyCascade.enter(i + 2)}>
                  <PracticeCard
                    key={p.key}
                    emoji={p.key === "big" ? "🔍" : p.key === "deeper" ? "📖" : "🕯️"}
                    // "Scripture: Big Picture" … (owner, 2026-12-12: "write
                    // scripture, big picture, scripture, deeper meaning,
                    // scripture, invitation") over the passage the study is
                    // on — the book named on the card, not just inside it.
                    // Card lines truncate: the longest, "Scripture: Deeper
                    // Meaning", measures ~182px at 14.5px semibold, inside the
                    // 195px of room on a 15/16 and 204 on a 17 Pro.
                    title={`Scripture: ${p.title}`}
                    blurb={[study?.wordRef?.trim(), p.minutes ? `${p.minutes} min` : null].filter(Boolean).join(" · ") || "The Episcopal Church"}
                    cta={t("rhythm.read", { defaultValue: "Read" })}
                    // CHECKED ONCE READ (owner, 2026-12-10: "when they have
                    // read one of the studies, have it checked"). Marked when
                    // the reader closes; kept on this device with the study
                    // week's own progress (lib/studyWeek), so both agree.
                    done={!!studyDate && studyDone.has(`${p.key}-read`)}
                    doneCta={t("rhythm.read_again", { defaultValue: "Read again" })}
                    rgb={rhythmGradientRgb(i + 1, 1 + studyParts.length)}
                    /**
                     * THE TAIZÉ MODEL (owner, 2026-12-09): the publisher's own
                     * page, in Phoebe's reader, landed on this movement — not
                     * their words re-set inside the app. "Done" at the top
                     * (owner, 2026-12-12: "instead of back at the top, have it
                     * say done").
                     */
                    onClick={() => {
                      if (!study) return;
                      openExternalThenMarkRead(studyPartUrl(study, p, undefined, true), () => {
                        if (studyDate) markStudyStepDone(studyDate, `${p.key}-read`);
                      }, { reader: true, action: quizFor(p.key) });
                    }}
                    pulseOnLoad={false}
                  />
                  </motion.div>
                ))}
          </div>
          </div>

          <div ref={moreCascade.ref}>
          <motion.div {...moreCascade.enter(0)} style={{ marginTop: 28 }}>
            <SectionHeader label={t("this_sunday.section_more", { defaultValue: "More" })} />
          </motion.div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
            {cards.slice(1).map((c, i) => (
              <motion.div key={c.key} {...moreCascade.enter(i + 1)}>
              <PracticeCard
                key={c.key}
                emoji={c.emoji}
                title={c.title}
                blurb={c.blurb}
                cta={c.cta}
                done={false}
                doneCta={c.cta}
                rgb={rhythmGradientRgb(i, cards.length - 1)}
                onClick={c.open}
                pulseOnLoad={false}
              />
              </motion.div>
            ))}
          </div>
          </div>

          {/* LAST SUNDAY — the preaching, after this coming Sunday's readings.
              Hidden entirely when no feed could be read, rather than showing a
              header over nothing. */}
          {sermons.length > 0 && (
            <div ref={lastCascade.ref}>
              <motion.div {...lastCascade.enter(0)} style={{ marginTop: 28 }}>
                <SectionHeader label={t("this_sunday.section_last", { defaultValue: "Last Sunday" })} />
              </motion.div>
              <motion.p {...lastCascade.enter(0)} style={{ fontSize: 13.5, color: SAGE, margin: "-2px 0 12px", lineHeight: 1.5 }}>
                {t("this_sunday.section_last_sub", { defaultValue: "Sermons preached on the Sunday just past." })}
              </motion.p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, willChange: "transform" }}>
                {sermons.map((src, i) => (
                  <motion.div key={src.slug} {...lastCascade.enter(i + 1)}>
                  <PracticeCard
                    key={src.slug}
                    emoji="🎙️"
                    title={src.church}
                    /* What was preached, or who preached it — see sermonLine. */
                    blurb={sermonLine(src.ep)}
                    cta={t("this_sunday.listen", { defaultValue: "Listen" })}
                    done={false}
                    doneCta={t("this_sunday.listen", { defaultValue: "Listen" })}
                    rgb={rhythmGradientRgb(i, sermons.length)}
                    /* Straight to that sermon, not the church's whole list:
                       the show page plays `?ep=` on open. */
                    onClick={() => setLocation(`/podcasts/show/${src.slug}?ep=${encodeURIComponent(src.ep.id)}`)}
                    pulseOnLoad={false}
                  />
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

function SectionHeader({ label }: { label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
      <h3 style={{ fontSize: 18, fontWeight: 600, color: WARM, fontFamily: FONT, margin: 0, lineHeight: 1.4 }}>{label}</h3>
      <div style={{ flex: 1, height: 1, background: "rgba(200,212,192,0.15)" }} />
    </div>
  );
}
