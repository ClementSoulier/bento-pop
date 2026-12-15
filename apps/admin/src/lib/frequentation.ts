/**
 * La fréquentation de l'app mobile : qui revient, au bout de combien de jours,
 * et qui l'ouvre sans rien y faire. Chantier 56, §4 de
 * `docs/UX-56-MESURER-LE-RETOUR.md`.
 *
 * La base compte (`admin_frequentation`) ; ce fichier range. Deux moitiés,
 * comme `trades.ts` : les fonctions pures, testées par
 * `frequentation.test.ts`, puis les accès à la base.
 *
 * Un jour est toujours écrit `2026-12-15`, au calendrier de Paris, et jamais
 * converti en heure : c'est ce qui évite de glisser d'un jour.
 */
import type { FrequentationJson, MemberStreakRow } from '@bento-pop/supabase-mobile/types';
import { parisDay } from './codes';
import type { MobileClient } from './collection';

export type { FrequentationJson, MemberStreakRow };

// ─── La période ──────────────────────────────────────────────────────────

export const PERIODS = [
  { id: '5-semaines', label: '5 semaines', weeks: 5 },
  { id: '3-mois', label: '3 mois', weeks: 13 },
  { id: 'tout', label: 'Tout', weeks: null },
] as const;

export type PeriodId = (typeof PERIODS)[number]['id'];

/** La période que l'adresse porte ; une valeur inconnue vaut cinq semaines. */
export function parsePeriod(value: string | string[] | undefined): PeriodId {
  const first = Array.isArray(value) ? value[0] : value;
  return PERIODS.find((p) => p.id === first)?.id ?? '5-semaines';
}

export function periodHref(period: PeriodId): string {
  return period === '5-semaines' ? '/frequentation' : `/frequentation?periode=${period}`;
}

/** Le lundi d'où part la période, semaine en cours comprise ; `null` pour tout. */
export function periodFrom(period: PeriodId, today: string): string | null {
  const weeks = PERIODS.find((p) => p.id === period)?.weeks ?? null;
  return weeks === null ? null : addDays(mondayOf(today), -7 * (weeks - 1));
}

// ─── Les jours du calendrier ─────────────────────────────────────────────

const atNoon = (day: string) => new Date(`${day}T12:00:00Z`);

export function addDays(day: string, n: number): string {
  const d = atNoon(day);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function mondayOf(day: string): string {
  return addDays(day, -((atNoon(day).getUTCDay() + 6) % 7));
}

/** Le premier du mois s'écrit « 1er », que `Intl` ne fait pas. */
const first = (text: string): string => text.replace(/(?<=^|\s)1(?=\s)/, '1er');

const formatter = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('fr-FR', { ...options, timeZone: 'UTC' });
  return (day: string) => first(f.format(atNoon(day)));
};
/** « 16 nov. », « lundi 16 novembre », « novembre ». */
export const shortDay = formatter({ day: 'numeric', month: 'short' });
const longDay = formatter({ weekday: 'long', day: 'numeric', month: 'long' });
const dayMonth = formatter({ day: 'numeric', month: 'long' });
const monthOf = formatter({ month: 'long' });
const shortMonth = formatter({ month: 'short' });

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString('fr-FR')} ${n > 1 ? many : one}`;

// ─── Les visites ─────────────────────────────────────────────────────────

/** Une colonne du dessin : un jour, ou une semaine sur une longue période. */
export type Column = {
  /** Le jour, ou le lundi de la semaine. */
  key: string;
  /** Sous la colonne : « L », ou « 16 » pour un lundi. */
  tick: string;
  /** Le mois, à sa première semaine seulement. */
  month: string | null;
  came: number;
  acted: number;
  /** Pas encore arrivé : la place reste, sans rien dire. */
  future: boolean;
  /** Au survol, et pour le lecteur d'écran : « Lundi 14 décembre », puis le reste. */
  title: string;
  lines: string[];
};

export type WeekBlock = {
  monday: string;
  current: boolean;
  /** « 9 membres », « dont 2 nouveaux », « semaine du 16 nov. », « 19 visites, 15 sans geste ». */
  members: string;
  newcomers: string;
  label: string;
  visits: string;
  days: Column[];
};

const LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

/** « 9 membres venus, 8 ont fait quelque chose ». */
export function cameSentence(came: number, acted: number): string {
  if (came === 0) return 'personne';
  const who = count(came, 'membre venu', 'membres venus');
  if (acted === 0) return `${who}, sans rien faire`;
  if (acted >= came) {
    return came === 1 ? `${who}, qui a fait quelque chose` : `${who}, tous ont fait quelque chose`;
  }
  return `${who}, ${acted} ${acted > 1 ? 'ont' : 'a'} fait quelque chose`;
}

export function newcomersText(n: number): string {
  return n === 0 ? 'aucun nouveau' : `dont ${count(n, 'nouveau', 'nouveaux')}`;
}

export function visitsText(visits: number, idle: number): string {
  if (visits === 0) return 'aucune visite';
  const total = count(visits, 'visite', 'visites');
  return idle === 0 ? `${total}, toujours un geste` : `${total}, ${idle} sans geste`;
}

const EMPTY_WEEK = { members: 0, members_acted: 0, newcomers: 0, visits: 0, visits_idle: 0 };

/** Tous les lundis de la période, ceux où personne n'est venu compris. */
function mondays(data: Pick<FrequentationJson, 'since' | 'today'>): string[] {
  const last = mondayOf(data.today);
  const all: string[] = [];
  for (let m = mondayOf(data.since); m <= last; m = addDays(m, 7)) all.push(m);
  return all;
}

/** Cinq semaines, jour par jour. */
export function buildWeekBlocks(
  data: Pick<FrequentationJson, 'since' | 'today' | 'days' | 'weeks'>,
): WeekBlock[] {
  const days = new Map(data.days.map((d) => [d.day, d]));
  const weeks = new Map(data.weeks.map((w) => [w.week, w]));
  return mondays(data).map((monday) => {
    const w = weeks.get(monday) ?? EMPTY_WEEK;
    const current = monday === mondayOf(data.today);
    return {
      monday,
      current,
      members: count(w.members, 'membre', 'membres'),
      newcomers: newcomersText(w.newcomers),
      label: `${current ? 'en cours, du' : 'semaine du'} ${shortDay(monday)}`,
      visits: visitsText(w.visits, w.visits_idle),
      days: LETTERS.map((tick, i) => {
        const key = addDays(monday, i);
        const { came, acted } = days.get(key) ?? { came: 0, acted: 0 };
        return {
          key,
          tick,
          month: null,
          came,
          acted,
          future: key > data.today,
          title: capital(longDay(key)) + (key === data.today ? ', en cours' : ''),
          lines: [cameSentence(came, acted)],
        };
      }),
    };
  });
}

/** Au-delà, une colonne par semaine : 91 jours côte à côte ne se lisent plus. */
export function buildWeekColumns(
  data: Pick<FrequentationJson, 'since' | 'today' | 'weeks'>,
): Column[] {
  const weeks = new Map(data.weeks.map((w) => [w.week, w]));
  let lastMonth = '';
  return mondays(data).map((monday) => {
    const w = weeks.get(monday) ?? EMPTY_WEEK;
    const month = monday.slice(0, 7);
    const opens = month !== lastMonth;
    lastMonth = month;
    return {
      key: monday,
      tick: String(Number(monday.slice(8))),
      month: opens ? shortMonth(monday) : null,
      came: w.members,
      acted: w.members_acted,
      future: false,
      title:
        `Semaine du ${dayMonth(monday)}` + (monday === mondayOf(data.today) ? ', en cours' : ''),
      lines:
        w.members === 0
          ? ['personne']
          : [
              cameSentence(w.members, w.members_acted),
              newcomersText(w.newcomers),
              visitsText(w.visits, w.visits_idle),
            ],
    };
  });
}

/** Au-delà de vingt carrés, une colonne sortirait de l'écran. */
export const MAX_SQUARES = 20;

/**
 * Des carrés tant que la plus haute colonne en tient vingt, des barres sinon.
 * Toutes les colonnes changent ensemble : mêler les deux fausserait l'échelle.
 */
export function chartScale(columns: readonly Pick<Column, 'came'>[]): {
  squares: boolean;
  max: number;
} {
  const max = Math.max(0, ...columns.map((c) => c.came));
  return { squares: max <= MAX_SQUARES, max };
}

/** Ce que montre le dessin ; en barres, il n'y a plus de carré à lire. */
export function visitsHint(daily: boolean, squares: boolean): string {
  if (squares) return `un carré, un membre venu ${daily ? 'ce jour-là' : 'cette semaine-là'}`;
  return `les membres venus chaque ${daily ? 'jour' : 'semaine'}`;
}

// ─── Les retours ─────────────────────────────────────────────────────────

/** `null` : trop tôt, personne du groupe n'est inscrit depuis assez longtemps (D13). */
export type Return = { back: number; of: number } | null;

export type ReturnRow = {
  key: string;
  label: string;
  current: boolean;
  arrived: number;
  nextDay: Return;
  nextWeek: Return;
  secondMonth: Return;
};

const asReturn = (back: number, of: number): Return => (of === 0 ? null : { back, of });

/** Les mois lus un par un avant que les plus anciens se regroupent. */
export const RECENT_MONTHS = 5;

type Month = FrequentationJson['months'][number];

/** « Novembre », « Novembre 2025 », « Mai à juillet », « Mai 2026 à janvier 2027 ». */
export function monthsLabel(first: string, last: string, today: string): string {
  const year = (m: string) => m.slice(0, 4);
  const suffix = year(last) === year(today) ? '' : ` ${year(last)}`;
  if (first === last) return capital(monthOf(last)) + suffix;
  if (year(first) === year(last)) return `${capital(monthOf(first))} à ${monthOf(last)}${suffix}`;
  return `${capital(monthOf(first))} ${year(first)} à ${monthOf(last)} ${year(last)}`;
}

/** Une ligne par mois d'inscription, les anciens sur une seule sauf si on veut tout. */
export function buildReturnRows(
  data: Pick<FrequentationJson, 'today' | 'months'>,
  all: boolean,
): ReturnRow[] {
  const months = [...data.months].sort((a, b) => b.month.localeCompare(a.month));
  // Un seul mois à regrouper : il reste lui-même.
  const cut = all || months.length <= RECENT_MONTHS + 1 ? months.length : RECENT_MONTHS;
  const groups: Month[][] = months.slice(0, cut).map((m) => [m]);
  if (cut < months.length) groups.push(months.slice(cut));

  return groups.map((group) => {
    const sum = (field: Exclude<keyof Month, 'month'>) =>
      group.reduce((total, m) => total + m[field], 0);
    const newest = group[0]!.month;
    const oldest = group[group.length - 1]!.month;
    return {
      key: oldest,
      label: monthsLabel(oldest, newest, data.today),
      current: newest.slice(0, 7) === data.today.slice(0, 7),
      arrived: sum('arrived'),
      nextDay: asReturn(sum('d1_back'), sum('d1_of')),
      nextWeek: asReturn(sum('w1_back'), sum('w1_of')),
      secondMonth: asReturn(sum('m2_back'), sum('m2_of')),
    };
  });
}

export type FirstReturnRow = { label: string; members: number; back: boolean; note: string | null };

/** Au bout de combien de jours le premier retour, du plus court au plus long. */
export function buildFirstReturns(firsts: FrequentationJson['firsts']): FirstReturnRow[] {
  const back = (label: string, members: number) => ({ label, members, back: true, note: null });
  return [
    back('Le lendemain', firsts.d1),
    back('2 à 6 jours après', firsts.d2_6),
    back('7 à 13 jours après', firsts.d7_13),
    back('14 à 29 jours après', firsts.d14_29),
    back('30 jours après, ou plus', firsts.d30),
    {
      label: 'Pas encore revenus',
      members: firsts.none,
      back: false,
      note:
        firsts.none_recent > 0
          ? `dont ${count(firsts.none_recent, 'inscrit', 'inscrits')} depuis moins d’une semaine`
          : null,
    },
  ];
}

/** La phrase à retenir : la part des premiers retours qui se joue en six jours. */
export function firstWeekSentence(firsts: FrequentationJson['firsts']): string | null {
  const back = firsts.members - firsts.none;
  const early = firsts.d1 + firsts.d2_6;
  if (back === 0) return null;
  if (back === 1) {
    return early === 1
      ? 'Le seul membre revenu l’a fait dans les six jours.'
      : 'Le seul membre revenu l’a fait après plus de six jours.';
  }
  if (early === back) return `Les ${back} membres revenus l’ont tous fait dans les six jours.`;
  if (early === 0) return `Aucun des ${back} membres revenus ne l’a fait dans les six jours.`;
  return `${early} des ${back} membres revenus ${early > 1 ? 'l’ont' : 'l’a'} fait dans les six jours.`;
}

// ─── Le relevé ───────────────────────────────────────────────────────────

/** Le relevé passe toutes les heures : au-delà, il s'est arrêté. */
export const STALE_HOURS = 3;

export function isStale(sweptAt: string | null, now: Date): boolean {
  return sweptAt === null || now.getTime() - Date.parse(sweptAt) > STALE_HOURS * 3_600_000;
}

const MOMENT = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'Europe/Paris',
});

/** « 15 décembre à 14 h 07 ». */
export function sweptMoment(iso: string): string {
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    MOMENT.formatToParts(new Date(iso)).find((p) => p.type === type)?.value ?? '';
  return `${first(`${part('day')} ${part('month')}`)} à ${Number(part('hour'))} h ${part('minute')}`;
}

/** Avant la mise en service, remplacer un titre ne laissait aucune trace (§2.1). */
export function showsOlderDays(data: Pick<FrequentationJson, 'since' | 'started_on'>): boolean {
  return data.since < data.started_on;
}

// ─── Les jours d'affilée ─────────────────────────────────────────────────

/** Dans la liste, un seul jour ne dit rien : la mention commence à deux (D15). */
export const STREAK_SHOWN_FROM = 2;

export function streakText(days: number): string | null {
  return days >= STREAK_SHOWN_FROM ? `${days} jours d’affilée` : null;
}

/**
 * La dernière visite (D18) : la date connue, ou le dernier jour relevé s'il est
 * plus récent. La première manque le jour de l'inscription et les retours dans
 * une app restée ouverte. Un jour sans heure se dit à midi.
 */
export function latestWithDay(seenAt: string | null, lastDay: string | null): string | null {
  if (!lastDay) return seenAt;
  if (seenAt && parisDay(new Date(seenAt)) >= lastDay) return seenAt;
  return atNoon(lastDay).toISOString();
}

// ─── La base ─────────────────────────────────────────────────────────────

/** Le back-office est déployé avant la migration `20261216100000_mesurer_le_retour.sql`. */
export class FrequentationNotMigrated extends Error {
  constructor() {
    super('La migration du chantier 56 n’est pas encore jouée sur cette base.');
  }
}

/** PostgREST ne connaît pas la fonction : `PGRST202`. */
function fail(what: string, error: { code?: string; message: string }): never {
  if (error.code === 'PGRST202') throw new FrequentationNotMigrated();
  throw new Error(`${what} : ${error.message}`);
}

export async function loadFrequentation(
  db: MobileClient,
  period: PeriodId,
  now: Date = new Date(),
): Promise<FrequentationJson> {
  const { data, error } = await db.rpc('admin_frequentation', {
    p_from: periodFrom(period, parisDay(now)),
  });
  if (error) fail('Lecture de la fréquentation', error);
  return data;
}

/** PostgREST rend mille lignes au plus par appel. */
const STREAKS_PER_CALL = 500;

/** Les jours d'affilée par compte ; `null` tant que la migration n'est pas jouée. */
export async function loadStreaks(
  db: MobileClient,
  userIds: readonly string[],
): Promise<Map<string, MemberStreakRow> | null> {
  const found = new Map<string, MemberStreakRow>();
  for (let i = 0; i < userIds.length; i += STREAKS_PER_CALL) {
    const { data, error } = await db.rpc('admin_member_streaks', {
      p_users: userIds.slice(i, i + STREAKS_PER_CALL),
    });
    if (error?.code === 'PGRST202') return null;
    if (error) fail('Lecture des jours d’affilée', error);
    for (const row of data) found.set(row.user_id, row);
  }
  return found;
}

/** Compte ou non un membre (D10) ; rend `false` si rien n'a changé. */
export async function setMemberCounted(
  db: MobileClient,
  userId: string,
  counted: boolean,
): Promise<{ ok: true; changed: boolean } | { ok: false; error: string }> {
  const { data, error } = await db.rpc('admin_set_member_counted', {
    p_user: userId,
    p_counted: counted,
  });
  if (error?.message.includes('member_not_found')) {
    return { ok: false, error: 'Membre introuvable : son compte a peut-être été supprimé.' };
  }
  if (error) return { ok: false, error: error.message };
  return { ok: true, changed: data };
}
