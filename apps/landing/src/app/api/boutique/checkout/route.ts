import { NextResponse } from 'next/server';
import type { ShopReserveResult } from '@bento-pop/supabase/types';
import { clientAddress } from '@/lib/bento/visits';
import { createRateLimiter } from '@/lib/newsletter/rate-limit';
import { checkoutSessionParams, parseCheckoutRequest, refusalOf } from '@/lib/shop/checkout';
import { siteUrl } from '@/lib/shop/invoice-delivery';
import { stripeFromEnv } from '@/lib/shop/stripe';
import { addressKey, createPendingTracker, refuseRequest } from '@/lib/shop/request-guard';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * « Payer » (docs/BOUTIQUE.md, §7) : réserve le stock du panier, le tout ou
 * rien (`shop_reserve_order`, D10), crée la session Stripe Checkout aux prix
 * de la base (D3), note la session sur la commande et répond par l'adresse de
 * Stripe. Si Stripe refuse, la commande est rendue tout de suite.
 *
 * Dix essais par adresse IP et par quart d'heure, et trois commandes en
 * attente de paiement au plus par adresse : chaque réservation garde le stock
 * 31 minutes. Un corps JSON envoyé par la landing elle-même seulement
 * (`refuseRequest`), et 5 exemplaires par article au plus (`MAX_PER_VARIANT`).
 */
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ limit: 10, windowMs: 15 * 60_000 });
const pending = createPendingTracker({ limit: 3, windowMs: 31 * 60_000 });
const NO_STORE = { 'Cache-Control': 'no-store' };
const reply = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: NO_STORE });

export async function POST(request: Request) {
  const stripe = stripeFromEnv();
  if (!stripe)
    return reply(
      { error: 'unavailable', message: 'Le paiement en ligne ouvre très bientôt.' },
      503,
    );

  if (refuseRequest(request.headers, siteUrl())) {
    return reply({ error: 'invalid', message: 'Demande refusée.' }, 400);
  }

  const visitor = addressKey(clientAddress(request.headers));
  if (!limiter.take(visitor)) {
    return reply(
      {
        error: 'rate_limited',
        message: 'Trop d’essais à la suite : réessaie dans un quart d’heure.',
      },
      429,
    );
  }
  if (!pending.canReserve(visitor)) {
    return reply(
      {
        error: 'rate_limited',
        message: 'Tu as déjà des commandes en attente de paiement : réessaie dans une demi-heure.',
      },
      429,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const checkout = parseCheckoutRequest(body);
  if (!checkout) return reply({ error: 'invalid', message: 'Panier illisible.' }, 400);

  const supabase = createAdminClient();
  if (!supabase)
    return reply(
      { error: 'unavailable', message: 'La boutique ne répond pas, réessaie dans un instant.' },
      503,
    );

  const { data, error } = await supabase.rpc('shop_reserve_order', {
    p_lines: checkout.lines.map((l) => ({ variant_id: l.variantId, quantity: l.quantity })),
    p_delivery: checkout.delivery.kind,
    p_pickup_event_id: checkout.delivery.kind === 'pickup' ? checkout.delivery.eventId : null,
  });
  if (error || !data) {
    console.error(
      `[boutique] réservation refusée par la base : ${error?.code ?? '?'} ${error?.message ?? ''}`,
    );
    return reply(
      { error: 'unavailable', message: 'La boutique ne répond pas, réessaie dans un instant.' },
      503,
    );
  }
  const reserved = data as ShopReserveResult;
  if (!reserved.ok) return reply(refusalOf(reserved), 409);
  pending.record(visitor, reserved.order_id);

  let session;
  try {
    session = await stripe.checkout.sessions.create(
      checkoutSessionParams(reserved, { siteUrl: siteUrl() }),
      {
        idempotencyKey: `checkout-${reserved.order_id}`,
      },
    );
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error(`[boutique] Stripe refuse la session de ${reserved.number} : ${message}`);
    const { error: releaseError } = await supabase.rpc('shop_release_order', {
      p_order_id: reserved.order_id,
    });
    if (releaseError)
      console.error(`[boutique] commande ${reserved.number} non rendue : ${releaseError.message}`);
    else pending.release(visitor, reserved.order_id);
    return reply(
      { error: 'stripe', message: 'Le paiement n’a pas pu démarrer. Réessaie dans un instant.' },
      502,
    );
  }

  // Si la session n'est pas notée, la commande reste retrouvable par ses
  // métadonnées au paiement, et le ménage la rend si elle n'est jamais payée.
  const { error: attachError } = await supabase.rpc('shop_attach_session', {
    p_order_id: reserved.order_id,
    p_session_id: session.id,
  });
  if (attachError)
    console.error(`[boutique] session de ${reserved.number} non notée : ${attachError.message}`);

  if (!session.url)
    return reply(
      { error: 'stripe', message: 'Le paiement n’a pas pu démarrer. Réessaie dans un instant.' },
      502,
    );
  return reply({ url: session.url });
}
