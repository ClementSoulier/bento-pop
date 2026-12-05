import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  miniPlayerClock,
  miniPlayerHeight,
  miniPlayerRowHeight,
  miniPlayerShowsThumb,
  miniPlayerShown,
  miniPlayerSpoken,
} from './mini-player';

describe('miniPlayerHeight', () => {
  it('tient sur le bouton à la taille par défaut', () => {
    assert.equal(miniPlayerRowHeight(1), 44);
    assert.equal(miniPlayerHeight(1), 5 + 9 * 2 + 44);
  });

  it('grandit avec le titre et le temps quand la police grandit', () => {
    assert.equal(miniPlayerRowHeight(2), 40 + 32);
    assert.equal(miniPlayerHeight(2), 5 + 9 * 2 + 72);
  });
});

describe('miniPlayerShowsThumb', () => {
  it('garde la vignette jusqu’à la dernière taille ordinaire', () => {
    for (const scale of [0.82, 1, 1.15, 1.3, 1.353])
      assert.equal(miniPlayerShowsThumb(scale), true);
  });

  it('l’efface aux tailles d’accessibilité (D47)', () => {
    for (const scale of [1.5, 1.786, 2, 3.571]) assert.equal(miniPlayerShowsThumb(scale), false);
  });
});

describe('miniPlayerClock', () => {
  it('dit la position sur la durée', () => {
    assert.equal(miniPlayerClock(750, 2388), '12:30 sur 39:48');
  });

  it('borne la position, et se passe d’une durée inconnue', () => {
    assert.equal(miniPlayerClock(3000, 2388), '39:48 sur 39:48');
    assert.equal(miniPlayerClock(75, 0), '1:15');
  });
});

describe('miniPlayerSpoken', () => {
  it('lit le titre entier, sans l’invité, et la position', () => {
    assert.equal(
      miniPlayerSpoken('Le manga à travers les âges | avec Edouard Kamykowska', 750, 2388),
      'Le manga à travers les âges, 12 minutes 30 sur 39 minutes 48',
    );
  });
});

describe('miniPlayerShown', () => {
  const loadedSlug = 'manga';

  it('se montre avec la barre d’onglets', () => {
    for (const firstSegment of ['(tabs)', 'u', 'article']) {
      assert.equal(
        miniPlayerShown({ firstSegment, routeSlug: undefined, loadedSlug }),
        true,
        firstSegment,
      );
    }
  });

  it('se montre sur l’écran d’un autre épisode, pas sur celui qu’on écoute (D33)', () => {
    assert.equal(miniPlayerShown({ firstSegment: 'podcast', routeSlug: 'sf', loadedSlug }), true);
    assert.equal(
      miniPlayerShown({ firstSegment: 'podcast', routeSlug: 'manga', loadedSlug }),
      false,
    );
  });

  it('ne se montre ni sans épisode chargé, ni sur les autres pages', () => {
    assert.equal(
      miniPlayerShown({ firstSegment: '(tabs)', routeSlug: undefined, loadedSlug: null }),
      false,
    );
    for (const firstSegment of ['settings', 'comments', undefined]) {
      assert.equal(
        miniPlayerShown({ firstSegment, routeSlug: undefined, loadedSlug }),
        false,
        String(firstSegment),
      );
    }
  });
});
