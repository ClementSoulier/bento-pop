/**
 * Les codes à vignette de l'app mobile, côté back-office. Chantier 45, §7 de
 * `docs/UX-45-CODES.md`.
 *
 * Depuis les migrations `20261211100000_codes.sql` et
 * `20261211200000_codes_saison.sql`, un code d'épisode est un
 * mot dit à l'antenne, le même pour tout le monde, qui donne une vignette
 * d'une série d'épisode une fois par compte, pendant sa fenêtre. La base
 * reconnaît le mot, refuse, plafonne et met de côté ; le back-office crée le
 * code, propose un mot, suit les usages, change la fenêtre et coupe un code
 * qui a fui. Les cartes à usage unique passeront par les mêmes tables au 46.
 *
 * Deux moitiés, comme `capsules.ts`. Les fonctions pures d'abord, testées par
 * `codes.test.ts`, que les formulaires du navigateur lisent aussi. Les accès à
 * la base ensuite, qui prennent leur client en paramètre pour être rejoués
 * contre le Supabase local par `scripts/check-codes-bo.ts`.
 */
import type { VignetteRarity } from '@bento-pop/supabase-mobile/types';
import {
  SERIES_STATUS_LABELS,
  dbError,
  effectiveStatus,
  isReleased,
  loadSeriesOfKind,
  loadVignettesById,
  toCoreVignette,
  type Checked,
  type Done,
  type MobileClient,
  type VignetteInBox,
} from './collection';
import type { CoreVignette } from '@bento-pop/ui/vignette';

// ─── Le mot ──────────────────────────────────────────────────────────────

export const CODE_WORD_MIN = 4;
export const CODE_WORD_MAX = 12;
export const CODE_REASON_MAX = 200;

/**
 * Les mots que le back-office propose (D6) : cuisine japonaise, pop culture,
 * vocabulaire de l'émission. Lettres sans accent, de 4 à 12. Un mot servi ne
 * revient jamais (D8) : la liste s'use, l'équipe peut toujours taper le sien.
 */
export const CODE_WORDS: readonly string[] = [
  // Cuisine japonaise
  'RAMUNE',
  'MOCHI',
  'ONIGIRI',
  'UMAMI',
  'WASABI',
  'TAMAGO',
  'DANGO',
  'YUZU',
  'MATCHA',
  'GYOZA',
  'TEMPURA',
  'NORI',
  'MISO',
  'UDON',
  'RAMEN',
  'SOBA',
  'DAIFUKU',
  'TAIYAKI',
  'TAKOYAKI',
  'YAKITORI',
  'KATSU',
  'DORAYAKI',
  'SENBEI',
  'SHISO',
  'PONZU',
  'MIRIN',
  'DASHI',
  'KOMBU',
  'EDAMAME',
  'TERIYAKI',
  'SASHIMI',
  'KAKIGORI',
  'MELONPAN',
  'OKONOMIYAKI',
  // Pop culture
  'KAWAII',
  'OTAKU',
  'SENSEI',
  'SHONEN',
  'KAIJU',
  'MECHA',
  'NINJA',
  'SAMOURAI',
  'KATANA',
  'ARCADE',
  'PIXEL',
  'COSPLAY',
  'COMBO',
  'RETRO',
  'CHIBI',
  'SENPAI',
  'GACHA',
  // L'émission
  'BENTO',
  'POPY',
  'PLATEAU',
  'BAGUETTES',
  'ANTENNE',
];

/** Le mot tel que l'équipe le tape : capitales, sans espace ni tiret (comme `episode_code_word`). */
export function codeWordOf(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

/** Le mot sans ses accents : « CRÊPE » donne « CREPE » (D10). */
export function withoutAccents(word: string): string {
  return word.normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/**
 * Ce qui ne va pas dans un mot, ou `null` : 4 à 12 lettres sans accent ou
 * chiffres (D1, D10). Un accent fait proposer la forme sans accent.
 */
export function codeWordProblem(input: string): string | null {
  const word = codeWordOf(input);
  if (word === '') return 'Le mot manque.';
  if (!/^[A-Z0-9]+$/.test(word)) {
    const plain = withoutAccents(word);
    return /^[A-Z0-9]+$/.test(plain)
      ? `Pas d’accent dans un code : « ${plain} » ?`
      : 'Des lettres sans accent et des chiffres seulement.';
  }
  if (word.length < CODE_WORD_MIN) return `Au moins ${CODE_WORD_MIN} signes.`;
  if (word.length > CODE_WORD_MAX) return `Au plus ${CODE_WORD_MAX} signes.`;
  return null;
}

/**
 * La forme que la base compare, celle des codes d'invité du 35
 * (`guest_code_hash`) : lettres et chiffres seuls, en capitales, O lu 0,
 * I et L lus 1. « MOCHI » et « M0CH1 » sont le même code.
 */
export function codeKey(word: string): string {
  return word
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

/** L'empreinte d'un mot, telle que la base la garde (`\x` puis 64 chiffres hexadécimaux). */
export async function codeHash(word: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(codeKey(word)),
  );
  return `\\x${[...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** Une liste mélangée, pour proposer des mots au hasard. */
export function shuffled<T>(list: readonly T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

// ─── L'heure de Paris ────────────────────────────────────────────────────

const PARIS_FIELDS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Paris',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});

function parisFields(at: Date) {
  const parts = Object.fromEntries(PARIS_FIELDS.formatToParts(at).map((p) => [p.type, p.value]));
  return {
    y: Number(parts.year),
    m: Number(parts.month),
    d: Number(parts.day),
    h: Number(parts.hour),
    mi: Number(parts.minute),
    s: Number(parts.second),
  };
}

/** L'écart de Paris sur UTC à cet instant, en millisecondes. */
function parisOffset(ms: number): number {
  const p = parisFields(new Date(ms));
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}

/** L'instant d'une heure de Paris ; un jour qui déborde passe au mois suivant. */
export function parisInstant(y: number, m: number, d: number, h = 0, mi = 0, s = 0): Date {
  const guess = Date.UTC(y, m - 1, d, h, mi, s);
  const first = guess - parisOffset(guess);
  return new Date(guess - parisOffset(first));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** « 2027-01-14 » : le jour de Paris d'un instant. */
export function parisDay(at: Date): string {
  const p = parisFields(at);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}`;
}

/** « 2027-01-14T18:00 » : un instant pour un champ `datetime-local`, à l'heure de Paris. */
export function parisInputOf(at: Date): string {
  const p = parisFields(at);
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.mi)}`;
}

const INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Un vrai jour du calendrier. */
function realDay(y: number, m: number, d: number): boolean {
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

/** L'instant d'un champ « 2027-01-14T18:00 » lu à l'heure de Paris ; `null` s'il n'en est pas un. */
export function instantOfParisInput(value: string): Date | null {
  const m = INPUT.exec(value.trim());
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map((x) => Number(x ?? 0)) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  if (!realDay(y, mo, d) || h > 23 || mi > 59 || s > 59) return null;
  return parisInstant(y, mo, d, h, mi, s);
}

/** La fin d'un jour de Paris, « 2027-01-20 » : 23 h 59 min 59 s (D21) ; `null` sinon. */
export function endOfParisDay(day: string): Date | null {
  const m = DAY.exec(day.trim());
  if (!m) return null;
  const [y, mo, d] = m.slice(1).map(Number) as [number, number, number];
  if (!realDay(y, mo, d)) return null;
  return new Date(parisInstant(y, mo, d + 1).getTime() - 1000);
}

/** Le dernier jour par défaut d'un code : le septième, celui de l'ouverture compris (D21). */
export function defaultLastDay(opensAt: Date): string {
  const p = parisFields(opensAt);
  const t = new Date(Date.UTC(p.y, p.m - 1, p.d + 6));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** La fin par défaut, comme `episode_code_default_end` : le septième jour à 23 h 59 min 59 s. */
export function defaultCodeEnd(opensAt: Date): Date {
  return endOfParisDay(defaultLastDay(opensAt)) as Date;
}

/**
 * L'ouverture proposée : la sortie de l'épisode sur le site, tant que sa
 * semaine n'est pas finie ; sinon maintenant, à la minute (§7.2).
 */
export function proposedOpening(publishedAt: string | null, now: Date): Date {
  if (publishedAt) {
    const at = new Date(publishedAt);
    if (!Number.isNaN(at.getTime()) && defaultCodeEnd(at).getTime() > now.getTime()) return at;
  }
  return new Date(Math.floor(now.getTime() / 60_000) * 60_000);
}

// ─── Les mots du back-office ─────────────────────────────────────────────

export type CodeState = 'upcoming' | 'open' | 'ended' | 'cut';

export const CODE_STATE_LABELS: Record<CodeState, string> = {
  upcoming: 'à venir',
  open: 'ouvert',
  ended: 'fini',
  cut: 'coupé',
};

export const CODE_STATE_BADGES: Record<CodeState, string> = {
  upcoming: 'admin-badge admin-badge-info',
  open: 'admin-badge admin-badge-success',
  ended: 'admin-badge admin-badge-muted',
  cut: 'admin-badge admin-badge-warn',
};

/** Où en est un code : coupé, à venir, fini ou ouvert. */
export function codeState(
  c: { opensAt: string; endsAt: string; cutAt: string | null },
  now: Date = new Date(),
): CodeState {
  if (c.cutAt !== null) return 'cut';
  if (Date.parse(c.opensAt) > now.getTime()) return 'upcoming';
  if (Date.parse(c.endsAt) <= now.getTime()) return 'ended';
  return 'open';
}

/**
 * « Épisode 11, saison 2 » : les numéros recommencent à chaque saison, le
 * numéro ne va donc jamais sans elle (D25). `null` sans numéro.
 */
export function episodeName(season: number | null, number: number | null): string | null {
  if (number === null) return null;
  return season === null ? `Épisode ${number}` : `Épisode ${number}, saison ${season}`;
}

/** « Épisode 11, saison 2 · Le titre », ou le titre seul sans numéro. */
export function episodeLabel(season: number | null, number: number | null, title: string): string {
  const name = episodeName(season, number);
  return name === null ? title : `${name} · ${title}`;
}

const DAY_SHORT = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'Europe/Paris',
});
const DAY_LONG = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Paris',
});
const TIME = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Paris',
});

/** « jeu. 14 janv. 18:00 » */
export function shortMoment(iso: string): string {
  const at = new Date(iso);
  return `${DAY_SHORT.format(at)} ${TIME.format(at)}`;
}

/** « jeudi 14 janvier 2027 à 18:00 » */
export function longMoment(iso: string): string {
  const at = new Date(iso);
  return `${DAY_LONG.format(at)} à ${TIME.format(at)}`;
}

/** « du jeudi 14 janvier 2027 à 18:00 au mercredi 20 janvier 2027 à 23:59 », heure de Paris. */
export function codeWindowText(opensAt: string, endsAt: string): string {
  return `du ${longMoment(opensAt)} au ${longMoment(endsAt)}`;
}

// ─── La saisie d'un code d'épisode ───────────────────────────────────────

/** Le formulaire tel que l'équipe le remplit, heures de Paris. */
export type EpisodeCodeForm = {
  episodeId: string;
  word: string;
  vignetteId: string;
  /** « 2027-01-14T18:00 », heure de Paris. */
  opening: string;
  /** « 2027-01-20 » : le code marche jusqu'à 23 h 59 ce jour-là. */
  lastDay: string;
};

export type EpisodeCodeValues = {
  episodeId: string;
  word: string;
  vignetteId: string;
  opensAt: Date;
  endsAt: Date;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** La fenêtre d'un code : l'ouverture, puis la fin du dernier jour, encore à venir. */
export function checkWindow(
  opening: string,
  lastDay: string,
  now: Date,
): Checked<{ opensAt: Date; endsAt: Date }> {
  const opensAt = instantOfParisInput(opening);
  if (!opensAt) return { ok: false, error: 'L’ouverture n’est pas une date.' };
  const endsAt = endOfParisDay(lastDay);
  if (!endsAt) return { ok: false, error: 'Le dernier jour n’est pas une date.' };
  if (endsAt.getTime() <= opensAt.getTime()) {
    return { ok: false, error: 'Le dernier jour tombe avant l’ouverture.' };
  }
  if (endsAt.getTime() <= now.getTime()) {
    return { ok: false, error: 'Le dernier jour est déjà passé : le code ne marcherait jamais.' };
  }
  return { ok: true, value: { opensAt, endsAt } };
}

/**
 * Ce qui change dans la fenêtre d'un code déjà créé. Un champ laissé tel
 * qu'il s'affichait ne change rien, même si l'heure en base a des secondes.
 */
export function windowChange(
  current: { opensAt: string; endsAt: string },
  input: { opening: string; lastDay: string },
  now: Date,
): Checked<{ opensAt?: Date; endsAt?: Date }> {
  const was = { opensAt: new Date(current.opensAt), endsAt: new Date(current.endsAt) };
  const openingChanged = input.opening.trim() !== parisInputOf(was.opensAt);
  const lastDayChanged = input.lastDay.trim() !== parisDay(was.endsAt);
  if (!openingChanged && !lastDayChanged) return { ok: true, value: {} };
  const opensAt = openingChanged ? instantOfParisInput(input.opening) : was.opensAt;
  if (!opensAt) return { ok: false, error: 'L’ouverture n’est pas une date.' };
  const endsAt = lastDayChanged ? endOfParisDay(input.lastDay) : was.endsAt;
  if (!endsAt) return { ok: false, error: 'Le dernier jour n’est pas une date.' };
  if (endsAt.getTime() <= opensAt.getTime()) {
    return { ok: false, error: 'Le dernier jour tombe avant l’ouverture.' };
  }
  if (lastDayChanged && endsAt.getTime() <= now.getTime()) {
    return { ok: false, error: 'Le dernier jour est déjà passé.' };
  }
  return {
    ok: true,
    value: { ...(openingChanged ? { opensAt } : {}), ...(lastDayChanged ? { endsAt } : {}) },
  };
}

/** Vérifie un code d'épisode avant de l'écrire ; la base revérifie tout. */
export function validateEpisodeCode(form: EpisodeCodeForm, now: Date): Checked<EpisodeCodeValues> {
  if (!UUID.test(form.episodeId)) return { ok: false, error: 'Choisis l’épisode.' };
  const problem = codeWordProblem(form.word);
  if (problem) return { ok: false, error: problem };
  if (!UUID.test(form.vignetteId)) return { ok: false, error: 'Choisis la vignette.' };
  const window = checkWindow(form.opening, form.lastDay, now);
  if (!window.ok) return window;
  return {
    ok: true,
    value: {
      episodeId: form.episodeId,
      word: codeWordOf(form.word),
      vignetteId: form.vignetteId,
      ...window.value,
    },
  };
}

/** Le motif d'une coupure : 1 à 200 signes, gardés en base. */
export function checkCutReason(reason: string): Checked<string> {
  const r = reason.trim();
  if (r === '') return { ok: false, error: 'Dis pourquoi le code est coupé.' };
  if (r.length > CODE_REASON_MAX) {
    return { ok: false, error: `Le motif tient en ${CODE_REASON_MAX} signes.` };
  }
  return { ok: true, value: r };
}

// ─── La base ─────────────────────────────────────────────────────────────

export class CodesNotMigrated extends Error {
  constructor() {
    super('La migration des codes n’est pas encore jouée sur cette base.');
  }
}

/**
 * Ce que répond une base sans la migration du 45 : colonne, table ou
 * fonction absente. Le back-office peut être redéployé avant elle (§10).
 */
const BEFORE_45_CODES = new Set(['42703', '42P01', 'PGRST205', 'PGRST202', 'PGRST204', '42883']);

export const CODES_NOT_MIGRATED =
  'La base de l’app n’est pas à jour pour les codes : les migrations 20261211100000_codes.sql et 20261211200000_codes_saison.sql ne sont pas toutes les deux jouées.';

function codesFail(what: string, error: { code?: string; message: string }): never {
  if (error.code !== undefined && BEFORE_45_CODES.has(error.code)) throw new CodesNotMigrated();
  throw new Error(`${what} : ${error.message}`);
}

const SENTENCE = /^(?:vignette_codes|vignette_series|vignette_code_claims) : (.+)$/;

/** Les refus de la base sur les codes, en phrases, sans le nom de la table. */
export function codesError(error: { message: string; code?: string }): string {
  if (error.code !== undefined && BEFORE_45_CODES.has(error.code)) return CODES_NOT_MIGRATED;
  if (error.code === '23505') {
    if (error.message.includes('vignette_codes_hash_key')) return 'Ce mot a déjà servi.';
    if (error.message.includes('vignette_codes_episode_vignette_live')) {
      return 'Cette vignette a déjà son code.';
    }
    if (error.message.includes('vignette_codes_episode_live'))
      return 'Cet épisode a déjà son code.';
  }
  if (error.code === '23514' && error.message.includes('vignette_codes_window')) {
    return 'La fin doit suivre l’ouverture.';
  }
  const m = error.message.match(SENTENCE);
  if (m?.[1]) return m[1].charAt(0).toUpperCase() + m[1].slice(1) + '.';
  return dbError(error);
}

/** L'interrupteur des codes, `app_config.codes_enabled` (D17). */
export async function loadCodesEnabled(db: MobileClient): Promise<boolean> {
  const { data, error } = await db
    .from('app_config')
    .select('codes_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error) codesFail('lecture de l’interrupteur des codes', error);
  return data?.codes_enabled ?? false;
}

/**
 * Allume ou éteint les codes. Éteints, aucun code ne marche et rien ne se met
 * de côté ; ce qui l'est déjà arrive quand même (D15, D17).
 */
export async function setCodesEnabled(db: MobileClient, enabled: boolean): Promise<Done> {
  const { error } = await db.from('app_config').update({ codes_enabled: enabled }).eq('id', 1);
  return error ? { ok: false, error: codesError(error) } : { ok: true, value: undefined };
}

/** Une vignette donnée par un code, avec ce qu'il faut pour son aperçu. */
export type CodeVignette = {
  id: string;
  name: string;
  number: number;
  rarity: VignetteRarity;
  provenance: string | null;
  seriesId: string;
  seriesName: string;
  seriesSize: number;
  /** Sortie : publiée, programmée passée ou retirée. Sinon le code ne donne rien. */
  released: boolean;
  /** « Brouillon », « Programmée »… le statut de la série. */
  statusLabel: string;
  core: CoreVignette;
};

function codeVignetteOf(box: VignetteInBox, now: Date): CodeVignette {
  const { vignette: v, series: s, size } = box;
  return {
    id: v.id,
    name: v.name,
    number: v.number,
    rarity: v.rarity,
    provenance: v.provenance,
    seriesId: s.id,
    seriesName: s.name,
    seriesSize: size,
    released: isReleased(s, now),
    statusLabel: SERIES_STATUS_LABELS[effectiveStatus(s, now)],
    core: toCoreVignette(v, { name: s.name, size }),
  };
}

export type EpisodeCodeRow = {
  id: string;
  word: string;
  episodeId: string;
  /** Sa saison sur le site (D25). */
  episodeSeason: number | null;
  episodeNumber: number | null;
  episodeTitle: string;
  opensAt: string;
  endsAt: string;
  cutAt: string | null;
  cutReason: string | null;
  createdAt: string;
  createdBy: string;
  /** Les comptes qui ont reçu sa vignette, mises de côté remises comprises. */
  used: number;
  /** Les comptes qui l'ont mise de côté, pas encore gardés. */
  waiting: number;
  firstUsedAt: string | null;
  lastUsedAt: string | null;
  state: CodeState;
  vignette: CodeVignette | null;
};

/** Les codes d'épisode, le plus récent d'abord, avec leur suivi et leur vignette. */
export async function loadEpisodeCodes(
  db: MobileClient,
  now: Date = new Date(),
): Promise<EpisodeCodeRow[]> {
  const { data, error } = await db.rpc('admin_code_stats');
  if (error) codesFail('lecture des codes', error);
  const rows = data ?? [];
  const boxes = await loadVignettesById(
    db,
    rows.map((r) => r.vignette_id),
  );
  return rows.map((r) => {
    const box = boxes.get(r.vignette_id);
    const row = {
      id: r.code_id,
      word: r.word,
      episodeId: r.episode_id,
      episodeSeason: r.episode_season ?? null,
      episodeNumber: r.episode_number,
      episodeTitle: r.episode_title,
      opensAt: r.opens_at,
      endsAt: r.ends_at,
      cutAt: r.cut_at,
      cutReason: r.cut_reason,
      createdAt: r.created_at,
      createdBy: r.created_by,
      used: r.used,
      waiting: r.waiting,
      firstUsedAt: r.first_used_at,
      lastUsedAt: r.last_used_at,
      vignette: box ? codeVignetteOf(box, now) : null,
    };
    return { ...row, state: codeState(row, now) };
  });
}

/** Un code d'épisode, ou `null`. */
export async function loadEpisodeCode(
  db: MobileClient,
  id: string,
  now: Date = new Date(),
): Promise<EpisodeCodeRow | null> {
  return (await loadEpisodeCodes(db, now)).find((c) => c.id === id) ?? null;
}

/**
 * Le code de chaque épisode, pour « Émissions » (§7.3) : le vivant s'il y
 * en a un, sinon le dernier coupé ou fini.
 */
export async function loadCodesByEpisode(
  db: MobileClient,
  now: Date = new Date(),
): Promise<Map<string, EpisodeCodeRow>> {
  const out = new Map<string, EpisodeCodeRow>();
  // Le plus récent d'abord : le premier vu gagne, sauf un vivant plus ancien.
  for (const c of await loadEpisodeCodes(db, now)) {
    const seen = out.get(c.episodeId);
    if (!seen || (seen.state === 'cut' && c.state !== 'cut')) out.set(c.episodeId, c);
  }
  return out;
}

/** Une case d'une série d'épisode, et le mot du code vivant qui la donne déjà. */
export type EpisodeCase = { vignette: CodeVignette; liveWord: string | null };

export type EpisodeSeriesCases = {
  seriesId: string;
  seriesName: string;
  released: boolean;
  statusLabel: string;
  cases: EpisodeCase[];
};

/**
 * Les cases des séries d'épisode, pour choisir la vignette d'un code (§7.2) :
 * une case qui a déjà un code vivant ne se choisit pas (D7).
 */
export async function loadEpisodeCases(
  db: MobileClient,
  now: Date = new Date(),
): Promise<EpisodeSeriesCases[]> {
  const [boxes, live] = await Promise.all([
    loadSeriesOfKind(db, 'episode'),
    db.from('vignette_codes').select('vignette_id, word').eq('kind', 'episode').is('cut_at', null),
  ]);
  if (live.error) codesFail('lecture des codes vivants', live.error);
  const liveWord = new Map((live.data ?? []).map((k) => [k.vignette_id, k.word]));
  return boxes.map(({ series, vignettes }) => ({
    seriesId: series.id,
    seriesName: series.name,
    released: isReleased(series, now),
    statusLabel: SERIES_STATUS_LABELS[effectiveStatus(series, now)],
    cases: vignettes.map((v) => ({
      vignette: codeVignetteOf({ vignette: v, series, size: vignettes.length }, now),
      liveWord: liveWord.get(v.id) ?? null,
    })),
  }));
}

/** Les mots déjà servis parmi ceux-ci, leurs équivalents compris (O et 0, I, L et 1). */
export async function wordsTaken(db: MobileClient, words: readonly string[]): Promise<Set<string>> {
  const hashes = new Map<string, string[]>();
  for (const word of words) {
    const h = await codeHash(word);
    hashes.set(h, [...(hashes.get(h) ?? []), word]);
  }
  if (hashes.size === 0) return new Set();
  const { data, error } = await db
    .from('vignette_codes')
    .select('code_hash')
    .in('code_hash', [...hashes.keys()]);
  if (error) codesFail('lecture des mots servis', error);
  const taken = new Set<string>();
  for (const row of data ?? []) {
    for (const word of hashes.get(row.code_hash) ?? []) taken.add(word);
  }
  return taken;
}

/** Les mots de la liste encore libres, mélangés (§7.2). */
export async function availableWords(db: MobileClient): Promise<string[]> {
  const taken = await wordsTaken(db, CODE_WORDS);
  return shuffled(CODE_WORDS.filter((w) => !taken.has(w)));
}

/** Où en est un mot tapé : ce qui ne va pas, ou s'il a déjà servi. */
export async function checkCodeWord(
  db: MobileClient,
  input: string,
): Promise<{ word: string; problem: string | null; taken: boolean }> {
  const word = codeWordOf(input);
  const problem = codeWordProblem(input);
  if (problem) return { word, problem, taken: false };
  return { word, problem: null, taken: (await wordsTaken(db, [word])).has(word) };
}

/** L'épisode du site recopié dans le code (D5), sa saison comprise (D25). */
export type SiteEpisode = { id: string; season: number; number: number | null; title: string };

/**
 * Crée le code d'un épisode (§6.7). La base refuse un mot déjà servi, même
 * coupé, une vignette ou un épisode qui ont déjà leur code, une vignette qui
 * n'est pas d'une série d'épisode ; elle remplit la provenance vide de la
 * vignette. Rend son identifiant.
 */
export async function createEpisodeCode(
  db: MobileClient,
  values: EpisodeCodeValues,
  episode: SiteEpisode,
  admin: string,
): Promise<Done<string>> {
  const { data, error } = await db.rpc('admin_create_episode_code', {
    p_word: values.word,
    p_vignette: values.vignetteId,
    p_episode_id: episode.id,
    p_episode_season: episode.season,
    p_episode_number: episode.number,
    p_episode_title: episode.title.trim().slice(0, 200),
    p_admin: admin,
    p_opens_at: values.opensAt.toISOString(),
    p_ends_at: values.endsAt.toISOString(),
  });
  if (error) return { ok: false, error: codesError(error) };
  return { ok: true, value: data };
}

export type EpisodeCodeChange = {
  word?: string;
  vignetteId?: string;
  opensAt?: Date;
  endsAt?: Date;
};

/**
 * Change un code d'épisode (§6.7) : la fenêtre tant qu'il n'est pas fini, le
 * mot, la vignette et l'ouverture tant qu'il n'est pas ouvert. Ne transmet
 * que ce qui change ; rend les champs changés.
 */
export async function updateEpisodeCode(
  db: MobileClient,
  code: EpisodeCodeRow,
  change: EpisodeCodeChange,
): Promise<Done<string[]>> {
  const changed: string[] = [];
  const word =
    change.word !== undefined && codeWordOf(change.word) !== code.word
      ? codeWordOf(change.word)
      : null;
  if (word !== null) changed.push('mot');
  const vignette =
    change.vignetteId !== undefined && change.vignetteId !== code.vignette?.id
      ? change.vignetteId
      : null;
  if (vignette !== null) changed.push('vignette');
  const opens =
    change.opensAt !== undefined && change.opensAt.getTime() !== Date.parse(code.opensAt)
      ? change.opensAt
      : null;
  if (opens !== null) changed.push('ouverture');
  const ends =
    change.endsAt !== undefined && change.endsAt.getTime() !== Date.parse(code.endsAt)
      ? change.endsAt
      : null;
  if (ends !== null) changed.push('fin');
  if (changed.length === 0) return { ok: true, value: [] };

  const { error } = await db.rpc('admin_update_episode_code', {
    p_code: code.id,
    p_word: word,
    p_vignette: vignette,
    p_opens_at: opens?.toISOString() ?? null,
    p_ends_at: ends?.toISOString() ?? null,
  });
  if (error) return { ok: false, error: codesError(error) };

  // La base a rempli la provenance vide de l'ancienne case avec « Code de
  // l'épisode… » : la case n'a plus de code, cette provenance ne dit plus vrai.
  // On ne la vide que si elle est restée telle que la base l'a écrite.
  const previous = code.vignette;
  if (
    vignette !== null &&
    previous &&
    previous.provenance === autoProvenance(code.episodeSeason, code.episodeNumber)
  ) {
    await db
      .from('vignettes')
      .update({ provenance: null })
      .eq('id', previous.id)
      .eq('provenance', previous.provenance);
  }
  return { ok: true, value: changed };
}

/**
 * La provenance que la base écrit sur une case vide quand elle reçoit son
 * code, comme `episode_code_provenance`.
 */
export function autoProvenance(season: number | null, episodeNumber: number | null): string {
  if (episodeNumber === null) return "Code d'un épisode";
  return season === null
    ? `Code de l'épisode ${episodeNumber}`
    : `Code de l'épisode ${episodeNumber}, saison ${season}`;
}

/** Coupe un code qui a fui, avec son motif : ce qui est donné ou mis de côté reste (D18). */
export async function cutCode(db: MobileClient, id: string, reason: string): Promise<Done> {
  const { error } = await db.rpc('admin_cut_code', { p_code: id, p_reason: reason });
  return error ? { ok: false, error: codesError(error) } : { ok: true, value: undefined };
}

/** Les essais ratés de la journée et les comptes bloqués, codes d'invité compris (D11). */
export async function loadCodeAttempts(
  db: MobileClient,
): Promise<{ failedLastDay: number; blockedNow: number }> {
  const { data, error } = await db.rpc('admin_code_attempts');
  if (error) codesFail('lecture des essais ratés', error);
  const row = data?.[0];
  return { failedLastDay: row?.failed_last_day ?? 0, blockedNow: row?.blocked_now ?? 0 };
}

/** Un code utilisé ou mis de côté par un compte (§7.4). */
export type AccountCode = {
  claimId: string;
  codeId: string;
  kind: 'episode' | 'card';
  /** Le mot d'un code d'épisode ; une carte n'en garde pas (D9). */
  word: string | null;
  episodeSeason: number | null;
  episodeNumber: number | null;
  episodeTitle: string | null;
  claimedAt: string;
  /** `null` tant que le compte n'est pas gardé : la vignette attend. */
  deliveredAt: string | null;
  vignette: { name: string; number: number; rarity: VignetteRarity; seriesName: string } | null;
  /** L'exemplaire remis a été retiré par l'équipe. */
  revoked: boolean;
};

/** Les codes d'un compte, les plus récents d'abord. */
export async function loadAccountCodes(db: MobileClient, userId: string): Promise<AccountCode[]> {
  const { data: claims, error } = await db
    .from('vignette_code_claims')
    .select('id, code_id, code_kind, claimed_at, delivered_at, copy_id')
    .eq('user_id', userId)
    .order('claimed_at', { ascending: false })
    .order('id');
  if (error) codesFail('lecture des codes du compte', error);
  const rows = claims ?? [];
  if (rows.length === 0) return [];

  const codes = await db
    .from('vignette_codes')
    .select('id, word, episode_season, episode_number, episode_title, vignette_id')
    .in(
      'id',
      rows.map((r) => r.code_id),
    );
  if (codes.error) codesFail('lecture des codes', codes.error);
  const code = new Map((codes.data ?? []).map((k) => [k.id, k]));

  const copyIds = rows.map((r) => r.copy_id).filter((id): id is string => id !== null);
  const revoked = new Set<string>();
  if (copyIds.length > 0) {
    const copies = await db.from('vignette_copies').select('id, revoked_at').in('id', copyIds);
    if (copies.error) codesFail('lecture des exemplaires', copies.error);
    for (const c of copies.data ?? []) if (c.revoked_at !== null) revoked.add(c.id);
  }

  const boxes = await loadVignettesById(
    db,
    (codes.data ?? []).map((k) => k.vignette_id),
  );
  return rows.map((r) => {
    const k = code.get(r.code_id);
    const box = k ? boxes.get(k.vignette_id) : undefined;
    return {
      claimId: r.id,
      codeId: r.code_id,
      kind: r.code_kind,
      word: k?.word ?? null,
      episodeSeason: k?.episode_season ?? null,
      episodeNumber: k?.episode_number ?? null,
      episodeTitle: k?.episode_title ?? null,
      claimedAt: r.claimed_at,
      deliveredAt: r.delivered_at,
      vignette: box
        ? {
            name: box.vignette.name,
            number: box.vignette.number,
            rarity: box.vignette.rarity,
            seriesName: box.series.name,
          }
        : null,
      revoked: r.copy_id !== null && revoked.has(r.copy_id),
    };
  });
}
