/**
 * Le compte de qui regarde, pour l'écarter des listes qui parlent des autres.
 *
 * Retour de recette de la 2.0.0, le 1er décembre 2026 : sur l'onglet
 * « Trouver », chercher « Angers » rangeait `@keremasan` parmi les autres,
 * dans « Dans les bentos », sous les yeux de `@keremasan` lui-même. De même,
 * « Ils ont les mêmes goûts » sur la page d'un autre bento comptait le bento de
 * qui regarde. Ces listes répondent à « qui d'autre ? » : on n'y figure pas.
 *
 * Le filtre vit dans l'app, comme celui des bloqués, et non dans les fonctions
 * SQL : `bento_matches` se lit sans session, la même réponse pour tous, et
 * `search_bentos` rend déjà le compte de chaque ligne. Ce n'est pas une
 * protection, seulement ce que l'écran montre : rien à contourner.
 *
 * Pur, sans stockage ni client : `useViewerAccount` (`src/state/session.ts`)
 * fournit le compte de la session.
 */

/** Le compte connecté : son identifiant, et son pseudo une fois le profil créé. */
export type ViewerAccount = { userId: string | null; pseudo: string | null };

/** Personne : sans session, aucune liste ne perd de ligne. */
export const NO_VIEWER: ViewerAccount = { userId: null, pseudo: null };

/**
 * Vrai si ce compte est celui de qui regarde. Par l'identifiant quand les deux
 * côtés l'ont : un pseudo repris par un autre compte après un changement ne
 * doit écarter personne. Par le pseudo, sans casse, pour une ligne qui n'a pas
 * le sien, comme les réponses d'avant le chantier 21.
 */
export function isViewerAccount(
  viewer: ViewerAccount,
  who: { userId?: string | null; pseudo: string },
): boolean {
  if (viewer.userId && who.userId) return viewer.userId === who.userId;
  if (!viewer.pseudo) return false;
  return viewer.pseudo.toLowerCase() === who.pseudo.toLowerCase();
}
