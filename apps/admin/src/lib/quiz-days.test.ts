import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  choiceWarnings,
  dayDate,
  dayName,
  dayTitle,
  gapSentence,
  isDay,
  moveTheme,
  playedSentence,
  replaceIn,
  type QuizDayChoice,
} from './quiz-days';

// Questions inventées : le dépôt est public, aucune vraie n'y entre (D18).
const choice = (change: Partial<QuizDayChoice>): QuizDayChoice => ({
  id: 'a',
  prompt: 'De quelle couleur est le cheval blanc ?',
  emojis: null,
  good: 'Blanc',
  level: 1,
  last_day: null,
  next_day: null,
  recent: false,
  twin: false,
  ...change,
});

describe('un jour', () => {
  it('se reconnaît dans une adresse', () => {
    assert.equal(isDay('2026-12-17'), true);
    for (const wrong of ['2026-13-40', '17/12/2026', '', undefined, ['2026-12-17'], 'demain']) {
      assert.equal(isDay(wrong), false, String(wrong));
    }
  });

  it('s’écrit en français, sans glisser d’un jour', () => {
    assert.equal(dayName('2026-12-16'), 'Mercredi 16');
    assert.equal(dayName('2027-01-01'), 'Vendredi 1er');
    assert.equal(dayName('2027-01-11'), 'Lundi 11');
    assert.equal(dayTitle('2027-01-01'), 'Vendredi 1er janvier');
    // La nuit du changement d'heure.
    assert.equal(dayTitle('2027-03-28'), 'Dimanche 28 mars');
  });

  it('donne l’année seulement si elle change', () => {
    assert.equal(dayDate('2026-12-03', '2026-12-17'), '3 décembre');
    assert.equal(dayDate('2026-12-03', '2027-01-04'), '3 décembre 2026');
  });
});

describe('où en est le quiz d’aujourd’hui', () => {
  const said = (started: number, finished: number, average: number | null) =>
    playedSentence({ started, finished, average });

  it('compte ceux qui l’ont fini', () => {
    assert.equal(said(12, 9, 6.4), 'En cours : 9 membres l’ont fini, 6,4 sur 8 en moyenne.');
    assert.equal(said(1, 1, 7), 'En cours : un membre l’a fini, 7 sur 8.');
  });

  it('dit quand personne n’a fini ou commencé', () => {
    assert.equal(said(0, 0, null), 'En cours : personne ne l’a encore commencé.');
    assert.equal(
      said(1, 0, null),
      'En cours : un membre l’a commencé, personne ne l’a encore fini.',
    );
    assert.equal(
      said(3, 0, null),
      'En cours : 3 membres l’ont commencé, personne ne l’a encore fini.',
    );
  });
});

describe('remplacer une question', () => {
  it('garde la place', () => {
    assert.deepEqual(replaceIn(['a', 'b', 'c'], 'b', 'z'), ['a', 'z', 'c']);
  });

  it('prévient de ce que la composition aurait évité', () => {
    const day = '2026-12-18';
    assert.deepEqual(choiceWarnings(choice({ last_day: '2026-05-01' }), day), []);
    assert.deepEqual(choiceWarnings(choice({ recent: true, last_day: '2026-12-01' }), day), [
      'Sortie le 1er décembre',
    ]);
    assert.deepEqual(
      choiceWarnings(
        choice({ recent: true, last_day: '2026-12-01', next_day: '2026-12-20', twin: true }),
        day,
      ),
      ['Déjà prévue le 20 décembre', 'Même œuvre ou même réponse qu’une autre de ce quiz'],
    );
  });
});

describe('ranger les thèmes', () => {
  it('déplace d’un rang, et s’arrête aux bouts', () => {
    assert.deepEqual(moveTheme(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b']);
    assert.deepEqual(moveTheme(['a', 'b', 'c'], 'a', 1), ['b', 'a', 'c']);
    assert.deepEqual(moveTheme(['a', 'b', 'c'], 'a', -1), ['a', 'b', 'c']);
    assert.deepEqual(moveTheme(['a', 'b', 'c'], 'c', 1), ['a', 'b', 'c']);
    assert.deepEqual(moveTheme(['a', 'b', 'c'], 'inconnu', 1), ['a', 'b', 'c']);
  });
});

describe('le vrai niveau', () => {
  it('se dit avec les premières réponses', () => {
    const gap = { id: 'a', revision: 1, prompt: '?', good: '!', level: 1, suggested: 3 } as const;
    assert.equal(
      gapSentence({ ...gap, asked: 40, got_right: 12 }),
      '12 sur 40 trouvent du premier coup',
    );
    assert.equal(
      gapSentence({ ...gap, asked: 30, got_right: 1 }),
      '1 sur 30 trouve du premier coup',
    );
  });
});
