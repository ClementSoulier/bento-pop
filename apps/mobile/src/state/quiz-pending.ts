import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * La réponse touchée que la base n'a pas encore corrigée, chantier 58 (D13) : gardée
 * sur le téléphone, elle repart au retour du réseau, même si l'app a été fermée
 * entre-temps. Une seule à la fois : sans verdict, il n'y a pas de question suivante.
 */
export type QuizPending = { run: string; question: string; answer: string };

type QuizPendingState = {
  pending: QuizPending | null;
  keep: (pending: QuizPending) => void;
  /** Partie, ou plus rien à en faire. */
  drop: () => void;
};

export const useQuizPending = create<QuizPendingState>()(
  persist(
    (set) => ({
      pending: null,
      keep: (pending) => set({ pending }),
      drop: () => set({ pending: null }),
    }),
    {
      name: 'bento-pop-quiz-reponse',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ pending: s.pending }),
    },
  ),
);

/** Ce qui attendait, une fois relu du téléphone. */
export async function pendingAnswer(): Promise<QuizPending | null> {
  if (!useQuizPending.persist.hasHydrated()) await useQuizPending.persist.rehydrate();
  return useQuizPending.getState().pending;
}
