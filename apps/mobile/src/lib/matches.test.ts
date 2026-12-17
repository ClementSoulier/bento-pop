import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  matchAccessibilityLabel,
  matchReasonLabel,
  matchesPillAccessibilityLabel,
  matchesPillLabel,
  parseMatchRow,
  visibleMatches,
  type BentoMatch,
} from './matches';
import { NO_BLOCKED_ACCOUNTS, blockedIndex } from './blocked-accounts';
import { NO_VIEWER } from './viewer-account';

const row = (over: Record<string, unknown> = {}) => ({
  bento_id: '3f2b8c1e-5d4a-4b6f-9e0d-1a2b3c4d5e6f',
  slug: 'mon-bento',
  is_primary: true,
  pseudo: 'alice',
  display_name: 'Alice',
  edition_title: null,
  shared: 2,
  score: 0.75,
  items: [
    { id: 'i1', title: 'Dune', category_id: 1 },
    { id: 'i2', title: 'Arcane', category_id: 2 },
  ],
  user_id: 'u-alice',
  avatar: 'nani',
  ...over,
});

const match = (over: Record<string, unknown> = {}) => parseMatchRow(row(over))!;

describe('parseMatchRow', () => {
  it('garde une ligne complète, ses items dans l’ordre de la base', () => {
    assert.deepEqual(parseMatchRow(row()), {
      bentoId: '3f2b8c1e-5d4a-4b6f-9e0d-1a2b3c4d5e6f',
      slug: 'mon-bento',
      isPrimary: true,
      userId: 'u-alice',
      pseudo: 'alice',
      displayName: 'Alice',
      avatar: 'nani',
      editionTitle: null,
      shared: 2,
      score: 0.75,
      items: [
        { id: 'i1', title: 'Dune', categoryId: 1 },
        { id: 'i2', title: 'Arcane', categoryId: 2 },
      ],
    });
  });

  it('écarte une ligne sans bento, sans adresse ou sans pseudo', () => {
    assert.equal(parseMatchRow(row({ bento_id: null })), null);
    assert.equal(parseMatchRow(row({ slug: '' })), null);
    assert.equal(parseMatchRow(row({ pseudo: 42 })), null);
    assert.equal(parseMatchRow(null), null);
    assert.equal(parseMatchRow('ligne'), null);
  });

  it('écarte un match sans item lisible : il ne dirait pas pourquoi', () => {
    assert.equal(parseMatchRow(row({ items: [] })), null);
    assert.equal(parseMatchRow(row({ items: null })), null);
    assert.equal(parseMatchRow(row({ items: [{ id: 'i1', title: '  ' }] })), null);
  });

  it('garde les items lisibles parmi d’autres, et nettoie les titres', () => {
    const parsed = parseMatchRow(
      row({ items: [{ id: 'i1', title: 'Dune (2021)' }, { title: 'sans id' }, 'texte'] }),
    );
    assert.deepEqual(parsed?.items, [{ id: 'i1', title: 'Dune', categoryId: null }]);
  });

  it('ne compte jamais moins d’items communs que d’items lus', () => {
    assert.equal(match({ shared: 1 }).shared, 2);
    assert.equal(match({ shared: 'deux' }).shared, 2);
    assert.equal(match({ shared: 5 }).shared, 5);
  });

  it('lit le nom affiché et l’édition s’ils sont là, rien sinon', () => {
    assert.equal(match({ display_name: '  ' }).displayName, null);
    assert.equal(
      match({ edition_title: 'La semaine du film qui pique' }).editionTitle,
      'La semaine du film qui pique',
    );
    assert.equal(match({ is_primary: 'oui' }).isPrimary, false);
  });
});

describe('libellés', () => {
  const items = (n: number) =>
    ['Dune', 'Arcane', 'Severance', 'Joyca', 'Angers']
      .slice(0, n)
      .map((title, i) => ({ id: `i${i}`, title }));

  it('nomme le plus rare et compte les autres (chantier 39, D1)', () => {
    assert.equal(matchReasonLabel(match({ items: items(1), shared: 1 })), 'Dune en commun');
    assert.equal(
      matchReasonLabel(match({ items: items(2), shared: 2 })),
      'Dune et 1\u00a0autre en commun',
    );
    assert.equal(
      matchReasonLabel(match({ items: items(3), shared: 3 })),
      'Dune et 2\u00a0autres en commun',
    );
    assert.equal(
      matchReasonLabel(match({ items: items(5), shared: 5 })),
      'Dune et 4\u00a0autres en commun',
    );
  });

  it('compte d’après `shared`, un titre illisible compris (D3)', () => {
    // La base dit 3 items en commun ; le deuxième titre est vide, écarté à la lecture.
    const m = match({
      shared: 3,
      items: [
        { id: 'i1', title: 'Amixem', category_id: 5 },
        { id: 'i2', title: '   ', category_id: 1 },
        { id: 'i3', title: 'Dune', category_id: 1 },
      ],
    });
    assert.equal(m.items.length, 2);
    assert.equal(matchReasonLabel(m), 'Amixem et 2\u00a0autres en commun');
    // Un `shared` plus petit que les items lus ne fait pas mentir le compte.
    assert.equal(
      matchReasonLabel(match({ items: items(3), shared: 1 })),
      'Dune et 2\u00a0autres en commun',
    );
  });

  it('garde un titre long entier, sans le couper ni l’entourer', () => {
    const title = 'How To Train Your Dragon: The Hidden World';
    assert.equal(
      matchReasonLabel(match({ items: [{ id: 'i1', title }, ...items(2)], shared: 3 })),
      `${title} et 2\u00a0autres en commun`,
    );
  });

  it('lit tout à VoiceOver et TalkBack, en un seul élément', () => {
    assert.equal(
      matchAccessibilityLabel(match()),
      'Bento de @alice : 2 items en commun, Dune et Arcane.',
    );
    assert.equal(
      matchAccessibilityLabel(match({ items: items(5), shared: 5 })),
      'Bento de @alice : 5 items en commun, Dune, Arcane, Severance, Joyca et Angers.',
    );
    assert.equal(
      matchAccessibilityLabel(
        match({ items: items(1), shared: 1, edition_title: 'La semaine du film qui pique' }),
      ),
      'Bento « La semaine du film qui pique » de @alice : 1 item en commun, Dune.',
    );
  });

  it('écrit la pastille, et la dit selon qu’on regarde son propre bento', () => {
    assert.equal(matchesPillLabel(3), 'Mêmes goûts · 3');
    assert.equal(matchesPillAccessibilityLabel(3, false), '3 personnes ont les mêmes goûts');
    assert.equal(matchesPillAccessibilityLabel(1, true), '1 personne a les mêmes goûts que toi');
  });
});

describe('à l’écran', () => {
  it('écarte les comptes bloqués sur l’appareil, quelle que soit la casse', () => {
    const list: BentoMatch[] = [match({ pseudo: 'Alice' }), match({ pseudo: 'bob' })];
    assert.deepEqual(
      visibleMatches(list, blockedIndex([{ userId: null, pseudo: 'alice' }]), NO_VIEWER).map(
        (m) => m.pseudo,
      ),
      ['bob'],
    );
  });

  it('écarte un compte bloqué qui a changé de pseudo depuis (chantier 21, D8)', () => {
    const list: BentoMatch[] = [
      match({ pseudo: 'nouveau', user_id: 'u-1' }),
      match({ pseudo: 'bob', user_id: 'u-2' }),
    ];
    assert.deepEqual(
      visibleMatches(list, blockedIndex([{ userId: 'u-1', pseudo: 'ancien' }]), NO_VIEWER).map(
        (m) => m.pseudo,
      ),
      ['bob'],
    );
  });

  /**
   * Retour de recette de la 2.0.0, le 1er décembre 2026 : `bento_matches` écarte
   * le compte du bento comparé, pas celui de qui regarde. Sur la page de
   * `@bensys`, `@keremasan` se lisait parmi ceux qui ont les mêmes goûts.
   */
  it('écarte les bentos de qui regarde, et le nombre de la page avec eux', () => {
    const list: BentoMatch[] = [
      match({ pseudo: 'chiquito', user_id: 'u-chiquito' }),
      match({ pseudo: 'keremasan', user_id: 'u-kere' }),
      match({
        pseudo: 'keremasan',
        user_id: 'u-kere',
        bento_id: 'b-2',
        slug: 'mes-lieux',
        is_primary: false,
      }),
      match({ pseudo: 'naorii', user_id: 'u-naorii' }),
    ];
    const shown = visibleMatches(list, NO_BLOCKED_ACCOUNTS, {
      userId: 'u-kere',
      pseudo: 'keremasan',
    });
    assert.deepEqual(
      shown.map((m) => m.pseudo),
      ['chiquito', 'naorii'],
    );
    assert.equal(shown.length, 2);
  });

  it('écarte à la fois les bloqués et qui regarde', () => {
    const list: BentoMatch[] = [
      match({ pseudo: 'alice', user_id: 'u-alice' }),
      match({ pseudo: 'bob', user_id: 'u-bob' }),
      match({ pseudo: 'moi', user_id: 'u-moi' }),
    ];
    assert.deepEqual(
      visibleMatches(list, blockedIndex([{ userId: 'u-alice', pseudo: 'alice' }]), {
        userId: 'u-moi',
        pseudo: 'moi',
      }).map((m) => m.pseudo),
      ['bob'],
    );
  });

  it('montre une personne une fois, par son bento le plus proche', () => {
    const of = (bento_id: string, user_id: string | null, pseudo: string) =>
      match({ bento_id, user_id, pseudo });
    const list: BentoMatch[] = [
      of('b1', 'u-alice', 'alice'),
      of('b2', 'u-bob', 'bob'),
      of('b3', 'u-alice', 'alice'),
      of('b4', null, 'carole'),
      of('b5', null, 'carole'),
    ];
    assert.deepEqual(
      visibleMatches(list, NO_BLOCKED_ACCOUNTS, NO_VIEWER).map((m) => m.bentoId),
      ['b1', 'b2', 'b4'],
    );
  });

  it('ne retire rien sans session', () => {
    const list: BentoMatch[] = [
      match({ pseudo: 'alice' }),
      match({ pseudo: 'bob', user_id: 'u-bob' }),
    ];
    assert.equal(visibleMatches(list, NO_BLOCKED_ACCOUNTS, NO_VIEWER).length, 2);
  });
});
