import assert from 'node:assert/strict';
import { test } from 'node:test';

import { appSubscriptionOf, authFailure, bearerToken, verifiedAppEmail } from './app';

/**
 * Un jeton de la forme d'un JWT, fabriqué à l'exécution : aucun jeton écrit en
 * dur, que les détecteurs de secrets prendraient pour un vrai.
 */
const segment = (text: string) => Buffer.from(text).toString('base64url');
const parts = [segment('{"alg":"none"}'), segment('{"sub":"test"}'), segment('signature-_')];
const JWT = parts.join('.');

test('le jeton se lit dans « Authorization: Bearer »', () => {
  assert.equal(bearerToken(`Bearer ${JWT}`), JWT);
  assert.equal(bearerToken(`bearer ${JWT}`), JWT);
  assert.equal(bearerToken(`  Bearer   ${JWT}  `), JWT);
});

test('ce qui n’est pas un jeton ne va pas jusqu’au GoTrue', () => {
  for (const header of [
    null,
    undefined,
    '',
    JWT,
    'Bearer',
    'Basic dXNlcjpwYXNz',
    'Bearer pas-un-jwt',
    `Bearer ${JWT} ${JWT}`,
    'Bearer a.b.c=',
    `Bearer ${'a'.repeat(2100)}.${'b'.repeat(2100)}.c`,
  ]) {
    assert.equal(bearerToken(header), null, String(header).slice(0, 40));
  }
});

test('seule l’adresse confirmée d’un compte gardé compte, en minuscules', () => {
  const kept = {
    is_anonymous: false,
    email: 'Popy@Exemple.FR',
    email_confirmed_at: '2026-11-30T10:00:00Z',
  };
  assert.equal(verifiedAppEmail(kept), 'popy@exemple.fr');
  assert.equal(verifiedAppEmail({ ...kept, is_anonymous: true }), null);
  assert.equal(verifiedAppEmail({ ...kept, email_confirmed_at: null }), null);
  assert.equal(verifiedAppEmail({ ...kept, email: '' }), null);
  assert.equal(verifiedAppEmail({ ...kept, email: null }), null);
  assert.equal(verifiedAppEmail({ ...kept, email: 'pas-une-adresse' }), null);
  assert.equal(verifiedAppEmail(null), null);
});

test('un refus du GoTrue ferme la porte, une panne se tait', () => {
  for (const status of [400, 401, 403, 404, 422]) assert.equal(authFailure(status), 'unauthorized');
  for (const status of [undefined, 0, 429, 500, 502, 503])
    assert.equal(authFailure(status), 'unavailable');
});

test('une demande en attente du site n’est pas une inscription', () => {
  assert.equal(appSubscriptionOf(null), 'none');
  assert.equal(appSubscriptionOf({ confirmed_at: null }), 'none');
  assert.equal(appSubscriptionOf({ confirmed_at: '2026-11-30T10:00:00Z' }), 'subscribed');
});
