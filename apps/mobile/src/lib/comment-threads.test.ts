import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { BentoThreadRow } from '@/supabase/types';
import {
  arrivalKey,
  hasReplies,
  olderThanPage,
  toThreadItems,
  withPosted,
  withRemoved,
} from './comment-threads';

/** Un commentaire à la minute `m` ; une réponse donne son fil et celui qu'elle vise. */
function row(id: string, m: number, over: Partial<BentoThreadRow> = {}): BentoThreadRow {
  return {
    id,
    bento_id: 'b',
    body: id,
    status: 'visible',
    hidden_reason: null,
    created_at: `2026-12-16T10:${String(m).padStart(2, '0')}:00.123456+00:00`,
    author_id: `auteur-${id}`,
    author_pseudo: `pseudo-${id}`,
    author_avatar: null,
    is_mine: false,
    can_delete: false,
    thread_id: null,
    thread_at: null,
    reply_to: null,
    reply_to_pseudo: null,
    ...over,
  };
}

const reply = (id: string, m: number, head: BentoThreadRow, to: BentoThreadRow = head) =>
  row(id, m, {
    thread_id: head.id,
    thread_at: head.created_at,
    reply_to: to.id,
    reply_to_pseudo: to.author_pseudo,
  });

const a = row('a', 1);
const a1 = reply('a1', 5, a);
const a2 = reply('a2', 6, a, a1);
const b = row('b', 2);
const FILE = [a, a1, a2, b];

describe('ranger les réponses (R1)', () => {
  it('un commentaire ouvre son fil, ses réponses en retrait', () => {
    const items = toThreadItems(FILE);
    assert.deepEqual(
      items.map((i) => i.key),
      ['a', 'a1', 'a2', 'b'],
    );
    assert.deepEqual(
      items.map((i) => i.kind === 'comment' && i.reply),
      [false, true, true, false],
    );
    assert.deepEqual(
      items.map((i) => i.opens),
      [true, false, false, true],
    );
  });

  it('seule une réponse à une réponse nomme qui elle vise', () => {
    const mentions = toThreadItems(FILE).map((i) => (i.kind === 'comment' ? i.mention : null));
    assert.deepEqual(mentions, [null, null, '@pseudo-a1', null]);
  });

  it('la réponse visée ne se voit plus : plus de pseudo', () => {
    const orphan = { ...a2, reply_to: null, reply_to_pseudo: null };
    const last = toThreadItems([a, orphan]).at(-1);
    assert.equal(last?.kind === 'comment' && last.mention, null);
  });

  it('une tête partie laisse sa place, une fois par fil (R7)', () => {
    const items = toThreadItems([a1, a2, b]);
    assert.deepEqual(
      items.map((i) => i.key),
      ['gone:a', 'a1', 'a2', 'b'],
    );
    assert.deepEqual(
      items.map((i) => i.opens),
      [true, false, false, true],
    );
  });

  it('rien à montrer, rien de rangé', () => {
    assert.deepEqual(toThreadItems([]), []);
  });
});

describe('la page d’avant (R4)', () => {
  it('commence avant la tête du premier fil, quand la page est pleine de fils', () => {
    assert.equal(olderThanPage(FILE, 2), a.created_at);
    // Quatre lignes, mais deux fils : il n'y en a pas d'autres.
    assert.equal(olderThanPage(FILE, 3), null);
    assert.equal(olderThanPage([], 50), null);
  });

  it('sans la tête, par la date du fil que portent ses réponses', () => {
    assert.equal(olderThanPage([a1, b], 2), a.created_at);
  });
});

describe('après un envoi', () => {
  const c = row('c', 9);
  const older = [[b], [a, a1]];

  it('un commentaire va en bas, dans la page la plus récente', () => {
    assert.deepEqual(
      withPosted(older, c).map((p) => p.map((x) => x.id)),
      [
        ['b', 'c'],
        ['a', 'a1'],
      ],
    );
    assert.deepEqual(withPosted([[]], c), [[c]]);
    assert.deepEqual(withPosted([], c), [[c]]);
  });

  it('une réponse va au bout de son fil, où qu’il soit', () => {
    assert.deepEqual(
      withPosted(older, a2).map((p) => p.map((x) => x.id)),
      [['b'], ['a', 'a1', 'a2']],
    );
    const toB = reply('b1', 10, b);
    assert.deepEqual(
      withPosted([[a, b, c]], toB)[0]?.map((x) => x.id),
      ['a', 'b', 'b1', 'c'],
    );
  });

  it('même si sa tête n’est plus là', () => {
    assert.deepEqual(
      withPosted([[a1, b]], a2)[0]?.map((x) => x.id),
      ['a1', 'a2', 'b'],
    );
  });
});

describe('après une suppression (R7)', () => {
  it('le commentaire part, ses réponses restent et ne disent plus à qui', () => {
    const [page] = withRemoved([FILE], 'a1');
    assert.deepEqual(
      page?.map((c) => c.id),
      ['a', 'a2', 'b'],
    );
    assert.equal(page?.[1]?.reply_to, null);
    assert.equal(page?.[1]?.reply_to_pseudo, null);
    assert.equal(page?.[1]?.thread_id, 'a');
  });

  it('on prévient seulement quand il a des réponses', () => {
    assert.equal(hasReplies(FILE, a), true);
    assert.equal(hasReplies(FILE, b), false);
    // Une réponse n'en a pas à elle : la suivante reste dans le fil de la tête.
    assert.equal(hasReplies(FILE, a1), false);
  });
});

describe('arriver sur le commentaire annoncé (R9)', () => {
  it('par son identifiant, ou par sa date exacte', () => {
    assert.equal(arrivalKey(FILE, { id: 'a2' }), 'a2');
    assert.equal(arrivalKey(FILE, { at: a1.created_at }), 'a1');
    assert.equal(arrivalKey(FILE, { id: 'x', at: '2026-12-16T10:05:00.123+00:00' }), null);
    assert.equal(arrivalKey(FILE, {}), null);
  });
});
