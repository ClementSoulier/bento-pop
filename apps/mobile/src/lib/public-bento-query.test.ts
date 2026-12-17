import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { AbortTimeoutError } from './abort-timeout';
import { FEED_QUERY_KEY } from './feed';
import type { PublicBentoClient, PublicBentoResult, PublicBentoRow } from './public-bento';
import { MAIN_CASES } from '@bento-pop/supabase-mobile/bento';
import { bentoMatchesQueryKey } from './matches';
import {
  PUBLIC_BENTO_QUERY_ROOT,
  PUBLIC_BENTO_STALE_TIME_MS,
  publicBentoQueryKey,
  publicBentoQueryOptions,
  refreshPublicViews,
  shouldRetryPublicBento,
} from './public-bento-query';

/** Ce que la personne a vu en ouvrant sa page avant de publier. */
const NOTHING_ONLINE: PublicBentoResult = { pseudo: 'dark_hifus', bento: null, bentos: [] };

/** Ce que la base dit juste après la publication. */
const PUBLISHED: PublicBentoResult = {
  pseudo: 'dark_hifus',
  bentos: [],
  bento: {
    id: 'b-principal',
    slug: 'mon-bento',
    isPrimary: true,
    userId: null,
    pseudo: 'dark_hifus',
    displayName: null,
    avatar: null,
    isGuest: false,
    isFeatured: false,
    publishedAt: '2026-09-14T08:00:00.000000+00:00',
    slots: {},
  cases: MAIN_CASES,
  editionTitle: null,
  whys: {},
  },
};

let clients: QueryClient[] = [];

/**
 * `gcTime` infini et `clear()` après chaque test : le ramasse-miettes de React
 * Query arme des minuteurs de cinq minutes, qui garderaient le runner en vie.
 */
function newQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  clients.push(client);
  return client;
}

afterEach(() => {
  for (const client of clients) client.clear();
  clients = [];
});

async function waitFor(condition: () => boolean, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!condition()) {
    if (Date.now() > deadline) throw new Error('condition jamais atteinte');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

function pageOptions(pseudo: string, answer: PublicBentoResult) {
  return {
    queryKey: publicBentoQueryKey(pseudo),
    queryFn: async () => answer,
    staleTime: PUBLIC_BENTO_STALE_TIME_MS,
  };
}

/** Ouvre la page, attend la réponse, puis la quitte : la réponse reste en cache, sans observateur. */
async function visitAndLeave(client: QueryClient, pseudo: string, answer: PublicBentoResult) {
  const observer = new QueryObserver(client, pageOptions(pseudo, answer));
  const unsubscribe = observer.subscribe(() => {});
  await waitFor(() => observer.getCurrentResult().status === 'success');
  unsubscribe();
}

/** Premier rendu de la page rouverte, calculé comme le fait `useQuery`. */
function firstRenderOnReopen(client: QueryClient, pseudo: string, answer: PublicBentoResult) {
  const options = pageOptions(pseudo, answer);
  return new QueryObserver(client, options).getOptimisticResult(
    client.defaultQueryOptions(options),
  );
}

describe('publicBentoQueryKey', () => {
  it('range un pseudo sous une seule clé, quelle que soit sa casse', () => {
    assert.deepEqual(publicBentoQueryKey('  Dark_Hifus '), [PUBLIC_BENTO_QUERY_ROOT, 'dark_hifus']);
    assert.deepEqual(publicBentoQueryKey('DARK_HIFUS'), publicBentoQueryKey('dark_hifus'));
  });
});

/**
 * Retour de recette de la 2.0.0, D1 : la page change de bento sur place. Le
 * compte se charge une fois, tous ses bentos compris, et `select` choisit
 * celui à montrer : un autre bento n'est qu'un autre choix dans la même
 * réponse, sans requête, même hors ligne.
 */
describe('publicBentoQueryOptions, un compte et ses bentos', () => {
  const PRINCIPAL = '2026-05-28T08:00:00.000000+00:00';
  const AVENT = '2026-12-01T10:00:00.000000+00:00';
  const link = (title: string) => ({
    category_id: 1,
    items: { id: `it-${title}`, title, subtitle: null, image_url: null, image_credit: null },
  });
  const ACCOUNT: PublicBentoRow = {
    id: 'u-1',
    pseudo: 'keremasan',
    display_name: null,
    kind: 'member',
    bentos: [
      { id: 'b-principal', slug: 'mon-bento', is_primary: true, published_at: PRINCIPAL, is_featured: true, bento_items: [link('Inception')] },
      { id: 'b-avent', slug: 'avent', is_primary: false, published_at: AVENT, is_featured: false, bento_items: [link('Le Seigneur des anneaux')] },
    ],
  };

  /** Un client qui ne doit jamais servir : la réponse vient du cache. */
  const unused = {} as PublicBentoClient;

  function observe(client: QueryClient, slug: string | null) {
    return new QueryObserver(client, publicBentoQueryOptions(unused, 'keremasan', slug));
  }

  it('partage une entrée entre la page du compte et celle d’un bento nommé', () => {
    const { queryKey } = publicBentoQueryOptions(unused, 'Keremasan', 'avent');
    assert.deepEqual(queryKey, publicBentoQueryKey('keremasan'));
  });

  it('choisit chaque bento dans la même réponse, sans nouvelle requête', () => {
    const client = newQueryClient();
    client.setQueryData(publicBentoQueryKey('keremasan'), ACCOUNT);

    const principal = observe(client, null).getCurrentResult();
    const avent = observe(client, 'avent').getCurrentResult();

    assert.equal(principal.data?.bento?.id, 'b-principal');
    assert.equal(avent.data?.bento?.id, 'b-avent');
    assert.equal(avent.data?.bento?.slots.film?.title, 'Le Seigneur des anneaux');
    assert.equal(avent.isFetching, false, 'aucune requête pour changer de bento');
    // La même bande, quel que soit le bento affiché.
    assert.deepEqual(avent.data?.bentos, principal.data?.bentos);
  });

  /**
   * La page reste abonnée et change seulement de `slug`. Le client ne sait rien
   * faire : une requête lancée mettrait la page en erreur.
   */
  it('change de bento sur place : un autre `slug`, la même réponse', async () => {
    const client = newQueryClient();
    client.setQueryData(publicBentoQueryKey('keremasan'), ACCOUNT);
    const observer = observe(client, null);
    const unsubscribe = observer.subscribe(() => {});
    assert.equal(observer.getCurrentResult().data?.bento?.id, 'b-principal');

    observer.setOptions(publicBentoQueryOptions(unused, 'keremasan', 'avent'));
    await new Promise((resolve) => setTimeout(resolve, 20));

    const result = observer.getCurrentResult();
    unsubscribe();
    assert.equal(result.data?.bento?.id, 'b-avent');
    assert.equal(result.status, 'success');
    assert.equal(result.fetchStatus, 'idle', 'aucune requête pour changer de bento');
  });

  it('dit « introuvable » pour un pseudo inconnu, quel que soit le slug', () => {
    const client = newQueryClient();
    client.setQueryData(publicBentoQueryKey('keremasan'), null);
    assert.equal(observe(client, null).getCurrentResult().data, null);
    assert.equal(observe(client, 'avent').getCurrentResult().data, null);
  });
});

describe('shouldRetryPublicBento', () => {
  it('réessaie une fois une panne réseau, un délai dépassé ou une erreur serveur', () => {
    for (const error of [
      { status: 0 },
      new AbortTimeoutError(5000),
      { status: 500 },
      new Error('?'),
    ]) {
      assert.equal(shouldRetryPublicBento(0, error), true, JSON.stringify(error));
      assert.equal(
        shouldRetryPublicBento(1, error),
        false,
        `un seul réessai : ${JSON.stringify(error)}`,
      );
    }
  });

  it('ne réessaie jamais un refus', () => {
    for (const status of [400, 401, 404, 406]) {
      assert.equal(shouldRetryPublicBento(0, { status }), false, `${status}`);
    }
  });
});

describe('refreshPublicViews', () => {
  /**
   * Le piège du §6.3 : la personne a ouvert sa page avant de publier, et y a
   * vu « rien en ligne ». Elle publie, la page se rouvre. Le premier rendu doit
   * être le squelette, pas son bento déclaré absent.
   */
  it('fait rouvrir une page publique sur le squelette, pas sur l’ancienne réponse', async () => {
    const client = newQueryClient();
    await visitAndLeave(client, 'dark_hifus', NOTHING_ONLINE);

    refreshPublicViews(client);

    const first = firstRenderOnReopen(client, 'dark_hifus', PUBLISHED);
    assert.equal(first.status, 'pending');
    assert.equal(first.data, undefined);
  });

  /**
   * Pourquoi `resetQueries` et pas `invalidateQueries`, que prescrivait la
   * première version de la spéc. Si une version de React Query changeait ce
   * comportement, ce test le dirait.
   */
  it('là où une simple invalidation resservirait « rien en ligne »', async () => {
    const client = newQueryClient();
    await visitAndLeave(client, 'dark_hifus', NOTHING_ONLINE);

    await client.invalidateQueries({ queryKey: [PUBLIC_BENTO_QUERY_ROOT] });

    const first = firstRenderOnReopen(client, 'dark_hifus', PUBLISHED);
    assert.equal(first.status, 'success');
    assert.deepEqual(first.data, NOTHING_ONLINE);
  });

  it('remet à zéro toutes les pages publiques, pas seulement la sienne', async () => {
    const client = newQueryClient();
    await visitAndLeave(client, 'dark_hifus', NOTHING_ONLINE);
    await visitAndLeave(client, 'keremasan', { pseudo: 'keremasan', bento: null, bentos: [] });

    refreshPublicViews(client);

    assert.equal(client.getQueryData(publicBentoQueryKey('dark_hifus')), undefined);
    assert.equal(client.getQueryData(publicBentoQueryKey('keremasan')), undefined);
  });

  /**
   * Chantier 16, puis le retour de recette de la 2.0.0 : la page d'un bento
   * nommé lit l'entrée du compte. Remise à zéro, elle repart du squelette,
   * comme celle du compte, au lieu de dire « rien en ligne » juste après sa
   * publication (le piège du §6.3).
   */
  it('remet à zéro la page d’un bento nommé autant que celle du compte', async () => {
    const client = newQueryClient();
    await visitAndLeave(client, 'dark_hifus', NOTHING_ONLINE);

    refreshPublicViews(client);

    const options = publicBentoQueryOptions({} as PublicBentoClient, 'dark_hifus', 'hebdo-38');
    const first = new QueryObserver(client, options).getOptimisticResult(
      client.defaultQueryOptions(options),
    );
    assert.equal(first.status, 'pending');
    assert.equal(first.data, undefined);
  });

  it('remet à zéro les mêmes goûts, qui suivent les cases', () => {
    const client = newQueryClient();
    client.setQueryData(bentoMatchesQueryKey('b-principal'), [{ pseudo: 'alice' }]);

    refreshPublicViews(client);

    assert.equal(client.getQueryData(bentoMatchesQueryKey('b-principal')), undefined);
  });

  it('invalide le fil sans le vider', () => {
    const client = newQueryClient();
    client.setQueryData(FEED_QUERY_KEY, { pages: ['page 1'] });

    refreshPublicViews(client);

    assert.equal(client.getQueryState(FEED_QUERY_KEY)?.isInvalidated, true);
    assert.deepEqual(client.getQueryData(FEED_QUERY_KEY), { pages: ['page 1'] });
  });

});
