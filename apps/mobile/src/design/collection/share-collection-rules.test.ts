import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gasoekTextWidth } from '@bento-pop/supabase-mobile/gasoek';
import { boxHeight, boxLayout } from './box-geometry';
import {
  SHARE_COLLECTION,
  SHARE_COLLECTION_WIDTH,
  SHARE_FRAME,
  shareBoxSub,
  shareBoxWidth,
  shareTitleType,
  shareVignetteSub,
  shareVignetteWidth,
} from './share-collection-rules';
import { vignetteHeight } from './vignette-geometry';

/**
 * La place de l'image entre la tête et les titres, titre et sous-titre sur
 * `titleLines` et `subLines` lignes : ce que mesure la carte.
 */
function room(titleLines: number, subLines: number): number {
  const { inset, height } = SHARE_FRAME;
  const { gap, logo, sticker, title, titlesGap, sub } = SHARE_COLLECTION;
  const inner = height - inset.top - inset.bottom;
  const head = Math.max(logo, sticker.height);
  const titles = titleLines * title.lineHeight + titlesGap + subLines * sub.lineHeight;
  return inner - head - titles - 104 - 3 * gap;
}

describe('image partagée de la collection (v13)', () => {
  it('écrit le sous-titre d’une vignette et d’une boîte comme le dossier', () => {
    assert.equal(
      shareVignetteSub('Les Popys', 'rare', '@theo.pixel'),
      'Les Popys · Rare · dans la collection de @theo.pixel',
    );
    assert.equal(shareBoxSub(5, '@theo.pixel'), '5 sur 5 · dans la collection de @theo.pixel');
  });

  it('garde le titre du dossier quand il tient sur une ligne', () => {
    const type = shareTitleType('Popy diable');
    assert.equal(type.fontSize, SHARE_COLLECTION.title.fontSize);
    assert.equal(type.lines, 1);
  });

  it('passe un titre long sur deux lignes sans rapetisser', () => {
    const type = shareTitleType('Les répliques de légende');
    assert.equal(type.fontSize, SHARE_COLLECTION.title.fontSize);
    assert.equal(type.lines, 2);
  });

  it('rapetisse un nom de 40 caractères pour qu’il tienne sur deux lignes', () => {
    const name = 'Le Popy qui ne dort jamais avant minuit';
    assert.ok(name.length <= 40);
    const type = shareTitleType(name);
    assert.ok(type.fontSize < SHARE_COLLECTION.title.fontSize);
    assert.ok(type.lines <= 2);
    assert.ok(type.lineHeight < SHARE_COLLECTION.title.lineHeight);
  });

  it('rapetisse un mot seul trop large pour la ligne', () => {
    const type = shareTitleType('WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW');
    const word = 'WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW';
    assert.ok(gasoekTextWidth(word, type.fontSize, type.letterSpacing) <= SHARE_COLLECTION_WIDTH);
  });

  it('pose la vignette à 560 quand les titres tiennent sur une ligne chacun', () => {
    assert.equal(shareVignetteWidth(room(1, 1)), SHARE_COLLECTION.vignette.width);
  });

  it('fait tenir la vignette quand titre et sous-titre prennent deux lignes', () => {
    const space = room(2, 2);
    const width = shareVignetteWidth(space);
    assert.ok(width <= SHARE_COLLECTION.vignette.width);
    const t = (3 * Math.PI) / 180;
    const tall = vignetteHeight(width) * Math.cos(t) + width * Math.sin(t);
    assert.ok(tall + SHARE_COLLECTION.vignette.shadow <= space);
  });

  it('pose la boîte de cinq à 900, comme le dossier', () => {
    assert.equal(shareBoxWidth(5, room(1, 1)), SHARE_COLLECTION.box.width);
  });

  it('rapetisse une boîte de neuf ou de quatre pour qu’elle tienne, ombre comprise', () => {
    for (const size of [4, 9]) {
      for (const [t, s] of [
        [1, 1],
        [2, 2],
      ] as const) {
        const space = room(t, s);
        const width = shareBoxWidth(size, space);
        assert.ok(width < SHARE_COLLECTION.box.width, `boîte de ${size}`);
        const tall = boxHeight(width, size, false, SHARE_COLLECTION.box.border);
        assert.ok(tall + SHARE_COLLECTION.box.shadow <= space, `boîte de ${size}`);
        // Au point près : un point de plus déborderait.
        const over = boxHeight(width + 1, size, false, SHARE_COLLECTION.box.border);
        assert.ok(over + SHARE_COLLECTION.box.shadow > space, `boîte de ${size}`);
      }
    }
  });

  it('compte le trait épaissi dans le dedans de la boîte', () => {
    const thin = boxLayout(900, 5);
    const thick = boxLayout(900, 5, false, SHARE_COLLECTION.box.border);
    assert.equal(thin.inner - thick.inner, 2 * (SHARE_COLLECTION.box.border - thin.border));
  });
});
