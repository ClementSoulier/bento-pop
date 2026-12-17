import depart from '../../assets/sounds/quiz/depart.m4a';
import fini from '../../assets/sounds/quiz/fini.m4a';
import juste1 from '../../assets/sounds/quiz/juste-1.m4a';
import juste2 from '../../assets/sounds/quiz/juste-2.m4a';
import juste3 from '../../assets/sounds/quiz/juste-3.m4a';
import juste4 from '../../assets/sounds/quiz/juste-4.m4a';
import juste5 from '../../assets/sounds/quiz/juste-5.m4a';
import juste6 from '../../assets/sounds/quiz/juste-6.m4a';
import juste7 from '../../assets/sounds/quiz/juste-7.m4a';
import juste8 from '../../assets/sounds/quiz/juste-8.m4a';
import rate from '../../assets/sounds/quiz/rate.m4a';
import rattrape from '../../assets/sounds/quiz/rattrape.m4a';
import sansfaute from '../../assets/sounds/quiz/sansfaute.m4a';
import suivante from '../../assets/sounds/quiz/suivante.m4a';
import touche from '../../assets/sounds/quiz/touche.m4a';
import type { QuizSound } from '@/lib/quiz-sounds';

/** Les fichiers des sons du quiz, embarqués dans l'app. Composés pour elle. */
export const QUIZ_SOUND_FILES: Record<QuizSound, number> = {
  touche,
  depart,
  'juste-1': juste1,
  'juste-2': juste2,
  'juste-3': juste3,
  'juste-4': juste4,
  'juste-5': juste5,
  'juste-6': juste6,
  'juste-7': juste7,
  'juste-8': juste8,
  rate,
  suivante,
  rattrape,
  fini,
  sansfaute,
};
