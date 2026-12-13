import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CollectionCatalogueRow } from '@bento-pop/supabase-mobile/types';
import { NO_COLLECTION, completeBoxesLabel, siteCollection } from './collection';

/**
 * Chantier 48 (§6) : « Sa collection » sur la page publique d'un compte,
 * comptée comme l'album de l'app, cachée sans vignette (D3) ; « Compose le
 * tien » suit la collection allumée (D4).
 */

/** Une ligne de `collection_catalogue`, la série « Les Popys » par défaut. */
function row(over: Partial<CollectionCatalogueRow> = {}): CollectionCatalogueRow {
  const number = over.number ?? 1;
  return {
    series_id: 's-popys',
    series_name: 'Les Popys',
    series_intro: null,
    series_kind: 'permanent',
    series_position: 10,
    series_retired: false,
    series_cover_url: null,
    series_tint: 'sakura',
    series_size: 3,
    vignette_id: `v-${over.series_id ?? 's-popys'}-${number}`,
    number,
    name: `Popy ${number}`,
    content: 'popy',
    popy: 'content',
    image_url: null,
    quote_text: null,
    quote_episode: null,
    quote_date: null,
    tint: 'yolk',
    rarity: 'common',
    provenance: null,
    back_text: null,
    series_in_capsules: false,
    edition_id: null,
    edition_released_at: null,
    vignette_hidden: false,
    code_episode_season: null,
    code_episode_number: null,
    code_opens_at: null,
    code_ends_at: null,
    event_name: null,
    event_place: null,
    event_stand: null,
    event_starts_on: null,
    event_ends_on: null,
    event_logo_url: null,
    event_day: null,
    event_total: null,
    ...over,
  };
}

/** Une série de `size` cases. */
function series(id: string, size: number, over: Partial<CollectionCatalogueRow> = {}) {
  return Array.from({ length: size }, (_, i) =>
    row({ series_id: id, series_name: id, series_size: size, number: i + 1, ...over }),
  );
}

const held = (vignetteId: string, copies = 1) => ({
  vignette_id: vignetteId,
  copies,
  first_obtained_at: '2026-12-01T10:00:00Z',
});

describe('siteCollection', () => {
  it('collection éteinte ou en panne : rien, ni section ni phrase', () => {
    assert.deepEqual(siteCollection([], []), NO_COLLECTION);
    assert.deepEqual(siteCollection(null, null), NO_COLLECTION);
    assert.deepEqual(siteCollection({ error: 'x' }, 'x'), NO_COLLECTION);
  });

  it('allumée, sans vignette : la phrase, pas la section (D3)', () => {
    assert.deepEqual(siteCollection(series('a', 3), []), { on: true, collection: null });
    // Un compte pas gardé : la base ne rend rien de ce qu'il possède.
    assert.deepEqual(siteCollection(series('a', 3), null), { on: true, collection: null });
  });

  it('compte comme l’album de l’app : vignettes, boîtes complètes, barre', () => {
    const catalogue = [
      ...series('a', 3, { series_position: 1 }),
      ...series('b', 2, { series_position: 2 }),
      ...series('c', 4, { series_position: 3 }),
    ];
    const result = siteCollection(catalogue, [
      held('v-a-1', 3),
      held('v-a-2'),
      held('v-a-3'),
      held('v-b-1'),
      held('v-b-2'),
      held('v-c-4'),
      // Une vignette hors du catalogue ne compte pas.
      held('v-inconnue'),
    ]);
    assert.equal(result.on, true);
    const c = result.collection;
    assert.ok(c);
    assert.equal(c.owned, 6);
    assert.equal(c.total, 9);
    assert.equal(c.countLabel, '6\u00a0vignettes sur 9');
    assert.equal(c.completeLabel, '2\u00a0boîtes complètes');
    assert.equal(c.percent, 67);
    assert.deepEqual(
      c.boxes.map((b) => [b.series.id, b.progressLabel, b.complete]),
      [
        ['a', '3/3', true],
        ['b', '2/2', true],
        ['c', '1/4', false],
      ],
    );
    // Lu d'un trait : l'espace insécable ne sert qu'à l'écran.
    assert.equal(c.boxes[2]?.accessibilityLabel, 'c, 1 vignette sur 4');
  });

  it('une série retirée ne paraît que chez qui en a une vignette', () => {
    const catalogue = [
      ...series('a', 2),
      ...series('r', 2, { series_retired: true, series_position: 20 }),
    ];
    const sans = siteCollection(catalogue, [held('v-a-1')]).collection;
    assert.deepEqual(
      sans?.boxes.map((b) => b.series.id),
      ['a'],
    );
    assert.equal(sans?.total, 2);
    const avec = siteCollection(catalogue, [held('v-a-1'), held('v-r-2')]).collection;
    assert.deepEqual(
      avec?.boxes.map((b) => b.series.id),
      ['a', 'r'],
    );
    assert.equal(avec?.total, 4);
  });

  it('garde la série d’une case à venir, masquée par la base (44, 45)', () => {
    const catalogue = [
      ...series('e', 2, { series_kind: 'episode' }).map((r) =>
        r.number === 2
          ? {
              ...r,
              vignette_hidden: true,
              name: null,
              content: null,
              code_episode_season: 2,
              code_episode_number: 11,
            }
          : r,
      ),
      ...series('m', 2, { series_kind: 'edition' }).map((r) =>
        r.number === 2
          ? {
              ...r,
              vignette_hidden: true,
              name: null,
              content: null,
              edition_released_at: '2027-01-18T17:00:00Z',
            }
          : r,
      ),
    ];
    const c = siteCollection(catalogue, [held('v-e-1'), held('v-m-1')]).collection;
    assert.deepEqual(
      c?.boxes.map((b) => [b.series.id, b.progressLabel]),
      [
        ['e', '1/2'],
        ['m', '1/2'],
      ],
    );
    assert.equal(c?.boxes[0]?.cases[1]?.copies, 0);
    assert.equal(c?.boxes[0]?.cases[1]?.vignette.name, 'Épisode 11, saison\u00a02');
  });
});

describe('completeBoxesLabel', () => {
  it('rien sous une, le singulier, le pluriel', () => {
    assert.equal(completeBoxesLabel(0), null);
    assert.equal(completeBoxesLabel(1), '1\u00a0boîte complète');
    assert.equal(completeBoxesLabel(4), '4\u00a0boîtes complètes');
  });
});
