import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { everyParisMidnight, msToParisMidnight, parisDayNumber } from './paris-time';

const H = 3_600_000;
const at = (iso: string) => Date.parse(iso);

describe('le prochain minuit de Paris', () => {
  it('en hiver et en été, quel que soit le fuseau du téléphone', () => {
    assert.equal(msToParisMidnight(at('2026-12-17T22:59:30Z')), 30_000);
    assert.equal(msToParisMidnight(at('2026-07-14T21:00:00Z')), H);
  });

  it('à minuit pile, c’est le suivant', () => {
    assert.equal(msToParisMidnight(at('2026-12-17T23:00:00Z')), 24 * H);
  });

  it('les jours de 23 et de 25 heures', () => {
    assert.equal(msToParisMidnight(at('2027-03-27T23:00:00Z')), 23 * H);
    assert.equal(msToParisMidnight(at('2026-10-24T22:00:00Z')), 25 * H);
  });

  it('tombe toujours sur le premier instant du jour suivant', () => {
    for (let ms = at('2026-10-20T00:10:00Z'); ms < at('2027-04-02T00:00:00Z'); ms += 5 * H) {
      const next = ms + msToParisMidnight(ms);
      assert.equal(parisDayNumber(next), parisDayNumber(ms) + 1);
      assert.equal(parisDayNumber(next - 1), parisDayNumber(ms));
    }
  });
});

describe('chaque minuit, l’app ouverte', () => {
  it('relit juste après, puis la nuit suivante', () => {
    mock.timers.enable({ apis: ['setTimeout', 'Date'], now: at('2026-12-17T22:59:00Z') });
    let reads = 0;
    everyParisMidnight(() => (reads += 1));
    mock.timers.tick(60_000);
    assert.equal(reads, 0);
    mock.timers.tick(6_000);
    assert.equal(reads, 1);
    mock.timers.tick(23 * H);
    assert.equal(reads, 1);
    mock.timers.tick(H + 6_000);
    assert.equal(reads, 2);
    mock.timers.reset();
  });
});
