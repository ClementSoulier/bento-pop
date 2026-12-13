import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { ACHIEVEMENT_TINTS, VIGNETTE_RARITIES } from '@bento-pop/supabase-mobile/bento';
import { palette } from '../tokens';
import {
  CUTOUT_OUTLINE,
  EMPTY_PROVENANCE,
  GLINT,
  RARITY_COLORS,
  RARITY_PICTOS,
  SCENE,
  VG,
  glintSchedule,
  hasGlint,
  hasRing,
  rarityLabel,
  ringColor,
  sceneHills,
  tintTones,
  vignetteHeight,
  vignetteLine,
  vignetteNumberLine,
  vignetteSerialLine,
  vignetteSeriesLine,
  vignetteUnit,
} from './vignette-geometry';

const CORE = resolve(
  __dirname,
  '../../../../../docs/design-2-5/design-system/code-source/2-5/src/collection/core.js',
);

describe('le cadre de la vignette (43, lot 4)', () => {
  it('garde les proportions de la carte, 63 × 88', () => {
    assert.equal(vignetteUnit(189), 3);
    assert.equal(vignetteHeight(189), 264);
    assert.equal(vignetteHeight(63), 88);
  });

  it('ne trace jamais un trait sous un point', () => {
    assert.equal(vignetteLine(3), 2.0100000000000002);
    assert.equal(vignetteLine(1), 1);
  });

  it('laisse à l’étiquette de la taille M ce que la fenêtre ne prend pas', () => {
    const u = 3;
    const inner = vignetteHeight(189) - 2 * vignetteLine(u) - 2 * VG.padding.m * u;
    const label = inner - VG.art.height * u - VG.gap.m * u;
    assert.ok(label > 60 && label < 61, `étiquette de ${label}`);
  });

  it('reprend au caractère près les pictogrammes du noyau du design', () => {
    const core = readFileSync(CORE, 'utf8');
    const names = {
      common: 'circle',
      rare: 'diamond',
      shiny: 'sparkle',
      legendary: 'crown-simple',
    };
    for (const rarity of VIGNETTE_RARITIES) {
      const line = core.split('\n').find((l) => l.includes(`"${names[rarity]}/fill"`));
      const path = line && /d=\\"([^\\]+)\\"/.exec(line)?.[1];
      assert.equal(RARITY_PICTOS[rarity], path, rarity);
    }
  });

  it('nomme et colore chaque rareté, l’anneau d’or à la légendaire seule', () => {
    assert.deepEqual(VIGNETTE_RARITIES.map(rarityLabel), [
      'Courante',
      'Rare',
      'Brillante',
      'Légendaire',
    ]);
    assert.deepEqual(
      VIGNETTE_RARITIES.map((r) => RARITY_COLORS[r]),
      ['rarity-courante', 'rarity-rare', 'rarity-brillante', 'rarity-legendaire'],
    );
    assert.deepEqual(
      VIGNETTE_RARITIES.map((r) => hasRing(r, false)),
      [false, true, true, true],
    );
    assert.deepEqual(
      VIGNETTE_RARITIES.map((r) => hasRing(r, true)),
      [false, false, false, false],
    );
    assert.deepEqual(VIGNETTE_RARITIES.map(ringColor), [
      'vignette-ink',
      'vignette-ink',
      'vignette-ink',
      'rarity-legendaire',
    ]);
    assert.deepEqual(
      VIGNETTE_RARITIES.map((r) => hasGlint(r, false)),
      [false, false, true, false],
    );
    assert.equal(hasGlint('shiny', true), false);
  });

  it('trouve dans la palette la fenêtre et les pois des sept teintes', () => {
    for (const tint of ACHIEVEMENT_TINTS) {
      const { window, deep } = tintTones(tint);
      assert.match(palette[window], /^#[0-9a-f]{6}$/, window);
      assert.match(palette[deep], /^#[0-9a-f]{6}$/, deep);
    }
    assert.deepEqual(tintTones('sakura'), { window: 'sakura-300', deep: 'sakura-700' });
  });

  it('fait durer le cycle du reflet 4,2 s, la traversée entre 52 et 84 %', () => {
    const { wait, cross, rest } = glintSchedule();
    assert.equal(wait + cross + rest, GLINT.cycle);
    assert.deepEqual([wait, cross, rest], [2184, 1344, 672]);
    for (const blade of GLINT.blades) assert.ok(blade.from < blade.to && blade.to <= 1);
  });

  it('borde une photo détourée de blanc puis d’encre, sans rien vers le bas', () => {
    const all = [...CUTOUT_OUTLINE.white, ...CUTOUT_OUTLINE.ink];
    assert.ok(all.every(([, y]) => y <= 0));
    // Le blanc va à 0,9 u, l'encre à 0,9 + 0,5.
    assert.equal(Math.max(...CUTOUT_OUTLINE.white.map(([x]) => Math.abs(x))), 0.9);
    assert.equal(Math.max(...CUTOUT_OUTLINE.ink.map(([x]) => Math.abs(x))), 1.4);
    assert.equal(Math.min(...CUTOUT_OUTLINE.ink.map(([, y]) => y)), -1.4);
    // Symétrique, et sans trou de plus de 0,7 u le long du bord.
    for (const [x, y] of all) assert.ok(all.some(([a, b]) => a === -x && b === y));
    const top = CUTOUT_OUTLINE.ink
      .filter(([, y]) => y === -1.4)
      .map(([x]) => x)
      .sort((a, b) => a - b);
    for (let i = 1; i < top.length; i += 1)
      assert.ok((top[i] ?? 0) - (top[i - 1] ?? 0) <= 0.7 + 1e-9);
  });

  it('dessine le paysage de la photo pleine comme le back-office (lot 4 bis)', () => {
    const core = readFileSync(
      resolve(__dirname, '../../../../../packages/ui/src/vignette/core.ts'),
      'utf8',
    );
    const hills = /const SCENE_HILLS = '([^']+)'/.exec(core)?.[1];
    assert.equal(sceneHills(100, 100), hills);
    assert.equal(sceneHills(10, 20), 'M0,20 L0,15.6 L3.4,10 L5.2,13.2 L7,10.8 L10,16 L10,20 Z');
    // Le soleil au-dessus des collines, dans la fenêtre.
    const { x, y, r } = SCENE.sun;
    assert.ok(y + r < 0.54 && x - r >= 0 && x + r <= 1);
    assert.equal(VG.full.aspect, 5 / 7);
  });

  it('écrit les lignes imprimées comme le noyau du design', () => {
    assert.equal(vignetteSeriesLine('Les Popys', 5, 9), 'Les Popys · 5/9');
    assert.equal(vignetteSeriesLine('Les Popys', null, null), 'Les Popys');
    assert.equal(vignetteNumberLine(5, 9), 'N° 5 sur 9');
    assert.equal(vignetteSerialLine({ number: 37, total: 200 }), 'Exemplaire 37 sur 200');
    assert.equal(EMPTY_PROVENANCE, 'Pas encore obtenue');
  });
});
