import { create } from 'zustand';

/**
 * Les questions signalées depuis l'ouverture de l'app, chantier 58 (D14) : leur lien
 * devient « Merci, on regarde », dans la partie comme dans les réponses.
 */
export const useQuizReported = create<{
  ids: ReadonlySet<string>;
  add: (question: string) => void;
}>()((set) => ({
  ids: new Set(),
  add: (question) => set((s) => ({ ids: new Set(s.ids).add(question) })),
}));
