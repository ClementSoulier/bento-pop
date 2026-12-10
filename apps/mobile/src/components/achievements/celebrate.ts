import { router } from 'expo-router';
import {
  ACHIEVEMENT_CATALOGUE_KEY,
  ACHIEVEMENT_CATALOGUE_STALE_MS,
  achievementsKey,
  fetchAchievementCatalogue,
  fetchAchievements,
} from '@/lib/achievement-actions';
import { loadCelebrated, markCelebrated } from '@/lib/achievement-celebrated-store';
import { freshUnlocks, pendingUnlocks } from '@/lib/achievement-celebration';
import {
  achievementLookup,
  type AchievementLookup,
  type CatalogueAchievement,
} from '@/lib/achievements';
import { PROFILE_TAB } from '@/lib/push';
import { queryClient } from '@/lib/query-client';
import { useAppStatus } from '@/state/app-status';
import { useAsk } from '@/state/ask';
import { useInAppNotice } from '@/state/in-app-notice';
import { usePushTarget } from '@/state/push-target';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { publicSupabase } from '@/supabase/client';

/**
 * La fête d'un succès, chantier 42 (b05) : après le geste du compte, une
 * publication ou un commentaire (D13), l'app relit ses succès et fête ceux
 * qui viennent d'arriver, un toast après l'autre.
 *
 * Le toast attend son tour : derrière « Bento publié. Partage-le ! », ou une
 * feuille de demande (« Garde ton bento », l'accord des éditions), il paraît
 * une fois l'écran libre. Sans la base migrée, rien ne se fête, comme dans la
 * 2.0.0 (D12).
 */

/** Le sur-titre du toast d'un succès. */
export const ACHIEVEMENT_TOAST_TITLE = 'Succès débloqué';

/** Le toast reste 6 s : il a une action, « Voir ». */
const ACHIEVEMENT_TOAST_MS = 6_000;

/** Le souffle entre deux toasts, pour qu'ils se lisent comme deux. */
const TOAST_GAP_MS = 400;

/**
 * Ouvre un succès sur son propre profil : l'onglet Profil, où sa section ouvre
 * la feuille d'elle-même, comme au tap de son push. Une feuille en modale
 * devant (les commentaires) se referme d'abord.
 */
export function openAchievement(key: string): void {
  if (useInAppNotice.getState().routeCovered && router.canDismiss()) router.dismiss();
  usePushTarget.getState().spotlightAchievement(key);
  router.navigate(PROFILE_TAB);
}

/**
 * Relit ses succès et fête ceux du moment. À appeler après le geste, une fois
 * la base à jour : la pose d'un succès suit l'écriture, dans la même
 * transaction. Ne lève jamais : une fête manquée ne casse pas le geste.
 */
export async function celebrateNewAchievements(): Promise<void> {
  await celebrate((rows, celebrated, lookup) =>
    freshUnlocks({ rows, celebrated, now: Date.now(), lookup }),
  );
}

/**
 * Fête les succès de `keys` obtenus et jamais fêtés sur ce téléphone, quel
 * que soit leur âge : Collectionneur, à l'ouverture de la boîte qui l'a gagné
 * (chantier 43, v08). Ne lève jamais.
 */
export async function celebrateUnlocked(keys: readonly string[]): Promise<void> {
  await celebrate((rows, celebrated, lookup) => pendingUnlocks({ rows, celebrated, keys, lookup }));
}

async function celebrate(
  select: (
    rows: readonly { key: string; unlocked_at: string }[],
    celebrated: ReadonlySet<string>,
    lookup: AchievementLookup,
  ) => CatalogueAchievement[],
): Promise<void> {
  try {
    const userId = useSession.getState().user?.id;
    if (!userId) return;
    if (!(useAppStatus.getState().config?.achievementsEnabled ?? true)) return;
    const [rows, catalogue] = await Promise.all([
      queryClient.fetchQuery({
        queryKey: achievementsKey(userId),
        queryFn: () => fetchAchievements(publicSupabase, userId),
        staleTime: 0,
      }),
      queryClient.fetchQuery({
        queryKey: ACHIEVEMENT_CATALOGUE_KEY,
        queryFn: () => fetchAchievementCatalogue(publicSupabase),
        staleTime: ACHIEVEMENT_CATALOGUE_STALE_MS,
      }),
    ]);
    if (catalogue.source !== 'base') return;
    const celebrated = await loadCelebrated(userId);
    const fresh = select(rows, celebrated, achievementLookup(catalogue));
    if (fresh.length === 0) return;
    // Noté avant d'être montré : un départ en route ne le rejoue pas.
    await markCelebrated(
      userId,
      fresh.map((a) => a.key),
    );
    for (const achievement of fresh) {
      enqueueToast(() =>
        useToast.getState().show(achievement.title, {
          medal: {
            title: ACHIEVEMENT_TOAST_TITLE,
            mood: achievement.popy,
            color: achievement.tint,
          },
          action: { label: 'Voir', onPress: () => openAchievement(achievement.key) },
          durationMs: ACHIEVEMENT_TOAST_MS,
        }),
      );
    }
  } catch (error) {
    console.warn('[succès] fête', error);
  }
}

/**
 * Met un toast dans la file des fêtes : il paraît l'écran libre, après les
 * précédents. Les succès et les capsules (chantier 44, k01) la partagent :
 * la capsule d'un succès suit son toast.
 */
export function enqueueToast(show: () => void): void {
  queue.push(show);
  listen();
  schedule();
}

const queue: (() => void)[] = [];
let listening = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** L'écran est libre : aucun toast, aucune feuille de demande. */
function free(): boolean {
  return useToast.getState().message === null && !useAsk.getState().shown;
}

function listen(): void {
  if (listening) return;
  listening = true;
  useToast.subscribe(schedule);
  useAsk.subscribe(schedule);
}

function schedule(): void {
  if (timer || queue.length === 0) return;
  timer = setTimeout(() => {
    timer = null;
    showNext();
  }, TOAST_GAP_MS);
}

function showNext(): void {
  if (!free()) return;
  queue.shift()?.();
}
