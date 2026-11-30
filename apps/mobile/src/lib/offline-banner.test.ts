import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { textStyle } from '@/design/type';
import {
  OFFLINE_BANNER_MIN_HEIGHT,
  OFFLINE_BANNER_PADDING,
  offlineBannerHeight,
} from './offline-banner';

describe('la hauteur du bandeau hors connexion (chantier 33, D9)', () => {
  it('fait 36 à la taille par défaut, comme le Banner du design et t07', () => {
    assert.equal(offlineBannerHeight(1), OFFLINE_BANNER_MIN_HEIGHT);
  });

  it('grandit avec sa ligne quand elle ne tient plus dans les 36', () => {
    const line = textStyle('subhead', 2, 500).lineHeight;
    assert.ok(line + 2 * OFFLINE_BANNER_PADDING > OFFLINE_BANNER_MIN_HEIGHT);
    assert.equal(offlineBannerHeight(2), line + 2 * OFFLINE_BANNER_PADDING);
  });

  it('ne rétrécit jamais sous 36, même petite', () => {
    assert.equal(offlineBannerHeight(0.8), OFFLINE_BANNER_MIN_HEIGHT);
  });
});
