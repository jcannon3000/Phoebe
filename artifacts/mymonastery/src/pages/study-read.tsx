import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useBibleStudy, studyPartUrl, studySection, type StudyPartKey } from "@/lib/bibleStudy";
import { bibleUrl } from "@/lib/bibleGatewayUrl";
import { openOfficeReading, preloadExternal } from "@/lib/openExternal";
import { RouteFallback } from "@/components/RouteFallback";
import { markStudyStepDone, PART_TITLE, CARD_NAME, studyHaptic, useStudyWeek, useStudyStepsDone, dayInfo, isQuizLocked, type PlanDay, saintDayTitle } from "@/lib/studyWeek";
import { nextSundayYmdNY } from "@/lib/sundayDate";
import { PhoebeSays } from "@/components/PhoebeSays";
import { useAuth } from "@/hooks/useAuth";
import { useSaintsCourse, findLesson, useLessonQuiz, markLessonDone, COURSE_PATH, COURSE_NAME } from "@/lib/saintsCourse";
import { isNativeShell } from "@/lib/isNativeShell";
import { findPresenceLesson, presenceBites, presencePartUrl, presenceQuizHref, usePresenceDone, PRESENCE_COURSE_PATH, PRESENCE_READER_TITLE } from "@/lib/presenceCourse";
import { toast } from "@/hooks/use-toast";
import { useGospelTrivia, gospelQuizHref, GOSPEL_NAME, GOSPEL_MAX_POINTS } from "@/lib/gospelTrivia";

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const FONT = "'Space Grotesk', sans-serif";

/** How many parts a Brother Lawrence lesson is read in, as Phoebe says it. */
const COUNT_WORDS: Record<number, string> = { 2: "two", 3: "three", 4: "four", 5: "five", 6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten", 11: "eleven", 12: "twelve" };

/** `k`: a Brother Lawrence part, 1-based. */
type Slide = { kind: "intro" | "word" | "study" | "life" | "part"; k?: number };

/**
 * A READING DAY OF THE STUDY WEEK (owner, 2026-12-10: "just like how lectio
 * divina brings together the reader of the passage with in phoebe slides,
 * show whatever reading the the studies are refencing beofre you show the
 * study").
 *
 * Four beats: what today is; the passage the study is on (oremus, in the
 * reader, as Lectio opens it); the day's movement of the study (the
 * publisher's page in the reader, dressed by readerJS's studyPick); done. The
 * reader's own Back / Next pill moves this deck, the same events Lectio
 * listens to. See lib/studyWeek.
 */
export default function StudyReadPage() {
  const [, setLocation] = useLocation();
  const search = useSearch();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const sundayDate = params.get("date") || "";
  const part = (params.get("part") || "big") as StudyPartKey;
  const saintMd = params.get("saint");
  /**
   * A SAINTS COURSE LESSON (owner, 2026-12-12) — lib/saintsCourse. The same
   * shape as a feast day, untied from its date: no week, no lock.
   */
  const lessonSlug = params.get("lesson");
  const course = useSaintsCourse();
  const found = findLesson(course.data?.units, lessonSlug);
  /**
   * A BROTHER LAWRENCE LESSON (owner, 2026-12-19: "short bites that they read
   * one at a time. And then take a quiz on, like it's a Duolingo module") —
   * lib/presenceCourse. A section of the book, a part to a slide, each part
   * a page in the reader; the reader's Next walks them in place (`next.then`)
   * and its Next on the last is the quiz. On the web the parts open in this
   * tab, with the reader's bar and pill drawn by the page (?web=1).
   */
  const presenceSlug = lessonSlug ? null : params.get("presence");
  const presence = findPresenceLesson(presenceSlug);
  const presenceParts = presence ? presenceBites(presence.lesson.slug) : 0;
  const presenceDone = usePresenceDone();
  useEffect(() => { if (presenceSlug && !presence) setLocation(PRESENCE_COURSE_PATH); }, [presenceSlug, presence, setLocation]);
  /**
   * THE DAILY GOSPEL TRIVIA (owner, 2026-12-20: "show it first in oremus, or
   * if it's web, tell them it's going to open and then open the tab and come
   * back and do the gospel trivia") — lib/gospelTrivia. Phoebe says what it
   * is, then the Gospel on oremus, then its quiz: the scripture slide alone.
   */
  const gospelDay = lessonSlug || presenceSlug ? null : params.get("gospel");
  const gospel = !!gospelDay;
  const gt = useGospelTrivia(gospelDay);
  const gospelDone = useStudyStepsDone(gt.data?.sundayDate ?? null);
  const isLife = !!saintMd || !!lessonSlug;
  const home = presenceSlug ? PRESENCE_COURSE_PATH : lessonSlug ? COURSE_PATH : gospel ? "/menu/learn" : "/study-week";
  const { user } = useAuth();
  const isAdmin = !!(user as { isSuperAdmin?: boolean } | null)?.isSuperAdmin;

  const { data: study } = useBibleStudy(sundayDate || null);
  const week = useStudyWeek(sundayDate || null);
  const dayDoneSet = useStudyStepsDone(sundayDate || null);
  // This day of the plan: a saint's, or one part of the study.
  const day: PlanDay | null = lessonSlug || presenceSlug ? null : week.plan?.days.find((d) => (saintMd
    ? d.kind === "saint" && d.saint?.md === saintMd
    : d.kind !== "saint" && d.kind !== "quiz" && d.part === part)) ?? null;
  // A feast of the church year, not a person: Christmas has no "life" to read.
  const isFeast = found?.unit.key === "feasts" || !!day?.saint?.feast;
  /**
   * ALREADY ASKED THIS WEEK (owner, 2026-12-15: "if it is in the module and
   * they have already done the weekly quiz, do a message about if they would
   * like to take it again or skip"). A saint who is both a lesson and one of
   * this week's Daily Quiz saints has one set of questions (the server shares
   * it); if that day's quiz is done, the lesson offers to skip. The weekly
   * quiz itself is always taken as usual.
   */
  const thisSunday = lessonSlug ? nextSundayYmdNY() : null;
  const thisWeek = useStudyWeek(thisSunday);
  const thisWeekDone = useStudyStepsDone(thisSunday);
  const weekDay = lessonSlug
    ? thisWeek.plan?.days.find((d) => d.kind === "saint" && (d.saint?.url ?? "").replace(/[#?].*$/, "").replace(/\/$/, "").endsWith(`/calendar/${lessonSlug}`)) ?? null
    : null;
  const takenThisWeek = !!weekDay && thisWeekDone.has(weekDay.key);
  const skipLesson = () => {
    studyHaptic("light");
    forgetPlace();
    if (lessonSlug) markLessonDone(lessonSlug);
    setLocation(COURSE_PATH);
  };
  const saint = lessonSlug
    ? (found ? { name: found.lesson.name, url: found.lesson.url } : null)
    : saintMd ? day?.saint ?? null : null;
  // A "both" day (and a saint's) goes on to its quiz once the reading is done.
  const thenQuiz = isLife || !!presence || gospel || params.get("then") === "quiz" || day?.kind === "both";
  const quizDay: PlanDay | null = saintMd ? day : (thenQuiz ? day : week.plan?.days.find((d) => d.kind === "quiz" && d.part === part) ?? null);
  const quizLocked = !lessonSlug && !!quizDay && !!sundayDate && isQuizLocked(sundayDate, quizDay, isAdmin);
  const studyPart = study?.parts?.find((p) => p.key === part) ?? null;
  // The trivia's Gospel opens at the address the server wrote its questions
  // from — the same oremus page, and the same string the reader is warmed with.
  const wordRef = gospel ? gt.data?.reference ?? null : study?.wordRef ?? null;
  const wordUrl = gospel ? (gt.data?.url ?? (wordRef ? bibleUrl(wordRef) : null)) : !isLife && wordRef ? bibleUrl(wordRef) : null;

  /**
   * NO TRANSITION SLIDES (owner, 2026-12-12: "I don't think there needs to be
   * like the transition slides. After, just go from the scripture to the
   * reflection to the quizzes"). Phoebe says what is coming once, on the first
   * slide; then the readings, one after another in the reader; and the
   * reader's Next on the last one goes straight to the quiz. The reading
   * slides below only show if the reader is closed partway.
   */
  const slides: Slide[] = useMemo(() => presenceParts
    ? [{ kind: "intro" }, ...Array.from({ length: presenceParts }, (_, n) => ({ kind: "part" as const, k: n + 1 }))]
    : isLife
    ? [{ kind: "intro" }, { kind: "life" }]
    : gospel
    ? [{ kind: "intro" }, ...(wordUrl ? [{ kind: "word" as const }] : [])]
    : [
      { kind: "intro" },
      ...(wordUrl ? [{ kind: "word" as const }] : []),
      { kind: "study" },
    ], [wordUrl, isLife, presenceParts, gospel]);
  const [i, setI] = useState(0);
  const total = slides.length;
  const label = (n: number) => `${n + 1} of ${total}`;
  const officeTitle = presence ? PRESENCE_READER_TITLE : lessonSlug ? COURSE_NAME : gospel ? GOSPEL_NAME : CARD_NAME;

  /**
   * Open a reading beat in the same tick as the tap (web popup rules).
   *
   * ON THE WEB THIS LEAVES PHOEBE. There is no in-app reader in a browser, so
   * openOfficeReading falls through to window.open and the publisher's page
   * takes over a NEW TAB — the quiz stays behind in this one. Every slide
   * says so now (owner, 2026-12-17: "When people are doing the quizzes on
   * web … be better about like telling them that they'll go to the web page
   * and then come back to do a quiz"), and a tab the browser refuses to open
   * says so too rather than looking like a dead button.
   */
  /**
   * WHICH READINGS HAVE BEEN OPENED (owner, 2026-12-18, on the life slide
   * after coming back from Forward Movement: "This get shown after forward
   * day by day is opened … it should be before").
   *
   * The "it opens in a new tab, come back here" line is a thing to say BEFORE
   * someone leaves. Coming back to the same slide still explaining how to
   * leave reads as though the tap did nothing — and on the web, coming back
   * is exactly what we told them to do, so this is the state most people land
   * on. Once a reading has been opened the slide turns around: the words
   * become "when you've read it, tap …", the button becomes that step, and
   * opening the page again moves to a quiet second line.
   */
  const [openedSlides, setOpenedSlides] = useState<Record<number, boolean>>({});

  /**
   * THE DECK KEEPS ITS PLACE THROUGH A RELOAD (audit, 2026-12-19, owner: "on
   * the lectionary lessons for the quizzes, it's not opening things"). On the
   * web each reading is a new tab, and a phone's browser often reloads the tab
   * left behind; this deck held its slide in memory only, so coming back from
   * the scripture put you on slide 1 again, and Next opened the scripture a
   * second time. The slide and what has been opened are kept for the tab
   * (sessionStorage, keyed by this deck's own query) and put back, but only
   * onto a deck with the same number of slides, so an index never lands
   * past the end. Finishing, closing or skipping forgets it, so the lesson
   * opened again later starts at its beginning. Not for a Brother Lawrence
   * lesson: its parts are pages of their own, and their Back before part 1
   * is meant to land on this deck's first slide.
   */
  const memoKey = presence ? null : `phoebe:study-read:${search}`;
  const memoRestored = useRef(false);
  useEffect(() => {
    if (!memoKey || memoRestored.current) return;
    let saved: { i?: number; total?: number; opened?: Record<number, boolean> } | null = null;
    try { saved = JSON.parse(sessionStorage.getItem(memoKey) || "null"); } catch { saved = null; }
    if (!saved) { memoRestored.current = true; return; }
    // Wait for the deck to have the slides it had (the scripture slide comes
    // with the week's study).
    if (saved.total !== total) return;
    memoRestored.current = true;
    if (typeof saved.i === "number" && saved.i > 0 && saved.i < total) setI(saved.i);
    if (saved.opened && typeof saved.opened === "object") setOpenedSlides(saved.opened);
  }, [memoKey, total]);
  useEffect(() => {
    if (!memoKey || !memoRestored.current) return;
    try { sessionStorage.setItem(memoKey, JSON.stringify({ i, total, opened: openedSlides })); } catch { /* private mode */ }
  }, [memoKey, i, total, openedSlides]);
  const forgetPlace = () => { if (memoKey) { try { sessionStorage.removeItem(memoKey); } catch { /* private mode */ } } };
  const openFor = (n: number) => {
    const s = slides[n];
    if (!s) return;
    const opened = openSlide(s, n);
    // `undefined` is the in-app reader, which returns nothing: only a browser
    // that refused the tab answers false.
    if (opened !== false) setOpenedSlides((m) => (m[n] ? m : { ...m, [n]: true }));
    if (opened === false) {
      toast({
        title: "Your browser blocked the new tab",
        description: "Allow pop-ups for Phoebe, or tap and hold the button to open the reading yourself. The questions stay here.",
      });
    }
  };
  const openSlide = (s: Slide, n: number): boolean | undefined => {
    if (s.kind === "part" && presence && s.k) {
      const slug = presence.lesson.slug;
      // No reader in a browser: the part opens HERE, and its own Back / Next
      // walk the parts, back to this deck before the first, on to the quiz
      // after the last (scripts/presence-course-pages.mts).
      if (!isNativeShell()) { window.location.assign(presencePartUrl(slug, s.k, true)); return undefined; }
      const reading = (k: number) => ({ url: presencePartUrl(slug, k), slideLabel: label(k), sectionLabel: presence.lesson.name });
      const after = Array.from({ length: presenceParts - s.k }, (_, j) => reading(s.k! + 1 + j));
      // `then`, even empty, is what makes the reader's Back step back in place.
      const next = after.length ? { ...after[0]!, then: after.slice(1) } : undefined;
      return openOfficeReading(presencePartUrl(slug, s.k), { officeTitle, slideLabel: label(n), sectionLabel: presence.lesson.name, next });
    }
    if (s.kind === "word" && wordUrl) {
      // The study rides along, so the reader's Next crossfades straight to it
      // instead of closing and opening again (owner, 2026-12-10: "it kinda
      // glitches between loading each slide").
      const nextSlide = slides[n + 1];
      const next = nextSlide?.kind === "study" && study && studyPart
        ? { url: studyPartUrl(study, studyPart, "noq"), slideLabel: label(n + 1), sectionLabel: studyPart.title }
        : undefined;
      return openOfficeReading(wordUrl, { officeTitle, slideLabel: label(n), sectionLabel: gospel ? "The Gospel" : "The scripture", next });
    } else if (s.kind === "study" && study && studyPart) {
      // Without its questions: those come after the quiz, to sit with.
      return openOfficeReading(studyPartUrl(study, studyPart, "noq"), { officeTitle, slideLabel: label(n), sectionLabel: studyPart.title });
    } else if (s.kind === "life" && saint) {
      // Forward Movement's own page, as the feast-day card opens it.
      // The life alone: their collect is prayed after the quiz.
      return openOfficeReading(`${saint.url}#phoebe-life=1`, { officeTitle, slideLabel: label(n), sectionLabel: isFeast ? "The feast" : "Their life" });
    }
    return undefined;
  };
  /**
   * NOTHING FLASHES BETWEEN THE SLIDE AND THE READER (owner, 2026-12-12: "when
   * you click it, it flashes blank, then it flashes back the current screen
   * while it's loading the next one. Just go to a splash screen so it
   * covers"). On the phone, opening a reading puts the leaf splash over this
   * page first, so what shows under the reader while it slides up, and for a
   * moment after it closes, is the splash, not a slide fading in. Lifted a
   * beat after the reader closes, unless another reading is opening.
   */
  const [covering, setCovering] = useState(false);
  const uncover = useRef<number | null>(null);
  // The reader is up (audit, 2026-12-15): the delayed cover below goes up
  // only while it still is, or a reader closed inside 700ms left the cover
  // standing with nothing to take it down.
  const readerUp = useRef(false);
  const isNative = typeof window !== "undefined" && !!(window as unknown as { PhoebeNative?: { openInAppBrowser?: unknown } }).PhoebeNative?.openInAppBrowser;
  useEffect(() => {
    const onClosed = () => {
      readerUp.current = false;
      if (uncover.current) window.clearTimeout(uncover.current);
      uncover.current = window.setTimeout(() => setCovering(false), 450);
    };
    window.addEventListener("phoebe:browserfinished", onClosed);
    return () => { window.removeEventListener("phoebe:browserfinished", onClosed); if (uncover.current) window.clearTimeout(uncover.current); };
  }, []);
  const goTo = (n: number) => {
    // Past the last reading: straight on to the quiz.
    if (n >= total) { if (isNative) setCovering(true); finish(); return; }
    const t = Math.max(0, Math.min(total - 1, n));
    if (t !== iRef.current) studyHaptic("light");
    if (isNative && slides[t]?.kind !== "intro") {
      if (uncover.current) { window.clearTimeout(uncover.current); uncover.current = null; }
      // A beat AFTER the reader is up, not with the tap (owner, 2026-12-15:
      // "there is still a little flash load on the bring up the first life").
      // Put up at once, the splash painted for a frame before the reader slid
      // in over it — slide, leaf, reading. The reader's own veil covers the
      // load; this cover only has to be there by the time it closes.
      readerUp.current = true;
      window.setTimeout(() => { if (readerUp.current) setCovering(true); }, 700);
    }
    setI(t);
    openFor(t);
  };

  /**
   * READY BEFORE IT'S ASKED FOR (owner, 2026-12-12: "while someone's on that
   * first page, load the next slide, and if there's 2 slides, if it's the
   * Bible study, load that so that there doesn't need to be loading"). From
   * the first slide: every reading this run will open is warmed in the
   * native reader (preloadExternal, with the same URL strings openFor uses,
   * since a warm view is matched by URL), the quiz page's code is fetched,
   * and its questions are asked for (a course lesson's are written on first
   * open, the slow part).
   */
  useLessonQuiz(lessonSlug);
  useEffect(() => { void import("./study-quiz"); }, []);
  useEffect(() => {
    if (presence) { preloadExternal(presencePartUrl(presence.lesson.slug, 1)); return; }
    if (isLife) { if (saint?.url) preloadExternal(`${saint.url}#phoebe-life=1`); return; }
    if (wordUrl) preloadExternal(wordUrl);
    if (study && studyPart) preloadExternal(studyPartUrl(study, studyPart, "noq"));
  }, [isLife, saint?.url, wordUrl, study, studyPart, presence?.lesson.slug]);

  // The reader's own Back / Next pill.
  const iRef = useRef(i);
  iRef.current = i;
  useEffect(() => {
    const prev = () => goTo(iRef.current - 1);
    const next = () => goTo(iRef.current + 1);
    // The reader already loaded the next page itself: just keep count.
    const movedOn = () => {
      setI((n) => Math.min(slides.length - 1, n + 1));
      // A part read in place has been opened: if the reader is closed on it,
      // its slide says "tap Next", not "read part 3".
      if (presence) { const t = Math.min(slides.length - 1, iRef.current + 1); setOpenedSlides((m) => ({ ...m, [t]: true })); }
    };
    // …and stepped back in place (a run of parts only: see openSlide).
    const movedBack = () => setI((n) => Math.max(0, n - 1));
    window.addEventListener("phoebe:office-prev-slide", prev);
    window.addEventListener("phoebe:office-next-slide", next);
    window.addEventListener("phoebe:office-next-in-place", movedOn);
    window.addEventListener("phoebe:office-prev-in-place", movedBack);
    return () => {
      window.removeEventListener("phoebe:office-prev-slide", prev);
      window.removeEventListener("phoebe:office-next-slide", next);
      window.removeEventListener("phoebe:office-next-in-place", movedOn);
      window.removeEventListener("phoebe:office-prev-in-place", movedBack);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slides, study, studyPart, saint, presence?.lesson.slug]);

  const quizHref = gospelDay
    ? gospelQuizHref(gospelDay)
    : presence
    ? presenceQuizHref(presence.lesson.slug)
    : lessonSlug
    ? `/study-quiz?lesson=${encodeURIComponent(lessonSlug)}`
    : saintMd
    ? `/study-quiz?date=${sundayDate}&saint=${saintMd}`
    : `/study-quiz?date=${sundayDate}&part=${part}`;
  const finish = () => {
    forgetPlace();
    // The reading is marked as read; the day itself is kept by its quiz.
    if (!isLife && !presence && !gospel) markStudyStepDone(sundayDate, `${part}-read`);
    if (thenQuiz && !quizLocked) {
      studyHaptic("light");
      setLocation(quizHref);
      return;
    }
    studyHaptic("success");
    setLocation(home);
  };

  const slide = slides[i]!;
  const quizDayName = quizDay ? dayInfo(sundayDate, quizDay).day : "Tomorrow";
  const dayName = day ? dayInfo(sundayDate, day).day : "";

  const quizLater = !thenQuiz || quizLocked;
  let eyebrow = presence
    ? `${presence.unit.title} · ${presence.index + 1} of ${presence.unit.lessons.length}`
    : lessonSlug
    ? (found ? `${found.unit.title} · ${found.index + 1} of ${found.unit.lessons.length}` : COURSE_NAME)
    : gospel ? `Bonus · ${GOSPEL_NAME}`
    : dayName ? `${dayName} · ${CARD_NAME}` : CARD_NAME;
  // A Sunday's Gospel is the one read in church that day (api-server lib/gospelTrivia).
  const gospelSunday = !!gospelDay && new Date(`${gospelDay}T12:00:00`).getDay() === 0;
  let title = gospel ? (gospelSunday ? "This Sunday's Gospel" : "Today's Gospel") : presence ? presence.lesson.name : lessonSlug ? (saint?.name ?? "") : saintMd ? (day?.saint ? saintDayTitle(day.saint) : "Feast day") : PART_TITLE[part];
  /**
   * PHOEBE SAYS WHAT IS COMING (owner, 2026-12-12: "show Phoebe on the first
   * slide … after you read this passage of scripture, you will be invited to
   * … a reflection on the scripture, and then you will answer some questions
   * to help you learn. Same kind of thing with the feasts").
   */
  const quizLine = (prayer: string) => quizLater
    ? `The four questions open on ${quizDayName}, and we'll close by praying ${prayer}.`
    : `Then four questions, and we'll close by praying ${prayer}.`;
  /**
   * ON THE WEB THE READING IS A DIFFERENT TAB.
   *
   * In the app a reading slides up in Phoebe's own reader and closing it puts
   * you back on this slide, so there is nothing to explain. In a browser
   * there is no such reader: the publisher's page opens in a new tab and the
   * quiz waits in this one. Nobody was told (owner, 2026-12-17: "When people
   * are doing the quizzes on web, have it say you'll go … that they'll go to
   * the web page and then come back to do a quiz"), so a reading that opened
   * behind the current tab, or on a phone browser that swallowed this one,
   * looked like the quiz had simply ended.
   */
  const onWeb = !isNativeShell();
  // A Brother Lawrence part opens in this tab, so there is no tab to come back to.
  // A blank line starts a new step in her bubble (see `steps` below).
  const webNote = !onWeb || presence ? "" : gospel
    ? "\n\nIt opens in a new tab. Come back here for the questions."
    : isLife
    ? `\n\nIt opens in a new tab. Come back here ${quizLater ? "when you've read it" : "for the questions"}.`
    : `\n\nEach page opens in a new tab.${quizLater ? "" : " Come back here for the questions."}`;
  /**
   * THE READINGS ARE OTHER PEOPLE'S PAGES, WHOLE (owner, 2026-12-22: "update
   * the introduction especially on the bible studies to help them understand
   * they will look on that section of the website"). Nothing is cut away any
   * more, so each introduction says whose website opens and which part of the
   * page is the reading.
   */
  const section = study && studyPart ? studySection(study, studyPart) : null;
  /** "find “BIG PICTURE” and read just that part, until you reach “DEEPER MEANING”" */
  const sectionLine = section
    ? `find “${section.heading}” and read just that part${section.until ? `, until you reach “${section.until}”` : ""}`
    : "";
  const lifeLine = isFeast
    ? "scroll past the prayer at the top to read about the feast"
    : "scroll past the prayer at the top to read about their life";
  const say = (gospel
    ? (!gt.data
      ? "Finding today's Gospel…"
      : !wordRef
      ? "There's no Gospel to read for today's trivia."
      : `${gospelSunday ? `This Sunday's Gospel, the one read in church today, is ${wordRef}.` : `Today's Gospel in the Daily Office is ${wordRef}.`} Read it on oremus, a Bible website, once through, slowly. Then four questions on it: two on what happens, and two on its own words, with blanks to fill in. Up to ${GOSPEL_MAX_POINTS} points, a bonus on top of the Daily Quiz.`)
    : presence
    ? `${presence.unitIndex === 0 && presence.index === 0 ? "This course reads The Practice of the Presence of God, the conversations and letters of Brother Lawrence, a section at a time. " : ""}This lesson is the ${presence.lesson.name}. ${presence.lesson.about} You'll read it in ${presenceParts === 1 ? "one part" : `${COUNT_WORDS[presenceParts] ?? presenceParts} short parts`}, one at a time. Then four questions to help you remember it.`
    : lessonSlug
    ? (isFeast
      ? `This lesson is ${saint?.name ?? "a feast of the Church"}.\n\nFirst, its page on Forward Movement's website: ${lifeLine}.\n\nThen four questions, and we'll close by praying its collect.`
      : `This lesson is ${saint?.name ?? "a saint of the Church"}.\n\nFirst, their page on Forward Movement's website: ${lifeLine}.\n\nThen four questions, and we'll close by praying their collect.`)
    : saintMd
    ? (isFeast
      ? `${day?.saint?.borrowed ? `Today's quiz is on ${saint?.name}.` : `Today the Church keeps ${saint?.name ?? "a feast"}.`}\n\nFirst, its page on Forward Movement's website: ${lifeLine}.\n\n${quizLine("its collect")}`
      : `${day?.saint?.borrowed ? `Today's quiz is on ${saint?.name}.` : `Today the Church remembers ${saint?.name ?? "a saint"}.`}\n\nFirst, their page on Forward Movement's website: ${lifeLine}.\n\n${quizLine("their collect")}`)
    : `First, this Sunday's scripture${wordRef ? `, ${wordRef}` : ""}.\n\nNext, the Bible study on The Episcopal Church's website. ${sectionLine ? `F${sectionLine.slice(1)}.` : ""}\n\n${quizLater ? `The four questions open on ${quizDayName}.` : "Then four questions, and a few to pray with."}`) + webNote;
  // ALREADY DONE TODAY (owner, 2026-12-16: "if they've already done it,
  // somehow indicate that they've done it"). Going through again is fine;
  // the points stand from the first time.
  const dayDone = gospel ? !!gt.data && gospelDone.has(gt.data.stepKey) : !!day && dayDoneSet.has(day.key);
  const sayNow = presence && presenceDone.has(presence.lesson.slug)
    ? `✓ You've finished this lesson before. You're welcome to read it again. ${say}`
    : lessonSlug && takenThisWeek
    ? `You already met ${saint?.name ?? "this saint"} in this week's Daily Quiz, and this lesson asks the same four questions. Would you like to take it again, or skip ahead to the next lesson?`
    : dayDone
    ? `✓ You've already done ${gospel ? "today's trivia" : "this lesson"}. You're welcome to go through it again; your points from the first time stand. ${say}`
    : say;
  /**
   * Said again on the slide that actually leaves — the moment it matters, and
   * naming the button they come back to, because in the app the reader's own
   * Next moves this deck and on the web nothing does.
   */
  const nextWord = i === total - 1 ? (quizLater ? "Done" : "Quiz") : "Next";
  const tabNote = onWeb && !presence ? ` It opens in a new tab — come back to this one when you're done, then tap ${nextWord} below.` : "";
  /** Has THIS slide's reading been opened already? See openedSlides. */
  const readOpened = !!openedSlides[i];
  /** What the slide says instead of the how-to, once they are back from it. */
  const backNote = `When you've read it, tap ${nextWord} below.`;
  /** The bottom pill's step, offered as the slide's own button after reading. */
  const goOn = () => { studyHaptic("light"); if (i === total - 1) finish(); else goTo(i + 1); };
  let body: string | null = null;
  /** Render `body` as Phoebe in her bubble rather than as plain slide text. */
  let sayBody = false;
  // No Begin on the first slide (owner, 2026-12-12: "we don't need the begin
  // button. We already have next").
  let action: { label: string; onClick: () => void } | null = null;
  let second: { label: string; onClick: () => void } | null = null;
  if (slide.kind === "intro" && lessonSlug && takenThisWeek) {
    action = { label: "Take it again", onClick: () => { studyHaptic("light"); goTo(1); } };
    second = { label: "Skip this lesson", onClick: skipLesson };
  } else if (slide.kind === "word") {
    eyebrow = gospel ? "The Gospel" : "The scripture";
    title = wordRef ?? "";
    // Next opens the study itself, so this is the last word before that page.
    body = readOpened ? (sectionLine ? `When you've read it, tap ${nextWord} below. That opens the Bible study on The Episcopal Church's website: ${sectionLine}.` : backNote) : `This opens the passage on oremus, a Bible website. Read it slowly, once through.${tabNote}`;
    action = readOpened
      ? { label: nextWord, onClick: goOn }
      : { label: `Open the ${gospel ? "Gospel" : "scripture"}${onWeb ? " in a new tab" : ""}`, onClick: () => openFor(i) };
    if (readOpened) second = { label: "Open it again", onClick: () => openFor(i) };
  } else if (slide.kind === "study") {
    eyebrow = "The Bible study";
    title = PART_TITLE[part];
    body = readOpened
      ? (section ? `When you've read “${section.heading}”, tap ${nextWord} below.` : backNote)
      : `This opens the Bible study on The Episcopal Church's website.${section ? ` It's one long page with several parts: ${sectionLine}.` : ""}${studyPart?.minutes ? ` About ${studyPart.minutes} minutes.` : ""}${tabNote}`;
    action = readOpened
      ? { label: nextWord, onClick: goOn }
      : { label: onWeb ? "Open the Bible study in a new tab" : "Open the Bible study", onClick: () => openFor(i) };
    if (readOpened) second = { label: "Open it again", onClick: () => openFor(i) };
  } else if (slide.kind === "part" && presence) {
    // Shown only when the reader is closed partway (or on the web, coming
    // back to this deck): the parts themselves are read in the reader.
    eyebrow = `Part ${slide.k} of ${presenceParts}`;
    title = presence.lesson.name;
    body = readOpened ? backNote : "Read it slowly, once through.";
    action = readOpened
      ? { label: nextWord, onClick: goOn }
      : { label: `Read part ${slide.k}`, onClick: () => openFor(i) };
    if (readOpened) second = { label: "Read it again", onClick: () => openFor(i) };
  } else if (slide.kind === "life") {
    eyebrow = isFeast ? "The feast" : "Their life";
    title = saint?.name ?? "";
    /**
     * PHOEBE SAYS THIS ONE (owner, 2026-12-17: "in terms of their life where
     * it says the forward movement, have Phoebe in there and talk into a
     * speech bubble"). So it is written as her speaking, not as a caption.
     */
    body = readOpened
      ? backNote
      : `This opens Forward Movement's website: ${lifeLine}.${tabNote}`;
    sayBody = true;
    action = readOpened
      ? { label: nextWord, onClick: goOn }
      : { label: `${isFeast ? "Read about the feast" : "Read their life"}${onWeb ? " in a new tab" : ""}`, onClick: () => openFor(i) };
    if (readOpened) second = { label: "Read it again", onClick: () => openFor(i) };
  }

  return (
    <div style={{ minHeight: "var(--app-dvh)", background: "radial-gradient(120% 80% at 50% 0%, #163a24 0%, #091A10 60%)", color: WARM, fontFamily: FONT, display: "flex", flexDirection: "column" }}>
      {covering && <div style={{ position: "fixed", inset: 0, zIndex: 80 }}><RouteFallback /></div>}
      <div style={{ display: "flex", justifyContent: "flex-end", padding: "calc(var(--safe-top, env(safe-area-inset-top)) + 14px) 18px 0" }}>
        <button
          type="button"
          aria-label="Close"
          onClick={() => { studyHaptic("light"); forgetPlace(); setLocation(home); }}
          style={{ width: 40, height: 40, borderRadius: 999, border: "1px solid rgba(46,107,64,0.5)", background: "rgba(9,26,16,0.3)", color: WARM, fontSize: 18, cursor: "pointer" }}
        >
          ✕
        </button>
      </div>
      {/* A soft fade from one slide to the next (owner, 2026-12-10: "a smooth
          transition from one slide to the next"); opacity only, keyed on the slide. */}
      <style>{"@keyframes phoebe-study-slide{from{opacity:0}to{opacity:1}}"}</style>
      <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", padding: "0 28px", animation: "phoebe-study-slide 380ms ease both" }}>
        <p style={{ fontSize: 12, letterSpacing: "0.18em", textTransform: "uppercase", color: SAGE, margin: "0 0 12px", fontWeight: 600 }}>{eyebrow}</p>
        <h1 style={{ fontSize: 30, fontWeight: 700, margin: "0 0 14px", lineHeight: 1.2 }}>{title}</h1>
        {slide.kind === "intro"
          ? <div style={{ width: "100%", maxWidth: 440, textAlign: "left", margin: "4px 0 10px" }}><PhoebeSays size="large">{sayNow.split("\n\n").map((step, n) => <span key={n} style={{ display: "block", marginTop: n ? 9 : 0 }}>{step.trim()}</span>)}</PhoebeSays></div>
          : sayBody
          ? <div style={{ width: "100%", maxWidth: 440, textAlign: "left", margin: "4px 0 22px" }}><PhoebeSays size="large">{body}</PhoebeSays></div>
          : <p style={{ fontSize: 17, lineHeight: 1.6, color: "rgba(240,237,230,0.85)", margin: "0 0 26px", maxWidth: 420 }}>{body}</p>}
        {action && (
          <button
            type="button"
            onClick={action.onClick}
            className="rounded-full"
            style={{ background: "rgba(46,107,64,0.55)", border: "1px solid rgba(168,197,160,0.5)", color: WARM, fontFamily: FONT, fontSize: 16, fontWeight: 600, padding: "13px 26px", cursor: "pointer" }}
          >
            {action.label}
          </button>
        )}
        {second && (
          <button
            type="button"
            onClick={second.onClick}
            style={{ marginTop: 14, background: "transparent", border: "none", color: SAGE, fontFamily: FONT, fontSize: 15, fontWeight: 600, padding: "8px 16px", cursor: "pointer" }}
          >
            {second.label}
          </button>
        )}
      </div>
      <div style={{ display: "flex", justifyContent: "center", padding: "0 0 calc(env(safe-area-inset-bottom) + 22px)" }}>
        <div className="rounded-full" style={{ display: "flex", alignItems: "center", gap: 14, padding: "8px 10px", background: "rgba(9,26,16,0.55)", border: "1px solid rgba(46,107,64,0.45)" }}>
          <button type="button" onClick={() => goTo(i - 1)} disabled={i === 0}
            className="rounded-full" style={{ padding: "9px 18px", background: "transparent", border: "1px solid rgba(46,107,64,0.5)", color: WARM, fontFamily: FONT, fontWeight: 600, opacity: i === 0 ? 0.4 : 1, cursor: "pointer" }}>
            Back
          </button>
          <span style={{ fontSize: 11.5, letterSpacing: "0.16em", color: SAGE, textTransform: "uppercase" }}>{label(i)}</span>
          <button type="button" onClick={() => (i === total - 1 ? finish() : goTo(i + 1))}
            className="rounded-full" style={{ padding: "9px 18px", background: "rgba(46,107,64,0.75)", border: "none", color: WARM, fontFamily: FONT, fontWeight: 600, cursor: "pointer" }}>
            {i === total - 1 ? (quizLater ? "Done" : "Quiz") : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
