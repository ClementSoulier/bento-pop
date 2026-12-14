import { isMissingFunction } from './achievement-actions';
import { COLLECTION_QUERY_ROOT, type CollectionClient } from './collection-actions';
import {
  parseHistory,
  parsePartners,
  parseSpares,
  parseTrade,
  parseTradeRefusal,
  parseTrades,
  type Trade,
  type TradePartner,
  type TradeRefusalInfo,
  type TradeSpare,
} from './trades';
import type { VignetteHistoryRow } from '@/supabase/types';

/**
 * Les lectures et les gestes de l'échange, chantier 47 (§3 de
 * `docs/UX-47-ECHANGE.md`), par les fonctions de la base, seul chemin des
 * clients. Le client est passé en argument, comme pour la collection.
 *
 * Sous la racine de la collection : ce qui relit l'album relit aussi les
 * échanges, au retour sur l'écran comme au premier plan.
 */

export const myTradesKey = (userId: string) => [COLLECTION_QUERY_ROOT, 'trades', userId] as const;
export const tradeKey = (userId: string, tradeId: string) =>
  [COLLECTION_QUERY_ROOT, 'trade', userId, tradeId] as const;
export const partnersKey = (userId: string, give: string | null) =>
  [COLLECTION_QUERY_ROOT, 'trade-partners', userId, give] as const;
export const offersKey = (userId: string, other: string) =>
  [COLLECTION_QUERY_ROOT, 'trade-offers', userId, other] as const;
export const historyKey = (userId: string, vignetteId: string) =>
  [COLLECTION_QUERY_ROOT, 'history', userId, vignetteId] as const;

/** La base n'a pas répondu, ou pas lisiblement : rien n'est dit de l'échange. */
export class TradeCallError extends Error {}

type Answer = PromiseLike<{
  data: unknown;
  error: { code?: string | null; message: string } | null;
}>;

/** Une lecture ; une fonction absente vaut `missing`, la base n'est pas migrée. */
async function read<T>(call: Answer, parse: (data: unknown) => T, missing: T): Promise<T> {
  const { data, error } = await call;
  if (error) {
    if (isMissingFunction(error)) return missing;
    throw new TradeCallError(error.message);
  }
  return parse(data);
}

export const fetchMyTrades = (client: CollectionClient): Promise<Trade[]> =>
  read(client.rpc('my_trades', {}), parseTrades, []);

export const fetchTrade = (client: CollectionClient, tradeId: string): Promise<Trade | null> =>
  read(client.rpc('my_trade', { p_trade: tradeId }), parseTrade, null);

export const fetchPartners = (
  client: CollectionClient,
  give: string | null,
): Promise<TradePartner[]> =>
  read(client.rpc('trade_partners', { p_give: give }), parsePartners, []);

export type TradeOffers =
  | { kind: 'offers'; offers: TradeSpare[] }
  | { kind: 'refused'; refusal: TradeRefusalInfo };

export const fetchOffers = (client: CollectionClient, other: string): Promise<TradeOffers> =>
  read<TradeOffers>(
    client.rpc('trade_offers', { p_user: other }),
    (data) => {
      const refusal = parseTradeRefusal(data);
      if (refusal) return { kind: 'refused', refusal };
      const { offers } = (data ?? {}) as { offers?: unknown };
      return { kind: 'offers', offers: parseSpares(offers) };
    },
    { kind: 'offers', offers: [] },
  );

export const fetchHistory = (
  client: CollectionClient,
  vignetteId: string,
): Promise<VignetteHistoryRow | null> =>
  read(client.rpc('my_vignette_history', { p_vignette: vignetteId }), parseHistory, null);

// ─── Les gestes ─────────────────────────────────────────────────────────

export type TradeOutcome =
  | { kind: 'ok'; result: string; trade: Trade; token: string | null }
  | { kind: 'refused'; refusal: TradeRefusalInfo };

/** Un geste : l'échange tel qu'il est devenu, ou le refus de la base. Lève sans réponse lisible. */
async function act(call: Answer): Promise<TradeOutcome> {
  const { data, error } = await call;
  if (error) throw new TradeCallError(error.message);
  const refusal = parseTradeRefusal(data);
  if (refusal) return { kind: 'refused', refusal };
  const r = (data ?? {}) as { result?: unknown; trade?: unknown; token?: unknown };
  const trade = parseTrade(r.trade);
  if (!trade || typeof r.result !== 'string') throw new TradeCallError('réponse illisible');
  return {
    kind: 'ok',
    result: r.result,
    trade,
    token: typeof r.token === 'string' ? r.token : null,
  };
}

export const proposeTrade = (
  client: CollectionClient,
  p: { to: string; give: string; get: string },
): Promise<TradeOutcome> =>
  act(client.rpc('propose_trade', { p_to: p.to, p_give: p.give, p_get: p.get }));

export const answerTrade = (
  client: CollectionClient,
  tradeId: string,
  accept: boolean,
): Promise<TradeOutcome> => act(client.rpc('answer_trade', { p_trade: tradeId, p_accept: accept }));

export const cancelTrade = (client: CollectionClient, tradeId: string): Promise<TradeOutcome> =>
  act(client.rpc('cancel_trade', { p_trade: tradeId }));

// ─── En vrai (§3.6) ─────────────────────────────────────────────────────

export const startLiveTrade = (client: CollectionClient, give: string): Promise<TradeOutcome> =>
  act(client.rpc('start_live_trade', { p_give: give }));

export type LiveReading =
  | { kind: 'read'; trade: Trade; choices: TradeSpare[] }
  | { kind: 'refused'; refusal: TradeRefusalInfo };

/** Le QR lu : ce que l'autre propose, et mes doubles à donner en retour. */
export async function readLiveTrade(client: CollectionClient, token: string): Promise<LiveReading> {
  const { data, error } = await client.rpc('read_live_trade', { p_token: token });
  if (error) throw new TradeCallError(error.message);
  const refusal = parseTradeRefusal(data);
  if (refusal) return { kind: 'refused', refusal };
  const r = (data ?? {}) as { trade?: unknown; choices?: unknown };
  const trade = parseTrade(r.trade);
  if (!trade) throw new TradeCallError('réponse illisible');
  return { kind: 'read', trade, choices: parseSpares(r.choices) };
}

export const chooseLiveTrade = (
  client: CollectionClient,
  token: string,
  give: string,
): Promise<TradeOutcome> => act(client.rpc('choose_live_trade', { p_token: token, p_give: give }));

export const confirmLiveTrade = (
  client: CollectionClient,
  tradeId: string,
  get: string,
): Promise<TradeOutcome> => act(client.rpc('confirm_live_trade', { p_trade: tradeId, p_get: get }));
