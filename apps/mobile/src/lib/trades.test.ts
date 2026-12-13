import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { TradeError, VignetteHistoryRow } from '@/supabase/types';
import { buildAlbum, holdingsFromMine, parseAppCatalogue, parseMyCollection } from './collection';
import {
  TRADE_TOO_OLD_VIEW,
  confirmCaption,
  deadlineLine,
  doneLine,
  filterPartners,
  historySteps,
  liveCaption,
  liveEndView,
  liveToken,
  liveUrl,
  myDoubles,
  parseHistory,
  parsePartners,
  parseSpares,
  parseTrade,
  parseTradeDetail,
  parseTradeRefusal,
  parseTradeVignette,
  parseTrades,
  partnerLine,
  remainingLabel,
  secondsLeft,
  tradeDetail,
  tradeEndLine,
  tradePair,
  tradeRefusalView,
  tradeRowLabel,
  tradeSections,
  tradeState,
  tradeSummaryLabel,
  tradesEntry,
  type Trade,
} from './trades';

const SERIES = '11111111-1111-4111-8111-111111111111';
const id = (n: number) => `22222222-2222-4222-8222-22222222222${n}`;

const art = (n: number, name: string, over: Record<string, unknown> = {}) => ({
  series_id: SERIES,
  series_name: 'Les Popys',
  series_kind: 'permanent',
  series_size: 9,
  vignette_id: id(n),
  number: n,
  name,
  rarity: 'rare',
  content: 'popy',
  popy: 'content',
  tint: 'yolk',
  ...over,
});

/** Les espaces insécables comme des espaces : ce test porte sur les mots. */
const flat = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

const NOW = Date.parse('2026-12-14T12:00:00Z');
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();

const raw = (over: Record<string, unknown> = {}) => ({
  id: '33333333-3333-4333-8333-333333333333',
  mode: 'remote',
  status: 'open',
  mine: false,
  other: { id: 'u2', pseudo: 'sam.joue', display_name: 'Sam', avatar: 'intello' },
  give: art(2, 'Popy diable'),
  get: art(6, 'Popy intello'),
  give_copies: 2,
  get_copies: 0,
  other_has: false,
  me_ok: false,
  other_ok: true,
  created_at: at(-24),
  expires_at: at(48),
  closed_at: null,
  ...over,
});

const trade = (over: Record<string, unknown> = {}): Trade => {
  const t = parseTrade(raw(over));
  assert.ok(t);
  return t;
};

describe('relire ce que rend la base', () => {
  it('une vignette seule garde son numéro et la taille de sa série', () => {
    const v = parseTradeVignette(art(6, 'Popy intello'));
    assert.equal(v?.vignette.number, 6);
    assert.equal(v?.series.size, 9);
    assert.equal(v?.series.name, 'Les Popys');
  });

  it('une vignette illisible ne se dessine pas', () => {
    assert.equal(parseTradeVignette(null), null);
    assert.equal(parseTradeVignette(art(6, 'Popy', { content: 'hologramme' })), null);
    assert.equal(parseTradeVignette(art(6, 'Popy', { series_size: 5 })), null);
    assert.equal(parseTradeVignette(art(0, 'Popy')), null);
  });

  it('un échange vu de mon côté', () => {
    const t = trade();
    assert.equal(tradePair(t), 'Popy diable contre Popy intello');
    assert.equal(t.other?.pseudo, 'sam.joue');
    assert.equal(t.giveCopies, 2);
  });

  it('en vrai, une seule vignette tant que l’autre n’a pas choisi', () => {
    assert.equal(trade({ mode: 'live', get: null, other: null }).get, null);
    assert.equal(parseTrade(raw({ give: null, get: null })), null);
  });

  it('écarte un échange dont l’état ou une vignette lui est inconnu', () => {
    assert.equal(parseTrade(raw({ status: 'en_pause' })), null);
    assert.equal(parseTrade(raw({ get: art(6, 'Popy', { content: 'hologramme' }) })), null);
    assert.equal(parseTrades([raw(), raw({ mode: 'pigeon' }), null]).length, 1);
    assert.deepEqual(parseTrades('rien'), []);
  });

  it('les doubles de l’autre et les abonnés mutuels', () => {
    const [spare] = parseSpares([
      { vignette: art(6, 'Popy intello'), copies: 3, other_has: true },
      {},
    ]);
    assert.equal(spare?.copies, 3);
    assert.equal(spare?.otherHas, true);
    const partners = parsePartners([
      { user_id: 'u1', pseudo: 'lea.cine', display_name: 'Léa', vignettes: 31, offers: 4 },
      { user_id: 'u2', pseudo: '' },
    ]);
    assert.equal(partners.length, 1);
    assert.equal(partners[0]?.hasGive, false);
  });
});

describe('mes doubles', () => {
  const names = ['Popy content', 'Popy diable', 'Popy triste'];
  const catalogue = parseAppCatalogue(names.map((n, i) => art(i + 1, n, { series_size: 3 })));
  const album = (copies: number[]) =>
    buildAlbum(
      catalogue,
      holdingsFromMine(
        parseMyCollection(
          copies.flatMap((n, i) =>
            Array.from({ length: n }, (_, k) => ({
              copy_id: `c-${i}-${k}`,
              vignette_id: id(i + 1),
              source: 'gift',
              obtained_at: at(-100 + k),
              seen_at: at(-10),
            })),
          ),
        ),
      ),
    );

  it('seulement ce que j’ai en plus d’un exemplaire', () => {
    const doubles = myDoubles(album([3, 2, 1]), []);
    assert.deepEqual(
      doubles.map((d) => [d.vignette.name, d.copies, d.free]),
      [
        ['Popy content', 3, 2],
        ['Popy diable', 2, 1],
      ],
    );
  });

  it('un double proposé n’est plus libre, et dit quel échange le tient', () => {
    const mine = trade({ mine: true });
    const diable = myDoubles(album([3, 2, 1]), [mine])[1];
    assert.equal(diable?.free, 0);
    assert.equal(diable?.heldBy?.id, mine.id);
  });

  it('une proposition reçue ne tient pas mon double (T5)', () => {
    const diable = myDoubles(album([3, 2, 1]), [trade({ mine: false })])[1];
    assert.equal(diable?.free, 1);
    assert.equal(diable?.heldBy, null);
  });

  it('un échange fini libère le double', () => {
    const done = trade({ mine: true, status: 'expired', closed_at: at(-1) });
    assert.equal(myDoubles(album([1, 2, 1]), [done])[0]?.free, 1);
  });

  it('l’entrée de la collection : des doubles, ou des échanges', () => {
    assert.equal(tradesEntry(album([1, 1, 1]), []), null);
    assert.equal(tradesEntry(null, []), null);
    assert.deepEqual(tradesEntry(album([3, 2, 1]), []), {
      title: 'Échanger tes doubles',
      detail: '3 doubles à échanger',
      waiting: false,
    });
    assert.deepEqual(tradesEntry(album([1, 1, 1]), [trade()]), {
      title: 'Tes échanges',
      detail: '@sam.joue te propose un échange',
      waiting: true,
    });
    assert.equal(
      tradesEntry(album([2, 1, 1]), [trade(), trade()])?.detail,
      '2 propositions t’attendent',
    );
    assert.equal(
      tradesEntry(album([1, 1, 1]), [trade({ status: 'done' })])?.detail,
      'Ceux qui attendent et ceux qui sont faits',
    );
  });
});

describe('mes échanges (x04)', () => {
  it('trois sections, sans les vides', () => {
    const sections = tradeSections([
      trade(),
      trade({ mine: true }),
      trade({ status: 'done', closed_at: at(-5) }),
      trade({ status: 'refused', closed_at: at(-5) }),
    ]);
    assert.deepEqual(
      sections.map((s) => [s.title, s.data.length]),
      [
        ['À toi de répondre', 1],
        ['En attente de réponse', 1],
        ['Terminés', 2],
      ],
    );
    assert.deepEqual(tradeSections([]), []);
  });

  it('la pastille de chaque état', () => {
    assert.equal(tradeState(trade()).label, 'À toi');
    assert.equal(tradeState(trade({ mine: true })).label, 'En attente');
    assert.equal(tradeState(trade({ mode: 'live' })).label, 'En attente');
    assert.deepEqual(tradeState(trade({ status: 'done' })), {
      label: 'Échangé',
      tone: 'live',
      spoken: 'échangé',
    });
    assert.equal(tradeState(trade({ status: 'refused' })).label, 'Refusé');
    assert.equal(tradeState(trade({ status: 'expired' })).label, 'Expiré');
    assert.equal(tradeState(trade({ status: 'cancelled' })).label, 'Annulé');
    assert.equal(tradeState(trade({ status: 'voided' })).label, 'Annulé');
  });

  it('la ligne : ce que je donne, ce que je reçois, puis quand', () => {
    const pair = 'Popy diable contre Popy intello';
    const said = (t: Trade) => flat(tradeDetail(t, NOW));
    assert.equal(said(trade()), `${pair} · expire dans 2 jours`);
    assert.equal(said(trade({ mine: true })), `${pair} · envoyée hier`);
    assert.equal(said(trade({ mine: true, created_at: at(-1) })), `${pair} · envoyée aujourd’hui`);
    assert.equal(
      said(trade({ mine: true, created_at: at(-50) })),
      `${pair} · envoyée il y a 2 jours`,
    );
    assert.equal(
      said(trade({ status: 'done', closed_at: '2027-03-08T10:00:00Z' })),
      `${pair} · 8 mars`,
    );
  });

  it('se lit d’une traite', () => {
    assert.equal(
      tradeRowLabel(trade(), NOW),
      '@sam.joue, Popy diable contre Popy intello, expire dans 2 jours, à toi de répondre',
    );
    assert.equal(
      tradeSummaryLabel(trade()),
      'Échange avec @sam.joue : tu donnes Popy diable, tu reçois Popy intello',
    );
    assert.equal(
      tradeSummaryLabel(trade(), true),
      'Échange avec @sam.joue : tu as donné Popy diable, tu as reçu Popy intello',
    );
    assert.match(tradeRowLabel(trade({ other: null }), NOW), /^Compte supprimé, /);
  });

  it('le délai, en jours, en heures, en minutes', () => {
    assert.equal(remainingLabel(at(72), NOW), 'dans 3 jours');
    assert.equal(remainingLabel(at(24), NOW), 'dans 1 jour');
    assert.equal(remainingLabel(at(5), NOW), 'dans 5 h');
    assert.equal(remainingLabel(at(0.2), NOW), 'dans 12 min');
    assert.equal(remainingLabel(at(-1), NOW), 'dans 1 min');
  });

  it('l’échéance se dit à l’heure de Paris, et le 1er du mois se dit « 1er »', () => {
    assert.equal(
      flat(deadlineLine({ expiresAt: '2027-03-16T17:40:00Z' }, Date.parse('2027-03-14T17:00:00Z'))),
      'Il expire dans 2 jours, le 16 mars à 18 h 40.',
    );
    assert.match(
      deadlineLine({ expiresAt: '2027-01-01T09:00:00Z' }, Date.parse('2026-12-30T09:00:00Z')),
      /le 1er.janvier à 10/,
    );
  });

  it('chaque fin se dit, sans reproche', () => {
    assert.match(tradeEndLine(trade({ status: 'refused', mine: true })), /^@sam\.joue a refusé/);
    assert.match(tradeEndLine(trade({ status: 'refused' })), /^Tu as refusé/);
    assert.match(
      tradeEndLine(trade({ status: 'expired', mine: true, other: null })),
      /^L’autre compte/,
    );
    assert.match(tradeEndLine(trade({ status: 'cancelled', mine: true })), /^Tu as annulé/);
    assert.match(tradeEndLine(trade({ status: 'voided' })), /^L’équipe a annulé/);
    assert.equal(tradeEndLine(trade()), '');
  });
});

describe('proposer', () => {
  it('ce que chaque abonné a pour moi', () => {
    assert.equal(
      partnerLine({ vignettes: 31, offers: 4 }),
      '31 vignettes · 4 doubles que tu n’as pas',
    );
    assert.equal(
      partnerLine({ vignettes: 18, offers: 1 }),
      '18 vignettes · 1 double que tu n’as pas',
    );
    assert.equal(partnerLine({ vignettes: 1, offers: 0 }), '1 vignette · aucun double pour toi');
  });

  it('cherche par pseudo ou par nom, sans accent ni arobase', () => {
    const partners = parsePartners([
      { user_id: 'u1', pseudo: 'lea.cine', display_name: 'Léa', vignettes: 31, offers: 4 },
      { user_id: 'u2', pseudo: 'sam.joue', display_name: null, vignettes: 18, offers: 1 },
    ]);
    assert.equal(filterPartners(partners, '').length, 2);
    assert.equal(filterPartners(partners, '@SAM')[0]?.pseudo, 'sam.joue');
    assert.equal(filterPartners(partners, 'léa')[0]?.pseudo, 'lea.cine');
    assert.equal(filterPartners(partners, 'lea ')[0]?.pseudo, 'lea.cine');
    assert.equal(filterPartners(partners, 'zoé').length, 0);
  });
});

describe('les refus (x08)', () => {
  const view = (data: Record<string, unknown>, mode: 'remote' | 'live' = 'remote') => {
    const refusal = parseTradeRefusal(data);
    assert.ok(refusal);
    return tradeRefusalView(refusal, mode);
  };
  const ALL: TradeError[] = [
    'disabled',
    'needs_account',
    'suspended',
    'impossible',
    'not_mutual',
    'daily_limit',
    'other_limit',
    'proposal_limit',
    'not_double',
    'in_play',
    'gone',
    'closed',
    'unknown',
    'own',
    'taken',
    'stale',
    'changed',
  ];

  it('chacun a un titre, une phrase et un bouton', () => {
    for (const error of ALL) {
      const v = view({ error });
      assert.ok(v.title && v.message && v.primary, error);
      assert.doesNotMatch(`${v.title}${v.message}`, /—/, error);
    }
  });

  it('un double déjà proposé mène à sa proposition', () => {
    const v = view({ error: 'in_play', trade_id: 't1', pseudo: 'lea.cine' });
    assert.equal(
      v.message,
      'Tu l’as proposé à @lea.cine. Attends sa réponse, ou annule cette proposition.',
    );
    assert.equal(v.next, 'see');
    assert.equal(v.tradeId, 't1');
    assert.equal(view({ error: 'in_play' }).next, 'close');
  });

  it('un blocage se lit comme tout échange impossible, une raison neuve aussi', () => {
    assert.equal(view({ error: 'impossible' }).title, 'Cet échange n’est pas possible');
    assert.deepEqual(view({ error: 'une_raison_a_venir' }), view({ error: 'impossible' }));
    assert.doesNotMatch(view({ error: 'impossible' }).message, /bloqu/);
  });

  it('un code illisible et un échange disparu ne se disent pas pareil', () => {
    assert.notEqual(view({ error: 'unknown' }, 'live').title, view({ error: 'unknown' }).title);
  });

  it('une réponse sans erreur n’est pas un refus', () => {
    assert.equal(parseTradeRefusal({ result: 'proposed' }), null);
    assert.equal(parseTradeRefusal(null), null);
  });
});

describe('en vrai (x05)', () => {
  it('le jeton d’un QR : douze signes, la casse à part', () => {
    assert.equal(liveToken('ABCDEFGH2345'), 'ABCDEFGH2345');
    assert.equal(liveToken(' abcdefgh2345 '), 'ABCDEFGH2345');
    assert.equal(liveToken('ABCDEFGH234'), null);
    assert.equal(liveToken('ABCDEFGH2340'), null);
    assert.equal(liveToken(undefined), null);
  });

  it('ce qui reste du code', () => {
    assert.equal(secondsLeft(new Date(NOW + 94_000).toISOString(), NOW), 94);
    assert.equal(secondsLeft(at(-1), NOW), 0);
    assert.equal(liveCaption(94), 'Ce code marche encore 1 min 34');
    assert.equal(liveCaption(120), 'Ce code marche encore 2 min');
    assert.equal(liveCaption(8), 'Ce code marche encore 8 s');
    assert.equal(liveCaption(0), 'Ce code ne marche plus');
  });

  it('le QR porte la page du site, et l’app relit le même jeton', () => {
    const url = liveUrl('ABCDEFGH2345');
    assert.equal(url, 'https://bento-pop.com/echange/ABCDEFGH2345');
    assert.equal(liveToken(url.split('/').at(-1)), 'ABCDEFGH2345');
  });

  it('les deux minutes se comptent à l’heure de la base, pas à celle du téléphone', () => {
    const live = { mode: 'live', expires_at: at(0.05), now: at(0) };
    // Un téléphone en avance d'une heure : il reste toujours trois minutes.
    const late = parseTrade(raw(live), NOW + 3_600_000);
    assert.equal(secondsLeft(late?.expiresAt ?? '', NOW + 3_600_000), 180);
    // À distance, la date s'affiche : elle reste celle de la base.
    assert.equal(parseTrade(raw({ now: at(0) }), NOW + 3_600_000)?.expiresAt, at(48));
  });

  it('la fin de la confirmation se dit à partir de trente secondes', () => {
    assert.equal(confirmCaption(31), null);
    assert.equal(flat(confirmCaption(30) ?? ''), 'Encore 30 s pour confirmer');
    assert.equal(confirmCaption(0), null);
  });

  it('un échange qui s’arrête dit pourquoi ; fait ou ouvert, rien', () => {
    assert.equal(liveEndView(trade({ status: 'open' })), null);
    assert.equal(liveEndView(trade({ status: 'done' })), null);
    assert.match(
      liveEndView(trade({ status: 'cancelled' }))?.message ?? '',
      /^@sam\.joue a arrêté/,
    );
    assert.equal(liveEndView(trade({ status: 'expired' }))?.title, 'Le temps est passé');
  });

  it('sans bento, un lien mène à composer ; une app trop ancienne, à sa mise à jour', () => {
    const refusal = parseTradeRefusal({ error: 'needs_account' });
    assert.ok(refusal);
    assert.equal(tradeRefusalView(refusal, 'live').next, 'keep');
    assert.equal(tradeRefusalView(refusal, 'live', false).next, 'compose');
    assert.equal(TRADE_TOO_OLD_VIEW.next, 'update');
  });

  it('l’échange fait', () => {
    assert.equal(
      doneLine(trade()),
      'Popy intello rejoint ta collection. Popy diable part chez @sam.joue, avec son histoire.',
    );
  });
});

describe('l’histoire d’un exemplaire (x07)', () => {
  const history = (over: Record<string, unknown> = {}): VignetteHistoryRow => {
    const h = parseHistory({
      copy_id: 'c1',
      serial: null,
      origin: { source: 'capsule', at: '2026-12-09T11:00:00Z', me: true, pseudo: 'moi' },
      moves: [],
      ...over,
    });
    assert.ok(h);
    return h;
  };

  it('une vignette jamais échangée', () => {
    assert.deepEqual(historySteps(history()), [
      { icon: 'star', title: 'Sortie d’une capsule', body: 'Par toi, le 9 décembre 2026.' },
    ]);
  });

  it('une légendaire de salon, passée de main en main', () => {
    const steps = historySteps(
      history({
        serial: 112,
        origin: {
          source: 'code',
          at: '2027-07-09T10:00:00Z',
          me: false,
          pseudo: 'lea.cine',
          event_name: 'Japan Expo 2027',
        },
        moves: [
          { at: '2028-01-03T10:00:00Z', mode: 'remote', from: 'lea.cine', to: null },
          { at: '2028-02-02T10:00:00Z', mode: 'live', from: null, to: 'sam.joue' },
          { at: '2028-03-12T10:00:00Z', mode: 'live', from: 'sam.joue', to_me: true, to: 'moi' },
        ],
      }),
    );
    assert.deepEqual(
      steps.map((s) => [s.title, s.body]),
      [
        ['Obtenue à Japan Expo 2027', 'Par @lea.cine, le 9 juillet 2027, avec une carte du stand.'],
        ['Échangée', 'De @lea.cine à un autre compte, le 3 janvier 2028, à distance.'],
        ['Échangée', 'D’un autre compte à @sam.joue, le 2 février 2028, en vrai.'],
        ['Arrivée chez toi', 'Échangée avec @sam.joue, le 12 mars 2028, en vrai, face à face.'],
      ],
    );
  });

  it('venue d’un code d’épisode : le numéro et sa saison (D25 du 45)', () => {
    const title = (origin: Record<string, unknown>) =>
      historySteps(history({ origin: { source: 'code', at: at(0), me: true, ...origin } }))[0]
        ?.title;
    assert.equal(
      title({ episode_season: 2, episode_number: 11 }),
      'Obtenue avec le code de l’épisode 11 de la saison\u00a02',
    );
    assert.equal(title({ episode_number: 11 }), 'Obtenue avec le code de l’épisode 11');
    assert.equal(title({ episode_season: 2 }), 'Obtenue avec un code');
  });

  it('l’année se lit à l’heure de Paris', () => {
    const [step] = historySteps(
      history({ origin: { source: 'gift', at: '2026-12-31T23:30:00Z', me: true } }),
    );
    assert.match(step?.body ?? '', /^À toi, le 1er janvier 2027/);
  });

  it('une origine illisible ne se montre pas', () => {
    assert.equal(parseHistory({ copy_id: 'c1', origin: { source: 'troc', at: at(0) } }), null);
    assert.equal(parseHistory(null), null);
  });
});

describe('le détail d’une ligne de Notifs', () => {
  it('l’échange et ses deux vignettes', () => {
    assert.deepEqual(parseTradeDetail('["t1","Popy diable","Popy intello"]'), {
      tradeId: 't1',
      give: 'Popy diable',
      get: 'Popy intello',
    });
    for (const bad of [null, '', 'rien', '{}', '["t1"]', '["t1",2,3]']) {
      assert.equal(parseTradeDetail(bad), null);
    }
  });
});
