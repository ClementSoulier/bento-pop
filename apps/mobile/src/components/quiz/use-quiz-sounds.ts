import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from 'expo-router';
import {
  lightFeedback,
  openFeedback,
  selectionFeedback,
  softFeedback,
  successFeedback,
} from '@/lib/haptics';
import type { QuizGame } from '@/lib/quiz-game';
import {
  closeQuizSounds,
  openQuizSounds,
  playQuizSound,
  prepareQuizSounds,
} from '@/lib/quiz-sound-player';
import {
  nextMoment,
  quizFeel,
  soundsAhead,
  type QuizFeel,
  type QuizMoment,
  type QuizSound,
} from '@/lib/quiz-sounds';
import { useQuizSound } from '@/state/quiz-sound';

const FEEL: Record<QuizFeel, () => void> = {
  tap: selectionFeedback,
  light: lightFeedback,
  soft: softFeedback,
  medium: openFeedback,
  success: successFeedback,
};

/** Un son et sa vibration : « Sons du quiz » ne coupe que le premier (D22). */
export function ringQuizSound(sound: QuizSound): void {
  FEEL[quizFeel(sound)]();
  if (useQuizSound.getState().on) playQuizSound(sound);
}

/** Les parties devant : l'étape suivante arrive avant que la finie soit partie. */
let screens = 0;

/**
 * Les sons et les vibrations d'une partie, chantier 58 (§3.5) : ils suivent l'écran,
 * sans rien décider, et se taisent dès qu'une autre page passe devant. `game` est nul
 * tant que la partie n'est pas là. Rend le toucher d'une réponse, qui part au doigt,
 * sans attendre le rendu (D12).
 */
export function useQuizSounds(game: QuizGame | null): { touch: () => void } {
  const on = useQuizSound((s) => s.on);
  const front = useIsFocused();
  const inFront = useRef(front);
  inFront.current = front;
  const moment = useRef<QuizMoment | null>(null);

  useEffect(() => {
    if (!on || !front) return;
    screens += 1;
    openQuizSounds(soundsAhead(moment.current));
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'background') closeQuizSounds({ now: true });
      else if (next === 'active') openQuizSounds(soundsAhead(moment.current));
    });
    return () => {
      listener.remove();
      screens -= 1;
      if (screens === 0) closeQuizSounds({ now: false });
    };
  }, [on, front]);

  useEffect(() => {
    if (!game) {
      moment.current = null;
      return;
    }
    const next = nextMoment(moment.current, game);
    moment.current = next.moment;
    // Un bilan arrivé derrière une autre page, ou l'app quittée : il ne sonne pas.
    if (!inFront.current || AppState.currentState === 'background') return;
    if (next.sound) ringQuizSound(next.sound);
    if (useQuizSound.getState().on) prepareQuizSounds(soundsAhead(next.moment));
  }, [game]);

  return { touch: () => ringQuizSound('touche') };
}
