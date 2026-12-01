/**
 * Le panier de la boutique (docs/BOUTIQUE.md, D7) : une liste de variantes et
 * de quantités, gardée dans le navigateur. Rien d'autre n'y est stocké, ni
 * prix ni nom : la landing les relit en base à chaque affichage du panier, et
 * la réservation (lot 4) les relit encore. Ces fonctions sont pures, pour être
 * partagées par le navigateur et le serveur.
 */

export type CartLine = { variantId: string; quantity: number };

/**
 * 5 exemplaires au plus par variante et par commande. `shop_reserve_order` en
 * accepte 10 ; la landing, seule à l'appeler, s'arrête à 5 pour qu'un même
 * visiteur ne bloque pas tout le stock d'un lancement.
 */
export const MAX_PER_VARIANT = 5;
/** 20 lignes au plus, comme `shop_reserve_order`. */
export const MAX_LINES = 20;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isVariantId(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

const clamp = (n: number) => Math.min(MAX_PER_VARIANT, Math.max(1, Math.trunc(n)));

/**
 * Relit un panier venu du stockage du navigateur, qui peut être vieux, abîmé
 * ou retouché à la main : identifiants valides seulement, une ligne par
 * variante (les doublons s'additionnent), quantités ramenées entre 1 et `MAX_PER_VARIANT`,
 * 20 lignes au plus.
 */
export function parseCart(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return [];
  const byVariant = new Map<string, number>();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const { variantId, quantity } = entry as { variantId?: unknown; quantity?: unknown };
    if (!isVariantId(variantId)) continue;
    if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 1) continue;
    const key = variantId.toLowerCase();
    if (!byVariant.has(key) && byVariant.size >= MAX_LINES) continue;
    byVariant.set(key, clamp((byVariant.get(key) ?? 0) + quantity));
  }
  return [...byVariant].map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** Ajoute des exemplaires d'une variante, sans dépasser `MAX_PER_VARIANT` ni 20 lignes. */
export function addToCart(cart: CartLine[], variantId: string, quantity: number): CartLine[] {
  return parseCart([...cart, { variantId, quantity }]);
}

/** Fixe la quantité d'une ligne ; 0 ou moins la retire. */
export function setQuantity(cart: CartLine[], variantId: string, quantity: number): CartLine[] {
  if (quantity < 1) return removeLine(cart, variantId);
  const key = variantId.toLowerCase();
  return cart.map((line) =>
    line.variantId === key ? { ...line, quantity: clamp(quantity) } : line,
  );
}

export function removeLine(cart: CartLine[], variantId: string): CartLine[] {
  const key = variantId.toLowerCase();
  return cart.filter((line) => line.variantId !== key);
}

/** Nombre d'articles, pour la pastille du bouton « Panier ». */
export function cartCount(cart: CartLine[]): number {
  return cart.reduce((sum, line) => sum + line.quantity, 0);
}
