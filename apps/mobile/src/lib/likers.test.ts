import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { NO_BLOCKED_ACCOUNTS, blockedIndex } from './blocked-accounts';
import {
  LIKERS_EMPTY_TITLE,
  LIKERS_PAGE,
  UNNAMED_MESSAGE,
  likeFunction,
  likeNotice,
  likeNoticeKey,
  likerRow,
  likersCursor,
  likersSheet,
  likesTitle,
  needsLikeNotice,
  ownHeart,
  toLikersPage,
  type Liker,
  type LikersPage,
} from './likers';
import { actionBarModel, type BentoSocial } from './social';

const NOW = Date.parse('2026-12-15T12:00:00Z');

const liker = (i: number, over: Partial<Liker> = {}): Liker => ({
  userId: `u${i}`,
  pseudo: `membre${i}`,
  displayName: null,
  avatar: null,
  likedAt: new Date(NOW - i * 60_000).toISOString(),
  ...over,
});

const page = (total: number, people: Liker[]): LikersPage => ({ total, people });
const likers = (n: number, from = 1) => Array.from({ length: n }, (_, i) => liker(from + i));

describe('la réponse de la base', () => {
  it('devient une page', () => {
    assert.deepEqual(
      toLikersPage({
        total: 3,
        people: [
          {
            user_id: 'u1',
            pseudo: 'noe',
            display_name: 'Noé',
            avatar: 'content',
            liked_at: '2026-12-15T10:00:00.123456+00:00',
          },
        ],
      }),
      page(3, [
        {
          userId: 'u1',
          pseudo: 'noe',
          displayName: 'Noé',
          avatar: 'content',
          // Gardée telle quelle : le curseur la renvoie à la microseconde près.
          likedAt: '2026-12-15T10:00:00.123456+00:00',
        },
      ]),
    );
  });

  it('refusée, reste vide : la liste ne se montre pas', () => {
    assert.equal(toLikersPage(null), null);
  });

  it('a une suite quand la page est pleine, et pas avant', () => {
    const full = page(80, likers(LIKERS_PAGE));
    assert.deepEqual(likersCursor(full), {
      before: full.people[LIKERS_PAGE - 1]?.likedAt,
      beforeId: `u${LIKERS_PAGE}`,
    });
    assert.equal(likersCursor(page(80, likers(LIKERS_PAGE - 1))), null);
    assert.equal(likersCursor(page(0, [])), null);
  });
});

describe('le titre', () => {
  it('« j’aime » ne prend jamais de s', () => {
    assert.equal(likesTitle(0), "0 j'aime");
    assert.equal(likesTitle(1), "1 j'aime");
    assert.equal(likesTitle(12), "12 j'aime");
  });

  it('se lit comme le nombre du cœur', () => {
    const social: BentoSocial = {
      likes: 12_400,
      comments: 0,
      liked: false,
      acceptsLikes: true,
      acceptsComments: true,
    };
    assert.equal(
      likesTitle(12_400),
      `${actionBarModel(social, { isOwn: true }).heart?.text} j'aime`,
    );
  });
});

describe('ce que la feuille montre', () => {
  it('rien tant que rien n’est lu', () => {
    assert.equal(likersSheet([], NO_BLOCKED_ACCOUNTS), null);
  });

  it('zéro cœur : une invitation à partager', () => {
    const sheet = likersSheet([page(0, [])], NO_BLOCKED_ACCOUNTS);
    assert.equal(sheet?.state, 'empty');
    assert.equal(sheet?.title, LIKERS_EMPTY_TITLE);
    assert.equal(sheet?.action, 'Partager mon bento');
  });

  it('tout le monde a un nom : aucune ligne de plus', () => {
    const sheet = likersSheet([page(3, likers(3))], NO_BLOCKED_ACCOUNTS);
    assert.ok(sheet?.state === 'list');
    assert.equal(sheet.people.length, 3);
    assert.equal(sheet.others, null);
  });

  it('un cœur sans nom, puis plusieurs : une seule ligne, accordée', () => {
    const one = likersSheet([page(3, likers(2))], NO_BLOCKED_ACCOUNTS);
    assert.ok(one?.state === 'list');
    assert.deepEqual(one.others, { title: 'Et 1 autre personne', message: UNNAMED_MESSAGE });
    const many = likersSheet([page(5, likers(2))], NO_BLOCKED_ACCOUNTS);
    assert.ok(many?.state === 'list');
    assert.equal(many.others?.title, 'Et 3 autres personnes');
  });

  it('seulement des cœurs sans nom : le jour de la sortie', () => {
    const one = likersSheet([page(1, [])], NO_BLOCKED_ACCOUNTS);
    assert.ok(one?.state === 'unnamed');
    assert.equal(one.title, '1 personne a aimé ton bento');
    assert.match(one.message, /^Son cœur compte sans donner de nom/);
    const many = likersSheet([page(3, [])], NO_BLOCKED_ACCOUNTS);
    assert.ok(many?.state === 'unnamed');
    assert.equal(many.title, '3 personnes ont aimé ton bento');
    assert.match(many.message, /^Leurs cœurs comptent sans donner de nom/);
  });

  it('les sans nom attendent la dernière page', () => {
    const first = page(70, likers(LIKERS_PAGE));
    const start = likersSheet([first], NO_BLOCKED_ACCOUNTS);
    assert.ok(start?.state === 'list');
    assert.equal(start.others, null);
    const end = likersSheet([first, page(70, likers(10, LIKERS_PAGE + 1))], NO_BLOCKED_ACCOUNTS);
    assert.ok(end?.state === 'list');
    assert.equal(end.people.length, 60);
    assert.equal(end.others?.title, 'Et 10 autres personnes');
  });

  it('la dernière page vide termine la liste sans la perdre', () => {
    const sheet = likersSheet([page(51, likers(LIKERS_PAGE)), page(51, [])], NO_BLOCKED_ACCOUNTS);
    assert.ok(sheet?.state === 'list');
    assert.equal(sheet.people.length, LIKERS_PAGE);
    assert.equal(sheet.others?.title, 'Et 1 autre personne');
  });

  it('un cœur retiré puis redonné entre deux pages ne paraît qu’une fois', () => {
    const first = page(51, likers(LIKERS_PAGE));
    const sheet = likersSheet([first, page(51, [liker(1), liker(51)])], NO_BLOCKED_ACCOUNTS);
    assert.ok(sheet?.state === 'list');
    assert.equal(sheet.people.length, 51);
    assert.equal(sheet.others, null);
  });

  it('un compte bloqué ici sort aussitôt, et le total ne bouge pas', () => {
    const blocked = blockedIndex([{ userId: 'u2', pseudo: 'membre2' }]);
    const sheet = likersSheet([page(3, likers(3))], blocked);
    assert.ok(sheet?.state === 'list');
    assert.deepEqual(
      sheet.people.map((p) => p.userId),
      ['u1', 'u3'],
    );
    // Noyé parmi les sans nom : rien ne dit qu'il s'agit d'un blocage.
    assert.deepEqual(sheet.others, { title: 'Et 1 autre personne', message: UNNAMED_MESSAGE });
  });

  it('le seul compte de la liste bloqué : un cœur sans nom', () => {
    const blocked = blockedIndex([{ userId: 'u1', pseudo: 'membre1' }]);
    const sheet = likersSheet([page(1, likers(1))], blocked);
    assert.equal(sheet?.state, 'unnamed');
  });
});

describe('une ligne', () => {
  it('dit le pseudo, le nom et quand', () => {
    const row = likerRow(
      liker(1, { pseudo: 'noe', displayName: 'Noé', likedAt: '2026-12-15T10:00:00Z' }),
      NOW,
    );
    assert.equal(row.handle, '@noe');
    assert.equal(row.meta, 'Noé · il y a 2 h');
    assert.equal(row.accessibilityLabel, '@noe, Noé, il y a 2 h');
  });

  it('sans nom affiché, ou sans date lisible, ne laisse pas de point seul', () => {
    const row = likerRow(
      liker(1, { pseudo: 'noe', displayName: '  ', likedAt: '2026-12-14T10:00:00Z' }),
      NOW,
    );
    assert.equal(row.meta, 'hier');
    assert.equal(row.accessibilityLabel, '@noe, hier');
    assert.equal(likerRow(liker(1, { displayName: 'Noé', likedAt: '' }), NOW).meta, 'Noé');
  });
});

describe('le cœur de son bento', () => {
  const social = (likes: number | null): BentoSocial => ({
    likes,
    comments: 0,
    liked: false,
    acceptsLikes: likes !== null,
    acceptsComments: true,
  });
  const heart = (likes: number | null) => actionBarModel(social(likes), { isOwn: true }).heart;

  it('se touche, y compris à zéro, et dit ce qu’il ouvre', () => {
    for (const n of [0, 1, 12]) {
      const pill = ownHeart(heart(n), true);
      assert.equal(pill?.pressable, true);
      assert.equal(pill?.accessibilityLabel, `${n} j'aime`);
      assert.equal(pill?.accessibilityHint, 'Montre qui a aimé ton bento');
      // Jamais plein : ce cœur ne dit pas qu'on s'aime soi-même.
      assert.equal(pill?.active, false);
    }
  });

  it('éteint, reste celui d’aujourd’hui', () => {
    assert.deepEqual(ownHeart(heart(12), false), heart(12));
    assert.equal(heart(12)?.pressable, false);
  });

  it('« Afficher les j’aime » éteint : pas de cœur du tout', () => {
    assert.equal(ownHeart(heart(null), true), null);
  });
});

describe('prévenir avant le premier cœur', () => {
  it('une fois, en donnant un cœur, jamais en le retirant', () => {
    assert.equal(needsLikeNotice({ likersEnabled: true, liking: true, told: false }), true);
    assert.equal(needsLikeNotice({ likersEnabled: true, liking: true, told: true }), false);
    assert.equal(needsLikeNotice({ likersEnabled: true, liking: false, told: false }), false);
    assert.equal(needsLikeNotice({ likersEnabled: false, liking: true, told: false }), false);
  });

  it('se retient par compte', () => {
    assert.notEqual(likeNoticeKey('u1'), likeNoticeKey('u2'));
  });

  it('dit autre chose à un compte sans pseudo', () => {
    const named = likeNotice({ hasPseudo: true });
    const unnamed = likeNotice({ hasPseudo: false });
    assert.equal(named.title, unnamed.title);
    assert.match(named.message, /verra ton pseudo/);
    assert.match(unnamed.message, /ton cœur compte sans nom/);
  });

  it('seul un cœur annoncé donne un nom', () => {
    assert.equal(likeFunction({ likersEnabled: true, liking: true, told: true }), 'set_like_named');
    assert.equal(likeFunction({ likersEnabled: true, liking: true, told: false }), 'set_like');
    assert.equal(likeFunction({ likersEnabled: false, liking: true, told: true }), 'set_like');
    assert.equal(likeFunction({ likersEnabled: true, liking: false, told: true }), 'set_like');
  });
});

describe('les textes', () => {
  it('sans tiret cadratin', () => {
    const sheets = [page(0, []), page(1, []), page(3, []), page(3, likers(1))].map((p) =>
      likersSheet([p], NO_BLOCKED_ACCOUNTS),
    );
    const all = JSON.stringify([
      sheets,
      likeNotice({ hasPseudo: true }),
      likeNotice({ hasPseudo: false }),
    ]);
    assert.equal(all.includes('—'), false);
  });
});
