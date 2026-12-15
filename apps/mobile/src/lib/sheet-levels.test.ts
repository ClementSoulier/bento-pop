import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { splitAtSheet } from './sheet-levels';

const SHEETS = new Set(['comments', 'report', 'search-modal']);
const split = (...routes: string[]) => splitAtSheet(routes, (route) => SHEETS.has(route));

describe('splitAtSheet', () => {
  it('laisse une pile sans feuille telle quelle', () => {
    assert.deepEqual(split('tabs', 'u', 'follows'), {
      level: ['tabs', 'u', 'follows'],
      nested: [],
    });
  });

  it('une feuille ouvre toujours son étage, même sans page au-dessus', () => {
    assert.deepEqual(split('tabs', 'u', 'comments'), {
      level: ['tabs', 'u', 'comments'],
      nested: ['comments'],
    });
  });

  it('les pages ouvertes depuis une feuille vont dans son étage', () => {
    assert.deepEqual(split('tabs', 'u', 'comments', 'u2', 'follows'), {
      level: ['tabs', 'u', 'comments'],
      nested: ['comments', 'u2', 'follows'],
    });
  });

  it("une feuille ouverte depuis une autre attend l'étage suivant", () => {
    const first = split('tabs', 'comments', 'u', 'report', 'u2');
    assert.deepEqual(first.nested, ['comments', 'u', 'report', 'u2']);
    assert.deepEqual(split(...first.nested), {
      level: ['comments', 'u', 'report'],
      nested: ['report', 'u2'],
    });
  });

  it('une feuille en premier écran est une page', () => {
    assert.deepEqual(split('comments', 'u'), { level: ['comments', 'u'], nested: [] });
  });
});
