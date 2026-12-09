import { useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import type { MyCapsule } from '@bento-pop/supabase-mobile/bento';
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
  freshCapsules,
  parseAnnounced,
  serializeAnnounced,
} from '@/lib/capsules';
import { COLLECTION_QUERY_ROOT } from '@/lib/collection-actions';
import { errorFeedback, successFeedback } from '@/lib/haptics';
import { queryClient } from '@/lib/query-client';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useInAppNotice } from '@/state/in-app-notice';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';
import { capsulesOpenNow, useCapsulesOpen, useMyAlbum } from './use-collection';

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

/** Le nombre de capsules qui attendent : le point de l'onglet Collection. */
export function useWaitingCapsules(): number {
  return useMyCapsules().capsules.length;
}

/** L'onglet Collection ; une modale devant (les commentaires) se referme d'abord. */
export function openCollectionTab(): void {
  if (useInAppNotice.getState().routeCovered && router.canDismiss()) router.dismiss();
  router.navigate(TAB_HREFS.collection);
}

/**
 * Ouvrir une capsule, au lot 3 sans l'écran d'ouverture (lot 4) : la base
 * tire la vignette, l'album se relit, et la boîte de la vignette s'ouvre, où
 * elle est « Nouvelle » ; un toast la nomme.
 */
export function useOpenCapsule() {
  const client = useQueryClient();
  const userId = useSession((s) => s.user?.id ?? null);
  const { album } = useMyAlbum();
  const [opening, setOpening] = useState<string | null>(null);

  const open = async (capsule: MyCapsule, after?: () => void) => {
    if (opening || !userId) return;
    setOpening(capsule.id);
    try {
      const opened = await openCapsule(supabase, capsule.id);
      client.setQueryData<MyCapsules>(myCapsulesKey(userId), (data) =>
        data ? { ...data, capsules: data.capsules.filter((c) => c.id !== capsule.id) } : data,
      );
      // La boîte lit en s'ouvrant ce qui vient d'arriver (« Nouvelle », l'arrivée
      // animée, puis « vue ») : elle s'ouvre sur l'album relu, pas sur l'ancien.
      await client.invalidateQueries({ queryKey: [COLLECTION_QUERY_ROOT] });
      successFeedback();
      after?.();
      const box = album?.boxes.find((b) =>
        b.cases.some((c) => c.vignette.id === opened.vignetteId),
      );
      const name = box?.cases.find((c) => c.vignette.id === opened.vignetteId)?.vignette.name;
      if (box) router.push({ pathname: '/album/[seriesId]', params: { seriesId: box.series.id } });
      useToast
        .getState()
        .show(
          name
            ? opened.isNew
              ? `Nouvelle vignette : ${name}`
              : `Déjà dans ta collection : ${name} (×${opened.copies})`
            : 'Ta vignette est dans ta collection.',
          { variant: 'success' },
        );
    } catch (error) {
      errorFeedback();
      if (!(error instanceof OpenCapsuleError)) console.warn('[capsules] ouverture', error);
      useToast
        .getState()
        .show(
          error instanceof OpenCapsuleError
            ? error.message
            : 'L’ouverture n’a pas marché. Réessaie.',
          { variant: 'danger', durationMs: 5000 },
        );
      void client.invalidateQueries({ queryKey: myCapsulesKey(userId) });
    } finally {
      setOpening(null);
    }
  };

  return { open, opening };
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
    // Noté avant d'être montré : un départ en route ne le rejoue pas.
    await markAnnounced(
      user.id,
      fresh.map((c) => c.id),
    );
    enqueueToast(() =>
      useToast.getState().show(toast.message, {
        capsule: { title: toast.title, origin: toast.origin },
        action: { label: 'Ouvrir', onPress: openCollectionTab },
        durationMs: CAPSULE_TOAST_MS,
      }),
    );
  } catch (error) {
    console.warn('[capsules] annonce', error);
  }
}
