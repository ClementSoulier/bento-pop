import { create } from 'zustand';

/**
 * La feuille du tampon d'invité, une pour toute l'app (chantier 35, D8) :
 * n'importe quelle surface l'ouvre, `GuestStampHost` la montre. `pseudo`
 * reste posé à la fermeture, pour que la feuille redescende avec son contenu.
 */
type GuestSheetState = {
  visible: boolean;
  pseudo: string | null;
  composedByTeam: boolean;
  open: (pseudo: string, composedByTeam: boolean) => void;
  close: () => void;
};

export const useGuestSheet = create<GuestSheetState>((set) => ({
  visible: false,
  pseudo: null,
  composedByTeam: false,
  open: (pseudo, composedByTeam) =>
    set({ visible: true, pseudo: pseudo.replace(/^@/, ''), composedByTeam }),
  close: () => set({ visible: false }),
}));
