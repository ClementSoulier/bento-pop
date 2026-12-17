import { isMissingFunction } from './achievement-actions';
import type { QuizClient } from './quiz-actions';
import {
  parseAccountStreak,
  parseStreak,
  parseStreakMonth,
  type AccountStreak,
  type StreakMonth,
  type StreakReply,
} from './streak';

/**
 * Les lectures de la série, chantier 59 (§5.3 de `docs/UX-59-LA-SERIE.md`), et son seul
 * réglage : c'est un quiz fini ou une édition publiée qui la fait avancer.
 */

/** Racine des clés React Query de la série, pour les invalider d'un coup. */
export const STREAK_QUERY_ROOT = 'streak';

export const myStreakKey = (userId: string) => [STREAK_QUERY_ROOT, 'mine', userId] as const;

export const streakMonthKey = (userId: string, month: string) =>
  [STREAK_QUERY_ROOT, 'month', userId, month] as const;

/** La série d'un profil : celle que voit `viewerId`, un blocage la cache (D8). */
export const accountStreakKey = (userId: string, viewerId: string | null) =>
  [STREAK_QUERY_ROOT, 'account', userId, viewerId] as const;

/** Sa série. Une fonction absente vaut une série éteinte : la base n'est pas migrée. */
export async function fetchMyStreak(client: QuizClient): Promise<StreakReply> {
  const { data, error } = await client.rpc('my_streak');
  if (error) {
    if (isMissingFunction(error)) return { open: false };
    throw new Error(error.message);
  }
  const reply = parseStreak(data);
  if (!reply) throw new Error('streak_unreadable');
  return reply;
}

export async function fetchStreakMonth(client: QuizClient, month: string): Promise<StreakMonth> {
  const { data, error } = await client.rpc('my_streak_month', { p_month: month });
  if (error) throw new Error(error.message);
  const parsed = parseStreakMonth(data);
  if (!parsed) throw new Error('streak_unreadable');
  return parsed;
}

/** La série d'un profil ; `null` : masquée, trop courte, ou éteinte. */
export async function fetchAccountStreak(
  client: QuizClient,
  userId: string,
): Promise<AccountStreak | null> {
  const { data, error } = await client.rpc('account_streak', { p_user: userId });
  if (error) {
    if (isMissingFunction(error)) return null;
    throw new Error(error.message);
  }
  return parseAccountStreak(data);
}

/** « Afficher ma série » (R11). */
export async function writeStreakVisible(
  client: QuizClient,
  userId: string,
  on: boolean,
): Promise<void> {
  const { error } = await client.from('users').update({ streak_visible: on }).eq('id', userId);
  if (error) throw new Error(error.message);
}
