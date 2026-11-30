import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addressLines,
  deliveryLabel,
  laPosteTrackingUrl,
  normalizeTracking,
  orderSteps,
  orderView,
  stepSendsMail,
  stripePaymentUrl,
  undoTarget,
} from './orders';

test('les étapes proposées suivent le mode de livraison, comme la garde de la base', () => {
  assert.deepEqual(orderSteps('paid', 'shipping'), [{ kind: 'ship' }]);
  assert.deepEqual(orderSteps('paid', 'pickup'), [{ kind: 'ready' }]);
  assert.deepEqual(orderSteps('ready', 'pickup').map((s) => s.kind), ['hand', 'undo']);
  assert.deepEqual(orderSteps('shipped', 'shipping').map((s) => s.kind), ['undo']);
  assert.deepEqual(orderSteps('handed', 'pickup'), [{ kind: 'undo', to: 'ready', label: 'Annuler la remise' }]);
  for (const status of ['pending', 'expired', 'refunded'] as const) {
    assert.deepEqual(orderSteps(status, 'shipping'), [], status);
  }
});

test('revenir d’un cran, et les étapes qui envoient un mail', () => {
  assert.equal(undoTarget('shipped'), 'paid');
  assert.equal(undoTarget('ready'), 'paid');
  assert.equal(undoTarget('handed'), 'ready');
  assert.equal(undoTarget('paid'), null);
  assert.equal(undoTarget('refunded'), null);
  assert.equal(stepSendsMail('shipped'), true);
  assert.equal(stepSendsMail('ready'), true);
  assert.equal(stepSendsMail('handed'), false);
});

test('vue de la liste : « À préparer » par défaut, jamais les paniers en cours', () => {
  assert.equal(orderView(undefined).value, 'a-preparer');
  assert.equal(orderView('n-importe-quoi').value, 'a-preparer');
  assert.deepEqual([...orderView('toutes').statuses], ['paid', 'shipped', 'ready', 'handed', 'refunded']);
});

test('numéro de suivi saisi à la main', () => {
  assert.equal(normalizeTracking(' 6a 1234 5678 901 '), '6A12345678901');
  assert.equal(normalizeTracking('6A-1234.5678901'), '6A12345678901');
  assert.equal(normalizeTracking('court'), null);
  assert.equal(normalizeTracking('6A12345678901<script>'), null);
  assert.equal(laPosteTrackingUrl('6A12345678901'), 'https://www.laposte.fr/outils/suivre-vos-envois?code=6A12345678901');
});

test('liens et libellés', () => {
  assert.equal(stripePaymentUrl('pi_123'), 'https://dashboard.stripe.com/payments/pi_123');
  assert.equal(stripePaymentUrl(null), null);
  assert.equal(deliveryLabel('shipping', null), 'Envoi');
  assert.equal(
    deliveryLabel('pickup', { title: 'Japan Expo', date: '2027-07-03', place: 'Villepinte', stand: 'B12' }),
    'Retrait à Japan Expo, samedi 3 juillet 2027',
  );
  assert.deepEqual(
    addressLines({ name: 'Ada Test', line1: '1 rue du Test', line2: null, postal_code: '75001', city: 'Paris', country: 'FR' }),
    ['Ada Test', '1 rue du Test', '75001 Paris'],
  );
  assert.deepEqual(addressLines(null), []);
});
