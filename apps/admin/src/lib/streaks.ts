import type { StreakOverview, StreakProtectError } from '@bento-pop/supabase-mobile/types';
import { plural, type MobileClient } from './collection';
import { dayDate, dayTitle } from './quiz-days';

/**
 * Les séries de jours, chantier 59 (§6) : leurs totaux, jamais un compte, et les
 * journées protégées. Les règles sont dans la base, `streak_run`. Testé par
 * `streaks.test.ts`.
 */

/** Le back-office est déployé avant sa migration, `20261219100000_la_serie.sql`. */
const MISSING = new Set(['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703']);

/** `null` : la base n'a pas encore les séries. */
export async function loadStreakOverview(db: MobileClient): Promise<StreakOverview | null> {
  const { data, error } = await db.rpc('admin_streak_overview', {});
  if (error?.code && MISSING.has(error.code)) return null;
  if (error) throw new Error(`Lecture des séries : ${error.message}`);
  return data;
}

/** L'interrupteur de la série ; `null` si la base ne l'a pas encore. */
export async function loadStreakEnabled(db: MobileClient): Promise<boolean | null> {
  const { data, error } = await db
    .from('app_config')
    .select('streak_enabled')
    .eq('id', 1)
    .maybeSingle();
  if (error?.code && MISSING.has(error.code)) return null;
  if (error) throw new Error(`Lecture de l’interrupteur de la série : ${error.message}`);
  return data?.streak_enabled ?? null;
}

// ─── Protéger une journée (D4) ───────────────────────────────────────────

/** Jusqu'où la base accepte de remonter. */
export const PROTECT_DAYS_BACK = 30;
export const PROTECT_REASON_MAX = 200;

/** Le premier jour qu'on peut encore protéger. */
export function oldestProtectable(today: string): string {
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() - PROTECT_DAYS_BACK);
  return date.toISOString().slice(0, 10);
}

const PROTECT_ERRORS: Record<StreakProtectError, string> = {
  streak_day_out_of_range: `Choisis aujourd’hui, ou l’un des ${PROTECT_DAYS_BACK} jours passés.`,
  streak_reason_needed: 'Écris la raison en quelques mots.',
  streak_day_already_protected: 'Cette journée est déjà protégée.',
};

export function protectError(code: string): string {
  return PROTECT_ERRORS[code as StreakProtectError] ?? 'La base a refusé. Recharge la page.';
}

/** « Mercredi 16 décembre », « Du 3 au 5 décembre », « Depuis le 17 décembre ». */
export function protectedSpan(
  span: Pick<StreakOverview['protected'][number], 'first_day' | 'last_day'>,
  today: string,
): string {
  const { first_day: first, last_day: last } = span;
  if (last === null) return `Depuis le ${dayDate(first, today)}`;
  if (first === last) return dayTitle(first);
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  const from = sameMonth
    ? String(Number(first.slice(8))).replace(/^1$/, '1er')
    : dayDate(first, last);
  return `Du ${from} au ${dayDate(last, today)}`;
}

/** Sans raison, l'interrupteur a bougé : la base l'a protégée d'elle-même. */
export function protectedReason(span: StreakOverview['protected'][number]): string {
  if (span.reason) return span.reason;
  return span.last_day === null
    ? 'La série est éteinte dans l’app.'
    : 'La série était éteinte dans l’app, au moins un moment.';
}

// ─── Les phrases ─────────────────────────────────────────────────────────

/** « 12 ont joué aujourd’hui, 30 hier. » */
export function playedText(o: Pick<StreakOverview, 'played_today' | 'played_yesterday'>): string {
  return `${plural(o.played_today, 'membre a joué', 'membres ont joué')} aujourd’hui, ${o.played_yesterday.toLocaleString('fr-FR')} hier.`;
}

/** Le dernier soir de rappels, et ce qu'ils ont donné. */
export function remindersText(o: Pick<StreakOverview, 'reminders' | 'today'>): string | null {
  if (!o.reminders) return null;
  const { day, sent, played } = o.reminders;
  const evening = day === o.today ? 'Ce soir' : `Le ${dayDate(day, o.today)}`;
  const sentence = `${evening} : ${plural(sent, 'rappel envoyé', 'rappels envoyés')}`;
  if (sent === 0) return `${sentence}.`;
  return `${sentence}, ${played === 0 ? 'personne n’a joué ensuite' : `${plural(played, 'membre a joué', 'membres ont joué')} ensuite`}.`;
}
