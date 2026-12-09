import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import {
  BOX,
  BOX_BADGE,
  BOX_LID,
  SHELF,
  boxLayout,
  lidAccessibilityLabel,
  lidMeta,
  shelfCellWidth,
  shelfTitleLineHeight,
} from './box-geometry';
import { textStyle } from '../type';

const DESIGN = resolve(__dirname, '../../../../../docs/design-2-5/design-system/code-source/2-5');
const CORE = resolve(DESIGN, 'src/collection/core.js');
const CSS = resolve(DESIGN, 'css/43-collection.css');

describe('les boîtes de l’album (43, lot 5)', () => {
  it('reprend le plateau du noyau du design, en grand et en petit', () => {
    const core = readFileSync(CORE, 'utf8');
    assert.match(
      core,
      /const border = mini \? 1\.5 : 2, pad = mini \? 5 : 8, gap = mini \? 4 : 6;/,
    );
    assert.deepEqual(
      [BOX.full.border, BOX.full.pad, BOX.full.gap, BOX.mini.border, BOX.mini.pad, BOX.mini.gap],
      [2, 8, 6, 1.5, 5, 4],
    );
  });

  it('pose une boîte de 9 en trois rangées de trois, taille S', () => {
    const layout = boxLayout(370, 9);
    assert.equal(layout.inner, 370 - 4 - 16);
    assert.equal(layout.col, (350 - 30) / 6);
    assert.deepEqual(
      layout.rows.map((row) => row.length),
      [3, 3, 3],
    );
    const first = layout.rows[0]?.[0];
    assert.equal(first?.size, 's');
    assert.equal(first?.width, 2 * layout.col + 6);
    // Trois vignettes et deux gouttières remplissent le dedans.
    assert.equal(3 * (first?.width ?? 0) + 2 * 6, 350);
  });

  it('pose une boîte de 4 en deux rangées de deux, taille M, avec le nom', () => {
    const layout = boxLayout(370, 4);
    assert.deepEqual(
      layout.rows.map((row) => row.map((c) => [c.index, c.size])),
      [
        [
          [0, 'm'],
          [1, 'm'],
        ],
        [
          [2, 'm'],
          [3, 'm'],
        ],
      ],
    );
    assert.equal(layout.rows[0]?.[0]?.width, 3 * layout.col + 2 * 6);
  });

  it('numérote les cases dans l’ordre des rangées, celles de 7 comprises', () => {
    const layout = boxLayout(180, 7, true);
    assert.deepEqual(
      layout.rows.map((row) => row.map((c) => c.index)),
      [
        [0, 1],
        [2, 3, 4],
        [5, 6],
      ],
    );
  });

  it('ne pose rien hors de 1 à 9 cases', () => {
    assert.deepEqual(boxLayout(370, 0).rows, []);
    assert.deepEqual(boxLayout(370, 10).rows, []);
  });

  it('range l’étagère deux par deux, à 14 points d’écart', () => {
    assert.equal(SHELF.columns, 2);
    assert.equal(shelfCellWidth(370), 178);
    assert.equal(shelfCellWidth(1240, 6), (1240 - 70) / 6);
  });

  it('reprend les pastilles et le couvercle du CSS du design', () => {
    const css = readFileSync(CSS, 'utf8');
    assert.match(
      css,
      /\.mbp-vgb__count \{[^}]*right: -6px; top: -8px; min-width: 30px; height: 22px;/,
    );
    assert.match(css, /\.mbp-vgb__new \{[^}]*top: -11px;[^}]*rotate\(-4deg\); height: 20px;/);
    assert.match(css, /\.mbp-vgb__band \{[^}]*height: 64px;/);
    assert.match(css, /\.mbp-vgb--mini \.mbp-vgb__band \{ height: 34px;/);
    assert.match(css, /\.mbp-shelf \{[^}]*gap: 22px 14px;/);
    assert.deepEqual(
      [BOX_BADGE.count.right, BOX_BADGE.count.top, BOX_BADGE.fresh.top, BOX_BADGE.fresh.rotate],
      [-6, -8, -11, -4],
    );
    assert.deepEqual([BOX_LID.full.band, BOX_LID.mini.band], [64, 34]);
  });

  it('écrit l’étiquette et la phrase du couvercle', () => {
    assert.equal(lidMeta(5), 'Complète · 5/5');
    assert.equal(
      lidAccessibilityLabel('La bande', 5),
      'La bande, boîte complète, 5 sur 5. Ouvrir la boîte',
    );
  });

  it('agrandit l’interligne du nom d’une boîte avec sa police, la place de l’accent', () => {
    assert.equal(shelfTitleLineHeight(textStyle('tile-m', 1).fontSize), 18);
    for (const scale of [1.235, 2, 3.571]) {
      const { fontSize } = textStyle('tile-m', scale);
      assert.ok(shelfTitleLineHeight(fontSize) >= fontSize * 1.2, `à ${scale}`);
      assert.ok(shelfTitleLineHeight(fontSize) > 18, `à ${scale}`);
    }
  });
});
