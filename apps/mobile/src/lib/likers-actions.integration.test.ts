import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import {
  STUB_CLIENT_OPTIONS,
  startPostgrestStub,
  type PostgrestStub,
} from '../test/postgrest-stub';
import type { Database } from '@/supabase/types';
import { fetchLikers, setLikeNamed } from './likers-actions';
import { socialErrorMessage } from './social';
import type { SocialClient } from './social-actions';

/**
 * Les appels du chantier 54, avec un vrai `supabase-js` contre le bouchon
 * PostgREST. Les règles se contrôlent contre un Supabase local,
 * `scripts/check-likers.mjs`.
 */

const BENTO = '3f2b8c1e-5d4a-4b6f-9e0d-1a2b3c4d5e6f';

let stub: PostgrestStub;
let client: SocialClient;

before(async () => {
  stub = await startPostgrestStub();
  client = createClient<Database>(stub.url, 'cle-anon-de-test', STUB_CLIENT_OPTIONS);
});

afterEach(() => {
  stub.requests.length = 0;
});

after(() => stub.close());

const body = (i = 0) => JSON.parse(stub.requests[i]?.body ?? '{}');

describe('la liste', () => {
  it('se lit par pages de 50, la suite après la dernière ligne', async () => {
    stub.enqueue({
      total: 4,
      people: [
        {
          user_id: 'u1',
          pseudo: 'noe',
          display_name: null,
          avatar: null,
          liked_at: '2026-12-15T10:00:00+00:00',
        },
      ],
    });
    const first = await fetchLikers(client, BENTO);
    assert.equal(stub.requests[0]?.path, '/rest/v1/rpc/bento_likers');
    assert.deepEqual(body(), { p_bento: BENTO, p_before: null, p_before_id: null, p_limit: 50 });
    assert.equal(first?.total, 4);
    assert.equal(first?.people[0]?.pseudo, 'noe');

    stub.enqueue({ total: 4, people: [] });
    await fetchLikers(client, BENTO, { before: '2026-12-15T10:00:00+00:00', beforeId: 'u1' });
    assert.deepEqual(body(1), {
      p_bento: BENTO,
      p_before: '2026-12-15T10:00:00+00:00',
      p_before_id: 'u1',
      p_limit: 50,
    });
  });

  it('refusée par la base, se tait', async () => {
    stub.enqueue(null);
    assert.equal(await fetchLikers(client, BENTO), null);
  });

  it('lève une erreur que l’app dit en phrase', async () => {
    stub.enqueue({ message: 'timeout', code: '57014' }, 500);
    await assert.rejects(fetchLikers(client, BENTO), (e: unknown) => {
      assert.equal(socialErrorMessage(e), 'Pas de réseau. Réessaie dans un instant.');
      return true;
    });
  });
});

describe('le cœur qui donne un nom', () => {
  it('appelle `set_like_named`, et rend l’état de la base', async () => {
    stub.enqueue([{ likes: 5, liked: true }]);
    assert.deepEqual(await setLikeNamed(client, BENTO, true), { likes: 5, liked: true });
    assert.equal(stub.requests[0]?.path, '/rest/v1/rpc/set_like_named');
    assert.deepEqual(body(), { p_bento: BENTO, p_liked: true });
  });

  it('lève les mêmes clés que `set_like`', async () => {
    stub.enqueue({ message: 'like_not_allowed', code: '42501' }, 403);
    await assert.rejects(setLikeNamed(client, BENTO, true), /like_not_allowed/);
  });
});
