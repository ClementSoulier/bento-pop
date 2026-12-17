import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QuizHeat } from '@/lib/quiz';

/**
 * Le piment choisi, thème par thème et le dernier de tous, chantier 58 (§4) : on
 * retrouve celui qu'on a laissé, même sans y avoir joué. Retenu sur le téléphone.
 */
type QuizHeatState = {
  byTheme: Record<string, QuizHeat>;
  last: QuizHeat | null;
  choose: (theme: string, heat: QuizHeat) => void;
};

export const useQuizHeat = create<QuizHeatState>()(
  persist(
    (set) => ({
      byTheme: {},
      last: null,
      choose: (theme, heat) =>
        set((s) => ({ byTheme: { ...s.byTheme, [theme]: heat }, last: heat })),
    }),
    {
      name: 'bento-pop-quiz-piment',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ byTheme: s.byTheme, last: s.last }),
    },
  ),
);
