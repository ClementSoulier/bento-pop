import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { unknownLinkView } from './unknown-link';

describe('une adresse que cette version ne connaît pas (chantier 49, D2)', () => {
  it('le store a plus récent : « Mettre à jour » d’abord, l’app ensuite', () => {
    const view = unknownLinkView({ pathname: '/echange/abc', updateAvailable: true });
    assert.equal(view.update, 'Mettre à jour');
    assert.equal(view.back, 'Revenir à l’app');
    assert.ok(view.message.includes('dernière version'));
  });

  it('app à jour, un lien de l’app : il viendra avec la prochaine', () => {
    for (const pathname of ['/echange/abc', '/Echange/ABC']) {
      const view = unknownLinkView({ pathname, updateAvailable: false });
      assert.equal(view.update, null);
      assert.ok(view.message.includes('prochaine mise à jour'), pathname);
    }
  });

  it('app à jour, une adresse au hasard : un lien mal copié', () => {
    for (const pathname of ['/nimporte', '/echanges', '/']) {
      const view = unknownLinkView({ pathname, updateAvailable: false });
      assert.ok(view.message.includes('mal copié'), pathname);
    }
  });

  it('sur le web, toujours la dernière version : rien à attendre', () => {
    const view = unknownLinkView({
      pathname: '/echange/abc',
      updateAvailable: false,
      alwaysLatest: true,
    });
    assert.ok(view.message.includes('mal copié'));
  });
});
