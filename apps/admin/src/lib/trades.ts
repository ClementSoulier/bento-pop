/**
 * Les échanges de vignettes de l'app mobile, côté back-office. Chantier 47,
 * §6 de `docs/UX-47-ECHANGE.md`.
 *
 * Depuis la migration `20261213100000_echanges.sql`, deux comptes gardés
 * s'échangent un double contre un double, à distance ou en vrai. Tout se
 * décide dans la base ; l'équipe lit le journal, annule un échange fait, et
 * coupe ou rend l'échange d'un compte. Chaque geste porte un motif.
 *
 * Deux moitiés, comme `codes.ts` : les fonctions pures, testées par
 * `trades.test.ts`, puis les accès à la base, rejoués contre le Supabase
 * local par `scripts/check-trades-bo.ts`.
 */
import type { Database } from '@bento-pop/supabase-mobile/types';
import { dbError, loadVignettesById, type Done, type MobileClient } from './collection';

type DbTrade = Database['public']['Tables']['vignette_trades']['Row'];
export type TradeStatus = DbTrade['status'];
export type TradeMode = DbTrade['mode'];

// ─── Les mots ────────────────────────────────────────────────────────────

export const TRADE_STATUSES: readonly TradeStatus[] = [
  'open',
  'done',
  'refused',
  'cancelled',
  'expired',
  'voided',
];

export const TRADE_STATUS_LABELS: Record<TradeStatus, string> = {
  open: 'En attente',
  done: 'Fait',
  refused: 'Refusé',
  cancelled: 'Annulé par un compte',
  expired: 'Expiré',
  voided: 'Annulé par l’équipe',
};

export const TRADE_STATUS_BADGES: Record<TradeStatus, string> = {
  open: 'admin-badge admin-badge-info',
  done: 'admin-badge admin-badge-success',
  refused: 'admin-badge admin-badge-muted',
  cancelled: 'admin-badge admin-badge-muted',
  expired: 'admin-badge admin-badge-muted',
  voided: 'admin-badge admin-badge-warn',
};

export const TRADE_MODE_LABELS: Record<TradeMode, string> = {
  remote: 'À distance',
  live: 'En vrai',
};

// ─── Le filtre du journal ────────────────────────────────────────────────

export const TRADES_PER_PAGE = 50;

export type TradeFilter = { status: TradeStatus | null; pseudo: string; page: number };

type Param = string | string[] | undefined;
const first = (value: Param) => (Array.isArray(value) ? value[0] : value) ?? '';

/** Le filtre tel que l'adresse le porte ; une valeur inconnue ne filtre rien. */
export function parseTradeFilter(params: Record<string, Param>): TradeFilter {
  const status = TRADE_STATUSES.find((s) => s === first(params.etat)) ?? null;
  const pseudo = first(params.pseudo).trim().replace(/^@/, '').toLowerCase().slice(0, 40);
  const page = Number.parseInt(first(params.page), 10);
  return { status, pseudo, page: Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1 };
}

/** L'adresse d'un filtre, sans ce qui vaut son défaut. */
export function tradeFilterHref(filter: TradeFilter): string {
  const params = new URLSearchParams();
  if (filter.status) params.set('etat', filter.status);
  if (filter.pseudo) params.set('pseudo', filter.pseudo);
  if (filter.page > 1) params.set('page', String(filter.page));
  const query = params.toString();
  return `/collection/echanges${query ? `?${query}` : ''}`;
}

/** Un texte cherché tel quel par `ilike` : ses jokers ne comptent pas. */
export function likePattern(text: string): string {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}

// ─── Un échange ──────────────────────────────────────────────────────────

/** Un des deux comptes ; sans pseudo, il n'existe plus. */
export type TradeSide = { id: string | null; pseudo: string | null };

export type TradeVignetteName = { name: string; number: number; seriesName: string };

export type TradeLogRow = {
  id: string;
  mode: TradeMode;
  status: TradeStatus;
  from: TradeSide;
  to: TradeSide;
  /** Ce que `from` donne, et ce qu'il reçoit. */
  give: TradeVignetteName | null;
  get: TradeVignetteName | null;
  createdAt: string;
  closedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
};

/** « @lea », ou le compte disparu. */
export function sideName(side: TradeSide): string {
  return side.pseudo ? `@${side.pseudo}` : 'compte supprimé';
}

/** Seul un échange fait s'annule, entre deux comptes qui existent encore. */
export function canVoid(trade: Pick<TradeLogRow, 'status' | 'from' | 'to'>): boolean {
  return trade.status === 'done' && trade.from.id !== null && trade.to.id !== null;
}

/** Ce que l'annulation rend à chacun, dit avant de confirmer. */
export function voidSummary(trade: TradeLogRow): string {
  const give = trade.give?.name ?? 'sa vignette';
  const get = trade.get?.name ?? 'sa vignette';
  return `« ${give} » revient à ${sideName(trade.from)}, « ${get} » à ${sideName(trade.to)}.`;
}

// ─── La base ─────────────────────────────────────────────────────────────

export class TradesNotMigrated extends Error {
  constructor() {
    super('La migration des échanges n’est pas encore jouée sur cette base.');
  }
}

/** Ce que répond une base sans la migration du 47 : colonne, table ou fonction absente. */
const BEFORE_47_CODES = new Set(['42703', '42P01', 'PGRST205', 'PGRST202', 'PGRST204', '42883']);

export const TRADES_NOT_MIGRATED =
  'La base de l’app ne connaît pas encore les échanges : la migration 20261213100000_echanges.sql n’est pas jouée.';

type BaseError = { code?: string; message: string };

function tradesFail(what: string, error: BaseError): never {
  if (error.code !== undefined && BEFORE_47_CODES.has(error.code)) throw new TradesNotMigrated();
  throw new Error(`${what} : ${error.message}`);
}

/** Les refus de la base sur les échanges, en phrases, sans le nom de la table. */
export function tradesError(error: BaseError): string {
  if (error.code !== undefined && BEFORE_47_CODES.has(error.code)) return TRADES_NOT_MIGRATED;
  const m = error.message.match(/^vignette_trades : (.+)$/);
  if (m?.[1]) {
    const sentence = m[1].replace(/'/g, '’');
    return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
  }
  return dbError(error);
}

/** L'interrupteur des échanges, `app_config.trades_enabled` (T4). */
export async function loadTradesEnabled(db: MobileClient): Promise<boolean> {
  const { data, error } = await db
    .from('app_config')
    .select('trades_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error) tradesFail('lecture de l’interrupteur des échanges', error);
  return data?.trades_enabled ?? false;
}

/**
 * Ouvre ou met en pause les échanges. Ouverts, les succès actifs du compteur
 * « échanges » sont accordés à ceux qui les méritent déjà, comme à l'allumage
 * de la collection : le compteur se tait tant que l'interrupteur est éteint.
 */
export async function setTradesEnabled(db: MobileClient, enabled: boolean): Promise<Done> {
  const { error } = await db.from('app_config').update({ trades_enabled: enabled }).eq('id', 1);
  if (error) return { ok: false, error: tradesError(error) };
  if (!enabled) return { ok: true, value: undefined };
  const { data: keys, error: readError } = await db
    .from('achievements')
    .select('key')
    .eq('active', true)
    .eq('counter', 'trades');
  if (readError) {
    return {
      ok: false,
      error: `Ouverts, mais le rattrapage des succès échoue : ${readError.message}`,
    };
  }
  for (const { key } of keys ?? []) {
    const res = await db.rpc('award_achievement_to_all', { p_key: key });
    if (res.error) {
      return {
        ok: false,
        error: `Ouverts, mais le rattrapage de « ${key} » échoue : ${res.error.message}`,
      };
    }
  }
  return { ok: true, value: undefined };
}

const TRADE_COLUMNS =
  'id, mode, status, from_user, to_user, give_vignette, get_vignette, created_at, closed_at, voided_at, void_reason';
type TradeRow = Pick<
  DbTrade,
  | 'id'
  | 'mode'
  | 'status'
  | 'from_user'
  | 'to_user'
  | 'give_vignette'
  | 'get_vignette'
  | 'created_at'
  | 'closed_at'
  | 'voided_at'
  | 'void_reason'
>;

/** Les pseudos et les vignettes des lignes lues. */
async function nameTrades(db: MobileClient, rows: readonly TradeRow[]): Promise<TradeLogRow[]> {
  const userIds = [...new Set(rows.flatMap((r) => [r.from_user, r.to_user]))].filter(
    (id) => id !== null,
  );
  const vignetteIds = rows.flatMap((r) => [r.give_vignette, r.get_vignette]);
  const [users, boxes] = await Promise.all([
    userIds.length > 0
      ? db.from('users').select('id, pseudo').in('id', userIds)
      : Promise.resolve({ data: [], error: null }),
    loadVignettesById(
      db,
      vignetteIds.filter((id) => id !== null),
    ),
  ]);
  if (users.error) tradesFail('lecture des comptes', users.error);
  const pseudos = new Map((users.data ?? []).map((u) => [u.id, u.pseudo]));
  const side = (id: string | null): TradeSide => ({
    id,
    pseudo: id === null ? null : (pseudos.get(id) ?? null),
  });
  const vignette = (id: string | null): TradeVignetteName | null => {
    const box = id === null ? undefined : boxes.get(id);
    return box
      ? { name: box.vignette.name, number: box.vignette.number, seriesName: box.series.name }
      : null;
  };
  return rows.map((r) => ({
    id: r.id,
    mode: r.mode,
    status: r.status,
    from: side(r.from_user),
    to: side(r.to_user),
    give: vignette(r.give_vignette),
    get: vignette(r.get_vignette),
    createdAt: r.created_at,
    closedAt: r.closed_at,
    voidedAt: r.voided_at,
    voidReason: r.void_reason,
  }));
}

/** Au-delà, la recherche d'un pseudo est trop large pour une adresse. */
const PSEUDO_MATCHES_MAX = 100;

/**
 * Le journal, du plus récent au plus ancien. Un QR montré que personne n'a lu
 * n'y figure pas : il n'a pas d'autre compte, et la base l'efface après un
 * jour.
 */
export async function loadTrades(
  db: MobileClient,
  filter: TradeFilter,
): Promise<{ rows: TradeLogRow[]; total: number }> {
  let ids: string[] | null = null;
  if (filter.pseudo) {
    const { data, error } = await db
      .from('users')
      .select('id')
      .ilike('pseudo', likePattern(filter.pseudo))
      .order('pseudo')
      .limit(PSEUDO_MATCHES_MAX);
    if (error) tradesFail('recherche d’un compte', error);
    ids = (data ?? []).map((u) => u.id);
    if (ids.length === 0) return { rows: [], total: 0 };
  }
  let query = db
    .from('vignette_trades')
    .select(TRADE_COLUMNS, { count: 'exact' })
    .not('get_vignette', 'is', null);
  if (filter.status) query = query.eq('status', filter.status);
  if (ids) query = query.or(`from_user.in.(${ids.join(',')}),to_user.in.(${ids.join(',')})`);
  const start = (filter.page - 1) * TRADES_PER_PAGE;
  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + TRADES_PER_PAGE - 1);
  // Une page au-delà de la dernière : rien à montrer, pas une panne.
  if (error?.code === 'PGRST103') return { rows: [], total: 0 };
  if (error) tradesFail('lecture des échanges', error);
  return { rows: await nameTrades(db, data ?? []), total: count ?? 0 };
}

export type TradeStats = {
  done: number;
  lastWeek: number;
  open: number;
  voided: number;
  suspended: number;
};

/** Les chiffres en tête du journal. */
export async function loadTradeStats(
  db: MobileClient,
  now: Date = new Date(),
): Promise<TradeStats> {
  const trades = () =>
    db
      .from('vignette_trades')
      .select('id', { count: 'exact', head: true })
      .not('get_vignette', 'is', null);
  const week = new Date(now.getTime() - 7 * 24 * 3_600_000).toISOString();
  const all = await Promise.all([
    trades().eq('status', 'done'),
    trades().eq('status', 'done').gte('closed_at', week),
    trades().eq('status', 'open'),
    trades().eq('status', 'voided'),
    db.from('vignette_trade_bans').select('user_id', { count: 'exact', head: true }),
  ]);
  for (const res of all) if (res.error) tradesFail('lecture des chiffres des échanges', res.error);
  const [done, lastWeek, open, voided, suspended] = all.map((res) => res.count ?? 0);
  return {
    done: done ?? 0,
    lastWeek: lastWeek ?? 0,
    open: open ?? 0,
    voided: voided ?? 0,
    suspended: suspended ?? 0,
  };
}

/** Combien d'échanges la fiche d'un compte montre ; le journal a les autres. */
export const ACCOUNT_TRADES_MAX = 20;

export type TradeBan = { reason: string; at: string; by: string };

export type AccountTrades = { rows: TradeLogRow[]; total: number; ban: TradeBan | null };

/** Les échanges d'un compte, et sa suspension s'il en a une (§6). */
export async function loadAccountTrades(db: MobileClient, userId: string): Promise<AccountTrades> {
  const [trades, ban] = await Promise.all([
    db
      .from('vignette_trades')
      .select(TRADE_COLUMNS, { count: 'exact' })
      .not('get_vignette', 'is', null)
      .or(`from_user.eq.${userId},to_user.eq.${userId}`)
      .order('created_at', { ascending: false })
      .order('id')
      .limit(ACCOUNT_TRADES_MAX),
    db
      .from('vignette_trade_bans')
      .select('reason, created_at, created_by')
      .eq('user_id', userId)
      .maybeSingle(),
  ]);
  if (trades.error) tradesFail('lecture des échanges du compte', trades.error);
  if (ban.error) tradesFail('lecture de la suspension', ban.error);
  return {
    rows: await nameTrades(db, trades.data ?? []),
    total: trades.count ?? 0,
    ban: ban.data
      ? { reason: ban.data.reason, at: ban.data.created_at, by: ban.data.created_by }
      : null,
  };
}

/** L'échange tel que le journal l'écrira, lu avant de l'annuler. */
export async function loadTrade(db: MobileClient, id: string): Promise<TradeLogRow | null> {
  const { data, error } = await db
    .from('vignette_trades')
    .select(TRADE_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) tradesFail('lecture d’un échange', error);
  return data ? ((await nameTrades(db, [data]))[0] ?? null) : null;
}

/**
 * Annule un échange fait : chaque exemplaire revient à son propriétaire. La
 * base refuse si l'un des deux est déjà reparti ailleurs.
 */
export async function voidTrade(
  db: MobileClient,
  id: string,
  motif: string,
  admin: string,
): Promise<Done> {
  const { error } = await db.rpc('admin_void_trade', {
    p_trade: id,
    p_reason: motif,
    p_admin: admin,
  });
  return error ? { ok: false, error: tradesError(error) } : { ok: true, value: undefined };
}

/** Coupe l'échange d'un compte, ce qui ferme ses propositions ; ou le rend. */
export async function setTradeBan(
  db: MobileClient,
  userId: string,
  on: boolean,
  motif: string,
  admin: string,
): Promise<Done> {
  const { error } = await db.rpc('admin_set_trade_ban', {
    p_user: userId,
    p_on: on,
    p_reason: motif,
    p_admin: admin,
  });
  return error ? { ok: false, error: tradesError(error) } : { ok: true, value: undefined };
}
