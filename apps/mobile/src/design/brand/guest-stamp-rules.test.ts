import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECK_POINTS, SEAL_PATH, STAMP_HIT, stampHitSlop, stampSize } from './guest-stamp-rules';

describe('le tampon d’invité (D21)', () => {
  it('a la taille du texte qu’il suit, un peu plus', () => {
    assert.equal(stampSize(16, 1), 17);
    assert.equal(stampSize(22, 1), 23);
  });

  it('grandit avec la taille du texte, plafonnée à 130 %', () => {
    assert.equal(stampSize(16, 1.2), 20);
    assert.equal(stampSize(16, 1.3), 22);
    assert.equal(stampSize(16, 2), 22);
  });

  it('se touche sur 44 points, quelle que soit sa taille', () => {
    for (const size of [17, 22, 30]) {
      assert.ok(size + 2 * stampHitSlop(size) >= STAMP_HIT, String(size));
    }
    assert.equal(stampHitSlop(80), 0);
  });

  it('a le même dessin que sur le web', () => {
    const web = readFileSync(
      join(process.cwd(), '..', 'landing', 'src', 'components', 'bento', 'GuestStamp.tsx'),
      'utf8',
    );
    assert.ok(web.includes(SEAL_PATH), 'le contour du sceau diffère du web');
    assert.ok(web.includes(`'${CHECK_POINTS}'`), 'la coche diffère du web');
  });
});
