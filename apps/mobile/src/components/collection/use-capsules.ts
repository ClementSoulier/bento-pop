import { useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import type {
  CatalogueSeries,
  CatalogueVignette,
  OpenedCapsule,
} from '@bento-pop/supabase-mobile/bento';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { enqueueToast } from '@/components/achievements/celebrate';
import { keptEmail } from '@/lib/account';
import {
  OpenCapsuleError,
  fetchMyCapsules,
  myCapsulesKey,
  openCapsule,
  type MyCapsules,
} from '@/lib/capsule-actions';
import {
  announcedCapsulesKey,
  capsuleToast,
  drawnVignette,
  freshCapsules,
  openCapsuleError,
  parseAnnounced,
  serializeAnnounced,
} from '@/lib/capsules';
import type { MyAlbumData } from '@/lib/collection';
import { COLLECTION_QUERY_ROOT, myAlbumKey } from '@/lib/collection-actions';
import { fetchMyAlbum } from '@/lib/collection-store';
import { queryClient } from '@/lib/query-client';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useInAppNotice } from '@/state/in-app-notice';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';
import { capsulesOpenNow, useCapsulesOpen } from './use-collection';

/**
 * Les capsules dans l'app, chantier 44 (§8 de `docs/UX-44-CAPSULES.md`) :
 * celles qui attendent et la semaine, l'ouverture, et le toast après un
 * geste. Un compte pas encore gardé n'en a pas (D6 du 43).
 */

const EMPTY: MyCapsules = { capsules: [], week: null };

/**
 * Ses capsules fermées et sa semaine, relues avec la collection (premier
 * plan, retour sur l'onglet, geste tiré). Rien, capsules fermées ou compte
 * non gardé.
 */
export function useMyCapsules() {
  const open = useCapsulesOpen();
  const userId = useSession((s) => s.user?.id ?? null);
  const kept = useSession((s) => keptEmail(s.user) !== null);
  const query = useQuery({
    queryKey: myCapsulesKey(userId ?? ''),
    queryFn: () => fetchMyCapsules(supabase),
    enabled: open && kept && userId !== null,
    staleTime: 30_000,
  });
  const data = open && kept ? (query.data ?? EMPTY) : EMPTY;
  return {
    capsules: data.capsules,
    week: data.week,
    isLoading: query.isLoading,
    refetch: query.refetch,
  };
}

/**
 * Relit ses capsules au geste tiré de l'album : sans cela, une capsule
 * offerte n'y paraissait qu'au retour au premier plan (recette du lot 6).
 * Une requête éteinte (capsules fermées, compte non gardé) n'est pas relue.
 */
export function useRefetchCapsules(): () => Promise<void> {
  const client = useQueryClient();
  return useCallback(
    () => client.refetchQueries({ queryKey: [COLLECTION_QUERY_ROOT, 'capsules'] }),
    [client],
  );
}

/** Le nombre de capsules qui attendent : le point de l'onglet Collection. */
export function useWaitingCapsules(): number {
  return useMyCapsules().capsules.length;
}

/** L'onglet Collection ; une modale devant (les commentaires) se referme d'abord. */
export function openCollectionTab(): void {
  if (useInAppNotice.getState().routeCovered && router.canDismiss()) router.dismiss();
  router.navigate(TAB_HREFS.collection);
}

/** Ce qu'une capsule a donné : la réponse de la base, la vignette et sa série. */
export type CapsuleDraw = {
  opened: OpenedCapsule;
  /** `null` si le catalogue relu ne la connaît pas : elle est quand même dans l'album. */
  found: { vignette: CatalogueVignette; series: CatalogueSeries } | null;
  /** L'album relu : « Voir dans l'album » l'attend, pour ouvrir la boîte sur la vignette arrivée. */
  refreshed: Promise<void>;
};

/**
 * Tirer la vignette d'une capsule (lot 4, k05) : la base l'ouvre, la
 * capsule quitte la liste, et la vignette se lit dans le catalogue gardé,
 * relu d'abord s'il ne la connaît pas (une série toute neuve). L'album se
 * relit derrière. Lève `OpenCapsuleError` avec la phrase à montrer.
 */
export function useCapsuleDraw() {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id ?? null);
  return useCallback(
    async (capsuleId: string): Promise<CapsuleDraw> => {
      if (!userId) throw new OpenCapsuleError(openCapsuleError(null));
      const opened = await openCapsule(supabase, capsuleId);
      client.setQueryData<MyCapsules>(myCapsulesKey(userId), (data) =>
        data ? { ...data, capsules: data.capsules.filter((c) => c.id !== capsuleId) } : data,
      );
      const cached = client.getQueryData<MyAlbumData>(myAlbumKey(userId));
      let found = drawnVignette(cached?.catalogue ?? [], opened.vignetteId);
      if (!found) {
        const fresh = await client
          .fetchQuery({
            queryKey: myAlbumKey(userId),
            queryFn: () => fetchMyAlbum(supabase, userId),
            staleTime: 0,
          })
          .catch(() => null);
        found = drawnVignette(fresh?.catalogue ?? [], opened.vignetteId);
      }
      const refreshed = client
        .invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] })
        .catch(() => {});
      return { opened, found, refreshed };
    },
    [client, userId],
  );
}

/**
 * L'écran d'ouverture d'une capsule ; une modale devant (les commentaires)
 * se referme d'abord.
 */
export function openCapsuleScreen(capsuleId: string): void {
  if (useInAppNotice.getState().routeCovered && router.canDismiss()) router.dismiss();
  router.push({ pathname: '/capsule/[id]', params: { id: capsuleId } });
}

/** Les capsules annoncées sur ce téléphone, par compte, gardées en mémoire une fois lues. */
const announcedCache = new Map<string, Set<string>>();

async function loadAnnounced(userId: string): Promise<Set<string>> {
  const known = announcedCache.get(userId);
  if (known) return known;
  const stored = await AsyncStorage.getItem(announcedCapsulesKey(userId)).catch(() => null);
  const ids = announcedCache.get(userId) ?? parseAnnounced(stored);
  announcedCache.set(userId, ids);
  return ids;
}

async function markAnnounced(userId: string, ids: readonly string[]): Promise<void> {
  const known = await loadAnnounced(userId);
  const stored = serializeAnnounced(known, ids);
  for (const id of ids) known.add(id);
  await AsyncStorage.setItem(announcedCapsulesKey(userId), stored).catch(() => {});
}

/** Vues dans l'album : un geste qui suit ne les annonce plus. Ne lève jamais. */
export async function markCapsulesSeen(ids: readonly string[]): Promise<void> {
  const userId = useSession.getState().user?.id;
  if (!userId || ids.length === 0) return;
  const known = await loadAnnounced(userId);
  const added = ids.filter((id) => !known.has(id));
  if (added.length > 0) await markAnnounced(userId, added);
}

/** Le toast d'une capsule reste 6 s : il a une action, « Ouvrir ». */
const CAPSULE_TOAST_MS = 6_000;

/**
 * Après un geste qui peut en donner une (publier, retoucher, commenter,
 * proposer un item, gagner un succès) : relit ses capsules, ce qui pose
 * celles qui manquent, et annonce celles du moment, après le toast d'un
 * succès (k01). Le point de l'onglet suit la même lecture. Ne lève jamais :
 * un toast manqué ne casse pas le geste.
 */
export async function announceNewCapsules(): Promise<void> {
  try {
    const user = useSession.getState().user;
    if (!user || keptEmail(user) === null || !capsulesOpenNow()) return;
    const data = await queryClient.fetchQuery({
      queryKey: myCapsulesKey(user.id),
      queryFn: () => fetchMyCapsules(supabase),
      staleTime: 0,
    });
    const announced = await loadAnnounced(user.id);
    const fresh = freshCapsules({ capsules: data.capsules, announced, now: Date.now() });
    const toast = capsuleToast(fresh);
    if (!toast) return;
    const only = fresh.length === 1 ? fresh[0] : undefined;
    // Noté avant d'être montré : un départ en route ne le rejoue pas.
    await markAnnounced(
      user.id,
      fresh.map((c) => c.id),
    );
    enqueueToast(() =>
      useToast.getState().show(toast.message, {
        capsule: { title: toast.title, origin: toast.origin },
        // Une seule : son écran d'ouverture ; plusieurs : l'album, qui les liste.
        action: {
          label: 'Ouvrir',
          onPress: only ? () => openCapsuleScreen(only.id) : openCollectionTab,
        },
        durationMs: CAPSULE_TOAST_MS,
      }),
    );
  } catch (error) {
    console.warn('[capsules] annonce', error);
  }
}
