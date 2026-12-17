import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PushSocialMessage } from '@bento-pop/supabase-mobile/types';
import type { AnnounceableEdition } from './announce';
import type { PushMessage } from './content';
import {
  type AchievementForPush,
  type BentoForPush,
  type ItemForPush,
  type NewTicket,
  type PushDeps,
  type PushSender,
  type PushStore,
  type SeriesForPush,
  type StreakReminder,
  announceSeries,
  checkReceipts,
  notifyAchievement,
  notifyItemModerated,
  notifySocial,
  runTick,
  sendStreakReminders,
} from './pipeline';
import type { PushTokenRow } from './recipients';
import type { PushReceipt, PushTicket } from './tickets';

/**
 * Les deux parcours complets, sur une base et un Expo simulés. La base
 * simulée filtre moins que la vraie requête : c'est la règle de
 * `recipients.ts` qui doit écarter les appareils, et ces tests le prouvent.
 */

// Jeudi 24 septembre 2026, 18 h 05 à Paris.
const maintenant = new Date('2026-09-24T16:05:00Z');
const hier = '2026-09-23T16:05:00Z';

type Ticket = NewTicket & { createdAt: string; checkedAt: string | null; status: string | null };

function fausseBase(seed: {
  items?: ItemForPush[];
  bentos?: BentoForPush[];
  tokens?: PushTokenRow[];
  editions?: AnnounceableEdition[];
  tickets?: Ticket[];
  /** Ce que la base rendrait au geste : ce qui partage un identifiant avec l'appel. */
  social?: PushSocialMessage[];
  /** Ce que la base rendrait au battement, une seule fois. */
  due?: PushSocialMessage[];
  /** Chantier 42 : les succès que les comptes ont, avec leurs textes. */
  achievements?: (AchievementForPush & { userId: string; key: string })[];
  /** Chantier 44 : les séries, et la dernière version de l'app de chaque compte. */
  series?: SeriesForPush[];
  appVersions?: Record<string, string>;
  /** Chantier 59 : ce que la base rendrait au battement du soir, une seule fois. */
  reminders?: StreakReminder[];
}) {
  const state = {
    items: seed.items ?? [],
    bentos: seed.bentos ?? [],
    tokens: seed.tokens ?? [],
    editions: seed.editions ?? [],
    tickets: seed.tickets ?? [],
    social: seed.social ?? [],
    due: seed.due ?? [],
    achievements: seed.achievements ?? [],
    series: seed.series ?? [],
    appVersions: seed.appVersions ?? {},
    reminders: seed.reminders ?? [],
    remindersReleased: [] as string[][],
    taken: [] as string[][],
    skipped: [] as { ids: string[]; reason: string }[],
    released: [] as string[][],
    sent: [] as { kind: string; at: string }[],
    errors: [] as string[],
  };
  const store: PushStore = {
    item: async (id) => state.items.find((i) => i.id === id) ?? null,
    bento: async (id) => state.bentos.find((b) => b.id === id) ?? null,
    achievement: async (userId, key) => {
      const found = state.achievements.find((a) => a.userId === userId && a.key === key);
      return found
        ? {
            unlockedAt: found.unlockedAt,
            pushTitle: found.pushTitle,
            pushBody: found.pushBody,
            enabled: found.enabled,
            capsule: found.capsule,
          }
        : null;
    },
    tokensOfUser: async (userId) => state.tokens.filter((t) => t.user_id === userId),
    editorialTokens: async () => state.tokens,
    saveTickets: async (rows) => {
      for (const r of rows) {
        state.tickets.push({ ...r, createdAt: maintenant.toISOString(), checkedAt: null, status: null });
      }
    },
    revokeTokens: async (ids, at) => {
      for (const t of state.tokens) if (ids.includes(t.id)) t.revoked_at = at.toISOString();
    },
    dueEditions: async () => state.editions.filter((e) => e.announced_at === null).map((e) => ({ ...e })),
    claimEdition: async (id, at) => {
      const e = state.editions.find((x) => x.id === id);
      if (!e || e.announced_at !== null) return false;
      e.announced_at = at.toISOString();
      return true;
    },
    releaseEdition: async (id) => {
      const e = state.editions.find((x) => x.id === id);
      if (e) e.announced_at = null;
    },
    expireTickets: async (before, at) => {
      let n = 0;
      for (const t of state.tickets) {
        if (t.checkedAt === null && Date.parse(t.createdAt) < before.getTime()) {
          t.checkedAt = at.toISOString();
          t.status = 'expired';
          n += 1;
        }
      }
      return n;
    },
    ticketsToCheck: async (before, after) =>
      state.tickets
        .filter(
          (t) =>
            t.checkedAt === null &&
            Date.parse(t.createdAt) <= before.getTime() &&
            Date.parse(t.createdAt) > after.getTime(),
        )
        .map((t) => ({ ticketId: t.ticketId, tokenId: t.tokenId })),
    saveReceipts: async (checked, at) => {
      for (const c of checked) {
        const t = state.tickets.find((x) => x.ticketId === c.ticketId);
        if (t) {
          t.checkedAt = at.toISOString();
          t.status = c.status;
        }
      }
    },
    noteSent: async (kind, at) => {
      state.sent.push({ kind, at: at.toISOString() });
    },
    noteError: async (message) => {
      state.errors.push(message);
    },
    takeSocial: async (ids) => {
      state.taken.push(ids);
      const out = state.social.filter((m) => m.event_ids.some((id) => ids.includes(id)));
      // Prises une fois : la base les marque envoyées.
      state.social = state.social.filter((m) => !out.includes(m));
      return out;
    },
    dueSocial: async () => state.due.splice(0),
    tokensOfUsers: async (userIds) => state.tokens.filter((t) => userIds.includes(t.user_id)),
    skipSocial: async (ids, reason) => {
      state.skipped.push({ ids, reason });
    },
    releaseSocial: async (ids) => {
      state.released.push(ids);
    },
    series: async (id) => {
      const found = state.series.find((s) => s.id === id);
      return found ? { ...found } : null;
    },
    claimSeries: async (id, at) => {
      const s = state.series.find((x) => x.id === id);
      if (!s || s.announcedAt !== null) return false;
      s.announcedAt = at.toISOString();
      return true;
    },
    releaseSeries: async (id) => {
      const s = state.series.find((x) => x.id === id);
      if (s) s.announcedAt = null;
    },
    appVersions: async (userIds) =>
      new Map(userIds.map((u) => [u, state.appVersions[u] ?? null] as const)),
    takeStreakReminders: async () => state.reminders.splice(0),
    releaseStreakReminders: async (ids) => {
      state.remindersReleased.push(ids);
    },
  };
  return { state, store };
}

function fauxExpo(options: {
  ticket?: (m: PushMessage) => PushTicket;
  receipts?: Record<string, PushReceipt>;
  receiptsFail?: boolean;
} = {}) {
  const calls = { sent: [] as PushMessage[][], receipts: [] as string[][] };
  let n = 0;
  const sender: PushSender = {
    send: async (messages) => {
      calls.sent.push(messages);
      return messages.map((m) => options.ticket?.(m) ?? { status: 'ok', id: `ticket-${++n}` });
    },
    receipts: async (ids) => {
      calls.receipts.push(ids);
      if (options.receiptsFail) throw new Error('fetch failed');
      return options.receipts ?? {};
    },
  };
  return { calls, sender };
}

const appareil = (id: string, over: Partial<PushTokenRow> = {}): PushTokenRow => ({
  id,
  user_id: 'auteur',
  token: `ExponentPushToken[${id}]`,
  transactional: true,
  editorial: false,
  social_followers: true,
  social_likes: true,
  social_comments: true,
  social_following: true,
  achievements: true,
  trades: true,
  streak: false,
  last_seen_at: hier,
  revoked_at: null,
  ...over,
});

const item = (over: Partial<ItemForPush> = {}): ItemForPush => ({
  id: 'item-1',
  title: 'Interstellar',
  status: 'validated',
  submittedBy: 'auteur',
  rejectedReason: null,
  keptItemId: null,
  keptTitle: null,
  ...over,
});

const deps = (store: PushStore, sender: PushSender): PushDeps => ({ store, sender, now: () => maintenant });

describe('un item validé prévient son auteur', () => {
  it('un message par appareil actif, tickets rangés avec l’item', async () => {
    const { state, store } = fausseBase({
      items: [item()],
      tokens: [
        appareil('iphone'),
        appareil('ipad'),
        appareil('coupe', { transactional: false }),
        appareil('perdu', { revoked_at: hier }),
        appareil('ailleurs', { user_id: 'quelqu-un' }),
      ],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await notifyItemModerated({ itemId: 'item-1', status: 'validated' }, deps(store, sender));

    assert.deepEqual(outcome, { state: 'sent', recipients: 2, accepted: 2, revoked: 0, errors: [] });
    assert.deepEqual(calls.sent[0]?.map((m) => m.to), [
      'ExponentPushToken[iphone]',
      'ExponentPushToken[ipad]',
    ]);
    assert.deepEqual(calls.sent[0]?.[0], {
      to: 'ExponentPushToken[iphone]',
      title: 'Proposition validée',
      body: '« Interstellar » est au catalogue : ta case est en ligne.',
      data: { type: 'item_moderated', status: 'validated', itemId: 'item-1' },
      channelId: 'items',
      sound: 'default',
      priority: 'default',
    });
    assert.deepEqual(
      state.tickets.map((t) => [t.tokenId, t.kind, t.itemId]),
      [
        ['iphone', 'item_moderated', 'item-1'],
        ['ipad', 'item_moderated', 'item-1'],
      ],
    );
    assert.deepEqual(state.sent, [{ kind: 'item_moderated', at: maintenant.toISOString() }]);
  });

  it('une fusion nomme l’item conservé et le désigne (D12)', async () => {
    const { store } = fausseBase({
      items: [item({ status: 'merged', title: 'interstelar', keptItemId: 'item-canon', keptTitle: 'Interstellar' })],
      tokens: [appareil('iphone')],
    });
    const { calls, sender } = fauxExpo();
    await notifyItemModerated({ itemId: 'item-1', status: 'merged' }, deps(store, sender));
    const message = calls.sent[0]?.[0];
    assert.equal(message?.body, '« Interstellar » est au catalogue : ta case est en ligne.');
    assert.deepEqual(message?.data, {
      type: 'item_moderated',
      status: 'merged',
      itemId: 'item-1',
      keptItemId: 'item-canon',
    });
  });

  it('la validation qui publie le bento : « Bento publié », et le tap porte le bento (chantier 18)', async () => {
    const { store } = fausseBase({
      items: [item()],
      bentos: [{ id: 'bento-1', userId: 'auteur', publishedAt: maintenant.toISOString() }],
      tokens: [appareil('iphone')],
    });
    const { calls, sender } = fauxExpo();
    await notifyItemModerated(
      { itemId: 'item-1', status: 'validated', publishedBentoId: 'bento-1' },
      deps(store, sender),
    );
    const message = calls.sent[0]?.[0];
    assert.equal(message?.title, 'Bento publié');
    assert.equal(message?.body, '« Interstellar » est validé : ton bento est en ligne.');
    assert.deepEqual(message?.data, {
      type: 'item_moderated',
      status: 'validated',
      itemId: 'item-1',
      publishedBentoId: 'bento-1',
    });
  });

  it('un bento d’un autre compte, plus en ligne ou inconnu : « Proposition validée », sans bento', async () => {
    for (const bento of [
      { id: 'bento-1', userId: 'quelqu-un', publishedAt: maintenant.toISOString() },
      { id: 'bento-1', userId: 'auteur', publishedAt: null },
      null,
    ]) {
      const { store } = fausseBase({
        items: [item()],
        bentos: bento ? [bento] : [],
        tokens: [appareil('iphone')],
      });
      const { calls, sender } = fauxExpo();
      await notifyItemModerated(
        { itemId: 'item-1', status: 'validated', publishedBentoId: 'bento-1' },
        deps(store, sender),
      );
      const message = calls.sent[0]?.[0];
      assert.equal(message?.title, 'Proposition validée', JSON.stringify(bento));
      assert.equal(message?.data.publishedBentoId, undefined, JSON.stringify(bento));
    }
  });

  it('un refus porte sa raison', async () => {
    const { store } = fausseBase({
      items: [item({ status: 'rejected', rejectedReason: 'Déjà au catalogue.' })],
      tokens: [appareil('iphone')],
    });
    const { calls, sender } = fauxExpo();
    await notifyItemModerated({ itemId: 'item-1', status: 'rejected' }, deps(store, sender));
    assert.equal(calls.sent[0]?.[0]?.body, '« Interstellar » : Déjà au catalogue.');
  });

  it('validé puis refusé aussitôt : l’événement périmé n’envoie rien', async () => {
    const { store } = fausseBase({ items: [item({ status: 'rejected' })], tokens: [appareil('iphone')] });
    const { calls, sender } = fauxExpo();
    const outcome = await notifyItemModerated({ itemId: 'item-1', status: 'validated' }, deps(store, sender));
    assert.deepEqual(outcome, { state: 'skipped', reason: 'superseded' });
    assert.equal(calls.sent.length, 0);
  });

  it('un item inconnu, sans auteur, ou sans appareil : rien ne part', async () => {
    const { store } = fausseBase({
      items: [item({ id: 'sans-auteur', submittedBy: null }), item({ id: 'sans-appareil', submittedBy: 'x' })],
      tokens: [appareil('iphone')],
    });
    const { calls, sender } = fauxExpo();
    const d = deps(store, sender);
    assert.deepEqual(await notifyItemModerated({ itemId: 'inconnu', status: 'validated' }, d), {
      state: 'skipped',
      reason: 'unknown-item',
    });
    assert.deepEqual(await notifyItemModerated({ itemId: 'sans-auteur', status: 'validated' }, d), {
      state: 'skipped',
      reason: 'no-author',
    });
    assert.deepEqual(await notifyItemModerated({ itemId: 'sans-appareil', status: 'validated' }, d), {
      state: 'skipped',
      reason: 'no-recipient',
    });
    assert.equal(calls.sent.length, 0);
  });

  it('un ticket DeviceNotRegistered révoque l’appareil tout de suite', async () => {
    const { state, store } = fausseBase({ items: [item()], tokens: [appareil('iphone'), appareil('vieux')] });
    const { sender } = fauxExpo({
      ticket: (m) =>
        m.to.includes('vieux')
          ? { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }
          : { status: 'ok', id: 'ticket-iphone' },
    });
    const outcome = await notifyItemModerated({ itemId: 'item-1', status: 'validated' }, deps(store, sender));
    assert.equal(outcome.state === 'sent' && outcome.revoked, 1);
    assert.equal(state.tokens.find((t) => t.id === 'vieux')?.revoked_at, maintenant.toISOString());
    assert.equal(state.tickets.length, 1);
    assert.deepEqual(state.errors, []);
  });

  it('Expo injoignable : l’erreur se note, rien n’est rangé', async () => {
    const { state, store } = fausseBase({ items: [item()], tokens: [appareil('iphone')] });
    const sender: PushSender = {
      send: async () => {
        throw new Error('UNAUTHORIZED: The request is missing a valid access token');
      },
      receipts: async () => ({}),
    };
    await notifyItemModerated({ itemId: 'item-1', status: 'validated' }, deps(store, sender));
    assert.deepEqual(state.tickets, []);
    assert.deepEqual(state.sent, []);
    assert.deepEqual(state.errors, [
      'RequestFailed : UNAUTHORIZED: The request is missing a valid access token',
    ]);
  });
});

describe('le battement annonce l’édition sortie', () => {
  const edition = (over: Partial<AnnounceableEdition> = {}): AnnounceableEdition => ({
    id: 7,
    slug: 'films-de-l-ete',
    title: 'Les films de l’été',
    released_at: '2026-09-24T16:00:00Z',
    announced_at: null,
    cases: 6,
    ...over,
  });

  it('à ceux qui l’ont accepté, avec sa durée de vie, une seule fois', async () => {
    const { state, store } = fausseBase({
      editions: [edition()],
      tokens: [appareil('accepte', { editorial: true, user_id: 'x' }), appareil('refuse', { user_id: 'y' })],
    });
    const { calls, sender } = fauxExpo();
    const d = deps(store, sender);

    const premier = await runTick(d);
    assert.deepEqual(premier.announce, {
      edition: { id: 7, recipients: 1, accepted: 1 },
      skipped: [],
      released: false,
    });
    assert.deepEqual(calls.sent[0], [
      {
        to: 'ExponentPushToken[accepte]',
        title: 'Nouvelle édition',
        body: '« Les films de l’été » est sortie. Compose ton bento de la semaine.',
        data: { type: 'edition_released', editionId: 7, slug: 'films-de-l-ete' },
        channelId: 'editions',
        sound: 'default',
        priority: 'default',
        ttl: 23 * 3600 + 55 * 60,
      },
    ]);
    assert.equal(state.editions[0]?.announced_at, maintenant.toISOString());
    assert.deepEqual(state.tickets.map((t) => t.editionId), [7]);

    await runTick(d);
    assert.equal(calls.sent.length, 1, 'le battement suivant ne la réannonce pas');
  });

  it('Expo injoignable : l’édition est rendue, et le battement suivant l’annonce', async () => {
    const { state, store } = fausseBase({
      editions: [edition()],
      tokens: [appareil('accepte', { editorial: true })],
    });
    let panne = true;
    const sender: PushSender = {
      send: async (messages) =>
        messages.map(() =>
          panne
            ? { status: 'error' as const, message: 'fetch failed', details: { error: 'RequestFailed' } }
            : { status: 'ok' as const, id: 'ticket-apres-panne' },
        ),
      receipts: async () => ({}),
    };
    const d = deps(store, sender);

    const pendant = await runTick(d);
    assert.equal('released' in pendant.announce && pendant.announce.released, true);
    assert.equal(state.editions[0]?.announced_at, null);
    assert.deepEqual(state.errors, ['RequestFailed : fetch failed']);

    panne = false;
    const apres = await runTick(d);
    assert.equal('edition' in apres.announce && apres.announce.edition?.accepted, 1);
    assert.equal(state.editions[0]?.announced_at, maintenant.toISOString());
  });

  it('personne n’a accepté : l’édition est marquée, rien ne part', async () => {
    const { state, store } = fausseBase({ editions: [edition()], tokens: [appareil('refuse')] });
    const { calls, sender } = fauxExpo();
    await runTick(deps(store, sender));
    assert.equal(calls.sent.length, 0);
    assert.equal(state.editions[0]?.announced_at, maintenant.toISOString());
  });

  it('deux éditions dues : la plus récente seule s’annonce', async () => {
    const { state, store } = fausseBase({
      editions: [edition({ id: 6, released_at: '2026-09-24T08:00:00Z' }), edition()],
      tokens: [appareil('accepte', { editorial: true })],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await runTick(deps(store, sender));
    assert.deepEqual('skipped' in outcome.announce && outcome.announce.skipped, [6]);
    assert.equal(calls.sent.length, 1);
    assert.equal(calls.sent[0]?.[0]?.data.editionId, 7);
    assert.ok(state.editions.every((e) => e.announced_at !== null));
  });

  it('une édition qu’un autre battement a réservée entre-temps n’est pas envoyée', async () => {
    const { store } = fausseBase({ editions: [edition()], tokens: [appareil('accepte', { editorial: true })] });
    // La lecture voit l'édition libre, la réservation la trouve prise.
    const lue = await store.dueEditions(maintenant);
    await store.claimEdition(7, maintenant);
    const concurrent: PushStore = { ...store, dueEditions: async () => lue };
    const { calls, sender } = fauxExpo();
    await runTick(deps(concurrent, sender));
    assert.equal(calls.sent.length, 0);
  });
});

describe('le battement relit les accusés de réception', () => {
  const ticket = (ticketId: string, tokenId: string, minutes: number): Ticket => ({
    ticketId,
    tokenId,
    kind: 'item_moderated',
    itemId: 'item-1',
    createdAt: new Date(maintenant.getTime() - minutes * 60_000).toISOString(),
    checkedAt: null,
    status: null,
  });

  it('entre 15 minutes et 24 heures ; DeviceNotRegistered révoque ; au-delà, expiré', async () => {
    const { state, store } = fausseBase({
      tokens: [appareil('a'), appareil('b'), appareil('c')],
      tickets: [
        ticket('t-trop-tot', 'a', 5),
        ticket('t-ok', 'a', 20),
        ticket('t-perdu', 'b', 60),
        ticket('t-cles', 'c', 90),
        ticket('t-trop-vieux', 'c', 25 * 60),
      ],
    });
    const { calls, sender } = fauxExpo({
      receipts: {
        't-ok': { status: 'ok' },
        't-perdu': { status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } },
        't-cles': { status: 'error', message: 'bad key', details: { error: 'InvalidCredentials' } },
      },
    });

    const outcome = await checkReceipts(deps(store, sender), maintenant);
    assert.deepEqual(outcome, { checked: 3, revoked: 1, expired: 1, failed: false });
    assert.deepEqual(calls.receipts, [['t-ok', 't-perdu', 't-cles']]);

    const statut = (id: string) => state.tickets.find((t) => t.ticketId === id)?.status;
    assert.equal(statut('t-trop-tot'), null);
    assert.equal(statut('t-ok'), 'ok');
    assert.equal(statut('t-perdu'), 'DeviceNotRegistered');
    assert.equal(statut('t-cles'), 'InvalidCredentials');
    assert.equal(statut('t-trop-vieux'), 'expired');
    assert.equal(state.tokens.find((t) => t.id === 'b')?.revoked_at, maintenant.toISOString());
    assert.deepEqual(state.errors, ['InvalidCredentials : bad key']);
  });

  it('Expo injoignable : rien n’est marqué, le battement suivant réessaie', async () => {
    const { state, store } = fausseBase({ tickets: [ticket('t-ok', 'a', 20)] });
    const { sender } = fauxExpo({ receiptsFail: true });
    const outcome = await checkReceipts(deps(store, sender), maintenant);
    assert.equal(outcome.failed, true);
    assert.equal(state.tickets[0]?.checkedAt, null);
    assert.deepEqual(state.errors, ['RequestFailed : fetch failed']);
  });

  it('une annonce en panne n’empêche pas la relecture', async () => {
    const { state, store } = fausseBase({ tickets: [ticket('t-ok', 'a', 20)] });
    const cassee: PushStore = {
      ...store,
      dueEditions: async () => {
        throw new Error('connexion perdue');
      },
    };
    const { sender } = fauxExpo({ receipts: { 't-ok': { status: 'ok' } } });
    const outcome = await runTick(deps(cassee, sender));
    assert.deepEqual(outcome.announce, { error: 'TickFailed : connexion perdue' });
    assert.equal('checked' in outcome.receipts && outcome.receipts.checked, 1);
    assert.equal(state.tickets[0]?.status, 'ok');
  });
});

describe('les push sociaux (chantier 40)', () => {
  const geste = (over: Partial<PushSocialMessage> = {}): PushSocialMessage => ({
    kind: 'follow',
    event_ids: ['ev-1'],
    recipient_id: 'auteur',
    actor_id: 'lea-id',
    actor_pseudo: 'lea',
    bento_id: null,
    bento_slug: null,
    bento_owner_pseudo: null,
    edition_title: null,
    cases: null,
    comment_id: null,
    comment_body: null,
    likes: null,
    trade_id: null,
    trade_give: null,
    trade_get: null,
    ...over,
  });

  it('un abonné : les appareils du destinataire où « Abonnés » est allumé, ticket relié au geste', async () => {
    const { state, store } = fausseBase({
      social: [geste()],
      tokens: [
        appareil('iphone', { transactional: false }),
        appareil('ipad', { social_followers: false }),
        appareil('perdu', { revoked_at: hier }),
        appareil('ailleurs', { user_id: 'quelqu-un' }),
      ],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await notifySocial({ ids: ['ev-1'] }, deps(store, sender));

    assert.deepEqual(state.taken, [['ev-1']]);
    assert.deepEqual(outcome, {
      pushes: 1,
      noDevice: 0,
      devices: 1,
      accepted: 1,
      revoked: 0,
      released: false,
      errors: [],
    });
    assert.deepEqual(calls.sent, [
      [
        {
          to: 'ExponentPushToken[iphone]',
          title: 'Nouvel abonné',
          body: '@lea te suit.',
          data: { type: 'follow', userId: 'auteur' },
          channelId: 'followers',
          sound: 'default',
          priority: 'default',
        },
      ],
    ]);
    assert.deepEqual(
      state.tickets.map((t) => [t.tokenId, t.kind, t.socialEventId]),
      [['iphone', 'social', 'ev-1']],
    );
    assert.deepEqual(state.sent, [{ kind: 'social', at: maintenant.toISOString() }]);
  });

  it('une publication : un message par abonné, chacun relié à sa ligne', async () => {
    const publie = (recipient: string, id: string) =>
      geste({
        kind: 'followed_bento',
        event_ids: [id],
        recipient_id: recipient,
        bento_id: 'bento-1',
        bento_slug: 'mon-bento',
        bento_owner_pseudo: 'lea',
        cases: 6,
      });
    const { state, store } = fausseBase({
      social: [publie('a', 'ev-a'), publie('b', 'ev-b')],
      tokens: [appareil('tel-a', { user_id: 'a' }), appareil('tel-b', { user_id: 'b' })],
    });
    const { calls, sender } = fauxExpo();
    await notifySocial({ ids: ['ev-a', 'ev-b'] }, deps(store, sender));
    assert.equal(calls.sent.length, 1, 'un seul envoi pour tout le geste');
    assert.deepEqual(calls.sent[0]?.map((m) => [m.to, m.title, m.body, m.channelId]), [
      ['ExponentPushToken[tel-a]', '@lea a publié son bento', 'Découvre ses six cases.', 'following'],
      ['ExponentPushToken[tel-b]', '@lea a publié son bento', 'Découvre ses six cases.', 'following'],
    ]);
    assert.deepEqual(calls.sent[0]?.[0]?.data, {
      type: 'followed_bento',
      bentoId: 'bento-1',
      pseudo: 'lea',
      slug: 'mon-bento',
    });
    assert.deepEqual(
      state.tickets.map((t) => [t.tokenId, t.socialEventId]),
      [
        ['tel-a', 'ev-a'],
        ['tel-b', 'ev-b'],
      ],
    );
  });

  it('aucun appareil où la sorte est allumée : la ligne se range en « no_device »', async () => {
    const { state, store } = fausseBase({
      social: [geste({ kind: 'like', likes: 1, bento_id: 'bento-1' })],
      tokens: [appareil('iphone', { social_likes: false })],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await notifySocial({ ids: ['ev-1'] }, deps(store, sender));
    assert.equal(outcome.noDevice, 1);
    assert.equal(calls.sent.length, 0);
    assert.deepEqual(state.skipped, [{ ids: ['ev-1'], reason: 'no_device' }]);
    assert.deepEqual(state.tickets, []);
    assert.deepEqual(state.sent, []);
  });

  it('un échange (chantier 47) : seulement vers une app 2.5, où « Échanges » est allumé', async () => {
    const propose = (recipient: string, id: string) =>
      geste({
        kind: 'trade_offer',
        event_ids: [id],
        recipient_id: recipient,
        trade_id: 'trade-1',
        trade_give: 'Popy diable',
        trade_get: 'Popy intello',
      });
    const { state, store } = fausseBase({
      social: [propose('a', 'ev-a'), propose('b', 'ev-b'), propose('c', 'ev-c')],
      tokens: [
        appareil('tel-a', { user_id: 'a' }),
        appareil('tel-b', { user_id: 'b' }),
        appareil('tel-c', { user_id: 'c', trades: false }),
      ],
      appVersions: { a: '2.5.0', b: '2.0.0', c: '2.5.0' },
    });
    const { calls, sender } = fauxExpo();
    await notifySocial({ ids: ['ev-a', 'ev-b', 'ev-c'] }, deps(store, sender));
    assert.deepEqual(calls.sent, [
      [
        {
          to: 'ExponentPushToken[tel-a]',
          title: '@lea te propose un échange',
          body: 'Popy diable contre Popy intello. Tu as 3 jours pour répondre.',
          data: { type: 'trade_offer', tradeId: 'trade-1' },
          channelId: 'trades',
          sound: 'default',
          priority: 'default',
        },
      ],
    ]);
    assert.deepEqual(state.skipped, [{ ids: ['ev-b', 'ev-c'], reason: 'no_device' }]);
  });

  it('versions illisibles : les échanges sont rendus au journal', async () => {
    const { state, store } = fausseBase({
      social: [geste({ kind: 'trade_refused', trade_id: 'trade-1' })],
      tokens: [appareil('iphone')],
    });
    const cassee: PushStore = {
      ...store,
      appVersions: async () => {
        throw new Error('connexion perdue');
      },
    };
    await assert.rejects(notifySocial({ ids: ['ev-1'] }, deps(cassee, fauxExpo().sender)));
    assert.deepEqual(state.released, [['ev-1']]);
  });

  it('rien de pris par la base : rien ne part', async () => {
    const { state, store } = fausseBase({ tokens: [appareil('iphone')] });
    const { calls, sender } = fauxExpo();
    const outcome = await notifySocial({ ids: ['ev-defait'] }, deps(store, sender));
    assert.equal(outcome.pushes, 0);
    assert.equal(calls.sent.length, 0);
    assert.deepEqual(state.skipped, []);
  });

  it('deux gestes vers le même appareil partent tous les deux', async () => {
    const { store } = fausseBase({
      social: [geste(), geste({ kind: 'comment', event_ids: ['ev-2'], comment_body: 'Oui', bento_id: 'b' })],
      tokens: [appareil('iphone')],
    });
    const { calls, sender } = fauxExpo();
    await notifySocial({ ids: ['ev-1', 'ev-2'] }, deps(store, sender));
    assert.deepEqual(calls.sent[0]?.map((m) => m.data.type), ['follow', 'comment']);
  });

  it('le battement envoie les j’aime groupés : « 3 nouveaux j’aime », ticket relié au premier', async () => {
    const { state, store } = fausseBase({
      due: [
        geste({
          kind: 'like',
          event_ids: ['ev-1', 'ev-2', 'ev-3'],
          actor_pseudo: null,
          bento_id: 'bento-1',
          bento_slug: 'mon-bento',
          bento_owner_pseudo: 'auteur-pseudo',
          likes: 3,
        }),
      ],
      tokens: [appareil('iphone')],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await runTick(deps(store, sender));
    assert.equal('accepted' in outcome.social && outcome.social.accepted, 1);
    assert.deepEqual(calls.sent[0]?.[0], {
      to: 'ExponentPushToken[iphone]',
      title: "3 nouveaux j'aime",
      body: '3 personnes ont aimé ton bento.',
      data: { type: 'like', bentoId: 'bento-1', pseudo: 'auteur-pseudo', slug: 'mon-bento' },
      channelId: 'likes',
      sound: 'default',
      priority: 'default',
    });
    assert.deepEqual(state.tickets.map((t) => t.socialEventId), ['ev-1']);

    await runTick(deps(store, sender));
    assert.equal(calls.sent.length, 1, 'le battement suivant ne renvoie rien');
  });

  it('Expo injoignable : les gestes sont rendus au journal, le battement les reprendra (D17)', async () => {
    const { state, store } = fausseBase({
      social: [geste({ kind: 'like', event_ids: ['ev-1', 'ev-2'], likes: 2, bento_id: 'b' })],
      tokens: [appareil('iphone'), appareil('ipad')],
    });
    const sender: PushSender = {
      send: async (messages) =>
        messages.map(() => ({ status: 'error' as const, message: 'fetch failed', details: { error: 'RequestFailed' } })),
      receipts: async () => ({}),
    };
    const outcome = await notifySocial({ ids: ['ev-1'] }, deps(store, sender));
    assert.equal(outcome.released, true);
    assert.deepEqual(state.released, [['ev-1', 'ev-2']]);
    assert.deepEqual(state.tickets, []);
    assert.deepEqual(state.errors, ['RequestFailed : fetch failed']);
  });

  it('un appareil seul injoignable sur deux : rien n’est rendu', async () => {
    const { state, store } = fausseBase({
      social: [geste()],
      tokens: [appareil('iphone'), appareil('ipad')],
    });
    const { sender } = fauxExpo({
      ticket: (m) =>
        m.to.includes('ipad')
          ? { status: 'error', message: 'fetch failed', details: { error: 'RequestFailed' } }
          : { status: 'ok', id: 'ticket-iphone' },
    });
    const outcome = await notifySocial({ ids: ['ev-1'] }, deps(store, sender));
    assert.equal(outcome.released, false);
    assert.deepEqual(state.released, []);
    assert.deepEqual(state.tickets.map((t) => t.tokenId), ['iphone']);
  });

  it('les appareils illisibles : les gestes pris sont rendus, l’erreur remonte', async () => {
    const { state, store } = fausseBase({ social: [geste()] });
    const cassee: PushStore = {
      ...store,
      tokensOfUsers: async () => {
        throw new Error('connexion perdue');
      },
    };
    const { sender } = fauxExpo();
    await assert.rejects(notifySocial({ ids: ['ev-1'] }, deps(cassee, sender)), /connexion perdue/);
    assert.deepEqual(state.released, [['ev-1']]);
  });

  it('un DeviceNotRegistered révoque l’appareil', async () => {
    const { state, store } = fausseBase({ social: [geste()], tokens: [appareil('vieux')] });
    const { sender } = fauxExpo({
      ticket: () => ({ status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }),
    });
    const outcome = await notifySocial({ ids: ['ev-1'] }, deps(store, sender));
    assert.equal(outcome.revoked, 1);
    assert.equal(state.tokens[0]?.revoked_at, maintenant.toISOString());
    assert.deepEqual(state.released, []);
  });

  it('un battement social en panne n’empêche ni l’annonce ni la relecture', async () => {
    const { store } = fausseBase({});
    const cassee: PushStore = {
      ...store,
      dueSocial: async () => {
        throw new Error('fonction absente');
      },
    };
    const { sender } = fauxExpo();
    const outcome = await runTick(deps(cassee, sender));
    assert.deepEqual(outcome.social, { error: 'TickFailed : fonction absente' });
    assert.ok(!('error' in outcome.announce));
    assert.ok(!('error' in outcome.receipts));
  });
});

describe('un succès débloqué prévient son compte (chantier 42)', () => {
  const commentateur = (over: Partial<AchievementForPush> = {}) => ({
    userId: 'auteur',
    key: 'ten_comments',
    unlockedAt: '2026-09-24T16:04:58Z',
    pushTitle: 'Succès débloqué : Commentateur',
    pushBody: 'Dix commentaires chez les autres. La médaille est sur ton profil.',
    enabled: true,
    capsule: false,
    ...over,
  });

  it('ses appareils où « Succès » est allumé, ses textes, sa clé, son canal', async () => {
    const { state, store } = fausseBase({
      achievements: [commentateur()],
      tokens: [
        appareil('iphone'),
        appareil('coupe', { achievements: false }),
        appareil('ailleurs', { user_id: 'quelqu-un' }),
      ],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await notifyAchievement({ userId: 'auteur', key: 'ten_comments' }, deps(store, sender));

    assert.deepEqual(outcome, { state: 'sent', recipients: 1, accepted: 1, revoked: 0, errors: [] });
    assert.deepEqual(calls.sent[0], [
      {
        to: 'ExponentPushToken[iphone]',
        title: 'Succès débloqué : Commentateur',
        body: 'Dix commentaires chez les autres. La médaille est sur ton profil.',
        data: { type: 'achievement', key: 'ten_comments' },
        channelId: 'achievements',
        sound: 'default',
        priority: 'default',
      },
    ]);
    assert.deepEqual(
      state.tickets.map((t) => [t.tokenId, t.kind, t.itemId ?? null, t.socialEventId ?? null]),
      [['iphone', 'achievement', null, null]],
    );
    assert.deepEqual(state.sent, [{ kind: 'achievement', at: maintenant.toISOString() }]);
  });

  it('pas à lui, interrupteur éteint, déblocage ancien ou aucun appareil : rien ne part', async () => {
    const cas = [
      [[], 'not-held'],
      [[commentateur({ enabled: false })], 'switched-off'],
      [[commentateur({ unlockedAt: '2026-09-21T16:05:00Z' })], 'stale'],
    ] as const;
    for (const [achievements, reason] of cas) {
      const { store } = fausseBase({ achievements: [...achievements], tokens: [appareil('iphone')] });
      const { calls, sender } = fauxExpo();
      const outcome = await notifyAchievement({ userId: 'auteur', key: 'ten_comments' }, deps(store, sender));
      assert.deepEqual(outcome, { state: 'skipped', reason }, reason);
      assert.equal(calls.sent.length, 0, reason);
    }

    const { store } = fausseBase({
      achievements: [commentateur()],
      tokens: [appareil('coupe', { achievements: false })],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await notifyAchievement({ userId: 'auteur', key: 'ten_comments' }, deps(store, sender));
    assert.deepEqual(outcome, { state: 'skipped', reason: 'no-recipient' });
    assert.equal(calls.sent.length, 0);
  });

  it('débloqué il y a un peu moins de deux jours : il part encore', async () => {
    const { store } = fausseBase({
      achievements: [commentateur({ unlockedAt: '2026-09-22T16:06:00Z' })],
      tokens: [appareil('iphone')],
    });
    const { sender } = fauxExpo();
    const outcome = await notifyAchievement({ userId: 'auteur', key: 'ten_comments' }, deps(store, sender));
    assert.equal(outcome.state, 'sent');
  });

  it('chantier 44 : une capsule donnée et une app 2.5, le texte le dit ; sinon celui du back-office', async () => {
    const cas = [
      [true, '2.5.0', 'Une capsule t’attend dans ta collection.'],
      [true, '2.6.1', 'Une capsule t’attend dans ta collection.'],
      [true, '2.0.0', 'Dix commentaires chez les autres. La médaille est sur ton profil.'],
      [true, undefined, 'Dix commentaires chez les autres. La médaille est sur ton profil.'],
      [false, '2.5.0', 'Dix commentaires chez les autres. La médaille est sur ton profil.'],
    ] as const;
    for (const [capsule, version, body] of cas) {
      const { store } = fausseBase({
        achievements: [commentateur({ capsule })],
        tokens: [appareil('iphone')],
        appVersions: version ? { auteur: version } : {},
      });
      const { calls, sender } = fauxExpo();
      await notifyAchievement({ userId: 'auteur', key: 'ten_comments' }, deps(store, sender));
      assert.equal(calls.sent[0]?.[0]?.body, body, `${capsule} ${version}`);
      assert.equal(calls.sent[0]?.[0]?.title, 'Succès débloqué : Commentateur');
      assert.deepEqual(calls.sent[0]?.[0]?.data, { type: 'achievement', key: 'ten_comments' });
    }
  });

  it('un DeviceNotRegistered révoque l’appareil', async () => {
    const { state, store } = fausseBase({ achievements: [commentateur()], tokens: [appareil('iphone')] });
    const { sender } = fauxExpo({
      ticket: () => ({ status: 'error', message: 'gone', details: { error: 'DeviceNotRegistered' } }),
    });
    const outcome = await notifyAchievement({ userId: 'auteur', key: 'ten_comments' }, deps(store, sender));
    assert.deepEqual(outcome, { state: 'sent', recipients: 1, accepted: 0, revoked: 1, errors: [] });
    assert.equal(state.tokens[0]?.revoked_at, maintenant.toISOString());
  });
});

describe('l’annonce d’une série, depuis le back-office (chantier 44, §6.9)', () => {
  const serie = (over: Partial<SeriesForPush> = {}): SeriesForPush => ({
    id: 'serie-1',
    name: 'Les mascottes',
    status: 'published',
    publishAt: null,
    inCapsules: true,
    announcedAt: null,
    collectionEnabled: true,
    ...over,
  });
  const appareils = [
    appareil('recente', { user_id: 'a25', editorial: true }),
    appareil('ancienne', { user_id: 'a20', editorial: true }),
    appareil('refuse', { user_id: 'a25', editorial: false }),
  ];
  const versions = { a25: '2.5.0', a20: '2.0.0' };

  it('aux nouveautés d’une app 2.5 ou plus, une seule fois, sur le canal des éditions', async () => {
    const { state, store } = fausseBase({ series: [serie()], tokens: appareils, appVersions: versions });
    const { calls, sender } = fauxExpo();
    const d = deps(store, sender);

    const outcome = await announceSeries('serie-1', d);
    assert.deepEqual(outcome, {
      state: 'sent',
      name: 'Les mascottes',
      recipients: 1,
      accepted: 1,
      revoked: 0,
      errors: [],
    });
    assert.deepEqual(calls.sent[0], [
      {
        to: 'ExponentPushToken[recente]',
        title: 'Nouvelle série',
        body: '« Les mascottes » arrive dans ta collection. Ses vignettes sortent des capsules.',
        data: { type: 'collection_series', seriesId: 'serie-1' },
        channelId: 'editions',
        sound: 'default',
        priority: 'default',
        ttl: 24 * 3600,
      },
    ]);
    assert.equal(state.series[0]?.announcedAt, maintenant.toISOString());
    assert.deepEqual(
      state.tickets.map((t) => [t.tokenId, t.kind]),
      [['recente', 'collection_series']],
    );
    assert.deepEqual(state.sent, [{ kind: 'collection_series', at: maintenant.toISOString() }]);

    const encore = await announceSeries('serie-1', d);
    assert.deepEqual(encore, { state: 'refused', reason: 'already-announced' });
    assert.equal(calls.sent.length, 1);
  });

  it('inconnue, collection éteinte, pas sortie ou déjà annoncée : rien ne part', async () => {
    const cas = [
      [[], 'unknown-series'],
      [[serie({ collectionEnabled: false })], 'collection-off'],
      [[serie({ status: 'draft' })], 'not-released'],
      [[serie({ status: 'retired' })], 'not-released'],
      [[serie({ status: 'scheduled', publishAt: '2026-09-25T16:00:00Z' })], 'not-released'],
      [[serie({ announcedAt: hier })], 'already-announced'],
    ] as const;
    for (const [series, reason] of cas) {
      const { store } = fausseBase({ series: [...series], tokens: appareils, appVersions: versions });
      const { calls, sender } = fauxExpo();
      const outcome = await announceSeries('serie-1', deps(store, sender));
      assert.deepEqual(outcome, { state: 'refused', reason }, reason);
      assert.equal(calls.sent.length, 0, reason);
    }
  });

  it('programmée et l’heure passée : elle est sortie, elle s’annonce', async () => {
    const { store } = fausseBase({
      series: [serie({ status: 'scheduled', publishAt: '2026-09-24T16:00:00Z' })],
      tokens: appareils,
      appVersions: versions,
    });
    const { sender } = fauxExpo();
    const outcome = await announceSeries('serie-1', deps(store, sender));
    assert.equal(outcome.state, 'sent');
  });

  it('personne à prévenir : refusée, et la série reste à annoncer', async () => {
    const { state, store } = fausseBase({
      series: [serie()],
      tokens: [appareil('ancienne', { user_id: 'a20', editorial: true })],
      appVersions: versions,
    });
    const { calls, sender } = fauxExpo();
    const outcome = await announceSeries('serie-1', deps(store, sender));
    assert.deepEqual(outcome, { state: 'refused', reason: 'no-recipient' });
    assert.equal(calls.sent.length, 0);
    assert.equal(state.series[0]?.announcedAt, null);
  });

  it('Expo injoignable : rien n’est parti, la série reste à annoncer', async () => {
    const { state, store } = fausseBase({ series: [serie()], tokens: appareils, appVersions: versions });
    const sender: PushSender = {
      send: async (messages) =>
        messages.map(() => ({
          status: 'error' as const,
          message: 'fetch failed',
          details: { error: 'RequestFailed' },
        })),
      receipts: async () => ({}),
    };
    const outcome = await announceSeries('serie-1', deps(store, sender));
    assert.deepEqual(outcome, { state: 'unreachable' });
    assert.equal(state.series[0]?.announcedAt, null);
    assert.deepEqual(state.tickets, []);
  });

  it('une autre annonce l’a réservée entre-temps : refusée, rien ne part', async () => {
    const { store } = fausseBase({ series: [serie()], tokens: appareils, appVersions: versions });
    const lue = await store.series('serie-1');
    await store.claimSeries('serie-1', maintenant);
    const concurrent: PushStore = { ...store, series: async () => lue };
    const { calls, sender } = fauxExpo();
    const outcome = await announceSeries('serie-1', deps(concurrent, sender));
    assert.deepEqual(outcome, { state: 'refused', reason: 'already-announced' });
    assert.equal(calls.sent.length, 0);
  });
});

describe('le rappel du soir, chantier 59', () => {
  const appareils = [
    appareil('tel-a', { user_id: 'a', streak: true }),
    appareil('tablette-a', { user_id: 'a', streak: false }),
    appareil('tel-b', { user_id: 'b', streak: true }),
    appareil('tel-c', { user_id: 'c', streak: false }),
  ];

  it('un message par appareil qui l’a accepté, avec la bouchée qui manque', async () => {
    const { state, store } = fausseBase({
      tokens: appareils,
      reminders: [
        { userId: 'a', streak: 4 },
        { userId: 'b', streak: 14 },
        { userId: 'c', streak: 3 },
      ],
    });
    const { calls, sender } = fauxExpo();
    const premier = await runTick(deps(store, sender));
    assert.deepEqual(premier.streak, {
      people: 3,
      devices: 2,
      accepted: 2,
      revoked: 0,
      released: false,
      errors: [],
    });
    assert.deepEqual(calls.sent, [
      [
        {
          to: 'ExponentPushToken[tel-a]',
          title: 'Ta boîte attend sa 5e bouchée',
          body: 'Le quiz du jour prend deux minutes.',
          data: { type: 'streak_reminder' },
          channelId: 'streak',
          sound: 'default',
          priority: 'default',
          ttl: 3 * 3600,
        },
        {
          to: 'ExponentPushToken[tel-b]',
          title: "Une nouvelle boîte t'attend",
          body: 'Le quiz du jour prend deux minutes.',
          data: { type: 'streak_reminder' },
          channelId: 'streak',
          sound: 'default',
          priority: 'default',
          ttl: 3 * 3600,
        },
      ],
    ]);
    assert.deepEqual(state.tickets.map((t) => t.kind), ['streak_reminder', 'streak_reminder']);
    assert.deepEqual(state.remindersReleased, []);

    await runTick(deps(store, sender));
    assert.equal(calls.sent.length, 1, 'le battement suivant ne prévient personne de plus');
  });

  it('Expo injoignable : ils se préviennent au battement suivant', async () => {
    const { state, store } = fausseBase({
      tokens: appareils,
      reminders: [
        { userId: 'a', streak: 4 },
        { userId: 'b', streak: 2 },
      ],
    });
    const { sender } = fauxExpo({
      ticket: () => ({
        status: 'error',
        message: 'fetch failed',
        details: { error: 'RequestFailed' },
      }),
    });
    const outcome = await sendStreakReminders(deps(store, sender), maintenant);
    assert.equal(outcome.released, true);
    assert.deepEqual(state.remindersReleased, [['a', 'b']]);
  });

  it('un envoi dans le doute ne se refait pas, un lot sûrement raté si', async () => {
    const { state, store } = fausseBase({
      tokens: appareils,
      reminders: [
        { userId: 'a', streak: 4 },
        { userId: 'b', streak: 2 },
      ],
    });
    const { sender } = fauxExpo({
      ticket: (message) => ({
        status: 'error',
        message: 'fetch failed',
        details: { error: 'RequestFailed', maybeSent: message.to.includes('tel-a') },
      }),
    });
    const outcome = await sendStreakReminders(deps(store, sender), maintenant);
    assert.equal(outcome.released, true);
    assert.deepEqual(state.remindersReleased, [['b']]);
  });

  it('les appareils illisibles : les rappels sont rendus, le reste du battement passe', async () => {
    const { state, store } = fausseBase({ reminders: [{ userId: 'a', streak: 4 }] });
    store.tokensOfUsers = async () => {
      throw new Error('lecture impossible');
    };
    const { sender } = fauxExpo();
    const outcome = await runTick(deps(store, sender));
    assert.deepEqual(outcome.streak, { error: 'TickFailed : lecture impossible' });
    assert.deepEqual(state.remindersReleased, [['a']]);
    assert.ok('checked' in outcome.receipts);
  });

  it('aucun appareil : rien ne part, et rien n’est rendu', async () => {
    const { state, store } = fausseBase({
      tokens: appareils,
      reminders: [{ userId: 'c', streak: 3 }],
    });
    const { calls, sender } = fauxExpo();
    const outcome = await sendStreakReminders(deps(store, sender), maintenant);
    assert.deepEqual([outcome.people, outcome.devices], [1, 0]);
    assert.equal(calls.sent.length, 0);
    assert.deepEqual(state.remindersReleased, []);
  });
});
