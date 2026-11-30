import assert from 'node:assert/strict';
import { test } from 'node:test';

import { centsToInput, formatEuros, parseEuros } from './money';

test('les saisies courantes donnent des centimes entiers', () => {
  assert.equal(parseEuros('25'), 2500);
  assert.equal(parseEuros('25,9'), 2590);
  assert.equal(parseEuros('25,90'), 2590);
  assert.equal(parseEuros('25.90'), 2590);
  assert.equal(parseEuros(' 25,90 € '), 2590);
  assert.equal(parseEuros('1 000,50'), 100050);
  assert.equal(parseEuros('1 000,50 €'), 100050);
  assert.equal(parseEuros('0,05'), 5);
  assert.equal(parseEuros('0'), 0);
});

test('pas d’arrondi flottant : 0,29 € vaut 29 centimes', () => {
  // 0.29 * 100 = 28.999999999999996 en flottant.
  assert.equal(parseEuros('0,29'), 29);
  assert.equal(parseEuros('19,99'), 1999);
});

test('les saisies douteuses sont refusées plutôt que devinées', () => {
  for (const bad of ['', ' ', '-5', '25,999', '25,', ',50', '25,90,1', 'douze', '1e3', '25 90']) {
    assert.equal(parseEuros(bad), null, bad);
  }
});

test('affichage et retour au champ de saisie', () => {
  assert.equal(formatEuros(2590), '25,90 €');
  assert.equal(centsToInput(2590), '25,90');
  assert.equal(centsToInput(500), '5,00');
  assert.equal(centsToInput(5), '0,05');
  assert.equal(centsToInput(null), '');
  assert.equal(parseEuros(centsToInput(1999)), 1999);
});
