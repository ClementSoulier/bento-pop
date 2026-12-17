import assert from 'node:assert/strict';
import { after, afterEach, before, describe, it } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { STUB_CLIENT_OPTIONS, startPostgrestStub, type PostgrestStub } from '../test/postgrest-stub';
import {
  ACHIEVEMENT_CATALOGUE_KEY,
  achievementProgressKey,
  achievementsKey,
  fetchAchievementCatalogue,
  fetchAchievementProgress,
  fetchAchievements,
  isMissingFunction,
  type AchievementsClient,
} from './achievement-actions';
import { CODE_CATALOGUE } from './achievements';
import { selectDeviceSettings } from './push-settings';
import type { Database } from '@/supabase/types';

/**
 * Les lectures des succès du chantier 42 (§8.1), avec un vrai `supabase-js`
 * contre le bouchon PostgREST : le nom de chaque fonction, ce que l'app garde
 * de la réponse, et le repli quand la base n'est pas encore migrée (D12). Les
 * réponses d'erreur sont celles que PostgREST a rendues sur la pile locale le
 * 7 décembre 2026 : `PGRST202` en 404 pour une fonction absente, `42703` en
 * 400 pour une colonne absente. Les règles elles-mêmes se contrôlent contre
 * un Supabase local, `scripts/check-achievements-app.ts`.
 */

let stub: PostgrestStub;
let client: AchievementsClient;

before(async () => {
  stub = await startPostgrestStub();
  client = createClient<Database>(stub.url, 'cle-anon-de-test', STUB_CLIENT_OPTIONS);
});

afterEach(() => {
  stub.requests.length = 0;
});

after(() => stub.close());

const MISSING_FUNCTION = {
  code: 'PGRST202',
  details: 'Searched for the function public.achievement_catalogue without parameters…',
  hint: null,
  message: 'Could not find the function public.achievement_catalogue without parameters in the schema cache',
};

const COMMENTATEUR = {
  key: 'ten_comments',
  counter: 'comments',
  threshold: 10,
  title: 'Commentateur',
  rule: 'Écris dix commentaires sous les bentos des autres.',
  reward: 'Dix commentaires écrits sous les bentos des autres.',
  tip: 'Un mot sous un bento fait toujours plaisir.',
  popy: 'nani',
  tint: 'ramune',
  position: 90,
  active: true,
};

describe('les clés du cache', () => {
  it('toutes sous la racine des succès, relues d’un coup après une publication', () => {
    assert.deepEqual(ACHIEVEMENT_CATALOGUE_KEY, ['achievements', 'catalogue']);
    assert.deepEqual(achievementProgressKey('u1'), ['achievements', 'progress', 'u1']);
    assert.deepEqual(achievementsKey('u1'), ['achievements', 'u1']);
  });
});

describe('le catalogue', () => {
  it('appelle achievement_catalogue, sans argument, et garde les lignes lisibles', async () => {
    stub.enqueue([COMMENTATEUR, { ...COMMENTATEUR, key: 'cassé', title: '' }]);
    const catalogue = await fetchAchievementCatalogue(client);
    assert.equal(stub.requests[0]?.path, '/rest/v1/rpc/achievement_catalogue');
    assert.equal(stub.requests[0]?.method, 'POST');
    assert.equal(catalogue.source, 'base');
    assert.deepEqual(catalogue.items, [COMMENTATEUR]);
  });

  it('interrupteur éteint : un catalogue vide, de la base', async () => {
    stub.enqueue([]);
    assert.deepEqual(await fetchAchievementCatalogue(client), { source: 'base', items: [] });
  });

  it('la fonction manque, base pas migrée : le catalogue du code (D12)', async () => {
    stub.enqueue(MISSING_FUNCTION, 404);
    assert.equal(await fetchAchievementCatalogue(client), CODE_CATALOGUE);
  });

  it('une autre erreur est une panne, qui remonte', async () => {
    stub.enqueue({ code: '57014', message: 'canceling statement due to statement timeout' }, 500);
    await assert.rejects(fetchAchievementCatalogue(client), /statement timeout/);
  });
});

describe('sa progression', () => {
  it('appelle my_achievement_progress et saute un compteur que cette version ne connaît pas', async () => {
    stub.enqueue([
      { counter: 'comments', value: 7 },
      { counter: 'account_days', value: 41 },
      { counter: 'boxes_completed', value: 1 },
      { counter: 'followers', value: 'deux' },
    ]);
    assert.deepEqual(await fetchAchievementProgress(client), [
      { counter: 'comments', value: 7 },
      { counter: 'account_days', value: 41 },
    ]);
    assert.equal(stub.requests[0]?.path, '/rest/v1/rpc/my_achievement_progress');
  });

  it('la fonction manque : pas de progression, comme la 2.0.0', async () => {
    stub.enqueue({ ...MISSING_FUNCTION, message: 'Could not find the function public.my_achievement_progress' }, 404);
    assert.equal(await fetchAchievementProgress(client), null);
  });

  it('une panne remonte', async () => {
    stub.enqueue({ code: '42501', message: 'permission denied for function my_achievement_progress' }, 403);
    await assert.rejects(fetchAchievementProgress(client), /permission denied/);
  });
});

describe('les succès d’un compte (chantier 27)', () => {
  it('ne changent pas : account_achievements_of, son identifiant', async () => {
    stub.enqueue([{ key: 'ten_comments', unlocked_at: '2026-12-07T10:00:00Z' }]);
    assert.deepEqual(await fetchAchievements(client, 'u1'), [{ key: 'ten_comments', unlocked_at: '2026-12-07T10:00:00Z' }]);
    assert.equal(stub.requests[0]?.path, '/rest/v1/rpc/account_achievements_of');
    assert.deepEqual(JSON.parse(stub.requests[0]?.body ?? '{}'), { p_user: 'u1' });
  });
});

describe('isMissingFunction', () => {
  it('PostgREST et Postgres, rien d’autre', () => {
    assert.equal(isMissingFunction({ code: 'PGRST202' }), true);
    assert.equal(isMissingFunction({ code: '42883' }), true);
    for (const code of ['42703', '42501', 'PGRST116', undefined, null]) {
      assert.equal(isMissingFunction({ code }), false, String(code));
    }
    assert.equal(isMissingFunction(null), false);
  });
});

describe('les réglages de l’appareil, avec « Succès » (D2)', () => {
  const SIX = {
    transactional: true,
    editorial: false,
    social_followers: true,
    social_likes: true,
    social_comments: false,
    social_following: true,
  };

  const missing = (column: string) =>
    stub.enqueue(
      { code: '42703', details: null, hint: null, message: `column push_tokens.${column} does not exist` },
      400,
    );
  const query = (index: number) => decodeURIComponent(stub.requests[index]?.query ?? '');

  it('lit les neuf colonnes de son jeton', async () => {
    stub.enqueue([{ ...SIX, achievements: false, trades: true, streak: false }]);
    assert.deepEqual(await selectDeviceSettings(client, 'ExponentPushToken[x]'), {
      ...SIX,
      achievements: false,
      trades: true,
      streak: false,
    });
    assert.equal(stub.requests.length, 1);
    assert.equal(stub.requests[0]?.path, '/rest/v1/push_tokens');
    assert.match(query(0), /achievements,trades,streak/);
    assert.match(query(0), /token=eq\.ExponentPushToken\[x\]/);
  });

  it('sans la colonne de la série (59) : les huit du 47, « Ma série » à `null`', async () => {
    missing('streak');
    stub.enqueue([{ ...SIX, achievements: true, trades: true }]);
    assert.deepEqual(await selectDeviceSettings(client, 'tok'), {
      ...SIX,
      achievements: true,
      trades: true,
      streak: null,
    });
    assert.equal(stub.requests.length, 2);
    assert.doesNotMatch(query(1), /streak/);
    assert.match(query(1), /trades/);
  });

  it('une base bien plus ancienne : les six du 40, le reste à `null` (D12)', async () => {
    missing('streak');
    missing('trades');
    missing('achievements');
    stub.enqueue([SIX]);
    assert.deepEqual(await selectDeviceSettings(client, 'tok'), {
      ...SIX,
      achievements: null,
      trades: null,
      streak: null,
    });
    assert.equal(stub.requests.length, 4);
    assert.doesNotMatch(query(3), /achievements/);
  });

  it('un appareil inconnu : rien ; une autre erreur remonte', async () => {
    stub.enqueue([]);
    assert.equal(await selectDeviceSettings(client, 'tok'), null);
    stub.enqueue({ code: '42501', message: 'permission denied for table push_tokens' }, 403);
    await assert.rejects(selectDeviceSettings(client, 'tok'), (e: { code?: string }) => e.code === '42501');
  });
});
