import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addToCart, cartCount, parseCart, removeLine, setQuantity } from './cart';

const v = (n: number) => `00000000-0000-4000-a000-${String(n).padStart(12, '0')}`;

test('un panier abîmé se relit sans planter', () => {
  assert.deepEqual(parseCart(null), []);
  assert.deepEqual(parseCart('{"oups"'), []);
  assert.deepEqual(parseCart({ variantId: v(1), quantity: 1 }), []);
  assert.deepEqual(
    parseCart([
      { variantId: v(1), quantity: 2 },
      { variantId: 'pas-un-uuid', quantity: 1 },
      { variantId: v(2), quantity: 0 },
      { variantId: v(3), quantity: -4 },
      { variantId: v(4), quantity: 'deux' },
      { variantId: v(5), quantity: Number.NaN },
      null,
      42,
    ]),
    [{ variantId: v(1), quantity: 2 }],
  );
});

test('les doublons s’additionnent, plafonnés à 10 ; les décimales sont coupées', () => {
  assert.deepEqual(
    parseCart([
      { variantId: v(1), quantity: 3 },
      { variantId: v(1).toUpperCase(), quantity: 4 },
      { variantId: v(2), quantity: 2.9 },
    ]),
    [
      { variantId: v(1), quantity: 5 },
      { variantId: v(2), quantity: 2 },
    ],
  );
});

test('20 lignes au plus : la 21e variante est ignorée, pas une de plus d’une ligne existante', () => {
  const full = Array.from({ length: 20 }, (_, i) => ({ variantId: v(i + 1), quantity: 1 }));
  const cart = addToCart(parseCart(full), v(99), 1);
  assert.equal(cart.length, 20);
  assert.equal(
    cart.some((line) => line.variantId === v(99)),
    false,
  );
  const more = addToCart(cart, v(1), 2);
  assert.equal(more.find((line) => line.variantId === v(1))?.quantity, 3);
});

test('ajouter, changer une quantité, retirer, compter', () => {
  let cart = addToCart([], v(1), 2);
  cart = addToCart(cart, v(2), 1);
  cart = addToCart(cart, v(1), 1);
  assert.equal(cartCount(cart), 4);
  cart = setQuantity(cart, v(1), 12);
  assert.equal(cart.find((line) => line.variantId === v(1))?.quantity, 5);
  cart = setQuantity(cart, v(2), 0);
  assert.deepEqual(cart, [{ variantId: v(1), quantity: 5 }]);
  assert.deepEqual(removeLine(cart, v(1)), []);
});
