import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  APP_STORE_URL,
  PLAY_STORE_URL,
  codeState,
  explainCodeFailure,
  guestCodeMessage,
  keptAccountMessage,
  latestCodeStates,
  maskEmail,
  parisDate,
  recoveryCodeMessage,
  seenRecently,
  type GuestCodeRow,
} from './guest-claim';

const NOW = new Date('2026-12-01T12:00:00Z');

const code = (over: Partial<GuestCodeRow> = {}): GuestCodeRow => ({
  id: 1,
  user_id: 'u1',
  created_at: '2026-11-30T10:00:00Z',
  created_by: 'equipe@bento-pop.com',
  expires_at: '2026-12-30T10:00:00Z',
  revoked_at: null,
  used_at: null,
  ...over,
});

describe('codeState', () => {
  it("n'a rien à dire sans code", () => {
    assert.deepEqual(codeState(undefined, NOW), { kind: 'none' });
  });

  it('dit un code vivant, avec son échéance et qui l’a tiré', () => {
    assert.deepEqual(codeState(code(), NOW), {
      kind: 'live',
      createdAt: '2026-11-30T10:00:00Z',
      createdBy: 'equipe@bento-pop.com',
      expiresAt: '2026-12-30T10:00:00Z',
    });
  });

  it('dit un code échu à son échéance exacte, comme la base', () => {
    const state = codeState(code({ expires_at: NOW.toISOString() }), NOW);
    assert.equal(state.kind, 'expired');
  });

  it('fait passer servi avant annulé, et annulé avant échu', () => {
    const past = '2026-11-01T00:00:00Z';
    assert.equal(codeState(code({ used_at: past, revoked_at: past, expires_at: past }), NOW).kind, 'used');
    assert.equal(codeState(code({ revoked_at: past, expires_at: past }), NOW).kind, 'revoked');
  });
});

describe('latestCodeStates', () => {
  it('garde le dernier code tiré de chaque profil', () => {
    const states = latestCodeStates(
      [
        code({ id: 3, user_id: 'u1' }),
        code({ id: 1, user_id: 'u1', revoked_at: '2026-11-30T11:00:00Z' }),
        code({ id: 2, user_id: 'u2', revoked_at: '2026-11-30T11:00:00Z' }),
      ],
      NOW,
    );
    assert.equal(states.get('u1')?.kind, 'live');
    assert.equal(states.get('u2')?.kind, 'revoked');
    assert.equal(states.get('u3'), undefined);
  });

  it('départage deux codes de la même milliseconde par leur identifiant', () => {
    const states = latestCodeStates(
      [code({ id: 8, revoked_at: '2026-11-30T11:00:00Z' }), code({ id: 9 })],
      NOW,
    );
    assert.equal(states.get('u1')?.kind, 'live');
  });
});

describe('guestCodeMessage', () => {
  const message = guestCodeMessage('7KQ2-M9XD', '2026-12-31T23:30:00Z');

  it('porte le code, les deux stores et les deux entrées de l’app', () => {
    assert.match(message, /Entre ce code : 7KQ2-M9XD/);
    assert.ok(message.includes(APP_STORE_URL) && message.includes(PLAY_STORE_URL));
    assert.match(message, /« J'ai un code d'invité »/, 'le nom dans la 2.0.0');
    assert.match(message, /« J'ai un code de récupération »/, 'le nom après la mise à jour');
    assert.match(message, /Réglages/);
  });

  it("date l'échéance à l'heure de Paris, pas à celle du serveur", () => {
    // 23 h 30 UTC le 31 décembre, c'est déjà le 1er janvier à Paris.
    assert.match(message, /jusqu'au 01\/01\/2027\.$/);
  });

  it('se colle en texte brut, une puce par étape', () => {
    assert.equal(message.split('\n').filter((l) => l.startsWith('• ')).length, 3);
    assert.ok(!message.includes('—'));
  });
});

describe('recoveryCodeMessage', () => {
  const message = recoveryCodeMessage('7KQ2-M9XD', 'elda', '2026-12-20T10:00:00Z');

  it('porte le pseudo, le code, l’échéance et les deux noms du bouton', () => {
    assert.match(message, /@elda/);
    assert.match(message, /Entre ce code : 7KQ2-M9XD/);
    assert.match(message, /jusqu'au 20\/12\/2026\. Ne le donne à personne/);
    assert.match(message, /« J'ai un code de récupération » ou « J'ai un code d'invité »/);
  });

  it('se colle en texte brut, une puce par étape', () => {
    assert.equal(message.split('\n').filter((l) => l.startsWith('• ')).length, 4);
    assert.ok(!message.includes('—'));
  });
});

describe('keptAccountMessage', () => {
  it("ne donne jamais l'adresse en entier", () => {
    const message = keptAccountMessage('laura.dubois@exemple.fr', 'elda');
    assert.ok(!message.includes('laura'));
    assert.match(message, /l•••@exemple\.fr/);
    assert.match(message, /« J'ai déjà un compte »/);
  });

  it('masque une adresse comme l’app', () => {
    assert.equal(maskEmail('a@b.fr'), 'a•••@b.fr');
    assert.equal(maskEmail('sans-arobase'), 'sans-arobase');
  });
});

describe('seenRecently', () => {
  it('compte sept jours, et ne suppose rien sans visite connue', () => {
    assert.equal(seenRecently('2026-11-25T12:00:00Z', NOW), true);
    assert.equal(seenRecently('2026-11-24T12:00:00Z', NOW), false);
    assert.equal(seenRecently(null, NOW), false);
  });
});

describe('parisDate', () => {
  it('écrit JJ/MM/AAAA', () => {
    assert.equal(parisDate('2026-07-14T10:00:00Z'), '14/07/2026');
  });
});

describe('explainCodeFailure', () => {
  it('traduit les refus de la base, celle d’avant la migration comprise', () => {
    assert.match(explainCodeFailure('guest_profile_kept'), /gardé par une adresse/);
    assert.match(explainCodeFailure('guest_profile_not_editorial'), /migration/);
    assert.match(explainCodeFailure('guest_profile_not_found'), /introuvable/);
  });

  it('garde le message brut d’un refus inattendu', () => {
    assert.match(explainCodeFailure('boom'), /boom/);
    assert.match(explainCodeFailure(undefined), /sans dire pourquoi/);
  });
});
