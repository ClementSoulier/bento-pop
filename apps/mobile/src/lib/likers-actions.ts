import { LIKERS_PAGE, toLikersPage, type LikersCursor, type LikersPage } from './likers';
import type { SocialClient } from './social-actions';

/**
 * Les appels du chantier 54 : la liste de qui a aimé son bento, et le cœur qui
 * donne un nom. Le client est passé en argument, comme dans
 * `social-actions.ts` ; chaque appel lève la clé de la base, que
 * `socialErrorMessage` traduit.
 */

function fail(error: { message: string } | null | undefined): never {
  throw new Error(error?.message ?? 'unknown');
}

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

/** Aimer en donnant son nom, une fois prévenu (D3) ; rend ce que rend `setLike`. */
export async function setLikeNamed(
  client: SocialClient,
  bentoId: string,
  liked: boolean,
): Promise<{ likes: number; liked: boolean }> {
  const { data, error } = await client.rpc('set_like_named', { p_bento: bentoId, p_liked: liked });
  if (error) fail(error);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) fail({ message: 'unknown' });
  return { likes: row.likes, liked: row.liked };
}
