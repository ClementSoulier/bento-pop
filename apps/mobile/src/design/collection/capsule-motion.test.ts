import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAPSULE_WRAPS } from '@/lib/capsules';
import { DOME_ORIGIN, DOME_POSES, applyPose, earPath, FILM_HALVES } from './capsule-geometry';
import { OPENING_STEPS, holdTicksFrom, riseDuration } from './capsule-motion';

describe('les poses de l’ouverture', () => {
  it('le dessus envolé tombe où le design le pose', () => {
    // `translate(186 58) rotate(38) scale(.62) translate(-120 -66)` : (120, 66) va en (186, 58).
    const p = applyPose(DOME_POSES.open2, DOME_ORIGIN, { x: 120, y: 66 });
    assert.ok(Math.abs(p.x - 186) < 0.01, `x ${p.x}`);
    assert.ok(Math.abs(p.y - 58) < 0.01, `y ${p.y}`);
    const q = applyPose(DOME_POSES.open2, DOME_ORIGIN, { x: 64, y: 104 });
    // Le même point par la transformation du design.
    const a = (38 * Math.PI) / 180;
    const dx = (64 - 120) * 0.62;
    const dy = (104 - 66) * 0.62;
    assert.ok(Math.abs(q.x - (186 + dx * Math.cos(a) - dy * Math.sin(a))) < 0.01);
    assert.ok(Math.abs(q.y - (58 + dx * Math.sin(a) + dy * Math.cos(a))) < 0.01);
  });

  it('dévissé : `translate(4 -16) rotate(-18 120 102)`', () => {
    const p = applyPose(DOME_POSES.open1, DOME_ORIGIN, { x: 120, y: 24 });
    const a = (-18 * Math.PI) / 180;
    // (120, 24) est à 78 au-dessus du pivot.
    assert.ok(Math.abs(p.x - (120 + 4 + 78 * Math.sin(a))) < 0.01, `x ${p.x}`);
    assert.ok(Math.abs(p.y - (102 - 16 - 78 * Math.cos(a))) < 0.01, `y ${p.y}`);
  });

  it('les moitiés du film s’écartent de part et d’autre', () => {
    const left = applyPose(FILM_HALVES.left.pose, FILM_HALVES.left.origin, { x: 100, y: 100 });
    const right = applyPose(FILM_HALVES.right.pose, FILM_HALVES.right.origin, { x: 140, y: 100 });
    assert.ok(left.x < 100 && right.x > 140);
  });

  it('une oreille du nœud est un chemin fermé', () => {
    assert.match(
      earPath(102, 82, 30, 20),
      /^M118\.5 86 C102 100 78 90 72 68 C90 60 108 66 118\.5 78 Z$/,
    );
  });
});

describe('les temps de l’ouverture', () => {
  it('chaque emballage finit ouvert', () => {
    for (const wrap of CAPSULE_WRAPS) {
      const { first, rest } = OPENING_STEPS[wrap];
      assert.equal(first.to, 1);
      assert.equal(rest.at(-1)?.to, 2);
      assert.equal(rest.at(-1)?.haptic, 'impact');
    }
    assert.equal(riseDuration('capsule'), 240);
    assert.equal(riseDuration('furoshiki'), 320);
    assert.equal(riseDuration('onigiri'), 320);
  });

  it('les tics de l’appui, à 200 et 400 ms ; le dernier vient avec l’ouverture', () => {
    assert.deepEqual(holdTicksFrom(0), [200, 400]);
    assert.deepEqual(holdTicksFrom(0.5), [100]);
    assert.deepEqual(holdTicksFrom(1), []);
  });
});
