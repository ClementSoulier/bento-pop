import {
  parseCapsuleWeek,
  parseMyCapsules,
  parseOpenedCapsule,
  type CapsuleWeek,
  type MyCapsule,
  type OpenedCapsule,
} from '@bento-pop/supabase-mobile/bento';
import { isMissingFunction } from './achievement-actions';
import { COLLECTION_QUERY_ROOT, type CollectionClient } from './collection-actions';
import { openCapsuleError, orderCapsules } from './capsules';

/**
 * Les capsules par les fonctions de la base, chantier 44 (§6.4 et §6.5 de
 * `docs/UX-44-CAPSULES.md`) : seul chemin des clients, la table ne se lit
 * pas. Le client est passé en argument, pour être rejoué contre le Supabase
 * local.
 */

/** Ses capsules et sa semaine, par compte : sous la racine de la collection, relues avec elle. */
export const myCapsulesKey = (userId: string) =>
  [COLLECTION_QUERY_ROOT, 'capsules', userId] as const;

export type MyCapsules = {
  /** Les fermées, la plus ancienne d'abord. */
  capsules: MyCapsule[];
  /** `null` : capsules fermées, ou base d'avant le 44. */
  week: CapsuleWeek | null;
};

/**
 * Ses capsules fermées et sa semaine. `my_capsules()` pose d'abord ce qui
 * manque (D1, D24) : la lire après un geste, c'est aussi la recevoir. Une
 * fonction absente vaut « rien » ; toute autre erreur se dit.
 */
export async function fetchMyCapsules(client: CollectionClient): Promise<MyCapsules> {
  // L'ordre compte : la semaine se lit après la pose, pour dire « reçue ».
  const mine = await client.rpc('my_capsules');
  if (mine.error && !isMissingFunction(mine.error)) throw new Error(mine.error.message);
  const week = await client.rpc('my_capsule_week');
  if (week.error && !isMissingFunction(week.error)) throw new Error(week.error.message);
  return {
    capsules: mine.error ? [] : orderCapsules(parseMyCapsules(mine.data)),
    week: week.error ? null : parseCapsuleWeek(week.data),
  };
}

/** L'ouverture refusée : le message à montrer, tel quel. */
export class OpenCapsuleError extends Error {}

/**
 * Ouvre une capsule (§6.4) : la vignette, « Nouvelle » ou son nombre.
 * Rejouable : une capsule déjà ouverte rend ce qu'elle a donné (D10).
 */
export async function openCapsule(
  client: CollectionClient,
  capsuleId: string,
): Promise<OpenedCapsule> {
  const { data, error } = await client.rpc('open_capsule', { p_capsule: capsuleId });
  if (error) throw new OpenCapsuleError(openCapsuleError(error.message));
  const opened = parseOpenedCapsule(data);
  if (!opened) throw new OpenCapsuleError(openCapsuleError(null));
  return opened;
}
