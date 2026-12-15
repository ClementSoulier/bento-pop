import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { panelParent } from './panel-parent';

describe('panelParent', () => {
  it('pose l’écran qui porte la feuille quand elle est seule', () => {
    assert.equal(panelParent(['search-modal'], 1), '/(tabs)/compose');
    assert.equal(panelParent(['comments', '[bentoId]'], 1), '/(tabs)/table');
    assert.equal(panelParent(['whys', '[bentoId]'], 1), '/(tabs)/profile');
    assert.equal(panelParent(['likes', '[bentoId]'], 1), '/(tabs)/profile');
  });

  it('ne touche à rien quand un écran est déjà derrière', () => {
    assert.equal(panelParent(['search-modal'], 2), null);
  });

  it('laisse les pages, et la feuille d’un code qui a son propre fond', () => {
    assert.equal(panelParent(['(tabs)', 'table'], 1), null);
    assert.equal(panelParent(['u', '[pseudo]'], 1), null);
    assert.equal(panelParent(['vignette', '[code]'], 1), null);
    assert.equal(panelParent([], 1), null);
    assert.equal(panelParent(['constructor'], 1), null);
  });
});
