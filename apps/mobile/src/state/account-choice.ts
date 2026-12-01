import { create } from 'zustand';

/**
 * Le bento à montrer sur la page d'un compte déjà ouverte plus bas, que la
 * navigation y ramène au lieu d'en empiler une copie (D4 du retour de recette
 * de la 2.0.0) : le tap d'un bento des mêmes goûts, par exemple. La page le
 * prend en revenant à l'écran, et l'affiche sur place, comme un tap de sa
 * bande (D1).
 *
 * `slug: null` désigne le bento principal.
 */
export type AccountChoice = { pseudo: string; slug: string | null };

type AccountChoiceState = {
  pending: AccountChoice | null;
  request: (choice: AccountChoice) => void;
  /** Rend le choix qui vise ce compte et l'oublie ; `null` s'il en vise un autre. */
  take: (pseudo: string) => AccountChoice | null;
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const useAccountChoice = create<AccountChoiceState>((set, get) => ({
  pending: null,
  request: (choice) => set({ pending: choice }),
  take: (pseudo) => {
    const { pending } = get();
    if (!pending || !same(pending.pseudo, pseudo)) return null;
    set({ pending: null });
    return pending;
  },
}));
