import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NO_VIEWER, isViewerAccount } from './viewer-account';

/**
 * Qui regarde, écarté des listes des autres (retour de recette de la 2.0.0,
 * 1er décembre 2026). Les listes elles-mêmes sont testées dans `search.test.ts`
 * et `matches.test.ts`.
 */
describe('isViewerAccount', () => {
  const me = { userId: 'u-kere', pseudo: 'keremasan' };

  it('reconnaît son compte par son identifiant', () => {
    assert.equal(isViewerAccount(me, { userId: 'u-kere', pseudo: 'keremasan' }), true);
  });

  it('suit le compte et non le pseudo quand les deux côtés ont un identifiant', () => {
    // Un pseudo changé, que le profil de la session ne sait pas encore.
    assert.equal(isViewerAccount(me, { userId: 'u-kere', pseudo: 'nouveau' }), true);
    // Son ancien pseudo, repris depuis par quelqu'un d'autre.
    assert.equal(isViewerAccount(me, { userId: 'u-autre', pseudo: 'keremasan' }), false);
  });

  it('se rabat sur le pseudo, sans casse, pour une ligne sans compte', () => {
    assert.equal(isViewerAccount(me, { userId: null, pseudo: 'KereMasan' }), true);
    assert.equal(isViewerAccount(me, { pseudo: 'keremasan' }), true);
    assert.equal(isViewerAccount(me, { userId: null, pseudo: 'bensys' }), false);
  });

  it('se rabat sur le pseudo quand la session n’a pas encore son compte', () => {
    assert.equal(isViewerAccount({ userId: null, pseudo: 'keremasan' }, { userId: 'u-kere', pseudo: 'keremasan' }), true);
  });

  it('ne reconnaît personne sans session, ni avant le profil', () => {
    assert.equal(isViewerAccount(NO_VIEWER, { userId: 'u-kere', pseudo: 'keremasan' }), false);
    assert.equal(isViewerAccount(NO_VIEWER, { userId: null, pseudo: 'keremasan' }), false);
    // Un compte anonyme, sans profil ni pseudo : son identifiant n'écarte
    // que lui, et aucun pseudo d'un autre.
    assert.equal(isViewerAccount({ userId: 'u-anonyme', pseudo: null }, { userId: null, pseudo: 'keremasan' }), false);
    assert.equal(isViewerAccount({ userId: 'u-anonyme', pseudo: null }, { userId: 'u-kere', pseudo: 'keremasan' }), false);
  });
});
