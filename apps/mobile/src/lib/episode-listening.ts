import type { EpisodeProgress } from './player-rules';
import { isResumable, playedRatio, remainingSeconds } from './player-rules';

/**
 * Où en est l'écoute d'un podcast, vue de sa carte dans La table (chantier 37,
 * §5.1) : pas commencé, commencé, ou en train de jouer. Pur, pour être testé
 * sans React ; arrondi au pour cent et à la minute, pour qu'une carte ne se
 * redessine pas à chaque seconde de lecture.
 */
export type EpisodeListening = {
  kind: 'new' | 'started' | 'playing';
  /** La part écoutée, de 0 à 100. */
  percent: number;
  /** Ce qui reste, en minutes ; `null` sans durée connue. */
  minutesLeft: number | null;
};

/** Ce que le lecteur dit de l'épisode chargé. */
type Player = {
  episode: { id: string } | null;
  playing: boolean;
  position: number;
  duration: number;
  progress: Record<string, EpisodeProgress>;
};

const NEW: EpisodeListening = { kind: 'new', percent: 0, minutesLeft: null };

export function listeningOf(episodeId: string, player: Player): EpisodeListening {
  const loaded = player.episode?.id === episodeId;
  const now: EpisodeProgress | undefined = loaded
    ? { position: player.position, duration: player.duration, at: 0 }
    : player.progress[episodeId];
  const playing = loaded && player.playing;
  if (!now || (!playing && !isResumable(now))) return NEW;
  const left = remainingSeconds(now.position, now.duration);
  return {
    kind: playing ? 'playing' : 'started',
    percent: Math.floor(playedRatio(now.position, now.duration) * 100),
    // À la minute entière, comme la durée de la carte : « 33min » ne laisse pas
    // 34 minutes à écouter. Jamais « 0 min » : la dernière en est encore une.
    minutesLeft: left === null ? null : Math.max(1, Math.floor(left / 60)),
  };
}

const leftLabel = ({ minutesLeft: n }: EpisodeListening): string =>
  n === null ? '' : `${n} min restante${n > 1 ? 's' : ''}`;

const spokenLeft = ({ minutesLeft: n }: EpisodeListening): string =>
  n === null ? '' : `${n} minute${n > 1 ? 's' : ''} restante${n > 1 ? 's' : ''}`;

/** Le bouton de la carte : « Écouter », « Reprendre · 12 min restantes ». */
export function listenLabel(listening: EpisodeListening): string {
  if (listening.kind === 'new') return 'Écouter';
  const verb = listening.kind === 'playing' ? 'En lecture' : 'Reprendre';
  return [verb, leftLabel(listening)].filter(Boolean).join(' · ');
}

/** Le même, dit : « Reprendre l’épisode, 12 minutes restantes ». */
export function listenAccessibilityLabel(listening: EpisodeListening): string {
  if (listening.kind === 'new') return 'Écouter l’épisode';
  const verb = listening.kind === 'playing' ? 'Épisode en lecture' : 'Reprendre l’épisode';
  return [verb, spokenLeft(listening)].filter(Boolean).join(', ');
}
