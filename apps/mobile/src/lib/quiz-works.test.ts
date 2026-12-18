import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { QUIZ_SHELVES } from './quiz';
import { parseQuizRun } from './quiz-game';
import {
  bentoInvite,
  nextWork,
  parseQuizBento,
  parseQuizWorks,
  shelfFilters,
  workEnd,
  workHeadline,
  workInvite,
  workOfItem,
  workSteps,
  worksShelf,
  type QuizBento,
  type QuizWork,
  type QuizWorks,
} from './quiz-works';

const work = (id: string, over: Partial<QuizWork> = {}): QuizWork => ({
  id,
  name: `Œuvre ${id}`,
  shelf: 'cinema',
  image: null,
  items: [`fiche-${id}`],
  members: 0,
  mine: false,
  steps: 3,
  done: 0,
  best: [],
  started: [],
  lastAt: null,
  ...over,
});
const mix: QuizBento = { bento: 'b', works: 5, total: 8, answered: null };
const home = (works: QuizWork[], bento: QuizBento | null = null): QuizWorks => ({
  open: true,
  works,
  bento,
});
const names = (works: readonly QuizWork[] | undefined) => works?.map((w) => w.id).join('');

/** Le quiz d'une œuvre et celui d'un bento, chantier 60. */
describe('ce que la base rend', () => {
  const row = {
    id: 'w',
    name: 'Breaking Bad',
    shelf: 'series_tele',
    image: 'https://exemple.test/a.jpg',
    cover: 'i',
    items: ['i', 'j', 4],
    members: 12,
    mine: true,
    steps: 3,
    done: 1,
    best: [{ score: 7, total: 8 }],
    started: [{ step: 2, answered: 3 }],
    last_at: '2026-12-17T20:00:00Z',
  };

  it('se lit, et se range', () => {
    const read = parseQuizWorks({ open: true, works: [row], bento: null });
    assert.deepEqual(read, {
      open: true,
      bento: null,
      works: [
        {
          id: 'w',
          name: 'Breaking Bad',
          shelf: 'series_tele',
          image: 'https://exemple.test/a.jpg',
          items: ['i', 'j'],
          members: 12,
          mine: true,
          steps: 3,
          done: 1,
          best: [{ score: 7, total: 8 }],
          started: [{ step: 2, answered: 3 }],
          lastAt: '2026-12-17T20:00:00Z',
        },
      ],
    });
  });

  it('éteint, illisible, ou une seule œuvre abîmée', () => {
    assert.deepEqual(parseQuizWorks({ open: false }), { open: false });
    for (const raw of [null, 'x', [], {}, { open: true }, { open: true, works: 'x' }]) {
      assert.equal(parseQuizWorks(raw), null, JSON.stringify(raw));
    }
    const read = parseQuizWorks({
      open: true,
      works: [{ ...row, id: null }, { ...row, steps: 0 }, 3, { ...row, done: 9, best: null }],
    });
    assert.ok(read?.open);
    assert.equal(read.works.length, 1);
    assert.equal(read.works[0]?.done, 3, 'jamais plus de finies que d’étapes');
  });

  it('le quiz d’un bento', () => {
    const raw = { bento: 'b', works: 5, total: 8, answered: null };
    assert.deepEqual(parseQuizBento(raw), mix);
    assert.equal(parseQuizBento({ ...raw, answered: 3 })?.answered, 3);
    for (const none of [null, {}, { ...raw, bento: '' }, { ...raw, works: 0 }]) {
      assert.equal(parseQuizBento(none), null);
    }
  });

  it('une partie garde son œuvre, ou son bento', () => {
    const question = { id: 'q', prompt: 'Une question ?', choices: ['a', 'b', 'c', 'd'] };
    const read = (over: object) =>
      parseQuizRun({ run: { id: 'r', step: 2, questions: [question], ...over } });
    const played = read({ kind: 'work', work: { id: 'w', name: 'Breaking Bad' } });
    assert.deepEqual(
      [played?.kind, played?.work, played?.step, played?.bento],
      ['work', { id: 'w', name: 'Breaking Bad' }, 2, null],
    );
    const bento = read({ kind: 'bento', bento: { id: 'b', mine: false, pseudo: 'lea' } });
    assert.deepEqual(bento?.bento, { id: 'b', mine: false, pseudo: 'lea' });
    assert.equal(read({ kind: 'bento', bento: null })?.bento, null);
  });
});

describe('la rangée de l’onglet', () => {
  it('son bento d’abord : celle qu’on joue, celles à commencer, les finies', () => {
    const works = [
      work('A', { mine: true, done: 3, lastAt: '2026-12-17T10:00:00Z' }),
      work('B', { mine: true }),
      work('C', { mine: true, done: 1, lastAt: '2026-12-15T10:00:00Z' }),
      work('D', { members: 50 }),
      work('E', { mine: true, lastAt: '2026-12-16T10:00:00Z' }),
      work('F', { mine: true }),
    ];
    const shelf = worksShelf(home(works, mix));
    assert.equal(shelf?.title, 'Ton bento en quiz');
    assert.equal(names(shelf?.works), 'ECBFA');
    assert.equal(shelf?.bento, mix);
    assert.equal(names(works), 'ABCDEF', 'la liste lue ne bouge pas');
  });

  it('sans bento, ou avec une seule carte à soi : les plus mises complètent', () => {
    const others = Array.from({ length: 10 }, (_, i) => work(String(i)));
    const none = worksShelf(home(others));
    assert.equal(none?.title, 'Les œuvres');
    assert.equal(names(none?.works), '01234567');
    const one = worksShelf(home([...others, work('M', { mine: true })]));
    assert.equal(one?.title, 'Les œuvres');
    assert.equal(names(one?.works), 'M0123456');
    assert.equal(
      worksShelf(home([...others, work('M', { mine: true })], mix))?.title,
      'Ton bento en quiz',
    );
  });

  it('éteint ou vide : pas de rangée', () => {
    assert.equal(worksShelf({ open: false }), null);
    assert.equal(worksShelf(home([])), null);
  });
});

describe('aller d’une œuvre à l’autre', () => {
  it('une case mène à l’œuvre de sa fiche', () => {
    const all = home([work('A'), work('B', { items: ['x', 'y'] })]);
    assert.equal(workOfItem(all, 'y')?.id, 'B');
    assert.equal(workOfItem(all, 'z'), null);
    assert.equal(workOfItem(all, undefined), null);
    assert.equal(workOfItem({ open: false }, 'y'), null);
    assert.equal(workOfItem(null, 'y'), null);
  });

  it('une œuvre finie : la suivante est une des siennes, sinon la plus mise', () => {
    const works = [work('A'), work('B', { mine: true }), work('C', { mine: true, done: 3 })];
    assert.equal(nextWork(home(works), 'A')?.id, 'B');
    assert.equal(nextWork(home(works), 'B')?.id, 'A');
    assert.equal(nextWork(home([work('A')]), 'A'), null);
    assert.equal(nextWork({ open: false }, 'A'), null);
  });

  it('les puces : les rayons présents, dans leur ordre, et aucune s’il n’y en a qu’un', () => {
    const works = [work('A', { shelf: 'musique' }), work('B'), work('C', { shelf: null })];
    assert.deepEqual(
      shelfFilters(works, QUIZ_SHELVES).map((s) => s.key),
      ['cinema', 'musique'],
    );
    assert.deepEqual(shelfFilters([work('A'), work('B')], QUIZ_SHELVES), []);
  });
});

describe('ce qui se dit', () => {
  it('où l’on en est, et chez combien de membres', () => {
    assert.equal(workHeadline(work('A', { steps: 1 })), '1 étape');
    assert.equal(workHeadline(work('A', { members: 1 })), '3 étapes');
    assert.equal(
      workHeadline(work('A', { done: 1, members: 12 })),
      '1 étape finie sur 3 · chez 12 membres',
    );
    assert.equal(workInvite(work('A')), '3 étapes de 8 questions');
    assert.equal(workInvite(work('A', { steps: 1 })), '1 étape de 8 questions');
    assert.equal(workInvite(work('A', { done: 2 })), '2 étapes finies sur 3');
  });

  it('le chemin : finie, à reprendre, fermée', () => {
    const steps = workSteps(
      work('A', { done: 1, best: [{ score: 7, total: 8 }], started: [{ step: 2, answered: 3 }] }),
    );
    assert.deepEqual(
      steps.map((s) => [s.state, s.detail, s.action]),
      [
        ['done', '7 sur 8', 'Rejouer'],
        ['open', 'Tu en es à la question\u00a04', 'Reprendre'],
        ['locked', 'Après l’étape 2', null],
      ],
    );
  });

  it('le mélange d’un bento', () => {
    assert.equal(bentoInvite(mix), '8 questions, 5 œuvres');
    assert.equal(bentoInvite({ ...mix, answered: 0 }), 'Question 1 sur 8');
    assert.equal(bentoInvite({ ...mix, answered: 8 }), 'Tes ratées à rattraper');
  });

  it('la fin d’une étape', () => {
    const line = 'Six du premier coup, deux rattrapées.';
    const end = (over: Partial<QuizWork>, step: number, score = 6) =>
      workEnd(work('A', over), step, score, line);
    assert.deepEqual(end({ done: 1 }, 2), { message: `${line} L’étape 3 est ouverte.`, next: 3 });
    // Déjà comptée par la base, ou pas encore : la même phrase.
    assert.deepEqual(end({ done: 2 }, 2), { message: `${line} L’étape 3 est ouverte.`, next: 3 });
    // Une étape rejouée.
    assert.equal(end({ done: 2 }, 1).message, `${line} Tu en es à l’étape 3.`);
    const better = end({ done: 2, best: [{ score: 8, total: 8 }] }, 1);
    assert.deepEqual(better, { message: `${line} Ton meilleur score reste 8 sur 8.`, next: 3 });
    // La dernière.
    assert.deepEqual(end({ done: 2 }, 3), {
      message: `${line} Toutes ses étapes sont finies.`,
      next: null,
    });
    assert.equal(end({ steps: 1 }, 1).message, `${line} C’était sa seule étape.`);
    assert.equal(end({ done: 3, best: [{ score: 8, total: 8 }] }, 1).next, null);
    // Masquée entre-temps : le score, et rien d'autre.
    assert.deepEqual(workEnd(undefined, 2, 6, line), { message: line, next: null });
  });
});
