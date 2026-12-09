import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/supabase/types';
import { isMissingFunction } from './achievement-actions';
import type { AlbumRaw } from './collection';

/**
 * Les lectures de la collection, chantier 43 (§6.4 et §8.1 de
 * `docs/UX-43-ALBUM-VIGNETTES.md`) : le catalogue et ses exemplaires, par les
 * fonctions de la base, seul chemin des clients. Collection éteinte, elles ne
 * rendent rien.
 *
 * Le client est passé en argument, comme dans `achievement-actions.ts`, pour
 * être rejoué contre le Supabase local par `scripts/check-collection-app.ts`.
 */

export type CollectionClient = SupabaseClient<Database>;

/** Racine des clés React Query de la collection, pour les invalider d'un coup. */
export const COLLECTION_QUERY_ROOT = 'collection';

/** Son album, par compte : un autre compte sur le téléphone a le sien. */
export const myAlbumKey = (userId: string) => [COLLECTION_QUERY_ROOT, 'mine', userId] as const;

/** La collection d'un autre compte (v10, r05-25). */
export const accountAlbumKey = (userId: string) =>
  [COLLECTION_QUERY_ROOT, 'account', userId] as const;

/**
 * Une fonction absente vaut une collection vide : la base n'est pas migrée,
 * son interrupteur n'existe pas, l'onglet n'est pas montré. Toute autre
 * erreur est une panne, qui se dit comme telle.
 */
async function rows(
  call: PromiseLike<{ data: unknown; error: { code?: string | null; message: string } | null }>,
): Promise<unknown[]> {
  const { data, error } = await call;
  if (error) {
    if (isMissingFunction(error)) return [];
    throw new Error(error.message);
  }
  return Array.isArray(data) ? data : [];
}

/**
 * Son album tel que la base le rend : le catalogue vu de son compte (les
 * séries sorties, plus les retirées qu'il possède) et ses exemplaires
 * vivants. Brut, pour être gardé tel quel sur le téléphone (D21) et relu par
 * les mêmes contrôles.
 */
export async function fetchMyAlbumRaw(client: CollectionClient): Promise<AlbumRaw> {
  const [catalogue, mine] = await Promise.all([
    rows(client.rpc('collection_catalogue', {})),
    rows(client.rpc('my_collection')),
  ]);
  return { catalogue, mine };
}

/**
 * La collection d'un autre compte (v10) : le catalogue vu de son compte (ses
 * séries retirées comprises) et ce qu'il possède, par vignette. Public,
 * comme ses succès ; vide pour un compte non gardé.
 */
export async function fetchAccountAlbumRaw(
  client: CollectionClient,
  userId: string,
): Promise<{ catalogue: unknown[]; held: unknown[] }> {
  const [catalogue, held] = await Promise.all([
    rows(client.rpc('collection_catalogue', { p_owner: userId })),
    rows(client.rpc('account_collection_of', { p_user: userId })),
  ]);
  return { catalogue, held };
}

/**
 * Éteint « Nouvelle » sur une série, à son ouverture (D20). Une fonction
 * absente n'éteint rien ; toute autre erreur se dit.
 */
export async function markVignettesSeen(
  client: CollectionClient,
  seriesId: string,
): Promise<number> {
  const { data, error } = await client.rpc('mark_vignettes_seen', { p_series: seriesId });
  if (error) {
    if (isMissingFunction(error)) return 0;
    throw new Error(error.message);
  }
  return typeof data === 'number' ? data : 0;
}
