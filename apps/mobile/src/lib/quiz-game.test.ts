import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { QuizTheme } from './quiz';
import {
  adoptRun,
  againMessage,
  answerLabel,
  answerLayout,
  applyVerdict,
  balancedAnswer,
  currentQuestion,
  emojiCount,
  gameProgress,
  gluedPrompt,
  isBehind,
  nextLabel,
  nextStep,
  openGame,
  parseQuizRun,
  parseQuizVerdict,
  quizRefusal,
  quizResult,
  reopenGame,
  reviewQuestions,
  shareMessage,
  startAgain,
  stepEnd,
  verdictScroll,
  verdictTitle,
  wantedQuiz,
  type QuizGame,
  type QuizQuestion,
  type QuizRun,
  type QuizVerdict,
} from './quiz-game';

const NBSP = ' ';

/** Huit questions inventées : `juste1` est toujours la bonne réponse de la première. */
const question = (n: number, over: Partial<QuizQuestion> = {}): QuizQuestion => ({
  id: `q${n}`,
  prompt: `Question inventée ${n} ?`,
  emojis: null,
  shelf: 'cinema',
  choices: [`juste${n}`, `a${n}`, `b${n}`, `c${n}`],
  picked: null,
  right: null,
  fixed: false,
  good: null,
  note: null,
  ...over,
});

const run = (over: Partial<QuizRun> = {}, total = 8): QuizRun => ({
  id: 'r1',
  kind: 'daily',
  day: '2026-12-16',
  theme: null,
  level: null,
  step: null,
  name: null,
  work: null,
  bento: null,
  finished: false,
  score: null,
  questions: Array.from({ length: total }, (_, i) => question(i + 1)),
  ...over,
});

/** Une base de poche : elle corrige comme la vraie, pour jouer des parties entières. */
function base(start: QuizRun) {
  let state = start;
  return {
    get run() {
      return state;
    },
    answer(id: string, answer: string): QuizVerdict {
      const n = id.slice(1);
      const before = state.questions.find((q) => q.id === id);
      assert.ok(before);
      const right = answer === `juste${n}`;
      const first = before.right === null;
      const questions = state.questions.map((q) => {
        if (q.id !== id) return q;
        if (first) return { ...q, picked: answer, right, good: `juste${n}` };
        return { ...q, fixed: q.fixed || right };
      });
      const left = questions.filter((q) => q.right === null).length;
      const again = questions.filter((q) => q.right === false && !q.fixed).map((q) => q.id);
      const finished = left === 0 && again.length === 0;
      const score = questions.filter((q) => q.right).length;
      state = { ...state, questions, finished, score: finished ? score : null };
      return {
        counted: first ? 'first' : 'again',
        right,
        picked: answer,
        good: `juste${n}`,
        note: null,
        unanswered: left,
        again,
        finished,
        score: finished ? score : null,
      };
    },
  };
}

/** Joue la question à l'écran, juste ou non, et rend la partie avec son bilan. */
function play(game: QuizGame, server: ReturnType<typeof base>, right: boolean): QuizGame {
  const asked = currentQuestion(game);
  assert.ok(asked);
  const answer = asked.choices[right ? 0 : 1] ?? '';
  return applyVerdict(game, asked.id, server.answer(asked.id, answer));
}

describe('une partie de quiz', () => {
  it('sans faute : huit questions, et c’est fini', () => {
    const server = base(run());
    let game = openGame(server.run);
    for (let n = 1; n <= 8; n++) {
      assert.equal(currentQuestion(game)?.id, `q${n}`);
      assert.deepEqual(gameProgress(game), { at: n, total: 8, done: n - 1 });
      game = play(game, server, true);
      assert.equal(game.stage, 'verdict');
      assert.equal(gameProgress(game).done, n);
      assert.equal(nextLabel(game), n < 8 ? 'Question suivante' : 'Voir mon score');
      game = nextStep(game);
    }
    assert.equal(game.stage, 'done');
    const result = quizResult(game.run);
    assert.equal(result.score, 8);
    assert.equal(result.line, 'Sans une seule erreur. Chapeau.');
  });

  it('les ratées reviennent à la fin, jusqu’à la bonne réponse, sans changer le score', () => {
    const server = base(run());
    let game = openGame(server.run);
    for (let n = 1; n <= 8; n++) {
      game = play(game, server, n !== 3 && n !== 6);
      if (n === 8) assert.equal(nextLabel(game), 'Continuer');
      game = nextStep(game);
    }
    assert.equal(game.stage, 'again');
    assert.deepEqual(againMessage(game), {
      title: `Deux questions à${NBSP}rattraper`,
      message: 'On les rejoue, puis ton quiz est fini.',
      action: 'Les rejouer',
    });

    game = startAgain(game);
    assert.equal(currentQuestion(game)?.id, 'q3');
    assert.deepEqual(gameProgress(game), { at: 1, total: 2, done: 0 });
    game = nextStep(play(game, server, false));
    assert.equal(currentQuestion(game)?.id, 'q6');
    game = nextStep(play(game, server, true));
    // Encore ratée : elle revient seule.
    assert.equal(againMessage(game).title, `Une question à${NBSP}rattraper`);
    assert.equal(againMessage(game).action, 'La rejouer');
    game = play(startAgain(game), server, true);
    assert.equal(currentQuestion(game)?.id, 'q3');
    assert.equal(nextLabel(game), 'Voir mon score');
    game = nextStep(game);

    assert.equal(game.stage, 'done');
    const result = quizResult(game.run);
    assert.equal(result.score, 6);
    assert.deepEqual(result.cases, [true, true, false, true, true, false, true, true]);
    assert.equal(result.line, 'Six du premier coup, deux rattrapées.');
    // Ce qu'on avait dit la première fois reste écrit, pas ce qu'on a rattrapé.
    assert.equal(game.run.questions[2]?.picked, 'a3');
  });

  it('se reprend où on l’a laissée : une question, les ratées, ou la fin', () => {
    const server = base(run());
    let game = openGame(server.run);
    for (let n = 1; n <= 3; n++) game = nextStep(play(game, server, n !== 2));
    const back = openGame(server.run);
    assert.equal(back.stage, 'question');
    assert.equal(currentQuestion(back)?.id, 'q4');
    assert.deepEqual(gameProgress(back), { at: 4, total: 8, done: 3 });
    game = back;
    for (let n = 4; n <= 8; n++) game = nextStep(play(game, server, true));
    const caught = openGame(server.run);
    assert.equal(caught.stage, 'again');
    assert.deepEqual(caught.round.ids, ['q2']);
    nextStep(play(startAgain(caught), server, true));
    assert.equal(openGame(server.run).stage, 'done');
  });

  it('une réponse touchée et jamais partie ramène devant sa question', () => {
    const server = base(run());
    let game = openGame(server.run);
    for (let n = 1; n <= 3; n++) game = nextStep(play(game, server, n !== 2));
    assert.equal(currentQuestion(reopenGame(server.run, 'q4') ?? game)?.id, 'q4');
    assert.equal(reopenGame(server.run, 'ailleurs'), null);
    for (let n = 4; n <= 8; n++) game = nextStep(play(game, server, n !== 7));
    const again = reopenGame(server.run, 'q7');
    assert.ok(again);
    assert.equal(currentQuestion(again)?.id, 'q7');
    assert.deepEqual(gameProgress(again), { at: 2, total: 2, done: 1 });
    // La ratée d'avant reste à rattraper ensuite.
    assert.deepEqual(nextStep(play(again, server, true)).round.ids, ['q2']);
  });

  it('une réponse partie, l’app fermée avant son bilan : il revient, puis la suite', () => {
    const server = base(run());
    let game = openGame(server.run);
    for (let n = 1; n <= 3; n++) game = nextStep(play(game, server, n !== 2));
    for (const [id, right] of [
      ['q2', false],
      ['q3', true],
    ] as const) {
      const back = reopenGame(server.run, id);
      assert.ok(back);
      assert.equal(currentQuestion(back)?.id, id);
      const told = applyVerdict(back, id, {
        counted: 'already',
        right,
        picked: id === 'q2' ? 'x2' : 'a3',
        good: `a${id.slice(1)}`,
        note: null,
        unanswered: 5,
        again: ['q2'],
        finished: false,
        score: null,
      });
      assert.equal(isBehind(back, told.verdict!), false);
      assert.equal(currentQuestion(nextStep(told))?.id, 'q4');
    }
    // La dernière, juste : son bilan, puis les ratées.
    for (let n = 4; n <= 8; n++) game = nextStep(play(game, server, true));
    const last = reopenGame(server.run, 'q8');
    assert.equal(last?.round.kind, 'first');
    assert.equal(last && nextStep({ ...last, stage: 'verdict' }).stage, 'again');
  });

  it('un autre téléphone a répondu : la partie est à relire', () => {
    const server = base(run());
    const here = openGame(server.run);
    let there = openGame(server.run);
    for (let n = 1; n <= 5; n++) there = nextStep(play(there, server, true));
    const late: QuizVerdict = {
      counted: 'already',
      right: true,
      picked: 'juste1',
      good: 'juste1',
      note: null,
      unanswered: 3,
      again: [],
      finished: false,
      score: null,
    };
    const game = applyVerdict(here, 'q1', late);
    assert.equal(isBehind(game, late), true);
    assert.equal(currentQuestion(openGame(server.run))?.id, 'q6');
    const onTime = play(openGame(server.run), server, true);
    assert.ok(onTime.verdict);
    assert.equal(isBehind(onTime, onTime.verdict), false);
  });

  it('une question changée pendant qu’on la lit revient à la même place', () => {
    const server = base(run());
    const game = nextStep(play(openGame(server.run), server, true));
    const fresh = {
      ...server.run,
      questions: server.run.questions.map((q) =>
        q.id === 'q2' ? { ...q, prompt: 'Question corrigée ?' } : q,
      ),
    };
    const next = adoptRun(game, fresh);
    assert.equal(currentQuestion(next)?.prompt, 'Question corrigée ?');
    assert.deepEqual(gameProgress(next), { at: 2, total: 8, done: 1 });
  });

  it('une ratée changée pendant le rattrapage : on reste dessus', () => {
    const server = base(run({}, 3));
    let game = openGame(server.run);
    for (let n = 1; n <= 3; n++) game = nextStep(play(game, server, n === 1));
    game = nextStep(play(startAgain(game), server, true));
    assert.equal(currentQuestion(game)?.id, 'q3');
    const next = adoptRun(game, server.run);
    assert.equal(currentQuestion(next)?.id, 'q3');
    assert.deepEqual(gameProgress(next), { at: 2, total: 2, done: 1 });
  });

  it('une ratée retirée de la réserve ne se rattrape pas et ne bloque pas la fin', () => {
    const server = base(run({}, 2));
    let game = nextStep(play(openGame(server.run), server, false));
    // La base ne la compte plus parmi celles à rattraper.
    game = applyVerdict(game, 'q2', {
      ...server.answer('q2', 'juste2'),
      again: [],
      finished: true,
      score: 1,
    });
    assert.equal(nextLabel(game), 'Voir mon score');
    assert.equal(nextStep(game).stage, 'done');
  });

  it('une partie de sept questions, quand aucune remplaçante n’existe', () => {
    const server = base(run({}, 7));
    let game = openGame(server.run);
    for (let n = 1; n <= 7; n++) game = nextStep(play(game, server, n !== 7));
    game = nextStep(play(startAgain(game), server, true));
    const result = quizResult(game.run);
    assert.equal(result.total, 7);
    assert.equal(result.line, 'Six du premier coup, une rattrapée.');
  });
});

describe('ce que la base rend', () => {
  const raw = {
    run: {
      id: 'r1',
      kind: 'theme',
      day: null,
      theme: 'cinema',
      level: 2,
      step: 3,
      total: 2,
      finished: false,
      score: null,
      questions: [
        {
          id: 'q1',
          prompt: 'Inventée ?',
          emojis: null,
          level: 2,
          shelf: 'cinema',
          choices: ['a', 'b', 'c', 'd'],
          picked: 'a',
          right: false,
          fixed: false,
          good: 'b',
          note: 'Une phrase.',
        },
        {
          id: 'q2',
          prompt: 'Une autre ?',
          emojis: '🎈🏠',
          level: 2,
          shelf: null,
          choices: ['a', 'b', 'c', 'd'],
          picked: null,
          right: null,
          fixed: false,
        },
      ],
    },
  };

  it('une partie', () => {
    const parsed = parseQuizRun(raw);
    assert.equal(parsed?.level, 2);
    assert.equal(parsed?.step, 3);
    assert.equal(parsed?.questions[0]?.good, 'b');
    assert.equal(parsed?.questions[1]?.good, null);
    assert.equal(parsed?.questions[1]?.emojis, '🎈🏠');
  });

  it('une bonne réponse arrivée trop tôt ne se lit pas', () => {
    const [first, second] = raw.run.questions;
    const leaky = { run: { ...raw.run, questions: [first, { ...second, good: 'a', note: 'x' }] } };
    assert.equal(parseQuizRun(leaky)?.questions[1]?.good, null);
    assert.equal(parseQuizRun(leaky)?.questions[1]?.note, null);
  });

  it('illisible : rien, plutôt qu’une partie à moitié', () => {
    for (const bad of [
      null,
      {},
      { run: null },
      { run: { ...raw.run, questions: [] } },
      { run: { ...raw.run, questions: [{ id: 'q1' }] } },
      { run: { ...raw.run, id: '' } },
    ]) {
      assert.equal(parseQuizRun(bad), null);
    }
    assert.equal(parseQuizVerdict({ right: true, good: 'b' }), null);
    assert.equal(parseQuizVerdict({ counted: 'first', right: true }), null);
  });

  it('un refus se reconnaît, un refus inconnu non', () => {
    assert.equal(quizRefusal({ error: 'quiz_closed' }), 'quiz_closed');
    assert.equal(quizRefusal({ error: 'autre' }), null);
    assert.equal(quizRefusal(raw), null);
  });
});

describe('ce qui se dit', () => {
  it('le verdict', () => {
    assert.equal(verdictTitle({ right: true, good: 'Mario' }), `Bien vu${NBSP}!`);
    assert.equal(verdictTitle({ right: false, good: 'Mario' }), 'C’était Mario');
    assert.equal(verdictTitle({ right: false, good: '1985' }), 'C’était 1985');
    assert.equal(verdictTitle({ right: false, good: 'Unforgiven' }), 'C’était Unforgiven');
    // « C'était Des ballons » ne se dit pas.
    for (const good of ['Des ballons', 'À la plage', 'L’arc', 'Trouver un abri', 'Il dort'])
      assert.equal(verdictTitle({ right: false, good }), `Réponse${NBSP}: ${good}`);
  });

  it('la fin d’un quiz du jour et d’une étape', () => {
    const done = (rights: boolean[], over: Partial<QuizRun> = {}) =>
      run({
        finished: true,
        score: rights.filter(Boolean).length,
        questions: rights.map((right, i) => question(i + 1, { right, fixed: !right })),
        ...over,
      });
    const all = Array<boolean>(8).fill(true);
    const step = { kind: 'theme' as const, theme: 'cinema', level: 1 as const, step: 4, day: null };
    assert.equal(quizResult(done(all)).title, `Quiz du jour fini${NBSP}!`);
    assert.equal(quizResult(done(all, step)).title, `Étape 4, sans faute${NBSP}!`);
    assert.equal(quizResult(done([...all.slice(1), false], step)).title, `Étape 4 finie${NBSP}!`);
    const work = {
      ...step,
      kind: 'work' as const,
      work: { id: 'w', name: 'Breaking Bad' },
      step: 2,
    };
    assert.equal(quizResult(done(all, work)).title, `Breaking Bad, étape 2, sans faute${NBSP}!`);
    assert.equal(
      quizResult(done([...all.slice(1), false], work)).title,
      `Breaking Bad, étape 2 finie${NBSP}!`,
    );
    const bento = (mine: boolean, pseudo: string | null) => ({
      ...step,
      kind: 'bento' as const,
      bento: { id: 'b', mine, pseudo },
    });
    assert.equal(
      quizResult(done([...all.slice(1), false], bento(true, 'lea'))).title,
      `Le quiz de ton bento, fini${NBSP}!`,
    );
    assert.equal(
      quizResult(done(all, bento(false, 'lea'))).title,
      `Le quiz de @lea, sans faute${NBSP}!`,
    );
    // Le bento supprimé depuis : la partie se relit quand même.
    assert.equal(
      quizResult(done([...all.slice(1), false], { ...bento(false, null), bento: null })).title,
      `Le quiz du bento, fini${NBSP}!`,
    );
    assert.equal(
      quizResult(done([true, ...Array<boolean>(7).fill(false)])).line,
      'Une du premier coup, sept rattrapées.',
    );
    assert.equal(
      quizResult(done(Array<boolean>(8).fill(false))).line,
      'Aucune du premier coup, mais toutes rattrapées.',
    );
  });

  it('le message partagé : le score, pas les réponses', () => {
    const rights = [true, true, false, true, true, true, true, true];
    const daily = run({
      finished: true,
      score: 7,
      questions: rights.map((right, i) =>
        question(i + 1, { right, fixed: !right, good: `juste${i + 1}`, picked: `a${i + 1}` }),
      ),
    });
    const message = shareMessage(daily);
    assert.equal(
      message,
      'Quiz Bento Pop du 16 décembre\n7 sur 8\n🍙🍙🥢🍙🍙🍙🍙🍙\nbento-pop.com/quiz',
    );
    assert.ok(!/juste|inventée/i.test(message ?? ''));
    assert.ok(shareMessage({ ...daily, day: '2027-01-01' })?.includes('du 1er janvier'));
    for (const kind of ['theme', 'work', 'bento'] as const) {
      assert.equal(shareMessage({ ...daily, kind }), null, kind);
    }
  });

  it('les réponses à revoir : les ratées d’abord, rien de ce qu’on n’a pas joué', () => {
    const rights = [true, false, true, false, null];
    const half = run({ questions: rights.map((right, i) => question(i + 1, { right })) });
    assert.deepEqual(
      reviewQuestions(half).map((q) => q.id),
      ['q2', 'q4', 'q1', 'q3'],
    );
  });
});

describe('après une étape', () => {
  const theme = (over: Partial<QuizTheme['levels'][number]>[]): QuizTheme => ({
    key: 'cinema',
    kind: 'shelf',
    label: 'Cinéma',
    tint: 'ume',
    steps: 0,
    done: 0,
    lastAt: null,
    lastLevel: null,
    fresh: false,
    levels: over.map((l, i) => ({
      level: (i + 1) as 1 | 2 | 3,
      steps: 5,
      done: 0,
      best: [],
      started: [],
      names: [],
      soon: null,
      fresh: false,
      ...l,
    })),
  });

  const at = (heat: 1 | 2 | 3, step: number, name: string | null = null) => ({
    level: heat,
    step,
    name,
  });

  it('la suivante s’ouvre, même quand l’avancée n’est pas encore relue', () => {
    for (const done of [3, 4]) {
      assert.deepEqual(stepEnd(theme([{ done }]), at(1, 4), 8), {
        message: 'Cinéma, doux. L’étape 5 est ouverte.',
        next: { label: 'Étape 5', level: 1, step: 5 },
      });
    }
  });

  it('une étape rejouée ramène là où l’on en est, et garde le meilleur score', () => {
    const played = theme([{ done: 3, best: [{ score: 8, total: 8 }] }]);
    assert.deepEqual(stepEnd(played, at(1, 1), 5), {
      message: 'Cinéma, doux. Ton meilleur score reste 8 sur 8.',
      next: { label: 'Étape 4', level: 1, step: 4 },
    });
    assert.equal(stepEnd(played, at(1, 1), 8).message, 'Cinéma, doux. Tu en es à l’étape 4.');
  });

  it('un niveau fini mène au suivant, puis à rien', () => {
    const two = theme([{ done: 4 }, { done: 2 }]);
    assert.deepEqual(stepEnd(two, at(1, 5), 6), {
      message: 'Cinéma, doux. Toutes les étapes sont finies.',
      next: { label: 'Passer au niveau relevé', level: 2, step: 3 },
    });
    assert.equal(stepEnd(theme([{ done: 5 }, { done: 5 }]), at(2, 5), 6).next, null);
    assert.deepEqual(stepEnd(theme([{}]), at(3, 1), 6), { message: 'Cinéma, épicé.', next: null });
  });

  it('la dernière étape sortie annonce le jour de la suite (65-D4)', () => {
    const soon = { step: 6, name: null, day: '2027-02-04' };
    const path = theme([{ done: 5, best: [{ score: 8, total: 8 }], soon }, { done: 2 }]);
    assert.deepEqual(stepEnd(path, at(1, 5), 8), {
      message: 'Cinéma, doux. La suite arrive le jeudi 4\u00a0février.',
      next: { label: 'Passer au niveau relevé', level: 2, step: 3 },
    });
    // Rejouée moins bien, elle garde d'abord son meilleur score.
    assert.equal(
      stepEnd(path, at(1, 1), 5).message,
      'Cinéma, doux. Ton meilleur score reste 8 sur 8.',
    );
  });

  it('une étape nommée dit son nom, à la place du thème et du niveau (65-D3)', () => {
    const path = theme([{ done: 2 }]);
    assert.equal(
      stepEnd(path, at(1, 2, 'La Terre du Milieu'), 8).message,
      'La Terre du Milieu. L’étape 3 est ouverte.',
    );
    assert.equal(
      stepEnd(path, at(1, 2, 'Pas si vite\u00a0!'), 8).message,
      'Pas si vite\u00a0! L’étape 3 est ouverte.',
    );
  });
});

describe('l’écran de la question', () => {
  it('les réponses passent en liste au-delà de 28 signes', () => {
    assert.equal(answerLayout(['Sega', 'Nintendo']), 'grid');
    const signs = (n: number) => 'abcd '.repeat(8).slice(0, n - 1) + 'x';
    assert.equal(answerLayout([signs(22)]), 'grid');
    assert.equal(answerLayout([signs(23)]), 'grid-small');
    assert.equal(answerLayout([signs(28), 'Sega']), 'grid-small');
    assert.equal(answerLayout([signs(29), 'Sega']), 'list');
  });

  it('un mot trop long pour une demi-largeur aussi, il se couperait au milieu', () => {
    assert.equal(answerLayout(['Le ' + 'x'.repeat(11)]), 'grid');
    assert.equal(answerLayout(['Le ' + 'x'.repeat(12)]), 'grid-small');
    assert.equal(answerLayout(['Le ' + 'x'.repeat(14)]), 'list');
  });

  it('une réponse sur deux lignes se coupe en deux moitiés', () => {
    assert.equal(balancedAnswer('Les Dents de la mer', 190, 130), 'Les Dents\nde la mer');
    assert.equal(balancedAnswer('Sega', 40, 130), 'Sega');
    // Trois lignes, ou un seul mot : au texte de se débrouiller.
    assert.equal(balancedAnswer('Les Dents de la mer', 400, 130), 'Les Dents de la mer');
    assert.equal(balancedAnswer('Anticonstitutionnel', 200, 130), 'Anticonstitutionnel');
  });

  it('un verbe et son pronom ne se séparent pas, un nom composé peut l’être', () => {
    const glue = '-\u2060';
    assert.equal(gluedPrompt('Quel nez Popy a-t-il ?'), `Quel nez Popy a${glue}t${glue}il ?`);
    assert.equal(gluedPrompt('Qu’est-ce que Popy mange ?'), `Qu’est${glue}ce que Popy mange ?`);
    assert.equal(gluedPrompt('Où vont-elles ?'), `Où vont${glue}elles ?`);
    for (const prompt of ['Spider-Man', 'Un porte-onigiri', 'Demi-Célèbre', 'Popy mange quoi ?']) {
      assert.equal(gluedPrompt(prompt), prompt);
    }
  });

  it('le bilan ne cache pas le bento, ni la bonne réponse en texte agrandi', () => {
    const bento = { top: 8, height: 440, good: { top: 330, bottom: 418 } };
    // Un grand téléphone : tout tient, rien ne bouge.
    assert.equal(verdictScroll({ ...bento, frame: 760, panel: 220 }), 0);
    // Quelques points de trop : l'air y suffit.
    assert.equal(verdictScroll({ ...bento, frame: 678, panel: 220 }), 0);
    // L'iPhone SE : juste ce qu'il faut.
    assert.equal(verdictScroll({ ...bento, frame: 600, panel: 210 }), 74);
    // Un bento plus grand que l'écran : la bonne réponse se pose en haut.
    const tall = { top: 8, height: 900, good: { top: 400, bottom: 470 } };
    assert.equal(verdictScroll({ ...tall, frame: 600, panel: 420 }), 400);
  });

  it('l’adresse d’une partie : le quiz du jour, ou une étape', () => {
    assert.deepEqual(wantedQuiz({}), { kind: 'daily' });
    assert.deepEqual(wantedQuiz({ theme: 'cinema', level: '2', step: '4' }), {
      kind: 'theme',
      theme: 'cinema',
      level: 2,
      step: 4,
    });
    for (const bad of ['0', '-1', '1.5', 'x', undefined]) {
      const wanted = wantedQuiz({ theme: 'cinema', level: bad, step: bad });
      assert.deepEqual(wanted, { kind: 'theme', theme: 'cinema', level: 1, step: 1 }, bad);
    }
    const id = '35bda5b2-0000-4000-8000-000000000001';
    assert.deepEqual(wantedQuiz({ work: id, step: '3' }), { kind: 'work', work: id, step: 3 });
    assert.deepEqual(wantedQuiz({ work: id }), { kind: 'work', work: id, step: 1 });
    assert.deepEqual(wantedQuiz({ bento: id }), { kind: 'bento', bento: id });
    // Un lien abîmé ne part pas en erreur dans la base : le quiz du jour.
    assert.deepEqual(wantedQuiz({ work: 'breaking-bad' }), { kind: 'daily' });
    assert.deepEqual(wantedQuiz({ bento: [id, id] }), { kind: 'daily' });
  });

  it('compte les dessins d’une suite d’emojis', () => {
    for (const [emojis, count] of [
      ['🎈🏠', 2],
      ['🕷️🕸️👦', 3],
      ['👨‍👩‍👧', 1],
      ['👍🏽🎸', 2],
      ['🇫🇷🇯🇵', 2],
      ['1️⃣🐭', 2],
      ['🐭 👨‍🍳 🍝', 3],
      ['', 0],
    ] as const) {
      assert.equal(emojiCount(emojis), count, emojis);
    }
  });

  it('une réponse dit sa place, puis son sort, jamais par la seule couleur', () => {
    assert.equal(answerLabel('Sega', 1, 4, 'idle'), 'Sega, réponse 2 sur 4');
    assert.equal(answerLabel('Sega', 1, 4, 'sent'), 'Sega, réponse 2 sur 4, ta réponse');
    assert.equal(answerLabel('Sega', 1, 4, 'right'), 'Sega, réponse 2 sur 4, la bonne réponse');
    assert.equal(answerLabel('Sega', 1, 4, 'wrong'), 'Sega, réponse 2 sur 4, ta réponse, fausse');
  });
});
