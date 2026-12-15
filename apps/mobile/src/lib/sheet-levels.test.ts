import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pageLevel, splitAtSheet } from './sheet-levels';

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

describe("l'étage de la dernière page ouverte", () => {
  const level = (...routes: string[]) => pageLevel(routes, (route) => SHEETS.has(route));

  it('la racine sans feuille, ou avec une feuille devant', () => {
    assert.equal(level('tabs'), 0);
    assert.equal(level('tabs', 'u', 'follows'), 0);
    assert.equal(level('tabs', 'comments'), 0);
    assert.equal(level(), 0);
  });

  it('une page ouverte depuis une feuille est au-dessus de la racine', () => {
    assert.equal(level('tabs', 'comments', 'u'), 1);
    assert.equal(level('tabs', 'comments', 'u', 'follows'), 1);
  });

  it("une feuille devant ne change pas l'étage de la page dessous", () => {
    assert.equal(level('tabs', 'comments', 'u', 'report'), 1);
  });

  it('chaque feuille sous la page en ajoute un', () => {
    assert.equal(level('tabs', 'comments', 'u', 'comments', 'u2'), 2);
  });

  it('une feuille en premier écran est une page', () => {
    assert.equal(level('comments', 'u'), 0);
  });
});
