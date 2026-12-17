import type { IconName } from '@/design/icons';
import { quizShelf, quizThemeIcon, type QuizTint } from '@/lib/quiz';

/** Le rayon d'une question, prêt à dessiner : son nom, son icône, sa couleur. */
export function shelfOf(key: string | null): {
  label: string;
  icon: IconName;
  tint: QuizTint | null;
} {
  return { ...quizShelf(key), icon: quizThemeIcon(key ?? '') };
}
