import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { size } from '../tokens';
import {
  COLUMNS,
  NAV_ICONS_WIDTH,
  NAV_NAMES_WIDTH,
  PANEL_WIDTH,
  columnWidth,
  floatingFrame,
  layerPlace,
  navShape,
  navWidth,
  showsNav,
} from './wide-rules';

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
      ['+not-found'],
    ])
      assert.equal(showsNav(segments), false, segments.join('/'));
    for (const segments of [
      ['(tabs)', 'table'],
      ['u', '[pseudo]'],
      ['settings'],
      ['trades'],
      ['trades', '[tradeId]'],
      ['comments', '[bentoId]'],
    ])
      assert.equal(showsNav(segments), true, segments.join('/'));
  });
});
