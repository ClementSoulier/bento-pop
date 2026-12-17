import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** « Sons du quiz », chantier 58 (D22) : allumés au départ, réglés sur cet appareil. */
type QuizSoundState = {
  on: boolean;
  setOn: (on: boolean) => void;
};

export const useQuizSound = create<QuizSoundState>()(
  persist(
    (set) => ({
      on: true,
      setOn: (on) => set({ on }),
    }),
    {
      name: 'bento-pop-quiz-sons',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ on: s.on }),
    },
  ),
);
