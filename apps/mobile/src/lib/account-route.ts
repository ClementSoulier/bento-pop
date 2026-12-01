/**
 * Un compte jamais deux fois dans l'historique (D4 du retour de recette de la
 * 2.0.0, 1er décembre 2026, choisi par Clément) : rouvrir la page d'un compte
 * déjà ouverte plus bas y revient, au lieu d'en empiler une copie. Les
 * allers-retours entre comptes (ses mêmes goûts, ses abonnés, l'auteur d'un
 * commentaire) ne font donc plus grandir l'historique sans fin : il ne dépasse
 * plus le nombre de comptes vus.
 *
 * Ici, ce que la navigation décide sans écran, testé sous `node:test`.
 */

/** Les routes de la page d'un compte : `/u/<pseudo>` et `/u/<pseudo>/<slug>`. */
export const ACCOUNT_ROUTES: ReadonlySet<string> = new Set(['u/[pseudo]', 'u/[pseudo]/[slug]']);

/** Ce que la règle lit de l'état de navigation : des routes nommées, leurs paramètres, leur état. */
export type NavigationTree = {
  index?: number;
  routes: readonly { name: string; params?: object; state?: NavigationTree }[];
};

function pseudoOf(params: object | undefined): string | null {
  const pseudo = (params as { pseudo?: unknown } | undefined)?.pseudo;
  return typeof pseudo === 'string' ? pseudo.trim().toLowerCase() : null;
}

/**
 * Combien d'écrans fermer pour revenir à la page de ce compte, déjà ouverte :
 * `0` quand elle est à l'écran, `null` quand elle n'est pas dans l'historique,
 * et qu'il faut l'ouvrir.
 *
 * La pile de l'app est cherchée en suivant la route montrée, à toute
 * profondeur : l'état racine d'expo-router l'enveloppe dans une route `__root`
 * (cf. `originTab`). Le pseudo se compare sans casse, comme les liens.
 */
export function accountRouteDepth(tree: NavigationTree | undefined, pseudo: string): number | null {
  if (!tree || tree.routes.length === 0) return null;
  const wanted = pseudo.trim().toLowerCase();
  const top = Math.min(tree.index ?? tree.routes.length - 1, tree.routes.length - 1);
  for (let i = top; i >= 0; i -= 1) {
    const route = tree.routes[i];
    if (route && ACCOUNT_ROUTES.has(route.name) && pseudoOf(route.params) === wanted) {
      return top - i;
    }
  }
  return accountRouteDepth(tree.routes[top]?.state, pseudo);
}
