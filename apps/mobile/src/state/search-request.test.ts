import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { useSearchRequest } from './search-request';

beforeEach(() => useSearchRequest.setState({ pending: null }));

test('une recherche demandée se prend une fois', () => {
  useSearchRequest.getState().request('Arcane');
  assert.equal(useSearchRequest.getState().take(), 'Arcane');
  assert.equal(useSearchRequest.getState().take(), null);
});

test('la même recherche redemandée se prend de nouveau', () => {
  const { request, take } = useSearchRequest.getState();
  request('Arcane');
  take();
  request('Arcane');
  assert.equal(take(), 'Arcane');
});

test('la dernière demandée l’emporte', () => {
  const { request, take } = useSearchRequest.getState();
  request('Arcane');
  request('Matild');
  assert.equal(take(), 'Matild');
});
