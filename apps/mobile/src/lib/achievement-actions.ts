import type { SupabaseClient } from '@supabase/supabase-js';
import type { AchievementProgressRow, AchievementRow, Database } from '@/supabase/types';
import { CODE_CATALOGUE, parseCatalogue, type AchievementCatalogue } from './achievements';
import { isAchievementCounter } from '@bento-pop/supabase-mobile/bento';

/**
 * La lecture du chantier 27 : les succès d'un compte, par la fonction de la
 * base, seul chemin des clients (D8). La même pour tous, sans session : la
 * page d'un compte ne l'attend jamais.
 *
 * Depuis le chantier 42 (§8.1) : le catalogue, `achievement_catalogue`, le
 * même pour tous, et sa progression, `my_achievement_progress`, pour le
 * compte connecté seul. Sans ces fonctions, la base n'est pas encore migrée :
 * l'app fait comme la 2.0.0 (D12).
 *
 * Le client est passé en argument, comme dans `social-link-actions.ts`, pour
 * être testé contre un bouchon.
 */

export type AchievementsClient = SupabaseClient<Database>;

/** Racine des clés React Query des succès, pour les invalider d'un coup. */
export const ACHIEVEMENTS_QUERY_ROOT = 'achievements';

export const achievementsKey = (userId: string) => [ACHIEVEMENTS_QUERY_ROOT, userId] as const;

/** Le catalogue, le même pour tous ; sous la racine, relu avec le reste. */
export const ACHIEVEMENT_CATALOGUE_KEY = [ACHIEVEMENTS_QUERY_ROOT, 'catalogue'] as const;

/** Le catalogue change rarement : l'équipe crée un succès de loin en loin. */
export const ACHIEVEMENT_CATALOGUE_STALE_MS = 5 * 60_000;

/** Sa progression, par compte : un autre compte sur le téléphone a la sienne. */
export const achievementProgressKey = (userId: string) =>
  [ACHIEVEMENTS_QUERY_ROOT, 'progress', userId] as const;

/**
 * La fonction n'existe pas : PostgREST le dit `PGRST202` (relevé sur la pile
 * locale le 7 décembre 2026), Postgres `42883`. Toute autre erreur est une
 * panne, qui se dit comme telle.
 */
export function isMissingFunction(error: { code?: string | null } | null | undefined): boolean {
  return error?.code === 'PGRST202' || error?.code === '42883';
}

/** Les succès d'un compte, du plus ancien au plus récent ; vide interrupteur éteint. */
export async function fetchAchievements(
  client: AchievementsClient,
  userId: string,
): Promise<AchievementRow[]> {
  const { data, error } = await client.rpc('account_achievements_of', { p_user: userId });
  if (error) throw new Error(error.message);
  return Array.isArray(data) ? data : [];
}

/**
 * Le catalogue (§6.1) : les succès actifs, plus les inactifs que quelqu'un
 * possède ; vide interrupteur éteint. Sans la fonction, celui du code.
 */
export async function fetchAchievementCatalogue(
  client: AchievementsClient,
): Promise<AchievementCatalogue> {
  const { data, error } = await client.rpc('achievement_catalogue');
  if (error) {
    if (isMissingFunction(error)) return CODE_CATALOGUE;
    throw new Error(error.message);
  }
  return { source: 'base', items: parseCatalogue(data) };
}

/**
 * Sa progression, compteur par compteur (§6.2) ; un compteur sans évènement
 * n'a pas de ligne et vaut zéro. `null` sans la fonction : pas de
 * progression, comme la 2.0.0. Un compteur que cette version ne connaît pas
 * se saute.
 */
export async function fetchAchievementProgress(
  client: AchievementsClient,
): Promise<AchievementProgressRow[] | null> {
  const { data, error } = await client.rpc('my_achievement_progress');
  if (error) {
    if (isMissingFunction(error)) return null;
    throw new Error(error.message);
  }
  if (!Array.isArray(data)) return [];
  return data.filter(
    (row): row is AchievementProgressRow =>
      isAchievementCounter(row?.counter) &&
      typeof row.value === 'number' &&
      Number.isFinite(row.value),
  );
}
