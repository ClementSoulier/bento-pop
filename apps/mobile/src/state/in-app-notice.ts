import { create } from 'zustand';

/** Une notification reçue app ouverte, que l'app montre elle-même (chantier 34, D6). */
export type InAppNoticeItem = {
  /** L'identifiant de la notification du système, qui reste dans son centre. */
  id: string;
  title: string;
  message: string;
  /** Ses données, lues par `pushTargetFromData` au toucher, jamais telles quelles. */
  data: unknown;
};

/**
 * La notification à l'écran, une à la fois : une nouvelle remplace celle qui
 * y est (D6). Posée par le gestionnaire des notifications reçues
 * (`push-runtime.ts`), montrée par `InAppNoticeHost` à la racine.
 */
type InAppNoticeState = {
  notice: InAppNoticeItem | null;
  /** Une route présentée en modale est devant, tenu à jour par l'hôte : qui navigue la ferme d'abord. */
  routeCovered: boolean;
  /**
   * Ce que la racine montre en haut ne se verrait pas : une route en modale est
   * devant, ou, sur iPhone, une page ouverte depuis elle.
   */
  rootCovered: boolean;
  show: (notice: InAppNoticeItem) => void;
  /** Retire celle-là seulement : une plus récente reste. */
  clear: (id: string) => void;
  setCovered: (covered: { routeCovered: boolean; rootCovered: boolean }) => void;
};

export const useInAppNotice = create<InAppNoticeState>((set) => ({
  notice: null,
  routeCovered: false,
  rootCovered: false,
  show: (notice) => set({ notice }),
  clear: (id) => set((s) => (s.notice?.id === id ? { notice: null } : s)),
  setCovered: (covered) => set(covered),
}));
