import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pageCode, storeChoice } from './page';

/**
 * Chantier 48 (§7) : la page `/vignette/<code>` lit le lien comme l'app
 * (`codeFromLink` du 45) et propose le store du téléphone.
 */

describe('pageCode', () => {
  it('nettoie le code comme l’app et l’écrit comme la carte', () => {
    assert.deepEqual(pageCode('k7mx-2qpa'), {
      code: 'K7MX2QPA',
      display: 'K7MX-2QPA',
      spoken: 'K 7 M X 2 Q P A',
    });
    assert.deepEqual(pageCode('G%C3%A9n%C3%A9rique'), {
      code: 'GENERIQUE',
      display: 'GENERIQUE',
      spoken: 'G E N E R I Q U E',
    });
    // Un mot de l'émission de huit lettres ne se coupe pas.
    assert.equal(pageCode('onigiris')?.display, 'ONIGIRIS');
  });

  it('rien pour un lien qui ne peut pas être un code : la page 404', () => {
    assert.equal(pageCode('K7M'), null);
    assert.equal(pageCode('ABCDEFGHJKLMN'), null);
    assert.equal(pageCode('%E0%A4%A'), null);
    assert.equal(pageCode('---'), null);
  });
});

describe('storeChoice', () => {
  it('le store du téléphone, les deux ailleurs', () => {
    assert.equal(
      storeChoice(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      ),
      'ios',
    );
    assert.equal(
      storeChoice(
        'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36',
      ),
      'android',
    );
    assert.equal(
      storeChoice(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      ),
      'both',
    );
    assert.equal(storeChoice(null), 'both');
    assert.equal(storeChoice(''), 'both');
  });
});
