import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  POLL_PATH,
  PollError,
  castPollVote,
  fetchPoll,
  isPollLive,
  parsePoll,
  pollBannerAccessibilityLabel,
  pollDeadlineLabel,
  pollDismissKey,
  pollQueryKey,
  pollRowAccessibilityLabel,
  pollRows,
  shouldShowPollBanner,
  voteFailureMessage,
  votesLabel,
  type Poll,
} from './poll';

process.env.TZ = 'Europe/Paris';

const LANDING = 'https://bento-pop.com';
const NOW = Date.parse('2026-12-02T12:00:00Z');

const RAW = {
  id: 'c9462a63-ae42-4ab7-b621-f23d029d93bd',
  weekTag: 'Vote · Semaine 49',
  question: 'Quel jeu mérite le titre de GOTY 2026 ?',
  options: [
    { id: 'gta', label: 'GTA VI' },
    { id: 'fh', label: 'Forza Horizon 6' },
    { id: 'ds', label: 'Death Stranding 2' },
  ],
  endsAt: '2026-12-03T17:00:00.000Z',
  open: true,
  total: 3,
  myVote: null,
  results: null,
};

const POLL = parsePoll({ poll: RAW }) as Poll;

type Seen = { url: string; method: string; headers: Record<string, string>; body?: string };

function fakeFetch(status: number, body: unknown, seen: Seen[] = []): typeof fetch {
  return (async (url: string, init?: RequestInit) => {
    seen.push({
      url,
      method: init?.method ?? 'GET',
      headers: (init?.headers ?? {}) as Record<string, string>,
      body: init?.body as string | undefined,
    });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
}

describe('parsePoll', () => {
  it('lit le sondage et pose les insécables de la typographie française', () => {
    assert.ok(POLL);
    assert.equal(POLL.weekTag, 'Vote · Semaine 49');
    assert.equal(POLL.question, 'Quel jeu mérite le titre de GOTY 2026 ?');
    assert.deepEqual(
      POLL.options.map((o) => o.label),
      ['GTA VI', 'Forza Horizon 6', 'Death Stranding 2'],
    );
    assert.equal(POLL.myVote, null);
    assert.equal(POLL.results, null);
  });

  it('rend null sans sondage en cours ou pour un corps illisible', () => {
    for (const body of [
      null,
      { poll: null },
      { poll: { ...RAW, id: '' } },
      { poll: { ...RAW, options: [{ id: 'gta', label: 'GTA VI' }] } },
      { poll: { ...RAW, options: [...RAW.options, { id: 'x' }] } },
      { poll: { ...RAW, total: -1 } },
      { poll: { ...RAW, open: 'oui' } },
    ]) {
      assert.equal(parsePoll(body), null, JSON.stringify(body));
    }
  });

  it('garde les résultats d’un compte qui a voté, à zéro pour une réponse absente', () => {
    const poll = parsePoll({
      poll: {
        ...RAW,
        myVote: 'fh',
        results: [
          { id: 'gta', votes: 2 },
          { id: 'fh', votes: 1 },
        ],
      },
    });
    assert.deepEqual(poll?.results, [
      { id: 'gta', votes: 2 },
      { id: 'fh', votes: 1 },
      { id: 'ds', votes: 0 },
    ]);
  });

  it('oublie un vote pour une réponse inconnue, et ses résultats avec', () => {
    const poll = parsePoll({ poll: { ...RAW, myVote: 'zz', results: [{ id: 'zz', votes: 1 }] } });
    assert.equal(poll?.myVote, null);
    assert.equal(poll?.results, null);
  });

  it('oublie une date de fin illisible', () => {
    assert.equal(parsePoll({ poll: { ...RAW, endsAt: 'jeudi' } })?.endsAt, null);
  });
});

describe('le bandeau', () => {
  it('ne paraît que pour un sondage en cours avant sa date de fin (D12)', () => {
    assert.equal(isPollLive(POLL, NOW), true);
    assert.equal(isPollLive({ ...POLL, endsAt: null }, NOW), true);
    assert.equal(isPollLive({ ...POLL, open: false }, NOW), false);
    assert.equal(isPollLive({ ...POLL, endsAt: '2026-12-02T11:59:59Z' }, NOW), false);
    assert.equal(isPollLive(null, NOW), false);
    assert.equal(isPollLive(undefined, NOW), false);
  });

  it('se tait rangé d’une croix, avant de relire la croix, et hors connexion', () => {
    const base = { poll: POLL, dismissed: false, offline: false, now: NOW };
    assert.equal(shouldShowPollBanner(base), true);
    assert.equal(shouldShowPollBanner({ ...base, dismissed: true }), false);
    assert.equal(shouldShowPollBanner({ ...base, dismissed: undefined }), false);
    assert.equal(shouldShowPollBanner({ ...base, offline: true }), false);
    assert.equal(shouldShowPollBanner({ ...base, poll: null }), false);
  });

  it('range la croix par compte et par sondage (D5)', () => {
    assert.equal(pollDismissKey('compte', 'sondage'), 'poll-dismissed:compte:sondage');
    assert.deepEqual(pollQueryKey(null), ['poll', null]);
    assert.deepEqual(pollQueryKey('compte'), ['poll', 'compte']);
  });

  it('se lit d’un bloc, la question en espaces ordinaires', () => {
    assert.equal(
      pollBannerAccessibilityLabel(POLL),
      'Le sondage de la semaine : Quel jeu mérite le titre de GOTY 2026 ?',
    );
    assert.equal(
      pollBannerAccessibilityLabel({ ...POLL, myVote: 'gta' }),
      'Le sondage de la semaine : Quel jeu mérite le titre de GOTY 2026 ?. Tu as voté',
    );
  });
});

describe('la landing', () => {
  it('lit le sondage, avec le jeton quand il y en a un', async () => {
    const seen: Seen[] = [];
    const poll = await fetchPoll(fakeFetch(200, { poll: RAW }, seen), LANDING, 'jeton');
    assert.equal(poll?.id, RAW.id);
    assert.equal(seen[0]?.url, `${LANDING}${POLL_PATH}`);
    assert.equal(seen[0]?.method, 'GET');
    assert.equal(seen[0]?.headers.Authorization, 'Bearer jeton');
    await fetchPoll(fakeFetch(200, { poll: null }, seen), LANDING, null);
    assert.equal(seen[1]?.headers.Authorization, undefined);
  });

  it('lève PollError, statut et code, sur un refus', async () => {
    await assert.rejects(
      fetchPoll(fakeFetch(503, { error: 'unavailable' }), LANDING, null),
      (e: unknown) => e instanceof PollError && e.status === 503 && e.code === 'unavailable',
    );
  });

  it('vote en POST et rend le sondage relu', async () => {
    const seen: Seen[] = [];
    const poll = await castPollVote(
      fakeFetch(200, { poll: { ...RAW, myVote: 'gta', results: [{ id: 'gta', votes: 4 }] } }, seen),
      LANDING,
      'jeton',
      { pollId: RAW.id, optionId: 'gta' },
    );
    assert.equal(poll.myVote, 'gta');
    assert.equal(seen[0]?.method, 'POST');
    assert.equal(seen[0]?.headers.Authorization, 'Bearer jeton');
    assert.deepEqual(JSON.parse(seen[0]?.body ?? ''), { weekId: RAW.id, optionId: 'gta' });
  });

  it('dit un sondage clos à part des autres refus', async () => {
    const closed = await castPollVote(fakeFetch(409, { error: 'closed' }), LANDING, 'j', {
      pollId: RAW.id,
      optionId: 'gta',
    }).catch((e: unknown) => e);
    assert.equal(voteFailureMessage(closed), 'Ce sondage vient de se terminer.');
    const kept = await castPollVote(fakeFetch(403, { error: 'not_kept' }), LANDING, 'j', {
      pollId: RAW.id,
      optionId: 'gta',
    }).catch((e: unknown) => e);
    assert.equal(voteFailureMessage(kept), 'Ton vote n’est pas passé. Réessaie dans un instant.');
  });
});

describe('les résultats', () => {
  it('au plus fort reste, la réponse du compte et la tête marquées (D14)', () => {
    const rows = pollRows({
      ...POLL,
      myVote: 'fh',
      results: [
        { id: 'gta', votes: 1 },
        { id: 'fh', votes: 1 },
        { id: 'ds', votes: 1 },
      ],
    });
    assert.deepEqual(
      rows?.map((r) => [r.id, r.percent, r.mine, r.leading]),
      [
        ['gta', 34, false, true],
        ['fh', 33, true, true],
        ['ds', 33, false, true],
      ],
    );
  });

  it('rien avant le vote (D7)', () => {
    assert.equal(pollRows(POLL), null);
  });

  it('se lisent à la voix et s’écrivent collés à leur mot', () => {
    assert.equal(votesLabel(1), '1 vote');
    assert.match(votesLabel(1234), /^1[  ]234 votes$/);
    assert.equal(
      pollRowAccessibilityLabel({
        id: 'gta',
        label: 'GTA VI',
        votes: 46,
        percent: 41,
        mine: true,
        leading: true,
      }),
      'GTA VI : 41 %, 46 votes, ta réponse, en tête',
    );
  });
});

describe('la date de fin, à l’heure du téléphone', () => {
  it('aujourd’hui, demain, un jour de la semaine, puis une date', () => {
    assert.equal(pollDeadlineLabel('2026-12-02T17:00:00Z', NOW), 'jusqu’à 18 h aujourd’hui');
    assert.equal(pollDeadlineLabel('2026-12-03T17:00:00Z', NOW), 'jusqu’à demain 18 h');
    assert.equal(pollDeadlineLabel('2026-12-05T17:30:00Z', NOW), 'jusqu’à samedi 18 h 30');
    assert.equal(pollDeadlineLabel('2026-12-12T17:00:00Z', NOW), 'jusqu’au 12 décembre');
  });

  it('terminé une fois passée, vide sans date', () => {
    assert.equal(pollDeadlineLabel('2026-12-02T11:00:00Z', NOW), 'Ce sondage est terminé');
    assert.equal(pollDeadlineLabel(null, NOW), '');
  });
});
