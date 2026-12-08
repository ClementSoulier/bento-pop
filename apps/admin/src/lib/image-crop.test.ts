import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hasTransparentPixel, isPngSignature } from './image-crop';

describe('isPngSignature', () => {
  it('reconnaît les huit octets d’un PNG', () => {
    assert.ok(isPngSignature([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]));
  });

  it('refuse un JPEG, un WebP ou un fichier trop court', () => {
    assert.equal(isPngSignature([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]), false);
    assert.equal(isPngSignature([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0]), false);
    assert.equal(isPngSignature([0x89, 0x50, 0x4e]), false);
  });
});

describe('hasTransparentPixel', () => {
  it('trouve un pixel qui n’est pas tout à fait opaque', () => {
    assert.ok(hasTransparentPixel([255, 0, 0, 255, 0, 0, 0, 0]));
    assert.ok(hasTransparentPixel([255, 0, 0, 255, 9, 9, 9, 254]));
  });

  it('refuse une image toute opaque, même blanche', () => {
    assert.equal(hasTransparentPixel([255, 255, 255, 255, 0, 0, 0, 255]), false);
    assert.equal(hasTransparentPixel([]), false);
  });
});
