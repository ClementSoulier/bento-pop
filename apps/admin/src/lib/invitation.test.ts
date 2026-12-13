import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  checkInvitation,
  createInvitation,
  INVITATION_KEY,
  INVITATION_TTL_HOURS,
  invitationPath,
  parseInvitationKey,
  readInvitation,
  unusablePassword,
} from './invitation';

const NOW = new Date('2026-12-13T10:00:00.000Z');
const USER = '3f2b8c1e-5a4d-4e6f-8a9b-0c1d2e3f4a5b';
const hours = (n: number) => new Date(NOW.getTime() + n * 3_600_000);

test('un lien neuf est accepté avec son jeton, jusqu’à son échéance', () => {
  const { token, record } = createInvitation('access', NOW);
  assert.equal(checkInvitation(record, token, NOW), 'ok');
  assert.equal(checkInvitation(record, token, hours(INVITATION_TTL_HOURS - 1)), 'ok');
  assert.equal(checkInvitation(record, token, hours(INVITATION_TTL_HOURS)), 'expired');
});

test('un autre jeton, ou plus de lien du tout : refusé', () => {
  const { record } = createInvitation('access', NOW);
  const other = createInvitation('access', NOW);
  assert.equal(checkInvitation(record, other.token, NOW), 'invalid');
  assert.equal(checkInvitation(record, '', NOW), 'invalid');
  assert.equal(checkInvitation(null, other.token, NOW), 'invalid');
  // Périmé ET faux : on ne dit pas qu'un lien existe.
  assert.equal(checkInvitation(record, other.token, hours(1000)), 'invalid');
});

test('le jeton lui-même n’est jamais gardé', () => {
  const { token, record } = createInvitation('password', NOW);
  assert.ok(!JSON.stringify(record).includes(token));
});

test('la clé du lien se relit, et rien d’autre ne passe', () => {
  const { token } = createInvitation('access', NOW);
  const path = invitationPath(USER, token);
  assert.ok(path.startsWith('/invitation#'), 'la clé doit rester dans le fragment');
  assert.deepEqual(parseInvitationKey(path.split('#')[1] ?? ''), { userId: USER, token });
  for (const raw of ['', USER, `${USER}.`, `${USER}.court`, `x.${token}`, `${USER}.${token}x`]) {
    assert.equal(parseInvitationKey(raw), null, raw);
  }
});

test('un lien mal formé dans le compte est ignoré', () => {
  const { record } = createInvitation('access', NOW);
  assert.deepEqual(readInvitation({ [INVITATION_KEY]: record }), record);
  assert.equal(readInvitation(undefined), null);
  assert.equal(readInvitation({ provider: 'email' }), null);
  assert.equal(readInvitation({ [INVITATION_KEY]: null }), null);
  assert.equal(readInvitation({ [INVITATION_KEY]: { ...record, hash: '' } }), null);
  assert.equal(readInvitation({ [INVITATION_KEY]: { ...record, kind: 'autre' } }), null);
  assert.equal(readInvitation({ [INVITATION_KEY]: { ...record, expires_at: 'demain' } }), null);
});

test('le mot de passe inutilisable tient dans la limite du serveur d’Auth', () => {
  assert.equal(unusablePassword().length, 64);
  assert.notEqual(unusablePassword(), unusablePassword());
});
