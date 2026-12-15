/**
 * Les étages de la navigation sur iPhone : une feuille seule dans sa route (les
 * commentaires, la recherche d'une case…) et les pages ouvertes depuis elle.
 *
 * Aucun import de `react-native` : les tests lisent ce module.
 */

/**
 * Coupe une pile à sa première feuille. `level` va jusqu'à elle, comprise ;
 * `nested` part d'elle : la feuille, puis tout ce qui s'est ouvert par-dessus.
 * Sans feuille, tout tient dans `level`.
 *
 * Le premier écran ne compte pas : la pile n'a rien sous lui, une feuille y est
 * une page comme une autre, et c'est elle qui ouvre l'étage du dessus.
 */
export function splitAtSheet<Route>(
  routes: readonly Route[],
  isSheet: (route: Route) => boolean,
): { level: Route[]; nested: Route[] } {
  const sheet = routes.findIndex((route, index) => index > 0 && isSheet(route));
  if (sheet === -1) return { level: [...routes], nested: [] };
  return { level: routes.slice(0, sheet + 1), nested: routes.slice(sheet) };
}

/**
 * L'étage de la dernière page ouverte : combien de feuilles sont sous elle. `0`,
 * la racine, où vivent les onglets ; `1`, un compte ouvert depuis les
 * commentaires. Une feuille devant ne compte pas : c'est la page qu'on retrouvera
 * en la fermant. Comme dans `splitAtSheet`, le premier écran est toujours une page.
 */
export function pageLevel<Route>(
  routes: readonly Route[],
  isSheet: (route: Route) => boolean,
): number {
  let sheets = 0;
  let level = 0;
  routes.forEach((route, index) => {
    if (index > 0 && isSheet(route)) sheets += 1;
    else level = sheets;
  });
  return level;
}
