import { create } from 'zustand';
import {
  SAVE_EVERY_MS,
  clampPosition,
  hasStalled,
  nextSpeed,
  resumePosition,
  skipTarget,
  withProgress,
  type PlayableEpisode,
  type ProgressMap,
} from '@/lib/player-rules';

/** Ce que dit le lecteur natif, ramené à ce dont le magasin a besoin. */
export type EngineStatus = {
  position: number;
  /** 0 tant qu'elle n'est pas connue. */
  duration: number;
  playing: boolean;
  /** Il veut jouer et attend des données. */
  waiting: boolean;
  /** Le fichier est ouvert, prêt à jouer et à sauter. */
  loaded: boolean;
  finished: boolean;
  speed: number;
  error: string | null;
};

/** Ce que sait faire le lecteur natif (`player-runtime.ts`), seul à toucher `expo-audio`. */
export type PlayerEngine = {
  /** Charge l'épisode, en pause, et prend l'écran verrouillé. */
  load: (episode: PlayableEpisode) => void;
  play: (speed: number) => void;
  pause: () => void;
  seekTo: (seconds: number) => Promise<void>;
  setSpeed: (speed: number) => void;
  /** Rend le son et l'écran verrouillé (la croix). */
  unload: () => void;
  read: () => EngineStatus | null;
};

export type PlayerDeps = {
  engine: PlayerEngine;
  now: () => number;
  /** Rappelle `fn` toutes les `ms`, jusqu'à l'arrêt rendu. */
  every: (ms: number, fn: () => void) => () => void;
  saveProgress: (map: ProgressMap) => void;
  /** Impossible de lire : fichier refusé, réseau coupé, attente trop longue (D35). */
  onFailure: () => void;
};

type PlayerState = {
  /** L'épisode chargé, jusqu'à la croix (D23). */
  episode: PlayableEpisode | null;
  /** Ce qu'on veut : jouer, ou non. Le bouton montre cela, même pendant l'attente. */
  playing: boolean;
  /** On veut jouer, rien ne sort encore. */
  waiting: boolean;
  position: number;
  duration: number;
  speed: number;
  progress: ProgressMap;
  /** Joue cet épisode, à sa reprise, ou à `at`. */
  start: (episode: PlayableEpisode, at?: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  seekTo: (seconds: number) => void;
  skip: (seconds: number) => void;
  cycleSpeed: () => void;
  /** La croix : arrête, range la reprise, rend l'écran verrouillé. */
  close: () => void;
  /** Le lecteur natif a parlé. */
  onStatus: (status: EngineStatus) => void;
  /** Relit le lecteur natif : un saut fait en pause sur l'écran verrouillé ne s'annonce pas. */
  refresh: () => void;
  /** Range la reprise, quand l'app s'en va. */
  save: () => void;
  setProgress: (map: ProgressMap) => void;
};

/**
 * Après un ordre de l'app, le lecteur natif rend encore un état d'avant : il
 * n'a pas à contredire le bouton qu'on vient de toucher.
 */
const COMMAND_GRACE_MS = 700;

const TICK_MS = 1000;

const CLOSED = {
  episode: null,
  playing: false,
  waiting: false,
  position: 0,
  duration: 0,
} as const;

let deps: PlayerDeps | null = null;

/** La position à reprendre, le temps que le fichier s'ouvre : on ne saute qu'une fois prêt. */
let pendingSeek: number | null = null;
/** Un saut en cours : les positions d'avant ne ramènent pas la barre en arrière. */
let seeking = 0;
/** Change à chaque chargement : le saut d'un épisode précédent ne compte plus. */
let generation = 0;
/** Le fichier est à rouvrir avant de rejouer : il a échoué. */
let needsReload = false;
let lastAdvanceAt = 0;
let lastSavedAt = 0;
let graceUntil = 0;
let stopTicking: (() => void) | null = null;

/** Branche le lecteur natif ; remet tout à zéro, pour les tests. */
export function configurePlayer(next: PlayerDeps | null): void {
  stopTicking?.();
  stopTicking = null;
  deps = next;
  pendingSeek = null;
  seeking = 0;
  generation = 0;
  needsReload = false;
  lastAdvanceAt = 0;
  lastSavedAt = 0;
  graceUntil = 0;
  usePlayer.setState({ ...CLOSED, speed: 1, progress: {} });
}

/**
 * Le lecteur de podcasts de l'app (chantier 37, D6) : un seul, pour l'écran de
 * l'épisode, le mini-lecteur et les cartes. L'app dit ce qu'elle veut
 * (`playing`) ; le lecteur natif dit ce qu'il fait, et l'emporte quand l'ordre
 * vient d'ailleurs : écran verrouillé, casque débranché, appel.
 */
export const usePlayer = create<PlayerState>((set, get) => {
  const command = () => {
    graceUntil = (deps?.now() ?? 0) + COMMAND_GRACE_MS;
  };

  const tick = () => {
    get().refresh();
    const state = get();
    if (!deps || !state.playing) return;
    if (hasStalled(lastAdvanceAt, deps.now())) fail();
  };

  const watch = () => {
    if (!deps || stopTicking) return;
    stopTicking = deps.every(TICK_MS, tick);
  };

  const unwatch = () => {
    stopTicking?.();
    stopTicking = null;
  };

  const save = () => {
    const { episode, position, duration, progress } = get();
    if (!deps || !episode) return;
    lastSavedAt = deps.now();
    const next = withProgress(progress, episode.id, { position, duration, at: lastSavedAt });
    set({ progress: next });
    deps.saveProgress(next);
  };

  const load = (episode: PlayableEpisode, position: number) => {
    if (!deps) return;
    generation += 1;
    seeking = 0;
    needsReload = false;
    pendingSeek = position;
    lastAdvanceAt = deps.now();
    lastSavedAt = deps.now();
    command();
    deps.engine.load(episode);
    watch();
  };

  const stop = () => {
    unwatch();
    set({ playing: false, waiting: false });
    save();
  };

  const fail = () => {
    if (!deps) return;
    needsReload = true;
    command();
    deps.engine.pause();
    stop();
    deps.onFailure();
  };

  const seek = (seconds: number) => {
    if (!deps) return;
    const at = generation;
    seeking += 1;
    lastAdvanceAt = deps.now();
    void deps.engine
      .seekTo(seconds)
      .catch(() => {})
      .then(() => {
        if (at === generation) seeking = Math.max(0, seeking - 1);
      });
  };

  return {
    ...CLOSED,
    speed: 1,
    progress: {},

    start: (episode, at) => {
      if (!deps) return;
      const current = get();
      if (current.episode?.id === episode.id) {
        if (at !== undefined) get().seekTo(at);
        get().play();
        return;
      }
      if (current.episode) save();
      const duration = episode.durationSeconds ?? 0;
      const position = clampPosition(at ?? resumePosition(get().progress[episode.id]), duration);
      set({ episode, playing: true, waiting: true, position, duration });
      load(episode, position);
    },

    play: () => {
      const { episode, position, speed } = get();
      if (!deps || !episode) return;
      set({ playing: true, waiting: true });
      if (needsReload) {
        load(episode, position);
        return;
      }
      lastAdvanceAt = deps.now();
      command();
      watch();
      // Pas encore ouvert : il partira tout seul, à sa reprise.
      if (pendingSeek === null) deps.engine.play(speed);
    },

    pause: () => {
      if (!deps || !get().episode) return;
      command();
      deps.engine.pause();
      stop();
    },

    toggle: () => (get().playing ? get().pause() : get().play()),

    seekTo: (seconds) => {
      const { episode, duration } = get();
      if (!deps || !episode) return;
      const position = clampPosition(seconds, duration);
      set({ position });
      if (needsReload) return;
      if (pendingSeek !== null) pendingSeek = position;
      else seek(position);
    },

    skip: (seconds) => {
      const { position, duration } = get();
      get().seekTo(skipTarget(position, seconds, duration));
    },

    cycleSpeed: () => {
      const speed = nextSpeed(get().speed);
      set({ speed });
      if (get().episode && !needsReload) deps?.engine.setSpeed(speed);
    },

    close: () => {
      if (!deps || !get().episode) return;
      stop();
      generation += 1;
      pendingSeek = null;
      seeking = 0;
      needsReload = false;
      deps.engine.unload();
      set(CLOSED);
    },

    onStatus: (status) => {
      const state = get();
      if (!deps || !state.episode || needsReload) return;
      if (status.error) {
        fail();
        return;
      }
      const duration = status.duration > 0 ? status.duration : state.duration;

      if (pendingSeek !== null) {
        // Un état de l'épisode d'avant, encore dans la file, ne vaut pas ouverture.
        if (!status.loaded || !deps.engine.read()?.loaded) return;
        const target = pendingSeek;
        pendingSeek = null;
        set({ duration });
        if (target > 0) seek(target);
        command();
        if (state.playing) deps.engine.play(state.speed);
        return;
      }

      if (status.finished) {
        // Écouté : la reprise s'efface (D12), et « Lire » repart du début.
        set({ position: duration, duration });
        command();
        deps.engine.pause();
        stop();
        seek(0);
        set({ position: 0 });
        return;
      }

      const now = deps.now();
      const position = seeking > 0 ? state.position : clampPosition(status.position, duration);
      if (status.playing && Math.abs(position - state.position) > 0.01) lastAdvanceAt = now;

      if (now < graceUntil) {
        set({ position, duration, waiting: state.playing && !status.playing });
        return;
      }
      if (status.playing) {
        if (!state.playing) {
          // Repris d'ailleurs : écran verrouillé, casque, fin d'un appel.
          lastAdvanceAt = now;
          watch();
        }
        set({ position, duration, playing: true, waiting: false });
        // iOS reprend à 1× après un appel : la vitesse choisie revient.
        if (Math.abs(status.speed - state.speed) > 0.01) deps.engine.setSpeed(state.speed);
        if (now - lastSavedAt >= SAVE_EVERY_MS) save();
        return;
      }
      if (status.waiting) {
        set({ position, duration, waiting: state.playing });
        return;
      }
      // En pause d'ailleurs.
      set({ position, duration });
      if (state.playing) stop();
    },

    refresh: () => {
      const status = deps?.engine.read();
      if (status) get().onStatus(status);
    },

    save: () => {
      if (get().episode) save();
    },

    setProgress: (progress) => set({ progress }),
  };
});
