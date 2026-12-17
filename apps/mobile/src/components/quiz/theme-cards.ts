import type { QuizThemeCardItem } from '@/design';
import { quizThemeIcon, themeProgress, type QuizTheme } from '@/lib/quiz';

/** Les thèmes de la base, en cartes du design. */
export function themeCards(themes: readonly QuizTheme[]): QuizThemeCardItem[] {
  return themes.map((theme) => ({
    key: theme.key,
    label: theme.label,
    icon: quizThemeIcon(theme.key),
    tint: theme.tint,
    progress: themeProgress(theme),
    done: theme.done,
    steps: theme.steps,
    fresh: theme.fresh,
  }));
}
