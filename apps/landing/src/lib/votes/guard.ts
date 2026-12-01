import type { VoteCounts, VoteOption } from '@/lib/content/schemas';

/**
 * Règles d'un vote du Thermomètre, sans dépendance à Next ni à Supabase pour
 * être testées seules. L'action serveur `castVote` les applique avant
 * d'écrire, en clé de service : rien d'autre ne vérifie ce qui arrive.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Longueur maximale d'un identifiant d'option, comme dans le BO. */
export const OPTION_ID_MAX = 64;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/** La semaine telle que la base la rend. */
export type VoteWeekRow = {
  id: string;
  is_current: boolean;
  ends_at: string | null;
  options: VoteOption[] | null;
};

export type VoteRefusal = 'invalid' | 'closed';

/**
 * Pourquoi un vote ne compte pas, ou `null` s'il compte : la semaine doit être
 * la semaine courante, encore ouverte, et l'option l'une des siennes.
 */
export function voteRefusal(
  week: VoteWeekRow | null,
  optionId: unknown,
  now: Date = new Date(),
): VoteRefusal | null {
  if (typeof optionId !== 'string' || optionId.length === 0 || optionId.length > OPTION_ID_MAX) {
    return 'invalid';
  }
  if (!week || !Array.isArray(week.options)) return 'invalid';
  if (!week.options.some((option) => option.id === optionId)) return 'invalid';
  if (!week.is_current) return 'closed';
  if (week.ends_at && new Date(week.ends_at).getTime() <= now.getTime()) return 'closed';
  return null;
}

/**
 * Les compteurs des seules options de la semaine, à zéro pour celles qui n'ont
 * pas encore de voix. Une option inconnue de la semaine n'est jamais rendue,
 * ni à l'accueil ni dans la réponse d'un vote.
 */
export function knownCounts(counts: VoteCounts, options: readonly VoteOption[]): VoteCounts {
  return Object.fromEntries(options.map((option) => [option.id, counts[option.id] ?? 0]));
}
