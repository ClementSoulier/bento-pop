import { useEffect, useRef } from 'react';
import type { QuizKeys } from './use-quiz-keys';

export type { QuizKeys };

/**
 * Dans un navigateur, les touches 1 à 4 répondent et Entrée continue. Les touches se
 * lisent à leur place, pas à leur signe : sur un clavier français, le chiffre du haut
 * demande la touche Majuscule.
 */
export function useQuizKeys(keys: QuizKeys): void {
  const latest = useRef(keys);
  latest.current = keys;
  useEffect(() => {
    if (!keys.active) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('input, textarea, [contenteditable="true"]')) return;
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)?.[1];
      if (digit) {
        event.preventDefault();
        latest.current.onAnswer(Number(digit) - 1);
        return;
      }
      // Un bouton qui a le clavier répond lui-même à Entrée.
      if (event.key === 'Enter' && !target?.closest('button, a, [role="button"], [role="link"]')) {
        event.preventDefault();
        latest.current.onNext();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [keys.active]);
}

export const QUIZ_KEYS_HINT: string | null =
  'Au clavier : 1 à 4 pour répondre, Entrée pour continuer.';
