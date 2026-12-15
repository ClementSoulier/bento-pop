import { router, type Href } from 'expo-router';

/**
 * La recherche d'une case, vue du composer. Dans l'app, une feuille le couvre : on
 * l'ouvre, et rien d'autre ne se passe dessous. Dans un navigateur d'ordinateur,
 * `case-search.web.ts` la pose à côté du bento, qui reste vivant (chantier 51, D13).
 */
export type CaseSearch = {
  /** La recherche tient à côté du composer, qu'on voit et qu'on touche encore. */
  beside: boolean;
  /** La case que cherche le panneau ouvert à côté du composer. */
  openKey: string | null;
  /** Ouvre la recherche sur cette case, ou l'y fait passer si elle est déjà ouverte. */
  openCase: (key: string) => void;
  /** Quitte le composer pour une page : le panneau ouvert ne reste pas dessous. */
  leaveFor: (href: Href) => void;
};

const SHEET: CaseSearch = {
  beside: false,
  openKey: null,
  openCase: (key) => router.push({ pathname: '/search-modal', params: { category: key } }),
  leaveFor: (href) => router.push(href),
};

export function useCaseSearch(): CaseSearch {
  return SHEET;
}
