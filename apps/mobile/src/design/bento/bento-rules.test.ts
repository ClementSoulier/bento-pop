import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CATEGORY_ORDER, promptFit, wrapWords } from '@bento-pop/supabase-mobile/bento';
import {
  BENTO_ROWS,
  PLATE,
  composePlateScale,
  dotsFadeLine,
  emptyBentoLabel,
  emptyTileContent,
  illustrationScale,
  plateMinHeight,
  plateRows,
  tagQuestionFit,
  tagType,
  tileAccessibilityLabel,
  tileInitial,
  tileMeasures,
  tileMinHeights,
  tilePrompt,
  tilePromptType,
  tileTextFit,
  tileTitleNudge,
  tileTitleSize,
  tileWidth,
  unbreakableChunks,
  type BentoDensity,
  type TileSize,
} from './bento-rules';
import { tileTitleWidth } from './tile-metrics';

/** Le bento vide du design (chantier 31, D3), aux mesures de `bundle.css`. */
describe('le bento vide', () => {
  it('range les six catégories dans l’ordre de la boîte : une, deux, trois', () => {
    assert.deepEqual(
      BENTO_ROWS.flat().map((tile) => tile.category),
      [...CATEGORY_ORDER],
    );
    assert.deepEqual(
      BENTO_ROWS.map((row) => row.map((tile) => tile.size).join()),
      ['xl', 'l,l', 's,s,s'],
    );
  });

  it('donne à ses cases les hauteurs de la maquette, plateau de 370 sur 402', () => {
    const heights = tileMinHeights(370);
    assert.equal(heights.xl, 175);
    assert.ok(Math.abs(heights.l - 143.33) < 0.01, `${heights.l}`);
    assert.ok(Math.abs(heights.s - 112.67) < 0.01, `${heights.s}`);
  });

  it('mesure 463 de haut sur 370 de large, comme à l’iPhone 17 Pro', () => {
    assert.ok(Math.abs(plateMinHeight(370) - 463) < 0.01, `${plateMinHeight(370)}`);
  });

  it('mesure 485 de haut en `feed`, la grande case en 16 / 9, comme `t01` (chantier 33)', () => {
    const heights = tileMinHeights(370, 'feed');
    assert.ok(Math.abs(heights.xl - 196.875) < 0.01, `${heights.xl}`);
    assert.ok(Math.abs(heights.l - 143.33) < 0.01, `${heights.l}`);
    assert.ok(Math.abs(heights.s - 112.67) < 0.01, `${heights.s}`);
    assert.ok(
      Math.abs(plateMinHeight(370, 'feed') - 484.875) < 0.01,
      `${plateMinHeight(370, 'feed')}`,
    );
    assert.deepEqual(PLATE.feed, PLATE.compose);
    assert.deepEqual(tileMeasures('s', 'feed'), tileMeasures('s', 'compose'));
  });

  it('rapetisse en illustration quand la place manque, sans passer 0,72', () => {
    assert.equal(illustrationScale(463, 463), 1);
    assert.equal(illustrationScale(600, 463), 1);
    assert.ok(Math.abs(illustrationScale(332, plateMinHeight(343)) - 0.774) < 0.01);
    assert.equal(illustrationScale(100, 463), 0.72);
  });

  it('écrit ses libellés en 14/17, 12/14 dans une petite case', () => {
    assert.deepEqual(tilePromptType('xl', 1), { fontSize: 14, lineHeight: 17 });
    assert.deepEqual(tilePromptType('l', 1), { fontSize: 14, lineHeight: 17 });
    assert.deepEqual(tilePromptType('s', 1), { fontSize: 12, lineHeight: 14 });
  });

  it('arrête ses libellés à 130 %, avec leur hauteur de ligne', () => {
    const small = tilePromptType('s', 3);
    assert.ok(Math.abs(small.fontSize - 15.6) < 0.01, `${small.fontSize}`);
    assert.ok(Math.abs(small.lineHeight - 18.2) < 0.01, `${small.lineHeight}`);
  });

  it('garde « de » avec le mot qui le suit, et ne touche pas aux autres', () => {
    assert.equal(tilePrompt('Créateur de contenu'), 'Créateur de contenu');
    assert.equal(tilePrompt('Film'), 'Film');
  });

  it('se lit d’un seul libellé, les six catégories dans l’ordre', () => {
    assert.equal(
      emptyBentoLabel(),
      'Un bento vide, six cases : film, série, artiste, chanson, créateur de contenu, lieu',
    );
  });
});

/** Le bento plein (chantier 32), aux mesures de `bundle.css`. */
describe('les rangées d’un plateau', () => {
  const total = (count: number, width: number, density?: BentoDensity) => {
    const rows = plateRows(count, width, density);
    const { gap, padding, border } = PLATE[density ?? 'compose'];
    return (
      rows.reduce((sum, row) => sum + row.height, 0) +
      (rows.length - 1) * gap +
      2 * (padding + border)
    );
  };

  it('garde les proportions du dossier à six cases', () => {
    const rows = plateRows(6, 370);
    assert.deepEqual(
      rows.map((row) => `${row.size}×${row.cases}`),
      ['xl×1', 'l×2', 's×3'],
    );
    const heights = tileMinHeights(370);
    assert.deepEqual(
      rows.map((row) => row.height),
      [heights.xl, heights.l, heights.s],
    );
  });

  it('prend les dispositions de Rob de 2 à 5 cases (D6)', () => {
    const shape = (count: number) =>
      plateRows(count, 370)
        .map((row) => `${row.size}×${row.cases}`)
        .join();
    assert.equal(shape(2), 'xl×1,xl×1');
    assert.equal(shape(3), 'xl×1,l×2');
    assert.equal(shape(4), 'xl×1,l×2,xl×1');
    assert.equal(shape(5), 'xl×1,l×2,l×2');
  });

  it('garde la même hauteur de plateau, de 2 à 6 cases (D6)', () => {
    for (const width of [343, 370, 380]) {
      for (const count of [2, 3, 4, 5, 6]) {
        assert.ok(
          Math.abs(total(count, width) - plateMinHeight(width)) < 0.01,
          `${count} cases, ${width} : ${total(count, width)} contre ${plateMinHeight(width)}`,
        );
      }
    }
  });

  it('rend de la hauteur à ce qui l’entoure, sans toucher à sa largeur (D8)', () => {
    const full = plateRows(6, 343);
    const reduced = plateRows(6, 343, 'compose', 0.85);
    full.forEach((row, index) => {
      assert.ok(Math.abs((reduced[index]?.height ?? 0) - row.height * 0.85) < 0.001);
    });
  });

  it('ne rend rien pour un nombre de cases hors des dispositions', () => {
    assert.deepEqual(plateRows(7, 370), []);
    assert.deepEqual(plateRows(1, 370), []);
  });

  it('compte l’image partagée aux mesures de `.mbp-plate--share`', () => {
    const inner = 960 - 2 * (5 + 14);
    const heights = tileMinHeights(960, 'share');
    assert.ok(Math.abs(heights.xl - (inner * 10) / 23) < 0.01);
    assert.ok(Math.abs(heights.l - (((inner - 12) / 2) * 5) / 7) < 0.01);
    assert.ok(Math.abs(heights.s - (((inner - 24) / 3) * 17) / 20) < 0.01);
    assert.ok(Math.abs(tileWidth(960, 3, 'share') - (inner - 24) / 3) < 0.01);
  });
});

describe('la hauteur du plateau du composer (D8)', () => {
  const height = (count: number, width: number, scale: number) => {
    const rows = plateRows(count, width, 'compose', scale);
    const { gap, padding, border } = PLATE.compose;
    return (
      rows.reduce((sum, row) => sum + row.height, 0) +
      (rows.length - 1) * gap +
      2 * (padding + border)
    );
  };

  it('ne bouge pas tant que le plateau tient', () => {
    assert.equal(composePlateScale({ room: 600, count: 6, plateWidth: 370 }), 1);
    assert.equal(composePlateScale({ room: plateMinHeight(370), count: 6, plateWidth: 370 }), 1);
  });

  it('rend juste ce qui manque, et le plateau tombe sur la place', () => {
    const scale = composePlateScale({ room: 400, count: 6, plateWidth: 343 });
    assert.ok(scale < 1 && scale > 0.85, `${scale}`);
    assert.ok(Math.abs(height(6, 343, scale) - 400) < 0.01, `${height(6, 343, scale)}`);
  });

  it('s’arrête à 85 % : l’écran défile alors', () => {
    assert.equal(composePlateScale({ room: 100, count: 6, plateWidth: 343 }), 0.85);
  });

  it('compte de 2 à 5 cases comme à six', () => {
    for (const count of [2, 3, 4, 5]) {
      const scale = composePlateScale({ room: 400, count, plateWidth: 343 });
      assert.ok(
        Math.abs(height(count, 343, scale) - 400) < 8,
        `${count} : ${height(count, 343, scale)}`,
      );
    }
  });

  it('ne rend rien pour un nombre de cases hors des dispositions', () => {
    assert.equal(composePlateScale({ room: 100, count: 7, plateWidth: 343 }), 1);
  });
});

describe('la puce', () => {
  it('mesure 22 de haut, 11/14 et ses marges, jusqu’à 130 %', () => {
    assert.equal(tagType(1).height, 22);
    assert.equal(tagType(1).fontSize, 11);
    assert.ok(Math.abs(tagType(3).fontSize - 14.3) < 0.01);
  });

  it('porte une question en deux lignes au plus (D2)', () => {
    for (const question of ['Ton voyage rêvé', 'Ton film doudou', 'Le son de ton été']) {
      const fit = tagQuestionFit({ question, width: 112.67, tile: 's', fontScale: 1 });
      assert.ok(fit.lines.length <= 2, `${question} : ${fit.lines.join(' / ')}`);
      assert.ok(fit.fontSize >= 9, `${question} : ${fit.fontSize}`);
    }
  });

  it('tient toute question que le back-office accepte, sans descendre sous 9', () => {
    const accepted = [
      'Le film qui t’a fait pleurer',
      'Celui qui t’a fait rire',
      'Ton idole d’ado',
      'La série que tu caches',
    ].filter((question) => promptFit(question, 3).fits);
    assert.ok(accepted.length > 0);
    for (const question of accepted) {
      for (const width of [103.3, 112.67, 116]) {
        const fit = tagQuestionFit({ question, width, tile: 's', fontScale: 1 });
        assert.ok(!fit.truncated, `${question} à ${width} : ${fit.lines.join(' / ')}`);
        assert.ok(fit.fontSize >= 9);
      }
    }
  });

  it('laisse la place du sablier à une question en attente', () => {
    const free = tagQuestionFit({
      question: 'La série que tu caches',
      width: 112.67,
      tile: 's',
      fontScale: 1,
    });
    const pending = tagQuestionFit({
      question: 'La série que tu caches',
      width: 112.67,
      tile: 's',
      fontScale: 1,
      pending: true,
    });
    assert.ok(pending.fontSize <= free.fontSize);
  });
});

describe('un titre de case', () => {
  it('se coupe entre les mots et après un trait d’union, jamais dans un idéogramme', () => {
    assert.deepEqual(unbreakableChunks('Le Mont-Saint-Michel'), [
      'Le',
      'Mont-',
      'Saint-',
      'Michel',
    ]);
    assert.deepEqual(unbreakableChunks('Paris 13ème'), ['Paris 13ème']);
    assert.deepEqual(unbreakableChunks('浦沢直樹'), []);
  });

  it('rétrécit juste assez pour que son plus long mot tienne', () => {
    const size = tileTitleSize({
      title: 'HugoDécrypte (média)',
      textWidth: 94.67,
      fontSize: 15,
      letterSpacing: 0.225,
    });
    assert.ok(size < 15 && size >= 11, `${size}`);
    assert.ok(tileTitleWidth('HugoDécrypte', size, 0.225) <= 94.67 + 0.5);
  });

  it('garde sa taille quand tout tient', () => {
    assert.equal(
      tileTitleSize({ title: 'Squeezie', textWidth: 94.67, fontSize: 15, letterSpacing: 0.225 }),
      15,
    );
  });

  it('ne descend pas sous le bento miniature', () => {
    assert.equal(
      tileTitleSize({
        title: 'Anticonstitutionnellement',
        textWidth: 85.7,
        fontSize: 15,
        letterSpacing: 0.225,
      }),
      11,
    );
  });

  it('tombe sur le pixel entier en dessous sur Android', () => {
    const size = tileTitleSize({
      title: 'Megalovania',
      textWidth: 98,
      fontSize: 15,
      letterSpacing: 0.225,
      pixelRatio: 2.625,
    });
    assert.ok(Math.ceil(size * 2.625) / 2.625 <= 15 * (98 / 101.5) + 0.01, `${size}`);
  });

  it('prend sa première lettre pour initiale', () => {
    assert.equal(tileInitial('Ponyo'), 'P');
    assert.equal(tileInitial('[unknown]'), 'U');
    assert.equal(tileInitial('été indien'), 'É');
    assert.equal(tileInitial('2 Broke Girls'), '2');
  });
});

describe('ce qu’une case garde (D7)', () => {
  const room = (
    fit: ReturnType<typeof tileTextFit>,
    tile: TileSize,
    tagHeight = 22,
    tagScale = 1,
  ) => {
    const { padding, tagInset } = tileMeasures(tile);
    return (
      padding +
      fit.titleLines * fit.title.lineHeight +
      (fit.subtitle ? fit.subtitle.lineHeight + fit.subtitle.gap : 0) +
      tagInset +
      tagHeight * tagScale
    );
  };

  it('tient tout, à la lettre de la maquette, dans une grande case', () => {
    const fit = tileTextFit({
      title: 'Inception',
      width: 350,
      height: 175,
      tile: 'xl',
      fontScale: 1,
      hasSubtitle: true,
      hasCredit: true,
    });
    assert.equal(fit.titleLines, 2);
    assert.ok(fit.subtitle);
  });

  it('garde trois lignes et le sous-titre sur une petite case, le crédit parti (`c07`)', () => {
    const fit = tileTextFit({
      title: 'How To Train Your Dragon',
      width: 112.67,
      height: 112.67,
      tile: 's',
      fontScale: 1,
      hasSubtitle: true,
      hasCredit: true,
    });
    assert.equal(fit.titleLines, 3);
    assert.ok(fit.subtitle, 'le sous-titre reste');
    assert.ok(room(fit, 's') <= 112.67, `${room(fit, 's')}`);
  });

  it('n’écrit le crédit que sur l’image partagée, que nulle fiche n’accompagne', () => {
    for (const density of ['compose', 'feed', 'share'] as const) {
      for (const tile of ['xl', 'l', 's'] as const) {
        const { credit } = tileTextFit({
          title: 'Inception',
          width: 400,
          height: 400,
          tile,
          density,
          fontScale: 1,
          hasCredit: true,
        });
        assert.equal(credit !== null, density === 'share', `${density}, ${tile}`);
      }
    }
  });

  it('garde trois lignes à un titre seul', () => {
    const fit = tileTextFit({
      title: 'Le Mont-Saint-Michel',
      width: 112.67,
      height: 112.67,
      tile: 's',
      fontScale: 1,
    });
    assert.equal(fit.titleLines, 3);
  });

  it('efface le sous-titre quand le plateau rapetisse (D8), le titre gardant ses lignes', () => {
    const fit = tileTextFit({
      title: 'How To Train Your Dragon',
      width: 103.3,
      height: 103.3 * 0.85,
      tile: 's',
      fontScale: 1,
      hasSubtitle: true,
      hasCredit: true,
    });
    assert.equal(fit.subtitle, null);
    assert.equal(fit.titleLines, 3);
    assert.ok(room(fit, 's') <= 103.3 * 0.85, `${room(fit, 's')}`);
  });

  it('ne chevauche rien à 130 % sur la plus petite case', () => {
    const fit = tileTextFit({
      title: 'How To Train Your Dragon',
      width: 103.3,
      height: 103.3,
      tile: 's',
      fontScale: 1.3,
      hasSubtitle: true,
      hasCredit: true,
    });
    const tag = tagType(1.3).height;
    assert.ok(room(fit, 's', tag) <= 103.3, `${room(fit, 's', tag)}`);
  });

  it('fait place à une question sur deux lignes (D2)', () => {
    const fit = tileTextFit({
      title: 'How To Train Your Dragon',
      width: 112.67,
      height: 112.67,
      tile: 's',
      fontScale: 1,
      hasSubtitle: true,
      hasCredit: true,
      tagHeight: 36,
    });
    assert.equal(fit.titleLines, 2);
    assert.ok(fit.subtitle, 'le sous-titre reste');
    assert.ok(room(fit, 's', 36) <= 112.67, `${room(fit, 's', 36)}`);
  });

  it('compte la puce agrandie sur l’image partagée', () => {
    const measures = tileMeasures('s', 'share');
    const fit = tileTextFit({
      title: 'How To Train Your Dragon',
      width: tileWidth(960, 3, 'share'),
      height: tileMinHeights(960, 'share').s,
      tile: 's',
      density: 'share',
      fontScale: 1,
      hasSubtitle: true,
      hasCredit: true,
    });
    const used =
      measures.padding +
      fit.titleLines * fit.title.lineHeight +
      (fit.subtitle ? fit.subtitle.lineHeight + fit.subtitle.gap : 0) +
      (fit.credit ? fit.credit.lineHeight + fit.credit.gap : 0) +
      measures.tagInset +
      22 * measures.tagScale;
    assert.ok(used <= tileMinHeights(960, 'share').s, `${used}`);
    assert.ok(fit.titleLines >= 1);
  });
});

/** Un titre qui n'a pas la place de ses lignes sous la puce (15 décembre 2026). */
describe('un titre sous sa puce', () => {
  const MAISON = 'Dans la maison du Père Noël';
  type Given = Parameters<typeof tileTextFit>[0];

  /** La hauteur que prennent la puce, l'écart et le texte, le titre sur toutes ses lignes. */
  const used = (given: Given) => {
    const fit = tileTextFit(given);
    const { padding, tagInset, tagScale } = tileMeasures(given.tile, given.density);
    const tag = (given.tagHeight ?? tagType(given.fontScale).height) * tagScale;
    return (
      tagInset +
      tag +
      fit.titleLines * fit.title.lineHeight +
      (fit.subtitle ? fit.subtitle.lineHeight + fit.subtitle.gap : 0) +
      (fit.credit ? fit.credit.lineHeight + fit.credit.gap : 0) +
      padding
    );
  };
  /** Le titre, coupé entre les mots à sa taille, ne demande pas plus que ses lignes. */
  const isWhole = (given: Given) => {
    const { title, titleLines } = tileTextFit(given);
    const room = given.width - 2 * tileMeasures(given.tile, given.density).padding;
    const widthOf = (line: string) => tileTitleWidth(line, title.fontSize, title.letterSpacing);
    const lines = wrapWords(given.title, room, widthOf);
    return lines.length <= titleLines && lines.every((line) => widthOf(line) <= room);
  };
  const low = (count: number, plate: number, density: BentoDensity = 'feed') => {
    const row = plateRows(count, plate, density)[2]!;
    return {
      width: tileWidth(plate, row.cases, density),
      height: row.height,
      tile: row.size,
      density,
    };
  };

  it('reste entier sans la recouvrir, plus petit, dans la rangée basse de quatre cases', () => {
    for (const plate of [343, 358, 370]) {
      const given = { ...low(4, plate), title: MAISON, fontScale: 1 };
      const { fontSize } = tileTextFit(given).title;
      assert.ok(used(given) <= given.height, `${used(given)} sur ${given.height}`);
      assert.ok(fontSize > 20 && fontSize < 28, `${fontSize}`);
      assert.ok(isWhole(given));
    }
  });

  it('ne prend une ligne de plus que si elle l’agrandit nettement', () => {
    // En 24 sur deux lignes contre 22 sur une, « Noël » passerait seul dessous.
    const wide = tileTextFit({ ...low(4, 370), title: MAISON, fontScale: 1 });
    assert.equal(wide.titleLines, 1);
    const narrow = { ...low(5, 370), fontScale: 1, tagHeight: 36 };
    const game = tileTextFit({ ...narrow, title: 'Two Point Hospital' });
    assert.equal(game.titleLines, 2);
    assert.ok(game.title.fontSize > 18, `${game.title.fontSize}`);
  });

  it('reste entier aussi quand un sous-titre effacé lui laissait une ligne', () => {
    const given = {
      ...low(5, 370),
      title: 'Two Point Hospital',
      fontScale: 1,
      hasSubtitle: true,
      tagHeight: 36,
    };
    assert.equal(tileTextFit(given).subtitle, null);
    assert.ok(isWhole(given));
  });

  it('garde sa taille quand sa ligne tient, et quand il se coupe de toute façon', () => {
    const given = { ...low(5, 370), fontScale: 1, tagHeight: 36 };
    const endless = 'Le jour où la Terre s’arrêta, la version de 1951 vue au ciné avec mon père';
    for (const title of ['Liminalcore', endless]) {
      const fit = tileTextFit({ ...given, title });
      assert.equal(fit.title.fontSize, 20, title);
      assert.equal(fit.titleLines, 1, title);
    }
  });

  it('ne bouge pas quand ses lignes ne prennent que l’écart de deux points', () => {
    // L'édition « cocooning » : il manque un quart de point à ces deux lignes.
    const given = { ...low(5, 370), title: 'Jeux sur le téléphone', fontScale: 1, tagHeight: 36 };
    assert.equal(tileTextFit(given).title.fontSize, 20);
    assert.equal(tileTextFit(given).titleLines, 2);
    const lower = tileTextFit({ ...given, height: given.height - 0.5 });
    assert.ok(lower.title.fontSize < 20, `${lower.title.fontSize}`);
    // Un « É » monterait dans l'écart, jusqu'à la puce.
    const accent = tileTextFit({ ...given, title: 'Écouter la pluie dehors' });
    assert.ok(accent.title.fontSize < 20, `${accent.title.fontSize}`);
  });

  it('ramène à sa ligne un titre sans espace, qui ne se coupe pas', () => {
    const given = { ...low(5, 370), title: '天元突破グレンラガン', fontScale: 1, tagHeight: 36 };
    assert.ok(isWhole(given), `${tileTextFit(given).title.fontSize}`);
  });

  it('garde « : » avec le mot qui précède : iOS n’y coupe pas', () => {
    const given = { ...low(5, 343), fontScale: 1, tagHeight: 36 };
    const fit = tileTextFit({ ...given, title: 'Fullmetal Alchemist : Brotherhood' });
    const room = given.width - 2 * tileMeasures('l', 'feed').padding;
    const widthOf = (line: string) =>
      tileTitleWidth(line, fit.title.fontSize, fit.title.letterSpacing);
    assert.equal(fit.titleLines, 2);
    assert.ok(widthOf('Alchemist : Brotherhood') > room, 'la deuxième ligne ne prend pas tout');
    assert.ok(widthOf('Fullmetal Alchemist :') <= room, `${fit.title.fontSize}`);
  });

  it('tombe sur le pixel entier en dessous sur Android', () => {
    const pixelRatio = 2.625;
    const fit = tileTextFit({
      ...low(4, 370),
      title: MAISON,
      fontScale: 1,
      pixelRatio,
    });
    const pixels = fit.title.fontSize * pixelRatio;
    assert.ok(Math.abs(Math.ceil(pixels) - pixels) < 0.02, `${pixels}`);
  });

  it('se juge à la taille qu’Android dessine, le pixel entier au-dessus', () => {
    // « Resident Evil 4 » tient en 20 sur 150 points, pas en 20,2 (53 pixels).
    const tile = low(5, 370);
    const given = {
      ...tile,
      height: tile.height - 2,
      title: 'Resident Evil 4',
      fontScale: 1,
      tagHeight: 36,
    };
    assert.equal(tileTextFit(given).title.fontSize, 20);
    const drawn = tileTextFit({ ...given, pixelRatio: 2.625 }).title.fontSize * 2.625;
    assert.equal(Math.ceil(drawn), 52);
  });

  it('garde de quoi l’arrondir sur l’image partagée, qui ignore l’écran', () => {
    for (const title of [MAISON, 'Les Piliers de la Terre', 'Smells Like Teen Spirit']) {
      const given = { ...low(4, 960, 'share'), title, fontScale: 1, hasCredit: true };
      const { title: type } = tileTextFit(given);
      const room = given.width - 2 * tileMeasures(given.tile, 'share').padding;
      assert.equal(tileTextFit(given).titleLines, 1);
      assert.ok(tileTitleWidth(title, type.fontSize + 0.5, type.letterSpacing) <= room, title);
    }
  });

  describe('sur l’image partagée, ses accents', () => {
    const share = { fontScale: 1, hasCredit: true, density: 'share' as const };
    /** Du bas de la puce au haut de la première ligne dessinée, « É » à 0,937 em, « E » à 0,69. */
    const gap = (given: Given) => {
      const fit = tileTextFit(given);
      const { padding, tagInset, tagScale } = tileMeasures(given.tile, 'share');
      const { fontSize, lineHeight, letterSpacing } = fit.title;
      const lines = wrapWords(given.title, given.width - 2 * padding, (line) =>
        tileTitleWidth(line, fontSize, letterSpacing),
      );
      const accent = /[\u0300-\u030a]/.test((lines[0] ?? '').normalize('NFD'));
      const below =
        padding +
        Math.min(lines.length, fit.titleLines) * lineHeight +
        (fit.subtitle ? fit.subtitle.lineHeight + fit.subtitle.gap : 0) +
        (fit.credit ? fit.credit.lineHeight + fit.credit.gap : 0);
      // La police : 0,974 em au-dessus de la ligne de base, 0,236 au-dessous. Et iOS
      // pose ce titre 0,06 em plus haut que le web, mesuré au pixel.
      const rise =
        ((accent ? 0.937 : 0.69) - 0.974 + 1.21 / 2 + 0.06) * fontSize -
        lineHeight / 2 -
        tileTitleNudge(given.tile, 'android', fontSize);
      return given.height - below - rise - (tagInset + given.tagHeight! * tagScale);
    };
    const wide = { ...low(4, 960, 'share'), ...share, tagHeight: 22 };
    const narrow = { ...low(5, 960, 'share'), ...share, tagHeight: 36 };

    it('restent sous la puce, dans toutes les cases', () => {
      const titles = ['Norvège', 'Dubaï', 'Marché de Noël', 'Jeux de société', 'L’Accordéoniste'];
      for (const count of [2, 3, 4, 5, 6]) {
        for (const row of plateRows(count, 960, 'share')) {
          for (const tagHeight of [22, 36]) {
            for (const hasSubtitle of [false, true]) {
              for (const title of [...titles, 'Harry Potter à l’école des sorciers', MAISON]) {
                const width = tileWidth(960, row.cases, 'share');
                const tile = { title, width, height: row.height, tile: row.size, tagHeight };
                const free = gap({ ...share, ...tile, hasSubtitle });
                assert.ok(
                  free >= 0,
                  `${title}, ${count} cases, ${row.size}, ${tagHeight} : ${free}`,
                );
              }
            }
          }
        }
      }
    });

    it('lui prennent peu de sa taille, et rien aux autres titres', () => {
      const size = (given: Given) => tileTextFit(given).title.fontSize;
      for (const tile of [wide, narrow]) {
        const ratio = size({ ...tile, title: 'Dubaï' }) / size({ ...tile, title: 'Dubai' });
        assert.ok(ratio < 1 && ratio > 0.8, `${ratio}`);
      }
      // L'accent d'une deuxième ligne est loin de la puce.
      const second = {
        ...wide,
        height: wide.height + 40,
        title: 'Les aventures extraordinaires d’Adèle',
      };
      assert.equal(size(second), size({ ...second, title: second.title.replace('è', 'e') }));
    });

    it('ne changent rien dans l’app, où l’interligne les laisse passer', () => {
      for (const given of [low(4, 370), low(5, 370)]) {
        const size = (title: string) =>
          tileTextFit({ ...given, title, fontScale: 1 }).title.fontSize;
        assert.equal(size('Dubaï'), size('Dubai'));
      }
    });
  });

  it('ne recouvre jamais sa puce, sur tous les plateaux et à toutes les tailles', () => {
    const titles = [MAISON, 'Japon', 'Écouter la pluie', 'Animal Crossing: New Horizons'];
    const plates: [BentoDensity, number, number][] = [['share', 960, 1]];
    for (const plate of [288, 328, 343, 358, 370, 398, 480]) {
      plates.push(['feed', plate, 1], ['compose', plate, 1], ['compose', plate, 0.85]);
    }
    for (const [density, plate, scale] of plates) {
      for (const count of [2, 3, 4, 5, 6]) {
        for (const row of plateRows(count, plate, density, scale)) {
          for (const fontScale of density === 'share' ? [1] : [1, 1.3, 2]) {
            const { lineHeight } = tagType(fontScale);
            for (const tagLines of [1, 2]) {
              for (const hasSubtitle of [true, false]) {
                for (const hasCredit of [true, false]) {
                  for (const title of titles) {
                    const given = {
                      title,
                      width: tileWidth(plate, row.cases, density),
                      height: row.height,
                      tile: row.size,
                      density,
                      fontScale,
                      hasSubtitle,
                      hasCredit,
                      tagHeight: tagLines * lineHeight + 8,
                    };
                    const fit = tileTextFit(given);
                    const height = Math.max(row.height, fit.minHeight);
                    // Sans accent, le haut de la ligne est vide : un demi-point y passe.
                    const spare = title.startsWith('É') ? 0 : 0.5;
                    const where = `${density} ${plate} × ${scale}, ${count} cases, ${row.size}, texte ${fontScale}, puce ${tagLines}, ${title}`;
                    assert.ok(
                      used(given) <= height + spare + 0.01,
                      `${where} : ${used(given)} / ${height}`,
                    );
                    assert.equal(fit.credit !== null, hasCredit && density === 'share', where);
                    // L'image partagée a une hauteur fixe : sa rangée ne grandit pas.
                    if (density === 'share') assert.ok(fit.minHeight <= row.height, where);
                  }
                }
              }
            }
          }
        }
      }
    }
  });

  it('fait grandir la rangée quand la puce agrandie prend sa place', () => {
    const tile = low(5, 328);
    const given = { ...tile, title: 'Japon' };
    const normal = tileTextFit({ ...given, fontScale: 1, tagHeight: 36 });
    assert.ok(normal.minHeight <= tile.height, `${normal.minHeight}`);
    const large = tileTextFit({ ...given, fontScale: 1.3, tagHeight: 44.4 });
    assert.ok(large.minHeight > tile.height, `${large.minHeight}`);
    assert.ok(Math.abs(large.title.fontSize - 19.5) < 0.01, `${large.title.fontSize}`);
  });

  it('ne touche à rien dans le bento classique, à la taille par défaut', () => {
    for (const plate of [343, 358, 370, 398]) {
      for (const [density, scale] of [
        ['feed', 1],
        ['compose', 1],
        ['compose', 0.85],
      ] as const) {
        for (const row of plateRows(6, plate, density, scale)) {
          const fit = tileTextFit({
            title: MAISON,
            width: tileWidth(plate, row.cases, density),
            height: row.height,
            tile: row.size,
            density,
            fontScale: 1,
          });
          assert.equal(fit.title.fontSize, tileMeasures(row.size).title.fontSize);
          assert.ok(fit.titleLines >= 2);
          assert.ok(fit.minHeight <= row.height);
        }
      }
    }
  });
});

describe('une case vide', () => {
  it('garde le « + » et les écarts du dossier à six cases', () => {
    const heights = tileMinHeights(370);
    assert.deepEqual(emptyTileContent({ tile: 'xl', minHeight: heights.xl, fontScale: 1 }), {
      compact: false,
      plus: 36,
      gap: 8,
    });
    assert.deepEqual(emptyTileContent({ tile: 's', minHeight: heights.s, fontScale: 1 }), {
      compact: true,
      plus: 30,
      gap: 8,
    });
  });

  it('prend le « + » d’une petite case sur une rangée basse, large ou non', () => {
    const low = plateRows(4, 370)[2];
    assert.equal(low?.size, 'xl');
    const content = emptyTileContent({
      tile: 'xl',
      minHeight: low?.height,
      question: true,
      fontScale: 1,
    });
    assert.equal(content.compact, true);
    assert.equal(content.plus, 30);
  });

  it('tient sans grandir sur toutes les rangées, à l’iPhone SE compris (D6)', () => {
    for (const width of [343, 370, 380]) {
      for (const count of [2, 3, 4, 5, 6]) {
        for (const row of plateRows(count, width)) {
          const { plus, gap, compact } = emptyTileContent({
            tile: row.size,
            minHeight: row.height,
            question: true,
            fontScale: 1,
          });
          const prompt = tilePromptType(compact ? 's' : row.size, 1).lineHeight;
          const needed = 24 + plus + 2 * gap + 14 + prompt;
          assert.ok(
            needed <= row.height + 0.01,
            `${count} cases, ${width} : ${needed} > ${row.height}`,
          );
        }
      }
    }
  });

  it('ne serre pas ses écarts sous 2 points, le plateau grandit alors', () => {
    const { gap } = emptyTileContent({ tile: 's', minHeight: 60, question: true, fontScale: 1 });
    assert.equal(gap, 2);
  });
});

describe('la place du titre', () => {
  it('descend sur iOS dans une ligne aussi haute que la police, et remonte sur Android dans une moyenne', () => {
    assert.ok(Math.abs(tileTitleNudge('xl', 'ios', 28) - 2.66) < 0.01);
    assert.ok(Math.abs(tileTitleNudge('s', 'ios', 15) - 1.2) < 0.01);
    assert.equal(tileTitleNudge('l', 'ios', 20), 0);
    assert.equal(tileTitleNudge('xl', 'android', 28), 0);
    assert.ok(Math.abs(tileTitleNudge('l', 'android', 20) + 1.5) < 0.01);
  });
});

describe('une case pour le lecteur d’écran', () => {
  it('s’annonce en entier', () => {
    assert.equal(
      tileAccessibilityLabel({ label: 'Film', title: 'Inception', subtitle: '2010' }),
      'Film : Inception, 2010',
    );
    assert.equal(
      tileAccessibilityLabel({ label: 'Lieu', title: 'Le Pont Neuf', pending: true }),
      'Lieu : Le Pont Neuf, en attente de validation',
    );
  });
});

describe('les pois d’une case', () => {
  it('s’estompent depuis le haut à droite, comme le dégradé à 200 degrés', () => {
    const { x1, y1, x2, y2 } = dotsFadeLine(100, 100);
    assert.ok(x1 > x2 && y1 < y2, `${x1},${y1} vers ${x2},${y2}`);
    assert.ok(Math.abs((x1 + x2) / 2 - 50) < 0.001);
    assert.ok(Math.abs((y1 + y2) / 2 - 50) < 0.001);
  });
});
