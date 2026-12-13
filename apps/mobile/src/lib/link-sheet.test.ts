import assert from 'node:assert/strict';
import { test } from 'node:test';
import { linkSheetId, setLinkSheetOnTop } from './link-sheet';

test('un second lien réutilise la feuille devant, et seulement celle-là', () => {
  assert.equal(linkSheetId(), undefined);
  setLinkSheetOnTop(true);
  assert.equal(linkSheetId(), 'vignette');
  setLinkSheetOnTop(false);
  assert.equal(linkSheetId(), undefined);
});
