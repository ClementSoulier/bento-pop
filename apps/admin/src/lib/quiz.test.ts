import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ANSWER_MAX,
  EMPTY_CONTENT,
  FIELD_LABELS,
  NO_CHANGES,
  NOTE_MAX,
  PROMPT_MAX,
  REVIEW_BATCH,
  contentOf,
  hasFilters,
  matchWorks,
  nextInQueue,
  ownOrder,
  parseReserve,
  payloadOf,
  problemsSentence,
  proposalKind,
  queueOf,
  quizNorm,
  quizProblems,
  quizRefusal,
  reportsSentence,
  reserveQuery,
  searchPattern,
  shelfAsked,
  signs,
  sourceName,
  thinnestShelves,
  tidy,
  withProposal,
  type QuizContent,
  type QuizQuestion,
  type QuizTag,
  type SearchableWork,
} from './quiz';

// Questions inventées : le dépôt est public, aucune vraie n'y entre (D18).
const HORSE: QuizContent = {
  prompt: 'De quelle couleur est le cheval blanc ?',
  emojis: '',
  good: 'Blanc',
  wrong: ['Noir', 'Gris', 'Alezan'],
  note: '',
  level: 1,
  sources: ['https://exemple.test/cheval'],
  tags: ['cinema'],
  items: [],
};
const SHELVES = new Set(['cinema', 'musique']);

const ready = (change: Partial<QuizContent>) =>
  quizProblems({ ...HORSE, ...change }, true, SHELVES);

const question = (id: string, change: Partial<QuizQuestion> = {}): QuizQuestion => ({
  id,
  revision: 1,
  status: 'doubt',
  content: HORSE,
  works: [],
  doubt: { reason: 'two_answers', note: null },
  proposal: null,
  checkedAt: null,
  review: null,
  origin: 'apc',
  reports: null,
  ...change,
});

describe('comparer deux textes, comme la base', () => {
  it('ignore la casse, les accents, les apostrophes et les espaces', () => {
    assert.equal(quizNorm('  Pokémon  l’Œuvre  '), "pokemon l'oeuvre");
    assert.equal(quizNorm('L’Œuvre au noir'), quizNorm("l'oeuvre au  noir "));
  });

  it('garde ce qui distingue vraiment', () => {
    assert.notEqual(quizNorm('Alien'), quizNorm('Aliens'));
    assert.equal(quizNorm('千と千尋'), '千と千尋');
  });
});

describe('ranger un texte', () => {
  it('une ligne, et des espaces insécables', () => {
    assert.equal(tidy('  Qui a dit  « Non » ?\n'), 'Qui a dit « Non » ?');
  });

  it('ne change pas le nombre de signes compté par la base', () => {
    assert.equal(signs(tidy('Qui ?')), 5);
    assert.equal(signs('🐑🌙'), 2);
  });
});

describe('une question prête', () => {
  it('passe quand tout y est', () => {
    assert.deepEqual(ready({}), {});
  });

  it('a ses plafonds, au signe près', () => {
    assert.deepEqual(ready({ prompt: 'a'.repeat(PROMPT_MAX) }), {});
    assert.equal(
      ready({ prompt: 'a'.repeat(PROMPT_MAX + 1) }).prompt,
      '121 signes, pour 120 au plus.',
    );
    assert.deepEqual(ready({ good: 'a'.repeat(ANSWER_MAX) }), {});
    assert.ok(ready({ good: 'a'.repeat(ANSWER_MAX + 1) }).good);
    assert.deepEqual(ready({ note: 'a'.repeat(NOTE_MAX) }), {});
    assert.ok(ready({ note: 'a'.repeat(NOTE_MAX + 1) }).note);
  });

  it('a quatre réponses', () => {
    assert.deepEqual(ready({ good: '', wrong: ['Noir', ' ', 'Gris'] }), {
      good: 'À remplir.',
      wrong1: 'À remplir.',
    });
  });

  it('a quatre réponses différentes, et dit laquelle se répète', () => {
    assert.deepEqual(ready({ wrong: ['Noir', 'BLANC', 'noir'] }), {
      wrong1: 'C’est aussi la bonne réponse.',
      wrong2: 'Cette réponse est déjà donnée.',
    });
  });

  it('a un niveau, un rayon et une source', () => {
    assert.ok(ready({ level: null }).level);
    assert.ok(ready({ tags: [] }).tags);
    assert.ok(ready({ tags: ['emojis'] }).tags, 'un angle ne remplace pas un rayon');
    assert.ok(ready({ sources: ['  '] }).sources);
  });

  it('refuse une source qui n’est pas une adresse complète', () => {
    for (const source of ['Wikipédia', 'http://exemple.test', 'https://', 'https://a b']) {
      assert.ok(ready({ sources: [source] }).sources, source);
    }
    assert.ok(ready({ sources: Array(6).fill('https://exemple.test') }).sources);
  });
});

describe('une question à vérifier', () => {
  const draft = (change: Partial<QuizContent>) =>
    quizProblems({ ...EMPTY_CONTENT, prompt: 'Une idée de question', ...change }, false, SHELVES);

  it('peut être incomplète ou trop longue', () => {
    assert.deepEqual(draft({}), {});
    assert.deepEqual(draft({ prompt: 'a'.repeat(300), good: 'a'.repeat(200) }), {});
  });

  it('garde les limites de la base', () => {
    assert.ok(draft({ prompt: '' }).prompt);
    assert.ok(draft({ prompt: 'Qui' }).prompt);
    assert.ok(draft({ prompt: 'a'.repeat(301) }).prompt);
    assert.ok(draft({ sources: ['Wikipédia'] }).sources);
  });
});

describe('ce qui part à la base', () => {
  it('retire les cases vides et les doublons, vide vaut nul', () => {
    const payload = payloadOf({
      ...HORSE,
      wrong: ['Noir', ' ', 'Gris'],
      sources: [' https://exemple.test ', ''],
      tags: ['cinema', 'cinema'],
    });
    assert.deepEqual(payload.wrong, ['Noir', 'Gris']);
    assert.deepEqual(payload.sources, ['https://exemple.test']);
    assert.deepEqual(payload.tags, ['cinema']);
    assert.equal(payload.note, null);
    assert.equal(payload.emojis, null);
  });
});

describe('la proposition de Claude', () => {
  it('ne remplace que ce qu’elle porte', () => {
    const proposed = withProposal(HORSE, {
      prompt: 'Et le noir ?',
      good: 'Noir',
      tags: ['musique'],
    });
    assert.equal(proposed.prompt, 'Et le noir ?');
    assert.equal(proposed.good, 'Noir');
    assert.deepEqual(proposed.wrong, HORSE.wrong);
    assert.deepEqual(proposed.tags, ['musique']);
    assert.equal(proposed.level, 1);
  });

  it('peut vider la phrase d’après', () => {
    assert.equal(withProposal({ ...HORSE, note: 'Trop long.' }, { note: null }).note, '');
  });

  it('survit à une forme inattendue', () => {
    const proposed = withProposal(HORSE, { wrong: 'Noir', level: 7, inconnu: true });
    assert.deepEqual(proposed.wrong, ['', '', '']);
    assert.equal(proposed.level, null);
  });

  it('se dit changer, garder ou écarter', () => {
    const kind = (proposal: QuizQuestion['proposal']) => proposalKind(question('a', { proposal }));
    assert.equal(kind(null), 'discard');
    assert.equal(kind({}), 'keep');
    assert.equal(kind({ good: 'Blanc', level: 2 }), 'keep');
    assert.equal(kind({ good: 'Crème' }), 'change');
  });

  it('ne propose rien quand ce sont des membres qui signalent', () => {
    const reported = { reason: 'reported', note: null } as const;
    assert.equal(proposalKind(question('a', { doubt: reported })), 'none');
    assert.equal(proposalKind(question('a', { status: 'ready', doubt: null })), 'none');
    // Claude hésitait déjà : son avis reste, signalée ou non.
    const reports = { count: 1, reasons: { other: 1 }, notes: [] };
    assert.equal(proposalKind(question('a', { reports })), 'discard');
  });

  it('lit une ligne de la base sans réponse', () => {
    const content = contentOf({ prompt: 'Qui ?', good: null, wrong: [], level: null });
    assert.deepEqual(content, { ...EMPTY_CONTENT, prompt: 'Qui ?' });
  });
});

describe('les phrases d’erreur', () => {
  it('réunit les problèmes dans l’ordre de l’écran', () => {
    assert.equal(
      problemsSentence({ sources: 'Il manque la page.', good: 'À remplir.' }),
      'La bonne réponse : À remplir ; Les sources : Il manque la page.',
    );
    assert.equal(problemsSentence({}), null);
  });

  it('nomme chaque champ', () => {
    for (const label of Object.values(FIELD_LABELS)) assert.ok(label.length > 3);
  });

  it('traduit les refus de la base', () => {
    assert.equal(quizRefusal({ message: 'quiz_question_changed' }).stale, true);
    assert.equal(quizRefusal({ message: 'quiz_question_not_found' }).stale, true);
    const twin = quizRefusal({
      code: '23505',
      message: 'duplicate key value violates unique constraint "quiz_questions_once"',
    });
    assert.match(twin.error, /déjà dans la réserve/);
    assert.equal(twin.stale, undefined);
    assert.match(quizRefusal({ message: 'timeout' }).error, /timeout/);
  });
});

describe('les signalements', () => {
  it('dit combien et pourquoi, le motif le plus donné d’abord', () => {
    assert.equal(
      reportsSentence({ count: 1, reasons: { unclear: 1 }, notes: [] }),
      'Signalée par un membre : la question est mal écrite.',
    );
    assert.equal(
      reportsSentence({ count: 3, reasons: { other: 1, wrong_answer: 2 }, notes: ['Non.'] }),
      'Signalée par 3 membres : la bonne réponse est fausse (2), autre chose.',
    );
  });

  it('survit à un motif inconnu', () => {
    const reasons = { nouveau: 1 } as Record<string, number>;
    assert.equal(reportsSentence({ count: 1, reasons, notes: [] }), 'Signalée par un membre.');
  });
});

describe('la file des douteuses', () => {
  const [a, b, c] = [question('a'), question('b'), question('c')];
  const ids = (list: readonly QuizQuestion[]) => list.map((q) => q.id).join('');

  it('retire ce qu’on vient de trancher, sans relire la base', () => {
    assert.equal(ids(queueOf([a, b, c], NO_CHANGES)), 'abc');
    assert.equal(ids(queueOf([a, b, c], { ...NO_CHANGES, decided: new Map([['b', 1]]) })), 'ac');
  });

  it('laisse revenir une question changée depuis', () => {
    const decided = new Map([['b', 1]]);
    assert.equal(ids(queueOf([a, { ...b, revision: 3 }, c], { ...NO_CHANGES, decided })), 'abc');
  });

  it('remet en tête ce qu’on annule, avec sa révision neuve', () => {
    const back = { ...b, revision: 3 };
    const changes = { decided: new Map(), restored: new Map([['b', back]]) };
    assert.equal(ids(queueOf([a, c], changes)), 'bac');
    assert.equal(queueOf([a, b, c], changes)[1]?.revision, 3, 'la base n’a pas encore été relue');
    assert.equal(
      queueOf([a, { ...b, revision: 4 }, c], changes)[1]?.revision,
      4,
      'la base en sait plus',
    );
  });

  it('une remise tranchée de nouveau repart', () => {
    const changes = {
      decided: new Map([['b', 3]]),
      restored: new Map([['b', { ...b, revision: 3 }]]),
    };
    assert.equal(ids(queueOf([a, c], changes)), 'ac');
  });

  it('passe à la suivante, ou à la précédente au bout', () => {
    const queue = [a, b, c];
    assert.equal(nextInQueue(queue, 'a'), 'b');
    assert.equal(nextInQueue(queue, 'c'), 'b');
    assert.equal(nextInQueue([a], 'a'), null);
    assert.equal(nextInQueue(queue, 'disparue'), 'a');
  });
});

describe('la file des questions à relire', () => {
  const ids = Array.from({ length: 1000 }, (_, i) => `question-${String(i).padStart(4, '0')}`);
  const [ANNE, BOB] = ['11111111-aaaa', '22222222-bbbb'];

  it('donne à chacun toutes les questions, une fois', () => {
    assert.deepEqual([...ownOrder(ids, ANNE)].sort(), ids);
    assert.deepEqual(ownOrder([], ANNE), []);
  });

  it('garde le même ordre d’une visite à l’autre, quel que soit celui de la base', () => {
    const order = ownOrder(ids, ANNE);
    assert.deepEqual(ownOrder([...ids].reverse(), ANNE), order);
    // Une question relue par un autre ne remue pas les suivantes.
    const gone = order[3];
    assert.deepEqual(
      ownOrder(
        ids.filter((id) => id !== gone),
        ANNE,
      ),
      order.filter((id) => id !== gone),
    );
  });

  it('ne fait pas commencer deux personnes par les mêmes', () => {
    const first = (person: string) => new Set(ownOrder(ids, person).slice(0, REVIEW_BATCH));
    const anne = first(ANNE);
    const shared = [...first(BOB)].filter((id) => anne.has(id));
    // Au hasard, deux paquets de 40 sur 1 000 ont 1,6 question en commun.
    assert.ok(shared.length <= 8, `${shared.length} questions en commun`);
  });

  it('ne connaît que les rayons, pas les angles ni une adresse abîmée', () => {
    const tag = (key: string, kind: 'shelf' | 'angle'): QuizTag => ({
      key,
      kind,
      label: key,
      tint: null,
      position: 1,
      ready: 0,
      waiting: 0,
      to_review: 0,
    });
    const tags = [tag('cinema', 'shelf'), tag('emojis', 'angle')];
    assert.equal(shelfAsked('cinema', tags)?.key, 'cinema');
    for (const value of ['emojis', 'disparu', undefined, ['cinema', 'musique']]) {
      assert.equal(shelfAsked(value, tags), null);
    }
  });
});

describe('les filtres de la réserve', () => {
  const WORK = '0b8f3f5e-7b1d-4c55-9a52-0d3a4c1f2e11';

  it('font l’aller-retour par l’adresse', () => {
    const filters = parseReserve({
      texte: ' pokémon ',
      rayon: 'jeux_video',
      angle: 'emojis',
      oeuvre: WORK,
      niveau: '2',
      etat: 'a-trancher',
      page: '3',
    });
    assert.deepEqual(filters, {
      text: 'pokémon',
      shelf: 'jeux_video',
      angle: 'emojis',
      work: WORK,
      level: 2,
      status: 'doubt',
      page: 3,
    });
    const back = Object.fromEntries(new URLSearchParams(reserveQuery(filters)));
    assert.deepEqual(parseReserve(back), filters);
  });

  it('ignorent une valeur abîmée', () => {
    const filters = parseReserve({
      rayon: 'x;drop',
      oeuvre: '12',
      niveau: '9',
      etat: 'autre',
      page: '-2',
    });
    assert.equal(hasFilters(filters), false);
    assert.equal(filters.page, 1);
    assert.equal(reserveQuery(filters), '');
  });

  it('neutralisent les jokers de la recherche', () => {
    assert.equal(searchPattern(' Pokémon '), '%pokemon%');
    assert.equal(searchPattern('100 %_'), '%100 \\%\\_%');
    assert.equal(searchPattern(' * '), null);
  });
});

describe('les œuvres et les rayons', () => {
  const work = (title: string, aliases: string[] = []): SearchableWork => ({
    id: title,
    title,
    detail: '',
    status: 'validated',
    aliases,
  });

  it('trouve sans accents, le plus proche d’abord', () => {
    const works = [
      work('Le Pokémon perdu'),
      work('Pokémon Rouge'),
      work('Pokémon'),
      work('L’Attaque des Titans', ['AoT', 'Shingeki']),
    ];
    assert.deepEqual(
      matchWorks(works, 'pokemon').map((w) => w.title),
      ['Pokémon', 'Pokémon Rouge', 'Le Pokémon perdu'],
    );
    assert.deepEqual(
      matchWorks(works, 'aot').map((w) => w.title),
      ['L’Attaque des Titans'],
    );
    assert.deepEqual(matchWorks(works, 'p'), []);
    assert.equal(matchWorks(works, 'pokemon', 1).length, 1);
  });

  it('nomme les rayons les moins fournis', () => {
    const tag = (key: string, kind: 'shelf' | 'angle', position: number, n: number): QuizTag => ({
      key,
      kind,
      label: key,
      tint: null,
      position,
      ready: n,
      waiting: 0,
      to_review: n,
    });
    const tags = [
      tag('jeux', 'shelf', 1, 9),
      tag('cinema', 'shelf', 2, 3),
      tag('musique', 'shelf', 3, 3),
      tag('livres', 'shelf', 4, 5),
      tag('emojis', 'angle', 1, 0),
    ];
    assert.deepEqual(
      thinnestShelves(tags).map((t) => t.key),
      ['cinema', 'musique', 'livres'],
    );
  });

  it('nomme un lien par son site', () => {
    assert.equal(sourceName('https://www.exemple.test/wiki/Page?x=1'), 'exemple.test');
  });
});
