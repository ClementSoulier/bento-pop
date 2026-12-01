import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ShopReserveResult } from '@bento-pop/supabase/types';

import {
  CHECKOUT_SOURCE,
  checkoutBranding,
  checkoutSessionParams,
  lineName,
  parseCheckoutRequest,
  refusalOf,
  sessionExpiresAt,
} from './checkout';

const V1 = '00000000-0000-4000-b000-000000000001';
const EV = '00000000-0000-4000-c000-000000000001';

type Reserved = Extract<ShopReserveResult, { ok: true }>;

/** Un texte personnalisé de Checkout, qui peut valoir `''` pour l'effacer. */
const messageOf = (v: unknown) => (v && typeof v === 'object' && 'message' in v ? String(v.message) : '');

const SHIPPING: Reserved = {
  ok: true,
  order_id: '11111111-1111-4111-8111-111111111111',
  number: 'BP-0042',
  expires_at: '2026-11-30T17:31:00Z',
  delivery: 'shipping',
  pickup_snapshot: null,
  subtotal_cents: 5000,
  shipping_cents: 590,
  total_cents: 5590,
  vat_cents: 932,
  lines: [
    {
      variant_id: V1,
      product_id: 'p1',
      product_name: 'T-shirt Popy',
      variant_label: 'M',
      unit_price_cents: 2500,
      quantity: 2,
      image_url: 'https://supabase.bento-pop.com/storage/v1/object/public/shop-media/products/a.webp',
    },
  ],
};

test('parseCheckoutRequest : lignes nettoyées, envoi ou retrait sur un événement valide', () => {
  assert.deepEqual(parseCheckoutRequest({ lines: [{ variantId: V1, quantity: 2 }], delivery: { kind: 'shipping' } }), {
    lines: [{ variantId: V1, quantity: 2 }],
    delivery: { kind: 'shipping' },
  });
  assert.deepEqual(
    parseCheckoutRequest({ lines: [{ variantId: V1, quantity: 1 }], delivery: { kind: 'pickup', eventId: EV } })?.delivery,
    { kind: 'pickup', eventId: EV },
  );
  assert.equal(parseCheckoutRequest({ lines: [], delivery: { kind: 'shipping' } }), null, 'panier vide');
  assert.equal(parseCheckoutRequest({ lines: [{ variantId: V1, quantity: 1 }] }), null, 'sans mode');
  assert.equal(parseCheckoutRequest({ lines: [{ variantId: V1, quantity: 1 }], delivery: { kind: 'pickup', eventId: 'x' } }), null);
  assert.equal(parseCheckoutRequest('nimporte'), null);
});

test('lineName : la taille entre parenthèses, rien pour une taille unique', () => {
  assert.equal(lineName('T-shirt Popy', 'M'), 'T-shirt Popy (M)');
  assert.equal(lineName('Stickers', 'Taille unique'), 'Stickers');
});

test('sessionExpiresAt : au moins 31 minutes après la création, la réservation sinon', () => {
  const now = new Date('2026-11-30T17:00:30Z');
  assert.equal(sessionExpiresAt('2026-11-30T17:31:00Z', now), Date.parse('2026-11-30T17:31:30Z') / 1000);
  assert.equal(sessionExpiresAt('2026-11-30T17:45:00Z', now), Date.parse('2026-11-30T17:45:00Z') / 1000);
});

test('checkoutSessionParams : envoi, prix de la base, adresse en France, port, CGV en français', () => {
  const p = checkoutSessionParams(SHIPPING, { siteUrl: 'https://bento-pop.com/', now: new Date('2026-11-30T17:00:00Z') });
  assert.equal(p.mode, 'payment');
  assert.equal(p.locale, 'fr');
  assert.deepEqual(p.allowed_payment_method_types, ['card']);
  assert.deepEqual(p.metadata, { source: CHECKOUT_SOURCE, order_id: SHIPPING.order_id, number: 'BP-0042' });
  assert.equal(p.client_reference_id, 'BP-0042');
  assert.deepEqual(p.line_items, [
    {
      quantity: 2,
      price_data: {
        currency: 'eur',
        unit_amount: 2500,
        product_data: { name: 'T-shirt Popy (M)', images: [SHIPPING.lines[0]!.image_url!] },
      },
    },
  ]);
  assert.deepEqual(p.shipping_address_collection, { allowed_countries: ['FR'] });
  assert.equal(p.shipping_options?.[0]?.shipping_rate_data?.fixed_amount?.amount, 590);
  assert.equal(p.phone_number_collection, undefined, 'pas de téléphone pour un envoi');
  assert.deepEqual(p.consent_collection, { terms_of_service: 'required' });
  assert.equal(p.billing_address_collection, 'required', 'adresse de facturation pour la facture (D28)');
  assert.match(messageOf(p.custom_text?.terms_of_service_acceptance), /\(https:\/\/bento-pop\.com\/cgv\)/);
  assert.equal(p.success_url, 'https://bento-pop.com/boutique/merci?session_id={CHECKOUT_SESSION_ID}');
  assert.equal(p.cancel_url, 'https://bento-pop.com/boutique/panier');
  assert.equal(p.expires_at, Date.parse('2026-11-30T17:31:00Z') / 1000);
});

test('checkoutSessionParams : retrait sans adresse ni port, téléphone demandé ; photo locale écartée', () => {
  const pickup: Reserved = {
    ...SHIPPING,
    delivery: 'pickup',
    shipping_cents: 0,
    total_cents: 5000,
    pickup_snapshot: { title: 'Japan Expo', date: '2027-07-03', place: 'Villepinte', stand: 'B-12' },
    lines: [{ ...SHIPPING.lines[0]!, image_url: 'http://127.0.0.1:55521/storage/a.webp' }],
  };
  const p = checkoutSessionParams(pickup, { siteUrl: 'https://bento-pop.com' });
  assert.equal(p.shipping_address_collection, undefined);
  assert.equal(p.shipping_options, undefined);
  assert.deepEqual(p.phone_number_collection, { enabled: true });
  assert.equal(p.billing_address_collection, 'required', 'un retrait aussi a son adresse sur la facture');
  assert.match(messageOf(p.custom_text?.submit), /Japan Expo, le samedi 3 juillet\./);
  assert.equal('images' in (p.line_items?.[0]?.price_data?.product_data ?? {}), false);
});

test('checkoutSessionParams : envoi offert nommé comme tel', () => {
  const p = checkoutSessionParams({ ...SHIPPING, shipping_cents: 0 }, { siteUrl: 'https://bento-pop.com' });
  assert.equal(p.shipping_options?.[0]?.shipping_rate_data?.display_name, 'Envoi offert, La Poste');
});

test('refusalOf : le stock manquant par variante, ou la raison', () => {
  assert.deepEqual(refusalOf({ ok: false, error: 'stock', problems: [{ variant_id: V1, requested: 3, available: 1 }] }), {
    error: 'stock',
    problems: [{ variantId: V1, requested: 3, available: 1 }],
  });
  assert.deepEqual(refusalOf({ ok: false, error: 'closed' }), { error: 'closed' });
});

test('checkoutBranding : Bento Pop, jaune et rouge ; logo et Popy seulement en https', () => {
  assert.deepEqual(checkoutBranding('https://bento-pop.com/'), {
    display_name: 'Bento Pop',
    background_color: '#fbbf24',
    button_color: '#e63946',
    border_style: 'rounded',
    logo: { type: 'url', url: 'https://bento-pop.com/newsletter/logo-bento-pop.png' },
    icon: { type: 'url', url: 'https://bento-pop.com/newsletter/popy-content.png' },
  });
  const local = checkoutBranding('http://127.0.0.1:3221');
  assert.equal(local.logo, undefined);
  assert.equal(local.display_name, 'Bento Pop');
  assert.deepEqual(checkoutSessionParams(SHIPPING, { siteUrl: 'https://bento-pop.com' }).branding_settings, checkoutBranding('https://bento-pop.com'));
});
