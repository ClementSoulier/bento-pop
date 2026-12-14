import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  IMAGE_SPECS,
  NAME_PROBE_WIDTH,
  charCount,
  checkScheduleDate,
  dbError,
  effectiveStatus,
  frenchList,
  groupAlbum,
  isReleased,
  moveInOrder,
  moveRow,
  nextPosition,
  previewBoxItems,
  previewVignette,
  provenanceSuggestion,
  publishBlockers,
  quoteMeta,
  rarityLock,
  seriesActions,
  seriesStats,
  shareText,
  toCoreVignette,
  validateSeriesInput,
  validateVignetteInput,
  vignetteInputOf,
  vignetteMissing,
  type AlbumCopy,
  type SeriesInput,
  type SeriesRow,
  type VignetteInput,
  type VignetteRow,
} from './collection';
import { boxGeometry, vignetteHTML } from '@bento-pop/ui/vignette';

const SERIES: SeriesInput = {
  name: 'Les épisodes cultes',
  intro: 'Les moments qui ont fait l’émission.',
  kind: 'episode',
  tint: 'ume',
  coverUrl: '',
};

const VIGNETTE: VignetteInput = {
  name: 'Popy content',
  content: 'popy',
  popy: 'content',
  imageUrl: '',
  quoteText: '',
  quoteEpisode: '',
  quoteDate: '',
  tint: 'yolk',
  rarity: 'common',
  provenance: 'Dans les capsules',
  backText: '',
  isGuest: false,
  guestConsentAt: '',
  guestConsentNote: '',
};

const NOW = new Date('2026-12-08T12:00:00Z');

function seriesRow(over: Partial<SeriesRow> = {}): SeriesRow {
  return {
    id: 's1',
    name: 'Les Popys',
    intro: null,
    kind: 'permanent',
    position: 10,
    status: 'draft',
    publishAt: null,
    coverUrl: null,
    tint: 'sakura',
    updatedAt: '2026-12-08T10:00:00Z',
    inCapsules: false,
    announcedAt: null,
    ...over,
  };
}

function vignetteRow(over: Partial<VignetteRow> = {}): VignetteRow {
  return {
    id: 'v1',
    seriesId: 's1',
    number: 1,
    name: 'Popy content',
    content: 'popy',
    popy: 'content',
    imageUrl: null,
    quoteText: null,
    quoteEpisode: null,
    quoteDate: null,
    tint: 'yolk',
    rarity: 'common',
    provenance: 'Dans les capsules',
    backText: null,
    isGuest: false,
    guestConsentAt: null,
    guestConsentNote: null,
    copies: 0,
    everCopied: false,
    ...over,
  };
}

describe('validateSeriesInput', () => {
  it('accepte une fiche complète, présentation et teinte comprises', () => {
    const res = validateSeriesInput(SERIES);
    assert.ok(res.ok);
    assert.equal(res.value.kind, 'episode');
    assert.equal(res.value.tint, 'ume');
    assert.equal(res.value.coverUrl, null);
  });

  it('resserre les espaces et vide une présentation blanche', () => {
    const res = validateSeriesInput({ ...SERIES, name: '  Les   cultes ', intro: '   ' });
    assert.ok(res.ok);
    assert.equal(res.value.name, 'Les cultes');
    assert.equal(res.value.intro, null);
  });

  it('refuse un nom vide ou trop long, un type ou une teinte inconnus', () => {
    assert.equal(validateSeriesInput({ ...SERIES, name: ' ' }).ok, false);
    assert.equal(validateSeriesInput({ ...SERIES, name: 'x'.repeat(41) }).ok, false);
    assert.equal(validateSeriesInput({ ...SERIES, kind: 'saison' }).ok, false);
    assert.equal(validateSeriesInput({ ...SERIES, tint: 'rouge' }).ok, false);
  });

  it('refuse une illustration qui n’est pas une adresse', () => {
    assert.equal(validateSeriesInput({ ...SERIES, coverUrl: 'boites/a.webp' }).ok, false);
    assert.ok(validateSeriesInput({ ...SERIES, coverUrl: 'https://x.test/a.webp' }).ok);
  });
});

describe('validateVignetteInput', () => {
  it('accepte une Popy et vide les champs des autres contenus', () => {
    const res = validateVignetteInput(
      { ...VIGNETTE, imageUrl: 'https://x.test/a.png', quoteText: 'Reste' },
      'permanent',
    );
    assert.ok(res.ok);
    assert.equal(res.value.popy, 'content');
    assert.equal(res.value.imageUrl, null);
    assert.equal(res.value.quoteText, null);
  });

  it('garde la réplique, son épisode et sa date', () => {
    const res = validateVignetteInput(
      {
        ...VIGNETTE,
        content: 'quote',
        popy: 'content',
        quoteText: 'On ne touche pas au riz.',
        quoteEpisode: 'Ép. 138',
        quoteDate: '2026-12-17',
      },
      'episode',
    );
    assert.ok(res.ok);
    assert.equal(res.value.popy, null);
    assert.equal(res.value.quoteDate, '2026-12-17');
  });

  it('garde l’image d’une photo pleine (lot 4 bis)', () => {
    const res = validateVignetteInput(
      { ...VIGNETTE, content: 'full', imageUrl: 'https://x.test/photos/a.webp' },
      'permanent',
    );
    assert.ok(res.ok);
    assert.equal(res.value.content, 'full');
    assert.equal(res.value.popy, null);
    assert.equal(res.value.imageUrl, 'https://x.test/photos/a.webp');
  });

  it('refuse une date de réplique qui n’en est pas une', () => {
    const res = validateVignetteInput(
      { ...VIGNETTE, content: 'quote', quoteText: 'Oui.', quoteDate: '17/12/2026' },
      'episode',
    );
    assert.equal(res.ok, false);
  });

  it('réserve la légendaire aux séries d’événement', () => {
    assert.equal(validateVignetteInput({ ...VIGNETTE, rarity: 'legendary' }, 'edition').ok, false);
    assert.ok(validateVignetteInput({ ...VIGNETTE, rarity: 'legendary' }, 'event').ok);
  });

  it('vide l’accord quand ce n’est pas un invité', () => {
    const res = validateVignetteInput(
      { ...VIGNETTE, guestConsentAt: '2026-12-01', guestConsentNote: 'Mail du 1er' },
      'permanent',
    );
    assert.ok(res.ok);
    assert.equal(res.value.guestConsentAt, null);
    assert.equal(res.value.guestConsentNote, null);
  });

  it('compte le nom en caractères, comme la base', () => {
    assert.equal(charCount('🍙'.repeat(40)), 40);
    assert.ok(validateVignetteInput({ ...VIGNETTE, name: '🍙'.repeat(40) }, 'permanent').ok);
    assert.equal(
      validateVignetteInput({ ...VIGNETTE, name: '🍙'.repeat(41) }, 'permanent').ok,
      false,
    );
  });
});

describe('vignetteMissing et publishBlockers', () => {
  it('dit ce qui manque à chaque contenu', () => {
    assert.deepEqual(vignetteMissing({ ...vignetteRow(), popy: null }), ['la Popy']);
    assert.deepEqual(vignetteMissing({ ...vignetteRow(), content: 'cutout' }), ['l’image']);
    assert.deepEqual(vignetteMissing({ ...vignetteRow(), content: 'full' }), ['l’image']);
    assert.deepEqual(vignetteMissing({ ...vignetteRow(), content: 'quote' }), ['la réplique']);
    assert.deepEqual(
      vignetteMissing({ ...vignetteRow(), isGuest: true, guestConsentAt: '2026-12-01' }),
      ['l’accord écrit de l’invité'],
    );
  });

  it('refuse une série vide, des cases qui ne se suivent pas, une case incomplète', () => {
    assert.deepEqual(publishBlockers([]), ['Ajoute au moins une vignette.']);
    assert.deepEqual(publishBlockers([vignetteRow({ number: 2 })]), [
      'Les cases se suivent, de 1 à 1.',
    ]);
    assert.deepEqual(publishBlockers([vignetteRow(), vignetteRow({ number: 2, popy: null })]), [
      'Case 2, « Popy content » : il manque la Popy.',
    ]);
    assert.deepEqual(publishBlockers([vignetteRow()]), []);
  });

  it('écrit une liste à la française', () => {
    assert.equal(frenchList(['a']), 'a');
    assert.equal(frenchList(['a', 'b', 'c']), 'a, b et c');
  });
});

describe('le statut et les gestes', () => {
  const scheduled = { status: 'scheduled' as const, publishAt: '2026-12-08T11:00:00Z' };

  it('une programmée dont l’heure est passée est sortie (D7)', () => {
    assert.equal(effectiveStatus(scheduled, NOW), 'published');
    assert.equal(
      effectiveStatus({ ...scheduled, publishAt: '2026-12-09T11:00:00Z' }, NOW),
      'scheduled',
    );
    assert.ok(isReleased(scheduled, NOW));
    assert.ok(isReleased({ status: 'retired', publishAt: null }, NOW));
    assert.equal(isReleased({ status: 'draft', publishAt: null }, NOW), false);
  });

  it('propose les gestes du statut, et le brouillon tant que personne n’en a', () => {
    assert.deepEqual(seriesActions({ status: 'draft', publishAt: null }, 0, NOW), [
      'publish',
      'schedule',
    ]);
    assert.deepEqual(seriesActions({ status: 'published', publishAt: null }, 0, NOW), [
      'retire',
      'draft',
    ]);
    assert.deepEqual(seriesActions({ status: 'published', publishAt: null }, 3, NOW), ['retire']);
    assert.deepEqual(seriesActions({ status: 'retired', publishAt: null }, 3, NOW), ['republish']);
    assert.deepEqual(seriesActions(scheduled, 0, NOW), ['retire', 'draft']);
  });

  it('refuse une heure de sortie passée', () => {
    assert.equal(checkScheduleDate('2026-12-08T11:00:00Z', NOW).ok, false);
    assert.equal(checkScheduleDate('pas une date', NOW).ok, false);
    const ok = checkScheduleDate('2026-12-09T17:00:00Z', NOW);
    assert.ok(ok.ok);
    assert.equal(ok.value, '2026-12-09T17:00:00.000Z');
  });
});

describe('l’ordre', () => {
  it('range une série neuve après la dernière', () => {
    assert.equal(nextPosition([]), 10);
    assert.equal(nextPosition([{ position: 10 }, { position: 35 }]), 45);
  });

  it('monte une ligne d’un cran et ne rend que celles qui bougent', () => {
    const rows = [
      { id: 'a', position: 10 },
      { id: 'b', position: 20 },
      { id: 'c', position: 30 },
    ];
    assert.deepEqual(moveRow(rows, 'c', 'up'), [
      { id: 'c', position: 20 },
      { id: 'b', position: 30 },
    ]);
    assert.deepEqual(moveRow(rows, 'a', 'up'), []);
  });

  it('déplace un élément sans toucher à l’original', () => {
    const order = ['a', 'b', 'c'];
    assert.deepEqual(moveInOrder(order, 2, 0), ['c', 'a', 'b']);
    assert.deepEqual(order, ['a', 'b', 'c']);
    assert.deepEqual(moveInOrder(order, 0, 5), ['a', 'b', 'c']);
  });
});

describe('les chiffres', () => {
  it('compte les exemplaires et les boîtes complètes', () => {
    const stats = seriesStats(
      ['v1', 'v2'],
      [
        { vignetteId: 'v1', userId: 'u1' },
        { vignetteId: 'v2', userId: 'u1' },
        { vignetteId: 'v1', userId: 'u1' },
        { vignetteId: 'v1', userId: 'u2' },
        { vignetteId: 'autre', userId: 'u3' },
      ],
    );
    assert.deepEqual(stats, { copies: 4, collectors: 2, completedBy: 1 });
  });

  it('écrit une part sans diviser par zéro', () => {
    // Une espace insécable avant « % », comme en typographie française.
    assert.equal(shareText(3, 6), '3 sur 6 (50\u00a0%)');
    assert.equal(shareText(0, 0), '0');
  });
});

describe('les mots de la base', () => {
  it('traduit les refus de clés et retire le nom de la table', () => {
    assert.match(dbError({ code: '23503', message: 'x' }), /ne se supprime pas/);
    assert.match(dbError({ code: '23505', message: 'x' }), /même numéro/);
    assert.equal(
      dbError({ message: 'vignettes : la rareté est figée au premier exemplaire' }),
      'La rareté est figée au premier exemplaire.',
    );
  });

  it('écrit la ligne d’une réplique', () => {
    assert.equal(quoteMeta('Ép. 138', '2026-12-17'), 'Ép. 138 · 17 déc. 2026');
    assert.equal(quoteMeta(null, null), null);
  });
});

describe('la fiche d’une vignette', () => {
  it('propose la provenance d’après le type de série', () => {
    assert.equal(provenanceSuggestion('permanent').value, 'Dans les capsules');
    assert.equal(provenanceSuggestion('episode').value, null);
    assert.match(provenanceSuggestion('episode').example, /épisode/);
  });

  it('remplit une case neuve et retrouve une case enregistrée', () => {
    const fresh = vignetteInputOf(null, 'edition');
    assert.equal(fresh.provenance, '');
    assert.equal(fresh.content, 'popy');
    const row = vignetteRow({ backText: 'Au dos.' });
    const res = validateVignetteInput(vignetteInputOf(row, 'permanent'), 'permanent');
    assert.ok(res.ok);
    assert.equal(res.value.backText, 'Au dos.');
    assert.equal(res.value.popy, 'content');
  });

  it('fige la rareté d’une case distribuée, réserve la légendaire', () => {
    const given = { rarity: 'rare' as const, everCopied: true };
    assert.match(rarityLock('common', 'permanent', given) ?? '', /ne change plus/);
    assert.equal(rarityLock('rare', 'permanent', given), null);
    assert.match(rarityLock('legendary', 'permanent', null) ?? '', /événement/);
    assert.equal(rarityLock('legendary', 'event', null), null);
  });

  it('dessine la saisie telle quelle, sans rien refuser', () => {
    const v = previewVignette(
      { ...VIGNETTE, name: '  ', popy: 'inconnue', tint: 'rouge', quoteDate: 'demain' },
      { name: 'Les Popys' },
      3,
      9,
    );
    assert.equal(v.name, 'Nom de la vignette');
    assert.equal(v.mood, null);
    assert.equal(v.tint, 'yolk');
    assert.equal(v.number, 3);
    assert.equal(v.total, 9);
    assert.equal(v.series, 'Les Popys');
  });

  it('souligne la case éditée, et ajoute une case neuve au bout', () => {
    const vignettes = [vignetteRow(), vignetteRow({ id: 'v2', number: 2, name: 'Popy diable' })];
    const current = previewVignette({ ...VIGNETTE, name: 'Neuve' }, { name: 'Les Popys' }, 3, 3);
    const added = previewBoxItems({ name: 'Les Popys' }, vignettes, null, current);
    assert.deepEqual(
      added.map((i) => [i.name, i.number, i.total, !!i.current]),
      [
        ['Popy content', 1, 3, false],
        ['Popy diable', 2, 3, false],
        ['Neuve', 3, 3, true],
      ],
    );
    const edited = previewBoxItems({ name: 'Les Popys' }, vignettes, 'v2', current);
    assert.deepEqual(
      edited.map((i) => [i.name, i.number, i.total, !!i.current]),
      [
        ['Popy content', 1, 2, false],
        ['Neuve', 2, 2, true],
      ],
    );
  });

  it('mesure le nom à la plus petite vignette M de l’app (D9)', () => {
    // Une case de trois sixièmes dans la boîte d'un iPhone SE, 343 points.
    assert.equal(Math.floor(boxGeometry(343).span[3]), NAME_PROBE_WIDTH);
  });

  it('parle comme le dessin du design', () => {
    const v = toCoreVignette(
      vignetteRow({ content: 'cutout', imageUrl: 'https://x.test/a.png', rarity: 'shiny' }),
      { name: 'La bande', size: 6 },
    );
    assert.equal(v.kind, 'photo');
    assert.equal(v.src, 'https://x.test/a.png');
    assert.equal(v.rarity, 'brillante');
  });

  it('remplit la fenêtre d’une photo pleine, un paysage sans elle (lot 4 bis)', () => {
    const row = vignetteRow({ content: 'full', imageUrl: 'https://x.test/photos/a.webp' });
    const v = toCoreVignette(row, { name: 'Le plateau', size: 6 });
    assert.equal(v.kind, 'full');
    const popySrc = (mood: string) => `/popy/${mood}.png`;
    assert.match(
      vignetteHTML(v, { popySrc }),
      /mbp-vg__full"><img src="https:\/\/x\.test\/photos\/a\.webp"/,
    );
    assert.match(vignetteHTML(v, { popySrc, empty: true }), /mbp-vg__scene/);
    assert.match(vignetteHTML({ ...v, src: null }, { popySrc }), /mbp-vg__scene/);
    // La fenêtre de la petite vignette, presque 5:7 ; la grande en rogne un huitième en haut et en bas.
    assert.equal(IMAGE_SPECS.full.aspect, 5 / 7);
    assert.equal(IMAGE_SPECS.full.transparent, false);
  });

  it('range toutes les images en WebP, la détourée avec sa transparence', () => {
    assert.deepEqual(
      Object.values(IMAGE_SPECS).map((spec) => spec.format),
      ['webp', 'webp', 'webp'],
    );
    assert.equal(IMAGE_SPECS.cutout.transparent, true);
  });
});

describe('groupAlbum', () => {
  const copy = (over: Partial<AlbumCopy> & { vignette?: VignetteRow }): AlbumCopy => ({
    id: 'c1',
    source: 'gift',
    obtainedAt: '2026-12-08T10:00:00Z',
    seenAt: null,
    revokedAt: null,
    serial: null,
    vignette: vignetteRow(),
    series: seriesRow(),
    seriesSize: 2,
    ...over,
  });

  it('range par boîte, compte les cases vivantes et la boîte complète', () => {
    const other = seriesRow({ id: 's0', name: 'La bande', position: 5 });
    const boxes = groupAlbum([
      copy({ id: 'c1' }),
      copy({ id: 'c2', vignette: vignetteRow({ id: 'v2', number: 2 }) }),
      copy({ id: 'c3', revokedAt: '2026-12-08T11:00:00Z' }),
      copy({
        id: 'c4',
        series: other,
        seriesSize: 3,
        vignette: vignetteRow({ id: 'w1', seriesId: 's0' }),
      }),
    ]);
    assert.deepEqual(
      boxes.map((b) => [b.series.name, b.owned, b.size, b.complete]),
      [
        ['La bande', 1, 3, false],
        ['Les Popys', 2, 2, true],
      ],
    );
    assert.deepEqual(
      boxes[1]?.copies.map((c) => c.id),
      ['c1', 'c2', 'c3'],
    );
  });

  it('une boîte dont la seule case est retirée n’est plus complète', () => {
    const boxes = groupAlbum([copy({ seriesSize: 1, revokedAt: '2026-12-08T11:00:00Z' })]);
    assert.equal(boxes[0]?.owned, 0);
    assert.equal(boxes[0]?.complete, false);
  });
});
