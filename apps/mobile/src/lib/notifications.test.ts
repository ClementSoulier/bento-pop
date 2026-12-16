import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { NotificationRow, NotificationRowV2 } from '@/supabase/types';
import {
  NOTIFICATION_PAGE,
  badgeText,
  notificationAccessibilityLabel,
  notificationCursor,
  notificationSections,
  NOTIFICATION_KINDS,
  isKnownNotification,
  notificationsLabel,
  notificationsTabLabel,
  seenUntil,
  toNotification,
  type NotificationViewer,
} from './notifications';

const BENTO = '6c1f2a3b-4d5e-4f60-8a9b-0c1d2e3f4a5b';
const ITEM = '2b3c4d5e-6f70-4a8b-9c0d-1e2f3a4b5c6d';
const KEPT = '7d8e9f0a-1b2c-4d3e-8f4a-5b6c7d8e9f0a';
const viewer: NotificationViewer = { id: 'f0e1d2c3-b4a5-4968-8776-655443322110', pseudo: 'alice' };

function row(overrides: Partial<NotificationRow> = {}): NotificationRow {
  return {
    kind: 'like',
    group_key: `like:${BENTO}`,
    is_new: true,
    latest_at: '2026-10-27T10:00:00.000Z',
    events: 1,
    actors: 0,
    actor_pseudos: [],
    actor_avatar: null,
    bento_id: BENTO,
    bento_slug: 'mon-bento',
    bento_primary: true,
    edition_title: null,
    owner_pseudo: 'alice',
    item_id: null,
    kept_item_id: null,
    item_status: null,
    item_titles: [],
    detail: null,
    ...overrides,
  };
}

const text = (r: NotificationRow) => toNotification(r, viewer).text;

describe('les phrases', () => {
  it('un like ne nomme personne, au singulier comme au pluriel (D7)', () => {
    assert.equal(text(row()), '1 personne a aimé ton bento');
    assert.equal(text(row({ events: 3 })), '3 personnes ont aimé ton bento');
    assert.equal(text(row({ events: 1234 })), '1 234 personnes ont aimé ton bento');
    const n = toNotification(row({ events: 3, actor_pseudos: ['bob'] }), viewer);
    assert.ok(!n.text.includes('bob'));
    assert.deepEqual(n.avatar, { kind: 'like' });
  });

  it('un bento d\'édition se nomme par son titre (D24)', () => {
    assert.equal(text(row({ edition_title: 'Le film de ta vie' })), '1 personne a aimé ton bento « Le film de ta vie »');
  });

  it('les commentaires : un, deux, puis le plus récent et les autres', () => {
    const base = { kind: 'comment' as const, group_key: `comment:${BENTO}`, detail: 'Trop bien' };
    assert.equal(text(row({ ...base, actors: 1, events: 2, actor_pseudos: ['bob'] })), '@bob a commenté ton bento : « Trop bien »');
    assert.equal(
      text(row({ ...base, actors: 2, events: 2, actor_pseudos: ['bob', 'lea.cine'] })),
      '@bob et @lea.cine ont commenté ton bento : « Trop bien »',
    );
    assert.equal(
      text(row({ ...base, actors: 4, events: 6, actor_pseudos: ['bob', 'lea.cine'] })),
      '@bob et 3 autres ont commenté ton bento : « Trop bien »',
    );
    assert.equal(text(row({ ...base, actors: 1, actor_pseudos: ['bob'], detail: null })), '@bob a commenté ton bento');
  });

  it('les réponses à un commentaire : qui, puis la plus récente (R2 du 62)', () => {
    const say = (over: Partial<NotificationRowV2>) =>
      toNotification(
        { ...row(), kind: 'comment_reply', group_key: 'comment_reply:c1', detail: 'Oui, deux fois', ...over },
        viewer,
      );
    const one = say({ actors: 1, actor_pseudos: ['theo.pixel'] });
    assert.equal(one.text, '@theo.pixel a répondu à ton commentaire : « Oui, deux fois »');
    assert.deepEqual(one.avatar, { kind: 'account', pseudo: 'theo.pixel', avatar: null });
    assert.equal(
      say({ actors: 2, events: 2, actor_pseudos: ['theo.pixel', 'bob'] }).text,
      '@theo.pixel et @bob ont répondu à ton commentaire : « Oui, deux fois »',
    );
    // Le bento n'est pas nommé : il peut être à n'importe qui.
    assert.ok(!say({ actors: 1, actor_pseudos: ['bob'], owner_pseudo: 'lea.cine' }).text.includes('lea'));
    assert.ok(isKnownNotification({ kind: 'comment_reply' }));
  });

  it('les pseudos sont en gras', () => {
    const n = toNotification(row({ kind: 'comment', actors: 2, actor_pseudos: ['bob', 'eve'], detail: 'Oui' }), viewer);
    assert.deepEqual(
      n.parts.filter((p) => p.strong).map((p) => p.text),
      ['@bob', '@eve'],
    );
  });

  it('un long commentaire s\'arrête sur une ellipse, sur une ligne', () => {
    const long = `${'mot '.repeat(40)}fin`;
    const t = text(row({ kind: 'comment', actors: 1, actor_pseudos: ['bob'], detail: `ligne\n${long}` }));
    const quote = t.slice(t.indexOf('« ') + 2, t.lastIndexOf(' »'));
    assert.ok(quote.length <= 80, String(quote.length));
    assert.ok(quote.endsWith('…'));
    assert.ok(!quote.includes('\n'));
  });

  it('les abonnés et les demandes', () => {
    assert.equal(text(row({ kind: 'follow', group_key: 'follow', actors: 1, actor_pseudos: ['bob'] })), '@bob te suit');
    assert.equal(
      text(row({ kind: 'follow', group_key: 'follow', actors: 2, actor_pseudos: ['bob', 'eve'] })),
      '@bob et @eve te suivent',
    );
    assert.equal(
      text(row({ kind: 'follow', group_key: 'follow', actors: 5, actor_pseudos: ['bob', 'eve'] })),
      '@bob et 4 autres te suivent',
    );
    assert.equal(
      text(row({ kind: 'follow_request', group_key: 'follow_request', actors: 1, actor_pseudos: ['bob'] })),
      '@bob demande à te suivre',
    );
    assert.equal(
      text(row({ kind: 'follow_request', group_key: 'follow_request', actors: 3, actor_pseudos: ['bob', 'eve'] })),
      '@bob et 2 autres demandent à te suivre',
    );
  });

  it('deux auteurs dont un seul nommé : le singulier de « autre »', () => {
    assert.equal(text(row({ kind: 'follow', actors: 2, actor_pseudos: ['bob'] })), '@bob et 1 autre te suivent');
  });

  it('le bento d\'un compte suivi', () => {
    const r = row({ kind: 'followed_bento', owner_pseudo: 'lea.cine', actors: 1, actor_pseudos: ['lea.cine'] });
    assert.equal(text(r), '@lea.cine a publié son bento');
    assert.equal(text({ ...r, edition_title: 'Le film de ta vie' }), '@lea.cine a publié son bento « Le film de ta vie »');
  });

  it('les items validés : un, deux, puis les autres comptés', () => {
    const base = { kind: 'item_validated' as const, group_key: 'item_validated', bento_id: null, owner_pseudo: null };
    assert.equal(text(row({ ...base, events: 1, item_titles: ['Dune'] })), 'Ton item « Dune » est validé');
    assert.equal(text(row({ ...base, events: 2, item_titles: ['Dune', 'Akira'] })), 'Tes items « Dune » et « Akira » sont validés');
    assert.equal(
      text(row({ ...base, events: 3, item_titles: ['Dune', 'Akira'] })),
      'Tes items « Dune », « Akira » et 1 autre sont validés',
    );
    assert.equal(
      text(row({ ...base, events: 5, item_titles: ['Dune', 'Akira'] })),
      'Tes items « Dune », « Akira » et 3 autres sont validés',
    );
  });

  it('un refus, avec ou sans motif', () => {
    const base = { kind: 'item_rejected' as const, events: 1, item_titles: ['Duen'] };
    assert.equal(text(row({ ...base, detail: 'Faute de frappe' })), 'Ton item « Duen » est refusé : Faute de frappe');
    assert.equal(text(row(base)), 'Ton item « Duen » est refusé');
  });

  it('le bento publié à la validation (18)', () => {
    assert.equal(text(row({ kind: 'bento_published' })), 'Ton bento est publié : tous ses items sont validés');
    assert.equal(
      text(row({ kind: 'bento_published', edition_title: 'Été' })),
      'Ton bento « Été » est publié : tous ses items sont validés',
    );
  });

  it('les masquages de l\'équipe, avec leur motif', () => {
    assert.equal(
      text(row({ kind: 'comment_hidden', owner_pseudo: 'bob', detail: 'Hors sujet' })),
      "L'équipe a masqué ton commentaire sur le bento de @bob : Hors sujet",
    );
    assert.equal(
      text(row({ kind: 'comment_hidden', owner_pseudo: 'alice', detail: null })),
      "L'équipe a masqué ton commentaire sur ton bento",
    );
    assert.equal(
      text(row({ kind: 'why_hidden', item_titles: ['Dune'], detail: 'Insultant' })),
      "L'équipe a masqué ton pourquoi sur « Dune » : Insultant",
    );
    assert.deepEqual(toNotification(row({ kind: 'why_hidden' }), viewer).avatar, { kind: 'refused' });
  });

  it('un succès dit son nom en gras ; une clé inconnue, sans nom', () => {
    const parts = toNotification(row({ kind: 'achievement', detail: 'first_bento' }), viewer).parts;
    assert.deepEqual(parts, [{ text: 'Succès débloqué : ' }, { text: 'Premier bento', strong: true }]);
    assert.equal(text(row({ kind: 'achievement', detail: 'first_bento' })), 'Succès débloqué : Premier bento');
    assert.equal(text(row({ kind: 'achievement', detail: 'inconnu' })), 'Nouveau succès débloqué');
  });
});

describe('les médaillons (D12 du chantier 34)', () => {
  const avatar = (overrides: Partial<NotificationRow>) => toNotification(row(overrides), viewer).avatar;

  it('un compte, son avatar : commentaire, abonnement, demande, bento d\'un compte suivi', () => {
    for (const kind of ['comment', 'follow', 'follow_request'] as const) {
      assert.deepEqual(avatar({ kind, actor_pseudos: ['bob'], actor_avatar: 'gene' }), {
        kind: 'account',
        pseudo: 'bob',
        avatar: 'gene',
      });
    }
    assert.deepEqual(avatar({ kind: 'followed_bento', owner_pseudo: 'lea.cine', actor_avatar: null }), {
      kind: 'account',
      pseudo: 'lea.cine',
      avatar: null,
    });
    // Sans pseudo à nommer, le Popy de Bento Pop.
    assert.deepEqual(avatar({ kind: 'follow', actor_pseudos: [] }), { kind: 'team' });
  });

  it('un like, le cœur ; une validation, la coche ; un retrait de l\'équipe, la croix', () => {
    assert.deepEqual(avatar({ kind: 'like' }), { kind: 'like' });
    assert.deepEqual(avatar({ kind: 'item_validated' }), { kind: 'validated' });
    assert.deepEqual(avatar({ kind: 'bento_published' }), { kind: 'validated' });
    for (const kind of ['item_rejected', 'comment_hidden', 'why_hidden'] as const) {
      assert.deepEqual(avatar({ kind }), { kind: 'refused' });
    }
  });

  it('un succès, la Popy de sa médaille ; une clé inconnue, le Popy de Bento Pop', () => {
    assert.deepEqual(avatar({ kind: 'achievement', detail: 'first_bento' }), {
      kind: 'achievement',
      popy: 'content',
      tint: 'yolk',
    });
    assert.deepEqual(avatar({ kind: 'achievement', detail: 'inconnu' }), { kind: 'team' });
  });
});

describe('les destinations (§5)', () => {
  const target = (r: NotificationRow) => toNotification(r, viewer).target;

  it('un like ouvre la page du bento, principal ou non', () => {
    assert.deepEqual(target(row()), { kind: 'page', href: '/u/alice' });
    assert.deepEqual(target(row({ bento_primary: false, bento_slug: 'ete' })), { kind: 'page', href: '/u/alice/ete' });
  });

  it('la liste des j’aime ouverte, un like y mène, sans changer sa phrase', () => {
    const open = (r: NotificationRow) => toNotification(r, viewer, undefined, undefined, false, true);
    assert.deepEqual(open(row()).target, { kind: 'likers', bentoId: BENTO });
    assert.equal(open(row({ events: 3 })).text, text(row({ events: 3 })));
    assert.deepEqual(open(row({ bento_id: null })).target, { kind: 'page', href: '/u/alice' });
    // Le bento d'un autre n'a pas de liste à montrer.
    assert.equal(open(row({ kind: 'followed_bento', owner_pseudo: 'lea.cine' })).target?.kind, 'page');
  });

  it('un commentaire et une réponse ouvrent la feuille sur eux, un masqué la feuille (R9 du 62)', () => {
    const at = row().latest_at;
    assert.deepEqual(target(row({ kind: 'comment' })), { kind: 'comments', bentoId: BENTO, at });
    assert.deepEqual(toNotification({ ...row(), kind: 'comment_reply' }, viewer).target, { kind: 'comments', bentoId: BENTO, at });
    assert.deepEqual(target(row({ kind: 'comment_hidden', owner_pseudo: 'bob' })), { kind: 'comments', bentoId: BENTO });
  });

  it('un abonné et une demande ouvrent ses abonnés', () => {
    assert.deepEqual(target(row({ kind: 'follow', bento_id: null })), { kind: 'followers', userId: viewer.id, pseudo: 'alice' });
    assert.deepEqual(target(row({ kind: 'follow_request', bento_id: null })), {
      kind: 'followers',
      userId: viewer.id,
      pseudo: 'alice',
    });
  });

  it('le bento d\'un compte suivi ouvre sa page', () => {
    assert.deepEqual(target(row({ kind: 'followed_bento', owner_pseudo: 'lea.cine', bento_primary: false, bento_slug: 'ete' })), {
      kind: 'page',
      href: '/u/lea.cine/ete',
    });
  });

  it('les décisions sur les items suivent le tap du push (D10)', () => {
    assert.deepEqual(target(row({ kind: 'item_validated', item_id: ITEM, item_status: 'validated' })), {
      kind: 'push',
      target: { kind: 'item', status: 'validated', itemId: ITEM, keptItemId: null, publishedBentoId: null },
    });
    assert.deepEqual(target(row({ kind: 'item_validated', item_id: ITEM, kept_item_id: KEPT, item_status: 'merged' })), {
      kind: 'push',
      target: { kind: 'item', status: 'merged', itemId: ITEM, keptItemId: KEPT, publishedBentoId: null },
    });
    assert.deepEqual(target(row({ kind: 'item_rejected', item_id: ITEM, item_status: 'rejected' })), {
      kind: 'push',
      target: { kind: 'item', status: 'rejected', itemId: ITEM, keptItemId: null, publishedBentoId: null },
    });
  });

  it('le bento publié ouvre sa page ; le pourquoi masqué, « Tes pourquoi »', () => {
    assert.deepEqual(target(row({ kind: 'bento_published' })), { kind: 'page', href: '/u/alice' });
    assert.deepEqual(target(row({ kind: 'why_hidden' })), { kind: 'whys', bentoId: BENTO, pseudo: 'alice', slug: null });
    assert.deepEqual(target(row({ kind: 'why_hidden', bento_primary: false, bento_slug: 'ete' })), {
      kind: 'whys',
      bentoId: BENTO,
      pseudo: 'alice',
      slug: 'ete',
    });
  });

  it('sans de quoi y aller, aucune destination', () => {
    assert.equal(target(row({ owner_pseudo: null })), null);
    assert.equal(target(row({ kind: 'comment', bento_id: null })), null);
    assert.equal(target(row({ kind: 'item_validated', item_id: null, item_status: 'validated' })), null);
    assert.equal(target(row({ kind: 'item_rejected', item_id: ITEM, item_status: null })), null);
  });
});

describe('la liste', () => {
  it('une clé par moitié d\'un même sujet', () => {
    const fresh = toNotification(row({ is_new: true }), viewer);
    const old = toNotification(row({ is_new: false }), viewer);
    assert.notEqual(fresh.key, old.key);
  });

  it('« Nouveau » puis « Plus tôt », sans section vide', () => {
    const items = [row({ is_new: true }), row({ is_new: false, group_key: 'follow', kind: 'follow' })].map((r) =>
      toNotification(r, viewer),
    );
    assert.deepEqual(
      notificationSections(items).map((s) => [s.title, s.data.length]),
      [
        ['Nouveau', 1],
        ['Plus tôt', 1],
      ],
    );
    assert.deepEqual(notificationSections(items.slice(1)).map((s) => s.title), ['Plus tôt']);
    assert.deepEqual(notificationSections([]), []);
  });

  it('le lecteur d\'écran lit la phrase, « nouveau » et l\'heure (D20)', () => {
    const now = Date.parse('2026-10-27T12:00:00.000Z');
    assert.equal(
      notificationAccessibilityLabel(toNotification(row({ events: 3 }), viewer), now),
      '3 personnes ont aimé ton bento, nouveau, il y a 2 h',
    );
    assert.equal(
      notificationAccessibilityLabel(toNotification(row({ is_new: false }), viewer), now),
      '1 personne a aimé ton bento, il y a 2 h',
    );
  });

  it('le curseur : la dernière ligne d\'une page pleine, rien après une page courte', () => {
    const full = Array.from({ length: NOTIFICATION_PAGE }, (_, i) =>
      row({ group_key: `like:${i}`, latest_at: new Date(Date.UTC(2026, 9, 27, 10, 0, 60 - i)).toISOString() }),
    );
    assert.deepEqual(notificationCursor(full), { before: full[NOTIFICATION_PAGE - 1]!.latest_at, beforeKey: 'like:29' });
    assert.equal(notificationCursor(full.slice(0, 3)), null);
    assert.equal(notificationCursor([]), null);
  });

  it('la date lue est celle de la ligne la plus récente (D8)', () => {
    assert.equal(seenUntil([row({ latest_at: '2026-10-27T11:00:00.000Z' }), row()]), '2026-10-27T11:00:00.000Z');
    assert.equal(seenUntil([]), null);
  });
});

describe('la pastille et l\'onglet', () => {
  it('rien à zéro, le nombre jusqu\'à 9, puis « 9+ »', () => {
    assert.equal(badgeText(0), null);
    assert.equal(badgeText(-1), null);
    assert.equal(badgeText(Number.NaN), null);
    assert.equal(badgeText(1), '1');
    assert.equal(badgeText(9), '9');
    assert.equal(badgeText(10), '9+');
  });

  it('le libellé de l\'onglet dit le nombre et sa place (D20)', () => {
    assert.equal(notificationsTabLabel(0, 4, 5), 'Notifications, onglet 4 sur 5');
    assert.equal(notificationsTabLabel(1, 4, 5), 'Notifications, 1 nouvelle, onglet 4 sur 5');
    assert.equal(notificationsTabLabel(12, 4, 5), 'Notifications, 12 nouvelles, onglet 4 sur 5');
  });
});

describe('la collection dans Quoi de neuf ? (chantier 43)', () => {
  const VIGNETTE = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
  const gift = (detail: string | null = VIGNETTE): NotificationRowV2 => ({
    ...row(),
    kind: 'vignette_gift',
    group_key: `vignette_gift:${VIGNETTE}`,
    bento_id: null,
    bento_slug: null,
    owner_pseudo: null,
    detail,
  });
  const vignettes = (id: string) => (id === VIGNETTE ? { name: 'Popy intello' } : null);

  it('le don d’une vignette la nomme en gras, comme un succès (D18)', () => {
    const n = toNotification(gift(), viewer, undefined, vignettes);
    assert.equal(n.text, "L'équipe t'a donné une vignette : Popy intello");
    assert.deepEqual(n.parts[1], { text: 'Popy intello', strong: true });
    assert.deepEqual(n.avatar, { kind: 'team' });
    assert.deepEqual(n.target, { kind: 'collection', vignetteId: VIGNETTE });
  });

  it('sans le catalogue, la phrase seule ; sans vignette, nulle part où aller', () => {
    assert.equal(toNotification(gift(), viewer).text, "L'équipe t'a donné une vignette");
    assert.equal(toNotification(gift(null), viewer).target, null);
  });

  it('ne montre que les sortes que cette version sait dire', () => {
    assert.equal(isKnownNotification(gift()), true);
    assert.equal(isKnownNotification(row({ kind: 'achievement' })), true);
    assert.equal(isKnownNotification({ kind: 'une_sorte_a_venir' }), false);
    assert.equal(isKnownNotification({ kind: null }), false);
    assert.equal(NOTIFICATION_KINDS.length, new Set(NOTIFICATION_KINDS).size);
  });

  describe('les échanges (chantier 47, x09)', () => {
    const TRADE = '1b2c3d4e-5f60-4718-8293-a4b5c6d7e8f9';
    const trade = (
      kind: NotificationRowV2['kind'],
      over: Partial<NotificationRowV2> = {},
    ): NotificationRowV2 => ({
      ...gift(JSON.stringify([TRADE, 'Popy diable', 'Popy intello'])),
      kind,
      group_key: `trade:${kind}:${TRADE}`,
      actor_pseudos: ['sam.joue'],
      ...over,
    });
    const said = (kind: NotificationRowV2['kind'], over?: Partial<NotificationRowV2>) =>
      toNotification(trade(kind, over), viewer).text;

    it('disent toujours ce que je donne contre ce que je reçois', () => {
      assert.equal(
        said('trade_offer'),
        '@sam.joue te propose un échange : Popy diable contre Popy intello',
      );
      assert.equal(
        said('trade_accepted'),
        '@sam.joue a accepté ton échange : Popy intello est dans ta collection',
      );
      assert.equal(said('trade_refused'), '@sam.joue a refusé ton échange');
      assert.equal(
        said('trade_expired'),
        'Ta proposition à @sam.joue a expiré : Popy diable est de nouveau libre',
      );
      assert.equal(
        said('trade_voided'),
        "L'équipe a annulé ton échange avec @sam.joue : Popy diable est de retour dans ta collection",
      );
    });

    it('un compte supprimé ne se nomme plus, un détail illisible se tait', () => {
      assert.equal(
        said('trade_expired', { actor_pseudos: [] }),
        'Ta proposition a expiré : Popy diable est de nouveau libre',
      );
      assert.equal(said('trade_refused', { actor_pseudos: [] }), 'Un compte a refusé ton échange');
      assert.equal(said('trade_offer', { detail: null }), '@sam.joue te propose un échange');
    });

    it('portent la double flèche et mènent à l’échange', () => {
      const n = toNotification(trade('trade_offer'), viewer);
      assert.deepEqual(n.avatar, { kind: 'trade' });
      assert.deepEqual(n.target, { kind: 'trade', tradeId: TRADE });
      assert.equal(toNotification(trade('trade_offer', { detail: '{}' }), viewer).target, null);
      assert.equal(isKnownNotification(trade('trade_voided')), true);
    });
  });

  it('la cloche se dit comme l’onglet, sans sa place', () => {
    assert.equal(notificationsLabel(0), 'Notifications');
    assert.equal(notificationsLabel(2), 'Notifications, 2 nouvelles');
    assert.equal(notificationsLabel(Number.NaN), 'Notifications');
  });
});
