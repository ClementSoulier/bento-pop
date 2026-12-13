import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  accountStatus,
  canManageAccounts,
  invitationMessage,
  revokeProblem,
  since,
} from './team-accounts';

const NOW = new Date('2026-12-13T10:00:00.000Z');
const access = {
  kind: 'access' as const,
  issued_at: '2026-12-12T10:00:00.000Z',
  expires_at: '2026-12-15T10:00:00.000Z',
};

test('compte créé, lien pas encore ouvert : invitation en attente, puis périmée', () => {
  const account = { hasMfa: false, lastSignInAt: null, invitation: access };
  assert.equal(accountStatus(account, NOW).kind, 'invited');
  assert.equal(accountStatus(account, new Date(access.expires_at)).kind, 'invitation_expired');
});

test('compte rétabli : son appli d’authentification ne le fait pas passer pour actif', () => {
  const account = {
    hasMfa: true,
    lastSignInAt: '2026-11-01T10:00:00.000Z',
    invitation: access,
  };
  assert.equal(accountStatus(account, NOW).kind, 'invited');
});

test('connexion plus récente que le lien : le compte sert, le lien ne compte plus', () => {
  const account = { hasMfa: true, lastSignInAt: '2026-12-12T18:00:00.000Z', invitation: access };
  assert.equal(accountStatus(account, NOW).kind, 'active');
});

test('mot de passe oublié : le compte reste actif pendant que le lien attend', () => {
  const account = {
    hasMfa: true,
    lastSignInAt: '2026-11-01T10:00:00.000Z',
    invitation: { ...access, kind: 'password' as const },
  };
  assert.equal(accountStatus(account, NOW).kind, 'active');
});

test('sans double authentification, à terminer ; compte illisible, inconnu', () => {
  const account = { lastSignInAt: '2026-12-12T18:00:00.000Z', invitation: null };
  assert.equal(accountStatus({ ...account, hasMfa: false }, NOW).kind, 'unfinished');
  assert.equal(accountStatus({ ...account, hasMfa: null }, NOW).kind, 'unknown');
});

test('seul un admin gère les comptes, et jamais le sien', () => {
  assert.equal(canManageAccounts({ role: 'admin' }), true);
  assert.equal(canManageAccounts({ role: 'editor' }), false);
  assert.equal(revokeProblem({ userId: 'a' }, 'b'), null);
  assert.match(revokeProblem({ userId: 'a' }, 'a') ?? '', /ton propre compte/);
});

test('le message donne le lien, l’adresse et l’échéance à l’heure de Paris', () => {
  const input = {
    url: 'https://admin.example.test/invitation#cle',
    email: 'rob@example.test',
    expiresAt: '2026-12-15T10:00:00.000Z',
  };
  const invite = invitationMessage({ ...input, kind: 'access' });
  assert.match(invite, /^https:\/\/admin\.example\.test\/invitation#cle$/m);
  assert.match(invite, /rob@example\.test/);
  assert.match(invite, /15 décembre 2026 à 11:00/);
  assert.match(invite, /appli d’authentification/);
  assert.doesNotMatch(invitationMessage({ ...input, kind: 'password' }), /appli/);
});

test('durées en français', () => {
  const ago = (ms: number) => since(new Date(NOW.getTime() - ms).toISOString(), NOW);
  const HOUR = 3_600_000;
  assert.equal(ago(10_000), 'à l’instant');
  assert.equal(ago(5 * 60_000), 'il y a 5 minutes');
  assert.equal(ago(3 * HOUR), 'il y a 3 heures');
  assert.equal(ago(24 * HOUR), 'hier');
  assert.equal(ago(12 * 24 * HOUR), 'il y a 12 jours');
  assert.equal(ago(90 * 24 * HOUR), 'il y a 3 mois');
  assert.equal(ago(800 * 24 * HOUR), 'il y a 2 ans');
});
