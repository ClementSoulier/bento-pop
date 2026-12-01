import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isUuid, knownCounts, OPTION_ID_MAX, voteRefusal, type VoteWeekRow } from './guard';

const NOW = new Date('2026-12-01T12:00:00Z');
const WEEK: VoteWeekRow = {
  id: '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b',
  is_current: true,
  ends_at: '2026-12-07T22:00:00Z',
  options: [
    { id: 'chaud', label: 'Brûlant' },
    { id: 'froid', label: 'Glacial' },
  ],
};

test('un vote sur une option de la semaine courante et ouverte compte', () => {
  assert.equal(voteRefusal(WEEK, 'chaud', NOW), null);
});

test('une option inconnue, vide ou démesurée est refusée', () => {
  for (const option of ['tiède', '', 'x'.repeat(OPTION_ID_MAX + 1), 42, null, undefined]) {
    assert.equal(voteRefusal(WEEK, option, NOW), 'invalid', String(option));
  }
});

test('une semaine introuvable, close ou qui n’est plus la courante est refusée', () => {
  assert.equal(voteRefusal(null, 'chaud', NOW), 'invalid');
  assert.equal(voteRefusal({ ...WEEK, is_current: false }, 'chaud', NOW), 'closed');
  assert.equal(voteRefusal({ ...WEEK, ends_at: '2026-12-01T11:59:59Z' }, 'chaud', NOW), 'closed');
  assert.equal(voteRefusal({ ...WEEK, options: null }, 'chaud', NOW), 'invalid');
});

test('une semaine sans date de fin reste ouverte tant qu’elle est courante', () => {
  assert.equal(voteRefusal({ ...WEEK, ends_at: null }, 'froid', NOW), null);
});

test('seules les options de la semaine ressortent des compteurs', () => {
  assert.deepEqual(knownCounts({ chaud: 3, 'option-fantome': 9999 }, WEEK.options ?? []), {
    chaud: 3,
    froid: 0,
  });
});

test('isUuid ne laisse passer qu’un UUID', () => {
  assert.equal(isUuid(WEEK.id), true);
  assert.equal(isUuid('pas-un-uuid'), false);
  assert.equal(isUuid(undefined), false);
});
