import { router } from 'expo-router';
import { enqueueToast } from '@/components/achievements/celebrate';
import { markCapsulesSeen } from '@/components/collection/use-capsules';
import { markCelebrated } from '@/lib/achievement-celebrated-store';
import { fetchMyCapsules, myCapsulesKey } from '@/lib/capsule-actions';
import { queryClient } from '@/lib/query-client';
import { publishToast, streakCapsules, type StreakReply } from '@/lib/streak';
import { STREAK_QUERY_ROOT, fetchMyStreak, myStreakKey } from '@/lib/streak-actions';
import { TAB_HREFS } from '@/lib/tab-routes';
import { useAppStatus } from '@/state/app-status';
import { useDraft } from '@/state/draft';
import { useSession } from '@/state/session';
import { useToast } from '@/state/toast';
import { supabase } from '@/supabase/client';

/** Ce que la série fait hors de ses écrans, chantier 59 : se relire, et se dire une fois. */

/** La série vient de bouger : un quiz fini, un bento publié, un compte gardé. */
export function refreshStreak(): void {
  void queryClient.invalidateQueries({ queryKey: [STREAK_QUERY_ROOT] });
}

const TOAST_MS = 5_000;

/**
 * Après une publication (§4.2) : un message court si elle a fait la journée, l'édition
 * en cours ou le premier bento qui suit un quiz. La publication a déjà sa fête. Ne lève
 * jamais : un message manqué ne casse pas le geste.
 */
export async function announceStreak(edition: string | null): Promise<void> {
  const config = useAppStatus.getState().config;
  const userId = useSession.getState().user?.id;
  if (!config?.streakEnabled || !config.quizEnabled || !userId) return;
  try {
    const reply: StreakReply = await queryClient.fetchQuery({
      queryKey: myStreakKey(userId),
      queryFn: () => fetchMyStreak(supabase),
      staleTime: 0,
    });
    const toast = publishToast(reply, edition);
    if (!toast) return;
    enqueueToast(() =>
      useToast.getState().show(toast, { variant: 'success', durationMs: TOAST_MS }),
    );
  } catch (e) {
    console.warn('[serie] publication', e);
  }
}

/**
 * Le succès que « Ta série » va dire, noté fêté dès le score : sa notification arrive
 * quelques secondes après, et le dirait une seconde fois (R10). Elle reste au centre de
 * notifications et dans Notifs. Ne lève jamais.
 */
export function noteStreakAchievements(achievements: readonly string[]): void {
  const userId = useSession.getState().user?.id;
  if (!userId || achievements.length === 0) return;
  markCelebrated(userId, achievements).catch(() => {});
}

/**
 * Les récompenses dites par l'écran « Ta série » ne s'annoncent pas une seconde fois : le
 * succès est noté fêté, la capsule vue. Rend la capsule à ouvrir, `null` si elle n'est pas
 * encore là. Ne lève jamais.
 */
export async function settleRewards(achievements: readonly string[]): Promise<string | null> {
  const userId = useSession.getState().user?.id;
  if (!userId) return null;
  try {
    await markCelebrated(userId, achievements);
    const { capsules } = await queryClient.fetchQuery({
      queryKey: myCapsulesKey(userId),
      queryFn: () => fetchMyCapsules(supabase),
      staleTime: 0,
    });
    const won = streakCapsules(capsules, Date.now());
    await markCapsulesSeen(won.map((capsule) => capsule.id));
    return won[0]?.id ?? null;
  } catch (e) {
    console.warn('[serie] récompenses', e);
    return null;
  }
}

/** Compose ; sans les règles acceptées, il commence par l'accueil, comme l'app (`app/index.tsx`). */
export function openCompose(): void {
  const profile = useSession.getState().profile;
  const accepted = profile ? profile.terms_accepted_at : useDraft.getState().termsAcceptedAt;
  router.dismissTo(accepted ? TAB_HREFS.compose : '/');
}

export const openMyStreak = (): void => router.push('/quiz/streak');

export const keepForStreak = (): void => router.push('/account/keep');
