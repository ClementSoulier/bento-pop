import assert from 'node:assert/strict';
import { test } from 'node:test';

import { shopSaveErrorMessage, storagePathFromPublicUrl, visibleStock } from './catalog';

test('le stock vendable ignore les variantes masquées', () => {
  assert.equal(
    visibleStock([
      { stock: 3, archived: false },
      { stock: 5, archived: true },
      { stock: 0, archived: false },
    ]),
    3,
  );
  assert.equal(visibleStock([]), 0);
});

test('chemin d’un fichier du bucket, et rien pour une adresse d’ailleurs', () => {
  assert.equal(
    storagePathFromPublicUrl('https://supabase.bento-pop.com/storage/v1/object/public/shop-media/products/abc.webp'),
    'products/abc.webp',
  );
  assert.equal(
    storagePathFromPublicUrl('http://127.0.0.1:55521/storage/v1/object/public/shop-media/products/abc.webp?v=2'),
    'products/abc.webp',
  );
  assert.equal(storagePathFromPublicUrl('https://supabase.bento-pop.com/storage/v1/object/public/blog-media/a.webp'), null);
  assert.equal(storagePathFromPublicUrl('https://exemple.test/shop-media/products/abc.webp'), null);
  assert.equal(
    storagePathFromPublicUrl('https://x/storage/v1/object/public/shop-media/../blog-media/a.webp'),
    null,
  );
});

test('les refus de la base sont dits en français', () => {
  assert.match(shopSaveErrorMessage({ code: 'BPST1', message: 'x', details: 'M, L' }), /stock de « M, L » a changé/);
  assert.match(
    shopSaveErrorMessage({ code: '23505', message: 'duplicate key value violates unique constraint "shop_products_slug_key"' }),
    /slug est déjà pris/,
  );
  assert.match(
    shopSaveErrorMessage({ code: '23505', message: 'duplicate key value violates unique constraint "shop_variants_label_unique"' }),
    /même libellé/,
  );
  assert.equal(shopSaveErrorMessage({ code: 'XX000', message: 'autre' }), 'autre');
});
