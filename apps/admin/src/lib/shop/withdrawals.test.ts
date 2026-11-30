import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  ackState,
  formatWithdrawalDate,
  replyMailto,
  withdrawalScopeLabel,
  withdrawalView,
  type WithdrawalRow,
} from './withdrawals';

const ROW: WithdrawalRow = {
  id: 'w1',
  order_id: 'o1',
  order_number: 'BP-0042',
  name: 'Ada Lovelace',
  email: 'ada+bp@exemple.fr',
  scope: 'partial',
  items: 'Le t-shirt M',
  submitted_at: '2026-11-30T15:42:07Z',
  ack_sent_at: null,
  ack_error: null,
  handled_at: null,
};

test('withdrawalView : « À traiter » par défaut', () => {
  assert.equal(withdrawalView(undefined), 'a-traiter');
  assert.equal(withdrawalView('nimporte'), 'a-traiter');
  assert.equal(withdrawalView('toutes'), 'toutes');
});

test('withdrawalScopeLabel : toute la commande ou les articles décrits', () => {
  assert.equal(withdrawalScopeLabel(ROW), 'Une partie : Le t-shirt M');
  assert.equal(withdrawalScopeLabel({ scope: 'all', items: null }), 'Toute la commande');
});

test('formatWithdrawalDate : à la seconde, heure de Paris', () => {
  assert.equal(formatWithdrawalDate(ROW.submitted_at), '30 nov. 2026 à 16:42:07');
});

test('ackState : parti, en échec, ou pas noté', () => {
  assert.deepEqual(ackState({ ack_sent_at: '2026-11-30T15:42:09Z', ack_error: null }), {
    tone: 'ok',
    text: 'Accusé envoyé le 30 nov. 2026 à 16:42:09',
  });
  assert.deepEqual(ackState({ ack_sent_at: null, ack_error: 'Resend a répondu 500.' }), {
    tone: 'error',
    text: 'Accusé non parti : Resend a répondu 500.',
  });
  assert.equal(ackState({ ack_sent_at: null, ack_error: null }).tone, 'muted');
});

test('replyMailto : réponse à la main avec la déclaration, adresse encodée', () => {
  const href = replyMailto(ROW);
  assert.ok(href.startsWith('mailto:ada%2Bbp%40exemple.fr?subject='));
  const body = decodeURIComponent(href.split('&body=')[1] ?? '');
  assert.match(body, /^Bonjour Ada,/);
  assert.match(body, /envoyée le 30 nov\. 2026 à 16:42:07 \(heure de Paris\)/);
  assert.match(body, /Rétractation : une partie de la commande : Le t-shirt M/);
});
