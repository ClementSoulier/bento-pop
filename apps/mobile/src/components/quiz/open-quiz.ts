import { router } from 'expo-router';
import type { QuizHeat } from '@/lib/quiz';

/** Lancer une partie, chantier 58 : tous les boutons « Jouer » passent par ici. */

/** Le quiz du jour : neuf, à reprendre, ou sa fin quand on l'a déjà fait. */
export function playDailyQuiz(): void {
  router.push('/quiz/play');
}

/** Une étape d'un thème, à un piment donné. */
export function playQuizStep(theme: string, level: QuizHeat, step: number): void {
  router.push({
    pathname: '/quiz/play',
    params: { theme, level: String(level), step: String(step) },
  });
}

/** Les réponses d'une partie. */
export function reviewQuizRun(run: string): void {
  router.push({ pathname: '/quiz/review/[run]', params: { run } });
}
