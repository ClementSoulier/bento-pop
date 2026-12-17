import assert from 'node:assert/strict';
import { test } from 'node:test';

import { safeNextPath, withNext } from './next-path';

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
    '/.//exemple.test',
    '/a/..//exemple.test',
    '/%2e//exemple.test',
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

test('la page demandée suit vers la connexion, et nulle part ailleurs', () => {
  assert.equal(withNext('/login', '/journal?x=1'), '/login?next=%2Fjournal%3Fx%3D1');
  assert.equal(
    withNext('/securite', '/oauth/authorize?a=b'),
    '/securite?next=%2Foauth%2Fauthorize%3Fa%3Db',
  );
  assert.equal(withNext('/login', null), '/login');
  assert.equal(withNext('/login', '//ailleurs.test'), '/login');
  assert.equal(withNext('/acces-refuse', '/journal'), '/acces-refuse');
});
