import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gasoekTextWidth } from '@bento-pop/supabase-mobile/gasoek';
import { PLATE, plateMinHeight, plateRows } from './bento-rules';
import {
  SHARE_CARD,
  SHARE_PLATE_WIDTH,
  SHARE_URL_WIDTH,
  shareHandle,
  shareHandleType,
  shareHeightScale,
  sharePlateRoom,
  shareStickerText,
  shareStickerType,
} from './share-card-rules';
import { tagLabelWidth } from './tile-metrics';

/** Le bas du pied, une fois tout posé, de haut en bas. */
function footBottom(plateHeight: number): number {
  const { inset, gap, head, sticker, handle, foot } = SHARE_CARD;
  return (
    inset.top +
    head.popy +
    gap +
    sticker.height +
    gap +
    handle.marginTop +
    handle.lineHeight +
    gap +
    plateHeight +
    gap +
    foot.icon
  );
}

/** La hauteur d'un plateau de `count` cases, ses rangées rapetissées. */
function plateHeight(count: number, scale: number): number {
  const rows = plateRows(count, SHARE_PLATE_WIDTH, 'share', scale);
  const { gap, border, padding } = PLATE.share;
  return (
    rows.reduce((sum, row) => sum + row.height, 0) +
    (rows.length - 1) * gap +
    2 * (border + padding)
  );
}

describe('les zones sûres de l’image partagée', () => {
  it('pose le plateau à la largeur du dossier, entre les marges de 60', () => {
    assert.equal(SHARE_PLATE_WIDTH, 960);
    assert.equal(SHARE_URL_WIDTH, 828);
  });

  it('garde le pied au-dessus des 300 du bas, au lieu des 1 705 du dossier', () => {
    const limit = SHARE_CARD.height - SHARE_CARD.inset.bottom;
    // Sans rapetisser, le plateau de six pousse le pied sous la limite.
    assert.ok(footBottom(plateMinHeight(SHARE_PLATE_WIDTH, 'share')) > limit);
    const scale = shareHeightScale();
    assert.equal(scale, 0.97);
    for (const count of [2, 3, 4, 5, 6]) {
      const bottom = footBottom(plateHeight(count, scale));
      assert.ok(bottom <= limit, `${count} cases : ${bottom}`);
      assert.ok(bottom > limit - 2, `${count} cases : ${bottom}, la place n'est pas perdue`);
    }
  });

  it('laisse tomber l’ombre du plateau dans son écart, sans toucher le pied', () => {
    assert.ok(PLATE.share.shadow < SHARE_CARD.gap);
    assert.ok(sharePlateRoom() > 1000);
  });
});

describe('l’autocollant', () => {
  it('garde sa phrase et sa taille pour le bento principal', () => {
    assert.equal(shareStickerText(null), 'Mon bento pop culture');
    assert.equal(shareStickerText('  '), 'Mon bento pop culture');
    assert.deepEqual(shareStickerType('Mon bento pop culture'), {
      fontSize: 30,
      letterSpacing: 1.8,
    });
  });

  it('porte le titre de l’édition, sur une ligne même large', () => {
    assert.equal(shareStickerText(' Le duel du samedi '), 'Le duel du samedi');
    const room = SHARE_PLATE_WIDTH - 2 * SHARE_CARD.sticker.paddingH;
    for (const title of [
      'La semaine du film qui pique',
      'Les œuvres qui ont marqué 2026',
      'MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM',
    ]) {
      const type = shareStickerType(title);
      const width = tagLabelWidth(title, type.fontSize, type.letterSpacing);
      assert.ok(width <= room, `${title} : ${width} pour ${room}`);
      assert.ok(type.fontSize <= 30, title);
      // L'approche suit la taille, 0,06 em.
      assert.ok(Math.abs(type.letterSpacing - type.fontSize * 0.06) < 1e-9, title);
    }
  });
});

describe('le pseudo', () => {
  it('s’écrit avec son arobase', () => {
    assert.equal(shareHandle('theo.pixel'), '@theo.pixel');
    assert.equal(shareHandle(' '), '@anonyme');
  });

  /** Les 104 de la maquette, dessinés en Extenda : 89,65 en Gasoek One, à hauteur de capitales égale. */
  it('garde sa taille quand il tient, comme sur la maquette', () => {
    assert.deepEqual(shareHandleType('@theo.pixel'), {
      fontSize: 89.65,
      letterSpacing: 0.9,
      lineHeight: 98.8,
    });
  });

  it('tient sur une ligne à 20 caractères, sans bouger son interligne', () => {
    for (const pseudo of [
      'abcdefghijklmnopqrst',
      'mmmmmmmmmmmmmmmmmmmm',
      'WWWWWWWWWWWWWWWWWWWW',
      'dark_hifus.officiel',
    ]) {
      const handle = shareHandle(pseudo);
      const type = shareHandleType(handle);
      const width = gasoekTextWidth(handle.toUpperCase(), type.fontSize, type.letterSpacing);
      assert.ok(width <= SHARE_PLATE_WIDTH, `${handle} : ${width}`);
      assert.ok(type.fontSize < 104, handle);
      assert.ok(type.fontSize > 35, `${handle} lisible : ${type.fontSize}`);
      assert.equal(type.lineHeight, 98.8);
    }
  });
});
