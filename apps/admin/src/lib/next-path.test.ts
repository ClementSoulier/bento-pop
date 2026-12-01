import assert from 'node:assert/strict';
import { test } from 'node:test';

import { safeNextPath } from './next-path';

test('un chemin du back-office est gardé, requête et ancre comprises', () => {
  assert.equal(safeNextPath('/boutique/commandes'), '/boutique/commandes');
  assert.equal(safeNextPath('/reports?onglet=commentaires#c1'), '/reports?onglet=commentaires#c1');
  assert.equal(safeNextPath('/'), '/');
});

test('absent ou vide : l’accueil', () => {
  assert.equal(safeNextPath(undefined), '/');
  assert.equal(safeNextPath(null), '/');
  assert.equal(safeNextPath(''), '/');
});

test('une autre origine ou un script : l’accueil', () => {
  for (const raw of [
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'https://exemple.test',
    'http://exemple.test/login',
    '//exemple.test',
    '/\\exemple.test',
    '/\texemple.test',
    '\\\\exemple.test',
    'data:text/html,<script>alert(1)</script>',
    'exemple.test',
  ]) {
    assert.equal(safeNextPath(raw), '/', raw);
  }
});

test('une adresse démesurée : l’accueil', () => {
  assert.equal(safeNextPath(`/${'a'.repeat(3000)}`), '/');
});
