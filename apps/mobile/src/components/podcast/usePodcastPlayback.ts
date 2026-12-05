import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  clampPosition,
  resumePosition,
  skipTarget,
  type PlayableEpisode,
} from '@/lib/player-rules';
import { usePlayer } from '@/state/player';

export type PodcastPlayback = {
  /** L'épisode de l'écran est celui du lecteur. */
  loaded: boolean;
  position: number;
  duration: number;
  playing: boolean;
  waiting: boolean;
  speed: number;
  toggle: () => void;
  seekTo: (seconds: number) => void;
  skip: (seconds: number) => void;
};

/**
 * L'écran d'un podcast et le lecteur unique de l'app (D6). Si l'épisode est
 * celui du lecteur, l'écran en est une vue. Sinon, l'écran ouvre en pause
 * (D26) sur sa reprise, et la jauge, les sauts et les chapitres déplacent un
 * point de départ, d'où « Lire » le lance ; un autre épisode qui joue (D33)
 * continue jusque-là.
 */
export function usePodcastPlayback(playable: PlayableEpisode): PodcastPlayback {
  const id = playable.id;
  const loaded = usePlayer((s) => s.episode?.id === id);
  const live = usePlayer(
    useShallow((s) =>
      s.episode?.id === id
        ? { position: s.position, duration: s.duration, playing: s.playing, waiting: s.waiting }
        : null,
    ),
  );
  const speed = usePlayer((s) => s.speed);
  const saved = usePlayer((s) => s.progress[id]);
  const [startAt, setStartAt] = useState<number | null>(null);
  useEffect(() => {
    if (loaded) setStartAt(null);
  }, [loaded]);

  const duration = live ? live.duration : (playable.durationSeconds ?? 0);
  const position = live ? live.position : (startAt ?? resumePosition(saved));

  const seekTo = (seconds: number) => {
    if (usePlayer.getState().episode?.id === id) usePlayer.getState().seekTo(seconds);
    else setStartAt(clampPosition(seconds, duration));
  };

  return {
    loaded,
    position,
    duration,
    playing: live?.playing ?? false,
    waiting: live?.waiting ?? false,
    speed,
    toggle: () => {
      const player = usePlayer.getState();
      if (player.episode?.id === id) player.toggle();
      else player.start(playable, startAt ?? undefined);
    },
    seekTo,
    skip: (seconds) => seekTo(skipTarget(position, seconds, duration)),
  };
}
