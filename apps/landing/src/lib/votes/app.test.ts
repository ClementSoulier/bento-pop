import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  appPollBody,
  cleanOptions,
  isPollOpen,
  parseVoteBody,
  refusalStatus,
  type AppPollWeekRow,
} from './app';
import { OPTION_ID_MAX } from './guard';

const NOW = new Date('2026-12-02T12:00:00Z');
const WEEK: AppPollWeekRow = {
  id: '6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b',
  week_tag: 'Semaine 49',
  question: 'Le jeu de l’année ?',
  is_current: true,
  ends_at: '2026-12-03T17:00:00Z',
  options: [
    { id: 'a', label: 'Forza Horizon 6' },
    { id: 'b', label: 'Hollow Knight: Silksong' },
  ],
};

test('le sondage en cours et avant sa fin est ouvert, sinon non', () => {
  assert.equal(isPollOpen(WEEK, NOW), true);
  assert.equal(isPollOpen({ ...WEEK, ends_at: null }, NOW), true);
  assert.equal(isPollOpen({ ...WEEK, is_current: false }, NOW), false);
  assert.equal(isPollOpen({ ...WEEK, ends_at: '2026-12-02T12:00:00Z' }, NOW), false);
});

test('sans vote du compte, ni résultats ni réponse : seulement le total', () => {
  const body = appPollBody(WEEK, { a: 3, b: 1 }, null, NOW);
  assert.deepEqual(body, {
    id: WEEK.id,
    weekTag: 'Semaine 49',
    question: 'Le jeu de l’année ?',
    options: WEEK.options,
    endsAt: WEEK.ends_at,
    open: true,
    total: 4,
    myVote: null,
    results: null,
  });
});

test('avec le vote du compte, les voix de chaque réponse, à zéro comprises', () => {
  const body = appPollBody(WEEK, { a: 2 }, 'a', NOW);
  assert.equal(body.myVote, 'a');
  assert.equal(body.total, 2);
  assert.deepEqual(body.results, [
    { id: 'a', votes: 2 },
    { id: 'b', votes: 0 },
  ]);
});

test('un sondage clos garde les résultats du compte qui a voté', () => {
  const body = appPollBody({ ...WEEK, is_current: false }, { a: 2, b: 5 }, 'b', NOW);
  assert.equal(body.open, false);
  assert.deepEqual(body.results, [
    { id: 'a', votes: 2 },
    { id: 'b', votes: 5 },
  ]);
});

test('une réponse retirée depuis ne compte ni dans le total ni comme vote', () => {
  const body = appPollBody(WEEK, { a: 1, b: 1, retiree: 7 }, 'retiree', NOW);
  assert.equal(body.total, 2);
  assert.equal(body.myVote, null);
  assert.equal(body.results, null);
});

test('les réponses mal formées de la base sont écartées', () => {
  assert.deepEqual(cleanOptions(null), []);
  assert.deepEqual(
    cleanOptions([
      { id: 'a', label: 'A' },
      { id: '', label: 'vide' },
      { id: 'x'.repeat(OPTION_ID_MAX + 1), label: 'long' },
      { id: 'c' },
      'd',
      null,
    ]),
    [{ id: 'a', label: 'A' }],
  );
});

test('le corps d’un vote : un sondage par son identifiant et une réponse', () => {
  assert.deepEqual(parseVoteBody({ weekId: WEEK.id, optionId: 'a' }), {
    weekId: WEEK.id,
    optionId: 'a',
  });
  for (const body of [
    null,
    'a',
    {},
    { weekId: 'pas-un-uuid', optionId: 'a' },
    { weekId: WEEK.id },
    { weekId: WEEK.id, optionId: '' },
    { weekId: WEEK.id, optionId: 42 },
    { weekId: WEEK.id, optionId: 'x'.repeat(OPTION_ID_MAX + 1) },
  ]) {
    assert.equal(parseVoteBody(body), null, JSON.stringify(body));
  }
});

test('un sondage clos se refuse en 409, une réponse inconnue en 400', () => {
  assert.equal(refusalStatus('closed'), 409);
  assert.equal(refusalStatus('invalid'), 400);
});
