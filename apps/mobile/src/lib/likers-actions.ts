import { LIKERS_PAGE, toLikersPage, type LikersCursor, type LikersPage } from './likers';
import type { SocialClient } from './social-actions';

/**
 * L'appel du chantier 54 : la liste de qui a aimé son bento. Le client est
 * passé en argument, comme dans `social-actions.ts` ; l'appel lève la clé de la
 * base, que `socialErrorMessage` traduit.
 */

function fail(error: { message: string } | null | undefined): never {
  throw new Error(error?.message ?? 'unknown');
}

/** La liste d'un bento, par lecteur : un autre compte sur ce téléphone relit la sienne. */
export const likersKey = (bentoId: string, viewerId: string | null) =>
  ['likers', bentoId, viewerId] as const;

/** Une page, du cœur le plus récent au plus ancien ; `null` quand la base refuse (D8). */
export async function fetchLikers(
  client: SocialClient,
  bentoId: string,
  cursor: LikersCursor | null = null,
): Promise<LikersPage | null> {
  const { data, error } = await client.rpc('bento_likers', {
    p_bento: bentoId,
    p_before: cursor?.before ?? null,
    p_before_id: cursor?.beforeId ?? null,
    p_limit: LIKERS_PAGE,
  });
  if (error) fail(error);
  return toLikersPage(data ?? null);
}
