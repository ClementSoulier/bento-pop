import { nextStep, type QuizGame, type QuizRun } from '@/lib/quiz-game';

/**
 * Les sons du quiz, chantier 58 (§3.5 de `docs/UX-58-LES-QUIZ.md`) : lequel pour quel
 * moment, et la vibration qui part avec. « Le comptoir », composé pour l'app. Pur,
 * testé sous `node:test` ; `quiz-sound-player.ts` les joue.
 */

/** Les marches : chaque bonne réponse d'affilée part plus haut, la huitième se répète. */
const TOP_STEP = 8;
type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
type BoxDay = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type QuizSound =
  | 'touche'
  | 'depart'
  | `juste-${Step}`
  | 'rate'
  | 'suivante'
  | 'rattrape'
  | 'fini'
  | 'sansfaute'
  /** La bouchée du jour tombe dans sa case ; la septième remplit la boîte (chantier 59). */
  | `serie-${BoxDay}`
  | 'capsule';

/** Les retours de `haptics.ts`, du plus léger au plus marqué. */
export type QuizFeel = 'tap' | 'light' | 'soft' | 'medium' | 'success';

/** Chaque son a sa vibration : rien ne passe par le son seul (D22). */
export function quizFeel(sound: QuizSound): QuizFeel {
  switch (sound) {
    case 'touche':
    case 'suivante':
      return 'tap';
    case 'depart':
    case 'rattrape':
      return 'light';
    // Douce : se tromper ne punit pas.
    case 'rate':
      return 'soft';
    case 'fini':
    case 'serie-1':
    case 'serie-2':
    case 'serie-3':
    case 'serie-4':
    case 'serie-5':
    case 'serie-6':
      return 'medium';
    default:
      return 'success';
  }
}

/** Les sons qui durent : le suivant les fait taire, au lieu de se poser dessus. */
export const LONG_QUIZ_SOUNDS: readonly QuizSound[] = [
  'depart',
  'rattrape',
  'fini',
  'sansfaute',
  'capsule',
];

/** La note de la bouchée du jour : une de plus à chaque case, la boîte pleine à la septième. */
export function streakSound(days: number): QuizSound {
  return `serie-${(((Math.max(days, 1) - 1) % 7) + 1) as BoxDay}`;
}

/** Où en est la partie à l'oreille : `streak`, les bonnes réponses d'affilée. */
export type QuizMoment = { game: QuizGame; streak: number };

function rightSound(streak: number): QuizSound {
  return `juste-${Math.min(Math.max(streak, 1), TOP_STEP) as Step}`;
}

/** Une partie reprise retrouve sa marche : les justes d'affilée avant de l'avoir laissée. */
function openStreak(run: QuizRun): number {
  const answered = run.questions.filter((q) => q.right !== null);
  const lastWrong = answered.map((q) => q.right).lastIndexOf(false);
  return answered.length - 1 - lastWrong;
}

/** L'écran change : ce qui sonne, et où l'on en est ensuite. */
export function nextMoment(
  before: QuizMoment | null,
  game: QuizGame,
): { moment: QuizMoment; sound: QuizSound | null } {
  const from = before?.game.stage ?? null;
  const streak = before?.streak ?? openStreak(game.run);
  const same = { moment: { game, streak }, sound: null };
  if (from === game.stage) return same;
  switch (game.stage) {
    case 'verdict': {
      const now = game.verdict?.right ? streak + 1 : 0;
      return { moment: { game, streak: now }, sound: now > 0 ? rightSound(now) : 'rate' };
    }
    case 'question':
      return { ...same, sound: from === null ? 'depart' : 'suivante' };
    case 'again':
      return { ...same, sound: 'rattrape' };
    case 'done':
      // Une partie déjà finie qu'on rouvre ne se fête pas une seconde fois.
      if (from === null) return same;
      return { ...same, sound: game.run.questions.every((q) => q.right) ? 'sansfaute' : 'fini' };
  }
}

/** Le temps qu'un téléphone peut mettre à dire qu'un son parti joue. */
const START_MS = 500;

/**
 * Un son parti il y a `ms` sonne-t-il encore ? iOS répond d'abord « je ne joue pas » :
 * le croire, c'était couper le verdict au moment même où il partait.
 */
export function stillRinging(ms: number, playing: boolean): boolean {
  return playing || ms < START_MS;
}

/**
 * Ce qui peut sonner ensuite, à charger d'avance : un son qui part en retard ne dit
 * plus rien. `null`, la partie arrive.
 */
export function soundsAhead(moment: QuizMoment | null): QuizSound[] {
  if (!moment) return ['touche', 'depart'];
  const { game, streak } = moment;
  switch (game.stage) {
    case 'question':
      return ['touche', rightSound(streak + 1), 'rate', 'suivante'];
    case 'verdict': {
      const { sound } = nextMoment(moment, nextStep(game));
      return sound ? ['touche', sound] : ['touche'];
    }
    case 'again':
      return ['touche', 'suivante'];
    case 'done':
      return [];
  }
}
