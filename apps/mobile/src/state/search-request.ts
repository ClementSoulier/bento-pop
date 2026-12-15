import { create } from 'zustand';

/**
 * La recherche que Trouver fait en s'ouvrant : « Dans 9 autres bentos », sur la
 * fiche d'une case (chantier 53). Elle ne passe pas par l'adresse : dans un
 * navigateur elle y restait, et la même ligne touchée une deuxième fois ne
 * relançait rien.
 */
type SearchRequestState = {
  pending: string | null;
  request: (query: string) => void;
  /** Rend la recherche et l'oublie : elle ne se fait qu'une fois. */
  take: () => string | null;
};

export const useSearchRequest = create<SearchRequestState>((set, get) => ({
  pending: null,
  request: (query) => set({ pending: query }),
  take: () => {
    const { pending } = get();
    if (pending !== null) set({ pending: null });
    return pending;
  },
}));
