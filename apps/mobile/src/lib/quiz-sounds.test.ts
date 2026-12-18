import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  applyVerdict,
  currentQuestion,
  nextStep,
  openGame,
  startAgain,
  type QuizGame,
  type QuizQuestion,
  type QuizRun,
} from './quiz-game';
import {
  nextMoment,
  quizFeel,
  soundsAhead,
  stillRinging,
  streakSound,
  type QuizMoment,
  type QuizSound,
} from './quiz-sounds';

const question = (id: string, right: boolean | null = null): QuizQuestion => ({
  id,
  prompt: `Question ${id}`,
  emojis: null,
  shelf: null,
  choices: ['a', 'b', 'c', 'd'],
  picked: right === null ? null : right ? 'a' : 'b',
  right,
  fixed: false,
  good: right === null ? null : 'a',
  note: null,
});

const run = (questions: QuizQuestion[], finished = false): QuizRun => ({
  id: 'partie',
  kind: 'daily',
  day: '2026-12-16',
  theme: null,
  level: null,
  step: null,
  name: null,
  work: null,
  bento: null,
  finished,
  score: null,
  questions,
});

const fresh = (count: number) =>
  run(Array.from({ length: count }, (_, index) => question(`q${index + 1}`)));

/** Joue une partie entière, et rend ce qu'on entend. `plan` : juste, ou faux. */
function listen(start: QuizRun, plan: boolean[]): (QuizSound | null)[] {
  const heard: (QuizSound | null)[] = [];
  let moment: QuizMoment | null = null;
  const show = (game: QuizGame) => {
    const next = nextMoment(moment, game);
    // Ce qui sonne était chargé d'avance, sauf au tout début.
    if (next.sound) assert.ok(soundsAhead(moment).includes(next.sound), `${next.sound} en retard`);
    moment = next.moment;
    heard.push(next.sound);
    return game;
  };
  let game = show(openGame(start));
  for (const right of plan) {
    if (game.stage === 'again') game = show(startAgain(game));
    const asked = currentQuestion(game);
    assert.ok(asked);
    const missed = game.run.questions
      .filter((q) => (q.id === asked.id ? !right : q.right === false && !q.fixed))
      .map((q) => q.id);
    const unanswered = game.run.questions.filter((q) => q.right === null && q.id !== asked.id);
    const finished = unanswered.length === 0 && missed.length === 0;
    game = show(
      applyVerdict(game, asked.id, {
        counted: game.round.kind === 'first' ? 'first' : 'again',
        right,
        picked: right ? 'a' : 'b',
        good: 'a',
        note: null,
        again: missed,
        unanswered: unanswered.length,
        finished,
        score: null,
      }),
    );
    game = show(nextStep(game));
  }
  return heard;
}

describe('les sons du quiz (§3.5)', () => {
  it('une partie sans faute monte les huit marches, puis le sans-faute', () => {
    const heard = listen(fresh(8), Array(8).fill(true));
    assert.equal(heard[0], 'depart');
    assert.deepEqual(
      heard.filter((sound) => sound?.startsWith('juste')),
      [1, 2, 3, 4, 5, 6, 7, 8].map((step) => `juste-${step}`),
    );
    assert.equal(heard.filter((sound) => sound === 'suivante').length, 7);
    assert.equal(heard.at(-1), 'sansfaute');
  });

  it('une erreur remet en bas, la rattrapée aussi reprend à la première marche', () => {
    assert.deepEqual(listen(fresh(3), [true, true, false, true]), [
      'depart',
      'juste-1',
      'suivante',
      'juste-2',
      'suivante',
      'rate',
      'rattrape',
      'suivante',
      'juste-1',
      'fini',
    ]);
  });

  it('les marches continuent d’une rattrapée à l’autre, et la huitième se répète', () => {
    const heard = listen(fresh(10), [false, ...Array(9).fill(true), true]);
    assert.deepEqual(
      heard.filter((sound) => sound?.startsWith('juste')),
      [1, 2, 3, 4, 5, 6, 7, 8, 8, 8].map((step) => `juste-${step}`),
    );
  });

  it('une partie reprise retrouve sa marche', () => {
    const left = run([
      question('q1', false),
      question('q2', true),
      question('q3', true),
      question('q4'),
      question('q5'),
    ]);
    assert.equal(listen(left, [true])[1], 'juste-3');
    const { moment } = nextMoment(null, openGame(left));
    assert.equal(moment.streak, 2);
  });

  it('une partie déjà finie se rouvre en silence', () => {
    const over = openGame(run([question('q1', true)], true));
    const { sound, moment } = nextMoment(null, over);
    assert.equal(sound, null);
    assert.deepEqual(soundsAhead(moment), []);
  });

  it('rien ne sonne quand la question change de version, ou quand l’envoi tarde', () => {
    const game = openGame(fresh(2));
    const { moment } = nextMoment(null, game);
    assert.equal(nextMoment(moment, game).sound, null);
    assert.equal(nextMoment(moment, { ...game }).sound, null);
  });

  it('« Raté » vibre plus doucement qu’une bonne réponse', () => {
    assert.equal(quizFeel('rate'), 'soft');
    assert.equal(quizFeel('juste-4'), 'success');
    assert.equal(quizFeel('touche'), 'tap');
  });
});

describe('streakSound', () => {
  it('monte d’une note par case, et recommence avec la boîte suivante', () => {
    assert.equal(streakSound(1), 'serie-1');
    assert.equal(streakSound(7), 'serie-7');
    assert.equal(streakSound(8), 'serie-1');
    assert.equal(streakSound(100), 'serie-2');
  });

  it('la boîte pleine et la capsule vibrent plus fort qu’une bouchée', () => {
    assert.equal(quizFeel(streakSound(4)), 'medium');
    assert.equal(quizFeel(streakSound(14)), 'success');
    assert.equal(quizFeel('capsule'), 'success');
  });
});

describe('les fichiers des sons', () => {
  const dir = join(__dirname, '..', '..', 'assets', 'sounds', 'quiz');

  it('les quinze du 58, les huit du 59, et pas plus de 480 Ko en tout (D21)', () => {
    const files = readdirSync(dir).filter((file) => file.endsWith('.m4a'));
    const expected: QuizSound[] = [
      'touche',
      'depart',
      'juste-1',
      'juste-2',
      'juste-3',
      'juste-4',
      'juste-5',
      'juste-6',
      'juste-7',
      'juste-8',
      'rate',
      'suivante',
      'rattrape',
      'fini',
      'sansfaute',
      'serie-1',
      'serie-2',
      'serie-3',
      'serie-4',
      'serie-5',
      'serie-6',
      'serie-7',
      'capsule',
    ];
    assert.deepEqual(files.sort(), expected.map((name) => `${name}.m4a`).sort());
    const weight = files.reduce((sum, file) => sum + statSync(join(dir, file)).size, 0);
    assert.ok(weight < 480_000, `${weight} octets`);
  });
});

describe('stillRinging', () => {
  it("garde un son parti à l'instant, même quand iOS ne le dit pas encore", () => {
    assert.equal(stillRinging(0, false), true);
    assert.equal(stillRinging(60, false), true);
  });
  it('suit ensuite ce que dit le téléphone', () => {
    assert.equal(stillRinging(900, true), true);
    assert.equal(stillRinging(900, false), false);
  });
});
