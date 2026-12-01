import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aalOf, decideAccess, deniedRedirect } from './access';

const USER = { id: 'u1', email: 'florian@example.test' };
const AAL2 = { current: 'aal2', hasVerifiedFactor: true };

test('sans session : anonyme, renvoyé vers /login', () => {
  const state = decideAccess(null, { ok: true, role: null });
  assert.deepEqual(state, { kind: 'anonymous' });
  assert.equal(deniedRedirect(state), '/login');
});

test('connecté mais absent de admin_users : refusé, jamais renvoyé vers /login', () => {
  // /login renverrait la session valide vers /, et / vers /login : la boucle du 26/11.
  const state = decideAccess(USER, { ok: true, role: null });
  assert.deepEqual(state, { kind: 'denied', email: 'florian@example.test', reason: 'not_listed' });
  assert.equal(deniedRedirect(state), '/acces-refuse');
});

test('droits impossibles à lire : refusé avec la bonne raison', () => {
  const state = decideAccess(USER, { ok: false });
  assert.deepEqual(state, { kind: 'denied', email: 'florian@example.test', reason: 'unverifiable' });
  assert.equal(deniedRedirect(state), '/acces-refuse');
});

test('admin ou editor avec double authentification : accès accordé', () => {
  for (const role of ['admin', 'editor'] as const) {
    const state = decideAccess(USER, { ok: true, role }, AAL2);
    assert.deepEqual(state, {
      kind: 'admin',
      session: { userId: 'u1', email: 'florian@example.test', role },
    });
    assert.equal(deniedRedirect(state), null);
  }
});

test('un compte sans adresse garde une adresse vide', () => {
  const state = decideAccess({ id: 'u2', email: null }, { ok: true, role: null });
  assert.equal(state.kind === 'denied' && state.email, '');
});

test('session anonyme de Supabase : refusée, même présente dans admin_users', () => {
  const state = decideAccess(
    { id: 'u3', email: null, is_anonymous: true },
    { ok: true, role: 'admin' },
  );
  assert.deepEqual(state, { kind: 'denied', email: '', reason: 'anonymous_account' });
  assert.equal(deniedRedirect(state), '/acces-refuse');
});

test('compte d’équipe par mot de passe seul : renvoyé vers /securite, jamais admin', () => {
  const enroll = decideAccess(
    USER,
    { ok: true, role: 'admin' },
    { current: 'aal1', hasVerifiedFactor: false },
  );
  assert.deepEqual(enroll, { kind: 'mfa', email: 'florian@example.test', step: 'enroll' });
  assert.equal(deniedRedirect(enroll), '/securite');

  const verify = decideAccess(
    USER,
    { ok: true, role: 'editor' },
    { current: 'aal1', hasVerifiedFactor: true },
  );
  assert.deepEqual(verify, { kind: 'mfa', email: 'florian@example.test', step: 'verify' });

  // Sans niveau lisible, comme sans argument : jamais admin.
  assert.equal(decideAccess(USER, { ok: true, role: 'admin' }).kind, 'mfa');
  assert.equal(
    decideAccess(USER, { ok: true, role: 'admin' }, { current: null, hasVerifiedFactor: true })
      .kind,
    'mfa',
  );
});

test('la double authentification ne donne rien à un compte hors de admin_users', () => {
  assert.equal(decideAccess(USER, { ok: true, role: null }, AAL2).kind, 'denied');
  assert.equal(
    decideAccess({ ...USER, is_anonymous: true }, { ok: true, role: 'admin' }, AAL2).kind,
    'denied',
  );
});

test('aalOf lit le niveau d’un jeton, et rien d’un jeton illisible', () => {
  const jwt = (claims: object) =>
    `e30.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.signature`;
  assert.equal(aalOf(jwt({ sub: 'u1', aal: 'aal2' })), 'aal2');
  assert.equal(aalOf(jwt({ sub: 'u1', aal: 'aal1' })), 'aal1');
  assert.equal(aalOf(jwt({ sub: 'u1' })), null);
  assert.equal(aalOf(jwt({ aal: 2 })), null);
  assert.equal(aalOf('pas-un-jeton'), null);
  assert.equal(aalOf('a.%%%.b'), null);
});
