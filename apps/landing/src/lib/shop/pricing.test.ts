import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  addDays,
  firstPickupDate,
  formatEuros,
  formatEventDate,
  missingForFreeShipping,
  parisToday,
  shippingCents,
  stockLabel,
  vatIncludedCents,
} from './pricing';

const SETTINGS = { feeCents: 590, freeFromCents: 5000 };

test('port : forfait, offert au seuil, nul en retrait', () => {
  assert.equal(shippingCents(300, SETTINGS, { kind: 'shipping' }), 590);
  assert.equal(shippingCents(4999, SETTINGS, { kind: 'shipping' }), 590);
  assert.equal(shippingCents(5000, SETTINGS, { kind: 'shipping' }), 0);
  assert.equal(shippingCents(300, SETTINGS, { kind: 'pickup', eventId: 'x' }), 0);
  assert.equal(shippingCents(99999, { feeCents: 590, freeFromCents: null }, { kind: 'shipping' }), 590);
});

test('TVA comprise : les mêmes chiffres que la base (883 sur 53 €, 148 sur 8,90 €)', () => {
  assert.equal(vatIncludedCents(5300), 883);
  assert.equal(vatIncludedCents(890), 148);
  assert.equal(vatIncludedCents(0), 0);
});

test('ce qu’il manque pour l’envoi offert', () => {
  assert.equal(missingForFreeShipping(3000, SETTINGS), 2000);
  assert.equal(missingForFreeShipping(5000, SETTINGS), null);
  assert.equal(missingForFreeShipping(3000, { feeCents: 590, freeFromCents: null }), null);
  assert.equal(missingForFreeShipping(3000, { feeCents: 0, freeFromCents: 5000 }), null);
});

test('stock affiché : épuisé, plus que N jusqu’à 3, rien au-delà', () => {
  assert.equal(stockLabel(0), 'Épuisé');
  assert.equal(stockLabel(-1), 'Épuisé');
  assert.equal(stockLabel(1), 'Plus que 1');
  assert.equal(stockLabel(3), 'Plus que 3');
  assert.equal(stockLabel(4), null);
});

test('le jour à Paris, et le premier jour de retrait possible', () => {
  // 23 h 30 à Paris le 30 novembre = 22 h 30 UTC : encore le 30 à Paris.
  assert.equal(parisToday(new Date('2026-11-30T22:30:00Z')), '2026-11-30');
  // Minuit et demi à Paris le 1er décembre = 23 h 30 UTC la veille.
  assert.equal(parisToday(new Date('2026-11-30T23:30:00Z')), '2026-12-01');
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(firstPickupDate(3, new Date('2026-11-30T10:00:00Z')), '2026-12-03');
});

test('affichage des montants et des dates', () => {
  assert.equal(formatEuros(2590).replace(/\s/g, ' '), '25,90 €');
  assert.equal(formatEventDate('2027-07-03'), 'samedi 3 juillet');
});
