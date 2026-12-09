import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import {
  STUB_CLIENT_OPTIONS,
  startPostgrestStub,
  type PostgrestStub,
} from '../test/postgrest-stub';
import {
  COLLECTION_QUERY_ROOT,
  fetchMyAlbumRaw,
  myAlbumKey,
  type CollectionClient,
} from './collection-actions';
import type { Database } from '@/supabase/types';

/**
 * Les lectures du chantier 43, avec un vrai `supabase-js` contre le bouchon
 * PostgREST : le nom de chaque fonction et ce que l'app garde de la réponse.
 * Les règles se contrôlent contre un Supabase local,
 * `scripts/check-collection-app.ts`.
 */

let stub: PostgrestStub;
let client: CollectionClient;

before(async () => {
  stub = await startPostgrestStub();
  client = createClient<Database>(stub.url, 'cle-anon-de-test', STUB_CLIENT_OPTIONS);
});

afterEach(() => {
  stub.requests.length = 0;
});

after(() => stub.close());

const paths = () => stub.requests.map((r) => r.path).sort();

describe('son album', () => {
  it('lit le catalogue vu de son compte et ses exemplaires, bruts', async () => {
    stub.enqueue([{ series_id: 's' }]);
    stub.enqueue([{ copy_id: 'c' }]);
    const raw = await fetchMyAlbumRaw(client);
    assert.deepEqual(paths(), ['/rest/v1/rpc/collection_catalogue', '/rest/v1/rpc/my_collection']);
    assert.equal((raw.catalogue as unknown[]).length + (raw.mine as unknown[]).length, 2);
  });

  it('rien de lisible : des listes vides', async () => {
    stub.enqueue(null);
    stub.enqueue({ pas: 'une liste' });
    assert.deepEqual(await fetchMyAlbumRaw(client), { catalogue: [], mine: [] });
  });

  it('sans les fonctions, la base n’est pas migrée : une collection vide', async () => {
    const missing = { message: 'Could not find the function', code: 'PGRST202' };
    stub.enqueue(missing, 404);
    stub.enqueue(missing, 404);
    assert.deepEqual(await fetchMyAlbumRaw(client), { catalogue: [], mine: [] });
  });

  it('une panne remonte son message, pour que la copie gardée prenne le relais', async () => {
    stub.enqueue({ message: 'boom', code: 'XX000' }, 500);
    stub.enqueue([]);
    await assert.rejects(fetchMyAlbumRaw(client), /boom/);
  });

  it('se range par compte, sous la racine de la collection', () => {
    assert.notDeepEqual(myAlbumKey('a'), myAlbumKey('b'));
    assert.equal(myAlbumKey('a')[0], COLLECTION_QUERY_ROOT);
  });
});
