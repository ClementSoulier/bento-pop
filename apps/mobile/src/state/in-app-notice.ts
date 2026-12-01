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
  /** Une route présentée en modale est devant la racine, tenu à jour par l'hôte. */
  routeCovered: boolean;
  show: (notice: InAppNoticeItem) => void;
  /** Retire celle-là seulement : une plus récente reste. */
  clear: (id: string) => void;
  setRouteCovered: (covered: boolean) => void;
};

export const useInAppNotice = create<InAppNoticeState>((set) => ({
  notice: null,
  routeCovered: false,
  show: (notice) => set({ notice }),
  clear: (id) => set((s) => (s.notice?.id === id ? { notice: null } : s)),
  setRouteCovered: (routeCovered) => set({ routeCovered }),
}));
