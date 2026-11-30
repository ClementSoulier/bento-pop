import assert from 'node:assert/strict';
import { test } from 'node:test';

import { descriptionText, mapProduct, mapSummary, truncate, type DbProductRow } from './catalog';

const ROW: DbProductRow = {
  id: 'p1',
  slug: 't-shirt-popy',
  name: 'T-shirt Popy',
  price_cents: 2500,
  description: {
    type: 'doc',
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Coton bio,' }, { type: 'hardBreak' }, { type: 'text', text: 'imprimé en France.' }] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Lavage à 30 °C' }] }] }] },
    ],
  },
  seo_description: '  ',
  updated_at: '2026-11-30T10:00:00Z',
  shop_product_images: [
    { url: 'https://x/2.webp', alt: 'Dos', width: 1600, height: 1600, display_order: 1 },
    { url: 'https://x/1.webp', alt: null, width: 1600, height: 1600, display_order: 0 },
  ],
  shop_variants: [
    { id: 'v-l', label: 'L', stock: 2, display_order: 2 },
    { id: 'v-s', label: 'S', stock: 3, display_order: 0 },
    { id: 'v-m', label: 'M', stock: -1, display_order: 1 },
  ],
};

test('photos et variantes dans l’ordre du BO, stock jamais négatif', () => {
  const p = mapProduct(ROW);
  assert.deepEqual(p.images.map((i) => i.url), ['https://x/1.webp', 'https://x/2.webp']);
  assert.equal(p.images[0]?.alt, '');
  assert.deepEqual(p.variants.map((v) => `${v.label}:${v.stock}`), ['S:3', 'M:0', 'L:2']);
  assert.equal(p.stock, 5);
  assert.equal(p.cover?.url, 'https://x/1.webp');
  assert.equal(p.seoDescription, null);
});

test('une fiche sans photo ni variante reste affichable', () => {
  const s = mapSummary({ ...ROW, shop_product_images: null, shop_variants: [] });
  assert.equal(s.cover, null);
  assert.equal(s.stock, 0);
  assert.deepEqual(mapProduct({ ...ROW, description: 'pas un document' }).description, { type: 'doc', content: [] });
});

test('texte de la description pour les métadonnées, coupé sur un mot', () => {
  assert.equal(descriptionText(mapProduct(ROW).description), 'Coton bio, imprimé en France. Lavage à 30 °C');
  assert.equal(truncate('un deux trois quatre', 12), 'un deux…');
  assert.equal(truncate('court', 12), 'court');
});
