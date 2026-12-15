import assert from 'node:assert/strict';
import { test } from 'node:test';
import { APPEARANCE_CHOICES, appScheme, isDarkAvailable, parseAppearance } from './appearance';

test('un choix inconnu ou absent suit le téléphone', () => {
  for (const raw of [null, undefined, '', 'sombre', 'DARK', '{"choice":"dark"}']) {
    assert.equal(parseAppearance(raw), 'system', String(raw));
  }
  for (const choice of APPEARANCE_CHOICES) assert.equal(parseAppearance(choice), choice);
});

test('« comme le téléphone » prend son thème, et le clair quand il ne le dit pas', () => {
  const scheme = (system: string | null | undefined) =>
    appScheme({ choice: 'system', system, available: true });
  assert.equal(scheme('dark'), 'dark');
  assert.equal(scheme('light'), 'light');
  assert.equal(scheme('unspecified'), 'light');
  assert.equal(scheme(null), 'light');
  assert.equal(scheme(undefined), 'light');
});

test('un choix de la personne passe devant celui du téléphone', () => {
  assert.equal(appScheme({ choice: 'light', system: 'dark', available: true }), 'light');
  assert.equal(appScheme({ choice: 'dark', system: 'light', available: true }), 'dark');
});

test('une version d’avant la 2.5 reste claire, quoi qu’on ait choisi (D1)', () => {
  for (const choice of APPEARANCE_CHOICES) {
    assert.equal(appScheme({ choice, system: 'dark', available: false }), 'light');
  }
  const available = (nativeVersion: string | null, anyVersion = false) =>
    isDarkAvailable({ nativeVersion, anyVersion });
  assert.equal(available('2.0.0'), false);
  assert.equal(available(null), false);
  assert.equal(available('2.5.0'), true);
  assert.equal(available('2.6.1'), true);
  assert.equal(available(null, true), true);
});
