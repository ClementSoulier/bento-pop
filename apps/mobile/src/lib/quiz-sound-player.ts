import { Platform } from 'react-native';
import { expoAudio, soundDesk } from '@/lib/audio-runtime';
import { QUIZ_SOUND_FILES } from '@/lib/quiz-sound-files';
import { LONG_QUIZ_SOUNDS, stillRinging, type QuizSound } from '@/lib/quiz-sounds';

/**
 * Joue les sons du quiz sur le téléphone, chantier 58 ; `quiz-sound-player.web.ts`
 * fait de même dans un navigateur.
 *
 * Un lecteur par son, chargé d'avance et rembobiné après usage : cinq au plus, ceux
 * qui peuvent sonner ensuite. Rien ici ne lève : un son qui manque n'arrête pas le jeu.
 */

/** Passé ce délai, un son ne dit plus rien : il ne part pas. */
const LATE_MS = 300;
/** Un son long qu'un autre remplace s'efface, sans claquer. */
const FADE_STEP_MS = 30;
const FADE = [0.6, 0.3, 0.1];

type Player = {
  play: () => void;
  pause: () => void;
  seekTo: (seconds: number) => Promise<void>;
  readonly playing: boolean;
  volume: number;
  release: () => void;
};
/** `at` : l'heure du dernier départ, ou nul s'il est rembobiné, prêt à partir. */
type Voice = { player: Player; close: () => void; at: number | null };

const voices = new Map<QuizSound, Voice>();
/** Change quand on se tait : un son qui attendait son réglage ne part plus. */
let turn = 0;

function safely(run: () => void): void {
  try {
    run();
  } catch (e) {
    console.warn('[quiz] son', e);
  }
}

function ringing({ player, at }: Voice): boolean {
  return at !== null && stillRinging(Date.now() - at, player.playing);
}

function open(name: QuizSound): Omit<Voice, 'at'> | null {
  const api = expoAudio();
  if (!api) return null;
  const file = QUIZ_SOUND_FILES[name];
  if (Platform.OS === 'android') {
    // Une liste d'un seul son : un lecteur simple ouvre une séance média à lui, et le
    // bouton d'un casque l'y suivrait au lieu de relancer l'épisode en pause.
    const player = api.createAudioPlaylist({ sources: [file] });
    return { player, close: () => player.destroy() };
  }
  // Sans `keepAudioSessionActive`, iOS ferme la session à la fin de chaque son.
  const player = api.createAudioPlayer(file, { keepAudioSessionActive: true });
  return { player, close: () => player.remove() };
}

function load(name: QuizSound): Voice | null {
  const opened = open(name);
  if (!opened) return null;
  const voice: Voice = { ...opened, at: null };
  voices.set(name, voice);
  return voice;
}

function shut({ player, close }: Voice): void {
  safely(() => {
    player.pause();
    close();
    player.release();
  });
}

function drop(name: QuizSound): void {
  const voice = voices.get(name);
  if (!voice) return;
  voices.delete(name);
  shut(voice);
}

function fade(name: QuizSound): void {
  const voice = voices.get(name);
  if (!voice) return;
  if (!ringing(voice)) {
    drop(name);
    return;
  }
  voices.delete(name);
  FADE.forEach((volume, index) =>
    setTimeout(() => safely(() => (voice.player.volume = volume)), index * FADE_STEP_MS),
  );
  setTimeout(() => shut(voice), FADE.length * FADE_STEP_MS);
}

function start(name: QuizSound): void {
  for (const long of LONG_QUIZ_SOUNDS) if (long !== name && voices.has(long)) fade(long);
  const voice = voices.get(name) ?? load(name);
  if (!voice) return;
  const { player } = voice;
  const fresh = voice.at === null;
  voice.at = Date.now();
  if (fresh) {
    player.play();
    return;
  }
  // Rejoué avant d'avoir été rembobiné.
  player.pause();
  void player.seekTo(0).then(() => safely(() => player.play()));
}

/** Charge d'avance ceux qui peuvent sonner, rembobine, et rend les autres. */
export function prepareQuizSounds(names: readonly QuizSound[]): void {
  safely(() => {
    for (const [name, voice] of [...voices]) {
      if (ringing(voice)) continue;
      if (!names.includes(name)) {
        drop(name);
      } else if (voice.at !== null) {
        // Android repart seul d'un saut après la fin, s'il n'est pas d'abord en pause.
        voice.player.pause();
        void voice.player.seekTo(0);
        voice.at = null;
      }
    }
    for (const name of names) if (!voices.has(name)) load(name);
  });
}

/** Joue un son, si aucun podcast ne joue (D22) ; le téléphone le tait en mode silencieux. */
export function playQuizSound(name: QuizSound): void {
  if (soundDesk.ready('quiz')) {
    safely(() => start(name));
    return;
  }
  const asked = Date.now();
  const mine = turn;
  void soundDesk.lend().then((lent) => {
    if (lent && mine === turn && Date.now() - asked < LATE_MS) safely(() => start(name));
  });
}

/** Le quiz s'ouvre : le réglage du son et les premiers sons, prêts avant de sonner. */
export function openQuizSounds(names: readonly QuizSound[]): void {
  if (!expoAudio()) return;
  void soundDesk.lend();
  prepareQuizSounds(names);
}

/**
 * Le quiz se ferme, en fondu, ou l'app s'en va, tout de suite : iOS reprendrait au
 * retour un son coupé en chemin. Le réglage revient aux podcasts.
 */
export function closeQuizSounds({ now }: { now: boolean }): void {
  turn += 1;
  for (const name of [...voices.keys()]) safely(() => (now ? drop(name) : fade(name)));
  void soundDesk.giveBack();
}
