import type { Metadata } from 'next';
import { headers } from 'next/headers';
import Link from 'next/link';
import type { ShopOrderStatus, ShopPickupSnapshot } from '@bento-pop/supabase/types';
import { Nav } from '@/sections/Nav/Nav';
import { Footer } from '@/sections/Footer/Footer';
import { SectionHead } from '@/components/SectionHead';
import { StampLink } from '@/components/StampButton';
import { ClearCart } from '@/components/shop/ClearCart';
import { WITHDRAWAL_LINK_LABEL, WITHDRAWAL_PATH } from '@/content/shop-legal';
import { CHECKOUT_SOURCE, lineName } from '@/lib/shop/checkout';
import { formatEuros, formatEventDate } from '@/lib/shop/pricing';
import { stripeFromEnv } from '@/lib/shop/stripe';
import { clientAddress } from '@/lib/bento/visits';
import { createRateLimiter } from '@/lib/newsletter/rate-limit';
import { addressKey } from '@/lib/shop/request-guard';
import { createAdminClient } from '@/lib/supabase/admin';

export const metadata: Metadata = {
  title: 'Merci pour ta commande',
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

type Order = {
  number: string;
  status: ShopOrderStatus;
  delivery: 'shipping' | 'pickup';
  pickup_snapshot: ShopPickupSnapshot | null;
  total_cents: number;
  invoice_token: string | null;
  shop_order_items: Array<{ product_name: string; variant_label: string; quantity: number }>;
};

type State = { kind: 'confirmed'; order: Order } | { kind: 'pending' } | { kind: 'unpaid' };

const SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

/**
 * Une session que la base ne connaît pas n'est demandée à Stripe que cinq fois
 * par adresse et par quart d'heure : le compte Stripe est partagé avec
 * Liventure, et une boucle d'identifiants inventés userait sa limite d'appels.
 * Le cas légitime est rare (la session n'a pas pu être notée sur la commande).
 */
const unknownSessionLimiter = createRateLimiter({ limit: 5, windowMs: 15 * 60_000 });

/** La commande payée, retrouvée par sa session ; sinon l'état du paiement chez Stripe. */
async function stateOf(sessionId: string | undefined): Promise<State> {
  if (!sessionId || !SESSION.test(sessionId)) return { kind: 'unpaid' };
  const supabase = createAdminClient();
  if (supabase) {
    const { data } = await supabase
      .from('shop_orders')
      .select(
        'number, status, delivery, pickup_snapshot, total_cents, invoice_token, shop_order_items(product_name, variant_label, quantity)',
      )
      .eq('stripe_session_id', sessionId)
      .maybeSingle();
    const order = data as unknown as Order | null;
    if (order && order.status !== 'pending' && order.status !== 'expired')
      return { kind: 'confirmed', order };
    if (!order && !unknownSessionLimiter.take(addressKey(clientAddress(await headers())))) {
      return { kind: 'unpaid' };
    }
  }
  // Le webhook n'est pas encore passé : Stripe dit si le paiement est acquis.
  const stripe = stripeFromEnv();
  if (!stripe) return { kind: 'unpaid' };
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    return session.metadata?.source === CHECKOUT_SOURCE && session.payment_status === 'paid'
      ? { kind: 'pending' }
      : { kind: 'unpaid' };
  } catch {
    return { kind: 'unpaid' };
  }
}

/** Le retour de Stripe après le paiement (docs/BOUTIQUE.md, §5). */
export default async function ThanksPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const state = await stateOf((await searchParams).session_id);

  return (
    <>
      <Nav />
      <main
        id="main"
        tabIndex={-1}
        className="min-h-screen bg-bento-yellow px-5 pt-12 pb-20 md:px-7 md:pt-16"
      >
        <div className="mx-auto max-w-[760px]">
          {state.kind === 'unpaid' ? (
            <>
              <SectionHead as="h1" eyebrow="La boutique" title="Paiement non abouti" align="left" />
              <div className="rounded-[22px] border-[3px] border-bento-ink bg-bento-cream p-6 text-[16px] leading-[1.6] shadow-stamp">
                <p>
                  Le paiement n’a pas abouti, ou il a expiré. Rien n’a été débité, et ton panier est
                  toujours là.
                </p>
                <div className="mt-5">
                  <StampLink href="/boutique/panier" variant="primary">
                    Revenir au panier
                  </StampLink>
                </div>
              </div>
            </>
          ) : (
            <>
              <ClearCart />
              <SectionHead as="h1" eyebrow="La boutique" title="Merci" align="left" />
              <div className="rounded-[22px] border-[3px] border-bento-ink bg-bento-cream p-6 text-[16px] leading-[1.6] shadow-stamp">
                {state.kind === 'pending' ? (
                  <p>
                    Ton paiement est bien reçu. La confirmation de ta commande arrive : recharge
                    cette page dans quelques secondes. Ta facture part par mail à l’adresse donnée
                    au paiement.
                  </p>
                ) : (
                  <Confirmed order={state.order} />
                )}
              </div>
              <p className="mt-6 text-[14px] text-bento-ink/75">
                Changé d’avis ? Tu as 14 jours après réception :{' '}
                <Link href={WITHDRAWAL_PATH} className="underline">
                  {WITHDRAWAL_LINK_LABEL}
                </Link>
                {' · '}
                <Link href="/cgv" className="underline">
                  Conditions générales de vente
                </Link>
              </p>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

function Confirmed({ order }: { order: Order }) {
  const pickup = order.delivery === 'pickup' ? order.pickup_snapshot : null;
  return (
    <>
      <p className="font-display-sm text-[22px] leading-tight">Commande {order.number} confirmée</p>
      <ul className="mt-4 space-y-1 text-[15px]">
        {order.shop_order_items.map((item, i) => (
          <li key={i}>
            {item.quantity} × {lineName(item.product_name, item.variant_label)}
          </li>
        ))}
      </ul>
      <p className="mt-3 font-bold">Total payé : {formatEuros(order.total_cents)}</p>
      <p className="mt-4">
        {pickup
          ? `Retrait sur ${pickup.title}, le ${formatEventDate(pickup.date)}. Un mail te prévient quand elle est prête.`
          : 'On te prévient par mail dès qu’elle part, avec le numéro de suivi La Poste.'}
      </p>
      <p className="mt-3">
        Ta facture part par mail à l’adresse donnée au paiement
        {order.invoice_token ? (
          <>
            {' '}
            (
            <a
              href={`/boutique/facture/${order.invoice_token}`}
              className="underline"
              target="_blank"
              rel="noopener"
            >
              la voir maintenant
            </a>
            )
          </>
        ) : null}
        .
      </p>
    </>
  );
}
