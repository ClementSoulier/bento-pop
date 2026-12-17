import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  type PushTokenRow,
  isCollectionAppVersion,
  selectRecipients,
  staleCutoff,
} from './recipients';

const maintenant = new Date('2026-09-23T12:00:00Z');
const hier = '2026-09-22T12:00:00Z';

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

const ids = (rows: PushTokenRow[]) => rows.map((r) => r.id);

describe('qui reçoit la notification d’un item modéré', () => {
  const audience = { kind: 'item_moderated', authorId: 'auteur' } as const;

  it('les appareils de l’auteur, et seulement les siens', () => {
    const rows = [appareil('iphone'), appareil('ipad'), appareil('autre', { user_id: 'quelqu-un' })];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['iphone', 'ipad']);
  });

  it('pas un appareil révoqué', () => {
    const rows = [appareil('mort', { revoked_at: hier }), appareil('vivant')];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['vivant']);
  });

  it('pas un appareil vu il y a plus de 60 jours (D7)', () => {
    const rows = [
      appareil('perime', { last_seen_at: '2026-07-24T11:59:59Z' }),
      appareil('limite', { last_seen_at: staleCutoff(maintenant).toISOString() }),
    ];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['limite']);
  });

  it('pas un appareil qui a coupé « Mes items »', () => {
    const rows = [appareil('coupe', { transactional: false }), appareil('actif')];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['actif']);
  });

  it('l’accord éditorial ne compte pas pour un item', () => {
    const rows = [appareil('editorial-seul', { transactional: false, editorial: true })];
    assert.deepEqual(selectRecipients(audience, rows, maintenant), []);
  });

  it('sans auteur, personne', () => {
    // Un item saisi au back-office : le déclencheur l'écarte déjà (§6.5).
    const rows = [appareil('iphone')];
    assert.deepEqual(selectRecipients({ kind: 'item_moderated', authorId: null }, rows, maintenant), []);
  });

  it('une date de passage illisible écarte l’appareil', () => {
    const rows = [appareil('illisible', { last_seen_at: 'hier' })];
    assert.deepEqual(selectRecipients(audience, rows, maintenant), []);
  });

  it('un même jeton ne reçoit jamais deux fois', () => {
    const rows = [appareil('a'), { ...appareil('b'), token: 'ExponentPushToken[a]' }];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['a']);
  });
});

describe('qui reçoit l’annonce d’une édition', () => {
  const audience = { kind: 'edition_released' } as const;

  it('ceux qui l’ont accepté, quel que soit leur compte (D6)', () => {
    const rows = [
      appareil('accepte', { editorial: true, user_id: 'x' }),
      appareil('refuse', { editorial: false, user_id: 'y' }),
      appareil('accepte-sans-items', { editorial: true, transactional: false, user_id: 'z' }),
    ];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['accepte', 'accepte-sans-items']);
  });

  it('ni révoqué, ni périmé', () => {
    const rows = [
      appareil('revoque', { editorial: true, revoked_at: hier }),
      appareil('perime', { editorial: true, last_seen_at: '2026-06-01T00:00:00Z' }),
    ];
    assert.deepEqual(selectRecipients(audience, rows, maintenant), []);
  });
});

describe('qui reçoit un push social (chantier 40, §5.3)', () => {
  const pour = (
    sort: 'follow' | 'follow_request' | 'like' | 'comment' | 'comment_reply' | 'followed_bento',
  ) =>
    ({ kind: 'social', sort, recipientId: 'auteur' }) as const;

  it('les appareils du destinataire, et seulement les siens', () => {
    const rows = [appareil('iphone'), appareil('autre', { user_id: 'quelqu-un' })];
    assert.deepEqual(ids(selectRecipients(pour('like'), rows, maintenant)), ['iphone']);
  });

  it('chaque sorte suit son interrupteur, et le sien seul', () => {
    const cases = [
      ['follow', 'social_followers'],
      ['follow_request', 'social_followers'],
      ['like', 'social_likes'],
      ['comment', 'social_comments'],
      ['comment_reply', 'social_comments'],
      ['followed_bento', 'social_following'],
    ] as const;
    for (const [sort, column] of cases) {
      const rows = [appareil('coupe', { [column]: false }), appareil('allume')];
      assert.deepEqual(ids(selectRecipients(pour(sort), rows, maintenant)), ['allume'], sort);
      // Les trois autres réglages éteints ne coupent pas celui-ci.
      const autres = {
        social_followers: column === 'social_followers',
        social_likes: column === 'social_likes',
        social_comments: column === 'social_comments',
        social_following: column === 'social_following',
      };
      assert.deepEqual(ids(selectRecipients(pour(sort), [appareil('seul', autres)], maintenant)), ['seul'], sort);
    }
  });

  it('« Mes items » coupé ne coupe pas les push sociaux (D26)', () => {
    const rows = [appareil('sans-items', { transactional: false })];
    assert.deepEqual(ids(selectRecipients(pour('comment'), rows, maintenant)), ['sans-items']);
  });

  it('ni révoqué, ni périmé', () => {
    const rows = [
      appareil('revoque', { revoked_at: hier }),
      appareil('perime', { last_seen_at: '2026-06-01T00:00:00Z' }),
    ];
    assert.deepEqual(selectRecipients(pour('follow'), rows, maintenant), []);
  });
});

describe('qui reçoit le push d’un succès (chantier 42, D2)', () => {
  const audience = { kind: 'achievement', userId: 'auteur' } as const;

  it('les appareils du compte où « Succès » est allumé, et seulement les siens', () => {
    const rows = [
      appareil('iphone'),
      appareil('coupe', { achievements: false }),
      appareil('autre', { user_id: 'quelqu-un' }),
    ];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['iphone']);
  });

  it('son interrupteur seul : les autres éteints ne le coupent pas', () => {
    const rows = [
      appareil('seul', {
        transactional: false,
        editorial: false,
        social_followers: false,
        social_likes: false,
        social_comments: false,
        social_following: false,
      }),
    ];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['seul']);
  });

  it('« Succès » éteint ne coupe rien d’autre', () => {
    const rows = [appareil('sans-succes', { achievements: false })];
    assert.deepEqual(ids(selectRecipients({ kind: 'item_moderated', authorId: 'auteur' }, rows, maintenant)), [
      'sans-succes',
    ]);
    assert.deepEqual(
      ids(selectRecipients({ kind: 'social', sort: 'like', recipientId: 'auteur' }, rows, maintenant)),
      ['sans-succes'],
    );
  });

  it('ni révoqué, ni périmé', () => {
    const rows = [
      appareil('revoque', { revoked_at: hier }),
      appareil('perime', { last_seen_at: '2026-06-01T00:00:00Z' }),
    ];
    assert.deepEqual(selectRecipients(audience, rows, maintenant), []);
  });
});

describe('qui reçoit l’annonce d’une série (chantier 44, §6.9)', () => {
  const versions = new Map<string, string | null>([
    ['a25', '2.5.0'],
    ['a26', '2.6.1'],
    ['a3', '3.0'],
    ['a20', '2.0.0'],
    ['a24', '2.4.9'],
    ['vide', null],
  ]);
  const audience = { kind: 'collection_series', appVersions: versions } as const;

  it('les appareils qui acceptent les nouveautés, d’une app 2.5 ou plus', () => {
    const rows = [
      appareil('ok-25', { user_id: 'a25', editorial: true }),
      appareil('ok-26', { user_id: 'a26', editorial: true }),
      appareil('ok-3', { user_id: 'a3', editorial: true }),
      appareil('vieille', { user_id: 'a20', editorial: true }),
      appareil('presque', { user_id: 'a24', editorial: true }),
      appareil('sans-version', { user_id: 'vide', editorial: true }),
      appareil('inconnu', { user_id: 'jamais-vu', editorial: true }),
      appareil('refuse', { user_id: 'a25', editorial: false }),
    ];
    assert.deepEqual(ids(selectRecipients(audience, rows, maintenant)), ['ok-25', 'ok-26', 'ok-3']);
  });

  it('ni révoqué, ni périmé', () => {
    const rows = [
      appareil('revoque', { user_id: 'a25', editorial: true, revoked_at: hier }),
      appareil('perime', { user_id: 'a25', editorial: true, last_seen_at: '2026-06-01T00:00:00Z' }),
    ];
    assert.deepEqual(selectRecipients(audience, rows, maintenant), []);
  });

  it('une version se compare nombre par nombre', () => {
    assert.equal(isCollectionAppVersion('2.5.0'), true);
    assert.equal(isCollectionAppVersion('2.10.0'), true);
    assert.equal(isCollectionAppVersion(' 2.5 '), true);
    assert.equal(isCollectionAppVersion('2.4.99'), false);
    assert.equal(isCollectionAppVersion('1.9'), false);
    assert.equal(isCollectionAppVersion('2.5.0-beta'), false);
    assert.equal(isCollectionAppVersion(''), false);
    assert.equal(isCollectionAppVersion(undefined), false);
  });
});
