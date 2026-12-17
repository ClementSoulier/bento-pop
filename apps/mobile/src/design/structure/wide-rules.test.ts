import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { size } from '../tokens';
import {
  BESIDE_MIN,
  COLUMNS,
  NAV_ICONS_WIDTH,
  NAV_NAMES_WIDTH,
  PANEL_WIDTH,
  SIDES,
  SIDE_FROM,
  SIDE_GAP,
  WIDE_FROM,
  besideWidth,
  columnWidth,
  floatingFrame,
  layerPlace,
  navShape,
  navWidth,
  panelWidth,
  showsNav,
  sideWidth,
} from './wide-rules';

describe('besideWidth', () => {
  it('garde la colonne du composer tant qu’elle tient à côté du panneau', () => {
    assert.equal(besideWidth(1440, true), COLUMNS.feed);
    assert.equal(besideWidth(1280, true), COLUMNS.feed);
  });

  it('la resserre ensuite, sans qu’une case passe sous le panneau', () => {
    for (const width of [WIDE_FROM, 820, 900, 960, 1024, 1100, 1180]) {
      const column = besideWidth(width, true);
      assert.ok(column >= BESIDE_MIN, `${width} : ${column}`);
      assert.ok(navWidth(width, true) + column + panelWidth(width) <= width, `${width}`);
      assert.ok(panelWidth(width) >= 320, `${width} : ${panelWidth(width)}`);
    }
  });
});

describe('sideWidth', () => {
  it('n’ouvre une seconde colonne que si elle tient à côté du fil', () => {
    assert.equal(sideWidth(SIDE_FROM - 1, 'aside'), null);
    assert.equal(sideWidth(1440, 'aside'), SIDES.aside);
    assert.equal(sideWidth(1440, 'page'), SIDES.page);
    for (const width of [SIDE_FROM, 1200, 1280, 1366]) {
      for (const side of ['aside', 'page'] as const) {
        const taken = NAV_NAMES_WIDTH + COLUMNS.feed + SIDE_GAP + (sideWidth(width, side) ?? 0);
        assert.ok(taken < width, `${side} à ${width} : ${taken}`);
      }
      assert.ok((sideWidth(width, 'page') ?? 0) >= 360, `${width}`);
    }
  });
});

describe('la mise en page d’ordinateur (chantier 51, D12)', () => {
  it('garde l’app du téléphone sous 768', () => {
    for (const width of [320, 390, 767]) {
      assert.equal(navShape(width), 'bar');
      assert.equal(navWidth(width, true), 0);
      assert.equal(columnWidth(width, 'feed', true), width);
      assert.deepEqual(floatingFrame(width, true, 'screen'), { left: 12, right: 12 });
    }
  });

  it('pose la navigation en icônes dès 768, avec ses noms dès 1 100', () => {
    assert.equal(navShape(768), 'icons');
    assert.equal(navShape(1099), 'icons');
    assert.equal(navShape(1100), 'names');
    assert.equal(navWidth(900, true), NAV_ICONS_WIDTH);
    assert.equal(navWidth(1440, true), NAV_NAMES_WIDTH);
    assert.equal(navWidth(1440, false), 0);
  });

  it('donne à un écran la largeur de sa colonne, jamais plus que la place', () => {
    assert.equal(columnWidth(1440, 'feed', true), COLUMNS.feed);
    assert.equal(columnWidth(2560, 'list', true), COLUMNS.list);
    // 768 moins les icônes : 684, moins que la colonne des listes.
    assert.equal(columnWidth(768, 'list', true), 684);
  });

  it('compte dans ses colonnes la marge d’écran du design', () => {
    assert.equal(COLUMNS.feed - 2 * size['screen-margin'], 480);
    assert.equal(COLUMNS.list - 2 * size['screen-margin'], 680);
    assert.equal(COLUMNS.form - 2 * size['screen-margin'], 440);
  });

  it('laisse un plateau entier à côté du panneau, sur un ordinateur portable', () => {
    assert.ok(1280 - NAV_NAMES_WIDTH - PANEL_WIDTH >= COLUMNS.feed);
  });

  it('centre un message passager dans ce qui n’est pas la navigation', () => {
    const { left, width } = floatingFrame(1440, true, 'screen');
    assert.ok(left !== undefined && width !== undefined);
    assert.equal(left - NAV_NAMES_WIDTH, 1440 - left - width);
    const alone = floatingFrame(1440, false, 'window');
    assert.equal(alone.left, (1440 - width) / 2);
    // Sur un panneau, à 12 de ses bords.
    assert.deepEqual(floatingFrame(1440, true, 'panel'), { right: 12, width: PANEL_WIDTH - 24 });
  });

  it('ouvre une grande feuille à droite et une petite au milieu (D13)', () => {
    assert.equal(layerPlace(390, 'full'), 'sheet');
    assert.equal(layerPlace(390, 'auto'), 'sheet');
    assert.equal(layerPlace(900, 'large'), 'panel');
    assert.equal(layerPlace(1440, 'full'), 'panel');
    assert.equal(layerPlace(1440, 'auto'), 'window');
  });

  it('enlève la navigation des parcours, et la garde partout ailleurs', () => {
    for (const segments of [
      [],
      ['onboarding', 'splash'],
      ['account', 'sign-in'],
      ['capsule', '[id]'],
      ['echange', '[token]'],
      ['trades', 'live'],
      ['quiz', 'play'],
      ['+not-found'],
    ])
      assert.equal(showsNav(segments), false, segments.join('/'));
    for (const segments of [
      ['(tabs)', 'table'],
      ['u', '[pseudo]'],
      ['settings'],
      ['trades'],
      ['trades', '[tradeId]'],
      ['quiz', 'theme', '[key]'],
      ['comments', '[bentoId]'],
    ])
      assert.equal(showsNav(segments), true, segments.join('/'));
  });
});
