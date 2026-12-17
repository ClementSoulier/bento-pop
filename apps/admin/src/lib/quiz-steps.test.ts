import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  aheadSentence,
  canUndo,
  fieldsOf,
  freeSentence,
  instantOf,
  moveQuestion,
  movedSentences,
  nextRelease,
  onMoment,
  placeSentence,
  playersText,
  rankAt,
  releaseChoice,
  releaseMoment,
  releaseText,
  releaseWeeks,
  stepAlert,
  stepDetail,
  stepTitle,
  themeNext,
  themeState,
  themeSummary,
  type QuizBoardTheme,
  type QuizRelease,
  type QuizStepChoice,
  type QuizStepMove,
  type QuizThemeJson,
  type QuizThemeStep,
} from './quiz-steps';

// Thèmes et étapes inventés : le dépôt est public.
const TAG = { key: 'emojis', kind: 'angle', label: 'Emojis', tint: null } as const;

const theme = (change: Partial<QuizBoardTheme>): QuizBoardTheme => ({
  ...TAG,
  position: 1,
  opens_at: null,
  open: false,
  online: 0,
  planned: 0,
  opening: 0,
  drafts: 0,
  complete: 0,
  next_at: null,
  missing: 0,
  ...change,
});

const release = (at: string, change: Partial<QuizRelease> = {}): QuizRelease => ({
  theme: TAG,
  at,
  id: `etape-${at}`,
  level: 1,
  step: 4,
  name: null,
  missing: 0,
  steps: null,
  ...change,
});

const step = (change: Partial<QuizThemeStep>): QuizThemeStep => ({
  id: 'a',
  step: 1,
  name: null,
  state: 'online',
  released_at: '2026-12-17T11:00:00+00:00',
  at: '2026-12-17T11:00:00+00:00',
  repaired_at: null,
  questions: 8,
  ready: 8,
  played: false,
  players: 0,
  average: null,
  ...change,
});

describe('les dates d’une sortie', () => {
  it('s’écrivent à l’heure de Paris, été comme hiver', () => {
    assert.equal(releaseMoment('2027-01-07T17:00:00+00:00'), 'Jeudi 7 janvier, 18 h');
    assert.equal(releaseMoment('2027-04-08T16:30:00+00:00'), 'Jeudi 8 avril, 18 h 30');
    assert.equal(onMoment('2027-04-08T16:30:00+00:00'), 'le jeudi 8 avril, 18 h 30');
    // Minuit passé à Paris, pas encore en temps universel.
    assert.equal(releaseMoment('2027-01-07T23:15:00+00:00'), 'Vendredi 8 janvier, 0 h 15');
  });

  it('font l’aller-retour avec les deux champs du formulaire', () => {
    for (const iso of ['2027-01-07T17:00:00.000Z', '2027-07-01T16:00:00.000Z']) {
      assert.equal(instantOf(fieldsOf(iso)), iso);
    }
    assert.equal(instantOf({ day: '', time: '18:00' }), null);
    assert.equal(instantOf({ day: '2027-01-07', time: '' }), null);
  });
});

describe('la date proposée', () => {
  const now = new Date('2026-12-17T11:00:00Z'); // un jeudi, midi à Paris

  it('est le prochain jeudi à 18 h', () => {
    assert.deepEqual(nextRelease([], now), { day: '2026-12-17', time: '18:00' });
    assert.deepEqual(nextRelease([], new Date('2026-12-17T17:00:00Z')), {
      day: '2026-12-24',
      time: '18:00',
    });
    assert.deepEqual(nextRelease([], new Date('2026-12-18T09:00:00Z')), {
      day: '2026-12-24',
      time: '18:00',
    });
  });

  it('vient après la dernière étape du niveau, jamais avant aujourd’hui', () => {
    assert.deepEqual(nextRelease(['2027-02-04T17:00:00+00:00', '2027-01-07T17:00:00+00:00'], now), {
      day: '2027-02-11',
      time: '18:00',
    });
    assert.deepEqual(nextRelease(['2026-01-01T17:00:00+00:00'], now), {
      day: '2026-12-17',
      time: '18:00',
    });
  });

  it('passe à l’heure d’été sans glisser', () => {
    assert.deepEqual(nextRelease(['2027-03-25T17:00:00+00:00'], now), {
      day: '2027-04-01',
      time: '18:00',
    });
  });
});

describe('un thème dans la liste', () => {
  it('dit s’il est ouvert', () => {
    assert.equal(themeState({ open: true, opens_at: '2026-12-17T11:00:00Z' }).label, 'Ouvert');
    assert.equal(
      themeState({ open: false, opens_at: '2027-01-14T17:00:00Z' }).label,
      'Ouvre le 14 janvier',
    );
    assert.equal(themeState({ open: false, opens_at: null }).label, 'Fermé');
  });

  it('dit sa prochaine sortie, ou ce qui lui manque', () => {
    assert.equal(themeNext(theme({ next_at: '2027-01-07T17:00:00Z' })), 'Jeudi 7 janvier');
    assert.equal(themeNext(theme({ open: true, complete: 9 })), 'Rien de prévu');
    assert.equal(themeNext(theme({ complete: 3 })), 'Prêt à ouvrir');
    assert.equal(themeNext(theme({ complete: 2 })), '2 étapes prêtes, il en faut 3');
    assert.equal(themeNext(theme({ complete: 1 })), '1 étape prête, il en faut 3');
    assert.equal(themeNext(theme({})), 'Aucune étape prête');
  });

  it('résume ses étapes', () => {
    const of = (...states: QuizThemeStep['state'][]): QuizThemeJson => ({
      ...TAG,
      opens_at: null,
      open: false,
      levels: [{ level: 1, free: 0, steps: states.map((state) => step({ state })) }],
    });
    assert.equal(themeSummary(of()), 'Aucune étape pour l’instant.');
    assert.equal(themeSummary(of('draft')), '1 brouillon.');
    assert.equal(
      themeSummary(of('online', 'online', 'planned', 'draft', 'draft')),
      '2 étapes en ligne, 1 programmée, 2 brouillons.',
    );
    assert.equal(themeSummary(of('opening', 'opening')), '2 étapes prêtes.');
  });
});

describe('ce qui arrive', () => {
  it('garde les semaines vides entre la première et la dernière sortie', () => {
    const weeks = releaseWeeks([
      release('2027-01-07T17:00:00Z'),
      release('2027-01-07T18:00:00Z'),
      release('2027-01-28T17:00:00Z'),
    ]);
    assert.deepEqual(
      weeks.map((w) => [w.title, w.releases.length]),
      [
        ['Jeudi 7 janvier', 2],
        ['Semaine du 11 janvier', 0],
        ['Semaine du 18 janvier', 0],
        ['Jeudi 28 janvier', 1],
      ],
    );
  });

  it('fait deux colonnes de deux jours d’une même semaine', () => {
    const weeks = releaseWeeks([
      release('2027-01-05T17:00:00Z'),
      release('2027-01-07T17:00:00Z'),
      release('2027-01-14T17:00:00Z'),
    ]);
    assert.deepEqual(
      weeks.map((w) => w.title),
      ['Mardi 5 janvier', 'Jeudi 7 janvier', 'Jeudi 14 janvier'],
    );
    assert.deepEqual(releaseWeeks([]), []);
  });

  it('dit combien d’avance il reste', () => {
    const now = new Date('2026-12-17T11:00:00Z');
    assert.deepEqual(aheadSentence([release('2027-03-18T17:00:00Z')], now), {
      text: '13 semaines d’avance, jusqu’au jeudi 18 mars.',
      short: false,
    });
    assert.deepEqual(aheadSentence([release('2027-01-07T17:00:00Z')], now), {
      text: '3 semaines d’avance, jusqu’au jeudi 7 janvier.',
      short: true,
    });
    assert.equal(
      aheadSentence([release('2026-12-21T17:00:00Z')], now).text,
      'Moins d’une semaine d’avance, jusqu’au lundi 21 décembre.',
    );
    assert.equal(aheadSentence([], now).short, true);
  });

  it('nomme une étape, ou le thème qui ouvre', () => {
    assert.deepEqual(releaseText(release('x', { name: 'Les capes' })), {
      title: 'Emojis, étape 4',
      detail: 'Les capes',
    });
    assert.deepEqual(releaseText(release('x', { id: null, step: null, steps: 7 })), {
      title: 'Emojis',
      detail: 'Le thème ouvre, avec 7 étapes',
    });
    assert.equal(
      releaseText(release('x', { id: null, step: null, steps: 2 })).detail,
      'Le thème ouvre, avec 2 étapes, il en faudrait trois',
    );
  });
});

describe('une étape dans sa colonne', () => {
  it('s’appelle par son nom, sinon par son numéro', () => {
    assert.equal(stepTitle({ name: 'Les capes', step: 4 }), 'Les capes');
    assert.equal(stepTitle({ name: null, step: 4 }), 'Étape 4');
    assert.equal(stepTitle({ name: null, step: null }), 'Sans nom');
  });

  it('dit ce qu’on en sait', () => {
    assert.equal(playersText({ played: false, players: 0, average: null }), 'Pas encore jouée');
    assert.equal(
      playersText({ played: true, players: 0, average: null }),
      'Commencée, pas encore finie',
    );
    assert.equal(playersText({ played: true, players: 12, average: 6.9 }), '12 joueurs, 6,9 sur 8');
    assert.equal(playersText({ played: true, players: 1, average: 8 }), '1 joueur, 8 sur 8');
  });

  it('dit quand elle sort', () => {
    const planned = step({ state: 'planned', released_at: '2027-01-07T17:00:00+00:00' });
    assert.equal(stepDetail(planned, '2026-12-17T11:00:00+00:00'), 'Jeudi 7 janvier, 18 h');
    assert.equal(stepDetail(planned, '2027-01-14T17:00:00+00:00'), 'À l’ouverture du thème');
    assert.equal(stepDetail(step({ state: 'opening' }), null), 'Attend l’ouverture du thème');
    assert.equal(stepDetail(step({ state: 'draft', ready: 3 }), null), '3 questions sur 8');
    assert.equal(stepDetail(step({ state: 'draft', ready: 1 }), null), '1 question sur 8');
    assert.equal(stepDetail(step({ state: 'draft' }), null), 'Complète, sans date');
    assert.equal(stepDetail(step({}), null), 'Pas encore jouée');
  });

  it('signale une question qui manque, ou remplacée toute seule', () => {
    assert.equal(stepAlert(step({})), null);
    assert.equal(stepAlert(step({ state: 'draft', ready: 2 })), null);
    assert.deepEqual(stepAlert(step({ ready: 7 })), {
      urgent: true,
      text: 'Il manque une question, aucune libre pour la remplacer',
    });
    assert.deepEqual(stepAlert(step({ repaired_at: '2026-12-18T09:00:00Z' })), {
      urgent: false,
      text: 'Une question remplacée toute seule',
    });
  });

  it('dit combien de questions écrire pour la suivante', () => {
    assert.equal(
      freeSentence(0),
      'Aucune question libre. Huit nouvelles feraient une étape de plus.',
    );
    assert.equal(freeSentence(3), '3 questions libres. Cinq nouvelles feraient une étape de plus.');
    assert.equal(freeSentence(7), '7 questions libres. Une nouvelle ferait une étape de plus.');
    assert.equal(freeSentence(17), '17 questions libres, de quoi faire 2 étapes de plus.');
  });
});

describe('construire une étape', () => {
  it('sait ce qui est choisi', () => {
    const now = new Date('2026-12-17T11:00:00Z');
    assert.equal(releaseChoice({ released_at: null }, now), 'draft');
    assert.equal(releaseChoice({ released_at: '2027-01-07T17:00:00Z' }, now), 'date');
    assert.equal(releaseChoice({ released_at: '2026-12-01T17:00:00Z' }, now), 'now');
  });

  it('annonce le numéro qu’elle prendrait', () => {
    const others = ['2026-12-17T11:00:00Z', '2027-01-07T17:00:00Z', '2027-02-04T17:00:00Z'];
    assert.equal(rankAt(others, '2027-01-14T17:00:00Z'), 3);
    assert.equal(rankAt(others, '2027-03-01T17:00:00Z'), 4);
    // Le même instant : après celle qui y était déjà.
    assert.equal(rankAt(others, '2027-01-07T17:00:00Z'), 3);
    assert.equal(rankAt([], '2027-01-07T17:00:00Z'), 1);
  });

  it('déplace une question d’un rang, sans sortir de la liste', () => {
    assert.deepEqual(moveQuestion(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b']);
    assert.deepEqual(moveQuestion(['a', 'b', 'c'], 'a', 1), ['b', 'a', 'c']);
    assert.deepEqual(moveQuestion(['a', 'b', 'c'], 'a', -1), ['a', 'b', 'c']);
    assert.deepEqual(moveQuestion(['a', 'b', 'c'], 'x', 1), ['a', 'b', 'c']);
  });
});

describe('prendre une question', () => {
  type Place = NonNullable<QuizStepChoice['place']>;
  const place = (change: Partial<Place>): Place => ({
    theme: 'Emojis',
    level: 1,
    step: 6,
    name: null,
    state: 'planned',
    at: '2027-02-25T17:00:00+00:00',
    effect: 'swap',
    ...change,
  });
  const of = (p: Place | null, theme = 'Emojis') => placeSentence({ place: p }, theme);

  it('dit si elle est libre, et ce que la prendre change', () => {
    assert.deepEqual(of(null), { tone: 'free', text: 'Libre' });
    assert.deepEqual(of(place({})), {
      tone: 'taken',
      text: 'Prévue dans l’étape 6, le 25 février. Les deux questions s’échangeront.',
    });
    assert.equal(
      of(place({ effect: 'refill' }), 'Cinéma').text,
      'Prévue dans l’étape 6 de «\u00a0Emojis\u00a0», le 25 février. Une autre prendra sa place là-bas.',
    );
    assert.equal(
      of(place({ effect: 'leave', state: 'draft', step: null, at: null })).text,
      'Dans un brouillon. Elle le quittera.',
    );
  });

  it('prévient quand une étape datée y perdrait sa sortie', () => {
    assert.deepEqual(of(place({ effect: 'undate' })), {
      tone: 'costly',
      text: 'Prévue dans l’étape 6, le 25 février. Aucune ne peut l’y remplacer\u00a0: cette étape redeviendra un brouillon.',
    });
  });

  it('ne propose pas celle qui est déjà en ligne', () => {
    assert.deepEqual(of(place({ state: 'online', step: 2, effect: null }), 'Cinéma'), {
      tone: 'closed',
      text: 'Déjà en ligne dans l’étape 2 de «\u00a0Emojis\u00a0»',
    });
  });

  const move = (change: Partial<QuizStepMove>): QuizStepMove => ({
    id: 'b',
    theme: 'Emojis',
    level: 1,
    step: 6,
    name: null,
    question: 'x',
    undated: false,
    ...change,
  });

  it('raconte ce qui a bougé ailleurs', () => {
    assert.deepEqual(
      movedSentences(
        [
          move({}),
          move({ id: 'c', question: null, undated: true }),
          move({ id: 'd', question: null, step: null, name: 'Les capes' }),
        ],
        'Cinéma',
      ),
      [
        'L’étape 6 de «\u00a0Emojis\u00a0» a reçu une autre question.',
        'L’étape 6 de «\u00a0Emojis\u00a0» est redevenue un brouillon\u00a0: il lui manque une question.',
        'Le brouillon «\u00a0Les capes\u00a0» de «\u00a0Emojis\u00a0» a une place vide.',
      ],
    );
  });

  it('raconte une seule fois une étape bougée plusieurs fois', () => {
    const gone = move({ question: null, undated: true });
    assert.deepEqual(movedSentences([gone, move({ id: 'c' }), gone, move({ id: 'c' })], 'Cinéma'), [
      'L’étape 6 de «\u00a0Emojis\u00a0» est redevenue un brouillon\u00a0: il lui manque 2 questions.',
      'L’étape 6 de «\u00a0Emojis\u00a0» a reçu 2 autres questions.',
    ]);
  });

  it('ne s’annule que si les mêmes questions font le chemin inverse', () => {
    assert.equal(canUndo(['x', 'y'], []), true);
    assert.equal(canUndo(['x', 'y'], [move({})]), true);
    assert.equal(canUndo(['x', 'y'], [move({ question: 'z' })]), false);
    assert.equal(canUndo(['x', 'y'], [move({ question: null, undated: true })]), false);
  });
});
