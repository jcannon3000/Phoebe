import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { usePodcastPlayer, type PlayingEpisode } from "@/components/PodcastPlayer";
import { useCourseProgress } from "@/lib/courseProgress";
import { wolQuizFor } from "@/lib/wayOfLoveQuiz";
import { WAY_OF_LOVE, WOL_LESSONS, resolveWolEpisodes, type PodcastEpisode, type WolLesson } from "@/lib/wayOfLoveCourse";

interface ShowResponse {
  show?: { slug: string; title: string; artist: string; artwork: string | null };
  episodes?: PodcastEpisode[];
}

/**
 * THE WAY OF LOVE'S AUDIO, shared by the course page and the lesson deck
 * (pages/way-of-love-lesson). One feed fetch, one way to tag an episode with
 * its lesson (finishing it marks the lesson heard, then opens its quiz —
 * PodcastPlayer.onEndedEv), and one way to play a talk as part of the whole
 * course's queue.
 */
export function useWolPlayback() {
  const player = usePodcastPlayer();
  const { setLast, markStarted } = useCourseProgress(WAY_OF_LOVE.id);
  const { data, isLoading } = useQuery<ShowResponse>({
    queryKey: [`/api/podcasts/show/${WAY_OF_LOVE.showSlug}`],
    queryFn: () => apiRequest("GET", `/api/podcasts/show/${WAY_OF_LOVE.showSlug}`),
    staleTime: 30 * 60_000,
  });
  const episodes = data?.episodes ?? [];
  const showArtwork = data?.show?.artwork ?? null;
  const epMap = useMemo(() => resolveWolEpisodes(episodes), [episodes]);

  const toPlaying = (ep: PodcastEpisode, lessonKey: string): PlayingEpisode => ({
    showSlug: WAY_OF_LOVE.showSlug,
    episodeId: ep.id,
    title: ep.title,
    audioUrl: ep.audioUrl ?? "",
    imageUrl: ep.imageUrl ?? showArtwork,
    showTitle: WAY_OF_LOVE.title,
    showArtwork,
    durationSeconds: ep.durationSeconds,
    publishedAt: ep.publishedAt,
    description: ep.description,
    courseComplete: { courseId: WAY_OF_LOVE.id, lessonKey },
    // Finishing the talk opens its quiz's intro.
    ...(wolQuizFor(lessonKey) ? { quizHref: `/study-quiz?wol=${lessonKey}&intro=1` } : {}),
  });

  const isPlaying = (lessonKey: string) => {
    const ep = epMap[lessonKey];
    return !!ep && player.isCurrent(WAY_OF_LOVE.showSlug, ep.id) && player.isPlaying;
  };

  const playLesson = (lesson: WolLesson) => {
    const ep = epMap[lesson.key];
    if (!ep?.audioUrl) return;
    // Pause only a talk that is actively playing; otherwise (re)start it, so
    // a heard talk can always be played again.
    if (player.isCurrent(WAY_OF_LOVE.showSlug, ep.id) && player.isPlaying) {
      player.toggle();
      return;
    }
    // The whole course, starting here, so the player's previous / next (and
    // the lock screen's) move through it.
    const queue = WOL_LESSONS
      .map((l) => { const e = epMap[l.key]; return e?.audioUrl ? { key: l.key, playing: toPlaying(e, l.key) } : null; })
      .filter((x): x is { key: string; playing: PlayingEpisode } => x !== null);
    const at = queue.findIndex((x) => x.key === lesson.key);
    player.playQueue(queue.map((x) => x.playing), Math.max(0, at));
    setLast(lesson.key);
    markStarted();
  };

  const playSeries = () => {
    const queue = WOL_LESSONS
      .map((l) => { const ep = epMap[l.key]; return ep?.audioUrl ? toPlaying(ep, l.key) : null; })
      .filter((e): e is PlayingEpisode => e !== null);
    if (queue.length) { player.playQueue(queue); markStarted(); }
  };

  return { episodes, epMap, showArtwork, isLoading, isPlaying, playLesson, playSeries };
}
