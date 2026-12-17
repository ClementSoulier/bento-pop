import type { TabKey } from '@/design/structure/tab-items';

/**
 * Les onglets et leurs routes : ce que la barre d'onglets décide sans écran,
 * testé sous `node:test`.
 */

/** Les routes de `app/(tabs)/`, par onglet du design (chantier 31). */
export const TAB_ROUTES = {
  table: 'table',
  trouver: 'search',
  quiz: 'quiz',
  compose: 'compose',
  notifs: 'notifications',
  collection: 'collection',
  profil: 'profile',
} as const satisfies Record<TabKey, string>;

/** L'adresse de chaque onglet, pour y revenir depuis un écran poussé. */
export const TAB_HREFS = {
  table: '/(tabs)/table',
  trouver: '/(tabs)/search',
  quiz: '/(tabs)/quiz',
  compose: '/(tabs)/compose',
  notifs: '/(tabs)/notifications',
  collection: '/(tabs)/collection',
  profil: '/(tabs)/profile',
} as const satisfies Record<TabKey, `/(tabs)/${string}`>;

/**
 * Les routes poussées qui portent la barre d'onglets elles-mêmes : la page d'un
 * compte (D22 du 33), l'article (D34 du 37), l'écran « Succès » (b10 du 42),
 * « Quoi de neuf ? » ouvert par la cloche (n04-25 du 43), l'album : une
 * série, une vignette, la collection d'un autre (lot 5 du 43), et Trouver ouvert
 * par la loupe (D17 du 58).
 */
const ROUTES_WITH_TAB_BAR: ReadonlySet<string> = new Set([
  'u',
  'article',
  'achievements',
  'whats-new',
  'album',
  'find',
]);

/**
 * La barre d'onglets est-elle au bas de l'écran, d'après le premier segment de
 * sa route : un onglet, ou une page qui la porte. Ce qui se pose en bas, un
 * toast, se pose alors au-dessus d'elle.
 */
export function showsTabBar(firstSegment: string | undefined): boolean {
  if (!firstSegment) return false;
  return firstSegment === '(tabs)' || ROUTES_WITH_TAB_BAR.has(firstSegment);
}

/** L'onglet d'une route de `app/(tabs)/`, `undefined` pour toute autre. */
export function tabOfRoute(name: string | undefined): TabKey | undefined {
  if (!name) return undefined;
  return (Object.keys(TAB_ROUTES) as TabKey[]).find((tab) => TAB_ROUTES[tab] === name);
}

/**
 * L'onglet qu'une page dit elle-même, d'après son premier segment : les pages des
 * quiz, et Trouver ouvert par la loupe. La colonne d'ordinateur le garde allumé
 * quand la page s'est ouverte par son adresse, sans onglet sous elle (chantier 58).
 */
export function tabOfPage(firstSegment: string | undefined): TabKey | undefined {
  if (firstSegment === 'quiz') return 'quiz';
  return firstSegment === 'find' ? 'trouver' : undefined;
}

/** Ce que la barre lit de l'état de navigation : des routes nommées, chacune son état. */
type NavigationTree = {
  index?: number;
  routes: readonly { name: string; state?: NavigationTree }[];
};

/**
 * L'onglet d'où vient un écran poussé sur les onglets (chantier 33, D7) :
 * celui que `(tabs)` montre sous lui, que la barre de l'écran garde actif.
 * `undefined` quand les onglets ne sont pas montés sous lui, l'app ouverte à
 * froid par un lien, ou que leur état ne dit pas encore lequel est montré.
 *
 * L'état racine d'expo-router enveloppe la pile de l'app dans une route
 * `__root` (relevé au 17 Pro) : `(tabs)` se cherche à toute profondeur.
 */
export function originTab(root: NavigationTree | undefined): TabKey | undefined {
  const tabs = tabsState(root);
  if (tabs?.index === undefined) return undefined;
  return tabOfRoute(tabs.routes[tabs.index]?.name);
}

function tabsState(tree: NavigationTree | undefined): NavigationTree | undefined {
  for (const route of tree?.routes ?? []) {
    if (route.name === '(tabs)') return route.state;
    const nested = tabsState(route.state);
    if (nested) return nested;
  }
  return undefined;
}
