/**
 * La création d'une session Stripe Checkout (docs/BOUTIQUE.md, §7, D2, D3,
 * D8, D10) : ce que le panier envoie, et ce que la landing demande à Stripe.
 * Rien ici ne touche au réseau : testable seul.
 */
import type Stripe from 'stripe';
import { colors } from '@bento-pop/brand';
import type { ShopReserveResult } from '@bento-pop/supabase/types';
import { parseCart, type CartLine } from './cart';
import { formatEventDate } from './pricing';

/** Marque les sessions de la boutique : le compte Stripe sert à tout Liventure. */
export const CHECKOUT_SOURCE = 'boutique-bento-pop';

export type CheckoutDelivery = { kind: 'shipping' } | { kind: 'pickup'; eventId: string };

export type CheckoutRequest = { lines: CartLine[]; delivery: CheckoutDelivery };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Le corps de `POST /api/boutique/checkout`, ou `null` s'il est illisible. */
export function parseCheckoutRequest(body: unknown): CheckoutRequest | null {
  if (!body || typeof body !== 'object') return null;
  const { lines, delivery } = body as { lines?: unknown; delivery?: unknown };
  const cart = parseCart(lines);
  if (cart.length === 0) return null;
  if (!delivery || typeof delivery !== 'object') return null;
  const d = delivery as { kind?: unknown; eventId?: unknown };
  if (d.kind === 'shipping') return { lines: cart, delivery: { kind: 'shipping' } };
  if (d.kind === 'pickup' && typeof d.eventId === 'string' && UUID.test(d.eventId)) {
    return { lines: cart, delivery: { kind: 'pickup', eventId: d.eventId } };
  }
  return null;
}

type Reserved = Extract<ShopReserveResult, { ok: true }>;

/** Le nom d'une ligne chez Stripe : « T-shirt Popy (M) », sans « Taille unique ». */
export function lineName(productName: string, variantLabel: string): string {
  return variantLabel === 'Taille unique' ? productName : `${productName} (${variantLabel})`;
}

/**
 * Stripe exige une expiration d'au moins 30 minutes après la création de la
 * session ; la réservation en donne 31 à compter de la commande (D10). On
 * prend la plus tardive des deux, avec une minute de marge.
 */
export function sessionExpiresAt(reservationExpiresAt: string, now: Date): number {
  const reserved = Math.floor(Date.parse(reservationExpiresAt) / 1000);
  const minimum = Math.floor(now.getTime() / 1000) + 31 * 60;
  return Math.max(reserved, minimum);
}

/**
 * L'habillage Bento Pop de la page de paiement : nom, jaune, rouge et, en
 * production, le logo et Popy servis par la landing (images à adresse fixe,
 * `public/newsletter/`). Stripe veut des images publiques en https : une
 * landing locale n'envoie que le nom et les couleurs.
 */
export function checkoutBranding(siteUrl: string): Stripe.Checkout.SessionCreateParams.BrandingSettings {
  const site = siteUrl.replace(/\/+$/, '');
  return {
    display_name: 'Bento Pop',
    background_color: colors.yellow,
    button_color: colors.redAccent,
    border_style: 'rounded',
    ...(site.startsWith('https://')
      ? {
          logo: { type: 'url', url: `${site}/newsletter/logo-bento-pop.png` },
          icon: { type: 'url', url: `${site}/newsletter/popy-content.png` },
        }
      : {}),
  };
}

export function checkoutSessionParams(
  order: Reserved,
  { siteUrl, now = new Date() }: { siteUrl: string; now?: Date },
): Stripe.Checkout.SessionCreateParams {
  const site = siteUrl.replace(/\/+$/, '');
  const pickup = order.delivery === 'pickup' ? order.pickup_snapshot : null;

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: 'payment',
    locale: 'fr',
    currency: 'eur',
    // Carte, Apple Pay et Google Pay (portefeuilles de la carte) ; jamais de
    // moyen à paiement différé (D16). Filtre sur les moyens actifs du compte.
    allowed_payment_method_types: ['card'],
    submit_type: 'pay',
    client_reference_id: order.number,
    metadata: { source: CHECKOUT_SOURCE, order_id: order.order_id, number: order.number },
    payment_intent_data: {
      description: `Bento Pop, commande ${order.number}`,
      metadata: { source: CHECKOUT_SOURCE, order_id: order.order_id, number: order.number },
    },
    line_items: order.lines.map((line) => ({
      quantity: line.quantity,
      price_data: {
        currency: 'eur',
        unit_amount: line.unit_price_cents,
        product_data: {
          name: lineName(line.product_name, line.variant_label),
          // Stripe n'affiche que des photos publiques en https (pas celles d'une pile locale).
          ...(line.image_url?.startsWith('https://') ? { images: [line.image_url] } : {}),
        },
      },
    })),
    // Le compte Stripe est celui de Liventure : la page de paiement prend
    // l'habillage de Bento Pop session par session, sans toucher au compte.
    branding_settings: checkoutBranding(site),
    expires_at: sessionExpiresAt(order.expires_at, now),
    // Le nom et l'adresse du client figurent sur la facture (D28) : Stripe les
    // demande avec la carte, prérempli par l'adresse de livraison pour un envoi.
    billing_address_collection: 'required',
    consent_collection: { terms_of_service: 'required' },
    custom_text: {
      terms_of_service_acceptance: {
        message: `J’accepte les [conditions générales de vente](${site}/cgv) de Bento Pop, dont le droit de rétractation de 14 jours.`,
      },
      submit: {
        message: pickup
          ? `Retrait gratuit à ${pickup.title}, le ${formatEventDate(pickup.date)}. Un mail te prévient quand ta commande est prête.`
          : 'Envoi par La Poste en France métropolitaine, avec un numéro de suivi.',
      },
    },
    success_url: `${site}/boutique/merci?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${site}/boutique/panier`,
  };

  if (pickup) {
    // Pour retrouver l'acheteur sur l'événement (arbitré le 30/11/2026).
    params.phone_number_collection = { enabled: true };
  } else {
    params.shipping_address_collection = { allowed_countries: ['FR'] };
    params.shipping_options = [
      {
        shipping_rate_data: {
          type: 'fixed_amount',
          display_name: order.shipping_cents === 0 ? 'Envoi offert, La Poste' : 'Envoi La Poste',
          fixed_amount: { amount: order.shipping_cents, currency: 'eur' },
        },
      },
    ];
  }
  return params;
}

/** Ce que le panier affiche quand la réservation est refusée. */
export type CheckoutRefusal =
  | { error: 'closed' }
  | { error: 'pickup_unavailable' }
  | { error: 'stock'; problems: Array<{ variantId: string; requested: number; available: number }> };

export function refusalOf(result: Exclude<ShopReserveResult, { ok: true }>): CheckoutRefusal {
  if (result.error === 'stock') {
    return {
      error: 'stock',
      problems: result.problems.map((p) => ({ variantId: p.variant_id, requested: p.requested, available: p.available })),
    };
  }
  return { error: result.error };
}
