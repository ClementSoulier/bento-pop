import { Asset } from 'expo-asset';
import { soundDesk } from '@/lib/audio-runtime';
import { QUIZ_SOUND_FILES } from '@/lib/quiz-sound-files';
import { LONG_QUIZ_SOUNDS, type QuizSound } from '@/lib/quiz-sounds';

/**
 * Les sons du quiz dans un navigateur, chantier 58 : le même contrat que
 * `quiz-sound-player.ts`, par la console de mixage de la page. Un élément audio par
 * son aurait besoin d'un toucher pour chacun sous Safari, et la bonne réponse sonne
 * après le réseau, pas au toucher.
 */

const LATE_MS = 300;
/** Le temps de s'effacer, en secondes. */
const FADE = 0.03;

type Ringing = { name: QuizSound; source: AudioBufferSourceNode; gain: GainNode };

let context: AudioContext | null = null;
const buffers = new Map<QuizSound, Promise<AudioBuffer | null>>();
let ringing: Ringing[] = [];
let turn = 0;

function desk(): AudioContext | null {
  if (!context && typeof AudioContext !== 'undefined') {
    context = new AudioContext({ latencyHint: 'interactive' });
  }
  return context;
}

function load(name: QuizSound, audio: AudioContext): Promise<AudioBuffer | null> {
  const known = buffers.get(name);
  if (known) return known;
  const loading = fetch(Asset.fromModule(QUIZ_SOUND_FILES[name]).uri)
    .then((reply) => {
      if (!reply.ok) throw new Error(String(reply.status));
      return reply.arrayBuffer();
    })
    .then((bytes) => audio.decodeAudioData(bytes))
    .catch((e: unknown) => {
      console.warn('[quiz] son', name, e);
      // Le prochain essai le redemandera.
      buffers.delete(name);
      return null;
    });
  buffers.set(name, loading);
  return loading;
}

function fade({ source, gain }: Ringing, audio: AudioContext): void {
  gain.gain.setTargetAtTime(0, audio.currentTime, FADE);
  source.stop(audio.currentTime + FADE * 5);
}

export function prepareQuizSounds(names: readonly QuizSound[]): void {
  const audio = desk();
  if (audio) for (const name of names) void load(name, audio);
}

export function playQuizSound(name: QuizSound): void {
  const audio = desk();
  if (!audio) return;
  const asked = performance.now();
  const mine = turn;
  // Muet tant que la page n'a pas été touchée : c'est le premier toucher qui l'ouvre.
  const awake = audio.state === 'running' ? Promise.resolve() : audio.resume();
  void Promise.all([soundDesk.lend(), load(name, audio), awake])
    .then(([lent, buffer]) => {
      if (!lent || !buffer || mine !== turn || performance.now() - asked > LATE_MS) return;
      for (const other of ringing) {
        if (other.name !== name && LONG_QUIZ_SOUNDS.includes(other.name)) fade(other, audio);
      }
      const source = audio.createBufferSource();
      const gain = audio.createGain();
      source.buffer = buffer;
      source.connect(gain).connect(audio.destination);
      const voice = { name, source, gain };
      ringing.push(voice);
      source.onended = () => {
        ringing = ringing.filter((other) => other !== voice);
      };
      source.start();
    })
    .catch((e: unknown) => console.warn('[quiz] son', name, e));
}

export function openQuizSounds(names: readonly QuizSound[]): void {
  void soundDesk.lend();
  prepareQuizSounds(names);
}

export function closeQuizSounds({ now }: { now: boolean }): void {
  turn += 1;
  const audio = context;
  if (audio) {
    for (const voice of ringing) {
      if (now) voice.source.stop();
      else fade(voice, audio);
    }
  }
  void soundDesk.giveBack();
}
