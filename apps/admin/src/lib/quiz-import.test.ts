/** La reprise et la passe. Toutes les questions d'ici sont inventées (D18). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import {
  checkPassRow,
  dollarQuote,
  EMOJIS_PROMPT,
  importSql,
  needsTwoSources,
  passSql,
  planImport,
  readApcDump,
  SHELVES,
  suggestWorks,
  tagsFromCategories,
  type PassRow,
} from './quiz-import';

const DUMP = String.raw`
CREATE TABLE ${'`user`'} (${'`id`'} int);
INSERT INTO ${'`user`'} (${'`id`'}, ${'`username`'}) VALUES
(1, 'quelqu''un');
INSERT INTO ${'`category`'} (${'`id`'}, ${'`label`'}, ${'`parent_id`'}) VALUES
(1, 'Film', NULL), (2, 'Emojis', NULL), (3, 'Alcool', NULL), (4, 'Histoire', NULL);
INSERT INTO ${'`question`'} (${'`id`'}, ${'`label`'}, ${'`type_id`'}) VALUES
(10, 'Qui pilote l''aéronef (rouge) ; dans « Nuages, acte 2 » ?', 2),
(11, '🐑🌙', 2),
(12, 'Quel vin, dans ce film ?', 2),
(13, 'qui pilote  l\'aéronef (rouge) ; dans «Nuages, acte 2» ?', 2),
(14, 'Un son de film', 3);
INSERT INTO ${'`question`'} (${'`id`'}, ${'`label`'}, ${'`type_id`'}) VALUES
(15, 'En quelle année, au juste ?', 2);
INSERT INTO ${'`answer`'} (${'`id`'}, ${'`label`'}, ${'`is_good`'}, ${'`question_id`'}) VALUES
(1, ' Rita Volante ', 1, 10), (2, 'Paul', 0, 10), (3, 'Jean, dit \"Jo\"', 0, 10), (4, 'Luc', 0, 10),
(5, 'La Lune', 1, 11), (6, 'rita volante', 1, 13), (7, 'Deux', 1, 15), (8, 'Trois', 1, 15);
INSERT INTO ${'`question_categories_category`'} (${'`question_id`'}, ${'`category_id`'}) VALUES
(10, 1), (11, 2), (12, 1), (12, 3), (13, 1), (14, 1), (15, 1), (15, 4);
`;

const MIGRATION = join(
  process.cwd(),
  '../mobile/supabase/migrations/20261217100000_quiz_reserve.sql',
);

const AVANT = {
  prompt: 'Qui pilote l’aéronef ?',
  emojis: null,
  good: 'Rita',
  wrong: ['Paul'],
  note: null,
  level: null,
  sources: [],
  tags: ['cinema'],
  items: [],
};

const row = (changes: Partial<PassRow> = {}): PassRow => ({
  id: 'q1',
  revision: 1,
  ref: '10',
  avant: AVANT,
  verdict: 'prete',
  question: 'Qui pilote l’aéronef rouge ?',
  bonne: 'Rita Volante',
  mauvaises: ['Paul', 'Jean', 'Luc'],
  phrase: 'Elle vole depuis l’enfance.',
  niveau: 2,
  sources: ['https://exemple.test/nuages'],
  ...changes,
});

const written = (changes: Partial<PassRow> = {}) => {
  const check = checkPassRow(row(changes));
  assert.equal(check.kind, 'write', JSON.stringify(check));
  return check.kind === 'write' ? check.write : assert.fail();
};
const refused = (changes: Partial<PassRow>) => {
  const check = checkPassRow(row(changes));
  return check.kind === 'refused' ? check.problems.join(' ') : `pas refusée (${check.kind})`;
};

describe('lire la sauvegarde', () => {
  it('n’ouvre que les tables de questions', () => {
    const tables = readApcDump(DUMP);
    assert.deepEqual(Object.keys(tables), [
      'question',
      'answer',
      'category',
      'question_categories_category',
    ]);
    assert.ok(!JSON.stringify(tables).includes('quelqu'));
  });

  it('comprend les apostrophes, les parenthèses et les virgules dans un texte', () => {
    const { question, answer, category } = readApcDump(DUMP);
    assert.equal(question.length, 6);
    assert.equal(question[0]?.label, "Qui pilote l'aéronef (rouge) ; dans « Nuages, acte 2 » ?");
    assert.equal(question[3]?.label, "qui pilote  l'aéronef (rouge) ; dans «Nuages, acte 2» ?");
    assert.equal(answer[2]?.label, 'Jean, dit "Jo"');
    assert.equal(category[0]?.parent_id, null);
  });

  it('refuse un fichier coupé', () => {
    assert.throws(() => readApcDump(DUMP.slice(0, DUMP.indexOf('aéronef'))), /coupée/);
  });
});

describe('la reprise', () => {
  const plan = planImport(readApcDump(DUMP));

  it('garde la pop culture, sans doublon ni son', () => {
    assert.deepEqual(
      plan.questions.map((q) => q.origin_ref),
      ['10', '11', '15'],
    );
    assert.equal(plan.outside, 1);
    assert.equal(plan.twins, 1);
    assert.equal(plan.incomplete, 2);
  });

  it('range les textes et les réponses', () => {
    const [first] = plan.questions;
    assert.equal(first?.good, 'Rita Volante');
    assert.deepEqual(first?.wrong, ['Paul', 'Jean, dit "Jo"', 'Luc']);
    assert.equal(first?.emojis, null);
  });

  it('donne une phrase aux questions faites d’emojis', () => {
    assert.deepEqual(plan.questions[1], {
      origin_ref: '11',
      prompt: EMOJIS_PROMPT,
      emojis: '🐑🌙',
      good: 'La Lune',
      wrong: [],
      tags: ['emojis', 'cinema'],
    });
  });

  it('ne choisit pas entre deux bonnes réponses', () => {
    assert.equal(plan.questions[2]?.good, null);
    assert.deepEqual(plan.questions[2]?.wrong, []);
  });
});

describe('le rangement proposé', () => {
  it('connaît les rayons de la base, ni plus ni moins', () => {
    const sql = readFileSync(MIGRATION, 'utf8');
    const posed = [...sql.matchAll(/^ {2}\('([a-z0-9_]+)', +'shelf'/gm)].map((m) => m[1]);
    assert.deepEqual([...SHELVES], posed);
  });

  it('laisse dehors une question dont une catégorie n’est pas pour nous', () => {
    assert.equal(tagsFromCategories(['Film', 'Alcool']), null);
    assert.equal(tagsFromCategories(['Histoire']), null);
    assert.equal(tagsFromCategories([]), null);
  });

  it('réunit les rayons et les angles', () => {
    assert.deepEqual(tagsFromCategories(['Année 80', 'Musique', 'Histoire']), [
      'annees_80_90',
      'musique',
    ]);
    assert.deepEqual(tagsFromCategories(['cosplay']), ['cosplay', 'manga_anime']);
  });

  it('suppose un film sous un angle de cinéma, jamais sous « Années 80 »', () => {
    assert.deepEqual(tagsFromCategories(['Résumé pas ouf !', 'Séries']), ['resume', 'series_tele']);
    assert.deepEqual(tagsFromCategories(['Qui a dit']), ['qui_a_dit', 'cinema']);
    assert.deepEqual(tagsFromCategories(['Année 90']), ['annees_80_90']);
  });
});

describe('contrôler un lot', () => {
  it('passe une question sans verdict', () => {
    assert.deepEqual(checkPassRow(row({ verdict: '' })), { kind: 'skip' });
  });

  it('prépare une question prête', () => {
    const { id, revision, ref, status, content } = written();
    assert.deepEqual([id, revision, ref, status], ['q1', 1, '10', 'ready']);
    assert.equal(content.prompt, 'Qui pilote l’aéronef rouge ?');
    assert.deepEqual(content.tags, ['cinema']);
    assert.ok(!('origin' in content));
  });

  it('refuse une question hors des règles, sans source ou sans révision', () => {
    assert.match(refused({ mauvaises: ['Paul', 'paul', 'Luc'] }), /déjà donnée/);
    assert.match(refused({ bonne: 'x'.repeat(41) }), /41 signes/);
    assert.match(refused({ sources: [] }), /la réponse a été vérifiée/);
    assert.match(refused({ etiquettes: ['emojis'] }), /rayon/);
    assert.match(refused({ revision: undefined }), /révision/);
  });

  it('demande deux sources différentes pour un nombre ou un « premier »', () => {
    const one = 'https://exemple.test/a';
    assert.match(refused({ question: 'Combien de pilotes ?' }), /deux sources/);
    assert.match(refused({ bonne: 'En 1987' }), /deux sources/);
    assert.match(refused({ bonne: 'En 1987', sources: [one, one] }), /deux sources/);
    assert.equal(written({ bonne: 'En 1987', sources: [one, `${one}b`] }).status, 'ready');
    assert.equal(needsTwoSources({ prompt: 'Qui est le premier à voler ?', good: 'Rita' }), true);
    assert.equal(needsTwoSources({ prompt: 'Que n’a-t-il plus ?', good: 'Son chat' }), false);
  });

  it('garde la question d’origine d’une douteuse, et ne propose que ce qui change', () => {
    const { status, content } = written({
      verdict: 'a_trancher',
      raison: 'two_answers',
      mot: 'Rita ou Paul, selon la version.',
    });
    assert.equal(status, 'doubt');
    assert.equal(content.prompt, 'Qui pilote l’aéronef ?');
    assert.equal(content.doubt_reason, 'two_answers');
    const proposal = content.proposal as Record<string, unknown>;
    assert.equal(proposal.good, 'Rita Volante');
    assert.ok(!('tags' in proposal) && !('emojis' in proposal));
  });

  it('demande toujours un mot, et une raison pour une douteuse', () => {
    for (const verdict of ['a_trancher', 'ecartee'] as const) {
      assert.match(refused({ verdict, raison: 'not_found' }), /le mot/);
      assert.match(refused({ verdict, raison: 'bof' as never, mot: 'Bof' }), /raison inconnue/);
    }
    assert.match(refused({ verdict: 'a_trancher', mot: 'Bof' }), /la raison/);
    assert.equal(written({ verdict: 'ecartee', mot: 'Déjà posée.' }).status, 'discarded');
  });

  it('refuse de proposer une version qui ne pourrait pas sortir', () => {
    const bad = { raison: 'sensitive', mot: 'Crue.', mauvaises: ['Paul'] } as const;
    assert.match(refused({ verdict: 'a_trancher', ...bad, mauvaises: ['Paul'] }), /À remplir/);
  });

  it('conseille d’écarter quand aucune version n’est écrite', () => {
    const { content } = written({
      verdict: 'a_trancher',
      raison: 'not_found',
      mot: 'Aucune page ne le dit.',
      question: undefined,
      bonne: undefined,
      mauvaises: undefined,
    });
    assert.equal(content.proposal, null);
  });

  it('écarte avec sa raison, sans toucher au texte', () => {
    const { status, content } = written({
      verdict: 'ecartee',
      raison: 'not_found',
      mot: 'Inventée.',
    });
    assert.equal(status, 'discarded');
    assert.equal(content.good, 'Rita');
    assert.equal(content.doubt_note, 'Inventée.');
  });

  it('signe une question neuve, et ne l’écarte pas', () => {
    const fresh = { id: undefined, revision: undefined, ref: undefined, avant: undefined };
    const { id, content } = written({ ...fresh, etiquettes: ['cinema'] });
    assert.equal(id, null);
    assert.equal(content.origin, 'pass');
    assert.match(
      refused({ ...fresh, verdict: 'ecartee', raison: 'not_found', mot: 'Non.' }),
      /neuve/,
    );
  });
});

describe('proposer des œuvres', () => {
  const works = [
    { id: '1', titre: 'Nuages : Acte II', type: 'film', bentos: 1 },
    { id: '2', titre: 'Rita', type: 'film', bentos: 5 },
    { id: '3', titre: 'Vol', type: 'film', bentos: 9 },
    { id: '4', titre: 'Nua', type: 'film', bentos: 9 },
  ];

  it('trouve un titre en mots entiers, les plus mises d’abord', () => {
    const ids = (text: string) => suggestWorks(text, works).map((w) => w.id);
    assert.deepEqual(ids('Dans « NUAGES », qui est Rita ?'), ['2', '1']);
    assert.deepEqual(ids('Margarita vole'), []);
    assert.deepEqual(ids('Vol au-dessus des Nua'), []);
  });
});

describe('le SQL à coller', () => {
  it('ne peut pas être refermé par une question', () => {
    assert.equal(dollarQuote('a $quiz$ b'), '$quizz$a $quiz$ b$quizz$');
  });

  it('retrouve une question par son numéro d’origine, si personne n’y a touché', () => {
    const sql = passSql([written(), { ...written(), ref: null, id: null }]);
    assert.match(sql, /^begin;/);
    assert.match(sql, /q\.origin_ref = \$quiz\$10\$quiz\$ and q\.status = 'to_check'/);
    assert.match(sql, /admin_quiz_save\(null, null, 'ready'/);
    assert.match(sql, /commit;\n$/);
  });

  it('porte la reprise en un appel', () => {
    assert.match(importSql([]), /^select public\.admin_quiz_import\(\$quiz\$\[\]\$quiz\$::jsonb\)/);
  });
});
