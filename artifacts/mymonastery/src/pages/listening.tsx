import { useEffect, useMemo, useRef, useState } from "react";
import { LISTEN_INVITATION } from "@/lib/listenPrompt";
import { LISTENING_LOG_EVENT, listeningHistory, removeListeningEntry, saveListeningEntry } from "@/lib/listeningLog";
import { useOnline } from "@/lib/offline";
import { motion } from "framer-motion";
import { useLocation } from "wouter";
import { Trash2 } from "lucide-react";
import { RiseSheet } from "@/components/RiseSheet";
import { AnimatedBackground, lightenable } from "@/components/AnimatedBackground";
import { pickWideBackground } from "@/lib/wideBackgrounds";
import { LEAF_PHOTOS } from "@/lib/earthPhotos";
import { markPracticeDoneToday } from "@/lib/practiceCompletion";
import { logListenNow } from "@/lib/logListenNow";
import DeckNavPill from "@/components/DeckNavPill";
import { type ListeningMedium } from "@/lib/listeningLog";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { enqueueWrite } from "@/lib/writeOutbox";
import { PhoebeSays } from "@/components/PhoebeSays";
import { searchCatalog, KIND_EMOJI, type SearchResult } from "@/lib/sacredLibrary";
import { openExternal } from "@/lib/openExternal";
import { hasAppleMusicNative, playAppleMusicNative, pauseAppleMusicNative, resumeAppleMusicNative, stopAppleMusicNative, hasAppleMusicCollectionNative, playAppleMusicCollectionNative } from "@/lib/appleMusicNative";
import { appleMusicFeaturesReady, enableAppleMusic, APPLE_MUSIC_EVENT } from "@/lib/appleMusicFeatures";
import { getMusicService, setMusicService, MUSIC_SERVICES, MUSIC_SERVICE_EVENT, type MusicService } from "@/lib/musicService";
import { SpotifyMark, AppleMark, YouTubeMark } from "@/components/ServiceMarks";
import { takePendingListen } from "@/lib/pendingListen";
import { takeNowPlayingHandOff } from "@/lib/nowPlaying";
import { MusicPlayer, MUSIC_PLAYER_PILL } from "@/components/MusicPlayer";
import { MusicLibrarySheet } from "@/components/MusicLibrarySheet";
import type { MusicPlaylist } from "@/lib/practiceMusic";
import { CtaArrow } from "@/components/CtaArrow";
import { useAuth } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";

// Audio Divina — sacred listening. You listen, then note what you listened to
// + how, and mark it done for the day. No timer and no goal; every entry is
// kept in a local log.
//
// LATELY FILLS THE LOG, IT DOES NOT PLAY (owner, 2026-12-09: "When you click
// a past song ... don't have it open it in YouTube. Have it go to the log page
// and then confirm that's what you want to log"). A tap on a recent carries
// the title to the log slide, which names it back and asks; the deck's "Log
// it" is the yes. See logRecent.
//
// That has swung twice. The recents were first deliberately inert, so the song
// would "come to you" rather than be picked off a menu; then the owner asked
// for the menu (2026-09-18 "if they tap a song in recents it would start
// playing", 2026-09-28 "have it go to the youtube player not the logger"); now
// the menu is a log, not a player. The invitation on the LISTEN beat still
// comes first, and the catalogues are still a pill away for anyone who wants
// to hear something again.
//
// In-app playback is dead code either way: canPlayInApp is a hard false since
// 2026-09-19 ("take out all the new music features other than the hymn
// catalogue"), so the Apple Music paths below never run.

const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const SPACE_GROTESK = "'Space Grotesk', system-ui, sans-serif";
// Visio Divina's own deck chrome, so the two practices read as siblings
// (owner: "don't have it come up like a drawer, have it be more like visio").
const DECK_BG = "#091A10";
const DECK_FAINT = "rgba(143,175,150,0.55)";
const DECK_BORDER = "rgba(46,107,64,0.38)";
// Audio Divina uses Space Grotesk for ALL text (no serif).
const SERIF = SPACE_GROTESK;
// Frosted surface for the visibility pill + the Log button (not solid green).
const FROST_CTA = {
  background: "rgba(9,26,16, 0.462)",
  backdropFilter: "blur(12.6px)",
  WebkitBackdropFilter: "blur(12.6px)",
  border: "1px solid rgba(200,212,192,0.28)",
} as const;

const MEDIA: { id: ListeningMedium; label: string }[] = [
  { id: "streaming", label: "Streaming" },
  { id: "cd", label: "CD" },
  { id: "vinyl", label: "Vinyl" },
  { id: "tape", label: "Tape" },
];

const MEDIUM_EMOJI: Record<ListeningMedium, string> = { streaming: "🎧", cd: "💿", vinyl: "📀", tape: "📼" };

// A glass field, matching the office close-slide composer look.
const glassField = {
  background: "rgba(9,26,16, 0.297)",
  backdropFilter: "blur(11.34px)",
  WebkitBackdropFilter: "blur(11.34px)",
  border: "1px solid rgba(200,212,192,0.18)",
  color: WARM,
  fontFamily: SPACE_GROTESK,
} as const;
// The ambient backdrop's bloom + wash. Both are anchored in PIXELS from the
// top of the page content (see the backdrop in the render): the layer spans the
// whole scrollable height, so percentage stops would make the bloom depend on
// how many records happen to be in the log. 0–260px is the hero; the colour is
// gone by ~860px, well above the shelf.
const BLOOM_MASK =
  "linear-gradient(180deg, rgba(0,0,0,1) 0px, rgba(0,0,0,1) 300px, rgba(0,0,0,0.4) 580px, rgba(0,0,0,0) 860px)";
const WASH =
  "linear-gradient(180deg, rgba(10,26,16,0.55) 0px, rgba(10,26,16,0.46) 220px, rgba(10,26,16,0.72) 520px, rgba(10,26,16,0.95) 760px, rgba(10,26,16,1) 900px)";

// A frosted-glass surface for the log rows (over the leaf backdrop).
const glassRow = {
  background: "rgba(9,26,16, 0.58)",
  backdropFilter: "blur(11.34px)",
  WebkitBackdropFilter: "blur(11.34px)",
  border: "1px solid rgba(200,212,192,0.18)",
} as const;

// "Today" / "Yesterday" / "Mon, Aug 24" for a log date (a local YYYY-MM-DD).
// Bare "Aug 24" made you do the arithmetic on the practice you kept yesterday.
function relDay(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  if (Number.isNaN(d.getTime())) return day;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const that = new Date(d); that.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - that.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

type View = "deck" | "log" | "history" | "library";

// The deck's beats. Module scope so every handler above the render can name
// them (they used to sit in the middle of the component, which meant the play
// handlers wrote `setDeckStep(3)`-by-another-name from inside a closure).
const INTRO = 0, LISTEN = 1, HOW = 2, LOG = 3, LIFT = 4, DONE = 5;
const FIND = LISTEN;
const LAST = DONE;
const LISTEN_SECTION = ["Begin", "Listen", "How", "Log", "Pray", "Done"];

type CuratedTrack = {
  id: number; trackNumber: number; title: string;
  appleUrl: string | null; spotifyUrl: string | null;
};
type CuratedAlbum = {
  id: number; title: string; artist: string; artworkUrl: string | null; note: string | null;
  appleUrl: string | null; spotifyUrl: string | null; tracks: CuratedTrack[];
};

// One account-wide log entry (server-backed; syncs across the account).
type ServerEntry = { id: number; day: string; medium: ListeningMedium; what: string; artworkUrl?: string; felt?: string; shared?: boolean; createdAt: string };

export default function ListeningPage() {
  const [, setLocation] = useLocation();
  const [view, setView] = useState<View>("deck");
  const [deckStep, setDeckStep] = useState(0);
  /**
   * NO LOG FOR SOMEONE WITHOUT AN ACCOUNT (owner, 2026-09-28: "we want audio
   * divina to be open to all users even if they are not logged in, just don't
   * have the log").
   *
   * The listening itself needs nothing: the catalogues, the player and the
   * search are all public. The LOG beat is the one part that wants somewhere
   * to write — a device-local guest has no account for the entry to belong
   * to, and a required form that saves nowhere is worse than no form. So the
   * deck is five beats for them: begin · listen · how · pray · done.
   *
   * Everything that would have written stays quiet for them too (logToday,
   * logNowPlaying): the practice can still be marked kept for the day, which
   * is device-local, but nothing is posted and nothing is put in the log.
   */
  const { user } = useAuth();
  const noLog = isDeviceLocalGuest(user);
  /** Where "the music is playing somewhere else" lands: the log, or past it. */
  const logStep = noLog ? LIFT : LOG;
  /**
   * FIVE BEATS EITHER WAY. With a log, HOW is folded into the log (owner,
   * 2026-12-12: "first show the listen to a song in a way slide … combine that
   * with the logging … put that on top of the search and logging feature …
   * like the quizzes where phoebe was speaking"): Phoebe says it above the
   * search. Without one (a guest), HOW stays its own beat and LOG is skipped.
   */
  const DECK_TOTAL = 5;
  // The curated album library (admin-picked — see admin-audio-library.tsx).
  // Public, no auth needed — same as the ACT art library.
  const [libraryAlbum, setLibraryAlbum] = useState<CuratedAlbum | null>(null);
  const { data: libraryData } = useQuery<{ albums: CuratedAlbum[] }>({
    queryKey: ["/api/curated-audio"],
    queryFn: () => apiRequest("GET", "/api/curated-audio") as Promise<{ albums: CuratedAlbum[] }>,
    enabled: view === "library",
    staleTime: 5 * 60_000,
  });
  const curatedAlbums = libraryData?.albums ?? [];
  /** Has this run through the deck already passed the log beat? See prev(). */
  const loggedHere = useRef(false);
  /** The leaf, picked once per open — the same backdrop Visio and its siblings use. */
  const deckBackdrop = useMemo(
    () => pickWideBackground() ?? (LEAF_PHOTOS.length > 0 ? LEAF_PHOTOS[Math.floor(Math.random() * LEAF_PHOTOS.length)]! : null),
    [],
  );
  const deckTouch = useRef<{ x: number; y: number } | null>(null);
  // Kept today already? The form collapses behind a "Log another" button, so
  // the page reads as the practice rather than an empty form. This re-opens it.
  const [logAnother, setLogAnother] = useState(false);
  // `query` is the search text; `what` is what will be logged. Tapping a result
  // or a recent fills both, remembers the artwork, AND starts it playing where
  // we can; TYPING fills both too — free text is logged as typed (it always
  // was, despite what this comment used to claim, and offline it is the only
  // way in).
  const online = useOnline();
  const [query, setQuery] = useState("");
  /**
   * The Choose beat's search box, apart from `query` (owner, 2026-09-18: "The
   * search shouldn't be auto filled"). `query` also backs the log field, which
   * SHOULD arrive filled with what was just played; sharing it put yesterday's
   * song in an empty search. Typing here still writes `query` and `what`, so
   * the catalogue lookup and the log follow it.
   */
  const [findQuery, setFindQuery] = useState("");
  const [what, setWhat] = useState("");
  // Apple Music catalog suggestions for the search field: artists, songs,
  // albums. Debounced; `picked` suppresses re-searching the text we just filled
  // in from a tap.
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState(false);
  /**
   * The title carried in from a tap on Lately, so the log slide can ASK
   * rather than assume (owner, 2026-12-09: "go to the log page and then
   * confirm that's what you want to log"). Cleared the moment the field is
   * edited or the log is written -- the question only stands while the answer
   * is still the song they tapped.
   */
  const [logFromRecent, setLogFromRecent] = useState("");
  // Whether the search field is focused — drives the recents list that shows
  // before any catalog search (your own recent listens, one tap to refill).
  const [searchFocused, setSearchFocused] = useState(false);
  // Artwork of the picked song/artist/album (shown in the log).
  const [artworkUrl, setArtworkUrl] = useState("");
  useEffect(() => {
    const q = query.trim();
    // No catalogue lookup with no connection — see the note by the field.
    if (!online || picked || q.length < 2) { setResults([]); setSearching(false); return; }
    let cancelled = false;
    setSearching(true);
    const h = window.setTimeout(async () => {
      const r = await searchCatalog(q).catch(() => [] as SearchResult[]);
      if (!cancelled) { setResults(r); setSearching(false); }
    }, 350);
    return () => { cancelled = true; window.clearTimeout(h); };
  }, [query, picked, online]);
  /**
   * A hymn played from the catalogue fills this in (owner: "auto filled on the
   * log page"). Read on mount AND on becoming visible again, because leaving
   * for Apple Music and coming back does not remount the page — iOS keeps the
   * web view alive, so without the visibility listener the field would still be
   * empty on the one path this exists for.
   *
   * Never overwrites: if they have already typed or picked something, that is
   * the entry they mean, and the note is left for next time.
   */
  useEffect(() => {
    const fill = () => {
      setWhat((prev) => {
        if (prev.trim()) return prev;
        const p = takePendingListen();
        if (!p) return prev;
        setQuery(p.what);
        setArtworkUrl(p.artworkUrl ?? "");
        setPicked(true);
        return p.what;
      });
    };
    fill();
    const onVis = () => { if (document.visibilityState === "visible") fill(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // What is playing INSIDE Phoebe right now, if anything. Only ever set on a
  // native build whose listener has an Apple Music subscription and has said
  // yes once; on the web it stays null and every tap behaves as it always did.
  const [nowPlaying, setNowPlaying] = useState<{ id: string; title: string } | null>(null);
  const [paused, setPaused] = useState(false);
  /** The Choose beat's search is focused — room is made under it for the keyboard. */
  const [findFocused, setFindFocused] = useState(false);
  /** The "Browse catalogues" sheet (components/MusicLibrarySheet). */
  const [libraryOpen, setLibraryOpen] = useState(false);
  /**
   * Can Phoebe itself play music right now? Owner: "If they have apple music
   * turned on, on the cards that show recent logs, have a play icon on the
   * right section" — so the icon has to mean it, not merely hope. This asks the
   * plugin for authorization AND an active subscription and NEVER prompts, so
   * opening this page can't spring a permission sheet on anybody. False on the
   * web, on an older build, and for anyone who hasn't allowed it: no icon, and
   * the row behaves as it always did.
   */
  /** Which service plays this listener's music — the same choice /hymns uses. */
  const [service, setService] = useState<MusicService>(() => getMusicService());
  useEffect(() => {
    const sync = () => setService(getMusicService());
    window.addEventListener(MUSIC_SERVICE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(MUSIC_SERVICE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);



  /**
   * null = not known yet. It used to start false and flip when the check came
   * back, so a tap in the first seconds after opening the page was read as
   * "can't play here" and opened the Music app instead — falling back to a
   * link because we hadn't finished asking (owner, 2026-09-18: "its just
   * linking not actually playing in app"). A tap while it is null now waits
   * for the answer; see playableNow.
   */
  /**
   * NO IN-APP MUSIC HERE ANY MORE (owner, 2026-09-19: "take out all the new
   * music features other than the hymn catalogue" · "take out the apple and
   * spotify options" · search should "just fill in the log"). Always false,
   * so every play path below falls through to filling the log, and the
   * Lately play icons and the in-slide search stay hidden. Hymns and
   * Hildegard play as YouTube pages from their own catalogues.
   */
  const canPlayInApp = false as boolean;
  /**
   * Nothing may start playing after this screen is gone. The recents path takes
   * a round trip to look the song up, and unmount's stop used to run BEFORE the
   * play it was meant to cancel — so the music started with no player on screen
   * and no in-app way to stop it (audit, 2026-09-18).
   */
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; void stopAppleMusicNative(); };
  }, []);

  /**
   * A catalogue started something and sent us here (owner, 2026-09-18:
   * "Playing from a catalogue does NOT currently go to the playback slide — it
   * must"). /hymns and /hildegard play in-app, leave a hand-off in
   * lib/nowPlaying, and navigate here — so the deck opens on the player,
   * already holding the music, instead of on Begin.
   *
   * Only ever set after an in-app play SUCCEEDED, so this can't show a player
   * for music that isn't there. The log prefill (pendingListen) was consumed
   * by the effect above, so "Log this listening" writes the entry once.
   */
  /** A catalogue that handed us the music — Back on the player goes there. */
  const cameFrom = useRef<string | null>(null);
  useEffect(() => {
    const h = takeNowPlayingHandOff();
    if (!h) return;
    cameFrom.current = h.from ?? null;
    setNowPlaying({ id: h.id, title: h.title });
    if (h.artworkUrl) setArtworkUrl(h.artworkUrl);
    setPaused(false);
    setDeckStep(LISTEN);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Can this tap play inside Phoebe? The known answer when there is one; on a
   * native build whose check hasn't come back yet, the check itself. On the web
   * there is no plugin, so the answer is a synchronous no and the link stays
   * inside the tap, where a popup blocker can't catch it.
   */
  function playableNow(): boolean | Promise<boolean> {
    return canPlayInApp;
  }

  /** Start a catalog song, or fall back to opening the service. */
  function playSearchResult(r: SearchResult) {
    // `service` is THIS listener's chosen service; `r.service` is only where
    // the search result came from. Reading the result alone handed a Spotify
    // listener Apple Music (audit, 2026-09-18).
    // Songs AND albums / EPs / playlists (owner, 2026-09-18: "I selected an
    // ep with five tracks and it just played the first one"). A collection
    // plays whole, in order; a song plays with its album around it.
    const id = service === "apple" && r.service === "apple" ? r.appleId : undefined;
    const collection = r.kind === "album" || r.kind === "playlist" || r.kind === "artist" ? r.kind : null;
    const title = r.subtitle ? `${r.title} — ${r.subtitle}` : r.title;
    /**
     * THE MUSIC OPENED SOMEWHERE ELSE — so this beat is done, and the log is
     * next, already filled in by chooseResult (owner, 2026-09-18: "when i click
     * a piece of music and it opens in another place, its supposed to still
     * advance to the log with that autofilled"). The recents path always did this;
     * this path opened the service and simply stayed where it was.
     */
    const openElsewhere = () => {
      if (!r.url) return;
      openExternal(r.url, { system: true });
      setDeckStep(logStep);
    };
    if (id && nowPlaying?.id === id) { void stopAppleMusicNative(); setNowPlaying(null); return; }
    const playable = id ? playableNow() : false;
    if (playable === false) { openElsewhere(); return; }
    // canPlayInApp, not "the plugin exists": entering the native branch on mere
    // presence let playAppleMusicNative raise an authorization sheet from a tap
    // that promised music.
    void (async () => {
      if (!(await playable)) { openElsewhere(); return; }
      const ok = collection
        ? hasAppleMusicCollectionNative()
          && await playAppleMusicCollectionNative(collection, id!, { shuffle: false, repeatAll: false })
        : await playAppleMusicNative(id!);
      if (ok) setNowPlaying({ id: id!, title });
      else openElsewhere();
    })();
  }

  /**
   * TAPPING A PAST LISTEN GOES TO THE LOG (owner, 2026-12-09: "When you click
   * a past song ... don't have it open it in YouTube. Have it go to the log
   * page and then confirm that's what you want to log").
   *
   * This reverses 2026-09-28, when a recent that matched one of our
   * catalogues opened the YouTube player instead. Lately is a record of what
   * you have already sat with, and the thing you usually want from it is to
   * say "that again, today" -- not to be handed four minutes of video before
   * the practice will let you write one line. Anyone who does want to hear it
   * again has the catalogues, a pill away on the same slide.
   *
   * It fills the log rather than writing it: `logFromRecent` makes the next
   * slide ask out loud whether this is the thing to keep, and the deck's own
   * "Log it" is the yes. Nothing is recorded by the tap itself.
   */
  function logRecent(r: { what: string; artworkUrl?: string; medium: ListeningMedium }) {
    chooseRecent(r);
    setLogFromRecent(r.what.trim());
    setDeckStep(logStep);
  }

  /**
   * A catalogue chosen from the library sheet. In-app for an Apple Music
   * listener whose build can play a whole collection, straight into the
   * player; otherwise it opens in Apple Music and the deck goes on to the log,
   * already filled in, as a search result that links out does.
   */
  function playFromLibrary(pl: MusicPlaylist) {
    setLibraryOpen(false);
    const title = pl.label;
    const elsewhere = () => {
      // The listener's OWN service (audit, 2026-09-18: a Spotify or YouTube
      // listener was sent to Apple Music and logged as if they'd heard it
      // there). These catalogues are Apple's, so the others get a search for
      // the name on their service — /hildegard's urlFor does the same.
      const q = encodeURIComponent(title);
      const url = service === "apple" ? pl.url
        : service === "youtube" ? `https://www.youtube.com/results?search_query=${q}`
        : `https://open.spotify.com/search/${q}`;
      openExternal(url, { system: true });
      setWhat(title); setQuery(title); setPicked(true); setArtworkUrl("");
      setDeckStep(logStep);
    };
    // playableNow, not the raw canPlayInApp: null means "still asking", and
    // treating that as "no" opened the Music app for a listener who could
    // play in-app a moment later.
    const playable = service === "apple" && hasAppleMusicCollectionNative() ? playableNow() : false;
    if (playable === false) { elsewhere(); return; }
    void (async () => {
      if (!(await playable)) { if (aliveRef.current) elsewhere(); return; }
      const ok = await playAppleMusicCollectionNative(pl.kind, pl.id, { shuffle: false, repeatAll: false });
      if (!aliveRef.current) { void stopAppleMusicNative(); return; }
      if (!ok) { elsewhere(); return; }
      setArtworkUrl("");
      setNowPlaying({ id: pl.id, title });
      setPaused(false);
    })();
  }

  function chooseResult(r: SearchResult) {
    // The keyboard spacer goes with the keyboard (audit, 2026-09-18).
    setFindFocused(false);
    try { (document.activeElement as HTMLElement | null)?.blur(); } catch { /* no focus */ }
    const title = r.subtitle ? `${r.title} — ${r.subtitle}` : r.title;
    setWhat(title);
    setQuery(title);
    setArtworkUrl(r.artworkUrl ?? "");
    setPicked(true);
    setResults([]);
    // Owner: "they could search for the song in phoebe and it would start
    // playing". Filling the log stays — what you played is what you listened
    // to, so the log writes itself instead of asking you to retype it.
    // Search fills the log; nothing plays (owner, 2026-09-19).
  }
  const [medium, setMedium] = useState<ListeningMedium>(() => {
    try {
      const v = localStorage.getItem("phoebe:audio-divina-medium");
      return (v === "streaming" || v === "cd" || v === "vinyl" || v === "tape") ? v : "streaming";
    } catch { return "streaming"; }
  });

  function chooseMedium(m: ListeningMedium) {
    setMedium(m);
    try { localStorage.setItem("phoebe:audio-divina-medium", m); } catch { /* private mode */ }
  }

  // Account-wide listening log (server-backed, syncs across the account).
  const qc = useQueryClient();
  const { data: logData } = useQuery<{ entries: ServerEntry[] }>({
    queryKey: ["/api/listening"],
    queryFn: () => apiRequest("GET", "/api/listening"),
    staleTime: 60_000,
    // No account, no account-wide log: asking would 401 on every open of a
    // practice that is now open to everyone (see `noLog`).
    enabled: !noLog,
  });
  /**
   * WHAT THE PERSON LOGGED IS SHOWN EVEN WHEN THE SERVER HASN'T HEARD (audit,
   * 2026-09-06).
   *
   * The offline write is correct — it queues and sends on reconnect — but the
   * list on screen came only from the server query, so logging offline left
   * "Lately" empty and the closing slide saying "Your listening will gather
   * here", over a song just logged. It also left the field empty on the way
   * back in, inviting a second log under a different spelling, which is a
   * different queue key and a genuine duplicate row.
   *
   * lib/listeningLog is a local day-log that already existed for exactly this
   * and was never wired up. Local entries are merged over the server's and
   * deduped by day+title, so a log looks the same whether it has landed yet or
   * not, and the server's copy simply takes over once it does.
   */
  const [localTick, setLocalTick] = useState(0);
  useEffect(() => {
    const bump = () => setLocalTick((n) => n + 1);
    window.addEventListener(LISTENING_LOG_EVENT, bump);
    return () => window.removeEventListener(LISTENING_LOG_EVENT, bump);
  }, []);
  const entries = useMemo(() => {
    const server = logData?.entries ?? [];
    const seen = new Set(server.map((e) => `${e.day}|${e.what.trim().toLowerCase()}`));
    const localOnly: ServerEntry[] = listeningHistory()
      .filter((e) => e.what?.trim() && !seen.has(`${e.ymd}|${e.what.trim().toLowerCase()}`))
      .map((e, i) => ({
        // Negative ids mark an entry the server has not confirmed — nothing
        // deletes by id until it has, and the row renders the same.
        id: -1 - i, day: e.ymd, medium: e.medium, what: e.what,
        artworkUrl: e.artworkUrl, createdAt: `${e.ymd}T23:59:59`,
      }));
    return [...server, ...localOnly];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [logData, localTick]);
  // Your recent listens, deduped by title (newest first) — shown at the top of
  // the search the moment you focus it, so re-logging a favourite is one tap.
  const recents = useMemo(() => {
    const seen = new Set<string>();
    const out: { what: string; artworkUrl?: string; medium: ListeningMedium }[] = [];
    for (const e of [...entries].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))) {
      const key = e.what?.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({ what: e.what.trim(), artworkUrl: e.artworkUrl, medium: e.medium });
      if (out.length >= 6) break;
    }
    return out;
  }, [entries]);
  function chooseRecent(r: { what: string; artworkUrl?: string; medium: ListeningMedium }) {
    setWhat(r.what);
    setQuery(r.what);
    setArtworkUrl(r.artworkUrl ?? "");
    chooseMedium(r.medium);
    setPicked(true);
    setResults([]);
    setSearchFocused(false);
  }
  // Audio Divina is private — a personal listening log, no sharing with fellows.
  const logMutation = useMutation({
    mutationFn: async (vars?: { what?: string; artworkUrl?: string; medium?: ListeningMedium }) => {
      // An explicit title wins over the field. Logging what is PLAYING must not
      // read `what` out of state — a tap that both sets the title and logs it
      // would otherwise read the previous render's value.
      const title = (vars?.what ?? what).trim();
      const art = vars?.artworkUrl ?? artworkUrl;
      const body = { day: new Date().toLocaleDateString("en-CA"), medium: vars?.medium ?? medium, what: title, artworkUrl: art, shared: false };
      try {
        return await apiRequest("POST", "/api/listening", body);
      } catch (err) {
        /**
         * A log that silently fails is worse than no log, so offline it waits
         * in the outbox and goes out with the connection (lib/writeOutbox);
         * the card is kept locally either way.
         *
         * EXCEPT WITH NO ACCOUNT. A signed-out device has no row to write, so
         * queueing would park an entry that looks like it will send and is
         * dropped by the first flush — the confusing failure rather than the
         * honest one. The completion paths already refuse on the same status
         * (practiceCompletion); this is the last writer that didn't.
         */
        if (!(err instanceof ApiError && (err.status === 401 || err.status === 403))) {
          enqueueWrite(`listening:${body.day}:${body.what}`, "POST", "/api/listening", body);
        }
        throw err;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/listening"] }); },
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/listening/${id}`),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["/api/listening"] }); },
  });
  /**
   * DELETE IT IN BOTH PLACES. The list is the server's rows merged with
   * anything logged locally that the server has not confirmed — and those
   * carry NEGATIVE ids, so the bin was calling DELETE /api/listening/-1 and
   * nothing happened (owner, 2026-09-19: "The trash button isn't working").
   * A device with no account has only the local copy, so that is every row it
   * has. Forget the local entry first, then the server's if it has one.
   */
  function deleteEntry(e: ServerEntry) {
    removeListeningEntry(e.day, e.what ?? "");
    setLocalTick((n) => n + 1);
    if (e.id >= 0) deleteMutation.mutate(e.id);
  }

  /**
   * The whole log: what you listened to + how, mark it done, then show the log.
   *
   * FREE TEXT IS ALLOWED. This used to insist on a catalog result — `what` was
   * only ever set by tapping a search result, so typing filled the box and left
   * the Log button dead. That rule only holds while the catalog is reachable,
   * and searchCatalog needs an Apple Music token server-side or a Spotify one
   * (CLIENT_ID is empty), so when neither answers there are no results to tap,
   * nothing can be picked, and the practice becomes impossible to log at all —
   * reported as "the logging wasn't working".
   *
   * A structured catalog reference is still what a tap gives you (title,
   * artist and artwork). Typing is the fallback, not the preference.
   */
  function logToday() {
    // A guest never reaches the log beat, but the ?log=1 hand-off and the
    // player both call this — nothing of theirs is kept anywhere.
    if (noLog) return;
    if (!what.trim()) return;
    // Never log the same title twice in a day — the prefill puts today's entry
    // back in the field, and the table has no unique day+title index.
    if (alreadyLoggedThis) return;
    // No overrides: this path logs whatever is in the field.
    logMutation.mutate({});
    markPracticeDoneToday("listening");
    // The local day-log, so the entry is visible before the server has it.
    saveListeningEntry({ minutes: 0, songs: 1, medium, what: what.trim(), artworkUrl });
    setQuery(""); setWhat(""); setArtworkUrl(""); setPicked(false); setLogFromRecent("");
    setLogAnother(false);
    /**
     * IT DOES NOT LEAVE. This is the middle of the practice, not the end.
     *
     * `setLocation("/dashboard")` used to be the last line here, and it was
     * right when this function belonged to the old single-page form (owner,
     * then: "just have audio divina go to the home when done"). The deck was
     * built around it and nobody took it out — so logging your song at beat 4
     * of 6 navigated straight home and the two beats AFTER it, the lifting of
     * what the music stirred and the closing "Recent listening" slide, were
     * never reached by anyone who actually logged. The practice ended on data
     * entry, which is the exact thing the deck was written to stop.
     *
     * Leaving is now the closing slide's job, and only the closing slide's.
     */
  }

  // Newest first, once, for every surface on the page.
  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [entries],
  );
  const todayYmd = new Date().toLocaleDateString("en-CA");

  /**
   * LATELY, CONDENSED (owner, 2026-09-18: "Last three: condense. Same thing
   * three days running collapses to one; show the last two, and make the third
   * 'your most listened to this month'").
   *
   * Three rows of the same hymn three evenings running told you nothing you did
   * not already know, and crowded out the one thing this list is for: somewhere
   * for a song to come from. So the first two are the last two DISTINCT things,
   * and the third answers a different and better question.
   *
   * The third is dropped when there is nothing to say — a title played once is
   * not a "most listened to", and one already shown above would be a repeat
   * wearing a grander label.
   */
  const lately = useMemo(() => {
    const seen = new Set<string>();
    const rows: typeof sortedEntries = [];
    for (const e of sortedEntries) {
      const k = (e.what ?? "").trim().toLowerCase();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      rows.push(e);
      if (rows.length === 2) break;
    }
    const cutoff = new Date(Date.now() - 30 * 86400_000).toLocaleDateString("en-CA");
    const counts = new Map<string, { n: number; e: typeof sortedEntries[number] }>();
    for (const e of sortedEntries) {
      if (e.day < cutoff) continue;
      const k = (e.what ?? "").trim().toLowerCase();
      if (!k) continue;
      const cur = counts.get(k);
      if (cur) cur.n += 1; else counts.set(k, { n: 1, e });
    }
    let most: typeof sortedEntries[number] | null = null;
    let mostN = 1;
    for (const [k, v] of counts) {
      if (seen.has(k) || v.n < 2 || v.n <= mostN) continue;
      most = v.e; mostN = v.n;
    }
    return { rows, most };
  }, [sortedEntries]);
  const todayEntry = sortedEntries.find((e) => e.day === todayYmd) ?? null;
  const keptToday = todayEntry !== null;
  /** The field holds a title already logged today (the prefill, or a re-type). */
  const alreadyLoggedThis = !!what.trim()
    && entries.some((e) => e.day === todayYmd && e.what.trim().toLowerCase() === what.trim().toLowerCase());
  /**
   * THE FIELD STARTS EMPTY (owner, 2026-09-20: "if they did not chose a
   * recent or a catalogue, the search field should be blank").
   *
   * It used to put today's logged song back, so that coming through the deck
   * a second time met a filled field. That answered a gate problem — the log
   * beat holds the pill until something is named, and logToday() clears the
   * form — but it answered it in the field, where the words look like
   * something the person chose. Nobody chose them.
   *
   * The gate carries its own answer now: a log that already exists today
   * releases the pill (it reads "Continue"), so the field can be what it
   * should be — blank until they pick a recent, pick from a catalogue, or
   * type. See logSatisfied below.
   */
  // Today's listen when there is one, otherwise the last one — the page always
  // opens on music rather than on an empty form.
  const heroEntry = todayEntry ?? sortedEntries[0] ?? null;

  /**
   * AUDIO DIVINA AS A DECK — three beats.
   *
   * Owner: "we want to make a slideshow for Audio Divina like Visio Divina",
   * then "not seven beats", then the shape itself: "just intro slide, then
   * listen to a song that is on your heart… then the next slide is the log."
   *
   *   intro · listen · lift it in prayer · log
   *
   * Same idiom as the picture practice — one thing per screen, tap or swipe to
   * page, each beat fading in — and its own length, because the practice is
   * shaped differently. You don't choose the music here: it's the song already
   * on your heart, listened to ONCE (owner) — not a piece you return to the
   * way you return to a painting — and the listening happens away from the
   * screen. Prayer is its own beat after it, the way the picture practice
   * ends in prayer rather than in a record. The last
   * beat is the log this page already was, so nothing about what gets recorded
   * changes; the deck is the way in to it, and the log stays its own view for
   * going back over what you've sat with.
   */
  /**
   * Owner: "have the log before the second prompt."
   *
   * intro · listen · LOG · lift it in prayer.
   *
   * The recording is the middle of the practice, not the end of it. Writing
   * down what you listened to while it's fresh, and THEN lifting what it
   * stirred, leaves you in prayer rather than in a form — which is how the
   * picture practice ends too. Ending on the log made the last thing you did
   * data entry.
   */
  /**
   * LISTEN is the invitation alone; FIND is Lately and the search (owner,
   * 2026-09-18: "Split this into two pages … The prompt first then the recent
   * and search"). The one slide had grown past the screen, pushing the
   * Hymns/Hildegard pills under the deck's footer.
   */
  // ONE LISTENING BEAT AGAIN (owner, 2026-09-19: "Revert audio Divina to the
  // previous slide order just with the hymn pill"). The Choose slide folds back
  // into Listen: the prompt, then Lately and the catalogue pills under it.
  // FIND stays as a name for the same step so the rest reads unchanged.
  /**
   * ?log=1 — a catalogue (Hymns, Hildegard) opened the music in another app
   * and sent the person here, so the deck starts on the log, which the
   * pendingListen hand-off has already filled in. The query is then dropped so
   * a reload doesn't land on the log again.
   */
  /**
   * ?lift=1 — the hymn player's Done (pages/video-watch), which has ALREADY
   * logged what was heard (owner, 2026-09-19: "the done proceeds in the
   * slideshow to the closing prompt of taking a moment to bring to god… and
   * have it be logged"). So the deck opens on its closing prompt, and
   * `loggedHere` is set: nothing logs again on arrival, and stepping BACK from
   * the prayer skips the log rather than offering an empty form for something
   * already written down. On iOS the same landing comes from the reader
   * closing — see lib/afterReader.
   */
  useEffect(() => {
    try {
      const q = new URLSearchParams(window.location.search);
      const toLog = q.get("log") === "1";
      const toLift = q.get("lift") === "1";
      if (!toLog && !toLift) return;
      if (toLift) loggedHere.current = true;
      setDeckStep(toLift ? LIFT : logStep);
      window.history.replaceState(window.history.state, "", window.location.pathname);
    } catch { /* no URL to read */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The pill's section label — the office's "N of M · Section" shape.
  /** Any beat before the prayer becomes the player once Phoebe is holding the
   *  music: LISTEN when a catalogue handed it over, FIND when it was chosen
   *  from Lately or the search — and HOW or LOG when a slow play finished
   *  after the person paged on (audit, 2026-09-18: music with no controls). */
  const playerShowing = deckStep > INTRO && deckStep < LIFT && !!nowPlaying;

  // ——— Library (curated albums) ———
  if (view === "library") {
    const openLink = (url: string | null) => { if (url) void openExternal(url, { system: true }); };
    return (
      <RiseSheet bgPhoto={null}>
        {() => (
          <motion.div className="w-full" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
            <button
              onClick={() => { if (libraryAlbum) { setLibraryAlbum(null); } else { setView("deck"); } }}
              className="text-[14px] mb-5 inline-flex items-center gap-1.5"
              style={{ color: SAGE, fontFamily: SPACE_GROTESK, background: "none", border: "none", cursor: "pointer", padding: 0 }}
            >
              ← <span>{libraryAlbum ? "Library" : "Audio Divina"}</span>
            </button>

            {!libraryAlbum && (
              <>
                <h1 className="text-xl font-bold leading-tight mb-1" style={{ color: WARM, fontFamily: SPACE_GROTESK }}>Library</h1>
                <p className="text-xs mb-5" style={{ color: SAGE }}>Albums to sit with — tap one to open a track in Apple Music or Spotify.</p>
                {curatedAlbums.length === 0 ? (
                  <p className="text-[14px] leading-relaxed mt-10 text-center" style={{ color: "rgba(143,175,150,0.7)", fontFamily: SERIF, fontStyle: "italic" }}>
                    Nothing in the library yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    {curatedAlbums.map((a) => (
                      <button
                        key={a.id}
                        onClick={() => setLibraryAlbum(a)}
                        className="text-left rounded-2xl overflow-hidden"
                        style={{ ...glassRow, padding: 10, cursor: "pointer" }}
                      >
                        {a.artworkUrl ? (
                          <img src={a.artworkUrl} alt="" loading="lazy" decoding="async" className="w-full aspect-square object-cover rounded-lg mb-2" style={{ backgroundColor: "rgba(46,107,64,0.3)" }} />
                        ) : (
                          <div className="w-full aspect-square rounded-lg mb-2 flex items-center justify-center text-[28px]" style={{ background: "rgba(46,107,64,0.3)" }}>🎧</div>
                        )}
                        <p className="text-[13px] font-medium leading-snug" style={{ color: WARM, fontFamily: SPACE_GROTESK, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{a.title}</p>
                        <p className="text-[11.5px] mt-0.5" style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>{a.artist}</p>
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}

            {libraryAlbum && (
              <>
                <div className="flex items-center gap-3 mb-2">
                  {libraryAlbum.artworkUrl ? (
                    <img src={libraryAlbum.artworkUrl} alt="" className="w-16 h-16 rounded-lg object-cover flex-shrink-0" style={{ backgroundColor: "rgba(46,107,64,0.3)" }} />
                  ) : (
                    <div className="w-16 h-16 rounded-lg flex-shrink-0 flex items-center justify-center text-[28px]" style={{ background: "rgba(46,107,64,0.3)" }}>🎧</div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[16px] font-bold leading-tight" style={{ color: WARM, fontFamily: SPACE_GROTESK }}>{libraryAlbum.title}</p>
                    <p className="text-[13px] mt-0.5" style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>{libraryAlbum.artist}</p>
                  </div>
                </div>
                {libraryAlbum.note && (
                  <p className="text-[13px] leading-relaxed mb-4" style={{ color: "rgba(143,175,150,0.85)", fontFamily: SERIF, fontStyle: "italic" }}>{libraryAlbum.note}</p>
                )}
                <div className="flex gap-2 mb-5">
                  {libraryAlbum.appleUrl && (
                    <button onClick={() => openLink(libraryAlbum.appleUrl)} className="flex-1 rounded-full py-2 text-[13px] font-semibold" style={{ ...FROST_CTA, color: WARM, fontFamily: SPACE_GROTESK }}>
                      Open album in Apple Music
                    </button>
                  )}
                  {libraryAlbum.spotifyUrl && (
                    <button onClick={() => openLink(libraryAlbum.spotifyUrl)} className="flex-1 rounded-full py-2 text-[13px] font-semibold" style={{ ...FROST_CTA, color: WARM, fontFamily: SPACE_GROTESK }}>
                      Open album in Spotify
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-2">
                  {libraryAlbum.tracks.map((t) => (
                    <div key={t.id} className="flex items-center gap-3 rounded-2xl px-4 py-3" style={glassRow}>
                      <span style={{ color: DECK_FAINT, fontFamily: SPACE_GROTESK, fontSize: 12, width: 20, textAlign: "right", flexShrink: 0 }}>{t.trackNumber}</span>
                      <span className="flex-1 min-w-0 text-[13.5px]" style={{ color: WARM, fontFamily: SPACE_GROTESK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.title}</span>
                      {t.appleUrl && (
                        <button onClick={() => openLink(t.appleUrl)} aria-label="Open in Apple Music" className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.10)", color: WARM }}>
                          A
                        </button>
                      )}
                      {t.spotifyUrl && (
                        <button onClick={() => openLink(t.spotifyUrl)} aria-label="Open in Spotify" className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-[15px]" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.10)" }}>
                          🎵
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        )}
      </RiseSheet>
    );
  }

  /**
   * THE OLD SINGLE-PAGE FORM IS GONE (owner: "i asked that page it goes to
   * after to be taken out").
   *
   * It was only ever reachable from INSIDE the deck — its ✕, its closing
   * button, and the View-all sheet's back link all pointed at it — so nothing
   * outside this file could route to it, and every one of those three now
   * either leaves the practice or returns to the deck. Deleting it took the
   * hero, the week strip and the log shelf with it; the deck's own closing
   * slide already carries the recent listening and its View all.
   */
  if (view !== "history") {
    const atLog = deckStep === LOG;
    /**
     * THE LOG IS REQUIRED (owner: "it shouldn't go forward until they've
     * logged something").
     *
     * The deck used to walk past an empty form, which made the record
     * optional in a practice whose whole middle beat is making one — you could
     * arrive at the prayer having named nothing, and nothing would be kept.
     *
     * The old note here warned that a disabled button on a MIDDLE beat is a
     * locked door rather than a "finish this to be done", and that stands —
     * so the gate opens two ways. Something typed opens it, and so does
     * having ALREADY logged today: logToday() clears the form, so anyone
     * coming back through the deck a second time faces an empty field with
     * their listen safely recorded, and must not be held there. The ✕ also
     * still closes the deck from this beat, so the door is only to the next
     * beat, never out of the practice.
     */
    /**
     * A SONG, named, before the deck moves on.
     *
     * Owner: "they shouldn't be able to advance in the slideshow until they've
     * picked a song."
     *
     * This used to read `what.trim() || keptToday`, and the second half was
     * the hole: anyone who had already logged today could walk past an EMPTY
     * field, which is exactly "advancing without picking a song". The escape
     * existed for a real reason — logToday clears the form, so coming back
     * through the deck met a blank field with the listen safely recorded, and
     * holding them there would have been a locked door.
     *
     * The prefill below removes the need for the escape: a second pass finds
     * today's song already in the field, so the gate can be strict and still
     * trap nobody. The ✕ closes the deck from this beat regardless, so the
     * door is only ever to the next beat, never out of the practice.
     */
    // Named something — or already logged today, in which case this beat is
    // behind them and the pill reads "Continue" (see the label below). Both,
    // because the field no longer refills itself and an empty one would
    // otherwise trap someone who logged an hour ago.
    const logSatisfied = !!what.trim() || keptToday;
    /**
     * Log what Phoebe is playing — the player's "Log this listening", and the
     * deck's Next while the player is up. The music keeps going: the
     * listening is the practice and it isn't over. Explicit title, never
     * `what` from state (a tap that set and logged would read the old one).
     */
    const logNowPlaying = () => {
      if (!nowPlaying) return;
      // Kept for the day, but not written down (see `noLog`).
      if (noLog) { markPracticeDoneToday("listening"); loggedHere.current = true; return; }
      const title = (nowPlaying.title ?? "").trim();
      const already = entries.some((e) => e.day === todayYmd
        && e.what.trim().toLowerCase() === title.toLowerCase());
      if (title && !already) {
        logMutation.mutate({ what: title, artworkUrl, medium: "streaming" });
        markPracticeDoneToday("listening");
        // Phoebe played it, so it was streamed — not the remembered Vinyl/CD
        // choice from some earlier log (audit, 2026-09-18).
        saveListeningEntry({ minutes: 0, songs: 1, medium: "streaming", what: title, artworkUrl });
      }
      loggedHere.current = true;
    };
    const next = () => {
      // Next from the PLAYER (owner, 2026-09-18): "Listen … in the way that
      // is best for you" and "what did you listen to?" are for music played
      // somewhere else. Phoebe is playing this one and already knows what it
      // is — so Next logs it and goes on to the prayer beat.
      if (playerShowing) { logNowPlaying(); setDeckStep(LIFT); return; }
      // Without a log, HOW leads straight to the prayer.
      if (noLog && deckStep === HOW) { setDeckStep(LIFT); return; }
      if (!noLog && deckStep === LISTEN) { setDeckStep(LOG); return; }
      if (deckStep < LAST) setDeckStep((n) => n + 1);
    };
    const prev = () => {
      // Stepping back from the prayer beat skips the log once it's been done —
      // logToday clears the form, so going back to it showed an empty one,
      // which reads as "it didn't save".
      if (deckStep === LIFT && loggedHere.current) { setDeckStep(FIND); return; }
      if (noLog && deckStep === LIFT) { setDeckStep(HOW); return; }
      if (!noLog && deckStep === LOG) { setDeckStep(LISTEN); return; }
      // Sent here by a catalogue's play button: they came from a shelf and
      // want the rest of it, not the deck's Begin slide they never saw.
      if (playerShowing && cameFrom.current) { setLocation(cameFrom.current); return; }
      if (deckStep > INTRO) setDeckStep((n) => n - 1);
    };
    // Tap the left half to go back, the right half forward; swipe likewise —
    // lifted from the office deck and Visio Divina so every deck in the app
    // answers a gesture the same way. Not on the LOG beat: its taps belong to
    // the search field and the button.
    const gestureNav = !atLog;
    const onTapNavigate = (e: React.MouseEvent) => {
      if (!gestureNav) return;
      if ((e.target as HTMLElement | null)?.closest('button, a, input, textarea, select, label, [role="button"]')) return;
      if (e.clientX < window.innerWidth / 2) prev(); else next();
    };
    const onTouchStart = (e: React.TouchEvent) => {
      if (!gestureNav) return;
      deckTouch.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY };
    };
    const onTouchEnd = (e: React.TouchEvent) => {
      const start = deckTouch.current; deckTouch.current = null;
      if (!gestureNav || !start) return;
      const dx = e.changedTouches[0]!.clientX - start.x;
      const dy = e.changedTouches[0]!.clientY - start.y;
      if (Math.abs(dy) > Math.abs(dx) || Math.abs(dx) < 50) return;
      if (dx < 0) next(); else prev();
    };
    return (
      /**
       * Visio Divina's shell, not a drawer (owner). A rise-from-the-bottom
       * sheet reads as a panel over the app you were in; these practices are
       * somewhere you GO. Same ground, same leaf backdrop, same Back / title /
       * ✕ chrome, same footer — so the two decks are recognisably the same
       * kind of thing.
       */
      <div style={{ position: "fixed", inset: 0, background: lightenable(DECK_BG), isolation: "isolate", display: "flex", flexDirection: "column", overflow: "hidden" }}
           onClick={onTapNavigate} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {deckBackdrop ? (
          <>
            <motion.img
              src={deckBackdrop}
              alt=""
              aria-hidden
              initial={{ opacity: 0 }}
              // Under the player the leaves come up to the icon gallery's
              // ground (owner, 2026-09-18: "leaf background, like the icons
              // gallery") — the cover sits on them the way a work does there.
              animate={{ opacity: playerShowing ? 0.38 : 0.22 }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", filter: "brightness(var(--bg-photo, 1))", objectFit: "cover", zIndex: -1 }}
            />
            <div aria-hidden style={{
              position: "absolute", inset: 0, zIndex: -1,
              background: playerShowing
                ? "linear-gradient(180deg, rgba(5,13,8,0.74) 0%, rgba(5,13,8,0.66) 45%, rgba(5,13,8,0.8) 100%)"
                : "linear-gradient(180deg, rgba(8,22,15,calc(0.62 * var(--bg-wash, 1))) 0%, rgba(8,22,15,calc(0.80 * var(--bg-wash, 1))) 52%, rgba(8,22,15,calc(0.90 * var(--bg-wash, 1))) 100%)",
            }} />
          </>
        ) : (
          <AnimatedBackground base={DECK_BG} variant="subtle" />
        )}

        {/* Back / title / close — Visio's own header, to the pixel. */}
        {/* Same top padding as the office header (max(1.5rem, safe-top)) —
            safe-top + 12 sat ~12pt lower than the office's on a real notch. */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "max(1.5rem, env(safe-area-inset-top)) 16px 8px", gap: 10 }}>
          <button
            type="button"
            onClick={prev}
            disabled={deckStep === INTRO}
            style={{ userSelect: "none", WebkitTapHighlightColor: "transparent", background: "none", border: "none", color: SAGE, opacity: deckStep === INTRO ? 0.2 : 1, fontFamily: SPACE_GROTESK, fontSize: 14, cursor: deckStep === INTRO ? "default" : "pointer", padding: 6 }}
          >
            ← Back
          </button>
          {/* The office's frosted title pill, not a bare eyebrow — same chrome
              as bcp-daily-office, Lectio and Visio. */}
          <span
            className="rounded-full"
            style={{ background: "rgba(9,26,16,0.297)", backdropFilter: "blur(11.34px)", WebkitBackdropFilter: "blur(11.34px)", border: `1px solid ${DECK_BORDER}`, color: WARM, fontSize: 12, fontWeight: 600, letterSpacing: "0.04em", padding: "6px 16px", fontFamily: SPACE_GROTESK, whiteSpace: "nowrap" }}
          >
            Audio Divina
          </span>
          <button
            type="button"
            // CLOSE MEANS CLOSE. It used to drop you onto the old
            // single-page form — the page the owner asked to be taken out —
            // so the one control that says "I am done here" was the one that
            // handed you a second, older version of the same practice.
            onClick={() => setLocation("/dashboard")}
            aria-label="Close"
            style={{ userSelect: "none", WebkitTapHighlightColor: "transparent", width: 38, height: 38, borderRadius: 999, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(9,26,16,0.297)", backdropFilter: "blur(11.34px)", WebkitBackdropFilter: "blur(11.34px)", border: `1px solid ${DECK_BORDER}`, color: WARM, cursor: "pointer", padding: 0, fontSize: 15 }}
          >
            ✕
          </button>
        </div>

        {/* The beat itself — vertically centred, the way Visio's are (owner:
            "the previous slides are not vertically centered"). The LOG beat
            fills from the top instead: it's a form that can outgrow the screen,
            and centring it puts the first field under your thumb. */}
        <div
          style={{
            flex: 1, minHeight: 0, display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: atLog ? "flex-start" : "center",
            padding: "0 20px", gap: 16, overflowY: "auto",
          }}
        >
            <motion.div
              key={deckStep}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.34, ease: "easeOut" }}
              className="w-full flex flex-col items-center gap-4"
            >

              {/* Centred, like Visio's opening beat — the deck centres its
                  content vertically now, and a left-ragged title inside a
                  centred column reads as a mistake rather than a choice. */}
              {deckStep === INTRO && (
                <div className="w-full text-center" style={{ maxWidth: 480 }}>
                  <h1 className="prompt-rise text-[30px] font-bold leading-tight mb-3" style={{ color: WARM, fontFamily: SPACE_GROTESK, letterSpacing: "-0.02em" }}>
                    Sacred listening
                  </h1>
                  {/* PHOEBE ON THE FIRST SLIDE TOO (owner, 2026-12-16: "it
                      should also be on the first line"), as on the log slide. */}
                  <div className="text-left mb-5">
                    <PhoebeSays>
                      Take time once a day to connect with God through music.
                    </PhoebeSays>
                  </div>
                  {/* HIDDEN FOR NOW (owner, 2026-09-02: "hide the browse the
                      library on audio divina for now").
                      The library itself is untouched — setView("library") and
                      the whole SacredLibrary view still work, and /listening
                      still reaches them by any other route. Only this entry
                      point is withdrawn, so nothing is torn out and turning it
                      back on is deleting this comment and the `false &&`.
                      Was: a curated library (Coltrane, Taizé, …) admins can
                      build — a way in for someone with nothing in mind yet,
                      not a replacement for "let a song come to mind". */}
                  {false && (
                  <button
                    type="button"
                    onClick={() => setView("library")}
                    className="text-[14px]"
                    style={{ color: DECK_FAINT, fontFamily: SPACE_GROTESK, background: "none", border: "none", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}
                  >
                    Browse the library<CtaArrow />
                  </button>
                  )}
                  {/* No "Play with" chooser: YouTube is the only way music
                      plays now (owner, 2026-09-19: "just use youtube only"). */}
                </div>
              )}

              {/* The prompts are set exactly as Visio's are (owner: "the prompts
                  are different") — .prompt-rise, the app's illuminated
                  rise: a 6px lift as they fade in, then a slow breathing glow.
                  Space Grotesk, upright, 21px, same measure. */}
              {deckStep === LISTEN && !nowPlaying && (
                <p className="prompt-rise text-center" style={{ color: WARM, fontFamily: SPACE_GROTESK, fontSize: 21, fontWeight: 500, lineHeight: 1.6, maxWidth: 480, margin: 0 }}>
                  {/* The second half moved to the track page (owner: "Take
                      this off that page and put it under the YouTube") — both
                      halves live in lib/listenPrompt so they can't drift. */}
                  {LISTEN_INVITATION}
                </p>
              )}

              {deckStep === FIND && !nowPlaying && (
                <div className="w-full flex flex-col items-center gap-5" style={{ maxWidth: 480 }}>
                  {/**
                    * The last three, under the invitation (owner).
                    *
                    * "Let a song come to mind" is a real ask, and on the days
                    * nothing comes the practice stalls at its second beat. What
                    * you have already sat with is the most likely place for one
                    * to come from.
                    *
                    * These USED to be deliberately inert, on the reasoning that
                    * choosing here would make the practice a picker. The owner
                    * asked for the picker (2026-09-18: "if they tap a song in
                    * recents it would start playing"), so a tap now plays it
                    * and fills the log. Buttons, not divs — the deck pages
                    * forward on any tap in its right half and stands down only
                    * for button/a/[role=button].
                    */}
                  {lately.rows.length > 0 && (
                    <div className="w-full flex flex-col gap-2">
                      <p className="text-center" style={{ color: DECK_FAINT, fontFamily: SPACE_GROTESK, fontSize: 10.5, letterSpacing: "0.18em", textTransform: "uppercase", margin: 0 }}>
                        Lately
                      </p>
                      {[
                        ...lately.rows.map((e) => ({ e, sub: relDay(e.day) })),
                        ...(lately.most ? [{ e: lately.most, sub: "Your most listened to this month" }] : []),
                      ].map(({ e, sub }) => (
                        <button
                          key={e.id}
                          type="button"
                          onClick={() => logRecent({ what: e.what, artworkUrl: e.artworkUrl, medium: e.medium })}
                          className="active:scale-[0.99]"
                          style={{
                            display: "flex", alignItems: "center", gap: 10, width: "100%",
                            padding: 8, borderRadius: 12, textAlign: "left", cursor: "pointer",
                            background: "rgba(240,237,230,0.05)",
                            backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)",
                            border: `1px solid ${DECK_BORDER}`,
                          }}
                        >
                          {e.artworkUrl ? (
                            <img src={e.artworkUrl} alt="" loading="lazy" decoding="async"
                              style={{ width: 38, height: 38, objectFit: "cover", borderRadius: 7, flex: "0 0 auto" }} />
                          ) : (
                            <span aria-hidden style={{ width: 38, height: 38, borderRadius: 7, flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, background: "rgba(46,107,64,0.3)" }}>
                              {MEDIUM_EMOJI[e.medium] ?? "🎧"}
                            </span>
                          )}
                          <span style={{ minWidth: 0, flex: 1 }}>
                            <span style={{ display: "block", color: WARM, fontFamily: SPACE_GROTESK, fontSize: 14, lineHeight: 1.3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {e.what?.trim() || (MEDIUM_EMOJI[e.medium] ?? "🎧")}
                            </span>
                            <span style={{ display: "block", color: DECK_FAINT, fontFamily: SPACE_GROTESK, fontSize: 11, marginTop: 2 }}>
                              {sub}
                            </span>
                          </span>
                          {canPlayInApp && (
                            <span
                              aria-hidden
                              style={{
                                flex: "0 0 auto", width: 28, height: 28, borderRadius: 999,
                                display: "flex", alignItems: "center", justifyContent: "center",
                                background: "rgba(46,107,64,0.45)", border: "1px solid rgba(143,175,150,0.55)",
                              }}
                            >
                              <svg width="10" height="11" viewBox="0 0 10 11" style={{ display: "block", marginLeft: 2 }}>
                                <path d="M0 0.7 A0.7 0.7 0 0 1 1 0.1 L9.4 4.9 A0.7 0.7 0 0 1 9.4 6.1 L1 10.9 A0.7 0.7 0 0 1 0 10.3 Z" fill={WARM} />
                              </svg>
                            </span>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                  {/**
                    * SEARCH, right here (owner, 2026-09-18: "with apple music
                    * enabled, put a search bar where the last-three and the
                    * other options are… tapping a result plays it AND is the
                    * log — they don't need to go to another log screen, just
                    * hit log").
                    *
                    * Only when Apple Music can actually play it: on every other
                    * build this beat's answer is "go and play it wherever you
                    * play music", and a search box that can only ever hand you
                    * back out would be a worse version of the Hymns pill below.
                    *
                    * It writes the SAME state the log field writes, so a tap
                    * fills the log as well as starting the music — which is
                    * what makes "just hit log" true.
                    */}
                  {/* NO SEARCH FIELD HERE (owner, 2026-09-19: "Take out the
                      search field from the second slide of audio divina").
                      It stood under the prompt for part of an evening and came
                      straight back out: this beat asks you to let a song come
                      to mind, and a text field answers a different question.
                      The log slide further on is where what you listened to
                      gets written down. */}
                  {/**
                    * TWO PILLS, SIDE BY SIDE (owner, 2026-12-09: "let's have
                    * two pills side by side. On the left it says browse
                    * catalog, on the right it says choose your own. When you
                    * go to choose your own, have it just go to what did you
                    * listen to").
                    *
                    * The two real answers to "let a song come to mind" stand
                    * as equals: one hands you a shelf, the other takes the
                    * song you already have in mind straight to the log. The
                    * catalogues keep their own pill (owner, 2026-09-19: "let
                    * do a browse catalogue pill again that brings up different
                    * options"); the sheet still lists them from
                    * lib/youtubeCatalogues' MUSIC_CATALOGUES, so the next
                    * catalogue needs nothing here.
                    *
                    * A guest (`noLog`) has no log beat to go to, so they get
                    * the catalogue pill alone, full width, as before.
                    */}
                  {/* ONE LINE EACH, NO ICONS (owner, 2026-12-10: "We want the pils to be
                      one line" · "maybe take out the icons" · "maybe just do
                      Catalouges"). */}
                  <div style={{ display: "flex", justifyContent: "center", gap: 10, width: "100%", maxWidth: 420 }}>
                    <button
                      type="button"
                      onClick={() => setLibraryOpen(true)}
                      className="rounded-full transition-opacity hover:opacity-90 active:scale-[0.99]"
                      style={{
                        ...FROST_CTA, color: WARM, fontFamily: SPACE_GROTESK,
                        fontSize: 14, fontWeight: 600, padding: "12px 14px", cursor: "pointer", whiteSpace: "nowrap",
                        display: "flex", alignItems: "center", gap: 8,
                        flex: 1, minWidth: 0, maxWidth: noLog ? 320 : undefined,
                        justifyContent: "center",
                      }}
                    >
                      Catalogues
                    </button>
                    {!noLog && (
                      <button
                        type="button"
                        onClick={() => {
                          /**
                           * Straight to "What did you listen to?", with the
                           * field EMPTY: this pill is for a song already in
                           * mind, so anything a recent tap left behind -- the
                           * title, its artwork, its confirm question -- would
                           * be answering for them.
                           */
                          setQuery(""); setWhat(""); setArtworkUrl("");
                          setPicked(false); setLogFromRecent("");
                          setResults([]);
                          setDeckStep(LOG);
                        }}
                        className="rounded-full transition-opacity hover:opacity-90 active:scale-[0.99]"
                        style={{
                          ...FROST_CTA, color: WARM, fontFamily: SPACE_GROTESK,
                          fontSize: 14, fontWeight: 600, padding: "12px 14px", cursor: "pointer", whiteSpace: "nowrap",
                          display: "flex", alignItems: "center", gap: 8,
                          flex: 1, minWidth: 0, justifyContent: "center",
                        }}
                      >
                        Choose your own
                      </button>
                    )}
                  </div>
                  {/* What the ONE pill did not say on its own (owner,
                      2026-09-20: "under the catalouge, have some text under it
                      about 'or play a new selection and log it in on the
                      following slides'"). The Choose-your-own pill now says
                      it, and in a form you can tap -- so the note stays only
                      for the guest deck, which has no second pill. */}
                  {noLog && (
                  <p
                    className="text-center"
                    style={{
                      marginTop: 10, color: "rgba(143,175,150,0.7)", fontFamily: SPACE_GROTESK,
                      fontSize: 10.5, fontWeight: 600, letterSpacing: "0.14em", textTransform: "uppercase",
                      lineHeight: 1.5,
                    }}
                  >
                    Or play a new selection and log it in on the following slides
                  </p>
                  )}
                </div>
              )}

              {/* THE PLAYER (owner: "if they are listening in app do a
                  player"). Phoebe is holding the music, so this beat stops
                  being an invitation to go and find some and becomes the thing
                  playing it — drawn like the podcast player (owner,
                  2026-09-18): the cover centred, a progress bar, and back /
                  next when an album or playlist is playing. See
                  components/MusicPlayer.tsx.

                  Lock screen and Control Center carry the same controls, since
                  MusicKit owns the playback — so leaving Phoebe mid-hymn does
                  not lose it. */}
              {/* Outside the deck's tap-to-page: a tap on the sheet's scrim
                  must close it, not turn the page underneath. */}
              <div onClick={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} onTouchEnd={(e) => e.stopPropagation()}>
                <MusicLibrarySheet
                  open={libraryOpen}
                  onClose={() => setLibraryOpen(false)}
                  onPick={(path) => { setLibraryOpen(false); setLocation(path); }}
                />
              </div>

              {playerShowing && nowPlaying && (
                <MusicPlayer
                  title={nowPlaying.title}
                  artworkUrl={artworkUrl}
                  backdrop={deckBackdrop}
                  onMinimize={() => {
                    // Out of the player: back to the shelf it came from, or
                    // to Choose with the music stopped — not to the other
                    // listening beat, which would show this player again.
                    if (cameFrom.current) { setLocation(cameFrom.current); return; }
                    void stopAppleMusicNative();
                    setNowPlaying(null);
                    setPaused(false);
                    setDeckStep(FIND);
                  }}
                  paused={paused}
                  onTogglePause={() => {
                    if (paused) { void resumeAppleMusicNative(); setPaused(false); }
                    else { void pauseAppleMusicNative(); setPaused(true); }
                  }}
                  onPausedChange={setPaused}
                >
                  <button
                    type="button"
                    onClick={() => {
                      /**
                       * THIS IS THE LOG (owner, 2026-09-18: "If something is
                       * playing and they hit the Log pill, that IS the log —
                       * count it and go to the last screen").
                       *
                       * It used to stop the music and drop you on the log form
                       * to type in the title of the thing Phoebe was playing a
                       * second ago. What is playing is the answer, so it is
                       * written straight through and the deck goes to its
                       * closing slide — and the music keeps going, because the
                       * listening is the practice and it is not over.
                       */
                      logNowPlaying();
                      setDeckStep(DONE);
                    }}
                    className="transition-opacity hover:opacity-90 active:scale-[0.99]"
                    style={MUSIC_PLAYER_PILL}
                  >
                    Log this listening
                  </button>
                </MusicPlayer>
              )}

              {/* Owner: a beat between choosing the song and logging it —
                  "listen to the song in the way that is best for you at this
                  moment, then come back to log the song and continue in this
                  practice." The listening happens away from the screen, and
                  this is the beat that says so: how you play it is yours, and
                  the deck waits. */}
              {deckStep === HOW && (
                <p className="prompt-rise text-center" style={{ color: WARM, fontFamily: SPACE_GROTESK, fontSize: 21, fontWeight: 500, lineHeight: 1.6, maxWidth: 480, margin: 0 }}>
                  {/* Nothing to come back TO when there is no log (see `noLog`) —
                      they come back to the prayer instead. */}
                  {noLog
                    ? "Listen to the song in the way that is best for you at this moment. Then come back and continue in this practice."
                    : "Listen to the song in the way that is best for you at this moment. Then come back to log it and continue in this practice."}
                </p>
              )}

              {deckStep === LIFT && (
                <p className="prompt-rise text-center" style={{ color: WARM, fontFamily: SPACE_GROTESK, fontSize: 21, fontWeight: 500, lineHeight: 1.6, maxWidth: 480, margin: 0 }}>
                  Take a moment to lift to God what may be on your heart.
                </p>
              )}

              {/**
                * THE CLOSING SLIDE — a list of cards, like Visio Divina's.
                *
                * Owner: "the last slide of audio should look more like the
                * visio, not the other audio with the big thumbnail — a list of
                * cards." The log page opens on ONE big hero, which is the
                * right shape for a page you visit to see what you're keeping
                * and the wrong shape for the end of a practice: what closes a
                * deck is the little gathering of what you've sat with, the
                * newest one first. Same frosted row, same 52px thumbnail, same
                * two lines the picture practice uses — so the two practices
                * end the same way.
                */}
              {deckStep === DONE && (
                <div style={{ width: "100%", maxWidth: 460, display: "flex", flexDirection: "column", gap: 10 }}>
                  {/* A TITLE, then an eyebrow over the cards (owner). "Audio
                      Divina complete" was set as a 10px caption, which is the
                      size the app uses for LABELS — so the one line that says
                      the practice is finished was the quietest thing on its
                      own closing slide. It's the heading now, matched to the
                      deck's other titles, and the caption size goes to the
                      thing it actually labels: the list underneath. */}
                  <h1 className="text-center text-[26px] font-bold leading-tight" style={{ color: WARM, fontFamily: SPACE_GROTESK, letterSpacing: "-0.02em", margin: "0 0 6px" }}>
                    Audio Divina complete
                  </h1>
                  {sortedEntries.length > 0 && (
                    <p className="text-center" style={{ color: DECK_FAINT, fontFamily: SPACE_GROTESK, fontSize: 11, letterSpacing: "0.18em", textTransform: "uppercase", margin: "0 0 2px" }}>
                      Recent listening
                    </p>
                  )}
                  {sortedEntries.slice(0, 5).map((e) => (
                    <div
                      key={e.id}
                      style={{
                        userSelect: "none", WebkitTapHighlightColor: "transparent",
                        display: "flex", alignItems: "center", gap: 12, width: "100%",
                        padding: 10, borderRadius: 14, textAlign: "left",
                        background: "rgba(240,237,230,0.06)",
                        backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)",
                        border: `1px solid ${DECK_BORDER}`,
                      }}
                    >
                      {e.artworkUrl ? (
                        <img src={e.artworkUrl} alt="" loading="lazy" decoding="async"
                          style={{ width: 52, height: 52, objectFit: "cover", borderRadius: 8, flex: "0 0 auto", boxShadow: "0 6px 18px rgba(0,0,0,0.45)" }} />
                      ) : (
                        <span aria-hidden style={{ width: 52, height: 52, borderRadius: 8, flex: "0 0 auto", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, background: "rgba(46,107,64,0.3)" }}>
                          {MEDIUM_EMOJI[e.medium] ?? "🎧"}
                        </span>
                      )}
                      <span style={{ minWidth: 0, flex: 1 }}>
                        <span style={{ display: "block", color: WARM, fontFamily: SPACE_GROTESK, fontSize: 15.5, lineHeight: 1.3 }}>
                          {e.what?.trim() || (MEDIUM_EMOJI[e.medium] ?? "🎧")}
                        </span>
                        <span style={{ display: "block", color: DECK_FAINT, fontFamily: SPACE_GROTESK, fontSize: 11.5, marginTop: 3 }}>
                          {MEDIUM_EMOJI[e.medium] ?? "🎧"} {relDay(e.day)}
                        </span>
                      </span>
                    </div>
                  ))}
                  {/* "Your listening will gather here" is a promise, and with
                      no account there is nothing for it to gather into (see
                      `noLog`) — the closing slide is just the closing then. */}
                  {sortedEntries.length === 0 && (
                    <p className="text-center" style={{ color: DECK_FAINT, fontFamily: SPACE_GROTESK, fontSize: 14, lineHeight: 1.6, margin: "8px 0 0" }}>
                      {noLog ? "Go in peace." : "Your listening will gather here."}
                    </p>
                  )}
                  {/* VIEW ALL (owner) — the slide shows the five most recent,
                      and until now that was the end of it: no way from the
                      close of the practice to everything you've sat with. The
                      full log is a view this page already has; this is the
                      door to it. Same phrasing as the log page's own shelf
                      link, so it's recognisably the same door.

                      It leaves the deck, so it resets the deck the way "Done"
                      does — otherwise coming back in would drop you on the
                      closing slide of a practice you hadn't done yet. */}
                  {sortedEntries.length > 0 && (
                    <button
                      type="button"
                      onClick={() => { loggedHere.current = false; setDeckStep(INTRO); setView("history"); }}
                      style={{
                        userSelect: "none", WebkitTapHighlightColor: "transparent",
                        alignSelf: "center", marginTop: 6, background: "none", border: "none",
                        color: SAGE, fontFamily: SPACE_GROTESK, fontSize: 13, cursor: "pointer", padding: "8px 12px",
                      }}
                    >
                      View all ›
                    </button>
                  )}
                </div>
              )}

              {atLog && (
                <div className="w-full">
                  {/* PHOEBE SAYS HOW (owner, 2026-12-12) — the line the HOW beat
                      used to carry alone, now over the search, the way she
                      speaks in the Daily Quizzes. Not over a confirm of a
                      recent pick: that one is already chosen and played. */}
                  {!logFromRecent && (
                    <PhoebeSays>
                      Listen to a song in the way that is best for you right now. Then come back and write down what you heard.
                    </PhoebeSays>
                  )}
                  {/* A TITLE, not a field label (owner) — every other beat in
                      the deck leads with one, and this one led with a caption
                      in 10px caps. */}
                  <h1 className="text-[26px] font-bold leading-tight mb-4" style={{ color: WARM, fontFamily: SPACE_GROTESK, letterSpacing: "-0.02em" }}>
                    {logFromRecent
                      ? (alreadyLoggedThis ? "You've already kept this today" : "Keep this again?")
                      : "What did you listen to?"}
                  </h1>
                  {/**
                    * THE CONFIRMATION (owner, 2026-12-09: "go to the log page
                    * and then confirm that's what you want to log"). A tap on
                    * Lately fills the field, which on its own is a form that
                    * looks already answered -- so the slide names the song back
                    * and the deck's "Log it" is the yes. Editing the field
                    * clears this and the heading returns to the question.
                    *
                    * When it is already in today's log the heading says so and
                    * the pill reads "Continue", so nobody writes the row twice.
                    */}
                  {logFromRecent && (
                    <p className="text-[14px] mb-3" style={{ color: SAGE, fontFamily: SPACE_GROTESK, lineHeight: 1.5 }}>
                      {alreadyLoggedThis
                        ? <>“{logFromRecent}” is already in today's log — carry on, or change it below.</>
                        : <>Log “{logFromRecent}” as today's listening, or change it below.</>}
                    </p>
                  )}
                  {/**
                    * OFFLINE THE SEARCH CANNOT ANSWER, BUT THE LOG STILL CAN
                    * (owner, 2026-09-06: "on the logging page, if they are
                    * offline say we can't search the Apple Music library
                    * currently, but you can still enter the name of what you
                    * listened to to log").
                    *
                    * The catalogue lookup is a network call; logging is not —
                    * what you type is what gets logged, online or off. So with
                    * no connection the field says which half is unavailable,
                    * rather than looking broken while a search that cannot
                    * answer spins.
                    */}
                  {!online && (
                    <p className="text-[13.5px] mb-3" style={{ color: SAGE, fontFamily: SPACE_GROTESK, lineHeight: 1.5 }}>
                      We can't search while you're offline — but type what you listened to and you can still log it.
                    </p>
                  )}
                  <input
                    value={query}
                    onChange={(e) => { setQuery(e.target.value); setPicked(false); setWhat(e.target.value); setArtworkUrl(""); setLogFromRecent(""); }}
                    onFocus={() => setSearchFocused(true)}
                    onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
                    placeholder={online ? "Search a song, album, or artist…" : "What did you listen to?"}
                    className="w-full rounded-2xl px-4 py-3.5 text-[15px] outline-none"
                    style={glassField}
                  />
                  {results.length > 0 && (
                    <div className="mt-2 flex flex-col gap-1.5 max-h-[34vh] overflow-y-auto">
                      {results.map((r, i) => (
                        <button key={`r-${i}`} type="button" onClick={() => chooseResult(r)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left active:scale-[0.99]" style={glassRow}>
                          {/* THE ARTWORK, when the result carries one (owner:
                              "still not getting images here like we used to").
                              SearchResult has always had `artworkUrl` and both
                              Spotify and Apple populate it — this row simply
                              never read it, so every result showed the generic
                              kind emoji and the search looked like a text list.
                              The emoji stays as the fallback for a result with
                              no artwork (an artist row often has none) and for
                              an image that fails to load, so a row is never
                              blank. */}
                          {r.artworkUrl ? (
                            <img
                              src={r.artworkUrl}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                              style={{ width: 34, height: 34, borderRadius: 6, objectFit: "cover", flex: "0 0 auto", backgroundColor: "rgba(46,107,64,0.3)" }}
                            />
                          ) : (
                            <span aria-hidden>{KIND_EMOJI[r.kind]}</span>
                          )}
                          <span className="min-w-0">
                            <span className="block text-[14px] truncate" style={{ color: WARM, fontFamily: SPACE_GROTESK }}>{r.title}</span>
                            {r.subtitle && <span className="block text-[12px] truncate" style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>{r.subtitle}</span>}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchFocused && !picked && query.trim().length < 2 && recents.length > 0 && (
                    <div className="mt-2 flex flex-col gap-1.5 max-h-[30vh] overflow-y-auto">
                      <p className="text-[10px] uppercase tracking-[0.18em] px-1 pt-1" style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>Recent</p>
                      {recents.map((r, i) => (
                        <button key={`rec-${i}`} type="button" onClick={() => chooseRecent(r)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left active:scale-[0.99]" style={glassRow}>
                          <span className="min-w-0 text-[14px] truncate" style={{ color: WARM, fontFamily: SPACE_GROTESK }}>{r.what}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  <p className="text-[10.5px] uppercase tracking-[0.18em] mt-5 mb-2" style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>
                    How did you listen?
                  </p>
                  <div className="flex gap-1.5">
                    {MEDIA.map((x) => {
                      const on = medium === x.id;
                      return (
                        <button
                          key={x.id}
                          type="button"
                          onClick={() => chooseMedium(x.id)}
                          className="flex-1 rounded-xl py-2.5 text-[12.5px] font-semibold active:scale-[0.98] transition-transform"
                          style={{
                            background: on ? "rgba(46,107,64,0.55)" : "rgba(9,26,16,0.297)",
                            border: `1px solid ${on ? "rgba(168,197,160,0.6)" : "rgba(200,212,192,0.18)"}`,
                            color: on ? WARM : SAGE,
                            fontFamily: SPACE_GROTESK,
                          }}
                        >
                          <span aria-hidden>{MEDIUM_EMOJI[x.id]}</span> {x.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </motion.div>
            <div aria-hidden style={{ flex: "0 0 auto", height: 84 }} />
        </div>

        {/* The office's bottom pill — Back · "N of 6 · Section" · Next — in
            place of the full-width CTA + "N / 6" (owner: match the office).
            The labels keep their jobs: "Log it" names what's missing on the
            log beat, "Done" closes. See DeckNavPill. */}
        <DeckNavPill
          // Without the log beat the numbering closes up behind it, so a
          // five-beat deck doesn't end on "6 of 5".
          label={`${(noLog ? deckStep > LOG : deckStep > HOW) ? deckStep : deckStep + 1} of ${DECK_TOTAL} · ${LISTEN_SECTION[deckStep] ?? ""}`}
          back={{ onClick: prev, disabled: deckStep === INTRO }}
          primary={{
            // Held (inert, dimmed) until something is named on the log beat —
            // or a log already exists today, in which case it just moves on.
            inert: atLog && !logSatisfied,
            onClick: () => {
              if (atLog) {
                if (!logSatisfied) return;
                // The flag means "a log was actually written", not "we passed
                // this beat" — so Back can still return to an empty form.
                if (what.trim()) { logToday(); loggedHere.current = true; }
                next();
                return;
              }
              // The closing slide finishes the practice and returns to the rhythm.
              if (deckStep === LAST) { loggedHere.current = false; setDeckStep(INTRO); setLocation("/dashboard"); return; }
              next();
            },
            label: deckStep === INTRO
              ? "Begin"
              // Prefilled from today's entry → this is not a new log (audit,
              // 2026-09-06: coming back into the deck offered "Log it" over
              // text the person had not typed, and logging again wrote a
              // duplicate row without its artwork).
              : atLog ? ((what.trim() && !alreadyLoggedThis) || !keptToday ? "Log it" : "Continue")
                : deckStep === LAST ? "Done" : "Next",
          }}
        />
      </div>
    );
  }

  // ——— History (the full log) ———
  // view === "history" — the only other thing this page is.
  {
    return (
      <RiseSheet bgPhoto={null}>
        {() => (
          <motion.div className="w-full" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}>
            <button onClick={() => { setView("deck"); setDeckStep(LAST); }} className="text-[14px] mb-5 inline-flex items-center gap-1.5" style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>
              ← <span>Audio Divina</span>
            </button>
            <h1 className="text-xl font-bold leading-tight mb-1" style={{ color: WARM, fontFamily: SPACE_GROTESK }}>Listening log</h1>
            <p className="text-xs mb-5" style={{ color: SAGE }}>What you've sat with.</p>
            {entries.length === 0 ? (
              <p className="text-[14px] leading-relaxed mt-10 text-center" style={{ color: "rgba(143,175,150,0.7)", fontFamily: SERIF, fontStyle: "italic" }}>
                Nothing logged yet. Your sittings will gather here.
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {sortedEntries.map((e) => (
                  <EntryRow key={e.id} e={e} onDelete={() => deleteEntry(e)} deleting={deleteMutation.isPending} />
                ))}
              </div>
            )}
          </motion.div>
        )}
      </RiseSheet>
    );
  }

}

/* (NowHero, WeekStrip and LogShelf lived here. They were the old
   single-page form's hero, its week strip and its shelf of recent listens,
   and nothing else ever rendered them — the deck's closing slide carries the
   recent listening now, with its own View all.) */

function EntryRow({ e, onDelete, deleting }: { e: ServerEntry; onDelete: () => void; deleting: boolean }) {
  const label = e.what?.trim() || (e.medium === "streaming" ? "Streaming" : e.medium.toUpperCase());
  return (
    <div className="flex items-center gap-3 rounded-2xl px-4 py-3" style={glassRow}>
      {e.artworkUrl ? (
        <img src={e.artworkUrl} alt="" className="w-11 h-11 rounded-lg object-cover flex-shrink-0" style={{ backgroundColor: "rgba(46,107,64,0.3)" }} />
      ) : (
        <span className="w-11 h-11 rounded-lg flex items-center justify-center text-[20px] flex-shrink-0" style={{ background: "rgba(46,107,64,0.3)" }} aria-hidden>{MEDIUM_EMOJI[e.medium] ?? "🎧"}</span>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-[14px] font-medium truncate" style={{ color: WARM, fontFamily: SPACE_GROTESK }}>{label}</p>
        <p className="text-[11.5px] mt-0.5" style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>
          {MEDIUM_EMOJI[e.medium] ?? "🎧"} {relDay(e.day)}
        </p>
      </div>
      <button
        onClick={onDelete}
        disabled={deleting}
        aria-label="Delete entry"
        className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center transition-opacity hover:opacity-100 disabled:opacity-40 self-start"
        style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.10)", color: "rgba(200,150,140,0.9)", opacity: 0.75 }}
      >
        <Trash2 size={15} />
      </button>
    </div>
  );
}
