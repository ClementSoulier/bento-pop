import { NextResponse } from 'next/server';
import { getCartVariants, getPickupEvents, getShopSettings } from '@/content/shop';
import { clientAddress } from '@/lib/bento/visits';
import { createRateLimiter } from '@/lib/newsletter/rate-limit';
import { parseCart } from '@/lib/shop/cart';
import type { CartApiResponse } from '@/lib/shop/cart-api';
import { siteUrl } from '@/lib/shop/invoice-delivery';
import { addressKey, refuseRequest } from '@/lib/shop/request-guard';

/**
 * Relit un panier en base (docs/BOUTIQUE.md, D7) : prix, stock et photo de
 * chaque variante, règles de livraison, événements de retrait possibles.
 * Le navigateur n'envoie que des identifiants et des quantités ; rien de ce
 * qu'il croit savoir des prix n'est repris.
 *
 * Limitée à 60 lectures par minute et par adresse : le panier se relit à chaque
 * affichage et à chaque changement de quantité, jamais à ce rythme-là.
 */
export const dynamic = 'force-dynamic';

const limiter = createRateLimiter({ limit: 60, windowMs: 60_000 });
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  if (refuseRequest(request.headers, siteUrl())) {
    return NextResponse.json({ error: 'Demande refusée.' }, { status: 400, headers: NO_STORE });
  }
  if (!limiter.take(addressKey(clientAddress(request.headers)))) {
    return NextResponse.json(
      { error: 'Trop de demandes, réessaie dans une minute.' },
      { status: 429, headers: NO_STORE },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Panier illisible.' }, { status: 400, headers: NO_STORE });
  }
  const cart = parseCart((body as { lines?: unknown } | null)?.lines);

  const settings = await getShopSettings();
  const [variants, pickups] = await Promise.all([
    getCartVariants(cart.map((line) => line.variantId)),
    getPickupEvents(settings.pickupCutoffDays),
  ]);
  if (variants === null) {
    return NextResponse.json(
      { error: 'La boutique ne répond pas, réessaie dans un instant.' },
      { status: 503, headers: NO_STORE },
    );
  }

  const byId = new Map(variants.map((v) => [v.variantId, v]));
  const response: CartApiResponse = {
    open: settings.isOpen,
    paymentReady: Boolean(process.env.STRIPE_SECRET_KEY?.trim()),
    shipping: {
      feeCents: settings.shippingFeeCents,
      freeFromCents: settings.freeShippingFromCents,
      delayLabel: settings.shippingDelayLabel,
    },
    pickups: pickups.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      place: e.place,
      stand: e.stand,
    })),
    lines: cart.map((line) => {
      const variant = byId.get(line.variantId);
      return variant
        ? { available: true as const, quantity: line.quantity, ...variant }
        : { available: false as const, variantId: line.variantId, quantity: line.quantity };
    }),
  };
  return NextResponse.json(response, { headers: NO_STORE });
}
