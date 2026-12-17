import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { icons } from '@/design/icons';
import {
  QUIZ_SHELVES,
  QUIZ_TINTS,
  dailyCard,
  homeThemes,
  levelLabel,
  levelProgress,
  openingLevel,
  parseQuizHome,
  quizDayTitle,
  quizSteps,
  quizThemeIcon,
  stepLabel,
  themeProgress,
  type QuizDaily,
  type QuizLevel,
  type QuizTheme,
} from './quiz';

const daily = {
  day: '2026-12-16',
  run: null,
  answered: 0,
  total: 8,
  finished: false,
  score: null,
} satisfies QuizDaily;

const level = (over: Partial<QuizLevel> = {}): QuizLevel => ({
  level: 1,
  steps: 4,
  done: 0,
  best: [],
  started: [],
  ...over,
});

const theme = (key: string, over: Partial<QuizTheme> = {}): QuizTheme => ({
  key,
  kind: 'shelf',
  label: key,
  tint: 'ume',
  steps: 4,
  done: 0,
  lastAt: null,
  lastLevel: null,
  levels: [level()],
  ...over,
});

const raw = {
  open: true,
  daily: { day: '2026-12-16', run: 'r1', answered: 3, total: 8, finished: false, score: null },
  themes: [
    {
      key: 'cinema',
      kind: 'shelf',
      label: 'Cinéma',
      tint: 'ume',
      last_at: '2026-12-16T09:00:00Z',
      last_level: 2,
      steps: 6,
      done: 2,
      levels: [
        {
          level: 1,
          steps: 4,
          done: 2,
          best: [
            { score: 8, total: 8 },
            { score: 6, total: 8 },
          ],
          started: [{ step: 3, answered: 2 }],
        },
        { level: 2, steps: 2, done: 0, best: [], started: [] },
        { level: 3, steps: 0, done: 0, best: [], started: [] },
      ],
    },
  ],
  next: { key: 'cosplay', kind: 'angle', label: 'Cosplay', tint: null },
};

describe('la page Quiz rendue par la base', () => {
  it('se lit, et un niveau sans étape ne se montre pas (D4)', () => {
    const home = parseQuizHome(raw);
    assert.ok(home?.open);
    assert.equal(home.daily.answered, 3);
    const [cinema] = home.themes;
    assert.ok(cinema);
    assert.deepEqual(
      cinema.levels.map((l) => l.level),
      [1, 2],
    );
    assert.equal(cinema.steps, 6);
    assert.equal(cinema.done, 2);
    assert.equal(cinema.lastLevel, 2);
    assert.deepEqual(cinema.levels[0]?.started, [{ step: 3, answered: 2 }]);
    assert.equal(home.next?.label, 'Cosplay');
    assert.equal(home.next?.tint, null);
  });

  it('éteinte, ne dit que ça', () => {
    assert.deepEqual(parseQuizHome({ open: false }), { open: false });
  });

  it('illisible, est une panne, jamais une page vide', () => {
    for (const bad of [
      null,
      'oui',
      [],
      {},
      { open: true },
      { open: true, daily: { day: 'hier' } },
    ]) {
      assert.equal(parseQuizHome(bad), null);
    }
  });

  it('perd un thème illisible sans perdre les autres', () => {
    const home = parseQuizHome({
      ...raw,
      themes: [
        { key: 'sans_nom', levels: raw.themes[0]?.levels },
        { key: 'sans_niveau', label: 'Vide', levels: [] },
        'n’importe quoi',
        ...raw.themes,
      ],
      next: 'rien',
    });
    assert.ok(home?.open);
    assert.deepEqual(
      home.themes.map((t) => t.key),
      ['cinema'],
    );
    assert.equal(home.next, null);
  });

  it('ne croit pas une avancée impossible', () => {
    const home = parseQuizHome({
      ...raw,
      themes: [{ ...raw.themes[0], tint: 'vert', levels: [{ level: 1, steps: 2, done: 9 }] }],
    });
    assert.ok(home?.open);
    assert.equal(home.themes[0]?.done, 2);
    assert.equal(home.themes[0]?.tint, null);
  });
});

describe('le quiz du jour', () => {
  it('se date à l’heure de Paris, quel que soit le fuseau du téléphone', () => {
    const zone = process.env.TZ;
    try {
      for (const tz of ['Europe/Paris', 'America/Los_Angeles', 'Pacific/Auckland']) {
        process.env.TZ = tz;
        assert.equal(quizDayTitle('2026-12-16'), 'Mercredi 16 décembre');
        assert.equal(quizDayTitle('2027-01-01'), 'Vendredi 1er janvier');
      }
    } finally {
      if (zone === undefined) delete process.env.TZ;
      else process.env.TZ = zone;
    }
  });

  it('se joue, se reprend, puis attend le suivant', () => {
    assert.deepEqual(dailyCard(daily), {
      state: 'new',
      message: '8\u00a0questions, 2\u00a0minutes. Les mêmes pour tout le monde.',
      action: 'Jouer',
    });
    const started = dailyCard({ ...daily, run: 'r', answered: 3 });
    assert.equal(started.state, 'started');
    assert.match(started.message, /question\u00a04\./);
    const catching = dailyCard({ ...daily, run: 'r', answered: 8 });
    assert.match(catching.message, /ratées à rattraper/);
    assert.deepEqual(dailyCard({ ...daily, run: 'r', answered: 8, finished: true, score: 7 }), {
      state: 'done',
      result: 'Fini : 7 sur 8',
      message: 'Le prochain arrive à minuit.',
    });
  });

  it('montre sept rayons, chacun sa teinte', () => {
    assert.equal(QUIZ_SHELVES.length, 7);
    assert.equal(new Set(QUIZ_SHELVES.map((s) => s.tint)).size, QUIZ_TINTS.length);
  });
});

describe('les thèmes', () => {
  it('ont une icône de l’app, même ceux que l’équipe inventera', () => {
    for (const key of [...QUIZ_SHELVES.map((s) => s.key), 'emojis', 'cosplay', 'qui_a_dit']) {
      assert.ok(quizThemeIcon(key) in icons, key);
      assert.notEqual(quizThemeIcon(key), 'lightbulb', key);
    }
    assert.equal(quizThemeIcon('un_angle_de_2027'), 'lightbulb');
  });

  it('mettent le dernier joué en tête, et gardent l’ordre des autres', () => {
    const themes = [
      theme('a'),
      theme('b', { lastAt: '2026-12-14T09:00:00Z' }),
      theme('c', { lastAt: '2026-12-16T09:00:00Z' }),
      theme('d'),
    ];
    assert.deepEqual(
      homeThemes(themes).map((t) => t.key),
      ['c', 'a', 'b', 'd'],
    );
    assert.deepEqual(
      homeThemes([theme('a'), theme('b')]).map((t) => t.key),
      ['a', 'b'],
    );
  });

  it('disent où l’on en est, au singulier comme au pluriel', () => {
    assert.equal(themeProgress({ done: 0, steps: 1 }), '1 étape');
    assert.equal(themeProgress({ done: 0, steps: 16 }), '16 étapes');
    assert.equal(themeProgress({ done: 1, steps: 16 }), '1 étape finie sur 16');
    assert.equal(themeProgress({ done: 4, steps: 24 }), '4 étapes finies sur 24');
    assert.equal(levelProgress({ done: 0, steps: 4 }), '4 étapes');
    assert.equal(levelProgress({ done: 3, steps: 10 }), '3 sur 10');
    assert.equal(
      levelLabel(level({ level: 2, done: 1, steps: 10 })),
      'Relevé, 1 étape finie sur 10',
    );
  });
});

describe('un thème', () => {
  const levels = [level(), level({ level: 2 }), level({ level: 3 })];

  it('s’ouvre sur le piment choisi ici, puis joué ici, puis choisi ailleurs, puis le plus doux', () => {
    assert.equal(openingLevel({ levels, lastLevel: 2 }, 3, 1)?.level, 3);
    assert.equal(openingLevel({ levels, lastLevel: 2 }, undefined, 3)?.level, 2);
    assert.equal(openingLevel({ levels, lastLevel: null }, undefined, 3)?.level, 3);
    assert.equal(openingLevel({ levels, lastLevel: null }, undefined, undefined)?.level, 1);
    // Un piment que le thème n'a pas ne compte pas.
    assert.equal(openingLevel({ levels: [level({ level: 2 })], lastLevel: 1 }, 3, 1)?.level, 2);
    assert.equal(openingLevel({ levels: [], lastLevel: null }, undefined, undefined), null);
  });

  it('ouvre ses étapes dans l’ordre, finies ou pas sans faute (D5)', () => {
    const path = quizSteps(
      level({
        done: 2,
        best: [
          { score: 8, total: 8 },
          { score: 2, total: 8 },
        ],
      }),
    );
    assert.deepEqual(
      path.map((s) => [s.state, s.action, s.detail]),
      [
        ['done', 'Rejouer', '8 sur 8'],
        ['done', 'Rejouer', '2 sur 8'],
        ['open', 'Jouer', '8 questions'],
        ['locked', null, 'Après l’étape 3'],
      ],
    );
    assert.deepEqual(path.map(stepLabel), [
      'Étape 1, finie, 8 sur 8',
      'Étape 2, finie, 2 sur 8',
      'Étape 3, 8 questions',
      'Étape 4, fermée, après l’étape 3',
    ]);
  });

  it('reprend une étape commencée, neuve ou rejouée', () => {
    const path = quizSteps(
      level({
        done: 1,
        best: [{ score: 5, total: 8 }],
        started: [
          { step: 1, answered: 8 },
          { step: 2, answered: 4 },
        ],
      }),
    );
    assert.deepEqual(
      path.slice(0, 2).map((s) => [s.state, s.action, s.detail]),
      [
        ['done', 'Reprendre', 'Tes ratées à rattraper'],
        ['open', 'Reprendre', 'Tu en es à la question\u00a05'],
      ],
    );
  });

  it('prévient au premier quiz épicé', () => {
    assert.match(quizSteps(level({ level: 3 }))[0]?.detail ?? '', /par cœur/);
    assert.doesNotMatch(quizSteps(level({ level: 2 }))[0]?.detail ?? '', /par cœur/);
  });

  it('tout fini, n’a plus d’étape à ouvrir', () => {
    const path = quizSteps(level({ steps: 2, done: 2, best: [{ score: 8, total: 8 }] }));
    assert.ok(path.every((s) => s.state === 'done'));
    // Un score perdu ne vide pas la ligne.
    assert.equal(path[1]?.detail, 'Finie');
  });
});
