/**
 * Les événements Stripe de la boutique (docs/BOUTIQUE.md, D11), une fois la
 * signature vérifiée par la route. Les écritures passent par les fonctions de
 * la base, toutes conditionnelles : un événement livré deux fois ne change rien
 * et ne prévient qu'une fois. Les dépendances sont injectées : testable seul.
 *
 * Le compte Stripe sert à tout Liventure : seules les sessions marquées
 * `metadata.source = boutique-bento-pop` sont traitées. Un remboursement
 * inconnu de la boutique ne trouve pas de commande et ne change rien.
 */
import type Stripe from 'stripe';
import type { ShopMarkPaidResult, ShopRecordRefundResult } from '@bento-pop/supabase/types';
import { CHECKOUT_SOURCE } from './checkout';

export type PaidResult = Extract<ShopMarkPaidResult, { changed: true }>;
export type RefundResult = Extract<ShopRecordRefundResult, { changed: true }>;

/**
 * Ce que Stripe dit avoir encaissé, quand cela ne correspond pas au total de la
 * commande en euros. La session est créée par le serveur à partir de la base :
 * un écart ne devrait jamais arriver, il signale un défaut à vérifier à la main.
 */
export type AmountMismatch = { paidCents: number | null; currency: string | null };

export type MarkPaidArgs = {
  orderId: string;
  sessionId: string;
  paymentIntentId: string;
  email: string;
  name: string | null;
  phone: string | null;
  shippingAddress: Record<string, string> | null;
  /** Nom et adresse de facturation (D28), pour la facture. */
  billingAddress: Record<string, string> | null;
  termsAccepted: boolean;
};

export type WebhookDeps = {
  markPaid: (args: MarkPaidArgs) => Promise<ShopMarkPaidResult>;
  release: (orderId: string, sessionId: string) => Promise<boolean>;
  recordRefund: (paymentIntentId: string, amountRefunded: number) => Promise<ShopRecordRefundResult>;
  /**
   * Après un paiement enregistré : facture par mail, message Discord. L'argent
   * est encaissé : un écart de montant n'empêche pas l'enregistrement, il est
   * signalé à l'équipe.
   */
  onPaid: (result: PaidResult, mismatch: AmountMismatch | null) => void;
  /** Après un remboursement enregistré : message Discord. */
  onRefund: (result: RefundResult) => void;
};

export type WebhookOutcome =
  | 'paid'
  | 'paid-already'
  | 'unpaid'
  | 'released'
  | 'release-noop'
  | 'refunded'
  | 'refund-noop'
  | 'foreign'
  | 'ignored';

const id = (value: string | { id: string } | null | undefined) => (typeof value === 'string' ? value : (value?.id ?? null));

/** Un nom et une adresse de Stripe, au format gardé sur la commande : les champs remplis seulement. */
function addressRecord(name: string | null | undefined, a: Stripe.Address | null | undefined): Record<string, string> | null {
  if (!a) return null;
  const out: Record<string, string> = {};
  const put = (key: string, value: string | null | undefined) => {
    if (value && value.trim()) out[key] = value.trim();
  };
  put('name', name);
  put('line1', a.line1);
  put('line2', a.line2);
  put('postal_code', a.postal_code);
  put('city', a.city);
  put('state', a.state);
  put('country', a.country);
  return out;
}

/** L'adresse de livraison saisie chez Stripe, au format gardé sur la commande. */
export function shippingAddressOf(session: Stripe.Checkout.Session): Record<string, string> | null {
  const details = session.collected_information?.shipping_details;
  return details ? addressRecord(details.name, details.address) : null;
}

/**
 * Le nom et l'adresse de facturation (D28), demandés par la session
 * (`billing_address_collection: required`) : ce que la facture appelle le
 * client. `null` si Stripe n'a pas d'adresse postale complète.
 */
export function billingAddressOf(session: Stripe.Checkout.Session): Record<string, string> | null {
  const details = session.customer_details;
  const out = addressRecord(details?.name, details?.address);
  return out && out.line1 && out.city ? out : null;
}

function ours(session: Stripe.Checkout.Session): string | null {
  if (session.metadata?.source !== CHECKOUT_SOURCE) return null;
  return session.metadata?.order_id || null;
}

export async function handleStripeEvent(event: Stripe.Event, deps: WebhookDeps): Promise<WebhookOutcome> {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object;
      const orderId = ours(session);
      if (!orderId) return 'foreign';
      // Seuls la carte et ses portefeuilles sont proposés (D16) : une session
      // terminée sans paiement acquis n'est pas une vente.
      if (session.payment_status !== 'paid') return 'unpaid';
      const paymentIntentId = id(session.payment_intent);
      const email = session.customer_details?.email?.trim();
      if (!paymentIntentId || !email) {
        throw new Error(`session ${session.id} payée sans paiement ou sans adresse`);
      }
      const result = await deps.markPaid({
        orderId,
        sessionId: session.id,
        paymentIntentId,
        email,
        name: session.collected_information?.shipping_details?.name?.trim() || session.customer_details?.name?.trim() || null,
        phone: session.customer_details?.phone?.trim() || null,
        shippingAddress: shippingAddressOf(session),
        billingAddress: billingAddressOf(session),
        termsAccepted: session.consent?.terms_of_service === 'accepted',
      });
      if (!result.changed) return 'paid-already';
      const mismatch =
        session.amount_total !== result.total_cents || session.currency !== 'eur'
          ? { paidCents: session.amount_total ?? null, currency: session.currency ?? null }
          : null;
      deps.onPaid(result, mismatch);
      return 'paid';
    }
    case 'checkout.session.expired': {
      const session = event.data.object;
      const orderId = ours(session);
      if (!orderId) return 'foreign';
      return (await deps.release(orderId, session.id)) ? 'released' : 'release-noop';
    }
    case 'charge.refunded': {
      const charge = event.data.object;
      const paymentIntentId = id(charge.payment_intent);
      if (!paymentIntentId) return 'ignored';
      const result = await deps.recordRefund(paymentIntentId, charge.amount_refunded);
      if (!result.changed) return 'refund-noop';
      deps.onRefund(result);
      return 'refunded';
    }
    default:
      return 'ignored';
  }
}
