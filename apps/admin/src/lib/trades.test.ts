import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  TRADES_NOT_MIGRATED,
  TRADE_STATUSES,
  TRADE_STATUS_BADGES,
  TRADE_STATUS_LABELS,
  canVoid,
  likePattern,
  parseTradeFilter,
  sideName,
  tradeFilterHref,
  tradesError,
  voidSummary,
  type TradeLogRow,
} from './trades';

const trade = (over: Partial<TradeLogRow> = {}): TradeLogRow => ({
  id: 't1',
  mode: 'remote',
  status: 'done',
  from: { id: 'u1', pseudo: 'lea' },
  to: { id: 'u2', pseudo: 'sam.joue' },
  give: { name: 'Popy diable', number: 2, seriesName: 'Les humeurs' },
  get: { name: 'Popy intello', number: 6, seriesName: 'Les humeurs' },
  createdAt: '2026-12-12T01:00:00Z',
  closedAt: '2026-12-12T02:00:00Z',
  voidedAt: null,
  voidReason: null,
  ...over,
});

describe('le filtre du journal', () => {
  it('lit l’adresse : un état connu, un pseudo avec ou sans arobase, une page', () => {
    assert.deepEqual(parseTradeFilter({ etat: 'done', pseudo: ' @Lea ', page: '3' }), {
      status: 'done',
      pseudo: 'lea',
      page: 3,
    });
    assert.deepEqual(parseTradeFilter({}), { status: null, pseudo: '', page: 1 });
  });

  it('une valeur inconnue ne filtre rien', () => {
    for (const page of ['0', '-2', 'deux', '', '99999']) {
      assert.equal(parseTradeFilter({ page }).page, 1, page);
    }
    assert.equal(parseTradeFilter({ etat: 'troc' }).status, null);
    assert.equal(parseTradeFilter({ etat: ['refused', 'done'] }).status, 'refused');
  });

  it('son adresse se relit, sans ce qui vaut son défaut', () => {
    const filter = { status: 'voided', pseudo: 'sam.joue', page: 2 } as const;
    const href = tradeFilterHref(filter);
    assert.equal(href, '/collection/echanges?etat=voided&pseudo=sam.joue&page=2');
    const params = Object.fromEntries(new URL(href, 'https://x.test').searchParams);
    assert.deepEqual(parseTradeFilter(params), filter);
    assert.equal(tradeFilterHref({ status: null, pseudo: '', page: 1 }), '/collection/echanges');
  });

  it('les jokers d’un pseudo se cherchent tels quels', () => {
    assert.equal(likePattern('popy_se5'), '%popy\\_se5%');
    assert.equal(likePattern('100%'), '%100\\%%');
  });
});

describe('un échange', () => {
  it('chaque état a son nom et sa couleur', () => {
    for (const status of TRADE_STATUSES) {
      assert.ok(TRADE_STATUS_LABELS[status]);
      assert.match(TRADE_STATUS_BADGES[status], /^admin-badge /);
    }
    assert.equal(new Set(Object.values(TRADE_STATUS_LABELS)).size, TRADE_STATUSES.length);
  });

  it('seul un échange fait s’annule, entre deux comptes qui existent', () => {
    assert.equal(canVoid(trade()), true);
    for (const status of TRADE_STATUSES.filter((s) => s !== 'done')) {
      assert.equal(canVoid(trade({ status })), false, status);
    }
    assert.equal(canVoid(trade({ to: { id: null, pseudo: null } })), false);
  });

  it('dit ce que l’annulation rend à chacun', () => {
    assert.equal(
      voidSummary(trade()),
      '« Popy diable » revient à @lea, « Popy intello » à @sam.joue.',
    );
    assert.equal(sideName({ id: null, pseudo: null }), 'compte supprimé');
  });
});

describe('les refus de la base', () => {
  it('en phrases, sans le nom de la table', () => {
    assert.equal(
      tradesError({
        code: '22023',
        message: "vignette_trades : un des deux exemplaires est reparti ou n'existe plus",
      }),
      'Un des deux exemplaires est reparti ou n’existe plus.',
    );
  });

  it('une base pas encore migrée le dit', () => {
    for (const code of ['42703', '42P01', 'PGRST202', 'PGRST205']) {
      assert.equal(tradesError({ code, message: 'x' }), TRADES_NOT_MIGRATED);
    }
  });
});
