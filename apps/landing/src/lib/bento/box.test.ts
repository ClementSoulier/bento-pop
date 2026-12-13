import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CollectionCatalogueRow } from '@bento-pop/supabase-mobile/types';
import {
  boxDescription,
  boxOwnerLine,
  boxPath,
  boxTitle,
  completeBox,
  isSeriesId,
  shareBoxLayout,
} from './box';
import { NO_COLLECTION, siteCollection } from './collection';

/**
 * Chantier 48 (§8) : la boîte partagée, `/boite/<pseudo>/<série>`, ne montre
 * qu'une boîte complète d'un compte gardé ; son aperçu tient dans 1200 × 630.
 */

const POPYS = '48000000-0000-4000-8000-000000000001';
const BANDE = '48000000-0000-4000-8000-000000000002';

function series(id: string, name: string, size: number): CollectionCatalogueRow[] {
  return Array.from({ length: size }, (_, i) => ({
    series_id: id,
    series_name: name,
    series_intro: null,
    series_kind: 'permanent',
    series_position: 10,
    series_retired: false,
    series_cover_url: null,
    series_tint: 'sakura',
    series_size: size,
    vignette_id: `${name}-${i + 1}`,
    number: i + 1,
    name: `${name} ${i + 1}`,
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
  }));
}

const held = (vignetteId: string) => ({
  vignette_id: vignetteId,
  copies: 2,
  first_obtained_at: '2026-12-01T10:00:00Z',
});

const catalogue = [...series(POPYS, 'Les Popys', 3), ...series(BANDE, 'La bande', 5)];
const collection = siteCollection(catalogue, [
  held('Les Popys-1'),
  held('Les Popys-2'),
  held('Les Popys-3'),
  held('La bande-1'),
]);

describe('completeBox', () => {
  it('la boîte complète, et seulement elle', () => {
    assert.equal(completeBox(collection, POPYS)?.series.name, 'Les Popys');
    assert.equal(completeBox(collection, BANDE), null, 'pas complète');
    assert.equal(completeBox(collection, '48000000-0000-4000-8000-000000000009'), null);
  });

  it('rien pour un compte sans vignette ni pour la collection éteinte', () => {
    assert.equal(completeBox(siteCollection(catalogue, []), POPYS), null);
    assert.equal(completeBox(NO_COLLECTION, POPYS), null);
  });
});

describe('les textes de la boîte', () => {
  const box = completeBox(collection, POPYS);
  assert.ok(box);

  it('comme w02', () => {
    assert.equal(boxOwnerLine(box, 'Theo.Pixel'), '3 sur 3 dans la collection de @Theo.Pixel');
    assert.equal(boxTitle(box, 'Theo.Pixel'), 'Les Popys, boîte complète de @Theo.Pixel');
    assert.equal(
      boxDescription(box, 'Theo.Pixel'),
      '@Theo.Pixel a complété la boîte « Les Popys » : les 3 vignettes dans sa collection Mon Bento Pop.',
    );
  });

  it('une adresse canonique, la série par son identifiant (D12)', () => {
    assert.equal(boxPath('Theo.Pixel', POPYS), `/boite/theo.pixel/${POPYS}`);
    assert.equal(isSeriesId(POPYS), true);
    assert.equal(isSeriesId('4800000A-0000-4000-8000-00000000000B'), false);
    assert.equal(isSeriesId('les-popys'), false);
    assert.equal(isSeriesId(`${POPYS}x`), false);
  });
});

describe('shareBoxLayout', () => {
  it('chaque taille de 1 à 9 tient dans la place de l’aperçu', () => {
    for (let size = 1; size <= 9; size += 1) {
      const layout = shareBoxLayout(size, 470, 470);
      assert.ok(layout.width <= 470, `largeur ${size}`);
      assert.ok(layout.height <= 470, `hauteur ${size} : ${layout.height}`);
      assert.equal(
        layout.rows.reduce((n, row) => n + row.length, 0),
        size,
        `cases ${size}`,
      );
    }
  });

  it('cinq cases comme w02 : trois puis deux, de même largeur', () => {
    const layout = shareBoxLayout(5, 470, 470);
    assert.deepEqual(
      layout.rows.map((row) => row.length),
      [3, 2],
    );
    assert.equal(layout.rows[0]?.[0]?.width, layout.rows[1]?.[0]?.width);
    assert.equal(layout.width, 470, 'la place en largeur suffit');
    assert.ok(
      layout.rows.flat().every((cell) => !cell.named),
      'trop petites pour un nom',
    );
  });

  it('quatre grandes cases : la boîte se rétrécit pour tenir en hauteur', () => {
    const layout = shareBoxLayout(4, 470, 470);
    assert.ok(layout.width < 470);
    assert.ok(layout.height > 465, `elle remplit la hauteur : ${layout.height}`);
    assert.ok(
      layout.rows.flat().every((cell) => cell.named),
      'chacune avec son nom',
    );
  });
});
