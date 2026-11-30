/**
 * Règles des commandes au back-office (docs/BOUTIQUE.md, D13), pures et
 * testées : libellés, étapes possibles, numéro de suivi, liens. La base garde
 * les mêmes règles (`shop_orders_guard`) et reste seule juge.
 */
import type { ShopDelivery, ShopOrderStatus } from '@bento-pop/supabase/types';

export const ORDER_STATUS_LABELS: Record<ShopOrderStatus, string> = {
  pending: 'Paiement en cours',
  expired: 'Abandonnée',
  paid: 'À préparer',
  shipped: 'Expédiée',
  ready: 'Prête au retrait',
  handed: 'Remise',
  refunded: 'Remboursée',
};

/** Les vues de la liste des commandes. Les paniers en cours et abandonnés n'y sont jamais. */
export const ORDER_VIEWS = [
  { value: 'a-preparer', label: 'À préparer', statuses: ['paid'] },
  { value: 'en-cours', label: 'Expédiées et retraits', statuses: ['shipped', 'ready', 'handed'] },
  { value: 'remboursees', label: 'Remboursées', statuses: ['refunded'] },
  { value: 'toutes', label: 'Toutes', statuses: ['paid', 'shipped', 'ready', 'handed', 'refunded'] },
] as const satisfies ReadonlyArray<{ value: string; label: string; statuses: readonly ShopOrderStatus[] }>;

export type OrderView = (typeof ORDER_VIEWS)[number];

export function orderView(value: string | undefined): OrderView {
  return ORDER_VIEWS.find((v) => v.value === value) ?? ORDER_VIEWS[0];
}

export type OrderStep =
  | { kind: 'ship' }
  | { kind: 'ready' }
  | { kind: 'hand' }
  | { kind: 'undo'; to: ShopOrderStatus; label: string };

/**
 * Ce que le BO propose pour une commande : la prochaine étape, et le retour
 * d'un cran sur un clic de trop. Les mêmes passages que `shop_orders_guard`.
 */
export function orderSteps(status: ShopOrderStatus, delivery: ShopDelivery): OrderStep[] {
  switch (status) {
    case 'paid':
      return delivery === 'shipping' ? [{ kind: 'ship' }] : [{ kind: 'ready' }];
    case 'shipped':
      return [{ kind: 'undo', to: 'paid', label: 'Annuler l’expédition' }];
    case 'ready':
      return [{ kind: 'hand' }, { kind: 'undo', to: 'paid', label: 'Annuler « prête au retrait »' }];
    case 'handed':
      return [{ kind: 'undo', to: 'ready', label: 'Annuler la remise' }];
    default:
      return [];
  }
}

/** Le retour d'un cran permis depuis un statut, ou `null`. */
export function undoTarget(status: ShopOrderStatus): ShopOrderStatus | null {
  if (status === 'shipped' || status === 'ready') return 'paid';
  if (status === 'handed') return 'ready';
  return null;
}

/** Les étapes qui envoient un mail à l'acheteur (D12). */
export function stepSendsMail(status: ShopOrderStatus): boolean {
  return status === 'shipped' || status === 'ready';
}

/**
 * Un numéro de suivi saisi au BO : sans espaces, en majuscules, de 8 à 30
 * lettres et chiffres (La Poste en donne 13 à 15). `null` s'il ne ressemble
 * pas à un numéro de suivi.
 */
export function normalizeTracking(input: string): string | null {
  const compact = input.replace(/[\s.-]/g, '').toUpperCase();
  return /^[A-Z0-9]{8,30}$/.test(compact) ? compact : null;
}

/**
 * La page de suivi de La Poste. Le paramètre `code` ne pré-remplit le suivi que
 * pour un vrai numéro (à contrôler au premier envoi réel) ; le mail donne donc
 * toujours le numéro en clair.
 */
export function laPosteTrackingUrl(tracking: string): string {
  return `https://www.laposte.fr/outils/suivre-vos-envois?code=${encodeURIComponent(tracking)}`;
}

/** Le paiement dans le tableau de bord Stripe (remboursements, D13). */
export function stripePaymentUrl(paymentIntentId: string | null): string | null {
  return paymentIntentId ? `https://dashboard.stripe.com/payments/${encodeURIComponent(paymentIntentId)}` : null;
}

export type PickupSnapshot = { title: string; date: string; place: string; stand: string };

const LONG_DATE = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** « samedi 9 janvier 2027 », pour une date YYYY-MM-DD. */
export function formatPickupDate(isoDate: string): string {
  return LONG_DATE.format(new Date(`${isoDate}T00:00:00Z`));
}

/** « Envoi » ou « Retrait à Japan Expo, samedi 4 juillet 2026 ». */
export function deliveryLabel(delivery: ShopDelivery, pickup: PickupSnapshot | null): string {
  if (delivery === 'shipping') return 'Envoi';
  return pickup ? `Retrait à ${pickup.title}, ${formatPickupDate(pickup.date)}` : 'Retrait';
}

/** Une adresse de livraison telle que Stripe la donne, en lignes. */
export function addressLines(address: unknown): string[] {
  if (!address || typeof address !== 'object') return [];
  const a = address as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const city = [str(a.postal_code), str(a.city)].filter(Boolean).join(' ');
  return [str(a.name), str(a.line1), str(a.line2), city, str(a.country) === 'FR' ? '' : str(a.country)].filter(Boolean);
}
