/**
 * Montants, port, TVA, stock affiché et dates de retrait de la boutique
 * (docs/BOUTIQUE.md). Les mêmes règles que la base (`shop_reserve_order`), qui
 * reste seule juge au moment de payer : ici, elles servent à afficher.
 */

const EUROS = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

/** 2590 → « 25,90 € ». */
export function formatEuros(cents: number): string {
  return EUROS.format(cents / 100);
}

export type ShippingSettings = { feeCents: number; freeFromCents: number | null };

export type Delivery = { kind: 'shipping' } | { kind: 'pickup'; eventId: string };

/** Port d'une commande : nul en retrait, offert au-delà du seuil, sinon le forfait. */
export function shippingCents(subtotalCents: number, settings: ShippingSettings, delivery: Delivery): number {
  if (delivery.kind === 'pickup') return 0;
  if (settings.freeFromCents !== null && subtotalCents >= settings.freeFromCents) return 0;
  return settings.feeCents;
}

/** TVA à 20 % comprise dans un total TTC : total × 20 / 120, arrondi au centime. */
export function vatIncludedCents(totalCents: number): number {
  return Math.round(totalCents / 6);
}

/** Ce qu'il reste à acheter pour que l'envoi soit offert, ou `null`. */
export function missingForFreeShipping(subtotalCents: number, settings: ShippingSettings): number | null {
  if (settings.freeFromCents === null || settings.feeCents === 0) return null;
  const missing = settings.freeFromCents - subtotalCents;
  return missing > 0 ? missing : null;
}

/** Seuil à partir duquel le stock s'affiche (« Plus que 2 »), D5. */
export const LOW_STOCK = 3;

/** « Épuisé », « Plus que 2 », ou rien quand il en reste assez. */
export function stockLabel(stock: number): string | null {
  if (stock <= 0) return 'Épuisé';
  if (stock <= LOW_STOCK) return `Plus que ${stock}`;
  return null;
}

/** La date du jour à Paris, au format YYYY-MM-DD. */
export function parisToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
}

/** Ajoute des jours à une date YYYY-MM-DD, sans fuseau. */
export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Premier jour où un événement peut encore servir de retrait : aujourd'hui à
 * Paris, plus le délai réglé au BO (D9). Même règle que `shop_reserve_order`.
 */
export function firstPickupDate(cutoffDays: number, now: Date = new Date()): string {
  return addDays(parisToday(now), cutoffDays);
}

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

/** « samedi 4 juillet », pour une date YYYY-MM-DD. */
export function formatEventDate(isoDate: string): string {
  return LONG_DATE.format(new Date(`${isoDate}T00:00:00Z`));
}
