/**
 * Dans un navigateur, la feuille d'une route s'ouvre aussi par son adresse : un
 * lien gardé, une page rechargée. Rien n'est alors derrière elle, et la fermer ne
 * mène nulle part. Chacune nomme donc l'écran qui la porte d'habitude (chantier
 * 51, D13). Celle d'un code n'y est pas : elle a déjà son fond et sa sortie.
 *
 * N'importe RIEN, donc chargeable sous `node:test`.
 */
const PARENTS = {
  'search-modal': '/(tabs)/compose',
  comments: '/(tabs)/table',
  likes: '/(tabs)/profile',
  report: '/(tabs)/table',
  poll: '/(tabs)/table',
  whys: '/(tabs)/profile',
} as const;

export type PanelParent = (typeof PARENTS)[keyof typeof PARENTS];

/** L'écran à poser derrière une feuille ouverte seule, `null` pour toute autre route. */
export function panelParent(segments: readonly string[], routes: number): PanelParent | null {
  const first = segments[0];
  if (routes !== 1 || !first || !Object.hasOwn(PARENTS, first)) return null;
  return PARENTS[first as keyof typeof PARENTS];
}
