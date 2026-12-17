/**
 * L'heure de Paris, sans `Intl` (chantier 44) : la semaine des capsules va du
 * lundi 0 h au dimanche 24 h, heure de Paris (D6), quel que soit le fuseau du
 * téléphone. La règle de l'heure d'été européenne, en vigueur depuis 1996,
 * suffit : UTC+2 du dernier dimanche de mars, 1 h UTC, au dernier dimanche
 * d'octobre, 1 h UTC ; UTC+1 le reste de l'année.
 */

const DAY_MS = 86_400_000;

/** Le jour du mois du dernier dimanche de `month` (0 à 11) en `year`. */
function lastSunday(year: number, month: number): number {
  const last = new Date(Date.UTC(year, month + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** Le décalage de Paris sur UTC à l'instant `ms`, en millisecondes. */
export function parisOffsetMs(ms: number): number {
  const year = new Date(ms).getUTCFullYear();
  const start = Date.UTC(year, 2, lastSunday(year, 2), 1);
  const end = Date.UTC(year, 9, lastSunday(year, 9), 1);
  return ms >= start && ms < end ? 2 * 3_600_000 : 3_600_000;
}

/** La date du calendrier de Paris à l'instant `ms`, lue en UTC. */
function parisCalendar(ms: number): Date {
  return new Date(ms + parisOffsetMs(ms));
}

/** Le numéro du jour de Paris à l'instant `ms` : deux instants du même jour ont le même. */
export function parisDayNumber(ms: number): number {
  return Math.floor(parisCalendar(ms).getTime() / DAY_MS);
}

/** Combien de temps, à l'instant `ms`, avant le prochain minuit de Paris ; jamais 0. */
export function msToParisMidnight(ms: number): number {
  // L'heure change à 2 h ou 3 h du matin, jamais avant minuit, sauf le jour même.
  const guess = (parisDayNumber(ms) + 1) * DAY_MS - parisOffsetMs(ms);
  return (parisDayNumber(ms) + 1) * DAY_MS - parisOffsetMs(guess) - ms;
}

/** Les téléphones ouverts à minuit ne demandent pas tous à la même seconde. */
const LATE_MS = 1_000;
const SPREAD_MS = 4_000;

/**
 * Chaque minuit de Paris, l'app restée ouverte : le quiz du jour et la boîte changent
 * sous les yeux de qui les attend (chantiers 58 et 59). En fond, c'est le retour au
 * premier plan qui les relit.
 */
export function everyParisMidnight(refresh: () => void): void {
  const wait = msToParisMidnight(Date.now()) + LATE_MS + Math.random() * SPREAD_MS;
  setTimeout(() => {
    refresh();
    everyParisMidnight(refresh);
  }, wait);
}

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'] as const;
const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

/** « lundi », le jour de la semaine à Paris de l'instant `ms`. */
export function parisWeekday(ms: number): string {
  return WEEKDAYS[parisCalendar(ms).getUTCDay()] ?? '';
}

/** « 18 h », « 18 h 30 » : l'heure à Paris de l'instant `ms`. */
export function parisTimeLabel(ms: number): string {
  const d = parisCalendar(ms);
  const minutes = d.getUTCMinutes();
  return `${d.getUTCHours()}\u00a0h${minutes > 0 ? `\u00a0${String(minutes).padStart(2, '0')}` : ''}`;
}

/** « 7 décembre », le jour et le mois à Paris de l'instant `ms`. */
export function parisDayMonth(ms: number): string {
  const d = parisCalendar(ms);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()] ?? ''}`;
}

const SHORT_MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
] as const;

/** « 18 janv. », le jour et le mois court à Paris de l'instant `ms`. */
export function parisDayShortMonth(ms: number): string {
  const d = parisCalendar(ms);
  return `${d.getUTCDate()}\u00a0${SHORT_MONTHS[d.getUTCMonth()] ?? ''}`;
}

/**
 * « lundi 18 janvier », le jour qui suit `date` (`AAAA-MM-JJ`) de `days`
 * jours ; `null` pour une date illisible. Une date du calendrier, sans heure :
 * aucun fuseau ne la décale.
 */
export function calendarDayLabel(date: string, days = 0): string | null {
  const d = calendarDate(date, days);
  return d ? `${WEEKDAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` : null;
}

/** « 11 juillet », une date du calendrier ; « 1er juillet » pour un premier du mois. */
export function calendarDayMonth(date: string): string | null {
  const d = calendarDate(date);
  if (!d) return null;
  return `${d.getUTCDate() === 1 ? '1er' : d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

function calendarDate(date: string, days = 0): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return Number.isNaN(d.getTime()) ? null : d;
}
