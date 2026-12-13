import assert from 'node:assert/strict';
import { test } from 'node:test';

import { passwordProblem } from './password-rules';

test('12 caractères au moins', () => {
  assert.match(passwordProblem('a'.repeat(11)) ?? '', /12 caractères/);
  assert.equal(passwordProblem('a'.repeat(12)), null);
});

test('72 octets au plus, accents comptés pour ce qu’ils pèsent', () => {
  assert.equal(passwordProblem('a'.repeat(72)), null);
  assert.match(passwordProblem('a'.repeat(73)) ?? '', /trop long/);
  assert.equal(passwordProblem('é'.repeat(36)), null);
  assert.match(passwordProblem('é'.repeat(37)) ?? '', /trop long/);
});
