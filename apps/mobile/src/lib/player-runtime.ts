import { AppState, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AudioMetadata, AudioPlayer, AudioStatus } from 'expo-audio';
import { expoAudio, soundDesk } from '@/lib/audio-runtime';
import {
  SKIP_BACK_SECONDS,
  SKIP_FORWARD_SECONDS,
  parseProgress,
  type PlayableEpisode,
} from '@/lib/player-rules';
import { configurePlayer, usePlayer, type EngineStatus, type PlayerEngine } from '@/state/player';
import { useToast } from '@/state/toast';

/**
 * Le lecteur natif des podcasts (chantier 37), branché sur le magasin
 * `state/player.ts`. Le réglage du son, qu'il partage avec le quiz, lui vient de
 * `audio-runtime.ts` (D23 du 58).
 *
 * Un seul `AudioPlayer` sert tous les épisodes, jusqu'à la croix. Il garde
 * l'écran verrouillé tant qu'un épisode est chargé : sur Android, c'est le
 * service de premier plan de ses commandes qui tient la lecture en
 * arrière-plan. Les défauts d'`expo-audio` 57 sont corrigés par
 * `patches/expo-audio@57.0.5.patch` (D25).
 */

const PROGRESS_KEY = 'podcast-progress';

const STATUS_EVERY_MS = 500;

/** Au milliseconde près : sans tolérance donnée, iOS saute « à peu près ». */
const EXACT = 0;

type ExpoAudio = typeof import('expo-audio');

/** L'app sait-elle lire un podcast ? Sinon, la carte garde son lien (D10). */
export function canPlayPodcasts(): boolean {
  return expoAudio() !== null;
}

let player: AudioPlayer | null = null;
let subscription: { remove: () => void } | null = null;
/** Change à chaque chargement et à la croix : un chargement dépassé ne crée rien. */
let loading = 0;
/** Change à chaque ordre : une lecture qui attendait son réglage ne part plus après une pause. */
let orders = 0;
let volume = 1;

function toStatus(status: AudioStatus): EngineStatus {
  return {
    position: status.currentTime,
    duration: Number.isFinite(status.duration) ? status.duration : 0,
    playing: status.playing,
    // iOS dit aussi « en attente » d'un lecteur en pause au tampon vide.
    waiting:
      Platform.OS === 'ios' ? status.timeControlStatus.startsWith('waiting') : status.isBuffering,
    loaded: status.isLoaded,
    finished: status.didJustFinish,
    speed: status.playbackRate,
    error: status.error ?? null,
  };
}

function metadata(episode: PlayableEpisode): AudioMetadata {
  return {
    title: episode.title,
    artist: 'Bento Pop',
    ...(episode.coverUrl ? { artworkUrl: episode.coverUrl } : {}),
  };
}

function open(api: ExpoAudio, episode: PlayableEpisode): void {
  const source = { uri: episode.audioUrl };
  if (player) {
    player.replace(source);
    player.updateLockScreenMetadata(metadata(episode));
    return;
  }
  const created = api.createAudioPlayer(source, {
    updateInterval: STATUS_EVERY_MS,
    keepAudioSessionActive: true,
  });
  player = created;
  created.volume = volume;
  subscription = created.addListener('playbackStatusUpdate', (status) => {
    if (player !== created) return;
    usePlayer.getState().onStatus(toStatus(status));
    if (status.playing) reclaim(created);
  });
  created.setActiveForLockScreen(true, metadata(episode), {
    showSeekBackward: true,
    showSeekForward: true,
    seekBackwardIntervalSeconds: SKIP_BACK_SECONDS,
    seekForwardIntervalSeconds: SKIP_FORWARD_SECONDS,
  });
}

/**
 * Il joue avec le réglage du quiz : l'ordre est venu d'un casque ou du système, sans
 * passer par l'app. Il reprend le sien, et rejoue avec.
 */
function reclaim(playing: AudioPlayer): void {
  if (soundDesk.owner() !== 'quiz') return;
  const order = orders;
  void soundDesk.take().then(() => {
    if (order === orders && player === playing && usePlayer.getState().playing) playing.play();
  });
}

const engine: PlayerEngine = {
  load: (episode) => {
    const api = expoAudio();
    if (!api) return;
    const token = ++loading;
    orders += 1;
    void soundDesk.take().then(() => {
      if (token !== loading) return;
      try {
        open(api, episode);
      } catch (e) {
        console.warn('[lecteur] ouverture', e);
        usePlayer.getState().onStatus({ ...FAILED, error: String(e) });
      }
    });
  },
  play: (speed) => {
    const order = ++orders;
    const go = () => {
      player?.setPlaybackRate(speed, 'medium');
      player?.play();
    };
    if (soundDesk.ready('podcast')) {
      go();
      return;
    }
    // Le quiz avait emprunté le réglage du son : le sien d'abord (D23 du 58).
    void soundDesk.take().then(() => {
      if (order === orders) go();
    });
  },
  pause: () => {
    orders += 1;
    player?.pause();
  },
  seekTo: async (seconds) => {
    await player?.seekTo(seconds, EXACT, EXACT);
  },
  setSpeed: (speed) => player?.setPlaybackRate(speed, 'medium'),
  unload: () => {
    loading += 1;
    orders += 1;
    const gone = player;
    player = null;
    subscription?.remove();
    subscription = null;
    if (!gone) return;
    gone.pause();
    gone.clearLockScreenControls();
    gone.remove();
    gone.release();
  },
  read: () => (player ? toStatus(player.currentStatus) : null),
};

const FAILED: EngineStatus = {
  position: 0,
  duration: 0,
  playing: false,
  waiting: false,
  loaded: false,
  finished: false,
  speed: 1,
  error: null,
};

/** Coupe ou rend le son, pour la recette : la page « Banc audio » du catalogue. */
export function setPlayerVolume(next: number): void {
  volume = next;
  if (player) player.volume = next;
}

/** Le lecteur est branché pour la vie du runtime JS, pas pour celle de la racine. */
let started = false;

/**
 * Branche le lecteur au lancement : la reprise relue du téléphone, rangée
 * quand l'app s'en va, la position relue à son retour. Rien de natif n'est
 * ouvert avant le premier « Écouter ».
 *
 * Une fois par runtime (D50) : sous Android, changer la taille du texte
 * recrée l'activité, la racine se démonte puis remonte dans le même runtime,
 * et le lecteur natif joue toujours. Le défaire alors arrêtait l'épisode ;
 * seule la croix le ferme, et le runtime part avec l'app.
 */
export function startPlayer(): () => void {
  if (!canPlayPodcasts()) return () => {};
  const listener = AppState.addEventListener('change', (next) => {
    if (next === 'active') usePlayer.getState().refresh();
    else usePlayer.getState().save();
  });
  if (started) return () => listener.remove();
  started = true;
  configurePlayer({
    engine,
    now: Date.now,
    every: (ms, fn) => {
      const id = setInterval(fn, ms);
      return () => clearInterval(id);
    },
    saveProgress: (map) => {
      AsyncStorage.setItem(PROGRESS_KEY, JSON.stringify(map)).catch((e: unknown) =>
        console.warn('[lecteur] reprise', e),
      );
    },
    onFailure: () =>
      useToast.getState().show('Impossible de lire l’épisode. Vérifie ta connexion.', {
        variant: 'danger',
      }),
  });
  void AsyncStorage.getItem(PROGRESS_KEY)
    .then((raw) => {
      const { progress, setProgress } = usePlayer.getState();
      setProgress({ ...parseProgress(raw), ...progress });
    })
    .catch((e: unknown) => console.warn('[lecteur] reprise relue', e));
  return () => listener.remove();
}
