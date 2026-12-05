import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  listenAccessibilityLabel,
  listenLabel,
  listeningOf,
  type EpisodeListening,
} from './episode-listening';

const player = (over: Partial<Parameters<typeof listeningOf>[1]> = {}) => ({
  episode: null,
  playing: false,
  position: 0,
  duration: 0,
  progress: {},
  ...over,
});

const listening = (over: Partial<EpisodeListening> = {}): EpisodeListening => ({
  kind: 'started',
  percent: 70,
  minutesLeft: 12,
  ...over,
});

describe('listeningOf', () => {
  it('rend un épisode jamais ouvert comme pas commencé', () => {
    assert.deepEqual(listeningOf('a', player()), { kind: 'new', percent: 0, minutesLeft: null });
  });

  it('lit la reprise rangée d’un épisode qui n’est pas chargé', () => {
    const progress = { a: { position: 1200, duration: 2400, at: 1 } };
    assert.deepEqual(listeningOf('a', player({ progress, episode: { id: 'b' }, playing: true })), {
      kind: 'started',
      percent: 50,
      minutesLeft: 20,
    });
  });

  it('préfère la position du lecteur pour l’épisode chargé, en pause comme en lecture', () => {
    const loaded = player({
      episode: { id: 'a' },
      position: 600,
      duration: 2400,
      progress: { a: { position: 60, duration: 2400, at: 1 } },
    });
    assert.deepEqual(listeningOf('a', loaded), { kind: 'started', percent: 25, minutesLeft: 30 });
    assert.equal(listeningOf('a', { ...loaded, playing: true }).kind, 'playing');
  });

  it('dit en lecture un épisode qui vient de partir, sans durée connue', () => {
    assert.deepEqual(listeningOf('a', player({ episode: { id: 'a' }, playing: true })), {
      kind: 'playing',
      percent: 0,
      minutesLeft: null,
    });
  });

  it('revient à « pas commencé » une fois écouté (D12), ou à peine entamé', () => {
    assert.equal(
      listeningOf('a', player({ progress: { a: { position: 2300, duration: 2400, at: 1 } } })).kind,
      'new',
    );
    assert.equal(
      listeningOf('a', player({ episode: { id: 'a' }, position: 3, duration: 2400 })).kind,
      'new',
    );
  });

  it('ne change pas d’une seconde à l’autre : une carte ne se redessine pas en lecture', () => {
    const at = (position: number) =>
      listeningOf('a', player({ episode: { id: 'a' }, playing: true, position, duration: 2400 }));
    assert.deepEqual(at(601), at(602));
  });

  it('compte les minutes entières, comme la durée de la carte, et jamais zéro', () => {
    const at = (position: number) =>
      listeningOf('a', player({ episode: { id: 'a' }, playing: true, position, duration: 2400 }));
    assert.equal(at(20).minutesLeft, 39);
    assert.equal(at(2280).minutesLeft, 2);
    assert.equal(at(2281).minutesLeft, 1);
    assert.equal(at(2400).minutesLeft, 1);
  });
});

describe('les libellés du bouton', () => {
  it('écrivent ce que fait le tap, et ce qui reste', () => {
    assert.equal(listenLabel(listening({ kind: 'new' })), 'Écouter');
    assert.equal(listenLabel(listening()), 'Reprendre · 12 min restantes');
    assert.equal(listenLabel(listening({ minutesLeft: 1 })), 'Reprendre · 1 min restante');
    assert.equal(listenLabel(listening({ kind: 'playing' })), 'En lecture · 12 min restantes');
    assert.equal(listenLabel(listening({ minutesLeft: null })), 'Reprendre');
  });

  it('le disent en entier au lecteur d’écran', () => {
    assert.equal(listenAccessibilityLabel(listening({ kind: 'new' })), 'Écouter l’épisode');
    assert.equal(
      listenAccessibilityLabel(listening()),
      'Reprendre l’épisode, 12 minutes restantes',
    );
    assert.equal(
      listenAccessibilityLabel(listening({ kind: 'playing', minutesLeft: 1 })),
      'Épisode en lecture, 1 minute restante',
    );
    assert.equal(listenAccessibilityLabel(listening({ minutesLeft: null })), 'Reprendre l’épisode');
  });
});
