import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { purgePlan } from './revalidate-plan';

describe('ce que purge un chemin reçu (chantier 49)', () => {
  it('la page d’un compte emporte les boîtes partagées', () => {
    assert.deepEqual(purgePlan(['/u/keremasan', '/u/keremasan/noel', '/sitemap.xml']), [
      { path: '/u/keremasan' },
      { path: '/boite/[pseudo]/[serie]', type: 'page' },
      { path: '/u/keremasan/noel' },
      { path: '/sitemap.xml' },
    ]);
  });

  it('les autres chemins se purgent seuls, une fois chacun', () => {
    assert.deepEqual(purgePlan(['/emissions/foo', '/emissions/foo', '/']), [
      { path: '/emissions/foo' },
      { path: '/' },
    ]);
  });
});
