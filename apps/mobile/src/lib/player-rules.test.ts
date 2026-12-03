import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PLAYBACK_SPEEDS,
  PROGRESS_LIMIT,
  chapterAt,
  clampPosition,
  formatClock,
  formatSpeed,
  hasStalled,
  isListened,
  nextSpeed,
  parseProgress,
  playedRatio,
  remainingSeconds,
  resumePosition,
  skipTarget,
  withProgress,
  type ProgressMap,
} from './player-rules';

describe('la position', () => {
  it('reste dans l’épisode', () => {
    assert.equal(clampPosition(-4, 100), 0);
    assert.equal(clampPosition(140, 100), 100);
    assert.equal(clampPosition(40, 100), 40);
    assert.equal(clampPosition(Number.NaN, 100), 0);
    // Sans durée connue, seul le début borne.
    assert.equal(clampPosition(140, 0), 140);
  });

  it('borne les sauts au début et à la fin', () => {
    assert.equal(skipTarget(10, -15, 100), 0);
    assert.equal(skipTarget(60, -15, 100), 45);
    assert.equal(skipTarget(80, 30, 100), 100);
    assert.equal(skipTarget(20, 30, 100), 50);
  });

  it('dit ce qui reste, et rien sans durée', () => {
    assert.equal(remainingSeconds(40, 100), 60);
    assert.equal(remainingSeconds(140, 100), 0);
    assert.equal(remainingSeconds(40, 0), null);
    assert.equal(playedRatio(25, 100), 0.25);
    assert.equal(playedRatio(25, 0), 0);
  });

  it('s’écrit en minutes et en heures', () => {
    assert.equal(formatClock(0), '0:00');
    assert.equal(formatClock(724.9), '12:04');
    assert.equal(formatClock(3723), '1:02:03');
    assert.equal(formatClock(-3), '0:00');
    assert.equal(formatClock(Number.NaN), '0:00');
  });
});

describe('les chapitres', () => {
  const chapters = [
    { label: 'La fin', startSeconds: 900 },
    { label: 'Intro', startSeconds: 10 },
    { label: 'Le sujet', startSeconds: 300 },
  ];

  it('donne celui de l’instant, dans le désordre comme dans l’ordre', () => {
    assert.equal(chapterAt(chapters, 9), null);
    assert.equal(chapterAt(chapters, 10)?.label, 'Intro');
    assert.equal(chapterAt(chapters, 899)?.label, 'Le sujet');
    assert.equal(chapterAt(chapters, 5000)?.label, 'La fin');
    assert.equal(chapterAt([], 50), null);
  });
});

describe('la vitesse', () => {
  it('tourne dans l’ordre du lecteur du site (D28)', () => {
    let speed = 1;
    const seen: number[] = [speed];
    for (let i = 0; i < PLAYBACK_SPEEDS.length; i++) seen.push((speed = nextSpeed(speed)));
    assert.deepEqual(seen, [1, 1.25, 1.5, 2, 0.75, 1]);
    assert.equal(nextSpeed(3), 1);
  });

  it('s’écrit avec la virgule française', () => {
    assert.deepEqual(PLAYBACK_SPEEDS.map(formatSpeed), ['1×', '1,25×', '1,5×', '2×', '0,75×']);
  });
});

describe('l’attente (D35)', () => {
  it('se coupe à vingt secondes sans avancer', () => {
    assert.equal(hasStalled(1000, 20_999), false);
    assert.equal(hasStalled(1000, 21_000), true);
  });
});

describe('la reprise (D11, D12)', () => {
  const at = 1;

  it('repart du début si l’épisode n’est pas commencé ou s’il est écouté', () => {
    assert.equal(resumePosition(undefined), 0);
    assert.equal(resumePosition({ position: 4, duration: 1000, at }), 0);
    assert.equal(resumePosition({ position: 400, duration: 1000, at }), 400);
    assert.equal(resumePosition({ position: 949, duration: 1000, at }), 949);
    assert.equal(resumePosition({ position: 950, duration: 1000, at }), 0);
    // Durée inconnue : jamais tenu pour écouté.
    assert.equal(isListened(950, 0), false);
    assert.equal(resumePosition({ position: 950, duration: 0, at }), 950);
  });

  it('se range, et se retire une fois l’épisode écouté', () => {
    let map: ProgressMap = {};
    map = withProgress(map, 'a', { position: 60, duration: 1000, at: 1 });
    map = withProgress(map, 'b', { position: 90, duration: 1000, at: 2 });
    assert.deepEqual(Object.keys(map).sort(), ['a', 'b']);
    map = withProgress(map, 'a', { position: 990, duration: 1000, at: 3 });
    assert.deepEqual(Object.keys(map), ['b']);
    map = withProgress(map, 'b', { position: 0, duration: 1000, at: 4 });
    assert.deepEqual(map, {});
  });

  it('ne garde que les plus récentes', () => {
    let map: ProgressMap = {};
    for (let i = 0; i < PROGRESS_LIMIT + 5; i++) {
      map = withProgress(map, `e${i}`, { position: 60, duration: 1000, at: i });
    }
    assert.equal(Object.keys(map).length, PROGRESS_LIMIT);
    assert.equal(map['e4'], undefined);
    assert.ok(map['e5']);
  });

  it('se relit, une entrée illisible écartée seule', () => {
    assert.deepEqual(parseProgress(null), {});
    assert.deepEqual(parseProgress('{'), {});
    assert.deepEqual(parseProgress('[]'), {});
    const good = { position: 60, duration: 1000, at: 1 };
    assert.deepEqual(
      parseProgress(
        JSON.stringify({ a: good, b: null, c: { position: 'x' }, d: { ...good, position: 999 } }),
      ),
      { a: good },
    );
  });
});
