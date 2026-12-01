import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { useAccountChoice } from './account-choice';

/**
 * Le bento demandé à une page de compte déjà ouverte, que la navigation y
 * ramène (D4 du retour de recette de la 2.0.0) : la page qu'il vise le prend
 * une fois, les autres le laissent.
 */
describe('useAccountChoice', () => {
  beforeEach(() => useAccountChoice.setState({ pending: null }));

  it('rend le choix à la page du compte visé, une seule fois', () => {
    useAccountChoice.getState().request({ pseudo: 'theo.pixel', slug: 'rec-deux' });
    assert.deepEqual(useAccountChoice.getState().take('theo.pixel'), {
      pseudo: 'theo.pixel',
      slug: 'rec-deux',
    });
    assert.equal(useAccountChoice.getState().take('theo.pixel'), null);
  });

  it('le laisse à la page d’un autre compte', () => {
    useAccountChoice.getState().request({ pseudo: 'theo.pixel', slug: null });
    assert.equal(useAccountChoice.getState().take('lea.cine'), null);
    assert.deepEqual(useAccountChoice.getState().pending, { pseudo: 'theo.pixel', slug: null });
  });

  it('compare les pseudos sans casse, comme les liens', () => {
    useAccountChoice.getState().request({ pseudo: 'Theo.Pixel', slug: null });
    assert.deepEqual(useAccountChoice.getState().take(' theo.pixel '), { pseudo: 'Theo.Pixel', slug: null });
  });
});
