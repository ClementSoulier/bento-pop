import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tradeLink, vignetteLink } from './link-sheet';

test('un second lien réutilise celui de devant, et seulement celui-là', () => {
  assert.equal(vignetteLink.id(), undefined);
  vignetteLink.setOnTop(true);
  assert.equal(vignetteLink.id(), 'vignette');
  assert.equal(tradeLink.id(), undefined);
  vignetteLink.setOnTop(false);
  assert.equal(vignetteLink.id(), undefined);
  tradeLink.setOnTop(true);
  assert.equal(tradeLink.id(), 'echange');
  tradeLink.setOnTop(false);
});
