import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import { antiphonForDay } from "@/lib/antiphons";
import { useTranslation } from "react-i18next";
import { apiRequest } from "@/lib/queryClient";
import { useQueryClient } from "@tanstack/react-query";
import { playOfficeChime, primeAudio } from "@/lib/amenFeedback";
import { isNativeShell } from "@/lib/isNativeShell";
import { useAuth } from "@/hooks/useAuth";
import { isDeviceLocalGuest } from "@/lib/guestFlag";
import { getGuestSilenceGoalMin } from "@/lib/guestSeed";
import { addGuestSilenceMinutes, getGuestSilenceMinutesToday } from "@/lib/guestSilenceLog";
import { resolveContemplationSideForSit, attributeContemplationSit } from "@/lib/contemplationSideDone";
import { getSideContemplation } from "@/lib/officePrefs";
import { enqueueSession } from "@/lib/sessionOutbox";
import { recordPendingSit } from "@/lib/contemplationPending";
import { AnimatedBackground, lightenable } from "@/components/AnimatedBackground";
import { CobreatheGlobe } from "@/components/CobreatheGlobe";
import { WhatsNextCard } from "@/components/WhatsNextCard";
import { EARTH_PHOTOS } from "@/lib/earthPhotos";
import { pickWideBackground } from "@/lib/wideBackgrounds";
import { CtaArrow } from "@/components/CtaArrow";
import { SitMusicControls } from "@/components/SitMusicControls";
import { YouTubePlayer } from "@/components/YouTubePlayer";
import { queueAt } from "@/lib/videoQueue";
import { canEmbedVideoHere } from "@/lib/videoEmbed";

// ALL CONTEMPLATION IS PRIVATE NOW (owner direction, 2026-07-02): a silent sit
// neither broadcasts the sitter's live presence nor displays anyone else's —
// no presence heartbeat POST, no who's-sitting poll, no live "praying with you
// now" rail, no closing "who sat with you" faces/count, and no "praying
// alongside" row in the Contemplation page history (which imports this flag).
// OFF for EVERYONE — this is not a guest gate. The sit itself, minutes
// logging, and goal progress are untouched, and the per-session
// public/private toggle still governs what the server STORES (older installed
// builds read that). Flip to restore the communal silence experience.
export const CONTEMPLATION_PRESENCE_ENABLED = false;

// A different calm landscape behind each silent sit (not the fixed polar bear).
// On the WEB, prefer the wide landscape set (proper aspect for a desktop
// window — the bundled EARTH photos are portrait and crop/zoom badly wide);
// on iOS the wide set isn't bundled, so fall back to EARTH.
function pickLandscape(): string {
  const wide = pickWideBackground();
  if (wide) return wide;
  if (EARTH_PHOTOS.length === 0) return "/images/cobreathe-bg.avif";
  return EARTH_PHOTOS[Math.floor(Math.random() * EARTH_PHOTOS.length)]!;
}

// Silent contemplation timer — Insight-Timer-style. The slideshow's
// chapel-exhale swell opens the sit, a glowing countdown title holds
// the stillness, and the same swell (a brighter octave) marks the end
// — same sound effect the prayer slideshow uses on every slide. That
// closing bell is also scheduled as a local notification, so it rings
// even if the phone is locked or the app is backgrounded mid-sit.
//
// When the set time is reached the bell rings but the sit doesn't stop:
// a smaller count-up appears under the (now frozen) goal time so the
// user can keep sitting, and that overtime is added to the logged time
// when they end. The elapsed time is logged as a "contemplation"
// prayer_session so it shows on the Contemplation page's stats.
//
// Launched two ways (both render this overlay): the pause slide of the
// prayer slideshow (which advances to the next slide once the sit is
// done), and the Contemplation menu page. Self-contained — `open`.

const BG = "#0C1F12";
const WARM = "#F0EDE6";
const SAGE = "#8FAF96";
const SPACE_GROTESK = "'Space Grotesk', system-ui, sans-serif";

// Preset minute lengths + a custom entry, per product direction.
const PRESETS = [1, 3, 5, 10, 15, 20] as const;

// How long the antiphon holds the screen before the silence begins on its own.
const ANTIPHON_HOLD_SECONDS = 5;

function mmss(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${String(sec).padStart(2, "0")}`;
}

// Precise, readable time-done for the closing screen — so an early end
// reports exactly how long the user sat ("1 min 30 sec"), not a vague
// "a moment." Whole-minute sits drop the seconds ("5 minutes").
function formatDone(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.floor(s / 60);
  const sec = s % 60;
  if (sec === 0) return `${m} minute${m === 1 ? "" : "s"}`;
  return `${m} min ${sec} sec`;
}

// "opening" is the day's ANTIPHON, held for as long as you want before the
// silence — the office's own one line, and the threshold into stillness.
// Owner, after watching Contemplative Outreach open a sit with a psalm verse:
// "what if we use antiphons from Morning and Evening Prayer". A sit with an
// audio reflection skips it: the reflection IS its opening.
//
// "reflection" is the audio-led opening (e.g. Forward Day by Day read
// aloud). It plays FIRST and is deliberately NOT counted as
// contemplative time — only the "running" silence that follows it logs
// as prayer. Plain sits skip "reflection" and go picker → running.
type Phase = "picker" | "opening" | "reflection" | "running" | "complete" | "whats-next";

// An optional "what's next" closing card shown AFTER the completion summary — a
// gentle handoff into the next thing in the day's rhythm (e.g. today's
// reflection / newsletter). Only passed when the timer is launched standalone
// (the /contemplation page); the office slideshow has its own next-up, so it
// leaves this unset and the summary's button just closes.
export type ContemplationWhatsNext = {
  eyebrow?: string;
  emoji: string;
  title: string;
  sub?: string;
  cta: string;
  // Invoked when the user taps the CTA. The timer closes first, then this runs
  // (so the caller can navigate). Runs in place of the plain "Done" close.
  onGo: () => void;
};

// Format a reflection/audio duration as a short human-readable string.
// "5 min" for even minutes, "5 min 45 sec" when seconds remain.
function formatReflectionLength(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (s === 0) return `${m} min`;
  return `${m} min ${s} sec`;
}

export function ContemplationTimer({
  open,
  onClose,
  // When set, the overlay skips the duration picker and begins a sit of
  // this length immediately — used by the quick 5/10/20 buttons on the
  // Contemplation page. Undefined → show the picker (the default, and
  // what the pause-slide CTA + "Begin contemplation" button use).
  startMinutes,
  // Optional audio layer. When audioUrl is set the sit OPENS with this
  // audio playing (e.g. today's Forward Day by Day, read aloud) over the
  // same screen, then flows seamlessly into silence when it ends — the
  // countdown spans the WHOLE experience and the full time logs as
  // contemplation, so "listen then sit" reads as one continuous thing.
  // audioTitle shows under the timer while it plays; eyebrowLabel
  // overrides the "Contemplation" eyebrow on the picker.
  audioUrl,
  audioTitle,
  eyebrowLabel,
  audioDurationSeconds,
  audioStartSec,
  audioEndSec,
  whatsNext,
  musicLabel,
  onMusicStop,
  videoQueuePath,
}: {
  open: boolean;
  // `completed` is true when the user actually sat (reached the closing
  // screen), false when they backed out of the picker without sitting.
  // The pause-slide caller uses it to decide whether to advance the
  // slideshow to the next slide.
  onClose: (result?: { completed: boolean }) => void;
  startMinutes?: number;
  /** The library playing behind the sit, named at the bottom (owner,
   *  2026-09-18: "Display at the bottom what library they are listening
   *  to"). Only passed while that music is really set to play. */
  musicLabel?: string | null;
  /** Stop from the sit's music controls (owner, 2026-09-19). With it, the
   *  label becomes SitMusicControls: back · play-pause · next · shuffle ·
   *  stop. */
  onMusicStop?: () => void;
  /**
   * SIT WITH THE MUSIC PLAYING (owner, 2026-12-07: "a meditation timer that
   * has the timer in the top third and youtube videos in the bottom third").
   *
   * The PATH of a music catalogue — /taize-songs, /hildegard, /hymns and the
   * rest. The running sit then lays itself out in bands: the countdown in the
   * top third, End and Discard in the middle, the player in the bottom third.
   * Without it the sit is exactly what it was, centred and silent.
   *
   * It is a catalogue and not one video because a chant is three minutes and a
   * sit is twenty: lib/videoQueue plays the catalogue THROUGH, so the silence
   * is not broken by the music stopping (the queue, 2026-12-07).
   *
   * AT THE BELL THE MUSIC GOES. The sit itself does not stop at the bell — it
   * counts on in overtime until Done — so the last stretch of a sit with music
   * is the stretch after the music, which is the right shape for the practice
   * rather than a limitation.
   */
  videoQueuePath?: string | null;
  audioUrl?: string | null;
  audioTitle?: string | null;
  eyebrowLabel?: string;
  // When set (e.g. Forward Day by Day), the picker shows the reflection
  // duration and lets the user choose how much silence to add AFTER the
  // audio ends, rather than picking a total time blind. The total passed
  // to begin() = ceil(audioDurationSeconds/60) + chosen silence minutes,
  // so the timer is always long enough for the reflection to complete.
  audioDurationSeconds?: number | null;
  // FDD skip-marks (seconds). audioStartSec seeks past the intro to the
  // scripture reading when playback begins; audioEndSec flows into the silent
  // timer when the meditation + closing prayer finish, before the donation
  // appeal. Either may be null/absent — then the full episode plays.
  audioStartSec?: number | null;
  audioEndSec?: number | null;
  // Optional closing "what's next" card shown after the completion summary.
  whatsNext?: ContemplationWhatsNext | null;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const [phase, setPhase] = useState<Phase>("picker");
  // A landscape chosen once per mount — a different one each sit (not the bear).
  const [bgPhoto] = useState(pickLandscape);
  const [customMode, setCustomMode] = useState(false);
  // Listen defaults to a 5-minute sit (St. Benedict's "Listen" — a few
  // minutes of silence before God).
  const [customMin, setCustomMin] = useState("5");
  // FDD-specific silence add-on state (shown in the picker when
  // audioDurationSeconds is set). Default 5 min of silence after the
  // reflection; 0 = reflection only, no extra silence.
  const [fddSilenceMin, setFddSilenceMin] = useState(5);
  const [fddCustomMode, setFddCustomMode] = useState(false);
  const [fddCustomMin, setFddCustomMin] = useState("10");
  // Chosen length + the live remaining count (seconds).
  /** The minutes chosen on the picker, waiting behind the antiphon. */
  const pendingSilenceMinRef = useRef(0);
  /**
   * The day's antiphon. Computed once per mount: a sit does not straddle
   * midnight often enough to justify re-deriving it, and a value that changed
   * under the reader mid-threshold would be worse than one that is an hour
   * stale. `side` picks the register — Compline's settling antiphon in the
   * evening, the day's invitatory in the morning — on the same 4 PM boundary
   * the home uses to call a card "this evening".
   */
  const antiphon = useMemo(
    () => antiphonForDay(new Date(), new Date().getHours() >= 16 ? "evening" : "morning"),
    [],
  );
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [remaining, setRemaining] = useState(0);
  // Once the set time is reached, the countdown freezes at the goal and
  // `overtime` counts up the extra seconds the user keeps sitting.
  const [reachedGoal, setReachedGoal] = useState(false);
  /**
   * THE MUSIC UNDER THE SIT. `videoN` walks the catalogue as each track ends;
   * `musicOver` is set by the bell and never unset, so the band fades once and
   * does not come back if the person sits on past it.
   */
  const [videoN, setVideoN] = useState<number | null>(null);
  const [musicOver, setMusicOver] = useState(false);
  // Only where YouTube will embed at all (lib/videoEmbed: the page needs a real
  // http(s) origin). Everywhere else the sit is simply the sit — a timer that
  // silently dropped its music would be worse than one that never offered it.
  const sitVideo = !!videoQueuePath && canEmbedVideoHere();
  const { current: sitTrack, next: sitNext } = queueAt(sitVideo ? videoQueuePath : null, videoN);
  /** Playing right now: a track, the sit running, and the bell not yet rung. */
  const musicPlaying = sitVideo && !!sitTrack && phase === "running" && !musicOver;
  /**
   * THE BELL ENDS THE MUSIC. An effect rather than a line beside each
   * setReachedGoal, because the goal is reached from more than one path (the
   * tick, and a bell the native shell laid down ahead of time) and a sit that
   * kept singing past its own bell would be the one bug nobody would report —
   * they would just stop using it.
   */
  useEffect(() => { if (reachedGoal) setMusicOver(true); }, [reachedGoal]);
  // A fresh sit starts at the top of the catalogue with the music on again.
  useEffect(() => { if (open) { setVideoN(null); setMusicOver(false); } }, [open]);
  const [overtime, setOvertime] = useState(0);
  // What the closing screen reports — the seconds actually sat, and
  // whether the user ended before the bell (changes the closing copy).
  const [satSeconds, setSatSeconds] = useState(0);
  const [endedEarly, setEndedEarly] = useState(false);
  // Closing-screen "who sat with you" data. Populated by a fetch the
  // moment the sit ends (no spinner — the screen renders instantly and
  // the row appears below the copy when the fetch resolves).
  type Companion = { userId: number; name: string | null; avatarUrl: string | null };
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [otherCount, setOtherCount] = useState(0);
  // Live presence — who's sitting RIGHT NOW (refreshed while the sit runs), so
  // companions appear during the sit and both sitters see each other without
  // waiting for either session to finish. `liveSeenRef` accumulates everyone
  // seen during the sit so the closing summary credits them too (fixing the
  // old asymmetry where the first finisher saw no one).
  const [liveCompanions, setLiveCompanions] = useState<Companion[]>([]);
  const liveSeenRef = useRef<Companion[]>([]);
  const mergeCompanions = (a: Companion[], b: Companion[]): Companion[] => {
    const seen = new Set(a.map((c) => c.userId));
    return [...a, ...b.filter((c) => !seen.has(c.userId))].slice(0, 6);
  };
  // While the sit is RUNNING: heartbeat presence (~20s) and poll who else is
  // sitting right now (~15s) so companions show live. Cleared when the sit
  // ends or the timer unmounts (the server expires a beat after ~60s anyway).
  // DISABLED while contemplation is private (CONTEMPLATION_PRESENCE_ENABLED):
  // no beat leaves the device, no poll asks who else is sitting.
  useEffect(() => {
    if (phase !== "running" || !CONTEMPLATION_PRESENCE_ENABLED) return;
    liveSeenRef.current = [];
    let cancelled = false;
    const beat = () => { void apiRequest("POST", "/api/me/contemplation-presence").catch(() => { /* offline ok */ }); };
    const poll = () => {
      apiRequest<{ companions: Companion[]; otherCount: number }>("GET", "/api/me/contemplation-presence")
        .then((d) => {
          if (cancelled) return;
          const list = d.companions ?? [];
          setLiveCompanions(list);
          if (list.length) liveSeenRef.current = mergeCompanions(liveSeenRef.current, list);
        })
        .catch(() => { /* offline ok */ });
    };
    beat(); poll();
    const beatId = window.setInterval(beat, 20_000);
    const pollId = window.setInterval(poll, 15_000);
    return () => { cancelled = true; window.clearInterval(beatId); window.clearInterval(pollId); setLiveCompanions([]); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // Daily contemplation goal (minutes; 0 = off) + today's total seconds incl.
  // this sit — fetched after the sit logs, to show goal progress on the close.
  const [dailyGoalMin, setDailyGoalMin] = useState(0);
  const [dailyTotalSeconds, setDailyTotalSeconds] = useState<number | null>(null);
  // Per-session visibility — toggleable on the summary screen. The
  // initial value comes from localStorage so the user's last choice
  // sticks (if you always pray privately, it stays Private on the next
  // sit). When the user flips it on the summary, we PATCH the saved
  // session and update localStorage.
  // Contemplation is ALWAYS private now (owner) — there is no public option and
  // no toggle. Kept as a const `true` so every "isPrivate" reference (the
  // recorded session's flag, the presence gates) stays correct.
  const isPrivate = true;
  // Row id returned by the recordSession POST. Held so the toggle's
  // PATCH knows which session to flip. Null until the POST resolves.
  const [recordedSessionId, setRecordedSessionId] = useState<number | null>(null);

  const endAtRef = useRef<number>(0);
  /**
   * True when the native shell reported that it laid down NO bell — it stands
   * down while Apple Music holds the audio session. In that case this timer
   * must ring its own swell, because the foreground notification carries no
   * sound either. Set from the shell's event, reset on every fresh schedule.
   */
  const bellDeferredRef = useRef(false);
  /** Overtime as an ACCUMULATOR (seconds), and when it last advanced. */
  const overtimeRef = useRef(0);
  const lastOvertimeTickRef = useRef(0);
  const startedAtRef = useRef<Date | null>(null);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const recordedRef = useRef(false);
  // Guards reachGoal() against the countdown interval firing it twice.
  const reachedRef = useRef(false);
  // Guards finish() against a double-call: the countdown interval can
  // tick once more between `left <= 0` firing finish() and the phase
  // state actually flipping (the `phase` check inside finish reads a
  // stale closure value), which would double-strike the ending bell.
  const finishedRef = useRef(false);

  // Optional audio (e.g. Forward Day by Day read aloud) that opens the sit.
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  // Live audio position during the reflection phase — drives the progress
  // bar + time readout so the listener sees how much of the reflection is left.
  const [audioElapsed, setAudioElapsed] = useState(0);
  const stopAudio = () => { try { audioElRef.current?.pause(); } catch { /* non-fatal */ } };
  // Chosen silence (minutes) to sit AFTER the reflection, remembered across
  // the reflection phase so the audio's onEnded can start the right length.
  const silenceMinRef = useRef(0);
  // Mirrors `phase` for callbacks (audio onEnded) that would otherwise read
  // a stale closure value.
  const phaseRef = useRef<Phase>("picker");
  const eyebrow = eyebrowLabel ?? t("contemplation.title");

  // Fire a native-shell bridge event (no-op on the plain web build —
  // nothing listens there).
  function nativeEvent(name: string, detail?: unknown) {
    try { window.dispatchEvent(new CustomEvent(name, detail !== undefined ? { detail } : undefined)); }
    catch { /* non-fatal */ }
  }

  // Ring the contemplation bell. On the native iOS shell, route through the
  // PhoebeAudio plugin's .playback AVAudioSession (playNow) so the silent
  // switch doesn't mute it — the Web Audio swell below is silenced by the mute
  // switch and suspended when backgrounded. On web, keep the synthesized swell.
  // octave 0 = the lower opening voicing, 2 = the brighter close.
  function playBell(octave: 0 | 2) {
    if (isNativeShell()) {
      // The same swell tone Co-Breathe uses (PhoebeAudio.smoothSwell): a gentler
      // peak to open the sit, a fuller one to close. Falls back to the .caf bell
      // on an older shell without the plugin's swell.
      const swell = (window as unknown as {
        Capacitor?: { Plugins?: { PhoebeAudio?: { smoothSwell?: (o: { durationMs: number; peak: number; sharpness: number }) => Promise<unknown> } } };
      }).Capacitor?.Plugins?.PhoebeAudio?.smoothSwell;
      /**
       * THE SWELL IS HAPTIC ONLY — PhoebeAudio.smoothSwell drives CHHapticEngine
       * and makes no sound at all. That is fine for a normal sit, where the
       * AUDIO comes from the bell scheduleBellAt laid down. But when the plugin
       * stood down (Apple Music holds the session) there is no scheduled bell,
       * so ringing the swell here would end the sit with a buzz and silence —
       * which is the same HIGH finding it was meant to close, moved one step
       * along. Ring the real bell instead: playNow(bell: true) sounds through
       * the silent switch.
       *
       * Close bell only. The opening swell is untouched.
       */
      if (swell && !(octave === 2 && bellDeferredRef.current)) {
        void swell({ durationMs: octave === 0 ? 520 : 660, peak: octave === 0 ? 0.85 : 1, sharpness: 0.45 }).catch(() => {});
        return;
      }
      nativeEvent("phoebe:contemplation-play-bell", {
        sound: octave === 0 ? "PhoebeRising-low.caf" : "PhoebeRising-high.caf",
      });
    } else {
      // Web (and desktop): a real synthesized chime — the opening (octave 0) and
      // closing (octave 2) bells. playOpeningSwell was retired to a no-op, which
      // had silenced the web bell entirely.
      playOfficeChime(octave);
    }
  }

  // ── Keep the screen on during a sit. Two layers, because each covers
  // a gap the other doesn't:
  //   • Native keep-awake (UIApplication.isIdleTimerDisabled via the
  //     phoebe:contemplation-keep-awake bridge) — the reliable path on
  //     the iOS app, where the web wakeLock below doesn't hold in
  //     WKWebView.
  //   • Web navigator.wakeLock — the only option on the plain web build;
  //     re-acquired on foreground since the OS auto-releases it when the
  //     app backgrounds.
  async function acquireWakeLock() {
    nativeEvent("phoebe:contemplation-keep-awake");
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<WakeLockSentinel> } };
      if (nav.wakeLock) {
        wakeLockRef.current = await nav.wakeLock.request("screen");
      }
    } catch {
      /* unsupported / denied — the sit still works, the screen may dim */
    }
  }
  function releaseWakeLock() {
    nativeEvent("phoebe:contemplation-allow-sleep");
    try { wakeLockRef.current?.release(); } catch { /* non-fatal */ }
    wakeLockRef.current = null;
  }

  // ── Fallback closing bell as a one-shot local notification, so a sit
  // that's backgrounded or has the phone manually locked (keep-awake
  // can't prevent those) still delivers the bell at the end time. The
  // in-app Web Audio swell remains the primary close when foregrounded;
  // we cancel the notification on an in-app finish to avoid a double.
  /**
   * THE WEB HAS NO ONE LISTENING TO THAT EVENT.
   *
   * `phoebe:contemplation-schedule-end` is handled by the native shell only,
   * so on Android web — the platform whose browser actually delivers
   * notifications — a twenty-minute sit rang nothing at all. You put the phone
   * down and it never called you back; the practice only worked with the
   * screen on and the tab in front. The web fallback is a one-shot
   * notification from the service worker (Android Chrome does not support
   * `new Notification()`; it must come from the registration), armed only when
   * permission has already been granted, and cancelled the moment the sit
   * closes in-app so there is never a double bell.
   */
  const webBellTimer = useRef<number | null>(null);
  // A sit the person walked away from must not ring later. Unmount clears the
  // pending web bell (the native one is cancelled through its own event).
  useEffect(() => () => {
    if (webBellTimer.current) { window.clearTimeout(webBellTimer.current); webBellTimer.current = null; }
  }, []);

  useEffect(() => {
    const deferred = () => { bellDeferredRef.current = true; };
    window.addEventListener("phoebe:contemplation-bell-deferred", deferred);
    return () => window.removeEventListener("phoebe:contemplation-bell-deferred", deferred);
  }, []);
  function scheduleEndBell(atMs: number) {
    // A fresh schedule: assume the native bell is real until the shell tells
    // us it stood down (see bellDeferredRef).
    bellDeferredRef.current = false;
    nativeEvent("phoebe:contemplation-schedule-end", { at: new Date(atMs).toISOString() });
    if (isNativeShell()) return;
    try {
      if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
      if (webBellTimer.current) window.clearTimeout(webBellTimer.current);
      webBellTimer.current = window.setTimeout(() => {
        webBellTimer.current = null;
        void navigator.serviceWorker?.getRegistration()
          .then((reg) => reg?.showNotification("Your sit is complete", {
            body: "Come back when you're ready.",
            tag: "contemplation-end",
            icon: "/icon-192.png",
          }))
          .catch(() => { /* permission revoked, or no worker — silent */ });
      }, Math.max(0, atMs - Date.now()));
    } catch { /* notifications unavailable — the in-app swell still closes it */ }
  }
  function cancelEndBell() {
    nativeEvent("phoebe:contemplation-cancel-end");
    if (webBellTimer.current) { window.clearTimeout(webBellTimer.current); webBellTimer.current = null; }
    // …and take down one already showing, so a sit closed in-app doesn't leave
    // a stale bell in the shade.
    try {
      void navigator.serviceWorker?.getRegistration()
        .then((reg) => reg?.getNotifications({ tag: "contemplation-end" }))
        .then((ns) => ns?.forEach((n) => n.close()))
        .catch(() => { /* ignore */ });
    } catch { /* ignore */ }
  }
  useEffect(() => {
    if (phase !== "running") return;
    const onVis = () => {
      if (document.visibilityState === "visible" && !wakeLockRef.current) {
        void acquireWakeLock();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [phase]);

  // ── On (re)open: jump straight into a sit when startMinutes was
  // supplied (the quick buttons), otherwise reset to the picker.
  useEffect(() => {
    if (open) {
      recordedRef.current = false;
      finishedRef.current = false;
      reachedRef.current = false;
      if (startMinutes && startMinutes > 0) {
        begin(startMinutes);
      } else {
        setReachedGoal(false);
        overtimeRef.current = 0; lastOvertimeTickRef.current = 0;
    setOvertime(0);
        setPhase("picker");
        phaseRef.current = "picker";
        setCustomMode(false);
        setAudioElapsed(0);
      }
    } else {
      releaseWakeLock();
      cancelEndBell();
      stopAudio();
    }
    // begin is a stable hoisted fn; depending on it would re-run this
    // every render. We only want the open→true transition.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startMinutes]);

  // ── Countdown loop. Remaining is derived from an absolute end time so
  // a backgrounded tab resyncs correctly on return rather than drifting.
  // Reaching the end time doesn't stop the sit — it rings the bell and
  /**
   * OVERTIME ACCRUES ONLY WHILE YOU ARE ACTUALLY HERE.
   *
   * It used to be `now - endAt`, with a comment saying that made a
   * locked/backgrounded sit "credit correctly". It did the opposite, and on
   * the app's OWN advice: the sit schedules a bell precisely so you can put
   * the phone down. Set 20 minutes, put it down, come back an hour later and
   * tap End — the client posted 4,800 seconds and the server clamped it to a
   * SIXTY-MINUTE sit. One sit completing a 20-minute goal three times over,
   * and the history, the averages and the weekly grid all wrong.
   *
   * The countdown itself still reads the clock (a frozen tab wakes with the
   * right time remaining) — it is only the count-UP that is now an
   * accumulator, advanced per tick and only while the page is visible. Each
   * step is clamped so a throttled tab still counts its real seconds while a
   * long freeze credits nothing. usePrayerSession excludes background time
   * from an office for the same reason; this brings the sit into line.
   */
  useEffect(() => {
    if (phase !== "running") return;
    const MAX_STEP_MS = 1500; // 6 ticks — throttling counts, a freeze does not
    const tick = () => {
      const now = Date.now();
      if (reachedRef.current) {
        const since = now - lastOvertimeTickRef.current;
        lastOvertimeTickRef.current = now;
        const visible = typeof document === "undefined" || !document.hidden;
        if (visible && since > 0) overtimeRef.current += Math.min(since, MAX_STEP_MS) / 1000;
        setOvertime(overtimeRef.current);
        return;
      }
      const left = Math.max(0, (endAtRef.current - now) / 1000);
      setRemaining(left);
      if (left <= 0) {
        reachGoal();
        // Start the count-up from the goal instant, not from whenever the JS
        // caught up — that part of the old behaviour was right.
        lastOvertimeTickRef.current = Math.max(endAtRef.current, now - MAX_STEP_MS);
        const since = now - lastOvertimeTickRef.current;
        overtimeRef.current = Math.max(0, Math.min(since, MAX_STEP_MS) / 1000);
        lastOvertimeTickRef.current = now;
        setOvertime(overtimeRef.current);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    // iOS/WKWebView (and background tabs generally) can throttle or fully
    // suspend setInterval while the app is away or the screen is off — and it
    // doesn't always resume cleanly, which reads as a frozen counter (owner's
    // report: "I started a contemplation timer and the counter didn't move
    // after three seconds"). Every tick re-derives from the absolute end time,
    // so one tick on wake is all it takes to snap back to the true remaining
    // time; these listeners guarantee that tick happens even if the interval
    // never fires again. Same event set the rest of the app resyncs on.
    window.addEventListener("focus", tick);
    window.addEventListener("pageshow", tick);
    window.addEventListener("phoebe:appactive", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      window.removeEventListener("pageshow", tick);
      window.removeEventListener("phoebe:appactive", tick);
      document.removeEventListener("visibilitychange", tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function recordSession(seconds: number) {
    if (recordedRef.current) return;
    recordedRef.current = true;
    const sat = Math.round(seconds);
    // Server floors non-office surfaces at 5s; skip the round trip below it.
    if (sat < 5) return;
    // PUBLIC no-login version: a guest's sit logs its whole minutes to the
    // device-local tally the home "Silence" goal card's progress bar reads,
    // and the closing summary's goal line comes from the guest keys. The
    // anonymous device user counts as a guest here — one source of truth for
    // the card — so everything below (the server log, the companions lookup)
    // belongs to real signed-in accounts only.
    if (isDeviceLocalGuest(user)) {
      addGuestSilenceMinutes(Math.floor(sat / 60));
      setDailyTotalSeconds(getGuestSilenceMinutesToday() * 60);
      setDailyGoalMin(getGuestSilenceGoalMin());
      /**
       * …AND THE ANONYMOUS DEVICE USER STILL LOGS THE SIT. It holds a real
       * session, so the row is accepted; returning before the POST meant a
       * phone without an account never appeared in the admin metrics' prayer
       * counts, however often it sat (audit, 2026-09-15 — owner: "make sure it
       * counts anyone who is using it on their phone but doesn't have an
       * account"). Only the row is added: the card and this screen keep
       * reading the local tally above, so nothing the person sees changes.
       * Signed out (no user) there is no account to write to.
       */
      if (user) {
        const endedAt = new Date();
        const startedAt = startedAtRef.current ?? new Date(endedAt.getTime() - sat * 1000);
        const deviceBody = {
          surface: "contemplation",
          durationSeconds: sat,
          startedAt: startedAt.toISOString(),
          endedAt: endedAt.toISOString(),
          isPrivate,
          contemplationSide: resolveContemplationSideForSit("silent") ?? undefined,
        };
        apiRequest("POST", "/api/prayer-sessions", deviceBody).catch(() => { enqueueSession(deviceBody); });
      }
      return;
    }
    const startedAt = startedAtRef.current ?? new Date(Date.now() - sat * 1000);
    const endedAt = new Date();
    // (Phoebe no longer writes the sit to Apple Health as a Mindful Session —
    // it keeps the Health permission ask simple; the sit is still logged in-app.)
    // Capture the chosen visibility AT POST TIME — if the user later
    // toggles, we fire a PATCH with the new value rather than waiting
    // for them to dismiss the screen.
    const initialPrivate = isPrivate;
    const sessionBody = {
      surface: "contemplation",
      durationSeconds: sat,
      startedAt: startedAt.toISOString(),
      endedAt: endedAt.toISOString(),
      isPrivate: initialPrivate,
      // Which per-side card this sit keeps — same resolution the local
      // attribution applies, so the server can echo done-state to the
      // user's OTHER devices (/me/contemplation-sides-today).
      // This timer is the SILENT sit (the Breathing Together breath logs its own
      // session from /cobreathe with source: "cobreathe"), so resolve the side
      // against silent-kind day-flags.
      contemplationSide: resolveContemplationSideForSit("silent") ?? undefined,
    };
    /**
     * Stamp the LOCAL per-side completion here, not in the caller.
     *
     * This timer has three mounts — /contemplation, the office's contemplative
     * pause, and prayer-mode's — and only /contemplation attributed the sit, in
     * its own onClose. So a ten-minute sit begun from inside Morning Prayer
     * wrote no day-flag, played no completion moment and swept no reminder; the
     * card only moved when /me/contemplation-sides-today happened to refetch,
     * and never at all for a guest, whose copy of that query is disabled.
     *
     * Doing it where the sit is known to have completed means no caller has to
     * remember. It's idempotent — a day-flag write — so /contemplation's own
     * attributeSit() calling it again is harmless.
     */
    try {
      attributeContemplationSit({
        explicitSide: resolveContemplationSideForSit("silent"),
        activeSides: { morning: getSideContemplation("morning"), evening: getSideContemplation("evening") },
        kind: "silent",
      });
    } catch { /* non-fatal — the server row above still carries the side */ }
    apiRequest<{ id: number | null }>("POST", "/api/prayer-sessions", sessionBody)
      .then((data) => {
        if (data?.id) setRecordedSessionId(data.id);
        queryClient.invalidateQueries({ queryKey: ["/api/me/contemplation-stats"] });
        queryClient.invalidateQueries({ queryKey: ["/api/me/contemplation-sides-today"] });
        // Refresh the History list so the just-finished sit appears.
        queryClient.invalidateQueries({ queryKey: ["/api/me/contemplation-sessions"] });
        // Today's total INCLUDING this just-logged sit — drives the goal
        // progress line on the closing screen. Fetched after the POST resolves
        // so the new session is counted.
        const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
        let tz = "UTC";
        try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { /* keep UTC */ }
        apiRequest<{ todaySeconds?: number; healthMinutesToday?: number }>(
          "GET",
          `/api/me/contemplation-stats?todaySince=${encodeURIComponent(midnight.toISOString())}&tz=${encodeURIComponent(tz)}`,
        )
          // Fold in Apple Health mindful minutes the same way the dashboard +
          // Contemplation page do, so the "X of N min today" line on the close
          // screen matches the home card (which adds Health on top of the
          // prayer-only seconds) instead of showing a lower prayer-only total.
          .then((s) => setDailyTotalSeconds((s?.todaySeconds ?? 0) + (s?.healthMinutesToday ?? 0) * 60))
          .catch(() => { /* non-fatal — the progress line just won't show */ });
      })
      .catch(() => {
        // The sit itself failed to save (offline, flaky network). recordedRef is
        // already set, so nothing would ever retry it and twenty minutes of
        // silence would be gone while the closing screen congratulated the user.
        // Queue it durably instead; the outbox flushes on app start, on
        // `online`, and on app-active. (2026-07-21 data audit.)
        /**
         * …and COUNT IT MEANWHILE. The queued session syncs later; the minutes
         * on the card come from the server, so without this a sit taken with
         * no connection left the day reading exactly as before — the practice
         * kept, and nothing to show for it.
         */
        const queuedId = `s_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        enqueueSession(sessionBody, queuedId);
        recordPendingSit(queuedId, typeof sessionBody.durationSeconds === "number" ? sessionBody.durationSeconds : 0);
      });

    // Daily goal (minutes; 0 = off) — fetched in parallel; doesn't depend on
    // the sit being logged.
    apiRequest<{ contemplationGoalMinutes?: number }>("GET", "/api/me/office-prefs")
      .then((p) => setDailyGoalMin(p?.contemplationGoalMinutes ?? 0))
      .catch(() => { /* non-fatal */ });

    // Companion lookup — who else was sitting alongside this exact
    // window? Garden members come back with avatars (rendered as a
    // face row); anyone else is just summed into `otherCount`. We fire
    // this in parallel with the recordSession POST so the summary
    // screen surfaces companions as soon as the fetch returns. Failures
    // are silent — a missing row shouldn't break the closing screen.
    // SKIPPED while contemplation is private — the closing screen shows
    // no one else's presence.
    if (CONTEMPLATION_PRESENCE_ENABLED) {
      apiRequest<{ companions: Companion[]; otherCount: number }>(
        "GET",
        `/api/me/contemplation-companions?startedAt=${encodeURIComponent(startedAt.toISOString())}&endedAt=${encodeURIComponent(endedAt.toISOString())}`,
      )
        .then((data) => {
          // Union the finished-overlap result with everyone seen sitting LIVE
          // during this sit, so the first finisher still sees companions who
          // haven't recorded their own session yet.
          setCompanions(mergeCompanions(data.companions ?? [], liveSeenRef.current));
          setOtherCount(data.otherCount ?? 0);
        })
        .catch(() => {
          // Network hiccup — fall back to whoever we saw live during the sit.
          if (liveSeenRef.current.length) setCompanions(liveSeenRef.current);
        });
    }
  }

  // Entry point from the picker / quick buttons. In audio (FDD) mode
  // `minutes` is the SILENCE to sit AFTER the reflection — the reflection
  // plays first and is NOT counted as contemplative time. In plain mode
  // `minutes` is the whole sit and we go straight into the silence.
  function begin(minutes: number) {
    // Warm up the Web Audio context inside the Begin tap's user-gesture
    // scope so the opening/closing swell lands on a "running" context
    // instead of a suspended one. Without this, the swell often silently
    // fails on the first sit after a cold launch.
    primeAudio();
    setSatSeconds(0);
    setReachedGoal(false);
    overtimeRef.current = 0; lastOvertimeTickRef.current = 0;
    setOvertime(0);
    // Clear last sit's companion data so it doesn't flash on the new
    // summary screen before the fetch for THIS sit returns.
    setCompanions([]);
    setOtherCount(0);
    setDailyTotalSeconds(null);
    // Clear the previous row id — a stale id here would route a
    // toggle PATCH to a different sit. Don't reset isPrivate (it
    // persists across sits per the user's preference).
    setRecordedSessionId(null);
    recordedRef.current = false;
    finishedRef.current = false;
    reachedRef.current = false;
    setEndedEarly(false);

    if (audioUrl) {
      // Reflection phase: play the audio FIRST. The contemplative
      // countdown does not start until the reflection ends (or is
      // skipped) — only the silence after it logs as prayer.
      silenceMinRef.current = Math.max(0, Math.round(minutes));
      setAudioElapsed(0);
      setPhase("reflection");
      phaseRef.current = "reflection";
      void acquireWakeLock();
      const a = audioElRef.current;
      if (a) {
        // Skip the intro: start at the scripture reading when we have a mark.
        // iOS/Safari (WKWebView) silently DROPS a currentTime set before the
        // media has loaded metadata — so the episode would play from 0. Apply
        // the seek defensively: now (works once loaded), again on
        // loadedmetadata, and once more right after play() starts. The
        // `< seekTo - 1` guard makes the repeats no-ops once it has landed.
        const seekTo = Math.max(0, audioStartSec ?? 0);
        const applyStartSeek = () => {
          try { if (seekTo > 0 && a.currentTime < seekTo - 1) a.currentTime = seekTo; } catch { /* ignore */ }
        };
        applyStartSeek();
        if (seekTo > 0 && a.readyState < 1 /* HAVE_METADATA */) {
          a.addEventListener("loadedmetadata", applyStartSeek, { once: true });
        }
        // Runs inside the Begin tap's user gesture, so iOS lets it play.
        a.play().then(() => { setAudioPlaying(true); applyStartSeek(); }).catch(() => {
          // Couldn't play (gated/offline) — fall through to the silence.
          startSilence(silenceMinRef.current);
        });
      } else {
        startSilence(silenceMinRef.current);
      }
    } else {
      /**
       * THE ANTIPHON FIRST. One line, one tap, then the bell.
       *
       * Held in a ref as well as state because startSilence is called from the
       * Amen handler, and the minutes chosen on the picker have to survive the
       * phase change to reach it.
       */
      pendingSilenceMinRef.current = minutes;
      setPhase("opening");
      phaseRef.current = "opening";
      void acquireWakeLock();
    }
  }

  // Begin the silent contemplation countdown. THIS is the only stretch
  // logged as contemplative prayer — in FDD mode the reflection that
  // played first is intentionally excluded. `minutes <= 0` means the user
  // chose "reflection only", so there's nothing to sit and nothing to log.
  function startSilence(minutes: number) {
    const mins = Math.max(0, Math.round(minutes));
    if (mins <= 0) {
      // Reflection-only — close gently once the audio is done. Nothing logs.
      stopAudio();
      setAudioPlaying(false);
      releaseWakeLock();
      cancelEndBell();
      onClose({ completed: true });
      return;
    }
    // The reflection is over — silence starts NOW, so the logged time
    // begins here (excluding the audio that preceded it).
    stopAudio();
    setAudioPlaying(false);
    const total = mins * 60;
    setTotalSeconds(total);
    setRemaining(total);
    startedAtRef.current = new Date();
    endAtRef.current = Date.now() + total * 1000;
    reachedRef.current = false;
    finishedRef.current = false;
    setReachedGoal(false);
    overtimeRef.current = 0; lastOvertimeTickRef.current = 0;
    setOvertime(0);
    setPhase("running");
    phaseRef.current = "running";
    void acquireWakeLock();
    scheduleEndBell(endAtRef.current);
    // Opening swell — the chapel-exhale that marks the hand-off from
    // listening into stillness (octave 0, the base voicing).
    playBell(0);
  }

  // The set time has elapsed. Ring the closing bell and flip into
  // overtime — the sit keeps running (count-up) until the user ends.
  function reachGoal() {
    if (reachedRef.current) return;
    reachedRef.current = true;
    setReachedGoal(true);
    // Only ring the in-app swell when we hit the goal roughly on time
    // (i.e. foregrounded). If we're catching up after a locked/back-
    // grounded stretch, the scheduled local notification already rang
    // the bell, so a second one would double up. Either way drop the
    // pending notification.
    const onTime = Date.now() - endAtRef.current < 2500;
    /**
     * "Native" here has to mean a native bell that will ACTUALLY RING, not
     * merely a native shell. While Apple Music holds the audio session the
     * plugin lays down no bell and resolves `deferredToNotification`; the
     * foreground banner carries no sound either. Trusting the shell alone
     * ended a sit-with-music in complete silence (audit, 2026-09-18).
     */
    const native = isNativeShell() && !bellDeferredRef.current;
    // On the native shell, the scheduled bell (PhoebeAudio.scheduleBellAt)
    // fires at endAt on the AUDIO clock — it IS the close bell, and by the
    // time this JS tick runs it may already be ringing. Cancelling here
    // would stop it mid-ring, and playing again would stutter/restart it —
    // so on an on-time native finish we touch nothing: the plugin's own
    // cleanup timer stops the silence loop ~10s later, and the endAt local
    // notification has already fired (cancelling it is moot). Every other
    // case keeps the cancel: late catch-up (bell long finished; cancel just
    // reaps the silence loop) and web (cancel no-ops; we ring the swell).
    if (!(onTime && native)) cancelEndBell();
    if (onTime) {
      if (!native) {
        // Closing swell — same slideshow sound, brighter (octave 2).
        playBell(2);
      }
      try {
        window.dispatchEvent(new CustomEvent("phoebe:haptic", { detail: { style: "success" } }));
      } catch { /* non-fatal */ }
    }
  }

  // Ends the sit and shows the closing screen. `seconds` is the time
  // actually sat; `early` flags an end before the bell so the closing
  // copy can acknowledge it. The bell only strikes here when the goal
  // was never reached — once it has, reachGoal() already rang it.
  function finish(seconds: number, early: boolean) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    releaseWakeLock();
    stopAudio(); setAudioPlaying(false);
    // Drop any pending notification so a foregrounded finish doesn't
    // bell after the user has already left the sit.
    cancelEndBell();
    setSatSeconds(Math.round(seconds));
    setEndedEarly(early);
    recordSession(seconds);
    if (!reachedRef.current) {
      // Closing swell — same slideshow sound, brighter (octave 2) so the
      // ending reads as a resolution rather than a repeat of the opening.
      playBell(2);
      try {
        window.dispatchEvent(new CustomEvent("phoebe:haptic", { detail: { style: "success" } }));
      } catch { /* non-fatal */ }
    }
    setPhase("complete");
    phaseRef.current = "complete";
  }

  // Skip the rest of the reflection and go straight into the silence.
  // Used by the "Skip to silence" control in the reflection phase.
  function skipToSilence() {
    if (phaseRef.current !== "reflection") return;
    startSilence(silenceMinRef.current);
  }

  /**
   * THE ANTIPHON CONTINUES ITSELF (owner, 2026-12-09: "instead of amen after
   * the antiphone, have it say continue, have it auto advance after 5 seconds").
   *
   * Five seconds is a read, not a wait: long enough for one line, short enough
   * that nobody has to ask the screen for permission to pray. The pill stays
   * put for anyone who reads faster, and tapping it starts the silence now --
   * the cleanup clears this timer, so the bell can't ring twice.
   *
   * Guarded on phaseRef, not just the dep, because startSilence is also
   * reachable from the pill in the same tick.
   */
  useEffect(() => {
    if (phase !== "opening") return;
    const t = window.setTimeout(() => {
      if (phaseRef.current !== "opening") return;
      startSilence(pendingSilenceMinRef.current);
    }, ANTIPHON_HOLD_SECONDS * 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // The "End" pill. Before the bell → log the elapsed time (early end).
  // After the bell → log the full goal plus the overtime they kept
  // sitting, so the extra minutes count toward their contemplation time.
  function endSit() {
    const now = Date.now();
    if (reachedRef.current) {
      // The accrued overtime, not the wall clock since the goal.
      const over = Math.max(0, overtimeRef.current);
      finish(totalSeconds + over, false);
    } else {
      const left = Math.max(0, (endAtRef.current - now) / 1000);
      finish(totalSeconds - left, true);
    }
  }

  // Discard — leave the sit WITHOUT logging it. Mark both guards so the
  // countdown tick can't sneak in a finish()/recordSession() on the way
  // out, drop the keep-awake + pending bell, and close straight away
  // (completed:false, so the pause-slide caller doesn't advance and no
  // closing screen shows). The minutes sat are intentionally not saved.
  function discardSit() {
    finishedRef.current = true;
    recordedRef.current = true;
    releaseWakeLock();
    cancelEndBell();
    stopAudio();
    onClose({ completed: false });
  }

  function handleClose() {
    releaseWakeLock();
    cancelEndBell();
    stopAudio();
    // "completed" when the user actually sat (reached the closing summary or the
    // what's-next card that follows it); false when they backed out of the
    // picker. The pause-slide caller advances the slideshow only on a completed sit.
    onClose({ completed: phase === "complete" || phase === "whats-next" });
  }

  // The top-right ×. Mid-sit it now behaves like the "End" pill ONCE the user
  // has actually sat a moment: >= 15s of silence ends the sit, logs it, and
  // shows the completion screen (rather than silently discarding it). A quick
  // escape (< 15s), or backing out of the picker/reflection, just closes.
  function onCloseTap() {
    if (phaseRef.current === "running") {
      const now = Date.now();
      const elapsed = reachedRef.current
        ? totalSeconds + Math.max(0, (now - endAtRef.current) / 1000)
        : totalSeconds - Math.max(0, (endAtRef.current - now) / 1000);
      if (elapsed >= 15) { endSit(); return; }
      discardSit();
      return;
    }
    handleClose();
  }

  // (togglePrivacy removed — contemplation is always private, so the sit is
  // always recorded private and there's no toggle to flip.)

  if (!open) return null;

  return (
    <AnimatePresence>
      <motion.div
        // Gentle fade + slight rise so the picker eases in (the instant pop read
        // as a glitch). The solid background rises with it, so the page behind
        // isn't revealed mid-transition.
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        className="fixed inset-0 z-[60] flex flex-col items-center"
        style={{ background: lightenable(BG), isolation: "isolate" }}
      >
        {/* Drifting green backdrop — sits at z-index:-1 behind the timer,
            isolation:isolate keeps it contained so the content paints
            above it without per-element z-index. */}
        <AnimatedBackground base={BG} variant="pronounced" />
        {/* A still landscape behind the sit — the world held quiet while you
            rest in it. Heavily washed in the home green so the timer + text stay
            legible. Shown from the antiphon on: the opening slide sits on the
            same picture Breathing Together's slides do (owner, 2026-09-10:
            "the background of that should be pictures like the breathing
            together ui"), then the silence and the closing summary. */}
        {(phase === "opening" || phase === "running" || phase === "complete" || phase === "whats-next") && (
          <div aria-hidden style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none" }}>
            <img src={bgPhoto} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.5 }} />
            <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(9,26,16, 0.550) 0%, rgba(9,26,16, 0.792) 55%, rgba(9,26,16, 0.946) 100%)" }} />
          </div>
        )}
        {audioUrl && (
          <audio
            ref={audioElRef}
            src={audioUrl}
            preload="auto"
            onPlay={() => setAudioPlaying(true)}
            onPause={() => setAudioPlaying(false)}
            onTimeUpdate={(e) => {
              const tNow = e.currentTarget.currentTime;
              setAudioElapsed(tNow);
              // Stop at the donation appeal (keeping the closing prayer) and
              // flow into silence, exactly as a natural end would.
              if (audioEndSec != null && tNow >= audioEndSec && phaseRef.current === "reflection") {
                stopAudio();
                setAudioPlaying(false);
                startSilence(silenceMinRef.current);
              }
            }}
            onEnded={() => {
              setAudioPlaying(false);
              // Reflection finished → flow into the silent contemplation.
              if (phaseRef.current === "reflection") startSilence(silenceMinRef.current);
            }}
          />
        )}
        {/* Close (×) — top right, safe-area aware. Shown in ALL phases now
            (including mid-sit, per request) so there's always a clear way out;
            it exits without logging the partial sit, while the bottom "End"
            finishes and logs it. */}
        {(
          <button
            type="button"
            onClick={onCloseTap}
            aria-label="Close"
            className="absolute flex items-center justify-center rounded-full"
            style={{
              top: "calc(var(--safe-top) + 12px)",
              right: 16,
              width: 40, height: 40,
              // SOLID so it reads over any photo background (it was 18% green,
              // near-invisible over the bright nature image).
              background: "rgba(10,24,16,0.86)",
              border: "1px solid rgba(210,230,216,0.55)",
              color: "#FFFFFF", fontSize: 20, lineHeight: 1, cursor: "pointer",
              boxShadow: "0 4px 16px rgba(0,0,0,0.45)",
              zIndex: 2,
            }}
          >
            ×
          </button>
        )}

        <div
          // THE BANDS (owner, 2026-12-07: "the timer in the top third and
          // youtube videos in the bottom third"). With music the countdown
          // stops being centred and rises into the top third, leaving the
          // lower screen to the player. Without it, nothing moves: this is the
          // same centred column every other sit has had.
          className={`flex-1 flex flex-col items-center text-center px-6 w-full ${musicPlaying ? "justify-start" : "justify-center"}`}
          style={{
            maxWidth: 440, position: "relative", zIndex: 1,
            ...(musicPlaying ? { paddingTop: "calc(var(--safe-top) + 7vh)" } : {}),
          }}
        >
          {/**
            * THE ANTIPHON — Breathing Together's closing-collect slide, exactly
            * (owner: "have them displayed like the closing collect ui of
            * breathing together"). Same measure, same eyebrow at 11px/0.2em in
            * faint sage, the same Georgia 24/1.5 body, the same attribution
            * line, and the same green Amen pill sitting left under it. See
            * components/CobreatheSummary.tsx step 0.
            *
            * LEFT-ALIGNED inside a centred column: the parent centres its
            * children, so the text-align has to be undone here or the collect
            * shape collapses into a poster.
            */}
          {phase === "opening" && (
            <motion.div
              key="antiphon"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="flex flex-col w-full"
              style={{ textAlign: "left", alignItems: "flex-start" }}
            >
              <p
                className="text-[11px] uppercase tracking-[0.2em] font-semibold mb-4"
                style={{ color: "rgba(143,175,150,0.7)", fontFamily: SPACE_GROTESK }}
              >
                {t("contemplation.antiphon_eyebrow", { defaultValue: "The Antiphon" })}
              </p>
              <p style={{ color: WARM, fontFamily: "Georgia, 'Times New Roman', serif", fontSize: 24, lineHeight: 1.5, letterSpacing: "0.005em" }}>
                {antiphon.text}
              </p>
              <p className="text-[12px] mt-4" style={{ color: "rgba(143,175,150,0.6)", fontFamily: SPACE_GROTESK }}>
                {antiphon.source}
              </p>
              <button
                type="button"
                onClick={() => startSilence(pendingSilenceMinRef.current)}
                className="rounded-full px-9 py-3.5 text-sm font-medium tracking-wide transition-opacity hover:opacity-90 active:scale-[0.98] mt-9 self-start"
                style={{ background: "#2D5E3F", color: WARM, border: "1px solid rgba(46,107,64,0.7)", fontFamily: SPACE_GROTESK, cursor: "pointer" }}
              >
                {t("contemplation.antiphon_continue", { defaultValue: "Continue" })}
              </button>
            </motion.div>
          )}

          {phase === "picker" && (
            <>
              <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-3" style={{ color: "rgba(143,175,150,0.55)" }}>
                {eyebrow}
              </p>

              {audioUrl ? (
                // ── FDD / audio-led picker ────────────────────────────────────
                // Shows how long today's reflection is (when known), then lets
                // the user choose how much silence to add after it. begin() is
                // called directly inside the Begin button's onClick so the
                // audio gesture requirement is met on iOS.
                (() => {
                  // audioMin is the ceiling of the episode in whole minutes,
                  // or a generous 10-min fallback when the feed omits duration.
                  const audioMin = audioDurationSeconds != null
                    ? Math.ceil(audioDurationSeconds / 60)
                    : null;

                  return (
                    <>
                      {/* Reflection duration badge — names how long today's
                          Forward Day by Day reflection runs before the sit. */}
                      <div
                        className="inline-flex items-center gap-2 rounded-full px-4 py-1.5 mb-5"
                        style={{ background: "rgba(96,141,209,0.16)", border: "1px solid rgba(96,141,209,0.4)" }}
                      >
                        <span aria-hidden style={{ fontSize: 14 }}>🎧</span>
                        <span
                          className="text-[13px] font-semibold"
                          style={{ color: "#C8D4C0", fontFamily: SPACE_GROTESK, letterSpacing: "0.01em" }}
                        >
                          {audioMin != null
                            ? `${formatReflectionLength(audioDurationSeconds!)} reflection`
                            : "Today's reflection"}
                        </span>
                      </div>

                      <p
                        className="text-[22px] leading-[1.4] font-medium italic mb-2"
                        style={{ color: WARM, fontFamily: "Georgia, 'Times New Roman', serif" }}
                      >
                        How long would you like to sit afterward?
                      </p>
                      <p
                        className="text-[12px] mb-7"
                        style={{ color: "rgba(143,175,150,0.6)", fontFamily: "Georgia, serif", fontStyle: "italic" }}
                      >
                        The reflection plays first, then your silence begins.
                      </p>

                      {!fddCustomMode ? (
                        <>
                          <div className="grid grid-cols-3 gap-3 w-full">
                            {/* "None" = reflection only */}
                            <button
                              type="button"
                              onClick={() => setFddSilenceMin(0)}
                              className="rounded-2xl py-4 transition-opacity hover:opacity-90 active:scale-[0.98]"
                              style={{
                                background: fddSilenceMin === 0 ? "rgba(46,107,64,0.35)" : "rgba(46,107,64,0.16)",
                                border: `1px solid ${fddSilenceMin === 0 ? "rgba(46,107,64,0.65)" : "rgba(46,107,64,0.4)"}`,
                                color: WARM, fontFamily: SPACE_GROTESK, fontSize: 13, fontWeight: 600, cursor: "pointer",
                              }}
                            >
                              None
                            </button>
                            {[3, 5, 10, 15, 20].map((m) => (
                              <button
                                key={m}
                                type="button"
                                onClick={() => setFddSilenceMin(m)}
                                className="rounded-2xl py-4 transition-opacity hover:opacity-90 active:scale-[0.98]"
                                style={{
                                  background: fddSilenceMin === m ? "rgba(46,107,64,0.35)" : "rgba(46,107,64,0.16)",
                                  border: `1px solid ${fddSilenceMin === m ? "rgba(46,107,64,0.65)" : "rgba(46,107,64,0.4)"}`,
                                  color: WARM, fontFamily: SPACE_GROTESK, fontSize: 17, fontWeight: 600, cursor: "pointer",
                                }}
                              >
                                {m}
                                <span className="block text-[11px] font-normal mt-0.5" style={{ color: SAGE }}>min</span>
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => setFddCustomMode(true)}
                            className="mt-4 text-[13px] transition-opacity hover:opacity-80"
                            style={{ color: "rgba(143,175,150,0.8)", background: "none", border: "none", cursor: "pointer", fontFamily: SPACE_GROTESK }}
                          >
                            {t("contemplation_timer.custom_length")}
                          </button>
                        </>
                      ) : (
                        <div className="w-full flex flex-col items-center gap-4">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={120}
                              value={fddCustomMin}
                              onChange={(e) => setFddCustomMin(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                              className="text-center rounded-xl py-3 px-4 text-[22px] font-semibold"
                              style={{
                                width: 110,
                                background: "rgba(15,40,24,0.6)",
                                border: "1px solid rgba(46,107,64,0.4)",
                                color: WARM, fontFamily: SPACE_GROTESK,
                              }}
                            />
                            <span style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>{t("contemplation_timer.min_silence", { defaultValue: "min silence" })}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const n = Math.max(0, Math.min(120, parseInt(fddCustomMin || "0", 10) || 0));
                              setFddSilenceMin(n);
                              setFddCustomMode(false);
                            }}
                            className="rounded-full py-3 px-8 text-sm font-semibold transition-opacity hover:opacity-90"
                            style={{ background: "rgba(46,107,64,0.25)", border: "1px solid rgba(46,107,64,0.5)", color: WARM, cursor: "pointer", fontFamily: SPACE_GROTESK }}
                          >
                            Set
                          </button>
                          <button
                            type="button"
                            onClick={() => setFddCustomMode(false)}
                            className="text-[13px] transition-opacity hover:opacity-80"
                            style={{ color: "rgba(143,175,150,0.7)", background: "none", border: "none", cursor: "pointer", fontFamily: SPACE_GROTESK }}
                          >
                            {t("contemplation_timer.back_to_presets")}
                          </button>
                        </div>
                      )}

                      {/* Contemplation hint — only the silence after the
                          reflection counts as contemplative prayer time. */}
                      {!fddCustomMode && (
                        <p className="mt-4 text-[11px]" style={{ color: "rgba(143,175,150,0.5)", fontFamily: "Georgia, serif", fontStyle: "italic" }}>
                          {fddSilenceMin === 0
                            ? "Reflection only — no silence after"
                            : `${fddSilenceMin} min of silence logs as contemplative prayer`}
                        </p>
                      )}

                      {/* Begin — passes the SILENCE length only; the reflection
                          plays first and isn't counted. Called inside onClick
                          so iOS allows audio.play(). */}
                      <button
                        type="button"
                        onClick={() => begin(fddSilenceMin)}
                        className="mt-6 w-full max-w-xs rounded-full py-3.5 text-sm font-semibold transition-opacity hover:opacity-90 active:scale-[0.98]"
                        style={{ background: "#2D5E3F", color: WARM, border: "1px solid rgba(46,107,64,0.7)", cursor: "pointer", fontFamily: SPACE_GROTESK }}
                      >
                        {fddSilenceMin === 0 ? "Play reflection" : "Begin"}
                      </button>
                    </>
                  );
                })()
              ) : (
                // ── Standard contemplation picker ─────────────────────────────
                <>
                  <p className="text-[22px] leading-[1.4] font-medium italic mb-8" style={{ color: WARM, fontFamily: "Georgia, 'Times New Roman', serif" }}>
                    {t("contemplation_timer.how_long")}
                  </p>

                  {!customMode ? (
                    <>
                      <div className="grid grid-cols-3 gap-3 w-full">
                        {PRESETS.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => begin(m)}
                            className="rounded-2xl py-4 transition-opacity hover:opacity-90 active:scale-[0.98]"
                            style={{
                              background: "rgba(46,107,64,0.16)",
                              border: "1px solid rgba(46,107,64,0.4)",
                              color: WARM, fontFamily: SPACE_GROTESK, fontSize: 17, fontWeight: 600, cursor: "pointer",
                            }}
                          >
                            {m}
                            <span className="block text-[11px] font-normal mt-0.5" style={{ color: SAGE }}>
                              {m === 1 ? t("contemplation.minute") : t("contemplation.minutes")}
                            </span>
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setCustomMode(true)}
                        className="mt-5 text-[13px] transition-opacity hover:opacity-80"
                        style={{ color: "rgba(143,175,150,0.8)", background: "none", border: "none", cursor: "pointer", fontFamily: SPACE_GROTESK }}
                      >
                        {t("contemplation_timer.custom_length")}
                      </button>
                      {/* Cobreathe — the guided communal breath as a way to keep
                          the silence. Closes the picker and opens the breath. */}
                      <button
                        type="button"
                        onClick={() => { primeAudio(); onClose({ completed: false }); setLocation("/cobreathe?start=1&from=contemplation"); }}
                        className="mt-5 w-full rounded-2xl py-3 transition-opacity hover:opacity-90 active:scale-[0.98] flex flex-col items-center"
                        style={{ background: "rgba(46,107,64,0.10)", border: "1px solid rgba(46,107,64,0.32)", color: WARM, fontFamily: SPACE_GROTESK, cursor: "pointer" }}
                      >
                        <span style={{ fontSize: 15, fontWeight: 600 }}><CobreatheGlobe size={15} style={{ marginRight: 4, verticalAlign: "-1px" }} />{t("contemplation_timer.cobreathe", { defaultValue: "Breathing Together" })}</span>
                        <span style={{ fontSize: 12, color: SAGE, marginTop: 2 }}>{t("contemplation_timer.cobreathe_sub", { defaultValue: "Breathing together with God's creation" })}</span>
                      </button>
                    </>
                  ) : (
                    <div className="w-full flex flex-col items-center gap-4">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={120}
                          value={customMin}
                          onChange={(e) => setCustomMin(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                          className="text-center rounded-xl py-3 px-4 text-[22px] font-semibold"
                          style={{
                            width: 110,
                            background: "rgba(15,40,24,0.6)",
                            border: "1px solid rgba(46,107,64,0.4)",
                            color: WARM, fontFamily: SPACE_GROTESK,
                          }}
                        />
                        <span style={{ color: SAGE, fontFamily: SPACE_GROTESK }}>{t("contemplation.minutes")}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const n = Math.max(1, Math.min(120, parseInt(customMin || "0", 10) || 0));
                          begin(n);
                        }}
                        className="w-full max-w-xs rounded-full py-3.5 text-sm font-semibold transition-opacity hover:opacity-90 active:scale-[0.98]"
                        style={{ background: "#2D5E3F", color: WARM, border: "1px solid rgba(46,107,64,0.7)", cursor: "pointer", fontFamily: SPACE_GROTESK }}
                      >
                        {t("examen.begin")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCustomMode(false)}
                        className="text-[13px] transition-opacity hover:opacity-80"
                        style={{ color: "rgba(143,175,150,0.7)", background: "none", border: "none", cursor: "pointer", fontFamily: SPACE_GROTESK }}
                      >
                        {t("contemplation_timer.back_to_presets")}
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* (The up-front Public/Private toggle is removed — contemplation
                  is always private.) */}
            </>
          )}

          {phase === "reflection" && (
            <>
              {/* Reflection phase — today's audio plays first. The
                  contemplative countdown has NOT started yet; it begins
                  only when this audio ends (or the user skips ahead). */}
              <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-4" style={{ color: "rgba(143,175,150,0.55)" }}>
                {t("fdd_sit.listening", { defaultValue: "Listen, and let it settle." })}
              </p>

              {audioTitle && (
                <p
                  className="text-[20px] leading-[1.35] font-medium mb-7"
                  style={{ color: WARM, fontFamily: "Georgia, 'Times New Roman', serif", maxWidth: 340 }}
                >
                  {audioTitle}
                </p>
              )}

              {/* Progress bar + time readout (when we know the duration). */}
              {audioDurationSeconds != null && audioDurationSeconds > 0 && (() => {
                // Track progress over the PLAYED window (scripture → appeal),
                // not the raw file, so a trimmed intro/outro reads correctly.
                const winStart = Math.max(0, audioStartSec ?? 0);
                const winEnd = audioEndSec ?? audioDurationSeconds;
                const winLen = Math.max(1, winEnd - winStart);
                const winElapsed = Math.min(Math.max(0, audioElapsed - winStart), winLen);
                return (
                  <div className="w-full max-w-xs mb-2">
                    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "rgba(143,175,150,0.18)" }}>
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.min(100, (winElapsed / winLen) * 100)}%`,
                          background: "rgba(96,141,209,0.85)",
                          transition: "width 0.3s linear",
                        }}
                      />
                    </div>
                    <div className="flex justify-between mt-1.5 tabular-nums" style={{ color: "rgba(143,175,150,0.6)", fontFamily: SPACE_GROTESK, fontSize: 12 }}>
                      <span>{mmss(winElapsed)}</span>
                      <span>−{mmss(Math.max(0, winLen - winElapsed))}</span>
                    </div>
                  </div>
                );
              })()}

              {/* Play / pause the reflection. */}
              <button
                type="button"
                onClick={() => {
                  const a = audioElRef.current;
                  if (!a) return;
                  if (a.paused) { a.play().then(() => setAudioPlaying(true)).catch(() => { /* ignore */ }); }
                  else { a.pause(); setAudioPlaying(false); }
                }}
                aria-label={audioPlaying ? "Pause" : "Play"}
                className="flex items-center justify-center rounded-full mt-4 transition-opacity hover:opacity-90 active:scale-[0.97]"
                style={{ width: 64, height: 64, background: "rgba(96,141,209,0.22)", border: "1px solid rgba(96,141,209,0.5)", color: WARM, cursor: "pointer" }}
              >
                <span aria-hidden style={{ fontSize: 24, lineHeight: 1 }}>{audioPlaying ? "❚❚" : "▶"}</span>
              </button>

              <p className="text-[12px] mt-6" style={{ color: "rgba(143,175,150,0.55)", fontFamily: "Georgia, serif", fontStyle: "italic" }}>
                {silenceMinRef.current > 0
                  ? `${silenceMinRef.current} min of silence follows`
                  : "Silence won't follow — reflection only"}
              </p>
            </>
          )}

          {phase === "running" && (
            <>
              {/* Glowing countdown title — once the goal is reached it
                  freezes at the set time and the smaller count-up below
                  carries the overtime. */}
              <p
                className="title-glow-breathe tabular-nums"
                style={{
                  color: WARM,
                  fontFamily: SPACE_GROTESK,
                  fontSize: "clamp(64px, 17vw, 104px)",
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  lineHeight: 1,
                  margin: 0,
                }}
              >
                {mmss(reachedGoal ? totalSeconds : remaining)}
              </p>
              {reachedGoal && (
                <p
                  className="tabular-nums"
                  style={{
                    color: SAGE,
                    fontFamily: SPACE_GROTESK,
                    fontSize: 30,
                    fontWeight: 600,
                    letterSpacing: "-0.01em",
                    marginTop: 12,
                  }}
                >
                  +{mmss(overtime)}
                </p>
              )}
              {audioUrl && audioPlaying ? (
                <div style={{ marginTop: 20 }}>
                  {audioTitle && (
                    <p className="text-[15px]" style={{ color: "rgba(200,212,192,0.92)", fontFamily: SPACE_GROTESK, fontWeight: 600, margin: 0 }}>
                      {audioTitle}
                    </p>
                  )}
                  <p className="text-[12px]" style={{ color: "rgba(143,175,150,0.6)", fontFamily: "Georgia, serif", fontStyle: "italic", marginTop: 6 }}>
                    {t("fdd_sit.listening", { defaultValue: "Listen, and let it settle." })}
                  </p>
                </div>
              ) : reachedGoal ? (
                <p
                  className="text-[13px]"
                  style={{
                    color: "rgba(143,175,150,0.6)",
                    fontFamily: "Georgia, serif",
                    fontStyle: "italic",
                    marginTop: 20,
                  }}
                >
                  {t("contemplation_timer.stay_as_long")}
                </p>
              ) : null}
              {/* Live companions — garden members sitting at the same moment,
                  refreshed every ~15s. "You're not alone in the silence."
                  Hidden while contemplation is private (the poll above is off,
                  so the list stays empty anyway — this gate is the intent). */}
              {CONTEMPLATION_PRESENCE_ENABLED && liveCompanions.length > 0 && (
                <div style={{ marginTop: 22, display: "flex", flexDirection: "column", alignItems: "center", gap: 7 }}>
                  <div className="-space-x-2" style={{ display: "flex", alignItems: "center" }}>
                    {liveCompanions.slice(0, 5).map((c) => (
                      c.avatarUrl ? (
                        <img key={c.userId} src={c.avatarUrl} alt={c.name ?? ""} className="w-7 h-7 rounded-full object-cover" style={{ border: "1.5px solid #0E2016" }} />
                      ) : (
                        <div key={c.userId} className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-semibold" style={{ background: "#1A4A2E", color: "#A8C5A0", border: "1.5px solid #0E2016" }}>
                          {(c.name ?? "?").trim().charAt(0).toUpperCase() || "·"}
                        </div>
                      )
                    ))}
                  </div>
                  <p className="text-[12px]" style={{ color: SAGE, fontFamily: "Georgia, serif", fontStyle: "italic", margin: 0 }}>
                    {liveCompanions.length === 1
                      ? `${(liveCompanions[0].name ?? "Someone").split(" ")[0]} is praying with you now`
                      : `${liveCompanions.length} people are praying with you now`}
                  </p>
                </div>
              )}
            </>
          )}

          {phase === "complete" && (
            <>
              <p className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-3" style={{ color: "rgba(143,175,150,0.55)" }}>
                {endedEarly ? t("contemplation_timer.contemplation_ended") : t("contemplation_timer.contemplation_complete")}
              </p>
              <p className="text-[26px] leading-[1.3] font-medium italic mb-2" style={{ color: WARM, fontFamily: "Georgia, 'Times New Roman', serif" }}>
                {/* Always name the exact time prayed — important on an early
                    end so the user sees what they actually did. */}
                {t("contemplation_timer.of_contemplative_prayer", { time: formatDone(satSeconds) })}
              </p>
              <p className="text-[13px] mb-5" style={{ color: "rgba(143,175,150,0.65)", fontFamily: "Georgia, serif", fontStyle: "italic", maxWidth: 300 }}>
                {t("contemplation_timer.carry_the_quiet")}
              </p>

              {/* Daily goal progress — only when a goal is set and today's
                  total (incl. this sit) has loaded. A quiet reinforcement of
                  the contemplation habit at the moment of completion. */}
              {dailyGoalMin > 0 && dailyTotalSeconds !== null && (() => {
                const goalSec = dailyGoalMin * 60;
                const met = dailyTotalSeconds >= goalSec;
                const doneMin = Math.floor(dailyTotalSeconds / 60);
                const remainMin = Math.max(1, dailyGoalMin - doneMin);
                const pct = Math.min(100, Math.round((dailyTotalSeconds / goalSec) * 100));
                return (
                  <div className="mb-6" style={{ width: "100%", maxWidth: 280 }}>
                    <div className="rounded-full overflow-hidden mb-2" style={{ height: 6, background: "rgba(46,107,64,0.2)" }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: met ? "#6FAF85" : "#2D5E3F", transition: "width 0.4s ease" }} />
                    </div>
                    <p className="text-[12px]" style={{ color: met ? "#A8C5A0" : "rgba(143,175,150,0.75)", fontFamily: SPACE_GROTESK }}>
                      {met
                        ? t("contemplation_timer.goal_reached", { defaultValue: "Daily goal reached 🌿" })
                        : t("contemplation_timer.goal_progress", { done: doneMin, goal: dailyGoalMin, remain: remainMin, defaultValue: `${doneMin} of ${dailyGoalMin} min today — ${remainMin} to go` })}
                    </p>
                  </div>
                );
              })()}

              {/* (The Public/Private toggle + blurb are removed — contemplation
                  is always private.) */}

              {/* "Who sat with you?" — garden members appear as a face
                  row (their contemplation overlapped yours); anyone
                  else on Phoebe is summed into a plain count line. The
                  whole block is hidden until the companions fetch
                  returns AND there's something to show, so the screen
                  doesn't reflow on empty results. Hidden entirely while
                  contemplation is private (the fetch is off too). */}
              {CONTEMPLATION_PRESENCE_ENABLED && (companions.length > 0 || otherCount > 0) && (
                <div className="flex flex-col items-center mb-8" style={{ maxWidth: 320 }}>
                  {companions.length > 0 && (
                    <>
                      <p
                        className="text-[10px] uppercase tracking-[0.16em] font-semibold mb-2"
                        style={{ color: "rgba(143,175,150,0.55)", fontFamily: SPACE_GROTESK }}
                      >
                        {t("contemplation_timer.with_you")}
                      </p>
                      <div
                        className="flex items-center -space-x-2 mb-2"
                        title={companions.map((c) => c.name ?? "—").join(", ")}
                      >
                        {companions.slice(0, 6).map((c) =>
                          c.avatarUrl ? (
                            <img
                              key={c.userId}
                              src={c.avatarUrl}
                              alt={c.name ?? ""}
                              className="w-9 h-9 rounded-full object-cover"
                              style={{ border: "2px solid #0E2016" }}
                            />
                          ) : (
                            <div
                              key={c.userId}
                              className="w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-semibold"
                              style={{
                                background: "#1A4A2E",
                                color: "#A8C5A0",
                                border: "2px solid #0E2016",
                                fontFamily: SPACE_GROTESK,
                              }}
                            >
                              {(c.name ?? "·").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "·"}
                            </div>
                          )
                        )}
                      </div>
                      <p
                        className="text-[12px] text-center"
                        style={{ color: "rgba(200,212,192,0.75)", fontFamily: SPACE_GROTESK }}
                      >
                        {companions
                          .map((c) => c.name?.trim() || t("contemplation_timer.someone"))
                          .slice(0, 3)
                          .join(", ")}
                        {companions.length > 3
                          ? " " + t("contemplation_timer.and_n_more", { count: companions.length - 3 })
                          : ""}
                      </p>
                    </>
                  )}
                  {otherCount > 0 && (
                    <p
                      className={`text-[12px] ${companions.length > 0 ? "mt-2" : ""}`}
                      style={{ color: "rgba(143,175,150,0.6)", fontFamily: SPACE_GROTESK, fontStyle: "italic" }}
                    >
                      {t("contemplation_timer.others_sitting", { count: otherCount })}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={() => { if (whatsNext) setPhase("whats-next"); else handleClose(); }}
                className="rounded-full px-10 py-3.5 text-sm font-medium tracking-wide transition-opacity hover:opacity-90 active:scale-[0.98]"
                style={{ background: "#2D5E3F", color: WARM, border: "1px solid rgba(46,107,64,0.7)", cursor: "pointer", fontFamily: SPACE_GROTESK }}
              >
                {whatsNext
                  ? t("contemplation_timer.continue", { defaultValue: "Continue" })
                  : t("contemplation_timer.done", { defaultValue: "Done" })}
              </button>
            </>
          )}

          {/* The closing "what's next" card — a quiet handoff into the next thing
              in the day (usually today's reflection / newsletter). Shown only when
              the caller passed one (the standalone Contemplation page), so a
              contemplation-only rhythm still ends on somewhere to go. */}
          {phase === "whats-next" && whatsNext && (
            <div className="w-full flex flex-col items-center" style={{ maxWidth: 340 }}>
              {/* Same "Up next" card the office slideshow's own close uses
                  (prayer-mode.tsx's PrayerCompletedSlide) — every practice hands
                  off to what's next the same way, not its own bespoke card. */}
              <WhatsNextCard
                emoji={whatsNext.emoji}
                eyebrow={whatsNext.eyebrow ?? t("contemplation_timer.whats_next", { defaultValue: "What's next" })}
                title={whatsNext.title}
                blurb={whatsNext.sub}
                cta={whatsNext.cta}
                onGo={() => { const go = whatsNext.onGo; handleClose(); go(); }}
              />
              <button
                type="button"
                onClick={handleClose}
                className="mt-5 rounded-full px-10 py-3 text-sm font-medium tracking-wide transition-opacity hover:opacity-90 active:scale-[0.98]"
                style={{ background: "transparent", color: "rgba(200,212,192,0.75)", border: "1px solid rgba(46,107,64,0.35)", cursor: "pointer", fontFamily: SPACE_GROTESK }}
              >
                {t("contemplation_timer.done", { defaultValue: "Done" })}
              </button>
            </div>
          )}
        </div>

        {/* Reflection-phase control — skip the rest of the audio and go
            straight into the silence (or to the close, if no silence was
            chosen). Sits in the same spot the "End" pill uses mid-sit. */}
        {phase === "reflection" && (
          <div
            className="flex flex-col items-center gap-2.5"
            // Same fix as the End block below — lift above the zIndex:0 bg layer
            // so the gradient doesn't wash out this control.
            style={{ position: "relative", zIndex: 1, marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 28px)" }}
          >
            <button
              type="button"
              onClick={skipToSilence}
              className="rounded-full transition-opacity hover:opacity-90 active:scale-[0.98]"
              style={{
                padding: "13px 44px",
                background: "rgba(46,107,64,0.18)",
                border: "1px solid rgba(46,107,64,0.5)",
                color: WARM,
                fontFamily: SPACE_GROTESK,
                fontSize: 15,
                fontWeight: 600,
                letterSpacing: "0.02em",
                cursor: "pointer",
              }}
            >
              {silenceMinRef.current > 0 ? <>Skip to silence<CtaArrow /></> : "End reflection"}
            </button>
          </div>
        )}

        {/* End pill — only mid-sit, at the bottom out of the focal area.
            After the goal it reads "Done" since the bell has rung. A
            smaller "Discard session" link sits beneath it for leaving
            without logging the sit. */}
        {phase === "running" && (
          <div
            className="flex flex-col items-center gap-2.5"
            // position:relative + zIndex lift this ABOVE the absolute photo+dark-
            // gradient bg layer (zIndex 0). Without it this block is a non-
            // positioned root sibling, which paints UNDER that layer — so the
            // gradient washed the End/Done + Discard pills out (the "I can't see
            // the Done button, there's an overlay above it" report).
            style={{ position: "relative", zIndex: 1, marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 28px)" }}
          >
            <button
              type="button"
              onClick={endSit}
              className="transition-opacity hover:opacity-90 active:scale-[0.98]"
              style={{
                // Plain text (no pill) per request — kept white with a strong
                // text-shadow so it stays legible over the bright photo.
                background: "none",
                border: "none",
                padding: "8px 16px",
                color: "#FFFFFF",
                fontFamily: SPACE_GROTESK,
                fontSize: 23,
                fontWeight: 700,
                letterSpacing: "0.02em",
                cursor: "pointer",
                textShadow: "0 2px 16px rgba(0,0,0,0.75)",
              }}
            >
              {reachedGoal ? t("common.done") : t("contemplation_timer.end")}
            </button>
            <button
              type="button"
              onClick={discardSit}
              className="transition-opacity hover:opacity-80"
              style={{
                // Plain text (no pill) per request, with a shadow for legibility.
                background: "none",
                border: "none",
                padding: "8px 16px",
                color: "rgba(255,255,255,0.88)",
                fontFamily: SPACE_GROTESK,
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
                textShadow: "0 2px 14px rgba(0,0,0,0.7)",
              }}
            >
              {t("contemplation_timer.discard_session")}
            </button>
            {musicLabel && onMusicStop && (
              <SitMusicControls label={musicLabel} onStop={onMusicStop} />
            )}
            {musicLabel && !onMusicStop && (
              <p
                aria-label={`Music: ${musicLabel}`}
                style={{
                  margin: "6px 0 0", maxWidth: "80vw", textAlign: "center",
                  color: "rgba(255,255,255,0.7)", fontFamily: SPACE_GROTESK, fontSize: 12.5,
                  letterSpacing: "0.02em", textShadow: "0 2px 14px rgba(0,0,0,0.7)",
                  whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                }}
              >
                <span aria-hidden style={{ marginRight: 6 }}>♪</span>{musicLabel}
              </p>
            )}
          </div>
        )}

        {/* ── THE BOTTOM THIRD: the music you are sitting with ──────────────
            Mounted only while it is really playing, so the bell removing it is
            the player being torn down — the video cannot keep singing from
            behind a closed overlay, which a paused iframe would.

            The track is NAMED above the picture. A sit is not a place to
            wonder what you are hearing, and the name is also how you know the
            catalogue has moved on without having to watch for it. */}
        {musicPlaying && sitTrack && (
          <div
            style={{
              position: "relative", zIndex: 1, width: "100%", maxWidth: 440,
              padding: "0 18px",
              marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 18px)",
              // Fades in with the sit rather than rising into it — nothing in
              // this app may rise (reference_page_rise_end_snap).
              animation: "sit-music-in 420ms ease-out both",
            }}
          >
            <style>{`@keyframes sit-music-in { from { opacity: 0 } to { opacity: 1 } }`}</style>
            <p
              style={{
                margin: "0 0 8px", textAlign: "center",
                color: "rgba(255,255,255,0.82)", fontFamily: SPACE_GROTESK,
                fontSize: 12.5, fontWeight: 600, letterSpacing: "0.02em",
                textShadow: "0 2px 14px rgba(0,0,0,0.7)",
                whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
              }}
            >
              <span aria-hidden style={{ marginRight: 6 }}>♪</span>{sitTrack.title}
            </p>
            <YouTubePlayer
              videoId={sitTrack.videoId}
              autoplay
              frame="card"
              /* ON TO THE NEXT CHANT. A catalogue track is minutes and a sit is
                 twenty, so without this the silence would be broken by the
                 music simply stopping. At the end of the catalogue it stops
                 for real — `sitNext` is null and the band unmounts. */
              onEnded={() => { if (sitNext) setVideoN(sitNext.n); else setMusicOver(true); }}
              /* A recording that has gone (the catalogues are a hand-made list
                 of ids): step over it rather than leaving a black box under a
                 sit. Nothing is said — this is not a moment to be told about a
                 dead YouTube upload. */
              onError={() => { if (sitNext) setVideoN(sitNext.n); else setMusicOver(true); }}
            />
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
