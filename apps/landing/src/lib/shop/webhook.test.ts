import assert from 'node:assert/strict';
import { test } from 'node:test';
import type Stripe from 'stripe';
import type { ShopMarkPaidResult, ShopRecordRefundResult } from '@bento-pop/supabase/types';

import { CHECKOUT_SOURCE } from './checkout';
import { stripeFromEnv } from './stripe';
import { paidMessage, refundMessage } from './team';
import { billingAddressOf, handleStripeEvent, shippingAddressOf, type MarkPaidArgs, type WebhookDeps } from './webhook';

const ORDER_ID = '11111111-1111-4111-8111-111111111111';

function session(over: Record<string, unknown> = {}): Stripe.Checkout.Session {
  return {
    id: 'cs_test_1',
    object: 'checkout.session',
    mode: 'payment',
    payment_status: 'paid',
    payment_intent: 'pi_test_1',
    amount_total: 5590,
    currency: 'eur',
    metadata: { source: CHECKOUT_SOURCE, order_id: ORDER_ID, number: 'BP-0042' },
    customer_details: { email: ' ada@exemple.fr ', name: 'Ada Carte', phone: null },
    collected_information: {
      shipping_details: {
        name: 'Ada Lovelace',
        address: { line1: '1 rue du Test', line2: null, postal_code: '75011', city: 'Paris', state: null, country: 'FR' },
      },
    },
    consent: { terms_of_service: 'accepted', promotions: null },
    ...over,
  } as unknown as Stripe.Checkout.Session;
}

const event = (type: string, object: unknown) =>
  ({ id: 'evt_1', type, data: { object } }) as unknown as Stripe.Event;

const PAID: ShopMarkPaidResult = {
  changed: true,
  number: 'BP-0042',
  delivery: 'shipping',
  pickup_snapshot: null,
  total_cents: 5590,
  items: 2,
  shortage: false,
  order_id: ORDER_ID,
  invoice_number: 'F-BENTO-2026-0001',
  invoice_token: '22222222-2222-4222-8222-222222222222',
};

function deps(over: Partial<WebhookDeps> = {}) {
  const calls: { markPaid: MarkPaidArgs[]; release: string[][]; refund: Array<[string, number]>; paid: unknown[]; refunded: unknown[] } = {
    markPaid: [],
    release: [],
    refund: [],
    paid: [],
    refunded: [],
  };
  const d: WebhookDeps = {
    markPaid: async (a) => {
      calls.markPaid.push(a);
      return PAID;
    },
    release: async (o, s) => {
      calls.release.push([o, s]);
      return true;
    },
    recordRefund: async (pi, amount) => {
      calls.refund.push([pi, amount]);
      return { changed: false } as ShopRecordRefundResult;
    },
    onPaid: (r, mismatch) => calls.paid.push({ r, mismatch }),
    onRefund: (r) => calls.refunded.push(r),
    ...over,
  };
  return { d, calls };
}

test('paiement : la commande est marquée payée avec l’acheteur, l’adresse et les CGV, puis la suite part', async () => {
  const { d, calls } = deps();
  assert.equal(await handleStripeEvent(event('checkout.session.completed', session()), d), 'paid');
  assert.deepEqual(calls.markPaid, [
    {
      orderId: ORDER_ID,
      sessionId: 'cs_test_1',
      paymentIntentId: 'pi_test_1',
      email: 'ada@exemple.fr',
      name: 'Ada Lovelace',
      phone: null,
      shippingAddress: { name: 'Ada Lovelace', line1: '1 rue du Test', postal_code: '75011', city: 'Paris', country: 'FR' },
      billingAddress: null,
      termsAccepted: true,
    },
  ]);
  assert.deepEqual(calls.paid, [{ r: PAID, mismatch: null }]);
});

test('paiement : un montant ou une devise qui ne correspond pas au total est enregistré et signalé', async () => {
  for (const [over, expected] of [
    [{ amount_total: 100 }, { paidCents: 100, currency: 'eur' }],
    [{ currency: 'usd' }, { paidCents: 5590, currency: 'usd' }],
    [{ amount_total: null }, { paidCents: null, currency: 'eur' }],
  ] as const) {
    const { d, calls } = deps();
    assert.equal(await handleStripeEvent(event('checkout.session.completed', session(over)), d), 'paid');
    assert.equal(calls.markPaid.length, 1);
    assert.deepEqual(calls.paid, [{ r: PAID, mismatch: expected }]);
  }
  const message = paidMessage(PAID, { paidCents: 100, currency: 'eur' }).replace(/\u202f|\u00a0/g, ' ');
  assert.match(message, /\n⚠️ Stripe a encaissé 1,00 € au lieu de 55,90 € : vérifier le paiement avant de préparer\.$/);
  assert.match(paidMessage(PAID, { paidCents: 5590, currency: 'usd' }), /5590 centimes en USD/);
});

test('paiement : le nom et l’adresse de facturation de Stripe partent avec la commande (D28)', async () => {
  const { d, calls } = deps();
  const customer = {
    email: 'ada@exemple.fr',
    name: ' Ada Carte ',
    phone: null,
    address: { line1: '5 avenue du Client', line2: '', postal_code: '69001', city: 'Lyon', state: null, country: 'FR' },
  };
  await handleStripeEvent(event('checkout.session.completed', session({ customer_details: customer })), d);
  assert.deepEqual(calls.markPaid[0]?.billingAddress, {
    name: 'Ada Carte',
    line1: '5 avenue du Client',
    postal_code: '69001',
    city: 'Lyon',
    country: 'FR',
  });
  assert.equal(billingAddressOf(session({ customer_details: { ...customer, address: { country: 'FR' } } })), null, 'adresse incomplète');
});

test('paiement rejoué : rien ne repart', async () => {
  const { d, calls } = deps({ markPaid: async () => ({ changed: false }) });
  assert.equal(await handleStripeEvent(event('checkout.session.completed', session()), d), 'paid-already');
  assert.equal(calls.paid.length, 0);
});

test('session d’un autre usage du compte Liventure, ou non payée : ignorée', async () => {
  const { d, calls } = deps();
  assert.equal(await handleStripeEvent(event('checkout.session.completed', session({ metadata: { order_id: ORDER_ID } })), d), 'foreign');
  assert.equal(await handleStripeEvent(event('checkout.session.completed', session({ payment_status: 'unpaid' })), d), 'unpaid');
  assert.equal(calls.markPaid.length, 0);
});

test('retrait : sans adresse, nom de la carte, téléphone gardé', async () => {
  const { d, calls } = deps();
  await handleStripeEvent(
    event(
      'checkout.session.completed',
      session({ collected_information: null, customer_details: { email: 'b@x.fr', name: 'Bob', phone: '+33600000000' } }),
    ),
    d,
  );
  assert.equal(calls.markPaid[0]?.shippingAddress, null);
  assert.equal(calls.markPaid[0]?.name, 'Bob');
  assert.equal(calls.markPaid[0]?.phone, '+33600000000');
});

test('paiement sans adresse mail : erreur, pour que Stripe renvoie l’événement', async () => {
  const { d } = deps();
  await assert.rejects(
    handleStripeEvent(event('checkout.session.completed', session({ customer_details: { email: null } })), d),
  );
});

test('expiration : la commande est rendue, avec sa session', async () => {
  const { d, calls } = deps();
  assert.equal(await handleStripeEvent(event('checkout.session.expired', session({ payment_status: 'unpaid' })), d), 'released');
  assert.deepEqual(calls.release, [[ORDER_ID, 'cs_test_1']]);
});

test('remboursement : le total remboursé selon Stripe, puis Discord une seule fois', async () => {
  const refund: ShopRecordRefundResult = {
    changed: true,
    number: 'BP-0042',
    refunded_cents: 1000,
    full: false,
    credit_note_number: 'A-BENTO-2026-0001',
    credit_note_cents: 1000,
  };
  const { d, calls } = deps({ recordRefund: async (pi, a) => (calls.refund.push([pi, a]), refund) });
  const charge = { id: 'ch_1', object: 'charge', payment_intent: { id: 'pi_test_1' }, amount_refunded: 1000 };
  assert.equal(await handleStripeEvent(event('charge.refunded', charge), d), 'refunded');
  assert.deepEqual(calls.refund, [['pi_test_1', 1000]]);
  assert.equal(calls.refunded.length, 1);
});

test('un autre événement est ignoré', async () => {
  const { d } = deps();
  assert.equal(await handleStripeEvent(event('customer.created', {}), d), 'ignored');
});

test('shippingAddressOf : les champs remplis seulement', () => {
  assert.deepEqual(shippingAddressOf(session()), {
    name: 'Ada Lovelace',
    line1: '1 rue du Test',
    postal_code: '75011',
    city: 'Paris',
    country: 'FR',
  });
});

test('signature : un événement signé avec le secret passe, un autre secret est refusé', () => {
  const stripe = stripeFromEnv({ STRIPE_SECRET_KEY: 'sk_test_signature_seulement' });
  assert.ok(stripe);
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', type: 'checkout.session.expired', data: { object: {} } });
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_bon' });
  assert.equal(stripe.webhooks.constructEvent(payload, header, 'whsec_bon').id, 'evt_1');
  assert.throws(() => stripe.webhooks.constructEvent(payload, header, 'whsec_autre'));
  assert.throws(() => stripe.webhooks.constructEvent(payload.replace('evt_1', 'evt_2'), header, 'whsec_bon'));
});

test('messages Discord : jamais de nom ni d’adresse', () => {
  const paid = paidMessage(PAID);
  assert.equal(paid.replace(/\u202f|\u00a0/g, ' '), '🛍️ Commande BP-0042 : 2 articles, 55,90 €, envoi.');
  assert.match(
    paidMessage({ ...PAID, delivery: 'pickup', pickup_snapshot: { title: 'Japan Expo', date: '2027-07-03', place: '', stand: '' }, shortage: true }),
    /retrait à Japan Expo\.\n⚠️/,
  );
  const refund = refundMessage({
    changed: true,
    number: 'BP-0042',
    refunded_cents: 5590,
    full: true,
    credit_note_number: 'A-BENTO-2026-0002',
    credit_note_cents: 4590,
  });
  assert.equal(
    refund.replace(/\u202f|\u00a0/g, ' '),
    '💸 Remboursement BP-0042 : 45,90 €, avoir A-BENTO-2026-0002 (commande remboursée en entier).',
  );
});
