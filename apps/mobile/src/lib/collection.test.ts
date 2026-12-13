import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BOX_ROWS,
  OPTIMIZER_WIDTHS,
  RARITY_LABELS,
  SERIES_SIZE_MAX,
  VIGNETTE_RARITIES,
  boxAccessibilityLabel,
  boxProgressLabel,
  boxRows,
  collectionCountLabel,
  optimizedImageUrl,
  parseCollectionCatalogue,
  vignetteAccessibilityLabel,
  vignetteQuoteMeta,
} from '@bento-pop/supabase-mobile/bento';
import type { CollectionCatalogueRow, MyCollectionRow } from '@/supabase/types';
import {
  NEW_LABEL,
  albumCacheKey,
  albumFromRaw,
  boxDoubles,
  boxSummaryLine,
  buildAlbum,
  closesNow,
  copiesBadge,
  copiesLine,
  latestVignettes,
  obtainedLine,
  seriesNumberLine,
  holdingsFromAccount,
  holdingsFromMine,
  isCollectionNativeVersion,
  isCollectionOn,
  parseAccountCollection,
  parseAlbumCache,
  parseMyCollection,
  serializeAlbumCache,
} from './collection';

/** Une ligne de `collection_catalogue`, la série « Les Popys » par défaut. */
function row(over: Partial<CollectionCatalogueRow> = {}): CollectionCatalogueRow {
  const number = over.number ?? 1;
  return {
    series_id: 's-popys',
    series_name: 'Les Popys',
    series_intro: 'Les neuf humeurs de Popy.',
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

/** Une série complète de `size` cases. */
function series(id: string, size: number, over: Partial<CollectionCatalogueRow> = {}) {
  return Array.from({ length: size }, (_, i) =>
    row({ series_id: id, series_size: size, number: i + 1, ...over }),
  );
}

function copy(vignetteId: string, over: Partial<MyCollectionRow> = {}): MyCollectionRow {
  return {
    copy_id: `c-${vignetteId}-${over.obtained_at ?? '1'}`,
    vignette_id: vignetteId,
    source: 'gift',
    obtained_at: '2026-12-08T10:00:00Z',
    seen_at: '2026-12-08T11:00:00Z',
    serial: null,
    ...over,
  };
}

describe('le catalogue de la collection (paquet partagé)', () => {
  it('rend les séries dans l’ordre de l’album, les vignettes dans l’ordre des cases', () => {
    const data = [
      ...series('s-b', 2, { series_name: 'Bêta', series_position: 20 }).reverse(),
      ...series('s-a', 3, { series_name: 'Alpha', series_position: 20 }),
      ...series('s-z', 1, { series_name: 'Zêta', series_position: 5 }),
    ];
    const parsed = parseCollectionCatalogue(data);
    assert.deepEqual(
      parsed.map((s) => s.name),
      ['Zêta', 'Alpha', 'Bêta'],
    );
    assert.deepEqual(
      parsed[2]?.vignettes.map((v) => v.number),
      [1, 2],
    );
    assert.equal(parsed[1]?.size, 3);
    assert.equal(parsed[1]?.tint, 'sakura');
  });

  it('ne fait jamais tomber l’écran sur ce que le réseau rend de travers', () => {
    assert.deepEqual(parseCollectionCatalogue(null), []);
    assert.deepEqual(parseCollectionCatalogue({ rows: [] }), []);
    assert.deepEqual(parseCollectionCatalogue([null, 3, 'x', {}]), []);
  });

  it('saute une série entière dont une case ne se lit pas : sa boîte serait fausse', () => {
    const ok = series('s-ok', 2);
    const unknownRarity = series('s-r', 2).map((r, i) =>
      i === 1 ? { ...r, rarity: 'mythique' as never } : r,
    );
    const unknownContent = series('s-c', 2).map((r, i) =>
      i === 0 ? { ...r, content: 'video' as never } : r,
    );
    const missingCase = series('s-m', 3).slice(0, 2);
    const duplicateCase = [
      ...series('s-d', 2),
      row({ series_id: 's-d', series_size: 2, number: 2, vignette_id: 'autre' }),
    ];
    const outOfBox = series('s-o', 2).map((r, i) => (i === 1 ? { ...r, number: 3 } : r));
    const parsed = parseCollectionCatalogue([
      ...ok,
      ...unknownRarity,
      ...unknownContent,
      ...missingCase,
      ...duplicateCase,
      ...outOfBox,
    ]);
    assert.deepEqual(
      parsed.map((s) => s.id),
      ['s-ok'],
    );
  });

  it('saute une série au type inconnu ou sans nom, et une taille hors de 1 à 9', () => {
    const parsed = parseCollectionCatalogue([
      ...series('s-k', 1, { series_kind: 'saison' as never }),
      ...series('s-n', 1, { series_name: '  ' }),
      ...series('s-0', 1, { series_size: 0 }),
      ...series('s-10', 1, { series_size: SERIES_SIZE_MAX + 1 }),
      ...series('s-ok', 1),
    ]);
    assert.deepEqual(
      parsed.map((s) => s.id),
      ['s-ok'],
    );
  });

  it('prend le jaune pour une teinte inconnue, « content » pour une Popy inconnue', () => {
    const [s] = parseCollectionCatalogue(
      series('s', 2, { series_tint: 'fuchsia' as never, tint: 'fuchsia' as never }).map((r, i) =>
        i === 0 ? { ...r, popy: 'fâchée' as never } : { ...r, content: 'cutout', popy: null },
      ),
    );
    assert.equal(s?.tint, 'yolk');
    assert.equal(s?.vignettes[0]?.tint, 'yolk');
    assert.equal(s?.vignettes[0]?.popy, 'content');
    assert.equal(s?.vignettes[1]?.popy, null);
  });

  it('garde une série retirée, marquée comme telle', () => {
    const [s] = parseCollectionCatalogue(series('s', 1, { series_retired: true }));
    assert.equal(s?.retired, true);
  });

  it('a une disposition pour chaque taille de 1 à 9, et ses rangées tombent juste', () => {
    for (let n = 1; n <= SERIES_SIZE_MAX; n += 1) {
      const rows = boxRows(n);
      assert.equal(
        rows.reduce((sum, [count]) => sum + count, 0),
        n,
        `boîte de ${n}`,
      );
      for (const [count, width] of rows) assert.ok(count * width <= 6, `rangée de ${count}`);
    }
    assert.deepEqual(boxRows(0), []);
    assert.deepEqual(boxRows(10), []);
    assert.equal(Object.keys(BOX_ROWS).length, SERIES_SIZE_MAX);
  });

  it('demande à l’optimiseur une largeur qu’il accepte, la plus petite qui couvre', () => {
    const raw = 'https://supabase.bento-pop.com/storage/v1/object/public/vignettes/a b.png';
    assert.equal(
      optimizedImageUrl('https://bento-pop.com/', raw, 300),
      `https://bento-pop.com/_next/image?url=${encodeURIComponent(raw)}&w=384&q=75`,
    );
    assert.match(optimizedImageUrl('https://bento-pop.com', raw, 384), /&w=384&/);
    assert.match(optimizedImageUrl('https://bento-pop.com', raw, 384.2), /&w=640&/);
    assert.match(optimizedImageUrl('https://bento-pop.com', raw, 99_999), /&w=3840&/);
    assert.match(optimizedImageUrl('https://bento-pop.com', raw, Number.NaN), /&w=640&/);
    assert.ok(OPTIMIZER_WIDTHS.includes(828));
  });

  it('dit les compteurs comme le design, zéro et un au singulier', () => {
    assert.equal(collectionCountLabel(23, 42), '23 vignettes sur 42');
    assert.equal(collectionCountLabel(1, 9), '1 vignette sur 9');
    assert.equal(collectionCountLabel(0, 9), '0 vignette sur 9');
    assert.equal(boxProgressLabel(7, 9), '7/9');
    assert.equal(boxAccessibilityLabel('Les Popys', 7, 9), 'Les Popys, 7 vignettes sur 9');
  });

  it('nomme chaque rareté, dans l’ordre', () => {
    assert.deepEqual(
      VIGNETTE_RARITIES.map((r) => RARITY_LABELS[r]),
      ['Courante', 'Rare', 'Brillante', 'Légendaire'],
    );
  });

  it('dit au lecteur d’écran tout ce que la case imprime', () => {
    const v = { name: 'Popy intello', number: 6, rarity: 'rare' as const };
    const s = { name: 'Les Popys', size: 9 };
    assert.equal(
      vignetteAccessibilityLabel(v, s, { copies: 0, isNew: true }),
      'Popy intello, Les Popys, 6 sur 9, rare, pas encore obtenue',
    );
    assert.equal(
      vignetteAccessibilityLabel(v, s, { copies: 1 }),
      'Popy intello, Les Popys, 6 sur 9, rare',
    );
    assert.equal(
      vignetteAccessibilityLabel(v, s, { copies: 3, isNew: true }),
      'Popy intello, Les Popys, 6 sur 9, rare, 3 exemplaires, nouvelle',
    );
  });

  it('ajoute la provenance d’une case vide et le numéro d’une légendaire (43, lot 4)', () => {
    const s = { name: 'Les Popys', size: 9 };
    const empty = { name: 'Popy Ninja', number: 9, rarity: 'rare' as const };
    assert.equal(
      vignetteAccessibilityLabel({ ...empty, provenance: 'Gagnée en terminant un défi' }, s, {
        copies: 0,
      }),
      'Popy Ninja, Les Popys, 9 sur 9, rare, pas encore obtenue, Gagnée en terminant un défi',
    );
    const crown = { name: 'Popy couronné', number: 5, rarity: 'legendary' as const };
    assert.equal(
      vignetteAccessibilityLabel({ ...crown, provenance: 'ignorée une fois obtenue' }, s, {
        copies: 1,
        serial: { number: 37, total: 200 },
      }),
      'Popy couronné, Les Popys, 5 sur 9, légendaire, exemplaire 37 sur 200',
    );
  });

  it('écrit la ligne de la réplique comme le back-office (43, lot 4)', () => {
    assert.equal(vignetteQuoteMeta('Ép. 138', '2026-12-17'), 'Ép. 138 · 17 déc. 2026');
    assert.equal(vignetteQuoteMeta(null, '2027-02-01'), '1 févr. 2027');
    assert.equal(vignetteQuoteMeta('Ép. 12', null), 'Ép. 12');
    assert.equal(vignetteQuoteMeta(null, 'pas une date'), null);
    assert.equal(vignetteQuoteMeta(null, null), null);
    const months = Array.from({ length: 12 }, (_, i) =>
      vignetteQuoteMeta(null, `2026-${String(i + 1).padStart(2, '0')}-03`),
    );
    const intl = new Intl.DateTimeFormat('fr-FR', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    assert.deepEqual(
      months,
      Array.from({ length: 12 }, (_, i) => intl.format(new Date(Date.UTC(2026, i, 3)))),
    );
  });
});

describe('quand la collection s’allume (D12)', () => {
  it('à partir de la 2.5.0, version native lisible', () => {
    assert.equal(isCollectionNativeVersion('2.5.0'), true);
    assert.equal(isCollectionNativeVersion('2.5'), true);
    assert.equal(isCollectionNativeVersion('2.10.1'), true);
    assert.equal(isCollectionNativeVersion('3.0.0'), true);
    assert.equal(isCollectionNativeVersion('2.0.0'), false);
    assert.equal(isCollectionNativeVersion('2.4.9'), false);
    assert.equal(isCollectionNativeVersion(' 2.5.0 '), true);
    assert.equal(isCollectionNativeVersion(null), false);
    assert.equal(isCollectionNativeVersion(''), false);
    assert.equal(isCollectionNativeVersion('2.5.0-beta'), false);
  });

  it('interrupteur allumé et bonne version ; l’option du banc lève la version seule', () => {
    assert.equal(
      isCollectionOn({ switchOn: true, nativeVersion: '2.5.0', devOverride: false }),
      true,
    );
    assert.equal(
      isCollectionOn({ switchOn: true, nativeVersion: '2.0.0', devOverride: false }),
      false,
    );
    assert.equal(
      isCollectionOn({ switchOn: true, nativeVersion: '2.0.0', devOverride: true }),
      true,
    );
    assert.equal(
      isCollectionOn({ switchOn: false, nativeVersion: '2.5.0', devOverride: true }),
      false,
    );
  });
});

describe('ce que possède un compte', () => {
  it('relit ses exemplaires ligne à ligne', () => {
    const good = copy('v1');
    const rows = parseMyCollection([
      good,
      { ...good, copy_id: '' },
      { ...good, source: 'vol' },
      { ...good, obtained_at: null },
      { ...good, copy_id: 'c2', seen_at: 42, serial: 1.5 },
      null,
    ]);
    assert.equal(rows.length, 2);
    assert.equal(rows[1]?.seen_at, null);
    assert.equal(rows[1]?.serial, null);
    assert.deepEqual(parseMyCollection('x'), []);
  });

  it('compte les doubles, « Nouvelle » dès qu’un exemplaire n’est pas vu', () => {
    const held = holdingsFromMine([
      copy('v1', { obtained_at: '2026-12-08T12:00:00Z' }),
      copy('v1', { obtained_at: '2026-12-01T12:00:00Z', seen_at: null }),
      copy('v1', { obtained_at: '2026-12-05T12:00:00Z' }),
      copy('v2'),
    ]);
    assert.deepEqual(held.get('v1'), {
      copies: 3,
      isNew: true,
      firstObtainedAt: '2026-12-01T12:00:00Z',
      firstSource: 'gift',
      serial: null,
    });
    assert.equal(held.get('v2')?.isNew, false);
  });

  it('relit la collection d’un autre, jamais « Nouvelle »', () => {
    const rows = parseAccountCollection([
      { vignette_id: 'v1', copies: 2, first_obtained_at: '2026-12-01T00:00:00Z' },
      { vignette_id: 'v2', copies: 0, first_obtained_at: '2026-12-01T00:00:00Z' },
      { vignette_id: 'v3', copies: '2', first_obtained_at: '2026-12-01T00:00:00Z' },
    ]);
    assert.equal(rows.length, 1);
    assert.deepEqual(holdingsFromAccount(rows).get('v1'), {
      copies: 2,
      isNew: false,
      firstObtainedAt: '2026-12-01T00:00:00Z',
      firstSource: null,
      serial: null,
    });
  });
});

describe('l’album', () => {
  const catalogue = parseCollectionCatalogue([
    ...series('s-popys', 3, { series_name: 'Les Popys', series_position: 10 }),
    ...series('s-bande', 2, { series_name: 'La bande', series_position: 20 }),
    ...series('s-old', 1, { series_name: 'Ancienne', series_position: 30, series_retired: true }),
  ]);

  it('donne les cases, « ×3 », « Nouvelle », « 7/9 » et le compte', () => {
    const album = buildAlbum(
      catalogue,
      holdingsFromMine([
        copy('v-s-popys-1', { seen_at: null }),
        copy('v-s-popys-1', { obtained_at: '2', seen_at: null }),
        copy('v-s-popys-1', { obtained_at: '3' }),
        copy('v-s-bande-1'),
        copy('v-s-bande-2'),
        copy('v-s-old-1'),
      ]),
    );
    assert.deepEqual(
      album.boxes.map((b) => [b.series.name, b.progressLabel, b.complete]),
      [
        ['Les Popys', '1/3', false],
        ['La bande', '2/2', true],
        ['Ancienne', '1/1', true],
      ],
    );
    const [first, second] = album.boxes[0]?.cases ?? [];
    assert.equal(first?.badge, '×3');
    assert.equal(first?.isNew, true);
    assert.equal(second?.copies, 0);
    assert.equal(second?.badge, null);
    assert.equal(second?.isNew, false);
    assert.equal(album.boxes[0]?.hasNew, true);
    assert.equal(album.owned, 4);
    assert.equal(album.total, 6);
    assert.equal(album.completeBoxes, 2);
    assert.equal(album.newCount, 1);
    assert.equal(album.countLabel, '4 vignettes sur 6');
    assert.equal(album.boxes[0]?.accessibilityLabel, 'Les Popys, 1 vignette sur 3');
    assert.equal(
      second?.accessibilityLabel,
      'Popy 2, Les Popys, 2 sur 3, courante, pas encore obtenue',
    );
  });

  it('ne montre une série retirée qu’à qui en possède une vignette', () => {
    const album = buildAlbum(catalogue, new Map());
    assert.deepEqual(
      album.boxes.map((b) => b.series.name),
      ['Les Popys', 'La bande'],
    );
    assert.equal(album.countLabel, '0 vignette sur 5');
    assert.equal(album.completeBoxes, 0);
  });

  it('ne pose « ×N » qu’au-delà d’un exemplaire', () => {
    assert.equal(copiesBadge(0), null);
    assert.equal(copiesBadge(1), null);
    assert.equal(copiesBadge(12), '×12');
    assert.equal(NEW_LABEL, 'Nouvelle');
  });
});

describe('l’album gardé sur le téléphone (D21)', () => {
  const raw = { catalogue: series('s', 2), mine: [copy('v-s-1')] };

  it('se relit tel qu’il a été gardé, marqué hors connexion', () => {
    const stored = serializeAlbumCache(raw, '2026-12-08T10:00:00Z');
    const back = parseAlbumCache(stored);
    assert.ok(back);
    assert.equal(back.offline, true);
    assert.equal(back.savedAt, '2026-12-08T10:00:00Z');
    assert.deepEqual(back, { ...albumFromRaw(raw, '2026-12-08T10:00:00Z', false), offline: true });
    assert.equal(buildAlbum(back.catalogue, holdingsFromMine(back.mine)).owned, 1);
  });

  it('rend `null` pour une copie absente, illisible ou d’une autre forme', () => {
    assert.equal(parseAlbumCache(null), null);
    assert.equal(parseAlbumCache('{'), null);
    assert.equal(parseAlbumCache('[]'), null);
    assert.equal(
      parseAlbumCache(JSON.stringify({ v: 2, savedAt: 'x', catalogue: [], mine: [] })),
      null,
    );
    assert.equal(
      parseAlbumCache(JSON.stringify({ v: 1, savedAt: 'x', catalogue: {}, mine: [] })),
      null,
    );
  });

  it('se range par compte', () => {
    assert.equal(albumCacheKey('u1'), 'bento:collection:u1');
    assert.notEqual(albumCacheKey('u1'), albumCacheKey('u2'));
  });
});

describe('les écrans de l’album (lot 5)', () => {
  const catalogue = parseCollectionCatalogue([
    ...series('s-popys', 3, { series_name: 'Les Popys', series_position: 10 }),
    ...series('s-bande', 2, {
      series_name: 'La bande',
      series_position: 20,
      content: 'cutout',
      popy: null,
    }),
  ]);
  const album = buildAlbum(
    catalogue,
    holdingsFromMine([
      copy('v-s-popys-1', { obtained_at: '2026-12-01T10:00:00Z' }),
      copy('v-s-popys-1', { obtained_at: '2026-12-02T10:00:00Z' }),
      copy('v-s-popys-1', { obtained_at: '2026-12-03T10:00:00Z' }),
      copy('v-s-popys-2', { obtained_at: '2026-12-09T10:00:00Z' }),
      copy('v-s-bande-1', { obtained_at: '2026-12-04T10:00:00Z' }),
      copy('v-s-bande-2', { obtained_at: '2026-12-05T10:00:00Z', seen_at: null }),
      copy('v-s-bande-2', { obtained_at: '2026-12-06T10:00:00Z' }),
    ]),
  );
  const [popys, bande] = album.boxes;

  it('compte les doubles et écrit la ligne de la série', () => {
    assert.equal(boxDoubles(popys!), 2);
    assert.equal(boxSummaryLine(popys!), '2 sur 3 · 2 doubles');
    assert.equal(boxSummaryLine(bande!), 'Boîte complète · 2 sur 2 · 1 double');
    const bare = buildAlbum(catalogue, holdingsFromMine([])).boxes[0];
    assert.equal(boxSummaryLine(bare!), '0 sur 3');
  });

  it('écrit la série et le numéro de la fiche', () => {
    assert.equal(seriesNumberLine('Les Popys', 6, 9), 'Les Popys · n° 6 sur 9');
  });

  it('écrit les exemplaires de la fiche', () => {
    assert.equal(copiesLine(1), '1');
    assert.equal(copiesLine(2), '2, dont 1 double');
    assert.equal(copiesLine(3), '3, dont 2 doubles');
  });

  it('écrit la provenance et la date du premier exemplaire', () => {
    const date = (at: string) => (at === 'x' ? null : '9 déc. 2026');
    assert.equal(obtainedLine('gift', '2026-12-09', date), 'Offerte par l’équipe, 9 déc. 2026');
    assert.equal(obtainedLine(null, '2026-12-09', date), '9 déc. 2026');
    assert.equal(obtainedLine('gift', 'x', date), 'Offerte par l’équipe');
    assert.equal(obtainedLine(null, null, date), null);
    assert.equal(popys?.cases[0]?.firstSource, 'gift');
  });

  it('donne les dernières vignettes arrivées, sans les Popys au besoin', () => {
    assert.deepEqual(
      latestVignettes(album).map((v) => v.vignette.id),
      ['v-s-popys-2', 'v-s-bande-2', 'v-s-bande-1', 'v-s-popys-1'],
    );
    assert.deepEqual(
      latestVignettes(album, { withoutPopys: true, limit: 4 }).map((v) => v.vignette.id),
      ['v-s-bande-2', 'v-s-bande-1'],
    );
    assert.equal(latestVignettes(album, { limit: 1 })[0]?.series.name, 'Les Popys');
  });

  it('ferme sous les yeux une boîte complète qui a une nouvelle', () => {
    assert.equal(closesNow(bande!), true);
    assert.equal(closesNow(popys!), false);
    assert.equal(closesNow({ complete: true, hasNew: false }), false);
  });
});
