import { router } from 'expo-router';
import type { MyCodeClaimRow } from '@bento-pop/supabase-mobile/types';
import { enqueueToast } from '@/components/achievements/celebrate';
import { keptEmail } from '@/lib/account';
import { isMissingFunction } from '@/lib/achievement-actions';
import { drawnVignette } from '@/lib/capsules';
import { deliveredToast, parseDeliveredClaims } from '@/lib/codes';
import type { MyAlbumData } from '@/lib/collection';
import { COLLECTION_QUERY_ROOT, myAlbumKey } from '@/lib/collection-actions';
import { fetchMyAlbum } from '@/lib/collection-store';
import { queryClient } from '@/lib/query-client';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useInAppNotice } from '@/state/in-app-notice';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';
import type { CodeOutcome } from './use-codes';

/**
 * La remise des codes mis de côté, chantier 45 (§6.4, D15) : un code utilisé
 * par un compte pas encore gardé attend dans la base ; `my_code_claims()`
 * pose ses exemplaires dès que le compte est gardé. L'app l'appelle à la
 * lecture de l'album et juste après « Garder mon compte », et le dit en
 * toast, qui mène à la révélation (q02).
 *
 * Sans dépendre des crochets de la collection : `useMyAlbum` lit son album
 * par `readMyAlbum`.
 */

type Added = Extract<CodeOutcome, { kind: 'added' }>;

/** Le toast de la remise reste 6 s : il a une action, « Voir ». */
const DELIVERED_TOAST_MS = 6_000;

/**
 * Demande à la base de remettre ce qui attend. Rien pour un compte pas
 * gardé, sans appel ; une base sans la fonction, ou qui ne répond pas, ne
 * remet rien cette fois : la prochaine lecture redemandera. Ne lève jamais.
 */
async function deliverCodeClaims(): Promise<MyCodeClaimRow[]> {
  if (keptEmail(useSession.getState().user) === null) return [];
  try {
    const { data, error } = await supabase.rpc('my_code_claims');
    if (error) {
      if (!isMissingFunction(error)) console.warn('[codes] remise', error.message);
      return [];
    }
    return parseDeliveredClaims(data);
  } catch (error) {
    console.warn('[codes] remise', error);
    return [];
  }
}

/**
 * Son album, lu après la remise (D15) : l'exemplaire tout juste posé y est
 * déjà, « Nouvelle ». C'est la lecture de `useMyAlbum`.
 */
export async function readMyAlbum(userId: string): Promise<MyAlbumData> {
  const delivered = await deliverCodeClaims();
  const data = await fetchMyAlbum(supabase, userId);
  if (delivered.length > 0) announceDelivered(delivered, data);
  return data;
}

/**
 * Juste après « Garder mon compte » : la remise, l'album relu, le toast. Le
 * toast suit celui de « Compte gardé ». Ne lève jamais.
 */
export async function deliverSetAsideCodes(): Promise<void> {
  const userId = useSession.getState().user?.id;
  if (!userId) return;
  const delivered = await deliverCodeClaims();
  if (delivered.length === 0) return;
  const data = await queryClient
    .fetchQuery({
      queryKey: myAlbumKey(userId),
      queryFn: () => fetchMyAlbum(supabase, userId),
      staleTime: 0,
    })
    .catch(() => null);
  void queryClient.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] }).catch(() => {});
  announceDelivered(delivered, data);
}

/** Les révélations que les toasts de remise promettent, par code remis. */
const reveals = new Map<string, Added>();

/** La révélation d'un code remis, que « Voir » ouvre ; `null` si l'app l'a oubliée. */
export function deliveredReveal(claimId: string): Added | null {
  return reveals.get(claimId) ?? null;
}

/**
 * « Ta vignette de l'épisode 11 de la saison 2 est arrivée. » : « Voir » mène à sa
 * révélation ; plusieurs, ou une vignette que le catalogue relu ne connaît
 * pas, à l'album.
 */
function announceDelivered(rows: readonly MyCodeClaimRow[], album: MyAlbumData | null): void {
  const message = deliveredToast(rows);
  if (!message) return;
  const only = rows.length === 1 ? rows[0] : undefined;
  const found = only && album ? drawnVignette(album.catalogue, only.vignette_id) : null;
  let onPress = openCollection;
  if (only && found) {
    reveals.set(only.claim_id, {
      kind: 'added',
      vignette: found.vignette,
      series: { id: found.series.id, name: found.series.name, size: found.series.size },
      isNew: only.is_new,
      copies: only.copies,
      about: {
        kind: only.code_kind,
        episode_season: only.episode_season,
        episode_number: only.episode_number,
      },
      // L'album est déjà relu : la remise l'a précédé.
      refreshed: Promise.resolve(),
    });
    onPress = () => openDeliveredReveal(only.claim_id);
  }
  enqueueToast(() =>
    useToast.getState().show(message, {
      variant: 'success',
      icon: 'sticker',
      action: { label: 'Voir', onPress },
      durationMs: DELIVERED_TOAST_MS,
    }),
  );
}

/** Une modale devant (les commentaires) se referme d'abord. */
function dismissCovering(): void {
  if (useInAppNotice.getState().routeCovered && router.canDismiss()) router.dismiss();
}

function openCollection(): void {
  dismissCovering();
  router.navigate(TAB_HREFS.collection);
}

function openDeliveredReveal(claimId: string): void {
  dismissCovering();
  router.push({ pathname: '/code', params: { remise: claimId } });
}
