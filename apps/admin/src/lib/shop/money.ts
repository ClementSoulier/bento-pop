/**
 * Montants de la boutique (docs/BOUTIQUE.md) : en centimes TTC dans la base, en
 * euros à l'écran. Jamais de nombre à virgule flottante entre les deux.
 */

/** Plafond d'un prix de fiche, comme la contrainte de `shop_products`. */
export const MAX_PRICE_CENTS = 100_000;

const EUROS = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

/** 2590 → « 25,90 € » (espace insécable fine avant le symbole). */
export function formatEuros(cents: number): string {
  return EUROS.format(cents / 100);
}

/** 2590 → « 25,90 », pour remplir un champ de saisie. */
export function centsToInput(cents: number | null | undefined): string {
  if (cents == null) return '';
  const euros = Math.trunc(cents / 100);
  const rest = String(Math.abs(cents % 100)).padStart(2, '0');
  return `${euros},${rest}`;
}

/**
 * Lit un montant saisi en euros : « 25 », « 25,9 », « 25,90 », « 25.90 »,
 * « 1 000,50 », « 25 € ». Rend des centimes entiers, ou `null` si la saisie
 * n'est pas un montant positif à deux décimales au plus.
 */
export function parseEuros(input: string): number | null {
  const text = input.trim().replace(/\s*€$/, '').trim();
  // Une espace ne sépare que des milliers (« 1 000 ») : « 25 90 » est refusé,
  // pas lu 2 590 €.
  const match = /^(\d{1,3}(?:[ \u00a0\u202f]\d{3})+|\d{1,7})(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const euros = Number((match[1] ?? '').replace(/[ \u00a0\u202f]/g, ''));
  if (!Number.isSafeInteger(euros) || euros > 9_999_999) return null;
  const decimals = (match[2] ?? '').padEnd(2, '0');
  return euros * 100 + Number(decimals);
}
