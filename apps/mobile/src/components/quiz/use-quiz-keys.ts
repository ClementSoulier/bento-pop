/**
 * Le clavier d'une partie (chantier 58, §4) : rien dans l'app, le navigateur a son
 * fichier, `use-quiz-keys.web.ts`.
 */
export type QuizKeys = {
  /** Rien n'écoute sous une feuille ouverte. */
  active: boolean;
  onAnswer: (index: number) => void;
  onNext: () => void;
};

export function useQuizKeys(_keys: QuizKeys): void {}

/** Ce que l'écran dit du clavier, ou rien. */
export const QUIZ_KEYS_HINT: string | null = null;
