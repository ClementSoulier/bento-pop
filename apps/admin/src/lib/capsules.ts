/**
 * Les capsules de l'app mobile, côté back-office. Chantier 44, §7 de
 * `docs/UX-44-CAPSULES.md`.
 *
 * Depuis la migration `20261209200000_capsules.sql`, une capsule est une ligne
 * de `capsules` d'un compte gardé : une par semaine, une par succès, une par
 * édition, et celles que l'équipe offre. La base les pose, les tire et les
 * ouvre. Le back-office coche les séries du tirage, choisit la vignette d'une
 * édition, offre une capsule et suit ce qui se donne. Les chances sont celles
 * du paquet partagé, relues contre la base par un test (D22) : « 1 000
 * capsules » est un calcul exact, pas un tirage (D23).
 *
 * Deux moitiés, comme `collection.ts`. Les fonctions pures d'abord, testées
 * par `capsules.test.ts`. Les accès à la base ensuite, qui prennent leur
 * client en paramètre pour être rejoués contre le Supabase local par
 * `scripts/check-capsules-bo.ts`.
 */
import {
  CAPSULE_ODDS,
  CAPSULE_ORIGINS,
  CAPSULE_RARITIES,
  CAPSULE_REPORT,
  VIGNETTE_TEXT_MAX,
  capsulesOutOf,
  vignetteCapsuleChance,
  type CapsuleRarity,
} from '@bento-pop/supabase-mobile/bento';
import type {
  CapsuleOrigin,
  CapsuleWeekTrigger,
  VignetteRarity,
  VignetteSeriesKind,
  VignetteSeriesStatus,
} from '@bento-pop/supabase-mobile/types';
import {
  SERIES_SIZE_MAX,
  createSeries,
  createVignette,
  dbError,
  effectiveStatus,
  fail,
  readAll,
  vignetteInputOf,
  type Done,
  type MobileClient,
} from './collection';

// ─── Les mots ────────────────────────────────────────────────────────────

export const CAPSULE_ORIGIN_LABELS: Record<CapsuleOrigin, string> = {
  week: 'La semaine',
  streak: 'La série de jours',
  achievement: 'Un succès',
  edition: 'Une édition',
  gift: 'Offerte',
};

/** Le geste qui a donné la capsule de la semaine (D6). */
export const WEEK_TRIGGER_LABELS: Record<CapsuleWeekTrigger, string> = {
  publish: 'un bento publié',
  retouch: 'un bento retouché',
  comment: 'un commentaire',
  item: 'un item proposé',
};

const RARITY_ONE: Record<CapsuleRarity, string> = {
  common: 'courante',
  rare: 'rare',
  shiny: 'brillante',
};

const RARITY_MANY: Record<CapsuleRarity, string> = {
  common: 'courantes',
  rare: 'rares',
  shiny: 'brillantes',
};

/** « 28,33 % » : deux décimales au plus, à la française. */
export function percent(share: number): string {
  return `${(share * 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} %`;
}

/** « 283,3 » : une décimale au plus. */
export function decimal(value: number): string {
  return value.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

function unique<T>(list: readonly (T | null | undefined)[]): T[] {
  return [...new Set(list.filter((x): x is T => x !== null && x !== undefined))];
}

// ─── Le tirage, sans base ────────────────────────────────────────────────

/** Une série, ce qu'il en faut pour savoir si ses vignettes sont en jeu. */
export type PoolSeries = {
  id: string;
  name: string;
  kind: VignetteSeriesKind;
  status: VignetteSeriesStatus;
  publishAt: string | null;
  inCapsules: boolean;
  vignettes: { id: string; number: number; name: string; rarity: VignetteRarity }[];
};

export type PoolVignette = {
  id: string;
  number: number;
  name: string;
  rarity: CapsuleRarity;
  seriesId: string;
  seriesName: string;
};

export type CapsulePool = {
  vignettes: PoolVignette[];
  counts: Record<CapsuleRarity, number>;
};

export function isCapsuleRarity(rarity: VignetteRarity): rarity is CapsuleRarity {
  return (CAPSULE_RARITIES as readonly VignetteRarity[]).includes(rarity);
}

/**
 * Ce qui garde une série hors du tirage, ou `null` si ses vignettes sont en
 * jeu : la règle de `capsule_pool()`, une série permanente cochée et sortie.
 */
export function poolExclusion(s: PoolSeries, now: Date = new Date()): string | null {
  if (s.kind !== 'permanent') return 'pas une série permanente';
  if (!s.inCapsules) return 'pas cochée';
  const status = effectiveStatus(s, now);
  if (status === 'draft') return 'en brouillon';
  if (status === 'scheduled') return 'pas encore sortie';
  if (status === 'retired') return 'retirée';
  return null;
}

/** Les vignettes en jeu, dans l'ordre de l'album, et leur nombre par rareté. */
export function capsulePool(series: readonly PoolSeries[], now: Date = new Date()): CapsulePool {
  const counts: Record<CapsuleRarity, number> = { common: 0, rare: 0, shiny: 0 };
  const vignettes: PoolVignette[] = [];
  for (const s of series) {
    if (poolExclusion(s, now) !== null) continue;
    for (const v of [...s.vignettes].sort((a, b) => a.number - b.number)) {
      if (!isCapsuleRarity(v.rarity)) continue;
      counts[v.rarity] += 1;
      vignettes.push({
        id: v.id,
        number: v.number,
        name: v.name,
        rarity: v.rarity,
        seriesId: s.id,
        seriesName: s.name,
      });
    }
  }
  return { vignettes, counts };
}

/**
 * Les alertes de l'onglet (§7.1) : aucune vignette en jeu, ou une rareté vide
 * et où va sa part (D9).
 */
export function poolAlerts(counts: Readonly<Record<CapsuleRarity, number>>): string[] {
  const total = CAPSULE_RARITIES.reduce((n, r) => n + counts[r], 0);
  if (total === 0) {
    return [
      'Aucune vignette en jeu : les capsules restent fermées, et l’app dit « Les vignettes arrivent bientôt ». Coche « Dans les capsules » sur une série permanente sortie.',
    ];
  }
  const alerts: string[] = [];
  for (const rarity of CAPSULE_RARITIES) {
    if (counts[rarity] > 0) continue;
    const target = CAPSULE_REPORT[rarity].find((r) => counts[r] > 0);
    if (!target) continue;
    alerts.push(
      `Aucune vignette ${RARITY_ONE[rarity]} en jeu : sa part, ${percent(CAPSULE_ODDS[rarity])}, va aux ${RARITY_MANY[target]}.`,
    );
  }
  return alerts;
}

export type ThousandRow = PoolVignette & {
  /** La chance de cette vignette dans une capsule. */
  chance: number;
  /** Combien sortiraient sur `total` capsules, sans arrondi. */
  outOf: number;
};

/**
 * Sur 1 000 capsules, ce qui sortirait (D23) : par rareté, arrondi pour faire
 * le compte, et vignette par vignette, exact. La règle est celle du paquet
 * partagé, la même que la base.
 */
export function thousandCapsules(
  pool: CapsulePool,
  total = 1000,
): { byRarity: Record<CapsuleRarity, number>; rows: ThousandRow[] } {
  return {
    byRarity: capsulesOutOf(total, pool.counts),
    rows: pool.vignettes.map((v) => {
      const chance = vignetteCapsuleChance(v.rarity, pool.counts);
      return { ...v, chance, outOf: chance * total };
    }),
  };
}

// ─── La semaine et le mois, heure de Paris ───────────────────────────────

const PARIS_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Paris',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
  weekday: 'short',
});

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function parisParts(at: Date) {
  const parts = Object.fromEntries(PARIS_PARTS.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    y: Number(parts.year),
    m: Number(parts.month),
    d: Number(parts.day),
    h: Number(parts.hour),
    mi: Number(parts.minute),
    s: Number(parts.second),
    weekday: parts.weekday ?? '',
  };
}

/** L'écart de l'heure de Paris sur UTC à cet instant, en millisecondes. */
function parisOffsetMs(at: Date): number {
  const p = parisParts(at);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(at.getTime() / 1000) * 1000;
}

/** Minuit à Paris, ce jour-là. Le changement d'heure se fait à 2 h ou 3 h. */
export function parisMidnight(year: number, month: number, day: number): Date {
  const guess = Date.UTC(year, month - 1, day);
  const first = guess - parisOffsetMs(new Date(guess));
  return new Date(guess - parisOffsetMs(new Date(first)));
}

/** Le lundi 0 h, heure de Paris, de la semaine de `at` (D6), comme `paris_week_start`. */
export function parisWeekStart(at: Date): Date {
  const p = parisParts(at);
  const back = Math.max(0, WEEKDAYS.indexOf(p.weekday));
  const monday = new Date(Date.UTC(p.y, p.m - 1, p.d - back));
  return parisMidnight(monday.getUTCFullYear(), monday.getUTCMonth() + 1, monday.getUTCDate());
}

/** Le lundi d'avant. */
export function previousWeekStart(weekStart: Date): Date {
  return parisWeekStart(new Date(weekStart.getTime() - 1));
}

/** « 2027-01 » : le mois d'une sortie, heure de Paris. */
export function monthKey(iso: string): string {
  const p = parisParts(new Date(iso));
  return `${p.y}-${String(p.m).padStart(2, '0')}`;
}

const MONTH_YEAR = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  month: 'long',
  year: 'numeric',
});

const DAY_LONG = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

/**
 * Le nom de la boîte du mois (§6.6, point 11 du 7 décembre) : « Éditions de
 * janvier 2027 », « Éditions d’avril 2027 », apostrophe typographique comme
 * les autres textes de l'app.
 */
export function monthBoxName(releasedAt: string): string {
  const label = MONTH_YEAR.format(new Date(releasedAt));
  return /^[aeiouyâéèêîôû]/i.test(label) ? `Éditions d’${label}` : `Éditions de ${label}`;
}

/** La provenance d'une vignette d'édition : « Édition du lundi 18 janvier » (§7.3). */
export function editionProvenance(releasedAt: string): string {
  return `Édition du ${DAY_LONG.format(new Date(releasedAt))}`;
}

/** Le nom proposé pour la vignette d'une édition : son titre, borné comme un nom. */
export function editionVignetteName(title: string): string {
  return Array.from(title.replace(/\s+/g, ' ').trim())
    .slice(0, VIGNETTE_TEXT_MAX.name)
    .join('')
    .trim();
}

// ─── Le suivi ────────────────────────────────────────────────────────────

export type CapsuleLite = { origin: CapsuleOrigin; grantedAt: string; openedAt: string | null };

export type WeekCounts = { given: number; opened: number };

export type CapsuleActivity = {
  thisWeek: string;
  lastWeek: string;
  byOrigin: Record<CapsuleOrigin, { thisWeek: WeekCounts; lastWeek: WeekCounts; waiting: number }>;
};

/**
 * Les capsules données et ouvertes, par provenance, cette semaine et la
 * précédente (§7.1), et celles qui attendent. Une capsule donnée la semaine
 * dernière et ouverte cette semaine compte dans les deux.
 */
export function summarizeActivity(
  rows: readonly CapsuleLite[],
  waiting: Readonly<Record<CapsuleOrigin, number>>,
  now: Date = new Date(),
): CapsuleActivity {
  const start = parisWeekStart(now);
  const prev = previousWeekStart(start);
  const which = (iso: string | null): 'thisWeek' | 'lastWeek' | null => {
    if (!iso) return null;
    const t = Date.parse(iso);
    if (t >= start.getTime()) return 'thisWeek';
    if (t >= prev.getTime()) return 'lastWeek';
    return null;
  };
  const byOrigin = Object.fromEntries(
    CAPSULE_ORIGINS.map((o) => [
      o,
      { thisWeek: { given: 0, opened: 0 }, lastWeek: { given: 0, opened: 0 }, waiting: waiting[o] },
    ]),
  ) as CapsuleActivity['byOrigin'];
  for (const row of rows) {
    const given = which(row.grantedAt);
    if (given) byOrigin[row.origin][given].given += 1;
    const opened = which(row.openedAt);
    if (opened) byOrigin[row.origin][opened].opened += 1;
  }
  return { thisWeek: start.toISOString(), lastWeek: prev.toISOString(), byOrigin };
}

// ─── Les capsules d'un compte ────────────────────────────────────────────

export type AccountCapsule = {
  id: string;
  origin: CapsuleOrigin;
  grantedAt: string;
  openedAt: string | null;
  weekStart: string | null;
  weekTrigger: CapsuleWeekTrigger | null;
  achievementKey: string | null;
  achievementTitle: string | null;
  editionId: number | null;
  editionTitle: string | null;
  giftReason: string | null;
  /** Chantier 59 : la boîte de sept jours qu'elle récompense, 0 pour le troisième jour. */
  streakBox: number | null;
  /** Ce qu'elle a donné à l'ouverture. */
  gave: {
    vignetteId: string;
    name: string;
    number: number;
    rarity: VignetteRarity;
    seriesName: string;
    revoked: boolean;
  } | null;
};

const WEEK_DAY = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
});

/** D'où vient une capsule, en clair : « Semaine du 7 décembre, un bento publié ». */
export function capsuleReason(c: AccountCapsule): string {
  switch (c.origin) {
    case 'week': {
      const week = c.weekStart
        ? `Semaine du ${WEEK_DAY.format(new Date(`${c.weekStart}T00:00:00Z`))}`
        : 'Semaine';
      return c.weekTrigger ? `${week}, ${WEEK_TRIGGER_LABELS[c.weekTrigger]}` : week;
    }
    case 'achievement':
      return `Succès « ${c.achievementTitle ?? c.achievementKey ?? '?'} »`;
    case 'edition':
      return `Édition « ${c.editionTitle ?? `n° ${c.editionId ?? '?'}`} »`;
    case 'streak':
      // Les boîtes se comptent depuis toujours : la 5e peut venir d'une série de sept jours.
      return c.streakBox ? `Boîte pleine n° ${c.streakBox}` : 'Trois jours d’affilée';
    case 'gift':
      // La provenance dit déjà « Offerte » : le motif seul.
      return c.giftReason ?? 'Sans motif';
  }
}

// ─── La boîte du mois ────────────────────────────────────────────────────

export type EditionBox = {
  id: string;
  name: string;
  status: VignetteSeriesStatus;
  publishAt: string | null;
  /** Ses cases. */
  size: number;
};

/**
 * La boîte du mois d'une édition (§6.6) : celle qui a déjà la vignette d'une
 * édition du même mois, même renommée ; sinon celle qui porte le nom du mois ;
 * sinon aucune, et le back-office la crée à la première vignette.
 */
export function pickMonthBox<B extends EditionBox & { editionIds: readonly number[] }>(
  boxes: readonly B[],
  editionMonths: ReadonlyMap<number, string>,
  month: string,
  name: string,
): B | null {
  return (
    boxes.find((b) => b.editionIds.some((id) => editionMonths.get(id) === month)) ??
    boxes.find((b) => b.name === name) ??
    null
  );
}

// ─── La base ─────────────────────────────────────────────────────────────

/**
 * Ce que répond une base sans la migration du 44 : colonne, table ou
 * fonction absente. Le back-office peut être redéployé avant elle (§10).
 */
const BEFORE_44_CODES = new Set(['42703', '42P01', 'PGRST205', 'PGRST202', '42883']);

export const CAPSULES_NOT_MIGRATED =
  'La base de l’app ne connaît pas encore les capsules : la migration 20261209200000_capsules.sql n’est pas jouée.';

/** Les refus de la base sur les capsules, sans le nom de la table. */
export function capsulesError(error: { message: string; code?: string }): string {
  if (error.code !== undefined && BEFORE_44_CODES.has(error.code)) return CAPSULES_NOT_MIGRATED;
  const m = error.message.match(/^(?:capsules|editions) : (.+)$/);
  if (m?.[1]) return m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.';
  return dbError(error);
}

/** L'interrupteur des capsules, `app_config.capsules_enabled` (D15). */
export async function loadCapsulesEnabled(db: MobileClient): Promise<boolean> {
  const { data, error } = await db
    .from('app_config')
    .select('capsules_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error) fail('lecture de l’interrupteur des capsules', error);
  return data?.capsules_enabled ?? false;
}

/**
 * Ouvre ou ferme les capsules. Fermées, aucune n'arrive ni ne s'ouvre, et
 * celles déjà reçues attendent (D15). Ne compte que la collection allumée.
 */
export async function setCapsulesEnabled(db: MobileClient, enabled: boolean): Promise<Done> {
  const { error } = await db.from('app_config').update({ capsules_enabled: enabled }).eq('id', 1);
  return error ? { ok: false, error: error.message } : { ok: true, value: undefined };
}

/** Toutes les séries et leurs vignettes, pour savoir ce qui est en jeu. */
export async function loadPoolSeries(db: MobileClient): Promise<PoolSeries[]> {
  const { data: series, error } = await db
    .from('vignette_series')
    .select('id, name, kind, status, publish_at, in_capsules, position')
    .order('position')
    .order('name');
  if (error) fail('lecture des séries', error);
  const vignettes = await readAll<{
    id: string;
    series_id: string;
    number: number;
    name: string;
    rarity: VignetteRarity;
  }>(
    (from, to) =>
      db
        .from('vignettes')
        .select('id, series_id, number, name, rarity')
        .order('id')
        .range(from, to),
    'lecture des vignettes',
  );
  return (series ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    kind: s.kind,
    status: s.status,
    publishAt: s.publish_at,
    inCapsules: s.in_capsules,
    vignettes: vignettes
      .filter((v) => v.series_id === s.id)
      .sort((a, b) => a.number - b.number)
      .map(({ id, number, name, rarity }) => ({ id, number, name, rarity })),
  }));
}

/**
 * Coche ou décoche « Dans les capsules » (§7.2). Seule une série permanente
 * entre dans le tirage ; la base le refuse aussi. Rend son nom, et si rien
 * n'a changé.
 */
export async function setSeriesInCapsules(
  db: MobileClient,
  id: string,
  inCapsules: boolean,
): Promise<Done<{ name: string; changed: boolean }>> {
  const { data, error } = await db
    .from('vignette_series')
    .select('name, kind, in_capsules')
    .eq('id', id)
    .maybeSingle();
  if (error) return { ok: false, error: capsulesError(error) };
  if (!data) return { ok: false, error: 'Cette série n’existe plus.' };
  if (inCapsules && data.kind !== 'permanent') {
    return {
      ok: false,
      error:
        'Seules les séries permanentes entrent dans les capsules : une série d’édition, d’épisode ou d’événement se gagne autrement.',
    };
  }
  if (data.in_capsules === inCapsules) {
    return { ok: true, value: { name: data.name, changed: false } };
  }
  const res = await db.from('vignette_series').update({ in_capsules: inCapsules }).eq('id', id);
  return res.error
    ? { ok: false, error: dbError(res.error) }
    : { ok: true, value: { name: data.name, changed: true } };
}

/** Le suivi des capsules (§7.1), cette semaine et la précédente. */
export async function loadCapsuleActivity(
  db: MobileClient,
  now: Date = new Date(),
): Promise<CapsuleActivity> {
  const since = previousWeekStart(parisWeekStart(now)).toISOString();
  const rows = await readAll<{
    id: string;
    origin: CapsuleOrigin;
    granted_at: string;
    opened_at: string | null;
  }>(
    (from, to) =>
      db
        .from('capsules')
        .select('id, origin, granted_at, opened_at')
        .or(`granted_at.gte."${since}",opened_at.gte."${since}"`)
        .order('id')
        .range(from, to),
    'lecture des capsules',
  );
  const waiting: Record<CapsuleOrigin, number> = {
    week: 0,
    streak: 0,
    achievement: 0,
    edition: 0,
    gift: 0,
  };
  for (const origin of CAPSULE_ORIGINS) {
    const { count, error } = await db
      .from('capsules')
      .select('id', { count: 'exact', head: true })
      .eq('origin', origin)
      .is('opened_at', null);
    if (error) fail('compte des capsules en attente', error);
    waiting[origin] = count ?? 0;
  }
  return summarizeActivity(
    rows.map((r) => ({ origin: r.origin, grantedAt: r.granted_at, openedAt: r.opened_at })),
    waiting,
    now,
  );
}

/** Les capsules d'un compte, les plus récentes d'abord, avec ce qu'elles ont donné. */
export async function loadAccountCapsules(
  db: MobileClient,
  userId: string,
): Promise<AccountCapsule[]> {
  const { data, error } = await db
    .from('capsules')
    // La ligne entière : `streak_box` (59) manque tant que sa migration n'est pas jouée.
    .select('*')
    .eq('user_id', userId)
    .order('granted_at', { ascending: false })
    .order('id');
  if (error) fail('lecture des capsules du compte', error);
  const rows = data ?? [];

  const titles = new Map<string, string>();
  const keys = unique(rows.map((r) => r.achievement_key));
  if (keys.length > 0) {
    const res = await db.from('achievements').select('key, title').in('key', keys);
    if (res.error) fail('lecture des succès', res.error);
    for (const a of res.data ?? []) titles.set(a.key, a.title);
  }

  const editions = new Map<number, string>();
  const editionIds = unique(rows.map((r) => r.edition_id));
  if (editionIds.length > 0) {
    const res = await db.from('editions').select('id, title').in('id', editionIds);
    if (res.error) fail('lecture des éditions', res.error);
    for (const e of res.data ?? []) editions.set(e.id, e.title);
  }

  const gave = new Map<string, NonNullable<AccountCapsule['gave']>>();
  const copyIds = unique(rows.map((r) => r.copy_id));
  if (copyIds.length > 0) {
    const copies = await db
      .from('vignette_copies')
      .select('id, vignette_id, revoked_at')
      .in('id', copyIds);
    if (copies.error) fail('lecture des exemplaires', copies.error);
    const vignetteIds = unique((copies.data ?? []).map((c) => c.vignette_id));
    const vignettes = await db
      .from('vignettes')
      .select('id, name, number, rarity, series_id')
      .in('id', vignetteIds);
    if (vignettes.error) fail('lecture des vignettes', vignettes.error);
    const seriesIds = unique((vignettes.data ?? []).map((v) => v.series_id));
    const series = await db.from('vignette_series').select('id, name').in('id', seriesIds);
    if (series.error) fail('lecture des séries', series.error);
    const seriesName = new Map((series.data ?? []).map((s) => [s.id, s.name]));
    const vignette = new Map((vignettes.data ?? []).map((v) => [v.id, v]));
    for (const c of copies.data ?? []) {
      const v = vignette.get(c.vignette_id);
      if (!v) continue;
      gave.set(c.id, {
        vignetteId: v.id,
        name: v.name,
        number: v.number,
        rarity: v.rarity,
        seriesName: seriesName.get(v.series_id) ?? '?',
        revoked: c.revoked_at !== null,
      });
    }
  }

  return rows.map((r) => ({
    id: r.id,
    origin: r.origin,
    grantedAt: r.granted_at,
    openedAt: r.opened_at,
    weekStart: r.week_start,
    weekTrigger: r.week_trigger,
    achievementKey: r.achievement_key,
    achievementTitle: r.achievement_key ? (titles.get(r.achievement_key) ?? null) : null,
    editionId: r.edition_id,
    editionTitle: r.edition_id !== null ? (editions.get(r.edition_id) ?? null) : null,
    giftReason: r.gift_reason,
    streakBox: r.streak_box ?? null,
    gave: r.copy_id ? (gave.get(r.copy_id) ?? null) : null,
  }));
}

/**
 * Offre une capsule à un compte gardé (§6.10, §7.4) ; la base refuse les
 * autres. Elle se tire comme celle de la semaine (D16) et fait sa ligne dans
 * Notifs. Rend son identifiant.
 */
export async function giveCapsule(
  db: MobileClient,
  userId: string,
  reason: string,
): Promise<Done<string>> {
  const { data, error } = await db.rpc('admin_give_capsule', { p_user: userId, p_reason: reason });
  if (error) return { ok: false, error: capsulesError(error) };
  return { ok: true, value: data };
}

// ─── La vignette d'une édition ───────────────────────────────────────────

export type EditionVignetteState = {
  edition: { id: number; title: string; releasedAt: string | null };
  /** Le nom de la boîte de son mois, ou `null` tant qu'elle n'est pas datée. */
  boxName: string | null;
  /** La boîte de son mois, si elle existe. */
  box: EditionBox | null;
  /** Sa vignette, si elle en a une, et sa boîte. */
  current: { id: string; name: string; number: number; box: EditionBox; copies: number } | null;
  /** Les vignettes d'édition libres, boîte par boîte, qu'on peut lui donner. */
  choices: { box: EditionBox; vignettes: { id: string; number: number; name: string }[] }[];
  /** Les comptes qui ont publié son bento. */
  publishers: number;
  /** Les capsules de cette édition déjà données. */
  capsules: number;
};

/** Ce que la fiche d'une édition montre de sa vignette (§7.3). */
export async function loadEditionVignetteState(
  db: MobileClient,
  editionId: number,
): Promise<EditionVignetteState | null> {
  const { data: edition, error } = await db
    .from('editions')
    .select('id, title, released_at')
    .eq('id', editionId)
    .maybeSingle();
  if (error) fail('lecture de l’édition', error);
  if (!edition) return null;

  const { data: series, error: sError } = await db
    .from('vignette_series')
    .select('id, name, status, publish_at, position')
    .eq('kind', 'edition')
    .order('position')
    .order('name');
  if (sError) fail('lecture des boîtes d’éditions', sError);
  const boxIds = (series ?? []).map((s) => s.id);

  let vignettes: {
    id: string;
    series_id: string;
    number: number;
    name: string;
    edition_id: number | null;
  }[] = [];
  if (boxIds.length > 0) {
    const res = await db
      .from('vignettes')
      .select('id, series_id, number, name, edition_id')
      .in('series_id', boxIds)
      .order('number');
    if (res.error) fail('lecture des vignettes d’édition', res.error);
    vignettes = res.data ?? [];
  }

  const editionMonths = new Map<number, string>();
  const linked = unique(vignettes.map((v) => v.edition_id));
  if (linked.length > 0) {
    const res = await db.from('editions').select('id, released_at').in('id', linked);
    if (res.error) fail('lecture des éditions', res.error);
    for (const e of res.data ?? []) {
      if (e.released_at) editionMonths.set(e.id, monthKey(e.released_at));
    }
  }

  const boxes = (series ?? []).map((s) => {
    const own = vignettes.filter((v) => v.series_id === s.id);
    return {
      id: s.id,
      name: s.name,
      status: s.status,
      publishAt: s.publish_at,
      size: own.length,
      editionIds: unique(own.map((v) => v.edition_id)),
    };
  });
  const plain = (b: (typeof boxes)[number]): EditionBox => ({
    id: b.id,
    name: b.name,
    status: b.status,
    publishAt: b.publishAt,
    size: b.size,
  });

  const releasedAt = edition.released_at;
  const boxName = releasedAt ? monthBoxName(releasedAt) : null;
  const found =
    releasedAt && boxName
      ? pickMonthBox(boxes, editionMonths, monthKey(releasedAt), boxName)
      : null;

  let current: EditionVignetteState['current'] = null;
  const mine = vignettes.find((v) => v.edition_id === editionId);
  const mineBox = mine ? boxes.find((b) => b.id === mine.series_id) : undefined;
  if (mine && mineBox) {
    const { count, error: cError } = await db
      .from('vignette_copies')
      .select('id', { count: 'exact', head: true })
      .eq('vignette_id', mine.id)
      .is('revoked_at', null);
    if (cError) fail('compte des exemplaires', cError);
    current = {
      id: mine.id,
      name: mine.name,
      number: mine.number,
      box: plain(mineBox),
      copies: count ?? 0,
    };
  }

  const choices = boxes
    .map((b) => ({
      box: plain(b),
      vignettes: vignettes
        .filter((v) => v.series_id === b.id && v.edition_id === null)
        .map((v) => ({ id: v.id, number: v.number, name: v.name })),
    }))
    .filter((c) => c.vignettes.length > 0);

  const publishers = await readAll<{ user_id: string }>(
    (from, to) =>
      db
        .from('bentos')
        .select('user_id')
        .eq('edition_id', editionId)
        .not('first_published_at', 'is', null)
        .order('id')
        .range(from, to),
    'lecture des bentos de l’édition',
  );
  const { count: capsules, error: kError } = await db
    .from('capsules')
    .select('id', { count: 'exact', head: true })
    .eq('origin', 'edition')
    .eq('edition_id', editionId);
  if (kError) fail('compte des capsules de l’édition', kError);

  return {
    edition: { id: edition.id, title: edition.title, releasedAt },
    boxName,
    box: found ? plain(found) : null,
    current,
    choices,
    publishers: unique(publishers.map((p) => p.user_id)).length,
    capsules: capsules ?? 0,
  };
}

/** Les capsules de cette édition déjà posées, à tous les comptes. */
async function editionCapsuleCount(db: MobileClient, editionId: number): Promise<number> {
  const { count, error } = await db
    .from('capsules')
    .select('id', { count: 'exact', head: true })
    .eq('origin', 'edition')
    .eq('edition_id', editionId);
  if (error) fail('compte des capsules de l’édition', error);
  return count ?? 0;
}

/**
 * Choisit la vignette d'une édition, ou la lui retire (`null`), puis donne sa
 * capsule à ceux qui l'ont publiée à temps (§6.10). La base refuse une
 * vignette hors d'une série d'édition, et une vignette qui a des exemplaires
 * ne change plus d'édition.
 *
 * Rend le nombre de capsules **de cette édition** posées par le geste. La
 * fonction de la base rend, elle, toutes celles qu'elle a posées aux comptes
 * qui ont publié : leur capsule de la semaine ou d'un succès pas encore reçue
 * arrive au passage, et ne doit pas se compter comme celle de l'édition.
 */
export async function setEditionVignette(
  db: MobileClient,
  editionId: number,
  vignetteId: string | null,
): Promise<Done<number>> {
  const before = await editionCapsuleCount(db, editionId);
  const { error } = await db.rpc('admin_set_edition_vignette', {
    p_edition: editionId,
    p_vignette: vignetteId,
  });
  if (error) return { ok: false, error: capsulesError(error) };
  return { ok: true, value: (await editionCapsuleCount(db, editionId)) - before };
}

/**
 * Crée la vignette d'une édition dans la boîte de son mois (§7.3) : la boîte
 * naît en brouillon à la première vignette du mois ; la case reçoit le titre
 * de l'édition et sa provenance, à compléter dans sa fiche. Une case ne
 * s'ajoute qu'à un brouillon.
 */
export async function createEditionVignette(
  db: MobileClient,
  editionId: number,
): Promise<
  Done<{
    vignetteId: string;
    seriesId: string;
    boxName: string;
    boxCreated: boolean;
    granted: number;
  }>
> {
  const state = await loadEditionVignetteState(db, editionId);
  if (!state) return { ok: false, error: 'Cette édition n’existe plus.' };
  const { edition, current } = state;
  if (!edition.releasedAt || !state.boxName) {
    return {
      ok: false,
      error: 'Date d’abord la sortie de l’édition : sa vignette va dans la boîte de son mois.',
    };
  }
  if (current) return { ok: false, error: 'Cette édition a déjà sa vignette.' };

  let box = state.box;
  let boxCreated = false;
  if (!box) {
    const created = await createSeries(db, {
      name: state.boxName,
      intro: '',
      kind: 'edition',
      tint: 'sakura',
      coverUrl: '',
    });
    if (!created.ok) return created;
    box = { id: created.value, name: state.boxName, status: 'draft', publishAt: null, size: 0 };
    boxCreated = true;
  }
  if (box.status !== 'draft') {
    return {
      ok: false,
      error: `La boîte « ${box.name} » n’est plus en brouillon : une case ne s’y ajoute plus. Remets-la en brouillon si personne n’en a, ou choisis une vignette déjà créée.`,
    };
  }
  if (box.size >= SERIES_SIZE_MAX) {
    return { ok: false, error: `La boîte « ${box.name} » a déjà ${SERIES_SIZE_MAX} cases.` };
  }

  const input = {
    ...vignetteInputOf(null, 'edition'),
    name: editionVignetteName(edition.title),
    provenance: editionProvenance(edition.releasedAt),
  };
  const made = await createVignette(db, box.id, input);
  if (!made.ok) return made;
  const linked = await setEditionVignette(db, editionId, made.value.id);
  if (!linked.ok) {
    return {
      ok: false,
      error: `La case est créée dans « ${box.name} », mais elle n’a pas pu devenir la vignette de l’édition : ${linked.error}`,
    };
  }
  return {
    ok: true,
    value: {
      vignetteId: made.value.id,
      seriesId: box.id,
      boxName: box.name,
      boxCreated,
      granted: linked.value,
    },
  };
}
