import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { loadExportPayload, type ExportClient } from './data-export-payload';
import { userErrorMessage } from './user-error-message';

type Answer = { data: unknown; error: { message: string; code?: string } | null };

const OK: Record<string, Answer> = {
  users: { data: { id: 'u1', pseudo: 'lea' }, error: null },
  bentos: { data: [{ id: 'b1' }, { id: 'b2' }], error: null },
  my_pseudo_history: { data: ['lea.old'], error: null },
  my_social_export: { data: { comments: [{ id: 'c1' }], likes: [], blocks: [] }, error: null },
  my_collection_export: {
    data: { vignettes: [{ id: 'v1' }], capsules: [], codes: [], trades: [] },
    error: null,
  },
  my_quiz_export: {
    data: {
      runs: [{ kind: 'daily', score: 7 }],
      reports: [],
      streak: { streak: 4, best: 12, jokers: 1, boxes: 1, reminded_on: null, days: [] },
    },
    error: null,
  },
};
const OFFLINE: Answer = { data: null, error: { message: 'TypeError: Network request failed' } };

/** Un client qui rend `answers` par table ou par fonction, et note ce qu'on lui demande. */
function fakeClient(answers: Record<string, Answer>) {
  const asked: string[] = [];
  const answer = (name: string) => {
    asked.push(name);
    return Promise.resolve(answers[name]);
  };
  const from = (table: string) => {
    const builder = {
      select: () => builder,
      eq: () => builder,
      order: () => builder,
      maybeSingle: () => answer(table),
      then: (ok: (a: unknown) => unknown, ko: (e: unknown) => unknown) =>
        answer(table).then(ok, ko),
    };
    return builder;
  };
  return { client: { from, rpc: answer } as unknown as ExportClient, asked };
}

const run = (answers: Record<string, Answer>) =>
  loadExportPayload(fakeClient(answers).client, 'u1', { email: 'lea@exemple.test' }, new Date(0));

describe('loadExportPayload', () => {
  it('rend tout ce que la base a donné', async () => {
    const payload = await run(OK);
    assert.equal(payload.profile?.pseudo, 'lea');
    assert.equal(payload.account.email, 'lea@exemple.test');
    assert.equal(payload.bentos.length, 2);
    assert.deepEqual(payload.pseudo_history, ['lea.old']);
    assert.equal(payload.comments.length, 1);
    assert.equal(payload.quiz.runs[0]?.score, 7);
    assert.equal(payload.quiz.streak?.best, 12);
    assert.equal(payload.exported_at, '1970-01-01T00:00:00.000Z');
  });

  // Le défaut du 14 décembre 2026 : un fichier de 462 octets, vide, partagé sans un mot.
  for (const name of Object.keys(OK)) {
    it(`s'arrête quand « ${name} » ne répond pas, et le dit`, async () => {
      await assert.rejects(run({ ...OK, [name]: OFFLINE }), (error) => {
        assert.equal(
          userErrorMessage('export', error),
          'Pas de connexion. Réessaie quand tu es en ligne.',
        );
        return true;
      });
    });
  }

  it('sans réseau, ne demande rien après le premier échec', async () => {
    const { client, asked } = fakeClient({ ...OK, users: OFFLINE });
    await assert.rejects(loadExportPayload(client, 'u1', { email: null }));
    assert.deepEqual(asked, ['users']);
  });

  it('une base sans les quiz exporte le reste', async () => {
    const payload = await run({
      ...OK,
      my_quiz_export: { data: null, error: { message: 'introuvable', code: 'PGRST202' } },
    });
    assert.deepEqual(payload.quiz, { runs: [], reports: [] });
    assert.equal(payload.collection.vignettes.length, 1);
  });

  it('une base sans la collection exporte le reste', async () => {
    const payload = await run({
      ...OK,
      my_collection_export: { data: null, error: { message: 'introuvable', code: 'PGRST202' } },
    });
    assert.deepEqual(payload.collection, { vignettes: [], capsules: [], codes: [], trades: [] });
    assert.equal(payload.bentos.length, 2);
  });
});
