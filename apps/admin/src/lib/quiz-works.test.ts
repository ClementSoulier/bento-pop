import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  coverOf,
  itemFigures,
  itemFound,
  itemOf,
  recomposeWarning,
  splitAlmost,
  workPlayers,
  workProblem,
  workShort,
  workState,
  workSummary,
  worksSummary,
  type QuizWorkItemJson,
  type QuizWorkJson,
  type QuizWorkRow,
} from './quiz-works';

const ROW: QuizWorkRow = {
  id: 'w1',
  name: 'Popy',
  revision: 1,
  hidden_at: null,
  image: null,
  items: 2,
  questions: 20,
  steps: 2,
  members: 12,
  played: false,
  players: 0,
  average: null,
};

const ITEM: QuizWorkItemJson = {
  id: 'i1',
  title: 'Popy contre les baguettes',
  subtitle: 'Riz Nori',
  year: 2019,
  type: 'film',
  image: 'https://exemple.test/popy.webp',
  status: 'validated',
  questions: 9,
  members: 3,
};

describe('une œuvre dans la liste', () => {
  it('dit si l’app la montre', () => {
    assert.equal(workState(ROW).label, 'Dans l’app');
    assert.equal(workState({ ...ROW, steps: 0 }).label, 'Trop courte');
    // Masquée passe avant tout : c'est le choix de quelqu'un.
    assert.equal(workState({ hidden_at: '2026-12-17T10:00:00Z', steps: 0 }).label, 'Masquée');
  });

  it('dit ce qu’il lui manque pour une première étape', () => {
    assert.equal(workShort(ROW), null);
    assert.equal(workShort({ questions: 5, steps: 0 }), 'Il manque 3 questions');
    assert.equal(workShort({ questions: 7, steps: 0 }), 'Il manque une question');
    assert.equal(workShort({ questions: 12, steps: 0 }), 'De quoi faire une étape');
  });

  it('ne parle de ses joueurs que si elle se joue', () => {
    assert.equal(workPlayers(ROW), 'Pas encore jouée');
    assert.equal(
      workPlayers({ ...ROW, played: true, players: 4, average: 6.5 }),
      '4 joueurs, 6,5 sur 8',
    );
    assert.equal(workPlayers({ ...ROW, steps: 0 }), null);
  });

  it('résume toutes les œuvres', () => {
    assert.equal(worksSummary([]), 'Aucune œuvre à jouer pour l’instant.');
    assert.equal(worksSummary([ROW]), '1 œuvre à jouer, 2 étapes.');
    assert.equal(
      worksSummary([ROW, ROW, { ...ROW, steps: 0 }, { ...ROW, hidden_at: '2026-12-17' }]),
      '2 œuvres à jouer, 4 étapes, et 2 autres qui attendent.',
    );
  });

  it('sépare les fiches qui ont déjà de quoi faire une étape', () => {
    const { ready, short } = splitAlmost([
      { ...ITEM, id: 'a', questions: 8 },
      { ...ITEM, id: 'b', questions: 7 },
    ]);
    assert.deepEqual([ready.map((i) => i.id), short.map((i) => i.id)], [['a'], ['b']]);
  });
});

describe('les fiches d’une œuvre', () => {
  const types = new Map([['film', 'Film']]);

  it('se présentent sans répéter l’année', () => {
    assert.equal(itemOf(ITEM, types).detail, 'Film · Riz Nori · 2019');
    assert.equal(itemOf({ ...ITEM, subtitle: '2019' }, types).detail, 'Film · 2019');
    assert.equal(itemOf({ ...ITEM, type: null, subtitle: null, year: null }, types).detail, '');
  });

  it('disent leurs questions, sauf celle qu’on vient d’ajouter', () => {
    assert.equal(itemFigures(itemOf(ITEM, types)), '9 questions prêtes · chez 3 membres');
    assert.equal(
      itemFigures(itemOf({ ...ITEM, questions: 1, members: 0 }, types)),
      '1 question prête · dans aucun bento',
    );
    assert.equal(
      itemFigures(itemFound({ id: 'x', title: 'X', detail: '', status: 'validated' })),
      'Ses questions se comptent à l’enregistrement',
    );
  });

  it('prêtent leur image : la choisie, sinon la première', () => {
    assert.equal(coverOf({ items: ['a', 'b'], cover: 'b' }), 'b');
    assert.equal(coverOf({ items: ['a', 'b'], cover: null }), 'a');
    // La fiche choisie vient d'être retirée.
    assert.equal(coverOf({ items: ['a'], cover: 'b' }), 'a');
    assert.equal(coverOf({ items: [], cover: 'b' }), null);
  });
});

describe('enregistrer une œuvre', () => {
  it('demande un nom et une fiche', () => {
    const good = { name: 'Popy', items: ['a'], cover: null };
    assert.equal(workProblem(good), null);
    assert.equal(workProblem({ ...good, name: '  ' }), 'Donne un nom à l’œuvre.');
    assert.equal(workProblem({ ...good, name: 'p'.repeat(40) }), null);
    assert.equal(workProblem({ ...good, name: 'p'.repeat(41) }), 'Le nom tient en 40 signes.');
    assert.equal(workProblem({ ...good, items: [] }), 'Choisis au moins une fiche du catalogue.');
  });

  it('prévient de ce que deviennent les étapes', () => {
    const steps = (played: number) => [1, 2, 3].map((step) => ({ step, played: step <= played }));
    // Le même choix dans un autre ordre ne change rien.
    assert.equal(recomposeWarning(['a', 'b'], ['b', 'a'], steps(0)), null);
    assert.equal(recomposeWarning(['a'], ['a', 'b'], []), null);
    assert.match(recomposeWarning(['a'], ['a', 'b'], steps(0)) ?? '', /se referont/);
    assert.match(recomposeWarning(['a'], ['b'], steps(1)) ?? '', /^L’étape 1 est déjà jouée/);
    assert.match(recomposeWarning(['a'], ['b'], steps(2)) ?? '', /^Les étapes 1 à 2/);
    assert.match(recomposeWarning(['a'], ['b'], steps(3)) ?? '', /elles ne bougent pas\.$/);
  });

  it('résume l’œuvre', () => {
    const work = { questions: 20, steps: [{}, {}] } as unknown as QuizWorkJson;
    assert.equal(workSummary(work), '2 étapes, 20 questions prêtes.');
    assert.equal(
      workSummary({ ...work, questions: 1, steps: [] }),
      'Aucune étape, 1 question prête.',
    );
  });
});
