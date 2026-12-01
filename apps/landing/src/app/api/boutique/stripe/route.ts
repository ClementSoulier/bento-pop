import { NextResponse, after } from 'next/server';
import type { ShopMarkPaidResult, ShopRecordRefundResult } from '@bento-pop/supabase/types';
import { postToDiscord } from '@/lib/newsletter/discord';
import { sendInvoiceMail } from '@/lib/shop/invoice-delivery';
import { stripeFromEnv, webhookSecretFromEnv } from '@/lib/shop/stripe';
import { paidMessage, refundMessage } from '@/lib/shop/team';
import { handleStripeEvent } from '@/lib/shop/webhook';
import { createAdminClient } from '@/lib/supabase/admin';

/**
 * Le webhook de Stripe (docs/BOUTIQUE.md, D11) : `checkout.session.completed`,
 * `checkout.session.expired` et `charge.refunded`. La signature est vérifiée
 * sur le corps brut. Une erreur de la base répond 500 : Stripe renverra
 * l'événement, et les fonctions de la base le rendent sans effet s'il a déjà
 * été traité. La facture par mail et Discord partent après la réponse.
 */
export const dynamic = 'force-dynamic';

const reply = (body: unknown, status = 200) => NextResponse.json(body, { status });

export async function POST(request: Request) {
  const stripe = stripeFromEnv();
  const secret = webhookSecretFromEnv();
  if (!stripe || !secret) return reply({ error: 'Webhook non configuré.' }, 503);

  const signature = request.headers.get('stripe-signature');
  if (!signature) return reply({ error: 'Signature absente.' }, 400);
  // Un événement Stripe pèse quelques Ko : au-delà de 512 Ko, refusé avant d'être lu.
  if (Number(request.headers.get('content-length') ?? '0') > 512 * 1024) {
    return reply({ error: 'Corps trop volumineux.' }, 413);
  }
  const payload = await request.text();

  let event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch {
    return reply({ error: 'Signature invalide.' }, 400);
  }

  const supabase = createAdminClient();
  if (!supabase) return reply({ error: 'Base injoignable.' }, 503);

  const rpc = async <T>(name: string, args: Record<string, unknown>): Promise<T> => {
    const { data, error } = await supabase.rpc(name as never, args as never);
    if (error) throw new Error(`${name} : ${error.code} ${error.message}`);
    return data as T;
  };
  const discord = (content: string) =>
    postToDiscord(process.env.BOUTIQUE_DISCORD_WEBHOOK_URL, content);

  try {
    const outcome = await handleStripeEvent(event, {
      markPaid: (a) =>
        rpc<ShopMarkPaidResult>('shop_mark_paid', {
          p_order_id: a.orderId,
          p_session_id: a.sessionId,
          p_payment_intent_id: a.paymentIntentId,
          p_email: a.email,
          p_name: a.name,
          p_phone: a.phone,
          p_shipping_address: a.shippingAddress,
          p_terms_accepted: a.termsAccepted,
          p_billing_address: a.billingAddress,
        }),
      release: (orderId, sessionId) =>
        rpc<boolean>('shop_release_order', { p_order_id: orderId, p_session_id: sessionId }),
      recordRefund: (paymentIntentId, amount) =>
        rpc<ShopRecordRefundResult>('shop_record_refund', {
          p_payment_intent_id: paymentIntentId,
          p_amount_refunded: amount,
        }),
      onPaid: (result, mismatch) => {
        if (mismatch) {
          console.warn(
            `[boutique] commande ${result.number} : Stripe a encaissé ${mismatch.paidCents} (${mismatch.currency}) pour ${result.total_cents} centimes`,
          );
        }
        after(async () => {
          await Promise.all([
            sendInvoiceMail(supabase, result.order_id),
            discord(paidMessage(result, mismatch)),
          ]);
        });
      },
      onRefund: (result) => after(() => discord(refundMessage(result))),
    });
    return reply({ received: true, outcome });
  } catch (e) {
    console.error(
      `[boutique] événement ${event.type} (${event.id}) non traité :`,
      e instanceof Error ? e.message : e,
    );
    return reply({ error: 'Traitement impossible, à renvoyer.' }, 500);
  }
}
