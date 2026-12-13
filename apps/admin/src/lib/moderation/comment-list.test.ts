import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  commentsHref,
  likePattern,
  MAX_COMMENTS,
  mergeLatest,
  PAGE_SIZE,
  parseCommentQuery,
} from './comment-list';

test('sans paramètre : tous les commentaires, une page', () => {
  assert.deepEqual(parseCommentQuery({}), { filter: 'tous', search: '', limit: PAGE_SIZE });
});

test('une adresse abîmée retombe sur les valeurs par défaut', () => {
  const q = parseCommentQuery({ filtre: 'nimporte', nombre: 'abc', q: ['  @Popy ', 'b'] });
  assert.deepEqual(q, { filter: 'tous', search: 'Popy', limit: PAGE_SIZE });
  assert.equal(parseCommentQuery({ nombre: '-4' }).limit, PAGE_SIZE);
  assert.equal(parseCommentQuery({ nombre: '99999' }).limit, MAX_COMMENTS);
});

test('l’adresse d’une vue se relit à l’identique', () => {
  const query = { filter: 'masques', search: 'a&b=é', limit: 100 } as const;
  const params = Object.fromEntries(new URL(commentsHref(query), 'http://x').searchParams);
  assert.deepEqual(parseCommentQuery(params), query);
  assert.equal(commentsHref({ filter: 'tous', search: '', limit: PAGE_SIZE }), '/commentaires');
});

test('les jokers de ilike sont cherchés tels quels', () => {
  assert.equal(likePattern('100%_\\'), '%100\\%\\_\\\\%');
});

test('la fusion garde les plus récents, sans doublon', () => {
  const row = (id: string, created_at: string) => ({ id, created_at });
  const a = row('a', '2026-12-01T10:00:00Z');
  const b = row('b', '2026-12-03T10:00:00Z');
  const c = row('c', '2026-12-02T10:00:00Z');
  assert.deepEqual(
    mergeLatest([[b, a], [b, c]], 2).map((r) => r.id),
    ['b', 'c'],
  );
});
