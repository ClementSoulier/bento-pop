import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  EDITORIAL_ASK_MESSAGE,
  LINE_SETTING,
  LINE_TEXT,
  NOTIFICATION_LINES,
  NO_CHANNEL_BLOCKS,
  PROFILE_TAB,
  PUSH_OFFER_SNOOZE_MS,
  PUSH_REFRESH_INTERVAL_MS,
  apnsSandboxOverride,
  coalescePushRefresh,
  QUIZ_TAB,
  isSocialTarget,
  notificationSection,
  parsePushOfferSnooze,
  shouldOfferPushCard,
  socialPushRoute,
  planItemTarget,
  publishedBentoPage,
  pushAskTitle,
  pushTargetFromData,
  refreshPushRegistration,
  shouldOfferEditorialAsk,
  shouldOfferPushAsk,
  type PushPermission,
  type PushRegistrationDeps,
  type PushRegistrationMemory,
  type PushRegistrationOutcome,
  type PushTarget,
} from './push';

/**
 * Chantier 17, lot 2. Ce qui décide de la demande d'autorisation et de
 * l'enregistrement d'un appareil, sans module natif.
 */
describe('shouldOfferPushAsk', () => {
  it("propose la phrase quand l'autorisation manque et que le système peut encore demander", () => {
    assert.equal(shouldOfferPushAsk({ granted: false, canAskAgain: true }), true);
  });

  it('ne propose rien après un refus définitif : le « Oui » n’ouvrirait aucune boîte', () => {
    assert.equal(shouldOfferPushAsk({ granted: false, canAskAgain: false }), false);
  });

  it('ne propose rien quand tout est déjà accordé', () => {
    assert.equal(shouldOfferPushAsk({ granted: true, canAskAgain: true }), false);
    assert.equal(shouldOfferPushAsk({ granted: true, canAskAgain: false }), false);
  });
});

describe('pushAskTitle', () => {
  it("nomme l'item proposé", () => {
    assert.equal(
      pushAskTitle('Interstellar'),
      'On te prévient quand «\u00a0Interstellar\u00a0» est validé\u00a0?',
    );
  });

  it('ôte les espaces autour du titre', () => {
    assert.equal(pushAskTitle('  Dune  '), 'On te prévient quand «\u00a0Dune\u00a0» est validé\u00a0?');
  });

  it('se passe du titre quand il est vide', () => {
    assert.equal(pushAskTitle('   '), 'On te prévient quand ton item est validé\u00a0?');
  });
});

describe('refreshPushRegistration', () => {
  type Calls = { permission: number; token: number; register: [string, string][] };

  function setup(overrides: Partial<PushRegistrationDeps> & { granted?: PushPermission } = {}) {
    const calls: Calls = { permission: 0, token: 0, register: [] };
    let clock = 1_000_000;
    const deps: PushRegistrationDeps = {
      platform: 'ios',
      userId: () => 'compte-a',
      permission: async () => {
        calls.permission++;
        return overrides.granted ?? { granted: true, canAskAgain: true };
      },
      expoToken: async () => {
        calls.token++;
        return 'ExponentPushToken[appareil]';
      },
      register: async (token, platform) => {
        calls.register.push([token, platform]);
      },
      now: () => clock,
      ...overrides,
    };
    return { deps, calls, advance: (ms: number) => (clock += ms) };
  }

  it('ne fait rien sans session, pas même lire l’autorisation', async () => {
    const { deps, calls } = setup({ userId: () => null });
    const { outcome, memory } = await refreshPushRegistration(deps, null);
    assert.deepEqual(outcome, { state: 'skipped', reason: 'no-session' });
    assert.equal(memory, null);
    assert.equal(calls.permission, 0);
  });

  it('ne demande pas de jeton sans autorisation', async () => {
    const { deps, calls } = setup({ granted: { granted: false, canAskAgain: true } });
    const { outcome } = await refreshPushRegistration(deps, null);
    assert.deepEqual(outcome, { state: 'skipped', reason: 'not-granted' });
    assert.equal(calls.token, 0);
    assert.equal(calls.register.length, 0);
  });

  it("enregistre le jeton avec la plateforme, et s'en souvient", async () => {
    const { deps, calls } = setup({ platform: 'android' });
    const { outcome, memory } = await refreshPushRegistration(deps, null);
    assert.deepEqual(outcome, { state: 'registered', token: 'ExponentPushToken[appareil]' });
    assert.deepEqual(calls.register, [['ExponentPushToken[appareil]', 'android']]);
    assert.deepEqual(memory, { token: 'ExponentPushToken[appareil]', userId: 'compte-a', at: 1_000_000 });
  });

  it('ne refait pas un enregistrement récent du même compte', async () => {
    const { deps, calls, advance } = setup();
    const first = await refreshPushRegistration(deps, null);
    advance(PUSH_REFRESH_INTERVAL_MS - 1);
    const second = await refreshPushRegistration(deps, first.memory);
    assert.deepEqual(second.outcome, { state: 'skipped', reason: 'recent' });
    assert.equal(calls.token, 1);
    assert.equal(second.memory, first.memory);
  });

  it("refait l'enregistrement une fois l'intervalle passé", async () => {
    const { deps, calls, advance } = setup();
    const first = await refreshPushRegistration(deps, null);
    advance(PUSH_REFRESH_INTERVAL_MS);
    const second = await refreshPushRegistration(deps, first.memory);
    assert.equal(second.outcome.state, 'registered');
    assert.equal(calls.register.length, 2);
  });

  it('refait l’enregistrement tout de suite quand le compte a changé', async () => {
    // Une session anonyme perdue recrée un compte sur le même appareil : le
    // jeton doit passer au nouveau compte sans attendre une heure.
    const memory: PushRegistrationMemory = {
      token: 'ExponentPushToken[appareil]',
      userId: 'ancien-compte',
      at: 1_000_000,
    };
    const { deps, calls } = setup();
    const { outcome, memory: next } = await refreshPushRegistration(deps, memory);
    assert.equal(outcome.state, 'registered');
    assert.equal(calls.register.length, 1);
    assert.equal(next?.userId, 'compte-a');
  });

  it('force un enregistrement récent quand on le demande', async () => {
    const { deps, calls } = setup();
    const first = await refreshPushRegistration(deps, null);
    const second = await refreshPushRegistration(deps, first.memory, { force: true });
    assert.equal(second.outcome.state, 'registered');
    assert.equal(calls.register.length, 2);
  });

  it("rend l'échec du jeton sans lever, et garde la mémoire", async () => {
    const { deps } = setup({
      expoToken: async () => {
        throw new Error('pas de google-services.json');
      },
    });
    // Un enregistrement ancien, pour que la tentative ait bien lieu.
    const memory: PushRegistrationMemory = {
      token: 't',
      userId: 'compte-a',
      at: 1_000_000 - PUSH_REFRESH_INTERVAL_MS,
    };
    const result = await refreshPushRegistration(deps, memory);
    assert.equal(result.outcome.state, 'failed');
    assert.equal(result.outcome.state === 'failed' && result.outcome.step, 'token');
    assert.equal(result.memory, memory);
  });

  it("rend l'échec de l'enregistrement sans lever", async () => {
    const { deps } = setup({
      register: async () => {
        throw new Error('réseau');
      },
    });
    const result = await refreshPushRegistration(deps, null);
    assert.equal(result.outcome.state === 'failed' && result.outcome.step, 'register');
    assert.equal(result.memory, null);
  });

  it("rend l'échec de lecture de l'autorisation sans lever", async () => {
    const { deps } = setup({
      permission: async () => {
        throw new Error('module natif absent');
      },
    });
    const result = await refreshPushRegistration(deps, null);
    assert.equal(result.outcome.state === 'failed' && result.outcome.step, 'permission');
  });
});

describe('coalescePushRefresh', () => {
  /** Une tentative qu'on termine à la main, pour tenir deux appels simultanés. */
  function manualRun() {
    const calls: boolean[] = [];
    const pending: ((outcome: PushRegistrationOutcome) => void)[] = [];
    const run = (force: boolean) => {
      calls.push(force);
      return new Promise<PushRegistrationOutcome>((resolve) => pending.push(resolve));
    };
    return { run, calls, finish: (i: number, outcome: PushRegistrationOutcome) => pending[i]?.(outcome) };
  }

  const registered: PushRegistrationOutcome = { state: 'registered', token: 'ExponentPushToken[a]' };
  const notGranted: PushRegistrationOutcome = { state: 'skipped', reason: 'not-granted' };

  it('deux appels simultanés partagent une seule tentative', async () => {
    const { run, calls, finish } = manualRun();
    const refresh = coalescePushRefresh(run);
    const first = refresh();
    const second = refresh();
    finish(0, registered);
    assert.deepEqual(await first, registered);
    assert.deepEqual(await second, registered);
    assert.deepEqual(calls, [false]);
  });

  it('un appel forcé partage une tentative qui a enregistré l’appareil', async () => {
    const { run, calls, finish } = manualRun();
    const refresh = coalescePushRefresh(run);
    const background = refresh();
    const forced = refresh(true);
    finish(0, registered);
    assert.deepEqual(await background, registered);
    assert.deepEqual(await forced, registered);
    assert.deepEqual(calls, [false]);
  });

  it("un appel forcé refait une tentative qui a lu l'autorisation trop tôt", async () => {
    // Le retour au premier plan a lu « pas autorisé » juste avant que la boîte
    // du système ne rende son accord.
    const { run, calls, finish } = manualRun();
    const refresh = coalescePushRefresh(run);
    const background = refresh();
    const forced = refresh(true);
    finish(0, notGranted);
    assert.deepEqual(await background, notGranted);
    await new Promise((resolve) => setImmediate(resolve));
    finish(1, registered);
    assert.deepEqual(await forced, registered);
    assert.deepEqual(calls, [false, true]);
  });

  it('une fois la tentative finie, un nouvel appel en refait une', async () => {
    const { run, calls, finish } = manualRun();
    const refresh = coalescePushRefresh(run);
    const first = refresh();
    finish(0, notGranted);
    await first;
    const second = refresh();
    finish(1, registered);
    assert.deepEqual(await second, registered);
    assert.deepEqual(calls, [false, false]);
  });
});

/**
 * Chantier 17, lot 4. Ce qu'ouvre le tap d'une notification, ce que montre la
 * section du profil, et quand proposer l'accord éditorial.
 */
const ITEM = '0f8d7a3c-2b1e-4c5d-9e6f-7a8b9c0d1e2f';
const KEPT = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

describe('pushTargetFromData', () => {
  it('une validation mène à son item', () => {
    assert.deepEqual(pushTargetFromData({ type: 'item_moderated', status: 'validated', itemId: ITEM }), {
      kind: 'item',
      status: 'validated',
      itemId: ITEM,
      keptItemId: null,
      publishedBentoId: null,
    });
  });

  it('une fusion garde l’item conservé', () => {
    const target = pushTargetFromData({
      type: 'item_moderated',
      status: 'merged',
      itemId: ITEM,
      keptItemId: KEPT,
    });
    assert.equal(target?.kind === 'item' && target.keptItemId, KEPT);
  });

  it('un item conservé mal formé est ignoré, pas la notification', () => {
    const target = pushTargetFromData({ type: 'item_moderated', status: 'merged', itemId: ITEM, keptItemId: 'x' });
    assert.equal(target?.kind === 'item' && target.keptItemId, null);
  });

  it('le rappel d’un bento prêt mène à ce bento, ou au brouillon', () => {
    assert.deepEqual(pushTargetFromData({ type: 'ready_bento', bento: ITEM }), {
      kind: 'ready-bento',
      bento: ITEM,
    });
    assert.deepEqual(pushTargetFromData({ type: 'ready_bento', bento: 'draft' }), {
      kind: 'ready-bento',
      bento: 'draft',
    });
  });

  it('un rappel mal formé ne mène nulle part', () => {
    for (const bento of [undefined, '', 'brouillon', '../profile', 42]) {
      assert.equal(pushTargetFromData({ type: 'ready_bento', bento }), null, String(bento));
    }
  });

  it('une édition mène à son identifiant, nombre ou chiffres', () => {
    assert.deepEqual(pushTargetFromData({ type: 'edition_released', editionId: 7, slug: 'x' }), {
      kind: 'edition',
      editionId: 7,
    });
    assert.deepEqual(pushTargetFromData({ type: 'edition_released', editionId: '7' }), {
      kind: 'edition',
      editionId: 7,
    });
  });

  it('rien d’inattendu ne mène nulle part', () => {
    const refus: unknown[] = [
      null,
      undefined,
      'item_moderated',
      [],
      {},
      { type: 'autre', itemId: ITEM },
      { type: 'item_moderated', status: 'pending', itemId: ITEM },
      { type: 'item_moderated', status: 'validated', itemId: 'pas-un-uuid' },
      { type: 'item_moderated', status: 'validated' },
      { type: 'edition_released', editionId: 0 },
      { type: 'edition_released', editionId: -3 },
      { type: 'edition_released', editionId: 2.5 },
      { type: 'edition_released', editionId: 40000 },
      { type: 'edition_released', editionId: '7; drop' },
      { type: 'edition_released', url: 'https://ailleurs.example' },
    ];
    for (const data of refus) assert.equal(pushTargetFromData(data), null, JSON.stringify(data));
  });
});

/** Chantier 40 (D15, §7) : les données des sortes sociales, telles que le back-office les écrit. */
describe('pushTargetFromData, les sortes sociales (chantier 40)', () => {
  it('un abonné et une demande mènent aux abonnés du destinataire', () => {
    for (const type of ['follow', 'follow_request']) {
      assert.deepEqual(pushTargetFromData({ type, userId: ITEM }), { kind: 'followers', userId: ITEM }, type);
    }
  });

  it('un j’aime et une publication mènent au bento, par son slug', () => {
    for (const type of ['like', 'followed_bento']) {
      assert.deepEqual(
        pushTargetFromData({ type, bentoId: ITEM, pseudo: 'lea.b_2', slug: 'mon-bento' }),
        { kind: 'bento', pseudo: 'lea.b_2', slug: 'mon-bento' },
        type,
      );
    }
  });

  it('sans slug, le bento mène à la page du compte', () => {
    assert.deepEqual(pushTargetFromData({ type: 'like', bentoId: ITEM, pseudo: 'lea' }), {
      kind: 'bento',
      pseudo: 'lea',
      slug: null,
    });
  });

  it('un commentaire, ou une réponse, mène aux commentaires du bento, sur celui-là', () => {
    assert.deepEqual(pushTargetFromData({ type: 'comment', bentoId: ITEM, commentId: KEPT }), {
      kind: 'comments',
      bentoId: ITEM,
      commentId: KEPT,
    });
    for (const commentId of [undefined, 'pas-un-uuid', 4]) {
      assert.deepEqual(pushTargetFromData({ type: 'comment', bentoId: ITEM, commentId }), {
        kind: 'comments',
        bentoId: ITEM,
      });
    }
  });

  it('un pseudo ou un slug qui ne passeraient pas en base ne mènent nulle part', () => {
    const refus: unknown[] = [
      { type: 'follow' },
      { type: 'follow', userId: 'moi' },
      { type: 'follow_request', userId: 42 },
      { type: 'like', bentoId: ITEM },
      { type: 'like', pseudo: 'le' },
      { type: 'like', pseudo: 'un-pseudo-bien-trop-long' },
      { type: 'like', pseudo: '../settings' },
      { type: 'like', pseudo: 'lea/../../x' },
      { type: 'followed_bento', pseudo: 'lea', slug: 'Mon Bento' },
      { type: 'followed_bento', pseudo: 'lea', slug: '../x' },
      { type: 'followed_bento', pseudo: 'lea', slug: 7 },
      { type: 'comment', bentoId: 'pas-un-uuid' },
      { type: 'comment', commentId: ITEM },
      { type: 'social', userId: ITEM },
    ];
    for (const data of refus) assert.equal(pushTargetFromData(data), null, JSON.stringify(data));
  });

  it('les trois cibles sociales et le succès sont laissés à la racine, le reste au composer', () => {
    const social: PushTarget[] = [
      { kind: 'followers', userId: ITEM },
      { kind: 'bento', pseudo: 'lea', slug: null },
      { kind: 'comments', bentoId: ITEM },
      { kind: 'achievement', key: 'ten_comments' },
      { kind: 'series', seriesId: ITEM },
      { kind: 'trade', tradeId: ITEM },
    ];
    const composer: PushTarget[] = [
      { kind: 'item', status: 'validated', itemId: ITEM, keptItemId: null, publishedBentoId: null },
      { kind: 'edition', editionId: 3 },
      { kind: 'ready-bento', bento: 'draft' },
    ];
    for (const target of social) assert.equal(isSocialTarget(target), true, target.kind);
    for (const target of composer) assert.equal(isSocialTarget(target), false, target.kind);
  });
});

describe('le push d’un succès (chantier 42, §7.2 et §8.1)', () => {
  it('lit la clé, celle du code comme celle du back-office', () => {
    for (const key of ['first_bento', 'ten_comments', 'one_year', 'deux_ans', 'recette_double_2']) {
      assert.deepEqual(pushTargetFromData({ type: 'achievement', key }), { kind: 'achievement', key });
    }
  });

  it('refuse une clé absente, vide ou qui ne serait pas une clé', () => {
    for (const key of [undefined, null, '', 'ab', 'Premier', '1er', 'clé', 'a b c', 'x'.repeat(41), 42]) {
      assert.equal(pushTargetFromData({ type: 'achievement', key }), null, String(key));
    }
  });

  it('ouvre son profil, l’onglet, et seulement s’il en a un', () => {
    assert.equal(socialPushRoute({ kind: 'achievement', key: 'bavard' }, { id: ITEM, pseudo: 'lea' }), PROFILE_TAB);
    assert.equal(PROFILE_TAB, '/(tabs)/profile');
    assert.equal(socialPushRoute({ kind: 'achievement', key: 'bavard' }, { id: ITEM, pseudo: null }), null);
    assert.equal(socialPushRoute({ kind: 'achievement', key: 'bavard' }, null), null);
  });
});

describe('l’annonce d’une série (chantier 44, §6.9)', () => {
  it('lit la série, ce que le back-office envoie', () => {
    assert.deepEqual(pushTargetFromData({ type: 'collection_series', seriesId: ITEM }), {
      kind: 'series',
      seriesId: ITEM,
    });
  });

  it('refuse une série absente ou qui ne serait pas un identifiant', () => {
    for (const seriesId of [undefined, null, '', 'les-popys', 42, `${ITEM}x`]) {
      assert.equal(pushTargetFromData({ type: 'collection_series', seriesId }), null, String(seriesId));
    }
  });

  it('ouvre la boîte de la série, avec ou sans profil', () => {
    const route = { pathname: '/album/[seriesId]', params: { seriesId: ITEM } };
    assert.deepEqual(socialPushRoute({ kind: 'series', seriesId: ITEM }, { id: ITEM, pseudo: 'lea' }), route);
    assert.deepEqual(socialPushRoute({ kind: 'series', seriesId: ITEM }, null), route);
  });
});

describe('le push d’un échange (chantier 47, §3.8)', () => {
  it('lit les quatre sortes, ce que le back-office envoie', () => {
    for (const type of ['trade_offer', 'trade_accepted', 'trade_refused', 'trade_expired']) {
      assert.deepEqual(pushTargetFromData({ type, tradeId: ITEM }), { kind: 'trade', tradeId: ITEM });
    }
  });

  it('annulé par l’équipe, il n’a pas de push (T10) ; un échange illisible n’ouvre rien', () => {
    assert.equal(pushTargetFromData({ type: 'trade_voided', tradeId: ITEM }), null);
    for (const tradeId of [undefined, null, '', 'troc', 42]) {
      assert.equal(pushTargetFromData({ type: 'trade_offer', tradeId }), null, String(tradeId));
    }
  });

  it('ouvre cet échange, comme la ligne de Notifs', () => {
    assert.deepEqual(socialPushRoute({ kind: 'trade', tradeId: ITEM }, { id: ITEM, pseudo: 'lea' }), {
      pathname: '/trades/[tradeId]',
      params: { tradeId: ITEM },
    });
  });
});

describe('socialPushRoute (chantier 40, D15)', () => {
  const moi = { id: ITEM, pseudo: 'lea' };

  it('ses abonnés, l’onglet des abonnés, avec son pseudo', () => {
    assert.deepEqual(socialPushRoute({ kind: 'followers', userId: ITEM }, moi), {
      pathname: '/follows/[userId]',
      params: { userId: ITEM, pseudo: 'lea', tab: 'followers' },
    });
  });

  it('les abonnés d’un autre compte que celui du téléphone : rien (D16)', () => {
    assert.equal(socialPushRoute({ kind: 'followers', userId: KEPT }, moi), null);
    assert.equal(socialPushRoute({ kind: 'followers', userId: ITEM }, { id: ITEM, pseudo: null }), null);
    assert.equal(socialPushRoute({ kind: 'followers', userId: ITEM }, null), null);
  });

  it('le bento par son slug, principal compris ; sans slug, le compte', () => {
    assert.equal(socialPushRoute({ kind: 'bento', pseudo: 'tom', slug: 'mon-bento' }, moi), '/u/tom/mon-bento');
    assert.equal(socialPushRoute({ kind: 'bento', pseudo: 'tom', slug: null }, null), '/u/tom');
  });

  it('les commentaires du bento, sur celui du push (R9 du 62)', () => {
    assert.deepEqual(socialPushRoute({ kind: 'comments', bentoId: KEPT }, moi), {
      pathname: '/comments/[bentoId]',
      params: { bentoId: KEPT },
    });
    assert.deepEqual(socialPushRoute({ kind: 'comments', bentoId: KEPT, commentId: ITEM }, moi), {
      pathname: '/comments/[bentoId]',
      params: { bentoId: KEPT, comment: ITEM },
    });
  });
});

describe('le rappel de la série (chantier 59, D12)', () => {
  it('ouvre l’onglet Quiz, avec ou sans profil', () => {
    const target = pushTargetFromData({ type: 'streak_reminder' });
    assert.deepEqual(target, { kind: 'streak' });
    assert.ok(target && isSocialTarget(target));
    assert.equal(socialPushRoute(target, { id: ITEM, pseudo: 'lea' }), QUIZ_TAB);
    assert.equal(socialPushRoute(target, null), QUIZ_TAB);
  });
});

describe('le bento publié par la validation (chantier 18)', () => {
  const BENTO = '0f1e2d3c-4b5a-4968-8778-a1b2c3d4e5f6';

  it('la cible garde le bento publié', () => {
    const target = pushTargetFromData({
      type: 'item_moderated',
      status: 'validated',
      itemId: ITEM,
      publishedBentoId: BENTO,
    });
    assert.equal(target?.kind === 'item' && target.publishedBentoId, BENTO);
  });

  it('un bento mal formé est ignoré, pas la notification', () => {
    const target = pushTargetFromData({
      type: 'item_moderated',
      status: 'validated',
      itemId: ITEM,
      publishedBentoId: 'pas-un-uuid',
    });
    assert.equal(target?.kind, 'item');
    assert.equal(target?.kind === 'item' && target.publishedBentoId, null);
  });

  it('le tap ouvre la page publique du bento : le principal à l’adresse du compte', () => {
    const own = [
      { id: BENTO, slug: 'mon-bento', isPrimary: true },
      { id: 'autre', slug: 'duel', isPrimary: false },
    ];
    assert.equal(publishedBentoPage(BENTO, { own, pseudo: 'marie' }), '/u/marie');
    assert.equal(publishedBentoPage('autre', { own, pseudo: 'marie' }), '/u/marie/duel');
  });

  it('un bento inconnu du téléphone, ou sans pseudo : nulle part', () => {
    const own = [{ id: BENTO, slug: 'mon-bento', isPrimary: true }];
    assert.equal(publishedBentoPage('inconnu', { own, pseudo: 'marie' }), null);
    assert.equal(publishedBentoPage(BENTO, { own, pseudo: null }), null);
  });
});

describe('planItemTarget', () => {
  const valide = (over: Partial<Extract<PushTarget, { kind: 'item' }>> = {}) => ({
    kind: 'item' as const,
    status: 'validated' as const,
    itemId: ITEM,
    keptItemId: null,
    publishedBentoId: null,
    ...over,
  });
  const rien = { shown: [], placements: [], currentBentoId: 'courant', primaryBentoId: 'principal' };

  it('l’item dans ce que le composer affiche, brouillon compris : on reste', () => {
    const plan = planItemTarget(valide(), { ...rien, shown: [{ caseKey: 'film', itemId: ITEM }] });
    assert.deepEqual(plan, { where: 'shown', caseKey: 'film', openSearch: false });
  });

  it('un refus ouvre en plus la recherche de la case (D22)', () => {
    const plan = planItemTarget(valide({ status: 'rejected' }), {
      ...rien,
      shown: [{ caseKey: 'film', itemId: ITEM }],
    });
    assert.equal(plan?.openSearch, true);
  });

  it('une fusion cherche d’abord l’item conservé', () => {
    const plan = planItemTarget(valide({ status: 'merged', keptItemId: KEPT }), {
      ...rien,
      shown: [
        { caseKey: 'livre', itemId: ITEM },
        { caseKey: 'film', itemId: KEPT },
      ],
    });
    assert.deepEqual(plan, { where: 'shown', caseKey: 'film', openSearch: false });
  });

  it('dans un autre bento : celui qu’on édite, puis le principal, puis un autre', () => {
    const ailleurs = { bentoId: 'autre', categoryId: 3, itemId: ITEM };
    const principal = { bentoId: 'principal', categoryId: 1, itemId: ITEM };
    const courant = { bentoId: 'courant', categoryId: 2, itemId: ITEM };
    assert.deepEqual(planItemTarget(valide(), { ...rien, placements: [ailleurs, principal, courant] }), {
      where: 'bento',
      bentoId: 'courant',
      categoryId: 2,
      openSearch: false,
    });
    assert.equal(planItemTarget(valide(), { ...rien, placements: [ailleurs, principal] })?.where, 'bento');
    assert.deepEqual(
      planItemTarget(valide(), { ...rien, placements: [ailleurs, principal] }),
      { where: 'bento', bentoId: 'principal', categoryId: 1, openSearch: false },
    );
    assert.deepEqual(planItemTarget(valide(), { ...rien, placements: [ailleurs] }), {
      where: 'bento',
      bentoId: 'autre',
      categoryId: 3,
      openSearch: false,
    });
  });

  it('ce qui est affiché passe avant la base', () => {
    const plan = planItemTarget(valide(), {
      ...rien,
      shown: [{ caseKey: 'film', itemId: ITEM }],
      placements: [{ bentoId: 'autre', categoryId: 3, itemId: ITEM }],
    });
    assert.equal(plan?.where, 'shown');
  });

  it('l’item remplacé entre-temps : nulle part où aller', () => {
    assert.equal(planItemTarget(valide(), rien), null);
  });

  it('un refus d’un compte avec profil : sa case lue en base, dans le bento affiché (D28)', () => {
    // Le composer n'affiche plus un item refusé, mais la case le désigne
    // toujours en base : on reste sur le bento, et la recherche s'ouvre.
    const plan = planItemTarget(valide({ status: 'rejected' }), {
      ...rien,
      placements: [{ bentoId: 'courant', categoryId: 1, itemId: ITEM }],
    });
    assert.deepEqual(plan, { where: 'bento', bentoId: 'courant', categoryId: 1, openSearch: true });
  });

  it('un refus déjà retiré du brouillon : la recherche de sa case d’origine (D25)', () => {
    assert.deepEqual(planItemTarget(valide({ status: 'rejected' }), { ...rien, originCaseKey: 'film' }), {
      where: 'shown',
      caseKey: 'film',
      openSearch: true,
    });
  });

  it('la case d’origine ne sert qu’à un refus', () => {
    assert.equal(planItemTarget(valide(), { ...rien, originCaseKey: 'film' }), null);
  });
});

describe('notificationSection', () => {
  const sans = NO_CHANNEL_BLOCKS;
  const reglages = {
    transactional: true,
    editorial: false,
    social_followers: true,
    social_likes: false,
    social_comments: true,
    social_following: true,
    achievements: false,
    trades: true,
    streak: false,
  };

  it('jamais demandée : on propose d’activer', () => {
    assert.deepEqual(
      notificationSection({ permission: { granted: false, canAskAgain: true }, device: null, channels: sans, tradesOpen: true, streakOpen: true }),
      { state: 'ask' },
    );
  });

  it('refusée pour de bon : on renvoie aux réglages du téléphone', () => {
    assert.deepEqual(
      notificationSection({ permission: { granted: false, canAskAgain: false }, device: reglages, channels: sans, tradesOpen: true, streakOpen: true }),
      { state: 'blocked' },
    );
  });

  it('accordée sans appareil enregistré : indisponible, pas deux interrupteurs inertes', () => {
    assert.deepEqual(
      notificationSection({ permission: { granted: true, canAskAgain: true }, device: null, channels: sans, tradesOpen: true, streakOpen: true }),
      { state: 'unavailable' },
    );
  });

  it('accordée : les neuf interrupteurs, et le canal qu’Android a coupé', () => {
    assert.deepEqual(
      notificationSection({
        permission: { granted: true, canAskAgain: false },
        device: reglages,
        channels: { ...sans, editions: true, comments: true, achievements: true },
        tradesOpen: true,
        streakOpen: true,
      }),
      {
        state: 'ready',
        lines: ['items', 'editions', 'followers', 'likes', 'comments', 'following', 'achievements', 'trades', 'streak'],
        items: { on: true, blockedBySystem: false },
        editions: { on: false, blockedBySystem: true },
        followers: { on: true, blockedBySystem: false },
        likes: { on: false, blockedBySystem: false },
        comments: { on: true, blockedBySystem: true },
        following: { on: true, blockedBySystem: false },
        achievements: { on: false, blockedBySystem: true },
        trades: { on: true, blockedBySystem: false },
        streak: { on: false, blockedBySystem: false },
      },
    );
  });

  it('une base sans « Succès » (D12 du 42) : les six du 40, la ligne cachée', () => {
    const section = notificationSection({
      permission: { granted: true, canAskAgain: true },
      device: { ...reglages, achievements: null, trades: null, streak: null },
      channels: sans,
      tradesOpen: true,
      streakOpen: true,
    });
    assert.equal(section.state, 'ready');
    if (section.state !== 'ready') return;
    assert.deepEqual(section.lines, ['items', 'editions', 'followers', 'likes', 'comments', 'following']);
    assert.equal(section.items.on, true);
  });

  it('« Échanges » (T9 du 47) : seulement l’échange ouvert, et si la base le connaît', () => {
    const montre = (trades: boolean | null, tradesOpen: boolean) => {
      const section = notificationSection({
        permission: { granted: true, canAskAgain: true },
        device: { ...reglages, trades },
        channels: sans,
        tradesOpen,
        streakOpen: true,
      });
      return section.state === 'ready' && section.lines.includes('trades');
    };
    assert.equal(montre(true, true), true);
    assert.equal(montre(false, true), true);
    assert.equal(montre(true, false), false);
    assert.equal(montre(null, true), false);
  });

  it('« Ma série » (D12 du 59) : seulement la série allumée, et si la base la connaît', () => {
    const montre = (streak: boolean | null, streakOpen: boolean) => {
      const section = notificationSection({
        permission: { granted: true, canAskAgain: true },
        device: { ...reglages, streak },
        channels: sans,
        tradesOpen: true,
        streakOpen,
      });
      return section.state === 'ready' && section.lines.includes('streak');
    };
    assert.equal(montre(false, true), true);
    assert.equal(montre(true, false), false);
    assert.equal(montre(null, true), false);
  });

  it('chaque ligne lit sa propre colonne, aucune celle d’une autre (D26 du 40)', () => {
    for (const line of NOTIFICATION_LINES) {
      const seule = Object.fromEntries(
        Object.values(LINE_SETTING).map((column) => [column, column === LINE_SETTING[line]]),
      ) as typeof reglages;
      const section = notificationSection({
        permission: { granted: true, canAskAgain: true },
        device: seule,
        channels: sans,
        tradesOpen: true,
        streakOpen: true,
      });
      assert.equal(section.state, 'ready');
      if (section.state !== 'ready') continue;
      for (const other of NOTIFICATION_LINES) {
        assert.equal(section[other].on, other === line, `${line} → ${other}`);
      }
    }
  });
});

/** Chantier 40 (D3, D6) : les quatre lignes, et leurs canaux Android ; le 42 en ajoute une (D2). */
describe('les lignes des réglages (chantiers 40, 42, 47 et 59)', () => {
  it('les deux du 17, les quatre du 40, « Succès », « Échanges » puis « Ma série », dans l’ordre des spécifications', () => {
    assert.deepEqual(NOTIFICATION_LINES, [
      'items',
      'editions',
      'followers',
      'likes',
      'comments',
      'following',
      'achievements',
      'trades',
      'streak',
    ]);
    assert.deepEqual(
      NOTIFICATION_LINES.map((line) => LINE_TEXT[line].title),
      ['Mes items', 'Les éditions', 'Abonnés', 'J’aime', 'Commentaires', 'Comptes suivis', 'Succès', 'Échanges', 'Ma série'],
    );
  });

  it('« Succès », le texte du §8.1 du 42, sur le canal où le back-office l’envoie', () => {
    assert.equal(LINE_TEXT.achievements.help, 'Quand tu débloques un succès.');
    // `ACHIEVEMENT_CHANNEL` de `apps/admin/src/lib/push/content.ts`.
    const admin = readFileSync(join(__dirname, '..', '..', '..', 'admin', 'src', 'lib', 'push', 'content.ts'), 'utf8');
    assert.match(admin, /ACHIEVEMENT_CHANNEL = 'achievements'/);
    assert.ok((NOTIFICATION_LINES as readonly string[]).includes('achievements'));
  });

  it('les canaux sont ceux où le back-office envoie (SOCIAL_CHANNEL de son content.ts)', () => {
    // follow et follow_request → followers ; like → likes ; comment → comments ;
    // followed_bento → following ; trade_* → trades. Un canal que l'app ne crée pas tomberait
    // dans le canal par défaut d'Android, qu'on ne peut pas couper seul.
    for (const channel of ['followers', 'likes', 'comments', 'following', 'trades']) {
      assert.ok((NOTIFICATION_LINES as readonly string[]).includes(channel), channel);
    }
  });

  it('chaque ligne règle sa colonne de push_tokens', () => {
    assert.deepEqual(LINE_SETTING, {
      items: 'transactional',
      editions: 'editorial',
      followers: 'social_followers',
      likes: 'social_likes',
      comments: 'social_comments',
      following: 'social_following',
      achievements: 'achievements',
      trades: 'trades',
      streak: 'streak',
    });
  });

  it('les aides du §5.4, et une insécable avant « h »', () => {
    assert.equal(LINE_TEXT.followers.help, 'Quand quelqu’un te suit ou demande à te suivre.');
    assert.equal(LINE_TEXT.likes.help, 'Quand ton bento est aimé, au plus une fois par heure.');
    assert.equal(LINE_TEXT.comments.help, 'Quand quelqu’un commente ton bento ou te répond.');
    assert.equal(LINE_TEXT.following.help, 'Quand un compte que tu suis publie un bento.');
    assert.ok(LINE_TEXT.editions.help.includes('18\u00a0h'));
  });

  it('le jour des éditions, le même dans les réglages et dans la demande', () => {
    assert.ok(LINE_TEXT.editions.help.endsWith('le lundi à 18\u00a0h.'));
    assert.ok(EDITORIAL_ASK_MESSAGE.endsWith('le lundi à 18\u00a0h.'));
  });
});

describe('shouldOfferPushCard (chantier 40, D14)', () => {
  const jamais = { granted: false, canAskAgain: true };
  const now = Date.UTC(2026, 11, 2, 12);
  const jour = 24 * 60 * 60 * 1000;

  it('un compte avec un profil, jamais sollicité, sans croix : la carte', () => {
    assert.equal(shouldOfferPushCard({ permission: jamais, hasProfile: true, dismissedAt: null, now }), true);
  });

  it('pas sans profil : rien ne peut lui arriver', () => {
    assert.equal(shouldOfferPushCard({ permission: jamais, hasProfile: false, dismissedAt: null, now }), false);
  });

  it('pas quand c’est accordé, ni quand le système ne peut plus demander', () => {
    for (const permission of [
      { granted: true, canAskAgain: true },
      { granted: true, canAskAgain: false },
      { granted: false, canAskAgain: false },
    ]) {
      assert.equal(
        shouldOfferPushCard({ permission, hasProfile: true, dismissedAt: null, now }),
        false,
        JSON.stringify(permission),
      );
    }
  });

  it('rangée 30 jours par la croix ou un refus, puis elle revient', () => {
    const at = (days: number) => shouldOfferPushCard({ permission: jamais, hasProfile: true, dismissedAt: now - days * jour, now });
    assert.equal(at(0), false);
    assert.equal(at(29), false);
    assert.equal(PUSH_OFFER_SNOOZE_MS, 30 * jour);
    assert.equal(at(30), true);
  });

  it('une croix datée dans le futur, l’horloge reculée, ne retient rien', () => {
    assert.equal(shouldOfferPushCard({ permission: jamais, hasProfile: true, dismissedAt: now + jour, now }), true);
  });

  it('la date rangée se relit, ou ne retient rien', () => {
    assert.equal(parsePushOfferSnooze(String(now)), now);
    for (const raw of [null, '', 'hier', '-5', '0', 'NaN']) assert.equal(parsePushOfferSnooze(raw), null, String(raw));
  });

  it('aucun canal coupé par défaut', () => {
    assert.ok(NOTIFICATION_LINES.every((line) => NO_CHANNEL_BLOCKS[line] === false));
  });
});

describe('shouldOfferEditorialAsk', () => {
  const peutDemander = { granted: false, canAskAgain: true };

  it('la première fois, autorisation accordée ou encore demandable', () => {
    assert.equal(
      shouldOfferEditorialAsk({ permission: { granted: true, canAskAgain: false }, editorialOn: false, alreadyAnswered: false }),
      true,
    );
    assert.equal(shouldOfferEditorialAsk({ permission: peutDemander, editorialOn: false, alreadyAnswered: false }), true);
  });

  it('jamais deux fois : après un oui comme après un non, le profil décide', () => {
    assert.equal(shouldOfferEditorialAsk({ permission: peutDemander, editorialOn: false, alreadyAnswered: true }), false);
  });

  it('pas quand les éditions sont déjà allumées', () => {
    assert.equal(
      shouldOfferEditorialAsk({ permission: { granted: true, canAskAgain: true }, editorialOn: true, alreadyAnswered: false }),
      false,
    );
  });

  it('pas quand le système ne peut plus demander : le oui n’ouvrirait rien', () => {
    assert.equal(
      shouldOfferEditorialAsk({ permission: { granted: false, canAskAgain: false }, editorialOn: false, alreadyAnswered: false }),
      false,
    );
  });
});

/**
 * Chantier 17, lot 5b. Le simulateur iOS ne reçoit que par le bac à sable
 * d'APNs ; sans profil embarqué, son jeton partait déclaré en production.
 */
describe('apnsSandboxOverride', () => {
  it('le simulateur : iOS, build de développement, aucun profil', () => {
    assert.equal(apnsSandboxOverride({ platform: 'ios', dev: true, profileEnvironment: null }), true);
  });

  it('une build de production sans profil lisible garde le choix d’expo-notifications', () => {
    assert.equal(apnsSandboxOverride({ platform: 'ios', dev: false, profileEnvironment: null }), false);
  });

  it('un profil présent décide seul, en développement comme en production', () => {
    for (const profileEnvironment of ['development', 'production']) {
      assert.equal(apnsSandboxOverride({ platform: 'ios', dev: true, profileEnvironment }), false);
    }
  });

  it('un profil qui ne se lit pas ne force rien', () => {
    assert.equal(apnsSandboxOverride({ platform: 'ios', dev: true, profileEnvironment: undefined }), false);
  });

  it('Android ne passe pas par APNs', () => {
    assert.equal(apnsSandboxOverride({ platform: 'android', dev: true, profileEnvironment: null }), false);
  });
});
