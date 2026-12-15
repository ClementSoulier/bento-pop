import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import {
  STUB_CLIENT_OPTIONS,
  startPostgrestStub,
  type PostgrestStub,
} from '../test/postgrest-stub';
import { NO_BLOCKED_ACCOUNTS, blockedIndex } from './blocked-accounts';
import {
  ITEM_BENTOS_LIMIT,
  itemBentosQueryOptions,
  loadItemBentos,
  otherBentos,
  parseItemBentoRow,
  type ItemBento,
  type ItemBentosClient,
} from './item-bentos';
import { NO_VIEWER } from './viewer-account';
import type { Database } from '@/supabase/types';

/**
 * Qui d'autre a choisi cet item, chantier 53, avec un vrai `supabase-js` contre
 * le bouchon PostgREST : c'est la forme de l'adresse qu'il faut tenir, un filtre
 * perdu sur une ressource imbriquée ne levant aucune erreur.
 */

const ITEM = '3f2b8c1e-5d4a-4b6f-9e0d-1a2b3c4d5e6f';

let stub: PostgrestStub;
let client: ItemBentosClient;

before(async () => {
  stub = await startPostgrestStub();
  client = createClient<Database>(stub.url, 'cle-anon-de-test', STUB_CLIENT_OPTIONS);
});

afterEach(() => {
  stub.requests.length = 0;
});

after(() => stub.close());

const row = (id: string, pseudo: string, bento: object = {}, user: object = {}) => ({
  bentos: {
    id,
    slug: 'mon-bento',
    is_primary: true,
    ...bento,
    users: { id: `u-${pseudo}`, pseudo, display_name: null, avatar: null, ...user },
  },
});

describe('loadItemBentos', () => {
  it('ne demande que les bentos publiés de comptes visibles dans la recherche', async () => {
    stub.enqueue([row('b1', 'alice', {}, { display_name: ' Alice ', avatar: 'ninja' })]);
    const bentos = await loadItemBentos(client, ITEM);
    assert.deepEqual(bentos, [
      {
        bentoId: 'b1',
        slug: 'mon-bento',
        isPrimary: true,
        userId: 'u-alice',
        pseudo: 'alice',
        displayName: 'Alice',
        avatar: 'ninja',
      },
    ]);
    const [request] = stub.requests;
    assert.equal(request?.method, 'GET');
    assert.equal(request?.path, '/rest/v1/bento_items');
    const query = new URLSearchParams(request?.query ?? '');
    assert.equal(query.get('item_id'), `eq.${ITEM}`);
    assert.equal(query.get('bentos.published_at'), 'not.is.null');
    assert.equal(query.get('bentos.users.searchable'), 'is.true');
    assert.equal(query.get('limit'), String(ITEM_BENTOS_LIMIT));
    assert.equal(
      query.get('select'),
      'bentos!inner(id,slug,is_primary,users!inner(id,pseudo,display_name,avatar))',
    );
  });

  it('écarte une ligne illisible au lieu de la montrer', async () => {
    stub.enqueue([{ bentos: null }, {}, row('b1', '  '), row('b2', 'bob')]);
    const bentos = await loadItemBentos(client, ITEM);
    assert.deepEqual(
      bentos.map((b) => b.pseudo),
      ['bob'],
    );
  });

  it('lève sur une panne : la feuille ne dit pas « personne »', async () => {
    stub.enqueue({ message: 'boom' }, 500);
    await assert.rejects(loadItemBentos(client, ITEM), /Item bentos load failed/);
  });

  it('ne réessaie pas, et garde sa réponse cinq minutes', async () => {
    const options = itemBentosQueryOptions(client, ITEM);
    assert.equal(options.retry, false);
    assert.deepEqual(options.queryKey, ['item-bentos', ITEM]);
    assert.equal(options.staleTime, 5 * 60 * 1000);
    stub.enqueue([]);
    assert.deepEqual(await options.queryFn({ signal: new AbortController().signal }), []);
  });
});

describe('otherBentos', () => {
  const rows = ['alice', 'bob', 'carla', 'dan'].flatMap((pseudo, i): ItemBento[] => {
    const parsed = parseItemBentoRow(row(`b${i + 1}`, pseudo));
    return parsed ? [parsed] : [];
  });
  const names = (list: { bentos: ItemBento[] }) => list.bentos.map((b) => b.pseudo);

  it('écarte le bento affiché', () => {
    const others = otherBentos(rows, { bentoId: 'b1' }, NO_BLOCKED_ACCOUNTS, NO_VIEWER);
    assert.deepEqual(names(others), ['bob', 'carla', 'dan']);
    assert.equal(others.capped, false);
  });

  it('écarte les siens et ceux des comptes bloqués', () => {
    const blocked = blockedIndex([{ userId: 'u-bob', pseudo: 'ancien_nom' }]);
    const viewer = { userId: 'u-carla', pseudo: 'carla' };
    assert.deepEqual(names(otherBentos(rows, { bentoId: 'b1' }, blocked, viewer)), ['dan']);
  });

  it('ne compte qu’une fois un bento qui porte l’item dans deux cases', () => {
    const twice = [...rows, ...rows];
    assert.equal(
      otherBentos(twice, { bentoId: 'b1' }, NO_BLOCKED_ACCOUNTS, NO_VIEWER).bentos.length,
      3,
    );
  });

  it('dit quand le nombre n’est qu’un minimum', () => {
    const many = Array.from({ length: ITEM_BENTOS_LIMIT }, (_, i) => ({
      ...rows[0]!,
      bentoId: `x${i}`,
      pseudo: `p${i}`,
    }));
    const others = otherBentos(many, { bentoId: 'x0' }, NO_BLOCKED_ACCOUNTS, NO_VIEWER);
    assert.equal(others.capped, true);
    assert.equal(others.bentos.length, ITEM_BENTOS_LIMIT - 1);
  });
});
