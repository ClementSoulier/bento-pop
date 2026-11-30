import assert from 'node:assert/strict';
import { test } from 'node:test';

import { issuesByPath, shopProductSchema, shopSettingsSchema, type ShopProductPayload } from './schemas';

const PHOTO = { url: 'https://exemple.test/a.webp', alt: 'Le t-shirt de face', width: 1600, height: 1600 };

const base = (over: Partial<ShopProductPayload> = {}): ShopProductPayload => ({
  slug: 't-shirt-popy',
  name: 'T-shirt Popy',
  price_cents: 2500,
  status: 'draft',
  seo_description: '',
  description: { type: 'doc', content: [] },
  images: [],
  variants: [{ label: 'M', stock: 3, archived: false }],
  ...over,
});

function errors(payload: ShopProductPayload): Record<string, string> {
  const result = shopProductSchema.safeParse(payload);
  return result.success ? {} : issuesByPath(result.error);
}

test('un brouillon sans photo s’enregistre', () => {
  assert.deepEqual(errors(base()), {});
});

test('en ligne, il faut une photo et une variante visible', () => {
  const e = errors(base({ status: 'published', variants: [{ label: 'M', stock: 3, archived: true }] }));
  assert.match(e.images ?? '', /au moins une photo/);
  assert.match(e.variants ?? '', /variante visible/);
  assert.deepEqual(errors(base({ status: 'published', images: [PHOTO] })), {});
});

test('deux variantes visibles du même nom, à la casse près, sont refusées ; une masquée non', () => {
  const twice = base({
    variants: [
      { label: 'M', stock: 1, archived: false },
      { label: ' m ', stock: 1, archived: false },
    ],
  });
  assert.match(errors(twice)['variants.1.label'] ?? '', /Deux variantes visibles/);
  const hidden = base({
    variants: [
      { label: 'M', stock: 1, archived: true },
      { label: 'M', stock: 1, archived: false },
    ],
  });
  assert.deepEqual(errors(hidden), {});
});

test('il faut au moins une variante', () => {
  assert.match(errors(base({ variants: [] })).variants ?? '', /au moins une variante/);
});

test('slug, prix, stock et photos hors des clous', () => {
  assert.match(errors(base({ slug: 'T-Shirt' })).slug ?? '', /minuscules/);
  assert.match(errors(base({ slug: 'panier' })).slug ?? '', /réservé/);
  assert.match(errors(base({ price_cents: 0 })).price_cents ?? '', /Prix requis/);
  assert.match(errors(base({ price_cents: 100_001 })).price_cents ?? '', /1 000 €/);
  assert.match(errors(base({ price_cents: 25.5 })).price_cents ?? '', /Prix invalide/);
  assert.match(
    errors(base({ variants: [{ label: 'M', stock: -1, archived: false }] }))['variants.0.stock'] ?? '',
    /sous zéro/,
  );
  assert.match(errors(base({ images: [{ ...PHOTO, alt: ' ' }] }))['images.0.alt'] ?? '', /texte alternatif/);
  assert.match(errors(base({ images: Array.from({ length: 7 }, () => PHOTO) })).images ?? '', /6 photos/);
});

test('réglages : un seuil de gratuité sans forfait n’a pas de sens', () => {
  const ok = {
    is_open: true,
    shipping_fee_cents: 590,
    free_shipping_from_cents: 5000,
    shipping_delay_label: 'Expédié sous 5 jours ouvrés',
    pickup_cutoff_days: 3,
  };
  assert.equal(shopSettingsSchema.safeParse(ok).success, true);
  assert.equal(shopSettingsSchema.safeParse({ ...ok, free_shipping_from_cents: null, shipping_fee_cents: 0 }).success, true);
  const result = shopSettingsSchema.safeParse({ ...ok, shipping_fee_cents: 0 });
  assert.equal(result.success, false);
  assert.match(result.success ? '' : (issuesByPath(result.error).free_shipping_from_cents ?? ''), /déjà gratuit/);
  assert.equal(shopSettingsSchema.safeParse({ ...ok, shipping_delay_label: ' ' }).success, false);
  assert.equal(shopSettingsSchema.safeParse({ ...ok, pickup_cutoff_days: 31 }).success, false);
});
