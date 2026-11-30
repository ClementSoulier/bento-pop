import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MAX_PLATE_WIDTH,
  MIN_PLATE_WIDTH,
  TABLE_MARGIN,
  tablePlateWidth,
  tableSideInset,
} from './layout';

/** Largeurs de fenêtre réelles, en points. */
const SE = 375;
const IPHONE_15 = 393;
const PRO = 402;
const PRO_MAX = 430;
const TABLETTE = 834;

describe('le plateau de La table au design (chantier 33)', () => {
  it('prend l’écran moins ses deux marges de 16, comme t01 : 370 sur 402', () => {
    assert.equal(tablePlateWidth(PRO), 370);
    assert.equal(tableSideInset(PRO), 16);
    assert.equal(tablePlateWidth(SE), 343);
    assert.equal(tableSideInset(SE), 16);
  });

  it('vaut la marge du design sur tous les téléphones', () => {
    for (const width of [SE, IPHONE_15, PRO, PRO_MAX]) {
      assert.equal(tableSideInset(width), TABLE_MARGIN, `marge fausse sur ${width} pt`);
    }
  });

  it('se plafonne et se centre sur tablette', () => {
    assert.equal(tablePlateWidth(TABLETTE), MAX_PLATE_WIDTH);
    assert.equal(tableSideInset(TABLETTE), (TABLETTE - MAX_PLATE_WIDTH) / 2);
  });

  it('reconstitue exactement la largeur de la fenêtre', () => {
    // L'invariant qui compte : deux marges plus le plateau remplissent l'écran,
    // ni plus ni moins. Sans lui, un arrondi ferait déborder ou laisserait une
    // bande morte sur un bord.
    for (const width of [SE, IPHONE_15, PRO, PRO_MAX, TABLETTE, 361, 1024]) {
      assert.equal(tableSideInset(width) * 2 + tablePlateWidth(width), width, `à ${width} pt`);
    }
  });

  it('ne passe jamais sous son plancher, ni sous une marge nulle', () => {
    assert.equal(tablePlateWidth(0), MIN_PLATE_WIDTH);
    for (const width of [0, -100, 50, 100, 200]) {
      const inset = tableSideInset(width);
      assert.ok(Number.isFinite(inset), `non fini pour ${width}`);
      assert.ok(inset >= 0, `marge négative pour ${width} : ${inset}`);
    }
  });
});
